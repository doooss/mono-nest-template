# ADR-0005 — 의존성 기준선: NestJS 12 · TypeScript 6

- **Status**: Accepted
- **Date**: 2026-11-21
- **Refs**: 261121_001_monorepo-bootstrap
- **Supersedes**: —

## Context

템플릿 점검 시점(2026-11)에 semver 범위 안은 전부 최신이었고, 메이저만 남았다: NestJS 12 · TypeScript 7 · ESLint 10 · class-validator 0.15. (ORM 은 [ADR-0006](0006-mikro-orm.md))
제약: NestJS 12 는 **ESM 전용** 패키지, TypeScript 7(네이티브 컴파일러)은 ts-jest(`<7`) · typescript-eslint(`<6.1`) 가 아직 지원하지 않는다. Nest 12 schematics 는 TypeScript `^6` 을 요구한다.

## Decision

- NestJS 12 · class-validator 0.15 · ESLint 10 · TypeScript **6.0** 으로 올린다. TS 7 은 툴체인 지원 후.
- 앱은 CommonJS 빌드 유지 — Node 의 `require(esm)` 으로 ESM 패키지(Nest 12 · MikroORM 7 · `@nestjs/ai`)를 로드한다 (engines `>=22.17` — MikroORM 7 요구).
- Jest 는 `NODE_OPTIONS=--experimental-vm-modules` 로 실행 (jest-runtime 의 require(esm) 경로가 VM modules 를 쓴다). 스크립트에 포함.
- TS 6 기본값 변화에 맞춰 명시: `strict: false`(기존 동작 유지) · `types` 지정 · `baseUrl` 제거 · `rootDir` · `esModuleInterop` 기본 import(`import compression from 'compression'`).
- `@types/node` 는 최소 지원 런타임(22)에 맞춘다 — 최신(26)은 22 에 없는 API 를 허용한다.

## Alternatives

| 대안 | 기각 이유 |
| --- | --- |
| Nest 11 유지 | 새 프로젝트가 시작부터 한 메이저 뒤처진다 |
| 앱 전체 ESM 전환 (`"type": "module"`) | 데코레이터 메타데이터 · Jest · Nest CLI 설정 변경 폭이 크다. require(esm) 으로 충분 |
| TypeScript 7 | ts-jest · typescript-eslint 미지원 — lint / test 가 깨진다 |
| Vitest 로 교체 | 테스트 러너 교체는 별도 결정. Jest 는 플래그 하나로 동작 |

## Consequences

- **긍정**: 최신 메이저 기준으로 시작. 검증 — check-types · lint · unit · e2e · build green, 빌드된 서버 기동 확인.
- **부정 / 비용**: `--experimental-vm-modules` 경고 출력. Node 22.0–22.16 미지원.
- **후속**: TS 7 — ts-jest · typescript-eslint 지원 시. Jest 가 플래그 없이 require(esm) 을 지원하면 플래그 제거.
