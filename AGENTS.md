# nestjs-template

NestJS 12 백엔드 모노레포 템플릿. pnpm 12 + Turborepo + MikroORM 7 (기본 SQLite) + `@nestjs/ai` (Anthropic · OpenAI · Gemini).

- `apps/api` — REST API, port 3000, `/v1/*` (Swagger `/api`, ReDoc `/docs`)
- `packages/{nestjs-common,types,config/*}` — 공유 (`@repo/*`)

**작업 방식 = [pstack](.claude/rules/pstack.md).** 엄밀함이 필요한 작업은 `/pstack:poteto-mode` 로 시작, 머지 전 `/pstack:interrogate` 로 독립 리뷰. 코드 + 테스트가 사양, 변경 이유는 커밋 메시지 · PR. 커밋 · 푸시 · PR 생성은 사용자 요청 범위 안에서만.

규칙 본문 → [.claude/rules/](.claude/rules/) (Claude Code · Cursor 공용). 트리거에 맞는 파일만 읽는다.

## Rules

| 영역 | 파일 | Trigger |
| --- | --- | --- |
| pstack | [pstack.md](.claude/rules/pstack.md) | 작업 시작 / 리뷰 / 완료 확인 |
| Commit & PR | [commit-pr.md](.claude/rules/commit-pr.md) | 커밋 / PR |
| Code style | [code-style.md](.claude/rules/code-style.md) | 코드 변경 |
| NestJS | [nestjs.md](.claude/rules/nestjs.md) | `apps/api` 코드 |
| Monorepo | [monorepo.md](.claude/rules/monorepo.md) | 패키지 간 수정 / 새 패키지 / 의존성 |
| Testing | [testing.md](.claude/rules/testing.md) | 테스트 작성 · 수정 |
| Security | [security.md](.claude/rules/security.md) | env / 로그 / 인증 |

## Paths

| 경로 | 역할 |
| --- | --- |
| [docs/ci-cd.md](docs/ci-cd.md) | CI(커밋 감사) · 릴리스 · Docker 배포 (opt-in) |
| [packages/nestjs-common/src/](packages/nestjs-common/src/) | 공유 인프라 — 새로 만들기 전에 재사용 |
| [apps/api/test/](apps/api/test/) | e2e — HTTP 계약 (응답 / 에러 포맷 포함) |

## Commands

```bash
pnpm dev:api                      # http://localhost:3000/v1
pnpm check-types && pnpm lint && pnpm test && pnpm test:e2e
```
