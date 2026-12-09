# Commit & PR

커밋 메시지 = 변경 이유의 기록. 별도 작업 · 사양 · 결정 문서를 두지 않는다. CI 가 커밋마다 감사한다 ([ci-cd](../../docs/ci-cd.md)).

## 메시지 — Conventional Commits

```
<type>(<scope>): <subject>

<본문 — 왜 바꿨나. 코드만 봐서는 알 수 없는 이유 · 제약>
```

- `type`: `feat` `fix` `perf` `refactor` `revert` `docs` `test` `build` `ci` `style` `chore`. `subject` = 영문 imperative, lowercase, ≤72자 (넘으면 CI warning).
- 본문 = 무엇이 아니라 왜. 자명하면 생략.
- 배포 산출물(src · Dockerfile · package.json · lockfile · 앱 설정 · public)을 바꾸는 커밋을 `docs` / `ci` 로 쓰면 CI error — 릴리스는 docs / ci 만 쌓이면 배포를 생략하기 때문.
- 공개 계약이 깨지면 `!` 또는 `BREAKING CHANGE:` → 릴리스 노트 최상단.

## 커밋 단위

- 커밋 전 스테이징된 diff 를 확인한다.
- CI 감사는 커밋 단위 — 머지 전 자기 feature 브랜치의 error 커밋은 fixup + `--force-with-lease` 로 정리.

## Branch · PR

| 흐름 | 규칙 |
| --- | --- |
| 기본 (trunk) | `main` 직접 또는 짧은 feature 브랜치 → PR (squash) |
| 릴리스 on (`vars.RELEASE_ENABLED`) | `feature/* → develop` (canary) → Production Release (stable) / `main` 직접 PR = hotfix |

본문 = [pull_request_template.md](../../.github/pull_request_template.md). `What is this PR?` = 변경 요약 + 배포 영향, `Links` = 이슈 · 관련 PR 만 (문서 경로 나열 X), `Ship gate` = 실제로 실행한 근거로 체크. PR 제목 · `## Changes` · `Why PR?` 체크 · 라벨은 `pr-automation.yml` 이 채운다 — 자동 생성 블록은 직접 고치지 않는다.

## Agent rules

1. 커밋 · 푸시 · PR 생성은 사용자가 요청할 때만. 커밋 전 `git config user.email` 이 저장소 소유자 계정인지 확인.
2. `package.json#version` 은 올리지 않는다 — 릴리스 파이프라인이 기록.
3. `--no-verify` · 공유 브랜치 force push 금지. 비밀값을 메시지 / diff 에 넣지 않는다.
