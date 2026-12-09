# NestJS

`apps/api` 코드에 적용.

## Stack

| 영역 | 선택 |
| --- | --- |
| Runtime | Node 24 (engines ≥22.17) + pnpm 12 + Turborepo |
| Framework | NestJS 12 (ESM 전용 — 앱은 CommonJS, `require(esm)` 로 로드) + Express |
| DB | MikroORM 7 (`@mikro-orm/sqlite`, legacy 데코레이터 + reflect-metadata) — 기본 SQLite 파일 (`DB_DATABASE`), Postgres 전환 가능 |
| AI | `@nestjs/ai` + Vercel AI SDK 7 — Anthropic · OpenAI · Gemini (`ai/ai.config.ts`) |
| Language | TypeScript 6 (TS 7 은 ts-jest · typescript-eslint 미지원) |
| Validation | `class-validator` / `class-transformer` (HTTP DTO) · `zod` 4 (env · 외부 응답) |
| Docs | Swagger `/api` · ReDoc `/docs` (basic auth) |
| Test | Jest 30 + ts-jest · supertest (e2e). Nest 12 가 ESM 이라 `NODE_OPTIONS=--experimental-vm-modules` (스크립트에 포함) |

URI 버저닝 기본 `v1` → 모든 라우트 `/v1/...` (`@Version('2')` 로 개별 상향).

## 모듈

```
apps/api/src/modules/<feature>/
  <feature>.module.ts · <feature>.controller.ts · <feature>.service.ts
  dto/                 요청 DTO
  entities/            이 모듈 소유 entity
  clients/             외부 API (timeout + zod)
```

- 새 기능 = 모듈 폴더 + `app.module.ts` 등록.
- 다른 모듈 사용 = 그 모듈 service 주입 (`exports` 는 service). 남의 repository 를 직접 주입하지 않는다.
- 2개 이상 앱이 쓰는 인프라 → `packages/nestjs-common` ([monorepo.md](monorepo.md)).

## 계층

`controller` (HTTP · DTO · guard) → `service` (로직) → repository / `clients/`. controller 에 DB · 외부 HTTP 호출, service 에 `req` / `res` 를 두지 않는다.

## API 경계

- **요청**: body / query / param = `class-validator` DTO. 전역 `ValidationPipe` (`whitelist` + `forbidNonWhitelisted` + `transform`).
- **목록**: `PaginateQueryDto` + `PaginationBuilder` (`@repo/nestjs-common`). `limit` 상한은 DTO 에.
- **응답**: `StandardResponseInterceptor` 가 감싼다 — 래퍼를 손으로 만들지 않는다 (메시지 지정 = `ResponseBuilder`).
- **에러**: service 는 throw. 비즈니스 에러 = `AppBaseError(ErrorCode, clientMessage, systemMessage, status)`, HTTP 표준 = `HttpException` 계열. 포맷은 `AllExceptionsFilter`.
- **설정**: `ConfigService<EnvConfig>`. 새 env → [security.md](security.md).

응답 / 에러 포맷 = `@repo/types` `response.ts` 타입 + `StandardResponseInterceptor` · `AllExceptionsFilter` (`@repo/nestjs-common`), 계약은 `apps/api/test/*.e2e-spec.ts` 가 고정한다.

## MikroORM

- entity = 소유 모듈 `entities/`, 데코레이터는 `@mikro-orm/decorators/legacy`, 컬럼 `type` 명시 (reflect-metadata 는 타입을 추론하지 못함). 기본값 있는 속성은 `T & Opt`.
- 등록 = 소유 모듈의 `MikroOrmModule.forFeature([Entity])` (autoLoadEntities). 주입 = `@InjectRepository(Entity)` → `EntityRepository<Entity>`.
- 공통 컬럼 = `BaseEntity` (`id` · `createdAt` · `updatedAt` · `deletedAt`). soft delete 조회 조건은 `BaseService` 가 붙인다 (MikroORM 내장 soft delete 없음).
- 저장 = `em.persist(entity).flush()` — 변경 감지가 자동이 아니다. 요청 밖(타이머 · 큐)에서는 `em.fork()`.
- `DB_SYNCHRONIZE` = 부팅 시 `schema.update({ safe: true })` (production 외 기본 on, Docker 이미지 on — migration 이 아직 없으므로). migration 도입 시 production 은 off.
- 쿼리 값은 바인딩. raw 조건은 `raw((alias) => …)` (`@mikro-orm/sqlite`), DB 종속 함수(`json_extract`)는 사용 DB 확인 후.

## 선택 인프라

- Redis · ElastiCache = `infra/redis` (`@Inject(REDIS)`), DynamoDB = `infra/dynamodb` (`@Inject(DYNAMODB)`, DocumentClient). env 가 있을 때만 로드 (`ConditionalModule`) — 쓰는 서비스는 모듈이 꺼진 경우를 고려하거나, 그 기능을 켤 때 env 를 필수로 바꾼다.
- DynamoDB 테이블은 IaC 가 만든다. 코드가 만들면 ACTIVE 까지 기다린다 (`waitUntilTableExists`).
- Redis 키는 접두사 + TTL (`app:<도메인>:<id>`, `EX`). 클러스터 모드에서 여러 키 명령은 같은 해시 슬롯(`{tag}`)이어야 한다.

## AI

- `AiService` (`@nestjs/ai`) 주입 → `generateText` · `generateObject` (zod schema) · `streamText`. 모델 이름 = `default` · `fast` · `anthropic` · `openai` · `gemini` (생략 = `default`).
- 모델 · 프로바이더 추가 = `ai/ai.config.ts` + env 스키마 + `turbo.json` `globalEnv`. 키는 env 로만.
- 프롬프트 · 응답 전문을 로그에 남기지 않는다 ([security.md](security.md)). 공개 엔드포인트로 노출하면 인증 · rate limit 필수 (호출 비용).
