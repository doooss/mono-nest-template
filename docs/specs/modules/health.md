---
entity: module
name: health
code: [apps/api/src/modules/health]
updated: 2026-11-21
refs: 261121_001_monorepo-bootstrap
---

# health

> 프로세스 + DB 연결 상태 확인. 로드밸런서 / 컨테이너 헬스체크용.

## 표면 (API)

| Method | Path | Auth | Request | Response (`data`) | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/health` | — | 없음 | `{ status: "ok", info: { database: { status: "up" } }, error: {}, details: { database: { status: "up" } } }` | 503 (DB 실패) |

## 흐름

1. `HealthController.check()` → `@nestjs/terminus` `HealthCheckService.check([...])`.
2. 지표: `MikroOrmHealthIndicator.pingCheck('database')` + 선택 인프라가 로드됐으면 `redis` (PING) · `dynamodb` (ListTables).
3. 전부 up → 200 + 공통 래퍼. 하나라도 down → terminus 가 `ServiceUnavailableException` throw.

## 규칙 · 불변조건

- **R1** — WHEN DB ping 성공 THEN 200, `data.status = "ok"`.
- **R2** — 외부 네트워크(외부 API ping 등)를 지표에 넣지 않는다 — 외부 장애가 곧 헬스체크 실패 / 배포 실패가 되므로.
- **R3** — 인증 · 캐시 없음 (매 요청 실측).

## 예외 케이스

| 케이스 | 동작 | 근거 |
| --- | --- | --- |
| DB down | HTTP 503. 공통 에러 포맷으로 변환되며 `code: INTERNAL_SERVER_ERROR`, `message: 오류가 발생했습니다.`, `data: null` — terminus 상세(`error` / `details`)는 응답에서 사라진다 | `AllExceptionsFilter` 매핑 (코드 해석, 테스트 없음) |

## 알려진 한계

- DB down 시 어떤 지표가 실패했는지 응답에 남지 않음 (위 예외 케이스). 필요하면 health 경로를 필터 예외로 두는 task 필요.
- 응답은 전역 래퍼 안 — `body.data.status`. e2e 가 main.ts 와 같은 `configureApp` 으로 검증한다.

## 의존

- 주입: `HealthCheckService`, `MikroOrmHealthIndicator` (`TerminusModule`), 선택 `RedisHealthIndicator` · `DynamoDbHealthIndicator` (`@Optional`)
- export: 없음
- 외부: 없음

## 근거

- `apps/api/src/modules/health/health.controller.ts`
- `apps/api/src/modules/health/health.module.ts`
- `apps/api/test/health.e2e-spec.ts`
