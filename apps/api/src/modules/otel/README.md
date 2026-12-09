# otel

요청 단위 trace 로그(OpenTelemetry 호환 id)를 DB 테이블 `otel_logs` 에 버퍼링 저장하고 `/v1/otel/logs*` 조회 API 를 제공한다. `app.module.ts` DB 블록 소속 — DB 를 끄면 함께 빠진다. 동작 = 이 폴더 코드 + [otel-log e2e](../../../test/otel-log.e2e-spec.ts).

## 알려진 한계

- **`@OtelLog()` 데코레이터는 현재 no-op** — `OtelLogInterceptor` 가 provider 로만 등록되고 전역 / 컨트롤러에 적용되지 않아 HTTP 요청이 자동 기록되지 않는다.
- 인터셉터를 연결하면 요청 / 응답 body 를 저장할 수 있다 — 중첩 필드 · 응답 래퍼 안쪽은 마스킹되지 않고 `http.url` 에 쿼리 문자열이 남는다. 연결 전에 마스킹 보강 필요.
- 조회 API 에 인증이 없다 (운영 노출 시 guard 필요). `/trace/:traceId` 는 개수 제한이 없고, `/errors` · `/slow` · `/user` 의 `limit` / `threshold` 는 상한이 없다.
- SQLite 전용 — `method` · `path` 필터의 `raw(json_extract(…, '$."http.method"'))`. Postgres 전환 시 수정.
