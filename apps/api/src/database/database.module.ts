import { MikroORM } from '@mikro-orm/core';
import { ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { defineConfig } from '@mikro-orm/sqlite';
import { Module, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { EnvConfig } from '../config/env.validation';

/**
 * MikroORM (SQLite) 연결. 엔티티 = 각 모듈의 `MikroOrmModule.forFeature` (autoLoadEntities).
 * 요청마다 EntityManager 가 fork 된다 (@mikro-orm/nestjs 요청 컨텍스트 미들웨어).
 */
@Module({
  imports: [
    MikroOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => ({
        ...defineConfig({
          dbName: config.get('DB_DATABASE', { infer: true }),
          metadataProvider: ReflectMetadataProvider,
          debug: config.get('NODE_ENV', { infer: true }) === 'local',
        }),
        autoLoadEntities: true,
      }),
    }),
  ],
})
export class DatabaseModule implements OnModuleInit {
  constructor(
    private readonly orm: MikroORM,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  // migration 이 없는 동안 엔티티 기준으로 스키마를 맞춘다 — safe: 테이블 · 컬럼을 지우지 않는다
  async onModuleInit() {
    if (this.config.get('DB_SYNCHRONIZE', { infer: true }))
      await this.orm.schema.update({ safe: true });
  }
}
