# nestjs-template

NestJS 12 백엔드 모노레포 템플릿. pnpm 11 + Turborepo + MikroORM 7 (기본 SQLite) + `@nestjs/ai` (Anthropic · OpenAI · Gemini).

- `apps/api` — REST API, port 3000, `/v1/*` (Swagger `/api`, ReDoc `/docs`)
- `packages/{nestjs-common,types,config/*}` — 공유 (`@repo/*`)

**작업 원칙 = 현재 사양과 흐름을 남긴다.** task(`agent-work/`) → 출고 게이트(적대적 리뷰 필수) → 현재 사양(`docs/specs/`) + 결정(`docs/adr/`) → 한 커밋. CI 가 커밋마다 검사한다.

규칙 본문 → [.claude/rules/](.claude/rules/). 트리거에 맞는 파일만 읽는다.

## Rules

| 영역 | 파일 | Trigger |
| --- | --- | --- |
| Task + 출고 게이트 | [agent-work.md](.claude/rules/agent-work.md) | 작업 시작 / 완료 |
| 적대적 리뷰 | [adversarial-review.md](.claude/rules/adversarial-review.md) | 출고 게이트 2 |
| 현재 사양 | [current-spec.md](.claude/rules/current-spec.md) | API / 동작 변경 |
| ADR | [adr.md](.claude/rules/adr.md) | 결정이 있을 때 |
| Commit & PR | [commit-pr.md](.claude/rules/commit-pr.md) | 커밋 / PR |
| Code style | [code-style.md](.claude/rules/code-style.md) | 코드 변경 |
| NestJS | [nestjs.md](.claude/rules/nestjs.md) | `apps/api` 코드 |
| Monorepo | [monorepo.md](.claude/rules/monorepo.md) | 패키지 간 수정 / 새 패키지 / 의존성 |
| Testing | [testing.md](.claude/rules/testing.md) | 테스트 작성 · 수정 |
| Security | [security.md](.claude/rules/security.md) | env / 로그 / 인증 |

## Skills / Agents

| 이름 | 용도 |
| --- | --- |
| [/ship-task](.claude/skills/ship-task/SKILL.md) | 출고 게이트 6단계 실행 (구현 끝났을 때) |
| [adversarial-reviewer](.claude/agents/adversarial-reviewer.md) | 적대적 리뷰 서브에이전트 (ship-task 가 호출) |

## Paths

| 경로 | 역할 |
| --- | --- |
| [agent-work/](agent-work/README.md) | task 추적 (에픽 / misc / manual-task / archive) |
| [docs/specs/](docs/specs/README.md) | **현재 사양** — modules / packages / flows + 공통 응답 · 에러 규약 |
| [docs/adr/](docs/adr/README.md) | 결정 기록 |
| [docs/ci-cd.md](docs/ci-cd.md) | CI(커밋 감사) · 릴리스 · Docker 배포 (opt-in) |
| [packages/nestjs-common/src/](packages/nestjs-common/src/) | 공유 인프라 — 새로 만들기 전에 재사용 |

## Commands

```bash
pnpm dev:api                      # http://localhost:3000/v1
pnpm check-types && pnpm lint && pnpm test && pnpm test:e2e
pnpm task:status                  # 세션 시작 스캔
pnpm task:new <epic|misc> <slug>  # task 생성
pnpm adr:new <slug> [제목]         # ADR 생성
pnpm ship:check                   # 출고 게이트 검증 (커밋 전)
```

## Session start

1. `pnpm task:status` — 열린 task / manual-task 확인.
2. 작업 = task 파일부터 (`pnpm task:new`). 영향 개체의 현재 사양(`docs/specs/`)을 먼저 읽는다.
3. 구현 완료 → `/ship-task`. 커밋 · 푸시는 사용자 요청 시에만.
