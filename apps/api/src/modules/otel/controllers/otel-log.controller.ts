import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CacheByRequestId } from '@repo/nestjs-common';

import { OtelLogQueryDto } from '../dto/otel-log-query.dto';
import { OtelLogService } from '../services/otel-log.service';

@ApiTags('Otel Logs')
@Controller('otel/logs')
export class OtelLogController {
  constructor(private readonly otelLogService: OtelLogService) {}

  @Get()
  @ApiOperation({
    summary: 'Otel 로그 조회 (Pagination & Time-based)',
    description:
      '시간 범위, Trace ID, User ID, Status 등으로 필터링하여 로그를 조회합니다.',
  })
  @CacheByRequestId(30) // 30초 캐싱
  async getLogs(@Query() query: OtelLogQueryDto) {
    return this.otelLogService.findLogs(query);
  }

  @Get('errors')
  @ApiOperation({
    summary: '에러 로그만 조회',
    description: '최근 에러 로그를 조회합니다.',
  })
  @CacheByRequestId(60) // 1분 캐싱
  async getErrorLogs(@Query('limit') limit?: number) {
    return this.otelLogService.findErrorLogs(limit || 50);
  }

  @Get('slow')
  @ApiOperation({
    summary: 'Slow API 조회',
    description: '설정된 임계값 이상의 느린 요청들을 조회합니다.',
  })
  @CacheByRequestId(60) // 1분 캐싱
  async getSlowRequests(
    @Query('threshold') threshold?: number,
    @Query('limit') limit?: number,
  ) {
    return this.otelLogService.findSlowRequests(threshold || 1000, limit || 50);
  }

  @Get('trace/:traceId')
  @ApiOperation({
    summary: 'Trace ID로 로그 조회',
    description: '특정 Trace ID에 해당하는 모든 로그를 조회합니다.',
  })
  @CacheByRequestId(120) // 2분 캐싱
  async getLogsByTraceId(@Param('traceId') traceId: string) {
    return this.otelLogService.findByTraceId(traceId);
  }

  @Get('user/:userId')
  @ApiOperation({
    summary: 'User ID로 로그 조회',
    description: '특정 사용자의 최근 로그를 조회합니다.',
  })
  @CacheByRequestId(60) // 1분 캐싱
  async getLogsByUserId(
    @Param('userId') userId: string,
    @Query('limit') limit?: number,
  ) {
    return this.otelLogService.findByUserId(userId, limit || 100);
  }
}
