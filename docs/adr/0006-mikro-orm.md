# ADR-0006 — ORM = MikroORM 7

- **Status**: Accepted
- **Date**: 2026-11-21
- **Refs**: 261121_001_monorepo-bootstrap
- **Supersedes**: —

## Context

템플릿의 ORM 을 TypeORM 에서 MikroORM 으로 바꾸기로 했다 (템플릿 소유자 결정). 동시에 TypeORM 1 은 `sqlite`(sqlite3) 드라이버를 제거했고, 템플릿은 SQLite 기본 + Postgres 전환을 전제로 한다.

## Decision

- MikroORM 7 — `@mikro-orm/core` · `@mikro-orm/nestjs` · `@mikro-orm/sqlite` (better-sqlite3 내장) · `@mikro-orm/decorators` (legacy 데코레이터 + `ReflectMetadataProvider`, 기존 `emitDecoratorMetadata` 그대로).
- 연결 = `database/database.module.ts` (`forRootAsync` + ConfigService, `autoLoadEntities`). 엔티티 등록 = 소유 모듈 `forFeature`.
- `DB_SYNCHRONIZE` 는 유지하되 의미를 `schema.update({ safe: true })` 로 — 테이블 · 컬럼을 지우지 않는다. migration 도입 시 production off.
- soft delete 는 `BaseService` 가 `deletedAt: null` 조건으로 (MikroORM 내장 기능 없음).
- 헬스체크 = terminus `MikroOrmHealthIndicator`.

## Alternatives

| 대안 | 기각 이유 |
| --- | --- |
| TypeORM 1 유지 | 템플릿 소유자가 MikroORM 기준을 원함. Unit of Work · identity map 이 없어 저장 시점이 호출마다 흩어진다 |
| Prisma | 스키마 파일 + 코드 생성 단계 — 데코레이터 엔티티 · 모듈별 소유 구조와 맞지 않는다 |
| Drizzle | SQL 빌더 중심 — 엔티티 / repository 계층을 직접 만들어야 한다 |

## Consequences

- **긍정**: 변경을 `flush` 한 번에 모은다 (Unit of Work). 요청마다 EntityManager 가 fork 되어 요청 간 상태가 섞이지 않는다.
- **부정 / 비용**: 변경 감지가 자동이 아니다 — `em.persist(entity).flush()` 명시. 요청 밖(타이머 · 큐)에서는 `em.fork()` 필요. MikroORM 7 은 ESM 전용 · Node ≥22.17.
- **후속**: migration (`@mikro-orm/migrations`) 도입 시 `DB_SYNCHRONIZE` 를 production 에서 끈다.
