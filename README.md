# nestjs-template

NestJS 12 백엔드 모노레포 템플릿 — pnpm 12 · Turborepo · MikroORM 7 (기본 SQLite) · `@nestjs/ai` (Anthropic · OpenAI · Gemini) · 커밋 단위 CI · [pstack](https://github.com/cursor/plugins/tree/main/pstack) 작업 방식.

## 시작

요구: Node ≥22.17 (CI 24 — Nest 12 · MikroORM 7 · `@nestjs/ai` 는 ESM 전용, CJS 앱이 `require(esm)` 으로 로드), pnpm 12 — `corepack enable` (Node 25+ 는 corepack 미동봉 → `npm i -g corepack` 먼저, 또는 `npm i -g pnpm@12`).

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
docs/ci-cd.md                CI · 릴리스 · 배포
.github/                     CI · PR 자동화 · 릴리스 · 배포
.claude/                     에이전트 규칙 · pstack 플러그인 설정 (AGENTS.md 가 인덱스, CLAUDE.md 가 가져옴)
```

## 명령

| 명령 | 역할 |
| --- | --- |
| `pnpm dev:api` | 개발 서버 (패키지 선빌드 후 watch) |
| `pnpm build` · `pnpm start:api` | 빌드 · production 실행 (새 DB 는 `DB_SYNCHRONIZE=true` 로 스키마 생성 — migration 없음) |
| `pnpm check-types` · `pnpm lint` · `pnpm test` · `pnpm test:e2e` | 검사 (CI 동일) |
| `pnpm lint:fix` · `pnpm format` | 자동 수정 |
| `pnpm docker:build` | 로컬 이미지 (`api:local`) |

## 작업 방식 — pstack

Claude Code · Cursor 공용. 저장소를 열면 [`.claude/settings.json`](.claude/settings.json) 이 `pstack@cursor-plugins` 설치를 제안한다 (Cursor = `/add-plugin pstack`).

```
/pstack:poteto-mode → playbook 대로 구현 · 검증 → /pstack:interrogate (독립 리뷰) → 커밋 · PR
```

- 코드 + 테스트가 사양. 작업 추적 파일 · 사양 문서 · ADR 은 두지 않는다 — 변경 이유는 커밋 메시지 · PR.
- 완료 = 실제로 실행한 근거를 PR `Ship gate` 에. 상세: [pstack 규칙](.claude/rules/pstack.md).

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
| [redis](apps/api/src/infra/redis/) | `REDIS_URL` (`rediss://` = TLS) · ElastiCache 클러스터 / Serverless 면 `REDIS_CLUSTER=true` | `@Inject(REDIS)` |
| [dynamodb](apps/api/src/infra/dynamodb/) | `DYNAMODB_ENABLED=true` · 로컬 `DYNAMODB_ENDPOINT=http://127.0.0.1:18080` + `AWS_REGION=us-east-1` | `@Inject(DYNAMODB)` (DocumentClient) |

로컬 DynamoDB = [ExtendDB](https://github.com/ExtendDB/extenddb) (AWS 오픈소스 DynamoDB 호환). e2e 는 `@extenddb/dev` 로 Docker 없이 띄운다.

## 커밋 / CI

Conventional Commits, 본문 = 왜 바꿨나 ([commit-pr](.claude/rules/commit-pr.md)).
CI 가 커밋마다 감사하고 Actions Summary 에 표로 남긴다. 릴리스 태깅 · Docker 배포는 저장소 변수로 켜는 선택 기능 → [docs/ci-cd.md](docs/ci-cd.md).

## 환경 변수

`apps/api/.env.example` 참고. production 은 `ALLOWED_ORIGINS` 필수 (`*` 불가), 배포 환경(dev · qa · production)은 `SWAGGER_PASSWORD` 기본값 교체 필수 — 아니면 부팅 실패. 새 env 는 `turbo.json` `globalEnv` 에도 추가 (turbo strict env).
DB 는 SQLite 파일(`DB_DATABASE`, 앱 디렉터리 기준), 스키마 동기화 `DB_SYNCHRONIZE` (기본 production 외 on, Docker 이미지 on — migration 없음). production 은 synchronize 기본 off 라 migration 이 생기기 전까지는 `DB_SYNCHRONIZE=true` 로 띄운다. `DB_SYNCHRONIZE` = 부팅 시 MikroORM `schema.update({ safe: true })` (테이블 · 컬럼을 지우지 않음). Postgres 전환 시 `@mikro-orm/postgresql` + `database/database.module.ts` + SQLite 전용 부분을 함께 바꾼다 ([otel — 알려진 한계](apps/api/src/modules/otel/README.md#알려진-한계)).
DB 를 안 쓰면 `apps/api/src/app.module.ts` 의 **DB 블록** (`DatabaseModule` · `OtelModule`) 을 주석 처리하고, `DB 블록` 표시가 붙은 e2e 를 정리한다 — ORM 설정을 아예 타지 않는다 (`app.module.ts` 주석 참고).
