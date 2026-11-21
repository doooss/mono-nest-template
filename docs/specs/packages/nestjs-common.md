---
entity: package
name: '@repo/nestjs-common'
code: [packages/nestjs-common/src]
updated: 2026-11-21
refs: 261121_001_monorepo-bootstrap
---

# @repo/nestjs-common

> 앱 간 공유 Nest 인프라. tsc → `dist`, `import { … } from '@repo/nestjs-common'` (barrel 만 — 하위 경로 import 는 공용 tsconfig 의 moduleResolution(node10)에서 타입 해석 불가).
> Nest · MikroORM · class-validator · cache-manager 는 peerDependency — 앱과 같은 인스턴스를 쓴다.

## 표면 (공개 API)

| export | 종류 | 역할 |
| --- | --- | --- |
| `BaseEntity` | abstract entity (MikroORM) | `id` (integer PK) · `createdAt` · `updatedAt` (`onUpdate`) · `deletedAt` (soft delete 표시) |
| `BaseService<T>` | abstract service (`EntityRepository<T>`) | `paginate` (id desc) · `findAll` · `findOne` (`id` 가 null / undefined 면 `null`) · `create` · `update` · `remove` · `softRemove` — 조회는 전부 `deletedAt` 없는 행만 |
| `PaginateQueryDto` | DTO | `page` 1 이상 정수 (기본 1) · `limit` 1~100 정수 (기본 10) |
| `PaginationBuilder.build` | util | `Paginate<T> = { items, pagination: { total, page, limit, totalPages, isLast } }` |
| `ErrorCode` | enum | `INTERNAL_SERVER_ERROR` · `INVALID_INPUT` · `UNAUTHORIZED` · `FORBIDDEN` · `NOT_FOUND` · `BAD_REQUEST` · `TOO_MANY_REQUESTS` · `USER_NOT_FOUND` · `ALREADY_EXISTS` |
| `AppBaseError` | Error | `(code, clientMessage, systemMessage, status = 500, data = null)` |
| `AllExceptionsFilter({ exposeInternalErrors })` | filter | 에러 → 공통 에러 포맷 ([공통 규약](../README.md#에러-응답--allexceptionsfilter)). `exposeInternalErrors: false` = 5xx `systemMessage` 가림 |
| `StandardResponseInterceptor` | interceptor | 성공 → 공통 래퍼 ([공통 규약](../README.md#성공-응답--standardresponseinterceptor)). `StreamableFile` 은 통과 |
| `ResponseBuilder.build` → `BuiltResponse` · `EnforceStandardResponse` | util · decorator | 메시지 지정 응답 (인터셉터가 `BuiltResponse` 클래스로 식별) / 메타데이터 표시 (현재 읽는 곳 없음) |
| `RequestIdMiddleware` | middleware | `x-request-id` 부여 (클라이언트 값 우선, 없으면 10초 버킷 지문 해시) |
| `CacheByRequestId(ttlSeconds = 10)` · `RequestIdCacheInterceptor` | decorator · interceptor | method + URL + request id 키로 래핑된 응답 캐시 (`CACHE_MANAGER`) |

## 흐름

앱이 `app.setup.ts` (`configureApp`) / `app.module.ts` 에서 조립한다 — 순서는 [flows/http-request.md](../flows/http-request.md).

## 규칙 · 불변조건

- **R1** — 패키지는 앱 코드를 import 하지 않는다. 앱 전용 설정(env 스키마 등)은 앱에 둔다.
- **R2** — WHEN `RequestIdMiddleware` 가 id 를 생성 THEN 같은 method · path · params · query · body 의 요청은 10초 버킷 안에서 같은 id → `CacheByRequestId` 캐시 키로 쓰인다.
- **R3** — `BaseService.update` 는 update 후 `findOne` 재조회 결과를 반환 (없으면 `null`).

## 예외 케이스

| 케이스 | 동작 | 근거 |
| --- | --- | --- |
| 클라이언트가 같은 `x-request-id` 를 다른 경로 / 쿼리에 재사용 | 키가 달라 MISS — 각자 정상 처리 | 실측 (키 = method + URL + id) |
| `limit=0` 을 builder 에 그대로 전달 | `totalPages` = Infinity → JSON `null`, `isLast: false` | `PaginationBuilder.build` |

## 알려진 한계

- request id 캐시에 사용자 구분이 없다 — 인증 응답에 `@CacheByRequestId` 를 쓰려면 키에 사용자 id 추가 필요.
- 하위 경로 import (`@repo/nestjs-common/paginate`) 는 런타임만 동작, 타입 해석 실패.
- `EnforceStandardResponse` 메타데이터를 읽는 코드가 없다.

## 의존

- peer: `@nestjs/common` · `@nestjs/core` · `@nestjs/swagger` · `@nestjs/cache-manager` · `cache-manager` · `@mikro-orm/core` · `@mikro-orm/decorators` · `class-validator` · `class-transformer` · `reflect-metadata` · `rxjs`
- 직접: `@repo/types` (응답 / 에러 타입) · `dayjs` (request id 버킷)

## 근거

- `packages/nestjs-common/src/index.ts` (barrel)
- `packages/nestjs-common/src/{base,decorators,errors,filters,interceptors,middleware}/` · `paginate.ts` · `consts/error-code.ts`
