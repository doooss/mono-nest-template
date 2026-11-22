// DB 블록 — OtelModule 은 DB 에 로그를 저장한다. DB 를 끄면 (app.module.ts) 이 파일을 삭제
import { MikroORM } from '@mikro-orm/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { OtelLogEntity } from '../src/modules/otel/entities/otel-log.entity';
import { createApp } from './create-app';

describe('Otel logs (e2e)', () => {
  let app: NestExpressApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createApp();
    const at = new Date('2026-11-21T00:00:00.000Z');
    const row = (
      traceId: string,
      userId: string,
      method: string,
      route: string,
    ) => ({
      traceId,
      spanId: `${traceId}-span`,
      name: `${method} ${route}`,
      attributes: { 'http.method': method, 'http.route': route },
      status: 'OK',
      requestTime: at,
      responseTime: at,
      durationMs: 1,
      userId,
      enabled: true,
    });
    const em = app.get(MikroORM).em.fork();
    em.create(OtelLogEntity, row('trace-a', 'user-a', 'GET', '/v1/a'));
    em.create(OtelLogEntity, row('trace-b', 'user-b', 'POST', '/v1/b'));
    await em.flush();
  });

  afterAll(async () => {
    await app.close();
  });

  it('filters by the dotted http.* attributes on SQLite', async () => {
    const byMethod = await http().get('/v1/otel/logs?method=POST').expect(200);
    expect(byMethod.body.data.items.map((l) => l.traceId)).toEqual(['trace-b']);
    const byPath = await http().get('/v1/otel/logs?path=/v1/a').expect(200);
    expect(byPath.body.data.items.map((l) => l.traceId)).toEqual(['trace-a']);
  });

  it('returns only the trace and user named in the path', async () => {
    const trace = await http().get('/v1/otel/logs/trace/trace-a').expect(200);
    expect(trace.body.data.map((l) => l.traceId)).toEqual(['trace-a']);
    const user = await http().get('/v1/otel/logs/user/user-b').expect(200);
    expect(user.body.data.map((l) => l.userId)).toEqual(['user-b']);
  });
});
