import {
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthIndicatorService, TerminusModule } from '@nestjs/terminus';
import { createClient, createCluster } from 'redis';

import type { EnvConfig } from '../../config/env.validation';

/** 주입 토큰 — `@Inject(REDIS) private readonly redis: RedisConnection` */
export const REDIS = Symbol('REDIS');

export type RedisConnection =
  ReturnType<typeof createClient> | ReturnType<typeof createCluster>;

export function isCluster(
  redis: RedisConnection,
): redis is ReturnType<typeof createCluster> {
  return 'masters' in redis;
}

type RedisEnv = Pick<
  EnvConfig,
  'REDIS_URL' | 'REDIS_CLUSTER' | 'REDIS_PASSWORD'
>;

/**
 * 연결 객체 (아직 connect 전).
 *   로컬 Redis          REDIS_URL=redis://127.0.0.1:6379
 *   ElastiCache         REDIS_URL=rediss://<endpoint>:6379 (TLS) + REDIS_PASSWORD(AUTH 토큰, 있으면)
 *   클러스터 모드 · Serverless  + REDIS_CLUSTER=true — 노드를 발견해 슬롯별로 라우팅
 */
export function createRedisConnection(env: RedisEnv): RedisConnection {
  const url = env.REDIS_URL ?? 'redis://127.0.0.1:6379';
  const tls = url.startsWith('rediss://');
  if (env.REDIS_CLUSTER)
    return createCluster({
      rootNodes: [{ url }],
      // 발견한 노드에도 같은 TLS · 인증 적용 (rootNodes URL 은 첫 접속에만 쓰인다)
      defaults: { password: env.REDIS_PASSWORD, socket: { tls } },
    });
  return createClient({ url, password: env.REDIS_PASSWORD });
}

@Injectable()
export class RedisHealthIndicator {
  constructor(
    @Inject(REDIS) private readonly redis: RedisConnection,
    private readonly health: HealthIndicatorService,
  ) {}

  async isHealthy(key = 'redis') {
    const indicator = this.health.check(key);
    try {
      // 클러스터는 키 없는 명령을 임의 노드로 보낸다
      if (isCluster(this.redis))
        await this.redis.sendCommand(undefined, true, ['PING']);
      else await this.redis.ping();
      return indicator.up();
    } catch (error) {
      return indicator.down({
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

/** `REDIS_URL` 이 있을 때만 로드된다 (app.module.ts `ConditionalModule`). */
@Global()
@Module({
  imports: [TerminusModule],
  providers: [
    {
      provide: REDIS,
      inject: [ConfigService],
      useFactory: async (config: ConfigService<EnvConfig, true>) => {
        const redis = createRedisConnection({
          REDIS_URL: config.get('REDIS_URL', { infer: true }),
          REDIS_CLUSTER: config.get('REDIS_CLUSTER', { infer: true }),
          REDIS_PASSWORD: config.get('REDIS_PASSWORD', { infer: true }),
        });
        // 연결 오류를 처리하지 않으면 프로세스가 죽는다 — 재연결은 클라이언트가 한다
        redis.on('error', (error: Error) =>
          new Logger('Redis').error(error.message),
        );
        await redis.connect();
        return redis;
      },
    },
    RedisHealthIndicator,
  ],
  exports: [REDIS, RedisHealthIndicator],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly redis: RedisConnection) {}

  async onApplicationShutdown() {
    await this.redis.close();
  }
}
