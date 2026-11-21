---
entity: package
name: '@repo/types'
code: [packages/types/src]
updated: 2026-11-21
refs: 261121_001_monorepo-bootstrap
---

# @repo/types

> 런타임 의존 없는 공유 타입. tsc → `dist`, `import { … } from '@repo/types'` (barrel).

## 표면 (공개 API)

| export | 종류 | 정의 |
| --- | --- | --- |
| `StandardResponse<T>` | type | `{ data: T; statusCode: number; statusMessage: string; spendTime: string }` — 성공 래퍼 |
| `ErrorResponse` | type | `{ statusCode; statusMessage; message: string; systemMessage: string \| string[]; code: string; data?; path; timestamp }` — 에러 포맷 |
| `Env` | type | `'production' \| 'qa' \| 'dev' \| 'local'` — 앱 env 스키마 `NODE_ENV` 와 동일 |
| `toEnvType(value)` | function | 문자열 → `Env`, 그 외 값은 throw |

## 흐름

없음 (타입 / 순수 함수).

## 규칙 · 불변조건

- **R1** — 런타임 의존성 0. 다른 `@repo/*` 를 import 하지 않는다 (의존 방향의 최하단).
- **R2** — `ErrorResponse.systemMessage` 는 DTO 검증 실패(400)일 때 위반 메시지 배열, 그 외 문자열.

## 예외 케이스

| 케이스 | 동작 | 근거 |
| --- | --- | --- |
| `toEnvType('prod')` | `Error: Invalid value prod` | `env.ts` |

## 알려진 한계

- `StandardResponse` 는 `ResponseBuilder` 경로의 응답 형태(`systemMessage` · `clientMessage` · `message`)를 표현하지 않는다.

## 의존

- 없음. 소비: `@repo/nestjs-common`, `apps/api`.

## 근거

- `packages/types/src/{index,env,response}.ts`
