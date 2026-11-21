---
id: 261121_001_monorepo-bootstrap
date: 2026-11-21
task: monorepo-bootstrap
epic: 2611-template-bootstrap
status: done
started-at: 2026-11-21
completed-at: 2026-11-21
related-code: [apps/api, packages, .github, scripts/agent-work.mjs, .claude, docs, agent-work, docker]
spec:
  - docs/specs/modules/app.md
  - docs/specs/modules/health.md
  - docs/specs/modules/otel.md
  - docs/specs/packages/nestjs-common.md
  - docs/specs/packages/types.md
  - docs/specs/flows/http-request.md
  - docs/specs/modules/ai.md
  - docs/specs/modules/redis.md
  - docs/specs/modules/dynamodb.md
adr: [0001, 0002, 0003, 0004, 0005, 0006, 0007, 0008]
review: passed (2026-11-21, rounds 3)
acceptance:
  - 단일 Nest 프로젝트 → pnpm + Turbo 모노레포 (apps/api, @repo/nestjs-common, @repo/types, @repo/config/*)
  - 범용화 — 특정 서비스 이름 · 도메인 · 하드코딩 CORS · 외부 링크 · 도메인 샘플 데이터 없음
  - CI = 커밋 단위 감사 + 검증, 설정 없이 동작. 릴리스 · Docker 배포는 변수로 opt-in
  - 출고 게이트(적대적 리뷰 필수 · 압축 기록 · ADR · 현재 사양)를 규칙 · 스킬 · CI 로 강제
  - 현재 사양 seed (모듈 · 패키지 · 흐름 · 공통 규약) 를 실제 코드 기준으로 작성
  - build · check-types · lint · test · test:e2e · CI 스크립트 테스트 green
links: [261121_002_cache-store-bound]
---

# 모노레포 전환 + 현재 사양 출고 게이트 도입

## 최종 사양

- 구조: `apps/api` (Nest 12 · MikroORM 7 · TS 6 · `@nestjs/ai`) + `@repo/nestjs-common` (응답 래퍼 · 에러 필터 · request id · paginate · base) + `@repo/types` + `@repo/config/{typescript,eslint,prettier}`. pnpm 11 + Turbo (`^build`, strict env).
- 앱 동작 변경: health = DB ping 만 · CORS = `ALLOWED_ORIGINS` + request-id 헤더 허용 / 노출 · production 은 `ALLOWED_ORIGINS` 명시, local 외는 Swagger 기본 비밀번호 거부 · production 5xx 내부 메시지 숨김 · `/api-json` `/api-yaml` 도 basic auth · `DB_SYNCHRONIZE` (Docker 이미지 on) · 빈 env 값 = 미설정 · request-id 캐시 키 = method + URL + id · pagination 1~100 검증 · 중립 favicon. HTTP 설정은 `app.setup.ts` 하나 (main · e2e 공용). 상세 → [app](../../../docs/specs/modules/app.md) · [공통 규약](../../../docs/specs/README.md#공통-규약) · [요청 흐름](../../../docs/specs/flows/http-request.md).
- CI/CD: `ci.yml` 커밋 감사(`commit-audit.mjs` + `ship-gate.mjs`, Summary 표) + 검증, `pr-automation.yml`, 릴리스 3종(`RELEASE_ENABLED`) · GHCR 배포(`DEPLOY_ENABLED`) opt-in → [ci-cd](../../../docs/ci-cd.md).
- ORM = MikroORM 7 (`database/database.module.ts`, `DB_SYNCHRONIZE` = `schema.update({ safe: true })`). AI = `@nestjs/ai` (`ai/ai.config.ts`, 모델 `default` · `fast` · `anthropic` · `openai` · `gemini`) → [ai](../../../docs/specs/modules/ai.md).
- 선택 인프라: Redis · ElastiCache (`infra/redis`, `REDIS_URL` · `REDIS_CLUSTER`) · DynamoDB (`infra/dynamodb`, 로컬 ExtendDB) — env 있을 때만 로드, `docker-compose.yml` (`pnpm infra:up`) → [redis](../../../docs/specs/modules/redis.md) · [dynamodb](../../../docs/specs/modules/dynamodb.md).
- 테스트: 버그를 잡는 것만 — unit 10 (env · ai 구성) · e2e 10 (실제 HTTP 설정 + SQLite) ([ADR-0004](../../../docs/adr/0004-minimal-tests.md)). `.claude` 규칙은 CI 가 강제하는 것 · 사실 정보 · 출고 게이트만.
- 작업 체계: agent-work v2 (출고 게이트 6단계, prod 확인 제외), `docs/specs` 현재 사양, `docs/adr`, `/ship-task` 스킬 + `adversarial-reviewer` 에이전트, `pnpm task:new | task:status | adr:new | ship:check` (stage 기준 = CI 기준).

## 예외 케이스

적대적 리뷰 3 round (1: kit · BE · FE 3명 병렬 59건, 2: 재검증 13건, 3: 템플릿 점검 BE · FE · CI 3명). blocking 3건 전부 수용.

| # | 케이스 | 판정 | 처리 · 근거 |
| --- | --- | --- | --- |
| 1 | 특정 서비스 이름 · 브랜드 이미지(favicon) 잔존 | 수용 | 문구 정리, favicon 중립 아이콘 생성 |
| 2 | Docker(production) 새 SQLite 에 테이블 없음 → otel 500 | 수용 | `DB_SYNCHRONIZE` env + 이미지 on. 실측 200 |
| 3 | `/api-json` `/api-yaml` 인증 없이 공개 | 수용 | basic auth 경로 추가. 실측 401 / 200 |
| 4 | 같은 x-request-id 재사용 시 다른 경로 응답 · 검증 우회 | 수용 | 캐시 키 method + URL + id. 실측 MISS / 400 |
| 5 | 빈 env(`PORT=`)가 기본값 우회 · 오류 사유 가려짐 · prod Swagger 기본 계정 | 수용 | `dropEmptyValues` · `prettifyError` · superRefine — `env.validation.spec.ts` 11 tests |
| 6 | 흐름 사양 순서 오류 (interceptor 가 pipe 보다 먼저, 캐시 = 래핑 응답) · x-request-id 범위 · systemMessage 배열 · 숫자 아닌 page 500 · pagination 값 강제 변환 | 수용 | 사양을 실측 기준으로 재작성, `ErrorResponse.systemMessage: string \| string[]` |
| 7 | `@repo/types` 사양 없음 · 하위 경로 import 미동작 · 의존 표기 오류 | 수용 | `packages/types.md` 신설, barrel 만 명시 |
| 8 | 커밋 감사 우회 — `chore(release):` prefix · 한글 경로(git quoting) · docs/ci type 으로 배포 산출물 변경 | 수용 | release 파일만일 때 skip · `core.quotePath=false` · 배포 경로 error. 테스트 추가 |
| 9 | 출고 게이트가 빈 섹션 · 헤더만 있는 표 통과, `## 결정` 미검사 | 수용 | 실질 내용 검사 · 4 섹션 필수 · placeholder / spec refs 경고 |
| 10 | `ship:check`(working tree) ↔ CI(커밋 tree) 불일치 · 미stage 시 exit 0 | 수용 | git index 기준, 미stage done task 는 exit 1 |
| 11 | push run 취소 · 대기 run 취소로 커밋 미감사 | 수용 | push = sha 별 concurrency group |
| 12 | PR 자동 제목이 docs 커밋 type → squash 후 릴리스 생략 | 수용 | docs/ci 아닌 첫 커밋 subject |
| 13 | Production Release 재실행 시 이중 발행 | 수용 | `alreadyReleasedIn` — `release.test.mjs` |
| 14 | hotfix: 사후 작업이 배포 차단 · 충돌 PR `--head main` · 재실행 시 해결본 덮어씀 · 대기 run 취소 | 수용 | release / deploy / post 분리, `backmerge/<tag>` 브랜치(없을 때만 생성), sha 별 group, sandbox dispatch |
| 15 | 브랜치 간 ADR 번호 중복이 머지 후에만 발견 | 수용 | PR 머지 결과(HEAD) 검사 추가 |
| 16 | `Revert "…"` · `Reapply "…"` 기본 subject 실패 · 저장소 첫 커밋 실패 | 수용 | 허용 / root skip |
| 17 | 새 브랜치 첫 push 가 default 브랜치 기준 | 수용 | 다른 원격 브랜치에 없는 커밋만 |
| 18 | `task:status` manual 누락 · misc README 생성 · symlink 경로 false green · `spec: a, b` 파싱 | 수용 | 수정 + `agent-work.test.mjs` |
| 19 | turbo strict env 로 새 env 소실 · lint 캐시가 공용 설정 변경 무시 | 수용 | 규칙에 globalEnv 단계 추가 · lint inputs `$TURBO_ROOT$/packages/config/**` |
| 20 | `.gitignore` / `.dockerignore` / `.prettierignore` 비고정 패턴이 src 하위 폴더 제외 | 수용 | 앱 / 패키지 루트로 고정 (`git check-ignore` 확인) |
| 21 | hotfix 는 docs 만이어도 태그 · 배포 | 반박 | main 단독 커밋을 태그로 고정해야 다음 prod release 의 main 검사가 통과 — 문서를 코드에 맞춤 |
| 22 | 부분 실패 후 재실행 시 deploy 생략 | 반박 | 중복 발행 방지가 우선 — 복구 경로(Deploy reusable) 를 메시지 · 문서에 명시 |
| 23 | CacheModule `max` 무시 → 메모리 증가 | 이월 | 261121_002 (사양 알려진 한계에 기록) |
| 24 | 패키지 unit 테스트 실행기 없음 | 반박 | 패키지 동작은 앱 e2e 가 실제 경로로 검증 ([ADR-0004](../../../docs/adr/0004-minimal-tests.md)) — 261121_003 drop |
| 25 | release 명령 흐름 통합 테스트 없음 | 반박 | 분기 있는 순수 함수 테스트로 충분 (ADR-0004) — 261121_004 drop |
| 26 | otel `/trace/:id` · `/user/:id` 가 path 값 무시 · `method` / `path` 필터가 SQLite 에서 0건 | 수용 | `@Param` · `json_extract('$."http.method"')` — `otel-log.e2e-spec.ts` (버그 되돌리면 2건 실패) |
| 27 | `data` 속성 있는 반환값 변형(배열 → 객체, 다른 필드 유실) · `StreamableFile` 이 JSON 으로 직렬화 | 수용 | `BuiltResponse` 클래스로만 식별 · 파일 통과 — `app.e2e-spec.ts › keeps a returned object…` |
| 28 | production 5xx 가 SQL 오류 노출 · body-parser 4xx 가 500 · 4xx 를 error + stack + 쿼리 포함 로그 | 수용 | `exposeInternalErrors` · http-errors status 사용 · 5xx 만 error, path 만. 실측 500 가림 / 413 |
| 29 | CORS 가 `x-request-id` 요청 · 응답 헤더를 막음 | 수용 | allowed / exposed headers — `app.e2e-spec.ts › lets cross-origin…` |
| 30 | e2e 가 main.ts 설정을 손으로 복제(basic auth · CORS 미검증), 캐시 HIT 미단언, 빈 테이블로 필터 검사 | 수용 | `configureApp` 공용화, e2e 25 → 10 |
| 31 | pagination 기본값 미적용 · 범위 검증 없음 · `findOne(undefined)` 가 첫 행 반환 | 수용 | 필드 초기값 + `IsInt` / `Min(1)` / `Max(100)` · null guard |
| 32 | dev / qa 배포가 Swagger `admin` / `admin` 으로 부팅 | 수용 | local 외 기본 비밀번호 거부 — `env.validation.spec.ts` |
| 33 | production `start:api` 새 DB 에 테이블 없음 → 500 | 반박 | migration 없는 템플릿 — `DB_SYNCHRONIZE=true` 안내 (README · `.env.example`), 이미지 기본 on |
| 34 | `ensure-db.js` 부작용 · nest-cli assets 무효 · 미사용 `helmet` / `pg` · Docker `chown -R` 레이어 · deploy 에 src 포함 · turbo 버전 미고정 | 수용 | 삭제 · `files: [dist, public]` · data 디렉터리만 node 소유 · `turbo@2.11.13` |
| 35 | 커밋 감사: squash 된 `Revert "…" (#N)` 실패 · pending → `archive/*/done/` 우회 · 본문 `spec:` 오탐 · `ADR: TBD` / `Spec: package.json` 통과 · docs/ci 의 삭제 · 빌드 설정 변경 누락 · src README 오탐 | 수용 | 각각 수정 — `commit-audit.test.mjs` |
| 36 | 출고 게이트가 템플릿 문구 그대로(`passed (YYYY-MM-DD, rounds N)` · `none — 사유` · 번호만 있는 표) 통과 | 수용 | 거부 — `ship-gate.test.mjs`, SKILL 템플릿을 주석으로 |
| 37 | 릴리스: compare 링크 `...HEAD` · base 보다 새 canary 삭제 · pre-release 생성 실패 재실행 미복구 · 미사용 `APP_VERSION` build-arg | 수용 | 새 태그 링크 · `canariesUpTo` — `release.test.mjs` · Ensure pre-release step · OCI label |
| 38 | `ship:check` 가 ADR 중복 미검사 · git 밖 실행 시 stack trace · Windows 경로 | 수용 | ADR 중복 error · 안내 메시지 · `/` 정규화 |
| 39 | 문서가 CI 강제 범위 과장 (2~5 재검증 · footer 필수 · push 전 커밋 감사) | 수용 | 실제 범위(존재 · 형식, push 는 최선 노력 — PR 이 전체)로 정정 |
| 40 | 의존성 메이저 지연 (Nest 12 · ORM · TS · ESLint 10) · `pnpm/action-setup@v4` 가 pnpm 11 미지원 · Actions Node 20 런타임 | 수용 | ADR-0005 업그레이드 · Actions 최신 메이저 (checkout v7 · setup-node v7 · pnpm/action-setup v6 …) |
| 41 | 사양 `code` 경로의 코드가 바뀌어도 사양 갱신 여부를 모름 (변경 기준) | 수용 | 커밋 감사 warning `사양 미갱신` (`Spec: pending \| none` 이면 생략) — `commit-audit.test.mjs` |
| 42 | ORM 을 MikroORM 으로 (사용자 요구) · AI 기본 탑재 (사용자 요구) | 수용 | ADR-0006 · ADR-0007, 기존 e2e 10건이 MikroORM 경로로 그대로 통과 |
| 43 | Redis · ElastiCache · DynamoDB 기본 설정 (사용자 요구, 참고 코드) | 수용 | ADR-0008 — 선택 로드, ExtendDB 실측 (region us-east-1 만 · 테이블 ACTIVE 대기) |
| 44 | `@OtelLog` no-op · 연결 시 PII 저장 · 조회 API 무인증 | 이월 | 에픽 백로그 (otel 모듈 유지 여부 결정 후) — 사양 알려진 한계 |

## 결정

- [ADR-0001](../../../docs/adr/0001-monorepo.md) pnpm + Turbo 모노레포, 공유 패키지는 tsc dist + peerDependency.
- [ADR-0002](../../../docs/adr/0002-current-spec-ship-gate.md) 현재 사양 중심 출고 게이트 (적대적 리뷰 필수, prod 확인 제외).
- [ADR-0003](../../../docs/adr/0003-optional-docker-deploy.md) CI 기본 on, 릴리스 · Docker(GHCR) 배포 opt-in.
- [ADR-0004](../../../docs/adr/0004-minimal-tests.md) 테스트는 버그를 잡을 수 있을 때만 (DB mock · 형식 단언 금지).
- [ADR-0005](../../../docs/adr/0005-dependency-baseline.md) NestJS 12 · TS 6 — TS 7 은 툴체인 미지원.
- [ADR-0006](../../../docs/adr/0006-mikro-orm.md) ORM = MikroORM 7 (TypeORM 대체).
- [ADR-0007](../../../docs/adr/0007-nestjs-ai.md) AI = `@nestjs/ai` + Anthropic · OpenAI · Gemini, 키 없이 부팅 · 엔드포인트 없음.

## 검증

- `pnpm check-types` ✅ · `pnpm lint` ✅ · `pnpm test` ✅ (10) · `pnpm test:e2e` ✅ (12 + Redis 없을 때 1 skip, 로컬 redis-server 로 13 · 클러스터 모드 3 실측) · `pnpm build` ✅ · `pnpm format:check` ✅
- `node --test ".github/scripts/*.test.mjs" "scripts/*.test.mjs"` ✅ (100)
- 빌드된 API 실측: production 5xx 메시지 가림 · 413 · `X-Powered-By` 없음 · CORS expose 헤더, MikroORM + AiModule 빌드 기동 (health · 새 DB 스키마 생성 · otel 조회)
- e2e 가 otel `@Param` · SQLite JSON path 버그를 잡는지 되돌려 확인 (2건 실패)
- 미검증: Docker 이미지 실제 빌드 / 기동 (로컬 daemon 없음), GitHub Actions 실 실행
