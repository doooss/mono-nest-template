import { AiModule } from '@nestjs/ai';
import { CacheModule } from '@nestjs/cache-manager';
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConditionalModule, ConfigModule, ConfigService } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import {
  RequestIdCacheInterceptor,
  RequestIdMiddleware,
} from '@repo/nestjs-common';

import { aiModuleOptions } from './ai/ai.config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { EnvConfig, validate } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { DynamoDbModule } from './infra/dynamodb/dynamodb.module';
import { RedisModule } from './infra/redis/redis.module';
import { HealthModule } from './modules/health/health.module';
import { OtelModule } from './modules/otel/otel.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: `.env.${process.env.NODE_ENV || 'local'}`,
      validate,
    }),
    HealthModule,
    CacheModule.register({
      isGlobal: true,
      ttl: 5000, // 5 seconds
      max: 100, // maximum number of items in cache
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
    DatabaseModule,
    // 선택 인프라 — env 가 있을 때만 로드 (없으면 템플릿은 SQLite 만으로 부팅)
    ConditionalModule.registerWhen(RedisModule, (env) => !!env.REDIS_URL),
    ConditionalModule.registerWhen(DynamoDbModule, (env) =>
      ['true', '1'].includes((env.DYNAMODB_ENABLED ?? '').trim().toLowerCase()),
    ),
    // AiService 를 어디서나 주입 — 모델 구성은 ai/ai.config.ts
    AiModule.forRootAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) =>
        aiModuleOptions({
          AI_DEFAULT_PROVIDER: config.get('AI_DEFAULT_PROVIDER', {
            infer: true,
          }),
          ANTHROPIC_API_KEY: config.get('ANTHROPIC_API_KEY', { infer: true }),
          OPENAI_API_KEY: config.get('OPENAI_API_KEY', { infer: true }),
          GOOGLE_GENERATIVE_AI_API_KEY: config.get(
            'GOOGLE_GENERATIVE_AI_API_KEY',
            { infer: true },
          ),
          AI_ANTHROPIC_MODEL: config.get('AI_ANTHROPIC_MODEL', { infer: true }),
          AI_ANTHROPIC_FAST_MODEL: config.get('AI_ANTHROPIC_FAST_MODEL', {
            infer: true,
          }),
          AI_OPENAI_MODEL: config.get('AI_OPENAI_MODEL', { infer: true }),
          AI_GEMINI_MODEL: config.get('AI_GEMINI_MODEL', { infer: true }),
        }),
    }),
    OtelModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestIdCacheInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
