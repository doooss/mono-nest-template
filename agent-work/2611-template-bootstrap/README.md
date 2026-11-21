# 2611-template-bootstrap

- **상태**: 진행 중
- **시작**: 2026-11-21

## 목표

모노레포 + 커밋 단위 CI/CD + "현재 사양과 흐름을 남기는" 출고 게이트가 동작하는 상태.

## 배경

작업 기록에 과정만 쌓이면 현재 동작이 흩어지고, 작업 종료를 배포 확인에 묶으면 task 가 오래 열린다.
결정 → [ADR-0001](../../docs/adr/0001-monorepo.md) · [ADR-0002](../../docs/adr/0002-current-spec-ship-gate.md) · [ADR-0003](../../docs/adr/0003-optional-docker-deploy.md).

## 작업

| id | 제목 | 상태 |
| --- | --- | --- |
| 261121_001_monorepo-bootstrap | 모노레포 전환 + 현재 사양 출고 게이트 도입 | done |

## 백로그

현재 사양 작성 중 확인된 기존 한계 (사양 `## 알려진 한계` 와 대응). 착수 시 `pnpm task:new misc <slug>`.

| 항목 | 사양 |
| --- | --- |
| `@OtelLog()` no-op — `OtelLogInterceptor` 미적용, 연결 시 PII 마스킹 보강 필요 (모듈 유지 여부 결정) | [otel](../../docs/specs/modules/otel.md#알려진-한계) |
| otel 조회 `limit` / `threshold` 검증 · 상한 없음, 조회 API 인증 없음 | [otel](../../docs/specs/modules/otel.md#알려진-한계) |
| otel SQLite 전용 (`json_extract` raw 조건) → Postgres 비호환 | [otel](../../docs/specs/modules/otel.md#알려진-한계) |
| ThrottlerGuard 미적용 (rate limit 없음) | [app](../../docs/specs/modules/app.md#알려진-한계) |
| ElastiCache IAM 인증 · TLS 경로 미검증, request-id 캐시 Redis 전환 | [redis](../../docs/specs/modules/redis.md#알려진-한계) |
| health DB down 시 상세 유실 | [health](../../docs/specs/modules/health.md#알려진-한계) |

## 회고

<!-- 에픽 종료 시 작성 -->
