import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { randomBytes } from 'crypto';
import dayjs from 'dayjs';
import { Request, Response } from 'express';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';

import {
  OTEL_LOG_KEY,
  OTEL_LOG_OPTIONS_KEY,
  OtelLogOptions,
} from '../decorators/otel-log.decorator';
import { OtelLogService } from '../services/otel-log.service';

@Injectable()
export class OtelLogInterceptor implements NestInterceptor {
  constructor(
    private readonly otelLogService: OtelLogService,
    private readonly reflector: Reflector,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const handler = context.getHandler();
    const controller = context.getClass();

    // 1. @OtelLog 데코레이터 확인
    const isEnabled =
      this.reflector.get<boolean>(OTEL_LOG_KEY, handler) ??
      this.reflector.get<boolean>(OTEL_LOG_KEY, controller);

    // ✅ 개선: 기본값은 false (데코레이터가 없으면 로깅 안함)
    if (isEnabled !== true) {
      return next.handle();
    }

    // 2. 옵션 가져오기
    const options =
      this.reflector.get<OtelLogOptions>(OTEL_LOG_OPTIONS_KEY, handler) ??
      this.reflector.get<OtelLogOptions>(OTEL_LOG_OPTIONS_KEY, controller) ??
      {};

    // 3. HTTP 컨텍스트 추출
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();

    // ✅ 개선: requestTime 저장 (dayjs 사용)
    const requestTime = dayjs().toDate();

    const traceId = this.getOrCreateTraceId(request);
    const spanId = this.generateSpanId();
    const parentSpanId = this.getParentSpanId(request);

    // Request 정보 저장
    request['otelTraceId'] = traceId;
    request['otelSpanId'] = spanId;
    request['otelRequestTime'] = requestTime;

    const userId = this.extractUserId(request);
    const eventName = options.eventName || this.generateEventName(request);

    // RequestIdMiddleware에서 생성한 requestId 가져오기
    const requestId = request['requestId'] as string | undefined;

    // 5. 기본 속성 구성
    const baseAttributes: Record<string, any> = {
      'http.method': request.method,
      'http.url': request.url,
      'http.route': request.route?.path,
      'http.host': request.headers.host,
      'http.scheme': request.protocol,
      'http.user_agent': request.headers['user-agent'],
      'net.peer.ip': this.extractClientIp(request),
      'user.id': userId,
      'request.id': requestId, // RequestIdMiddleware에서 생성한 ID 포함
      ...options.customAttributes,
    };

    // Request Body 포함 (옵션)
    if (options.includeRequestBody && request.body) {
      baseAttributes['http.request.body'] = this.sanitizeBody(
        request.body,
        options.excludeFields,
      );
    }

    // 6. Response 처리
    return next.handle().pipe(
      tap((data) => {
        // ✅ 개선: responseTime 저장 (dayjs 사용)
        const responseTime = dayjs().toDate();
        const durationMs = dayjs(responseTime).diff(
          dayjs(requestTime),
          'millisecond',
        );

        const attributes = {
          ...baseAttributes,
          'http.status_code': response.statusCode,
        };

        // Response Body 포함 (옵션)
        if (options.includeResponseBody && data) {
          attributes['http.response.body'] = this.sanitizeBody(
            data,
            options.excludeFields,
          );
        }

        this.otelLogService.trackOtelLog({
          traceId,
          spanId,
          parentSpanId,
          name: eventName,
          spanKind: 'SERVER',
          attributes,
          status: 'OK',
          statusCode: response.statusCode,
          requestTime,
          responseTime,
          durationMs,
          userId,
          enabled: true, // 데코레이터가 있으면 enabled
        });
      }),
      catchError((error) => {
        // ✅ 개선: 에러 발생 시에도 responseTime 저장 (dayjs 사용)
        const responseTime = dayjs().toDate();
        const durationMs = dayjs(responseTime).diff(
          dayjs(requestTime),
          'millisecond',
        );

        const attributes = {
          ...baseAttributes,
          'http.status_code': error.status || 500,
          'error.type': error.constructor.name,
          'error.stack': error.stack?.substring(0, 500), // 스택 트레이스 제한
        };

        this.otelLogService.trackOtelLog({
          traceId,
          spanId,
          parentSpanId,
          name: eventName,
          spanKind: 'SERVER',
          attributes,
          status: 'ERROR',
          statusCode: error.status || 500,
          errorMessage: error.message,
          requestTime,
          responseTime,
          durationMs,
          userId,
          enabled: true,
        });

        return throwError(() => error);
      }),
    );
  }

  /**
   * TraceId 가져오기 또는 생성
   */
  private getOrCreateTraceId(request: Request): string {
    // 기존 trace context가 있다면 사용 (W3C Trace Context 표준)
    const existingTraceId =
      request.headers['traceparent']?.toString().split('-')[1] ||
      request.headers['x-trace-id']?.toString();

    if (existingTraceId) {
      return existingTraceId;
    }

    // 새로 생성
    return this.generateTraceId();
  }

  private getParentSpanId(request: Request): string | undefined {
    return request.headers['traceparent']?.toString().split('-')[2];
  }

  /**
   * ✅ 성능 최적화: 랜덤 hex 생성 (crypto 대신 Math.random 사용)
   */
  private generateTraceId(): string {
    return this.randomHex(32); // 32자리
  }

  private generateSpanId(): string {
    return this.randomHex(16); // 16자리
  }

  private randomHex(length: number): string {
    return randomBytes(Math.ceil(length / 2))
      .toString('hex')
      .slice(0, length);
  }

  /**
   * 사용자 ID 추출 (여러 소스에서 시도)
   */
  private extractUserId(request: Request): string | undefined {
    return (
      request.params?.user_id ||
      (request as any).user?.['id'] ||
      (request as any).user?.['userId'] ||
      request.headers['x-user-id']?.toString()
    );
  }

  /**
   * ✅ Client IP 추출 최적화
   */
  private extractClientIp(request: Request): string | undefined {
    const forwardedFor = request.headers['x-forwarded-for'];
    if (forwardedFor) {
      return (forwardedFor as string).split(',')[0].trim();
    }
    return request.socket.remoteAddress;
  }

  /**
   * ✅ 이벤트명 생성 최적화
   */
  private generateEventName(request: Request): string {
    const method = request.method;
    const path = request.route?.path || this.sanitizePath(request.url);
    return `${method} ${path}`;
  }

  /**
   * URL 경로 정리 (쿼리스트링 제거)
   */
  private sanitizePath(path: string): string {
    return path.split('?')[0];
  }

  /**
   * ✅ Body 민감 정보 제거 (성능 최적화)
   */
  private sanitizeBody(body: any, excludeFields?: string[]): any {
    if (!body || typeof body !== 'object') {
      return body;
    }

    const sanitized = { ...body };
    const defaultExcludeFields = new Set([
      'password',
      'token',
      'secret',
      'apiKey',
      'accessToken',
      'refreshToken',
    ]);

    const fieldsToExclude = excludeFields
      ? new Set([...defaultExcludeFields, ...excludeFields])
      : defaultExcludeFields;

    for (const field of Object.keys(sanitized)) {
      if (fieldsToExclude.has(field)) {
        sanitized[field] = '[REDACTED]';
      }
    }

    return sanitized;
  }
}
