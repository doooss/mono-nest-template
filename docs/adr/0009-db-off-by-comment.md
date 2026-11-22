# ADR-0009 — DB 끄기 = 루트 모듈 주석 처리

- **Status**: Accepted
- **Date**: 2026-11-21
- **Refs**: 261121_005_db-optional
- **Supersedes**: —

## Context

DB 를 쓰지 않는 프로젝트도 템플릿에서 시작한다. 지금까지는 `DatabaseModule` 이 무조건 로드돼 MikroORM 연결 · 스키마 동기화 · SQLite 파일 생성을 탔다. `OtelModule` (`otel_logs` 테이블) 과 health 의 DB 지표가 MikroORM 에 묶여 있어서, `DatabaseModule` 하나만 빼면 부팅이나 헬스체크가 깨졌다.

## Decision

`app.module.ts` 에서 `DatabaseModule` 과 `OtelModule` 을 하나의 **DB 블록**으로 묶는다. DB 를 쓰지 않으면 이 블록(import 2줄 + imports 2줄)을 주석 처리한다. 관련 e2e 는 `DB 블록` 표시로 찾는다. health 는 `@Optional() MikroORM` 이 있을 때만 DB 지표를 넣는다. env 플래그는 두지 않는다.

## Alternatives

| 대안 | 기각 이유 |
| --- | --- |
| `DB_ENABLED` env + `ConditionalModule` (ADR-0008 방식) | DB 는 런타임 인프라 토글이 아니라 프로젝트를 시작할 때 한 번 정하는 구조 선택이다. env 로 끄면 DB 를 쓰는 코드(entity · repository)와 e2e 가 env 에 따라 깨지는 상태가 계속 남는다. 주석 처리하면 컴파일 · lint 단계에서 드러난다 |
| `DatabaseModule` 만 주석 처리하도록 두기 | `OtelModule` 의 `forFeature` 가 MikroORM 을 요구해 부팅이 실패하고, health 의 `pingCheck('database')` 가 항상 실패한다 |
| MikroORM 패키지 의존까지 제거 | `@repo/nestjs-common` `BaseEntity` 가 데코레이터를 로드한다. 패키지 구조 변경이 필요해 범위를 넘는다 — 설치는 유지하고 설정만 타지 않게 한다 |

## Consequences

- **긍정**: 끄는 방법이 루트 모듈 한 곳에 보인다. 끄면 ORM 초기화 · SQLite 파일 생성이 아예 없다.
- **부정 / 비용**: 끌 때 e2e 를 손으로 정리해야 한다 (otel-log e2e 삭제, health · infra e2e 의 `database` 단언 제거). health 는 MikroORM 클래스 토큰만 보므로 `contextName` 을 쓰는 다중 DB 구성에서는 DB 지표가 빠진다.
- **후속**: 없음.
