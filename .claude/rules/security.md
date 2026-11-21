# Security & Secrets

env · 로그 · 인증 · 외부 SDK 를 다룰 때.

## Env

- 로컬 `apps/api/.env.<NODE_ENV>` (gitignore, 키 목록 = `apps/api/.env.example`). 컨테이너는 런타임 주입 — 이미지에 secret 을 굽지 않는다. CI 는 Actions secret.
- 새 env = `config/env.validation.ts` 스키마 + `.env.example` 키 + `turbo.json` `globalEnv`. 읽기 = `ConfigService` (feature 코드에서 `process.env` 직접 사용 금지).
- 스키마가 강제한다: production 은 `ALLOWED_ORIGINS` 명시 (`*` 거부), 배포 환경(dev · qa · production)은 Swagger 기본 비밀번호 거부. production 5xx 응답은 내부 메시지를 가린다. `/api` · `/api-json` · `/api-yaml` · `/docs` 는 basic auth.

## AWS · Redis

- AWS 자격 증명 = SDK 기본 체인 (AWS 에서는 IAM 역할). 키를 코드 · env 스키마 기본값에 넣지 않는다. ExtendDB 예시 키(`AKIAIOSFODNN7EXAMPLE`)는 로컬 전용.
- ElastiCache = `rediss://` (TLS) + AUTH 토큰. ExtendDB · 로컬 Redis 는 127.0.0.1 에만 연다.

## AI

- 키 = `ANTHROPIC_API_KEY` · `OPENAI_API_KEY` · `GOOGLE_GENERATIVE_AI_API_KEY` (env 스키마 · `globalEnv`). 코드 · 로그 · 사양에 값 금지.
- 사용자 입력을 프롬프트에 넣는 엔드포인트 = 인증 + rate limit + `maxOutputTokens` / `budget` 상한.

## 로그 (PII)

로그 / otel attributes 에 넣지 않는다 (AI 프롬프트 · 응답 전문 포함): 이메일 · 전화 · 이름 · 주소 · 주민 / 사업자번호 · access / refresh 토큰 · OAuth code · webhook 서명 · 요청 body 전체. 에러 로그 = method · path · status · duration.

## 인증 · 웹훅 (추가할 때)

웹훅 = 서명 검증 → body 검증 → 외부 이벤트 id 로 멱등 처리. OAuth = `state` 검증 · `redirect_uri` allowlist.

## 금지

- `.env*` (example 제외) 커밋. secret 값을 커밋 메시지 / task / 사양에 기록 (key 이름 · 위치만).
- URL 에 자격증명 하드코딩 · TLS 검증 끄기.
