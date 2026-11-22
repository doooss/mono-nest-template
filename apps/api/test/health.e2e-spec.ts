import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { createApp } from './create-app';

describe('Health (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports ok with a live database check inside the standard envelope', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/health')
      .expect(200);
    expect(res.body.data).toMatchObject({
      status: 'ok',
      details: { database: { status: 'up' } }, // DB 블록 — DB 를 끄면 제거
    });
  });
});
