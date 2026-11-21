import { ValidationPipe, VersioningType } from '@nestjs/common';
import { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import {
  AllExceptionsFilter,
  StandardResponseInterceptor,
} from '@repo/nestjs-common';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import expressBasicAuth from 'express-basic-auth';
import { join } from 'path';
import redoc from 'redoc-express';

import { EnvConfig, parseAllowedOrigins } from './config/env.validation';

// cross-origin 브라우저도 request id / trace 헤더를 보내고 읽을 수 있게
const CORS_ALLOWED_HEADERS = [
  'Content-Type',
  'Authorization',
  'Accept',
  'Cache-Control',
  'x-request-id',
  'traceparent',
  'x-trace-id',
];
const CORS_EXPOSED_HEADERS = ['x-request-id', 'X-Cache-Status', 'X-Cache-TTL'];

/** production = ALLOWED_ORIGINS 명시 목록만, 그 외 = ALLOWED_ORIGINS (기본 '*'). */
function corsOptions(allowedOrigins: string): CorsOptions {
  const origins = parseAllowedOrigins(allowedOrigins);
  return {
    origin: origins.includes('*') ? '*' : origins,
    credentials: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    allowedHeaders: CORS_ALLOWED_HEADERS,
    exposedHeaders: CORS_EXPOSED_HEADERS,
  };
}

/**
 * HTTP 설정 — main.ts 와 e2e 가 같은 함수를 쓴다 (listen · logger · shutdown hook 제외).
 * 등록 순서 = 요청 처리 순서: compression → cookie → CORS → 정적 파일 → basic auth(문서) → Nest 라우트.
 */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<EnvConfig, true>>(ConfigService);
  const serviceName = config.get('SERVICE_NAME', { infer: true });
  const isProduction = config.get('NODE_ENV', { infer: true }) === 'production';

  app.disable('x-powered-by');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalInterceptors(
    new StandardResponseInterceptor(app.get(Reflector)),
  );
  // production 은 5xx 응답에 내부 메시지(SQL · ORM 오류 등)를 싣지 않는다 — 로그에만 남긴다
  app.useGlobalFilters(
    new AllExceptionsFilter({ exposeInternalErrors: !isProduction }),
  );

  app.use(compression());
  app.use(cookieParser());
  app.enableCors(corsOptions(config.get('ALLOWED_ORIGINS', { infer: true })));

  app.useStaticAssets(join(process.cwd(), 'public'));
  // favicon.ico → favicon.png (브라우저 호환)
  app.use('/favicon.ico', (req, res) => res.redirect('/favicon.png'));

  // Swagger UI(/api) · OpenAPI 문서(/api-json, /api-yaml) · ReDoc(/docs) 전부 보호.
  // express 경로 매칭은 접두 경로 단위라 '/api' 가 '/api-json' 을 잡지 못한다 → 명시.
  app.use(
    ['/api', '/api-json', '/api-yaml', '/docs'],
    expressBasicAuth({
      challenge: true,
      users: {
        [config.get('SWAGGER_USER', { infer: true })]: config.get(
          'SWAGGER_PASSWORD',
          { infer: true },
        ),
      },
    }),
  );

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .addSecurity('bearer', { type: 'http', scheme: 'bearer' })
      .setTitle(`${serviceName} API`)
      .setDescription(`${serviceName} API 문서`)
      .setVersion('1.0')
      .build(),
  );
  SwaggerModule.setup('api', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
    customfavIcon: '/favicon.png',
  });
  app.use(
    '/docs',
    redoc({
      title: `${serviceName} API`,
      specUrl: '/api-json',
    }),
  );
}
