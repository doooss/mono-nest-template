# nestjs-template

NestJS 12 백엔드 모노레포 템플릿 — pnpm 11 · Turborepo · MikroORM 7 (기본 SQLite) · `@nestjs/ai` (Anthropic · OpenAI · Gemini) · 커밋 단위 CI · 현재 사양 중심 작업 기록.

## 시작

요구: Node ≥22.17 (CI 24 — Nest 12 · MikroORM 7 · `@nestjs/ai` 는 ESM 전용, CJS 앱이 `require(esm)` 으로 로드), pnpm 11 — `corepack enable` (Node 25+ 는 corepack 미동봉 → `npm i -g corepack` 먼저, 또는 `npm i -g pnpm@11`).

```bash
pnpm install
cp apps/api/.env.example apps/api/.env.local   # NODE_ENV=local 이 읽는 파일
pnpm dev:api
```

| 주소 | 내용 |
| --- | --- |
| http://localhost:3000/v1 | API (URI 버저닝, 기본 v1) |
| http://localhost:3000/v1/health | 헬스체크 (DB ping) |
| http://localhost:3000/api · `/docs` | Swagger · ReDoc (basic auth `SWAGGER_USER` / `SWAGGER_PASSWORD`) |

## 구조

```
apps/api/                    NestJS 앱 — src/{main,app.module}.ts · src/modules/<feature>/ · test/ (e2e)
packages/nestjs-common/      @repo/nestjs-common — 응답 래퍼 · 에러 필터 · request id · paginate · base entity/service
packages/types/              @repo/types — Env · StandardResponse · ErrorResponse
packages/config/             @repo/{typescript,eslint,prettier}-config
docker/api.Dockerfile        (선택) 배포 이미지 — turbo prune
docs/specs/                  현재 사양 (모듈 · 패키지 · 흐름 · 공통 규약)
docs/adr/                    결정 기록
agent-work/                  task 추적 + 출고 게이트
.github/                     CI · PR 자동화 · 릴리스 · 배포
.claude/                     에이전트 규칙 · 스킬 · 서브에이전트 (CLAUDE.md 가 인덱스)
```

## 명령

| 명령 | 역할 |
| --- | --- |
| `pnpm dev:api` | 개발 서버 (패키지 선빌드 후 watch) |
| `pnpm build` · `pnpm start:api` | 빌드 · production 실행 (새 DB 는 `DB_SYNCHRONIZE=true` 로 스키마 생성 — migration 없음) |
| `pnpm check-types` · `pnpm lint` · `pnpm test` · `pnpm test:e2e` | 검사 (CI 동일) |
| `pnpm lint:fix` · `pnpm format` | 자동 수정 |
| `pnpm docker:build` | 로컬 이미지 (`api:local`) |
| `pnpm task:status` · `pnpm task:new <epic\|misc> <slug>` | task 조회 · 생성 |
| `pnpm adr:new <slug>` · `pnpm ship:check` | ADR 생성 · 출고 게이트 검증 |

## 작업 방식 — 현재 사양과 흐름을 남긴다

```
task 생성 → 구현 → [출고 게이트] → 한 커밋 (코드 + task + 사양 + ADR)
              1 로컬 검증
              2 적대적 리뷰 (필수 · 새 컨텍스트 리뷰어)
              3 작업 기록 압축 (최종 사양 · 예외 케이스 · 결정 · 검증)
              4 ADR (또는 none — 사유)
              5 현재 사양 덮어쓰기 (docs/specs)
```

- `docs/specs/` 만 읽으면 지금 동작을 알 수 있게 유지한다. 이력은 git · task · ADR.
- prod / 배포 확인은 작업 단계가 아니다.
- 상세: [agent-work](agent-work/README.md) · [사양 규칙](.claude/rules/current-spec.md) · [ADR-0002](docs/adr/0002-current-spec-ship-gate.md).

## AI

`@nestjs/ai` (Vercel AI SDK 7) — `AiService` 를 어디서나 주입한다 (`isGlobal`). 모델 구성 = `apps/api/src/ai/ai.config.ts`.

| 모델 이름 | 모델 |
| --- | --- |
| `default` | `AI_DEFAULT_PROVIDER` (기본 `anthropic`) 의 모델. 실패하면 키가 있는 다른 프로바이더로 fallback |
| `fast` | `AI_ANTHROPIC_FAST_MODEL` (기본 `claude-haiku-5-5`) |
| `anthropic` · `openai` · `gemini` | `AI_ANTHROPIC_MODEL` (기본 `claude-opus-5-5`) · `AI_OPENAI_MODEL` (기본 `gpt-5.5`) · `AI_GEMINI_MODEL` (기본 `gemini-pro-latest`) |

키 = `ANTHROPIC_API_KEY` · `OPENAI_API_KEY` · `GOOGLE_GENERATIVE_AI_API_KEY` (없어도 부팅, 호출 시 실패). 사용: `this.ai.generateText({ model: 'fast', instructions, prompt })` · `generateObject({ schema })` (zod) · `streamText(...)` → [docs.nestjs.com/ai](https://docs.nestjs.com/ai/overview).

## 선택 인프라 (Redis · ElastiCache · DynamoDB)

env 를 설정했을 때만 로드된다 — 없으면 SQLite 만으로 부팅. 로컬 = `pnpm infra:up` (docker compose: Redis · ExtendDB).

| 모듈 | 켜는 env | 주입 |
| --- | --- | --- |
| [redis](docs/specs/modules/redis.md) | `REDIS_URL` (`rediss://` = TLS) · ElastiCache 클러스터 / Serverless 면 `REDIS_CLUSTER=true` | `@Inject(REDIS)` |
| [dynamodb](docs/specs/modules/dynamodb.md) | `DYNAMODB_ENABLED=true` · 로컬 `DYNAMODB_ENDPOINT=http://127.0.0.1:18080` + `AWS_REGION=us-east-1` | `@Inject(DYNAMODB)` (DocumentClient) |

로컬 DynamoDB = [ExtendDB](https://github.com/ExtendDB/extenddb) (AWS 오픈소스 DynamoDB 호환). e2e 는 `@extenddb/dev` 로 Docker 없이 띄운다.

## 커밋 / CI

Conventional Commits + footer (`Refs:` task id · `Spec:` 사양 경로 | pending | none · `ADR:` 번호 | none).
CI 가 커밋마다 감사하고 Actions Summary 에 표로 남긴다. 릴리스 태깅 · Docker 배포는 저장소 변수로 켜는 선택 기능 → [docs/ci-cd.md](docs/ci-cd.md).

## 환경 변수

`apps/api/.env.example` 참고. production 은 `ALLOWED_ORIGINS` 필수 (`*` 불가), 배포 환경(dev · qa · production)은 `SWAGGER_PASSWORD` 기본값 교체 필수 — 아니면 부팅 실패. 새 env 는 `turbo.json` `globalEnv` 에도 추가 (turbo strict env).
DB 는 SQLite 파일(`DB_DATABASE`, 앱 디렉터리 기준), 스키마 동기화 `DB_SYNCHRONIZE` (기본 production 외 on, Docker 이미지 on — migration 없음). production 은 synchronize 기본 off 라 migration 이 생기기 전까지는 `DB_SYNCHRONIZE=true` 로 띄운다. `DB_SYNCHRONIZE` = 부팅 시 MikroORM `schema.update({ safe: true })` (테이블 · 컬럼을 지우지 않음). Postgres 전환 시 `@mikro-orm/postgresql` + `database/database.module.ts` + SQLite 전용 부분을 함께 바꾼다 ([otel 사양 — 알려진 한계](docs/specs/modules/otel.md#알려진-한계)).
DB 를 안 쓰면 `apps/api/src/app.module.ts` 의 **DB 블록** (`DatabaseModule` · `OtelModule`) 을 주석 처리하고, `DB 블록` 표시가 붙은 e2e 를 정리한다 — ORM 설정을 아예 타지 않는다 ([app 사양](docs/specs/modules/app.md#흐름) · [ADR-0009](docs/adr/0009-db-off-by-comment.md)).
