# Monorepo

패키지를 넘나드는 수정 · 새 패키지 · 의존성 추가 시. pnpm 12 workspace + Turborepo.

## Layout

```
apps/
  api/                       NestJS 앱 (package "api")
packages/
  nestjs-common/             @repo/nestjs-common — base · decorators · errors · filters ·
                             interceptors · middleware · paginate · ErrorCode (tsc → dist)
  types/                     @repo/types — Env · StandardResponse · ErrorResponse (tsc → dist)
  config/{typescript,eslint,prettier}
docker/  docs/
```

## Import 방향

```
types ──► nestjs-common ──► apps/*        config/* ──► devDependency only
```

- `packages/*` 는 `apps/*` 를 import 하지 않는다. 패키지 간 = workspace 이름 (`@repo/nestjs-common`) — 상대 경로 · `dist/` · `src/` deep import 금지.
- Nest / MikroORM / class-validator 는 `nestjs-common` 의 **peerDependency** — 런타임 인스턴스 1개 (데코레이터 메타데이터 공유).

## 빌드 · env (알아둘 것)

- `packages/*` 는 dist 로 빌드되어 소비된다. turbo `dependsOn: ["^build"]` 가 앞서 빌드 — 패키지 수정 후에는 turbo 경유로 실행 (`pnpm build`, `pnpm dev:api`). `nest` 단독 실행은 패키지를 다시 빌드하지 않는다.
- 앱 작업 디렉터리 = `apps/api` — `.env.<NODE_ENV>` · SQLite 파일 · `public/` 기준.
- turbo **strict env mode** — `turbo.json` `globalEnv` 에 없는 환경 변수는 태스크에 전달되지 않는다 (셸 / CI 로 넣어도 `undefined`).
- pnpm 12 는 미승인 빌드 스크립트를 설치 오류로 처리 → `pnpm-workspace.yaml` `allowBuilds` 에 명시. 의존성이 싣는 agent skill 링크는 `permissions.<pkg>.skills` 로 결정 (`ai` = 거부).
- lockfile = 루트 `pnpm-lock.yaml` 하나. `npm` / `yarn` 쓰지 않는다.

## 명령

| 작업 | 명령 |
| --- | --- |
| 개발 서버 | `pnpm dev:api` (http://localhost:3000/v1) |
| 빌드 / prod 실행 | `pnpm build` / `pnpm start:api` |
| 검사 | `pnpm check-types` · `pnpm lint` · `pnpm test` · `pnpm test:e2e` |
| 의존성 추가 | `pnpm --filter api add <dep>` · 루트 도구 `pnpm add -wD <dep>` |
| 내부 패키지 연결 | `pnpm --filter api add @repo/<pkg>@workspace:*` |

## 새 패키지

`packages/<name>/` · `name: "@repo/<name>"` · `private: true` · `@repo/typescript-config` 확장 · `src/index.ts` 공개 API · `build` / `check-types` / `lint` 스크립트 (turbo 자동 인식).
