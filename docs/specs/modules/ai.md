---
entity: module
name: ai
code: [apps/api/src/ai, apps/api/src/app.module.ts]
updated: 2026-11-21
refs: 261121_001_monorepo-bootstrap
---

# ai

> `@nestjs/ai` (Vercel AI SDK 7) 모델 구성. HTTP 표면 없음 — 각 모듈이 `AiService` 를 주입해 쓴다.

## 표면 (API)

없음 (엔드포인트 없음). 서비스 API = `AiService` (`@nestjs/ai`, global) — `generateText` · `generateObject` · `streamText` · `embed`.

| 모델 이름 | 모델 | fallback |
| --- | --- | --- |
| `default` | `AI_DEFAULT_PROVIDER` (`anthropic` \| `openai` \| `gemini`, 기본 `anthropic`) 의 모델 | 키가 설정된 다른 프로바이더, `anthropic → openai → gemini` 순 |
| `fast` | Anthropic `AI_ANTHROPIC_FAST_MODEL` (기본 `claude-haiku-5-5`) | `default` |
| `anthropic` | `AI_ANTHROPIC_MODEL` (기본 `claude-opus-5-5`) | 없음 |
| `openai` | `AI_OPENAI_MODEL` (기본 `gpt-5.5`) | 없음 |
| `gemini` | `AI_GEMINI_MODEL` (기본 `gemini-pro-latest`) | 없음 |

## 흐름

1. 부팅 — `AiModule.forRootAsync` 가 ConfigService 의 env 로 `aiModuleOptions()` 를 호출해 모델 등록 (`ai/ai.config.ts`).
2. 호출 — `model` 이름 생략 시 `default`. 실패(재시도 후)하면 fallback 순서대로.
3. 공통 기본값: 호출 timeout 60s (재시도 · maxSteps 는 `@nestjs/ai` 기본).

## 규칙 · 불변조건

- **R1** — 키 = `ANTHROPIC_API_KEY` · `OPENAI_API_KEY` · `GOOGLE_GENERATIVE_AI_API_KEY`. 없어도 부팅된다 — 그 프로바이더 호출만 실패.
- **R2** — WHEN 프로바이더 키가 없음 THEN `default` 의 fallback 목록에서 빠진다 (없는 키로 재시도하지 않음).
- **R3** — 키는 ConfigService 로 읽어 `create*({ apiKey })` 에 넘긴다.

## 예외 케이스

| 케이스 | 동작 | 근거 |
| --- | --- | --- |
| 키 하나도 없음 | 부팅 OK (e2e 가 키 없이 부팅), 호출 시 프로바이더 API key 오류 | `ai.config.ts` |
| `AI_DEFAULT_PROVIDER` 키 없음 | `default` 호출 = 그 프로바이더 실패 후 키 있는 프로바이더로 fallback | `ai.config.spec.ts` |

## 알려진 한계

- `@nestjs/ai` 0.0.x (초기 버전) — API 변경 가능.
- `gpt-5.5` 기본값은 미검증 선택 — 사용하는 OpenAI 모델로 `AI_OPENAI_MODEL` 지정.

## 의존

- `@nestjs/ai` · `@nestjs/resilience` · `ai` · `@ai-sdk/anthropic` · `@ai-sdk/openai` · `@ai-sdk/google`
- export: 없음 (`AiService` 는 `@nestjs/ai` 가 global 로 제공)

## 근거

- `apps/api/src/ai/ai.config.ts` · `apps/api/src/ai/ai.config.spec.ts` · `apps/api/src/app.module.ts`
