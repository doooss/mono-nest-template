import type { FilterQuery } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository, raw } from '@mikro-orm/sqlite';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaginationBuilder } from '@repo/nestjs-common';
import { randomBytes } from 'crypto';

import { EnvConfig } from '../../../config/env.validation';
import { OtelLogQueryDto } from '../dto/otel-log-query.dto';
import { OtelLogEntity } from '../entities/otel-log.entity';

export interface CreateOtelLogDto {
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
  name: string;
  spanKind?: string;
  attributes: Record<string, any>;
  status: 'OK' | 'ERROR' | 'UNSET';
  statusCode?: number;
  errorMessage?: string;
  requestTime: Date;
  responseTime: Date;
  durationMs: number;
  userId?: string;
  serviceName?: string;
  environment?: string;
  enabled?: boolean;
}

@Injectable()
export class OtelLogService {
  private readonly logger = new Logger(OtelLogService.name);
  private logBuffer: CreateOtelLogDto[] = [];
  private readonly BUFFER_SIZE = 100; // 배치 크기
  private readonly FLUSH_INTERVAL = 5000; // 5초마다 flush
  private flushTimer: NodeJS.Timeout | null = null;

  constructor(
    @InjectRepository(OtelLogEntity)
    private readonly otelLogRepo: EntityRepository<OtelLogEntity>,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {
    this.startPeriodicFlush();
  }

  /**
   * ✅ 개선: Fire-and-forget + 버퍼링
   * 실패해도 애플리케이션 흐름에 영향 없음
   */
  trackOtelLog(dto: CreateOtelLogDto): void {
    // ✅ enabled가 false면 로깅하지 않음 (기본값 체크)
    if (dto.enabled === false) {
      return;
    }

    this.logBuffer.push(dto);

    // 버퍼가 가득 차면 즉시 flush
    if (this.logBuffer.length >= this.BUFFER_SIZE) {
      this.flush();
    }
  }

  /**
   * ✅ 주기적 flush 시작
   */
  private startPeriodicFlush(): void {
    this.flushTimer = setInterval(() => {
      if (this.logBuffer.length > 0) {
        this.flush();
      }
    }, this.FLUSH_INTERVAL);
  }

  /**
   * ✅ 버퍼의 로그들을 일괄 저장
   */
  private flush(): void {
    if (this.logBuffer.length === 0) return;

    const logsToSave = [...this.logBuffer];
    this.logBuffer = [];

    // 비동기로 저장 (fire-and-forget)
    setImmediate(() => {
      this.saveLogs(logsToSave).catch((error) => {
        this.logger.warn(
          `Failed to flush ${logsToSave.length} logs: ${error.message}`,
        );
      });
    });
  }

  /**
   * ✅ 실제 DB 저장 로직 (Batch Insert)
   */
  private async saveLogs(dtos: CreateOtelLogDto[]): Promise<void> {
    if (dtos.length === 0) return;

    const entities = dtos.map((dto) => ({
      traceId: dto.traceId ?? this.generateTraceId(),
      spanId: dto.spanId ?? this.generateSpanId(),
      parentSpanId: dto.parentSpanId,
      name: dto.name,
      spanKind: dto.spanKind ?? 'SERVER',
      attributes: this.sanitizeAttributes(dto.attributes),
      status: dto.status,
      statusCode: dto.statusCode,
      errorMessage: dto.errorMessage,
      requestTime: dto.requestTime,
      responseTime: dto.responseTime,
      durationMs: dto.durationMs,
      userId: dto.userId,
      serviceName:
        dto.serviceName ?? this.config.get('SERVICE_NAME', { infer: true }),
      environment:
        dto.environment ?? this.config.get('NODE_ENV', { infer: true }),
      enabled: dto.enabled ?? true,
    }));

    // 타이머(요청 밖)에서 호출되므로 전용 EntityManager 로 일괄 insert
    const em = this.otelLogRepo.getEntityManager().fork();
    await em.insertMany(OtelLogEntity, entities);
  }

  /**
   * ✅ 앱 종료 시 남은 로그 저장
   */
  async onModuleDestroy() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }
    await this.saveLogs(this.logBuffer);
    this.logBuffer = [];
  }

  /**
   * OpenTelemetry 호환 TraceId 생성 (32자리 hex)
   */
  private generateTraceId(): string {
    return this.randomHex(32);
  }

  /**
   * OpenTelemetry 호환 SpanId 생성 (16자리 hex)
   */
  private generateSpanId(): string {
    return this.randomHex(16);
  }

  /**
   * ✅ 성능 최적화: 랜덤 hex 생성
   */
  private randomHex(length: number): string {
    return randomBytes(Math.ceil(length / 2))
      .toString('hex')
      .slice(0, length);
  }

  /**
   * ✅ 민감 정보 제거 및 크기 제한 (성능 최적화)
   */
  private sanitizeAttributes(
    attributes: Record<string, any>,
  ): Record<string, any> {
    // ✅ 빠른 체크: 빈 객체면 바로 반환
    if (!attributes || Object.keys(attributes).length === 0) {
      return {};
    }

    const sanitized = { ...attributes };

    // ✅ 민감 정보 필드 제거 (Set으로 빠른 조회)
    const sensitiveFields = new Set([
      'password',
      'token',
      'secret',
      'apiKey',
      'authorization',
      'accessToken',
      'refreshToken',
    ]);

    for (const field of Object.keys(sanitized)) {
      if (sensitiveFields.has(field)) {
        sanitized[field] = '[REDACTED]';
      }
    }

    // ✅ JSON 크기 제한 (5KB로 축소)
    const jsonString = JSON.stringify(sanitized);
    if (jsonString.length > 5120) {
      return {
        _truncated: true,
        _originalSize: jsonString.length,
        _message: 'Attributes too large, truncated',
      };
    }

    return sanitized;
  }

  /**
   * ✅ Pagination과 Time 기반 조회
   */
  async findLogs(query: OtelLogQueryDto) {
    const where: FilterQuery<OtelLogEntity>[] = [{ enabled: true }];

    // 시간 범위 필터
    if (query.startTime)
      where.push({ requestTime: { $gte: new Date(query.startTime) } });
    if (query.endTime)
      where.push({ requestTime: { $lte: new Date(query.endTime) } });

    // 필터 조건들
    if (query.traceId) where.push({ traceId: query.traceId });
    if (query.userId) where.push({ userId: query.userId });
    if (query.status) where.push({ status: query.status });

    // attributes key 에 '.' 이 있어 JSON path 를 따옴표로 감싼다 (SQLite json_extract)
    if (query.method)
      where.push({
        [raw(
          (alias) => `json_extract(${alias}.attributes, '$."http.method"')`,
        )]: query.method,
      });
    if (query.path)
      where.push({
        [raw((alias) => `json_extract(${alias}.attributes, '$."http.route"')`)]:
          { $like: `%${query.path}%` },
      });

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const [items, total] = await this.otelLogRepo.findAndCount(
      { $and: where },
      {
        orderBy: { requestTime: 'desc' },
        limit,
        offset: (page - 1) * limit,
      },
    );
    return PaginationBuilder.build(items, total, page, limit);
  }

  /**
   * 조회용 메서드들 (선택 사항)
   */
  async findByTraceId(traceId: string): Promise<OtelLogEntity[]> {
    return this.otelLogRepo.find(
      { traceId, enabled: true },
      { orderBy: { requestTime: 'asc' } },
    );
  }

  async findByUserId(
    userId: string,
    limit: number = 100,
  ): Promise<OtelLogEntity[]> {
    return this.otelLogRepo.find(
      { userId, enabled: true },
      { orderBy: { requestTime: 'desc' }, limit },
    );
  }

  /**
   * ✅ 에러 로그만 조회 (모니터링용)
   */
  async findErrorLogs(limit: number = 50): Promise<OtelLogEntity[]> {
    return this.otelLogRepo.find(
      { status: 'ERROR', enabled: true },
      { orderBy: { requestTime: 'desc' }, limit },
    );
  }

  /**
   * ✅ Slow API 조회 (threshold 이상의 요청)
   */
  async findSlowRequests(
    thresholdMs: number = 1000,
    limit: number = 50,
  ): Promise<OtelLogEntity[]> {
    return this.otelLogRepo.find(
      { durationMs: { $gte: thresholdMs }, enabled: true },
      { orderBy: { durationMs: 'desc' }, limit },
    );
  }
}
