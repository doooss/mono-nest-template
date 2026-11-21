import { LogLevel } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Env } from '@repo/types';

import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { EnvConfig } from './config/env.validation';

const logger = {
  production: ['error', 'warn', 'log'],
  qa: ['error', 'warn', 'debug', 'log', 'verbose'],
} as Record<Env, LogLevel[]>;

async function bootstrap() {
  const env = (process.env.NODE_ENV as Env) || 'local';
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: logger[env],
  });
  app.enableShutdownHooks();
  configureApp(app);

  const PORT = app
    .get<ConfigService<EnvConfig, true>>(ConfigService)
    .get('PORT', { infer: true });
  await app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Server is running on http://localhost:${PORT}/v1 in ${env} mode`,
    );
    console.log(`Swagger: http://localhost:${PORT}/api`);
    console.log(`ReDoc:  http://localhost:${PORT}/docs`);
  });
}

bootstrap();
