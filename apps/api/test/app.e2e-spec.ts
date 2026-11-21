import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { createApp } from './create-app';

describe('HTTP contract (e2e)', () => {
  let app: NestExpressApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('wraps handler results in the standard envelope with a request id', async () => {
    const res = await http().get('/v1/').expect(200);
    expect(res.body).toEqual({
      data: 'Hello World!',
      statusCode: 200,
      statusMessage: 'OK',
      spendTime: expect.stringMatching(/ms$/),
    });
    expect(res.headers['x-request-id']).toEqual(expect.any(String));
  });

  it('keeps a returned object with a data field intact and applies ResponseBuilder messages', async () => {
    const plain = await http().get('/v1/data').expect(200);
    expect(plain.body.data).toEqual({ data: { version: '1.00' } });

    const built = await http().get('/v1/decorator-test').expect(200);
    expect(built.body).toMatchObject({
      data: { message: 'This is a test for the decorator' },
      statusCode: 203,
      clientMessage: 'This is a client message',
    });
  });

  it('maps thrown errors to the error envelope', async () => {
    const notFound = await http().get('/v1/not-found').expect(404);
    expect(notFound.body).toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
      path: '/v1/not-found',
    });
    const crash = await http().get('/v1/error').expect(500);
    expect(crash.body.code).toBe('INTERNAL_SERVER_ERROR');
  });

  it('defaults pagination and rejects invalid or unknown query fields with 400', async () => {
    const list = await http().get('/v1/pagination-example').expect(200);
    expect(list.body.data.pagination).toMatchObject({ page: 1, limit: 10 });

    const badLimit = await http()
      .get('/v1/pagination-example?limit=abc')
      .expect(400);
    expect(Array.isArray(badLimit.body.systemMessage)).toBe(true);
    await http().get('/v1/pagination-example?limit=101').expect(400);
    await http().get('/v1/pagination-example?foo=1').expect(400);
  });

  it('replays the cached response for the same request id', async () => {
    const first = await http().get('/v1/').set('x-request-id', 'e2e-cache');
    expect(first.headers['x-cache-status']).toBe('MISS');
    const second = await http().get('/v1/').set('x-request-id', 'e2e-cache');
    expect(second.headers['x-cache-status']).toBe('HIT');
  });

  it('protects every API docs path with basic auth', async () => {
    for (const path of ['/api', '/api-json', '/api-yaml', '/docs'])
      await http().get(path).expect(401);
    await http().get('/api-json').auth('admin', 'admin').expect(200);
  });

  it('lets cross-origin browsers send and read the request id', async () => {
    const preflight = await http()
      .options('/v1/')
      .set('Origin', 'https://app.example')
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'x-request-id')
      .expect(204);
    expect(preflight.headers['access-control-allow-headers']).toMatch(
      /x-request-id/,
    );
    const res = await http().get('/v1/').set('Origin', 'https://app.example');
    expect(res.headers['access-control-expose-headers']).toMatch(
      /x-request-id/,
    );
  });
});
