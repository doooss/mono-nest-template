# ADR-0001 — pnpm + Turborepo 모노레포 (`apps/api` + `@repo/*`)

- **Status**: Accepted
- **Date**: 2026-11-21
- **Refs**: 261121_001_monorepo-bootstrap

## Context

단일 Nest 프로젝트(`src/common` 에 공통 코드)로는 두 번째 앱(worker, flow 등)이 생길 때 공통 인프라를 복사하게 된다.
`apps/*` + `packages/*` 모노레포(pnpm + Turbo)는 앱 간 공통 코드를 패키지로 공유하는 검증된 구조다.

## Decision

- pnpm 11 workspace + Turborepo. 앱 `apps/api`, 공유 `packages/nestjs-common` · `packages/types` · `packages/config/{typescript,eslint,prettier}`. scope = `@repo/*`.
- 공유 패키지는 tsc → `dist` 로 빌드해 소비. turbo `dependsOn: ["^build"]` 로 순서 보장.
- 앱 전용(env 스키마, HTTP 표면이 있는 health / otel 모듈)은 앱에 둔다. 횡단 인프라(필터 · 인터셉터 · 미들웨어 · base · paginate · ErrorCode)만 패키지로.
- Nest · ORM(MikroORM) · class-validator 는 패키지의 peerDependency — 데코레이터 메타데이터를 앱과 같은 인스턴스로 공유.

## Alternatives

| 대안 | 기각 이유 |
| --- | --- |
| 단일 앱 유지 | 앱 추가 시 공통 코드 복사 / 분기 |
| Nest CLI monorepo (`nest g app`) | Nest 전용 빌드 체계, 캐시 없음, 비 Nest 패키지 / FE 와 규칙이 갈림 |
| Nx | 기능 과다 · 설정 표면 큼. Turbo + pnpm 이 FE 템플릿과 동일 도구 |
| 패키지 JIT(소스 직접 import) | Nest 데코레이터 / emitDecoratorMetadata 를 앱 빌드에서 트랜스파일해야 함 → 빌드 경로 복잡 |

## Consequences

- **긍정**: 앱 추가 = `apps/<name>` + 기존 패키지 의존. turbo 캐시로 CI 단축. FE 템플릿과 같은 명령 체계.
- **부정**: 패키지 수정 후 turbo 경유 빌드 필요 (`nest` 단독 실행은 패키지 재빌드 안 함). Docker 빌드가 `turbo prune` 단계를 가진다.
- **후속**: 패키지 공개 API 는 `docs/specs/packages/` 에 현재 사양으로 유지.
