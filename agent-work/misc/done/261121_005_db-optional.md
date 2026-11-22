---
id: 261121_005_db-optional
date: 2026-11-21
task: db-optional
epic: misc
status: done
completed-at: 2026-11-21
related-code: [apps/api/src/app.module.ts, apps/api/src/modules/health, apps/api/test]
spec: [docs/specs/modules/app.md, docs/specs/modules/health.md, docs/specs/modules/otel.md, docs/specs/modules/ai.md, docs/specs/flows/http-request.md]
adr: 0009
review: passed (2026-11-21, rounds 2)
acceptance: []
links: []
---

# DB 를 쓰지 않을 때 DB 설정을 타지 않게

## 최종 사양

- `app.module.ts` 에 **DB 블록** = `DatabaseModule` + `OtelModule` (`otel_logs` 테이블). 기본 on.
- DB 를 안 쓰면 DB 블록 (`// DB 블록` 표시 import 2줄 + imports 2줄) 주석 처리 → MikroORM 초기화 · 스키마 동기화 · SQLite 파일 생성 없음.
- health 는 `@Optional() MikroORM` 이 있을 때만 `database` 지표 → 끄면 `details: {}` 로 200.
- 끌 때 정리할 e2e 에 `DB 블록` 표시 (otel-log e2e 삭제 · health / infra e2e 의 `database` 단언 제거).
- 상세: [app](../../../docs/specs/modules/app.md) · [health](../../../docs/specs/modules/health.md) · [otel](../../../docs/specs/modules/otel.md).

## 예외 케이스

| # | 케이스 | 판정 | 처리 · 근거 |
| --- | --- | --- | --- |
| 1 | DB 블록만 끄면 e2e 3 suite 실패 (health · infra `database` 단언, otel-log `app.get(MikroORM)`) | 수용 | 주석 · e2e 에 `DB 블록` 표시 + 정리 안내. 안내대로 끈 상태에서 e2e 3 suite green 실측 |
| 2 | health · app · otel 사양 드리프트 | 수용 | 세 사양 갱신 (R4 · R5 · 예외 케이스) |
| 3 | "DB env 는 무시된다" 문구 — `DB_SYNCHRONIZE=yes` 는 여전히 부팅 실패 | 수용 | 문구 = "env 검증만 되고 쓰이지 않는다", app 사양 R5 |
| 4 | `contextName` 다중 DB 구성이면 `database` 지표가 소리 없이 빠짐 | 반박 | 템플릿은 이름 없는 context 하나. 이름 있는 context 는 변경 전에도 connection 을 직접 넘겨야 동작 — health 사양 알려진 한계에 기록 |
| 5 | DB 블록 중 `DatabaseModule` 만 끔 | 반박 | 부팅 실패로 바로 드러남 (`forFeature`). 블록 단위로 끄도록 안내 — app 사양 예외 케이스 |

## 결정

[ADR-0009](../../../docs/adr/0009-db-off-by-comment.md) — DB 끄기 = 루트 모듈 주석 처리, env 플래그 (`ConditionalModule`) 기각.

## 검증

- DB on: `pnpm check-types` ✅ · `pnpm lint` ✅ · `pnpm test` ✅ 10 passed · `pnpm test:e2e` ✅ 12 passed / 1 skipped · `pnpm build` ✅
- DB off (임시 적용 후 원복): `tsc --noEmit` ✅ · `eslint --max-warnings 0` ✅ · `node dist/main.js` → `/v1/health` 200 `details: {}` · `/v1` 200 · SQLite 파일 없음 · 안내대로 e2e 정리 후 `pnpm test:e2e` ✅ 10 passed / 1 skipped
