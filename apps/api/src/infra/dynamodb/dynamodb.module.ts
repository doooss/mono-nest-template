import { DynamoDBClient, ListTablesCommand } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import {
  Global,
  Inject,
  Injectable,
  Module,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthIndicatorService, TerminusModule } from '@nestjs/terminus';

import type { EnvConfig } from '../../config/env.validation';

/** 주입 토큰 — `@Inject(DYNAMODB) private readonly db: DynamoDBDocumentClient` (JS 값 ↔ DynamoDB 타입 자동 변환) */
export const DYNAMODB = Symbol('DYNAMODB');

type DynamoEnv = Pick<EnvConfig, 'AWS_REGION' | 'DYNAMODB_ENDPOINT'>;

/**
 * 자격 증명 = AWS SDK 기본 체인 (AWS 에서는 IAM 역할, 로컬은 AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY).
 *   AWS      DYNAMODB_ENDPOINT 없음
 *   로컬     DYNAMODB_ENDPOINT=http://127.0.0.1:18080 (ExtendDB) · AWS_REGION=us-east-1
 */
export function createDynamoDbClient(env: DynamoEnv): DynamoDBDocumentClient {
  return DynamoDBDocumentClient.from(
    new DynamoDBClient({
      region: env.AWS_REGION,
      endpoint: env.DYNAMODB_ENDPOINT,
    }),
    // undefined 속성은 빼고 저장 (그대로 두면 marshall 오류)
    { marshallOptions: { removeUndefinedValues: true } },
  );
}

@Injectable()
export class DynamoDbHealthIndicator {
  constructor(
    @Inject(DYNAMODB) private readonly db: DynamoDBDocumentClient,
    private readonly health: HealthIndicatorService,
  ) {}

  async isHealthy(key = 'dynamodb') {
    const indicator = this.health.check(key);
    try {
      await this.db.send(new ListTablesCommand({ Limit: 1 }));
      return indicator.up();
    } catch (error) {
      return indicator.down({
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

/** `DYNAMODB_ENABLED=true` 일 때만 로드된다 (app.module.ts `ConditionalModule`). */
@Global()
@Module({
  imports: [TerminusModule],
  providers: [
    {
      provide: DYNAMODB,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) =>
        createDynamoDbClient({
          AWS_REGION: config.get('AWS_REGION', { infer: true }),
          DYNAMODB_ENDPOINT: config.get('DYNAMODB_ENDPOINT', { infer: true }),
        }),
    },
    DynamoDbHealthIndicator,
  ],
  exports: [DYNAMODB, DynamoDbHealthIndicator],
})
export class DynamoDbModule implements OnApplicationShutdown {
  constructor(@Inject(DYNAMODB) private readonly db: DynamoDBDocumentClient) {}

  onApplicationShutdown() {
    this.db.destroy();
  }
}
