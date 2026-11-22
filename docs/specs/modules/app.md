---
entity: module
name: app
code: [apps/api/src/app.controller.ts, apps/api/src/app.service.ts, apps/api/src/app.module.ts]
updated: 2026-11-21
refs: 261121_005_db-optional
---

# app (루트 모듈 · 예시 엔드포인트)

> 앱 조립(`AppModule`)과 공통 규약 시연용 예시 엔드포인트. 실제 기능 추가 시 예시 라우트는 지워도 된다.

## 표면 (API)

| Method | Path | Auth | Request | Response (`data`) | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1` | — | — | `"Hello World!"` (캐시 10s) | — |
| GET | `/v1/pagination-example` | — | query `page`, `limit` | `Paginate<SampleJob>` — 고정 1건, `total: 100` (캐시 10s) | 400 (정의 안 된 query 필드 · `page` / `limit` 범위 밖) |
| GET | `/v1/status` | — | — | `{ value: "Object Storage Service is running" }` | — |
| GET | `/v1/data` | — | — | `{ version: "1.00" }` (핸들러의 `data` 래핑이 풀림) | — |
| GET | `/v1/decorator-test` | — | — | `{ message }` + `clientMessage` / `systemMessage`, body `statusCode: 203` | — |
| GET | `/v1/error` | — | — | — | 500 `INTERNAL_SERVER_ERROR` |
| GET | `/v1/not-found` | — | — | — | 404 `NOT_FOUND` |
| GET | `/v2/hello` | — | — | `{ message: "Hello from v2!" }` | — |

## 흐름

`AppModule` 구성 (요청 처리 순서는 [flows/http-request.md](../flows/http-request.md)):

1. `ConfigModule` (global) — `.env.<NODE_ENV>` 로드 + zod 검증 (`config/env.validation.ts`). 실패 시 부팅 중단.
2. **DB 블록** (기본 on) — `DatabaseModule` (`database/database.module.ts`): MikroORM SQLite `DB_DATABASE`, 엔티티 = 각 모듈 `forFeature` (autoLoadEntities), 요청마다 EntityManager fork. `DB_SYNCHRONIZE` 면 부팅 시 `schema.update({ safe: true })` (기본: production 외 true, Docker 이미지 true). + `OtelModule` (`otel_logs` 테이블 — DB 필요).
   `AiModule` (global) — `AiService` 모델 구성 ([ai](ai.md)).
3. `CacheModule` (in-memory Keyv, global, 기본 ttl 5s) · `ThrottlerModule` (등록만).
4. `HealthModule` · 선택 인프라 `RedisModule` · `DynamoDbModule` (env 가 있을 때만, [redis](redis.md) · [dynamodb](dynamodb.md)).
5. 전역: `RequestIdMiddleware` (모든 라우트) · `RequestIdCacheInterceptor` (APP_INTERCEPTOR).

DB 를 쓰지 않으면 DB 블록 (`// DB 블록` 표시 import 2줄 + imports 2줄)을 주석 처리한다 ([ADR-0009](../../adr/0009-db-off-by-comment.md)). 함께 `DB 블록` 표시가 붙은 e2e 를 정리한다 — otel-log e2e 삭제, health · infra e2e 의 `database` 단언 제거.

## 규칙 · 불변조건

- **R1** — WHEN `NODE_ENV=production` 이고 `ALLOWED_ORIGINS` 미설정 / `*` 포함 / 빈 목록, 또는 `NODE_ENV` 가 `local` 이 아니고 `SWAGGER_PASSWORD` 가 기본값 `admin` THEN 부팅 실패 — 사유가 로그에 한 줄씩.
- **R2** — 스키마 맞춤 = `DB_SYNCHRONIZE` (`true|false|1|0`), 미설정 시 `NODE_ENV !== 'production'`. safe 모드 — 테이블 · 컬럼 삭제 없음 (엔티티에서 지운 컬럼은 DB 에 남는다).
- **R3** — 로그 레벨: production = error · warn · log / qa = + debug · verbose / 그 외 Nest 기본.
- **R4** — env 값이 빈 문자열(`PORT=`)이면 미설정으로 보고 기본값 적용.
- **R5** — WHEN DB 블록을 끔 THEN MikroORM 초기화 · 스키마 동기화 · SQLite 파일 생성 없음, `/v1/otel/*` · `/v1/examples/otel/*` 404, health 는 `database` 지표 없이 판정. `DB_DATABASE` · `DB_SYNCHRONIZE` 는 env 검증만 되고 쓰이지 않는다 (`DB_SYNCHRONIZE=yes` 는 여전히 부팅 실패).

## 예외 케이스

| 케이스 | 동작 | 근거 |
| --- | --- | --- |
| production + `ALLOWED_ORIGINS` 없음 · dev / qa / production + 기본 Swagger 비밀번호 | exit 1, `Invalid environment variables` + 필드별 사유 | `env.validation.spec.ts` |
| `PORT=` (빈 값) | 3000 으로 기동 | `env.validation.spec.ts › treats empty strings as unset` |
| `DB_SYNCHRONIZE=yes` | 부팅 실패 (true/false/1/0 만) | `env.validation.spec.ts` |
| DB 블록 끔 | 부팅 · `/v1` 200 · `/v1/health` 200 (`details: {}`) · SQLite 파일 없음 · 안내대로 e2e 정리 시 check-types · lint · e2e green | 실측 (DB 블록 주석 처리 후 `node dist/main.js` · `pnpm test:e2e`) |
| DB 블록 중 `DatabaseModule` 만 끔 | 부팅 실패 (`OtelModule` `forFeature` 가 MikroORM 요구) | DB 블록 단위로 끈다 |
| 정의 안 된 query 필드 | 400 (`forbidNonWhitelisted`) | `app.setup.ts` ValidationPipe |
| `pagination-example?limit=abc` · `limit=101` · `page=0` | 400, `systemMessage` = 위반 메시지 배열 | e2e `defaults pagination and rejects invalid…` |
| `/v1/data` (반환값에 `data` 속성) | `{ data: { data: { version } } }` — 변형 없이 감쌈 | e2e `keeps a returned object…` |

## 알려진 한계

- `ThrottlerModule` 이 등록돼 있지만 `ThrottlerGuard` 미적용 → rate limit 없음.
- `CacheModule.register({ max: 100 })` 의 `max` 는 cache-manager 7 에서 무시된다 — 항목 수 상한 없음, 만료 키는 다시 읽힐 때만 정리. 고유 `x-request-id` 를 계속 보내면 메모리가 늘어난다 (상한 있는 store 도입 필요).

## 의존

- 주입: `AppService`
- export: 없음
- 외부: 없음

## 근거

- `apps/api/src/app.module.ts` · `apps/api/src/app.controller.ts` · `apps/api/src/app.setup.ts` · `apps/api/src/database/database.module.ts`
- `apps/api/src/config/env.validation.ts` · `env.validation.spec.ts`
- `apps/api/test/app.e2e-spec.ts`
