# 현재 사양 (Current Spec)

지금 코드가 하는 일 — 개체 단위. **현재만** 기록한다 (이력 = git · [agent-work](../../agent-work/README.md) · [ADR](../adr/README.md)).
규칙 → [.claude/rules/current-spec.md](../../.claude/rules/current-spec.md). 새 문서 = [_templates/](_templates/) 복사 후 아래 표에 등록.

## 인덱스

### modules (`apps/api/src/modules/*` + 루트 모듈)

| 개체 | 문서 | 코드 |
| --- | --- | --- |
| app (예시 엔드포인트) | [modules/app.md](modules/app.md) | `apps/api/src/app.controller.ts` |
| health | [modules/health.md](modules/health.md) | `apps/api/src/modules/health` |
| otel | [modules/otel.md](modules/otel.md) | `apps/api/src/modules/otel` |
| ai | [modules/ai.md](modules/ai.md) | `apps/api/src/ai` (모델 구성 — 엔드포인트 없음) |
| redis (선택) | [modules/redis.md](modules/redis.md) | `apps/api/src/infra/redis` — `REDIS_URL` 이 있을 때 |
| dynamodb (선택) | [modules/dynamodb.md](modules/dynamodb.md) | `apps/api/src/infra/dynamodb` — `DYNAMODB_ENABLED=true` 일 때 |

### packages

| 개체 | 문서 | 코드 |
| --- | --- | --- |
| @repo/nestjs-common | [packages/nestjs-common.md](packages/nestjs-common.md) | `packages/nestjs-common/src` |
| @repo/types | [packages/types.md](packages/types.md) | `packages/types/src` |

`packages/config/*` (typescript · eslint · prettier) 는 설정 파일이 곧 사양 — 별도 문서 없음.

### flows

| 흐름 | 문서 |
| --- | --- |
| HTTP 요청 처리 | [flows/http-request.md](flows/http-request.md) |

## 공통 규약

모든 모듈 문서의 `Response` 는 아래 성공 래퍼의 `data` 를 뜻한다. 근거: `app.setup.ts` `configureApp` 전역 등록 (main.ts · e2e 공용), [nestjs-common](packages/nestjs-common.md).

### 경로

- URI 버저닝, 기본 `v1` → `/v1/<path>`. 개별 라우트 `@Version('2')` → `/v2/<path>`.
- Swagger UI `/api` · OpenAPI `/api-json` · `/api-yaml` · ReDoc `/docs` — 전부 basic auth (`SWAGGER_USER` / `SWAGGER_PASSWORD`). 배포 환경(dev · qa · production)은 기본 비밀번호(`admin`)로 부팅 불가.
- 정적 파일 `apps/api/public/` (`/favicon.png`, `/favicon.ico` → redirect).

### 성공 응답 — `StandardResponseInterceptor`

```json
{ "data": <핸들러 반환값>, "statusCode": 200, "statusMessage": "OK", "spendTime": "3ms" }
```

- 핸들러가 `ResponseBuilder.build(data, clientMessage, systemMessage, code)` 를 반환하면:
  `{ "data", "statusCode": code, "systemMessage", "message": "OK", "clientMessage", "spendTime" }`.
  body `statusCode` 만 `code` 로 바뀌고 **HTTP status 는 그대로** (예: body 203 / HTTP 200).
- `ResponseBuilder` 결과만 위 형태다. `data` 속성이 있는 일반 객체도 그대로 `data` 안에 감싼다 (`{ data: { data: … } }`).
- `StreamableFile` 반환은 감싸지 않는다 (파일 다운로드).
- GET 응답의 content-type 이 JSON 이 아니면 감싸지 않는다.

### 에러 응답 — `AllExceptionsFilter`

```json
{
  "statusCode": 404, "statusMessage": "NOT_FOUND",
  "message": "<사용자 메시지>", "systemMessage": "<내부 메시지>",
  "code": "NOT_FOUND", "data": null,
  "path": "/v1/not-found", "timestamp": "2026-11-21T05:19:54.562Z"
}
```

| 예외 | status | code | message |
| --- | --- | --- | --- |
| `AppBaseError` | 지정값 | 지정 `ErrorCode` | `clientMessage` |
| `HttpException` 400 / 401 / 403 / 404 / 429 | 그대로 | `BAD_REQUEST` / `UNAUTHORIZED` / `FORBIDDEN` / `NOT_FOUND` / `TOO_MANY_REQUESTS` | 예외 메시지 (배열이면 `, ` join). DTO 검증 실패는 `systemMessage` 가 **배열** 그대로 |
| 그 외 `HttpException` (409, 503 …) | 그대로 | `INTERNAL_SERVER_ERROR` | 응답 객체에 `message` 없으면 `오류가 발생했습니다.` |
| express 미들웨어 4xx (body 크기 초과 413 · JSON 파싱 400 등) | 그대로 | 400 = `BAD_REQUEST`, 그 외 `INTERNAL_SERVER_ERROR` | 원본 메시지 |
| 기타 `Error` | 500 | `INTERNAL_SERVER_ERROR` | `서버 내부 오류가 발생했습니다.` (`systemMessage` = 원본 메시지) |

- production 은 모든 5xx 의 `systemMessage` 를 `Internal Server Error` 로 가린다 (SQL · ORM 오류 노출 방지). 원본은 로그에만.
- 로그: 5xx = error + stack, 4xx = warn. 경로는 쿼리 문자열 제외.

### 요청 공통

- 전역 `ValidationPipe` — `whitelist` · `forbidNonWhitelisted` (정의 안 된 필드 = 400) · `transform`.
- Nest 라우트까지 온 응답에 `x-request-id` 헤더 (express 계층에서 끝나는 정적 파일 · basic auth 401 · preflight · body 파싱 오류에는 없음). 클라이언트가 보내면 그 값, 없으면 `<10초 버킷 unix>-<method·path·params·query·body sha256 12자>` — 같은 버킷 안 동일 요청은 같은 id.
- `@CacheByRequestId(ttl)` 엔드포인트는 **method + URL + request id** 키로 래핑된 응답을 ttl 초 동안 메모리 캐시 (`X-Cache-Status: HIT|MISS`, `X-Cache-TTL`). HIT 는 검증(pipe) 전에 반환. 사용자 구분 없음 — 처리 순서는 [flows/http-request.md](flows/http-request.md).
- 목록 = `?page=1&limit=10` → `data: { items, pagination: { total, page, limit, totalPages, isLast } }`. `page` = 1 이상 정수 (기본 1), `limit` = 1~100 정수 (기본 10) — 벗어나면 400.
- CORS — `ALLOWED_ORIGINS` (comma list), `credentials: true`. 요청 헤더 `x-request-id` · `traceparent` · `x-trace-id` 허용, 응답 헤더 `x-request-id` · `X-Cache-Status` · `X-Cache-TTL` 노출. `X-Powered-By` 없음. production 은 명시 필수, `*` 불가. 비 production 기본 `*` 에서는 브라우저가 쿠키 포함(credentialed) cross-origin 요청을 차단한다 — 쿠키 인증을 쓰면 로컬에서도 origin 을 명시.
- Rate limit 모듈(`ThrottlerModule` 60s / 100) 은 등록만 되어 있고 guard 미적용 — 현재 제한 없음.
