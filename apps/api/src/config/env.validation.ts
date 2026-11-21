import { z } from 'zod';

/** `ALLOWED_ORIGINS` (comma list) → origin 배열. 빈 항목 제거. */
export function parseAllowedOrigins(value: string): string[] {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/** `true` / `1` / `false` / `0` (대소문자 무시) → boolean. 그 외 = 검증 실패. */
const booleanFlag = z
  .string()
  .transform((v) => v.trim().toLowerCase())
  .pipe(z.enum(['true', 'false', '1', '0']))
  .transform((v) => v === 'true' || v === '1');

export const DEFAULT_SWAGGER_PASSWORD = 'admin';

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['local', 'dev', 'qa', 'production']).default('local'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    SERVICE_NAME: z.string().default('api'),

    // CORS — comma list. production 은 명시 필수 ('*' 불가), 그 외 기본 '*'
    ALLOWED_ORIGINS: z.string().default('*'),

    // Database (SQLite 파일 — apps/api 기준 상대 경로)
    DB_DATABASE: z.string().default('database.sqlite'),
    // 스키마 자동 동기화. 기본 = production 이 아닐 때만. migration 이 없는 SQLite 템플릿의 컨테이너는 true 로 둔다
    DB_SYNCHRONIZE: booleanFlag.optional(),

    // Swagger / ReDoc / OpenAPI JSON basic auth
    SWAGGER_USER: z.string().default('admin'),
    SWAGGER_PASSWORD: z.string().default(DEFAULT_SWAGGER_PASSWORD),

    // Redis · ElastiCache (선택) — REDIS_URL 이 있으면 RedisModule 로드. rediss:// = TLS
    REDIS_URL: z.string().url().optional(),
    // ElastiCache 클러스터 모드 · Serverless = true (노드 발견 · 슬롯 라우팅)
    REDIS_CLUSTER: booleanFlag.default(false),
    // ElastiCache AUTH 토큰 등 (URL 에 넣어도 된다)
    REDIS_PASSWORD: z.string().optional(),

    // DynamoDB (선택) — true 면 DynamoDbModule 로드. 자격 증명 = AWS SDK 기본 체인
    DYNAMODB_ENABLED: booleanFlag.default(false),
    AWS_REGION: z.string().default('ap-northeast-2'),
    // 로컬 ExtendDB = http://127.0.0.1:18080 (region us-east-1). AWS 에서는 비운다
    DYNAMODB_ENDPOINT: z.string().url().optional(),

    // AI (@nestjs/ai) — 키가 있는 프로바이더만 fallback 에 들어간다. 키 없이도 부팅된다
    AI_DEFAULT_PROVIDER: z
      .enum(['anthropic', 'openai', 'gemini'])
      .default('anthropic'),
    ANTHROPIC_API_KEY: z.string().optional(),
    OPENAI_API_KEY: z.string().optional(),
    GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
    AI_ANTHROPIC_MODEL: z.string().default('claude-opus-5-5'),
    AI_ANTHROPIC_FAST_MODEL: z.string().default('claude-haiku-5-5'),
    AI_OPENAI_MODEL: z.string().default('gpt-5.5'),
    AI_GEMINI_MODEL: z.string().default('gemini-pro-latest'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'local') return;
    // 배포 환경(dev · qa · production)은 문서 기본 비밀번호(admin) 금지
    if (env.SWAGGER_PASSWORD === DEFAULT_SWAGGER_PASSWORD) {
      ctx.addIssue({
        code: 'custom',
        path: ['SWAGGER_PASSWORD'],
        message: `${env.NODE_ENV} 에서는 SWAGGER_PASSWORD 를 기본값(admin)이 아닌 값으로 지정해야 한다`,
      });
    }
    if (env.NODE_ENV !== 'production') return;
    const origins = parseAllowedOrigins(env.ALLOWED_ORIGINS);
    if (origins.length === 0 || origins.includes('*')) {
      ctx.addIssue({
        code: 'custom',
        path: ['ALLOWED_ORIGINS'],
        message:
          'production 에서는 ALLOWED_ORIGINS 를 명시해야 한다 (comma list, "*" 불가)',
      });
    }
  })
  .transform((env) => ({
    ...env,
    DB_SYNCHRONIZE: env.DB_SYNCHRONIZE ?? env.NODE_ENV !== 'production',
  }));

export type EnvConfig = z.infer<typeof envSchema>;

/** 빈 문자열(`PORT=`) = 미설정으로 취급 → 스키마 기본값 적용. */
export function dropEmptyValues(
  config: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(Object.entries(config).filter(([, v]) => v !== ''));
}

export function validate(config: Record<string, unknown>) {
  const result = envSchema.safeParse(dropEmptyValues(config));

  if (!result.success) {
    console.error(
      `❌ Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
    throw new Error('Invalid environment variables');
  }

  return result.data;
}
