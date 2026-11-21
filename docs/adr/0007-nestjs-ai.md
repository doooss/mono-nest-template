# ADR-0007 — AI = `@nestjs/ai` + Anthropic · OpenAI · Gemini

- **Status**: Accepted
- **Date**: 2026-11-21
- **Refs**: 261121_001_monorepo-bootstrap
- **Supersedes**: —

## Context

새 프로젝트 대부분이 LLM 호출을 쓴다. 템플릿에 기본으로 넣되 특정 프로바이더에 묶이지 않게 하고 싶다 (기본 3종: Anthropic · OpenAI · Gemini). Nest 공식 `@nestjs/ai` 는 Vercel AI SDK 위에서 모델 레지스트리 · fallback · 재시도 · 테스트용 FakeModel 을 제공한다 ([docs](https://docs.nestjs.com/ai/overview)).

## Decision

- `@nestjs/ai` + `ai` 7 + `@ai-sdk/{anthropic,openai,google}` + `@nestjs/resilience`. `AiModule.forRootAsync` (global) — 구성 함수 `ai/ai.config.ts`.
- 모델 이름 = `default` (`AI_DEFAULT_PROVIDER`, 기본 anthropic) · `fast` · `anthropic` · `openai` · `gemini`. `default` 는 키가 있는 다른 프로바이더로 fallback.
- 키 없이 부팅 가능 (호출 시 실패). 엔드포인트는 두지 않는다 — 공개 AI 엔드포인트는 인증 · 비용 상한이 함께 필요한 결정.
- 모델 ID 기본값: Anthropic `claude-opus-5-5` / `claude-haiku-5-5`, Gemini `gemini-pro-latest` (alias), OpenAI `gpt-5.5` — 전부 env 로 교체.

## Alternatives

| 대안 | 기각 이유 |
| --- | --- |
| 프로바이더 SDK 직접 (`@anthropic-ai/sdk` 등) | 3종을 각각 감싸야 하고 fallback · 재시도 · 테스트 대역을 직접 만든다 |
| 샘플 엔드포인트 포함 | 인증 없는 AI 엔드포인트는 템플릿을 복제한 순간 비용 노출 |

## Consequences

- **긍정**: `AiService` 하나로 프로바이더 교체 · fallback. 테스트는 `FakeModel` 로 네트워크 없이.
- **부정 / 비용**: `@nestjs/ai` 0.0.x — API 변경 가능. ESM 전용 패키지 추가.
- **후속**: 실제 기능이 생기면 그 모듈에서 `AiService` 를 쓰고 사양 · 테스트(FakeModel)를 같은 커밋에.
