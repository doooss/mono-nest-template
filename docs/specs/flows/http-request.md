---
entity: flow
name: http-request
code: [apps/api/src/app.setup.ts, apps/api/src/app.module.ts, packages/nestjs-common/src]
updated: 2026-11-21
refs: 261121_001_monorepo-bootstrap
---

# HTTP 요청 처리

> 요청이 들어와 표준 응답 / 에러로 나갈 때까지 거치는 계층과 순서.

## 참여 개체

| 개체 | 등록 위치 | 역할 |
| --- | --- | --- |
| express 미들웨어 | `app.setup.ts` `configureApp` (등록 순서 = 처리 순서) | compression · cookie-parser · CORS · 정적 파일 · `/api` `/api-json` `/api-yaml` `/docs` basic auth · body-parser |
| `RequestIdMiddleware` | `AppModule.configure` (Nest 미들웨어) | `x-request-id` 부여 |
| `RequestIdCacheInterceptor` | `APP_INTERCEPTOR` (바깥쪽) | request id 캐시 |
| `StandardResponseInterceptor` | `useGlobalInterceptors` (안쪽) | 성공 래퍼 |
| `ValidationPipe` | `useGlobalPipes` | DTO 검증 / 변환 |
| `AllExceptionsFilter` | `useGlobalFilters` | Nest 처리 중 예외 → 공통 에러 포맷 |

## 흐름

Nest 실행 순서 = 미들웨어 → guard → interceptor → pipe → handler. 전역 interceptor 는 `APP_INTERCEPTOR` 가 `useGlobalInterceptors` 보다 바깥.

```mermaid
sequenceDiagram
  participant C as Client
  participant E as express 계층
  participant M as RequestIdMiddleware
  participant K as CacheInterceptor
  participant W as StandardResponse
  participant P as ValidationPipe
  participant H as Controller
  C->>E: GET /v1/...
  E->>E: compression · cookie · CORS · static · basic auth · body 파싱
  E->>M: Nest 라우트
  M->>K: x-request-id
  alt 캐시 HIT (@CacheByRequestId, 같은 method+URL+id)
    K-->>C: 캐시된 응답 (래핑된 상태 그대로)
  else MISS
    K->>W: 
    W->>P: 
    P->>H: 검증된 DTO
    H-->>W: 반환값
    W-->>K: { data, statusCode, statusMessage, spendTime }
    K-->>C: 응답 + 캐시 저장
  end
```

## 규칙 · 불변조건

- **R1** — WHEN 요청이 Nest 라우트까지 도달 THEN 응답(성공 · 에러)에 `x-request-id` 헤더. express 계층에서 끝나는 응답(정적 파일, basic auth 401, CORS preflight 204, body-parser 오류 400 등)에는 없다.
- **R2** — 검증 실패는 handler 전에 400. 단 캐시 HIT 는 pipe 보다 먼저라 검증 없이 응답한다 — 같은 method + URL + id 조합만 HIT 이므로 GET 은 같은 입력의 같은 결과.
- **R3** — 캐시는 **래핑된 응답**을 저장 → HIT 응답의 `spendTime` 은 MISS 때 값 그대로.
- **R4** — 생성 id = `<10초 버킷 unix>-<sha256(method·path·params·query·body) 12자>`. 같은 버킷 안 동일 요청 = 같은 id (버킷 경계를 넘으면 1초 차이도 다른 id).

## 예외 케이스

| 케이스 | 동작 | 근거 |
| --- | --- | --- |
| 클라이언트가 같은 `x-request-id` 로 다른 경로 / 쿼리 요청 | 별도 캐시 키 → MISS, 정상 검증 | 키 = method + URL + id (실측) |
| 클라이언트 지정 id + 같은 URL 의 POST 에 다른 body | ttl 동안 첫 응답이 반환 (검증 없이) | 키에 body 없음 — `@CacheByRequestId` 는 조회(GET)에만 붙인다 |
| GET 핸들러가 비 JSON content-type 설정 | 래핑 생략 | `StandardResponseInterceptor` |
| 알 수 없는 라우트 | 404 `NOT_FOUND` 공통 에러 포맷 | Nest NotFoundException → filter |

## 근거

- `apps/api/src/app.setup.ts` · `apps/api/src/main.ts` · `apps/api/src/app.module.ts`
- `packages/nestjs-common/src/interceptors/*` · `filters/all-exceptions.filter.ts` · `middleware/request-id.middleware.ts`
