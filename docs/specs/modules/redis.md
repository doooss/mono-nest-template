---
entity: module
name: redis
code: [apps/api/src/infra/redis]
updated: 2026-11-21
refs: 261121_001_monorepo-bootstrap
---

# redis (선택 — Redis · ElastiCache)

> `REDIS_URL` 이 있을 때만 로드되는 global 모듈. 연결 하나를 `REDIS` 토큰으로 주입한다 (node-redis).

## 표면 (API)

HTTP 표면 없음. 서비스 API = `@Inject(REDIS) redis: RedisConnection` (`createClient` 또는 `createCluster` 결과) · `RedisHealthIndicator`.

| env | 의미 |
| --- | --- |
| `REDIS_URL` | `redis://…` (평문) · `rediss://…` (TLS). 없으면 모듈 미로드 |
| `REDIS_CLUSTER` | `true` = 클러스터 클라이언트 (ElastiCache 클러스터 모드 · Serverless). 기본 `false` |
| `REDIS_PASSWORD` | AUTH 토큰 (URL 에 넣어도 된다) |

## 흐름

1. 부팅 — `ConditionalModule` 이 `REDIS_URL` 존재를 보고 `RedisModule` 을 로드.
2. `createRedisConnection(env)` → `error` 이벤트 로그 등록 → `connect()` (연결 실패 = 부팅 실패).
3. 헬스체크 — `PING` (클러스터는 임의 노드로). 종료 시 `close()`.

## 규칙 · 불변조건

- **R1** — WHEN `REDIS_CLUSTER=true` THEN `createCluster({ rootNodes: [{ url }] })`, 발견한 노드에도 TLS(`rediss://` 이면) · 비밀번호를 적용한다.
- **R2** — 연결 오류는 로그로만 — 클라이언트가 재연결한다 (처리하지 않은 `error` 이벤트로 프로세스가 죽지 않게).
- **R3** — 모듈이 로드되면 `/v1/health` 에 `redis` 지표가 추가된다.

## 예외 케이스

| 케이스 | 동작 | 근거 |
| --- | --- | --- |
| `REDIS_URL` 없음 | 모듈 미로드, 헬스체크에 redis 없음 | `infra.e2e-spec.ts` (Redis 없이 실행) |
| 단일 노드 클러스터 (슬롯 전체) | 클러스터 클라이언트로 set / get · PING 정상 | `REDIS_TEST_CLUSTER=true` e2e (실측) |
| 부팅 시 Redis 접속 불가 | `connect()` 실패 → 부팅 실패 | `redis.module.ts` |

## 알려진 한계

- ElastiCache IAM 인증 (SigV4 토큰 · 15분 갱신) 미구현 — AUTH 토큰 방식만.
- TLS 경로는 실측하지 않음 (로컬 Redis 는 평문).
- cache-manager(request-id 캐시)는 여전히 메모리 — Redis 로 옮기려면 `@keyv/redis` store.

## 의존

- `redis` (node-redis 6) · `@nestjs/terminus` `HealthIndicatorService`
- export: `REDIS` · `RedisHealthIndicator` (global)

## 근거

- `apps/api/src/infra/redis/redis.module.ts` · `apps/api/test/infra.e2e-spec.ts`
