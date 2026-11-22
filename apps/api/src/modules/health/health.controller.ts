import { MikroORM } from '@mikro-orm/core';
import { Controller, Get, Optional } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  HealthCheck,
  HealthCheckService,
  HealthIndicatorFunction,
  MikroOrmHealthIndicator,
} from '@nestjs/terminus';

import { DynamoDbHealthIndicator } from '../../infra/dynamodb/dynamodb.module';
import { RedisHealthIndicator } from '../../infra/redis/redis.module';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private db: MikroOrmHealthIndicator,
    // DB · 선택 인프라 — 해당 모듈이 로드됐을 때만 지표에 포함 (MikroORM = DatabaseModule 이 전역 제공)
    @Optional() private orm?: MikroORM,
    @Optional() private redis?: RedisHealthIndicator,
    @Optional() private dynamo?: DynamoDbHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  check() {
    // 외부 네트워크 의존 체크(예: 외부 API ping)는 넣지 않는다 — 외부 장애가 곧 배포 실패가 됨
    const checks: HealthIndicatorFunction[] = [];
    if (this.orm) checks.push(() => this.db.pingCheck('database'));
    if (this.redis) checks.push(() => this.redis!.isHealthy());
    if (this.dynamo) checks.push(() => this.dynamo!.isHealthy());
    return this.health.check(checks);
  }
}
