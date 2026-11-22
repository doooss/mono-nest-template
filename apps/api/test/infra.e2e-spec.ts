// 선택 인프라 (Redis · DynamoDB) — env 로 켜면 모듈이 로드되고 헬스체크 · 클라이언트가 실제로 동작하는지.
// DynamoDB = @extenddb/dev 메모리 서버 (Docker 불필요). Redis = REDIS_TEST_URL 이 있을 때만 (CI 는 redis 서비스),
// REDIS_TEST_CLUSTER=true 면 클러스터 모드 (ElastiCache 클러스터 · Serverless 경로).
import {
  CreateTableCommand,
  waitUntilTableExists,
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from '@aws-sdk/lib-dynamodb';
import { start } from '@extenddb/dev';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { DYNAMODB } from '../src/infra/dynamodb/dynamodb.module';
import { REDIS, RedisConnection } from '../src/infra/redis/redis.module';

const ENV_KEYS = [
  'DYNAMODB_ENABLED',
  'DYNAMODB_ENDPOINT',
  'AWS_REGION',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'REDIS_URL',
  'REDIS_CLUSTER',
];

describe('Optional infra (e2e)', () => {
  let app: NestExpressApplication;
  let stopDynamo: () => Promise<void>;
  const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  const redisUrl = process.env.REDIS_TEST_URL;

  beforeAll(async () => {
    const dynamo = await start({ memory: true });
    stopDynamo = () => dynamo.stop();
    Object.assign(process.env, {
      DYNAMODB_ENABLED: 'true',
      DYNAMODB_ENDPOINT: dynamo.endpoint,
      AWS_REGION: dynamo.region,
      AWS_ACCESS_KEY_ID: dynamo.credentials.accessKeyId,
      AWS_SECRET_ACCESS_KEY: dynamo.credentials.secretAccessKey,
    });
    if (redisUrl) process.env.REDIS_URL = redisUrl;
    if (process.env.REDIS_TEST_CLUSTER === 'true')
      process.env.REDIS_CLUSTER = 'true';
    // ConditionalModule 은 AppModule 을 처음 import 할 때 env 를 읽는다 → env 설정 뒤에 import
    const { createApp } = await import('./create-app');
    app = await createApp();
  });

  afterAll(async () => {
    await app?.close();
    await stopDynamo?.();
    for (const [k, v] of Object.entries(saved))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
  });

  it('reports the optional stores in the health check', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/health')
      .expect(200);
    expect(res.body.data.details).toMatchObject({
      database: { status: 'up' }, // DB 블록 — DB 를 끄면 제거
      dynamodb: { status: 'up' },
      ...(redisUrl && { redis: { status: 'up' } }),
    });
  });

  it('round-trips a document through DynamoDB', async () => {
    const db = app.get<DynamoDBDocumentClient>(DYNAMODB);
    await db.send(
      new CreateTableCommand({
        TableName: 'items',
        BillingMode: 'PAY_PER_REQUEST',
        AttributeDefinitions: [{ AttributeName: 'pk', AttributeType: 'S' }],
        KeySchema: [{ AttributeName: 'pk', KeyType: 'HASH' }],
      }),
    );
    await waitUntilTableExists(
      { client: db, maxWaitTime: 30, minDelay: 1 },
      { TableName: 'items' },
    );
    await db.send(
      new PutCommand({
        TableName: 'items',
        Item: { pk: 'a', count: 1, missing: undefined },
      }),
    );
    const { Item } = await db.send(
      new GetCommand({ TableName: 'items', Key: { pk: 'a' } }),
    );
    expect(Item).toEqual({ pk: 'a', count: 1 });
  });

  (redisUrl ? it : it.skip)('sets and reads a key through Redis', async () => {
    const redis = app.get<RedisConnection>(REDIS);
    await redis.set('e2e:key', 'v', { EX: 10 });
    expect(await redis.get('e2e:key')).toBe('v');
  });
});
