---
entity: module
name: otel
code: [apps/api/src/modules/otel]
updated: 2026-11-21
refs: 261121_005_db-optional
---

# otel

> 요청 단위 trace 로그(OpenTelemetry 호환 id)를 DB 테이블 `otel_logs` 에 버퍼링 저장하고 조회 API 를 제공한다. `app.module.ts` DB 블록 소속 — DB 를 끄면 함께 빠지고 아래 라우트는 404.

## 표면 (API)

| Method | Path | Auth | Request | Response (`data`) | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/otel/logs` | — | query `page`, `limit`, `startTime`, `endTime` (ISO), `traceId`, `userId`, `status` (`OK`\|`ERROR`), `method`, `path` (LIKE) | `Paginate<OtelLog>` — `requestTime` 최신순 | 400 검증 (`page` / `limit` 범위 포함) |
| GET | `/v1/otel/logs/errors` | — | query `limit` (기본 50) | `OtelLog[]` — `status = ERROR` 최신순 | — |
| GET | `/v1/otel/logs/slow` | — | query `threshold` ms (기본 1000), `limit` (기본 50) | `OtelLog[]` — `durationMs ≥ threshold` 느린 순 | — |
| GET | `/v1/otel/logs/trace/:traceId` | — | path `traceId` | `OtelLog[]` | — |
| GET | `/v1/otel/logs/user/:userId` | — | path `userId`, query `limit` (기본 100) | `OtelLog[]` | — |
| GET/POST | `/v1/examples/otel/*` | — | 예시 (`basic`, `custom-event`, `with-request-body`, `with-response-body`, `sensitive-data`, `custom-attributes`, `error`, `user/:id` …) | 예시 응답 | — |

조회 엔드포인트는 `@CacheByRequestId` — `/logs` 30s, `/errors` · `/slow` · `/user` 60s, `/trace` 120s.
모든 조회는 `enabled = true` 행만 대상.

## 흐름

기록 (서비스 API — HTTP 아님):

1. `OtelLogService.trackOtelLog(dto)` — `enabled === false` 면 무시, 아니면 메모리 버퍼에 push (fire-and-forget).
2. 버퍼 100건 도달 또는 5초 주기 → `setImmediate` 로 batch insert (`em.fork().insertMany` — 요청 컨텍스트 밖). 실패는 `Logger.warn` 후 버림.
3. 저장 시 `traceId` (32 hex) / `spanId` (16 hex) 없으면 생성, `attributes` 민감 키 마스킹 + 5KB 초과 시 절단.
4. 모듈 종료(`onModuleDestroy`) 시 남은 버퍼 저장.

## 규칙 · 불변조건

- **R1** — WHEN attributes 키가 `password` · `token` · `secret` · `apiKey` · `authorization` · `accessToken` · `refreshToken` THEN 값 `[REDACTED]` (최상위 키만).
- **R2** — WHEN attributes JSON > 5120자 THEN `{ _truncated: true, _originalSize, _message }` 로 대체.
- **R3** — 저장 실패가 요청 흐름에 영향을 주지 않는다 (버퍼 + 비동기).
- **R4** — `serviceName` 기본 = `SERVICE_NAME` env → `api`, `environment` 기본 = `NODE_ENV`.

## 예외 케이스

| 케이스 | 동작 | 근거 |
| --- | --- | --- |
| 빈 테이블 조회 | 200, `items: []`, `totalPages: 0`, `isLast: true` | 실측 (`GET /v1/otel/logs`) |
| batch insert 실패 | 로그 유실, 경고만 출력 | `otel-log.service.ts` `flush()` |
| 프로세스 강제 종료 (SIGKILL) | 버퍼 최대 5초 / 100건 유실 | 설계상 |

## 알려진 한계

- **`@OtelLog()` 데코레이터는 현재 no-op** — `OtelLogInterceptor` 가 provider 로만 등록되고 전역 / 컨트롤러에 적용되지 않아 HTTP 요청이 자동 기록되지 않는다. (적용 시 500 을 내던 dayjs import 는 수정됨 — 적용 자체는 미검증)
- `/trace/:traceId` 는 개수 제한이 없다.
- `/errors` · `/slow` · `/user` 의 `limit` / `threshold` 는 DTO 없이 숫자 변환만 (`?threshold=abc` → NaN → 기본값). 상한 없음.
- SQLite 전용 — `method` · `path` 필터의 `raw(json_extract(…, '$."http.method"'))`. Postgres 전환 시 수정. 컬럼명은 MikroORM 기본 snake_case (`trace_id` …).
- 인터셉터를 연결하면 요청 / 응답 body 를 저장할 수 있다 — 중첩 필드 · 응답 래퍼 안쪽은 마스킹되지 않고 `http.url` 에 쿼리 문자열이 남는다. 연결 전에 마스킹 보강 필요.
- 조회 API 에 인증이 없다 (운영 노출 시 guard 필요).

## 의존

- 주입: `EntityRepository<OtelLogEntity>` (`MikroOrmModule.forFeature`)
- export: `OtelLogService`, `OtelLogInterceptor`
- 외부: 없음 (OTLP exporter 미연결)

## 근거

- `apps/api/src/modules/otel/controllers/otel-log.controller.ts`
- `apps/api/src/modules/otel/services/otel-log.service.ts`
- `apps/api/src/modules/otel/entities/otel-log.entity.ts`
- `apps/api/src/modules/otel/otel.module.ts`
- `apps/api/test/otel-log.e2e-spec.ts`
