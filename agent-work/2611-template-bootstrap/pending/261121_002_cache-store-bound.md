---
id: 261121_002_cache-store-bound
date: 2026-11-21
task: cache-store-bound
epic: 2611-template-bootstrap
status: pending
related-code: [apps/api/src/app.module.ts, packages/nestjs-common/src/interceptors]
spec: []
adr: pending
review: pending
acceptance:
  - 고유 x-request-id 1만 건 요청 후 캐시 항목 수 ≤ 상한
  - app.md 알려진 한계에서 제거, 예외 케이스로 이동
links: [261121_001_monorepo-bootstrap, 리뷰 B6]
---

# 요청 캐시 항목 수 상한

## 목표

`CacheModule.register({ max })` 의 `max` 가 cache-manager 7 에서 무시돼 request-id 캐시가 무한히 커질 수 있다 (적대적 리뷰 B6 이월). 항목 수 상한 있는 store 로 교체.

## 범위

- in: LRU store 도입 (새 의존성 → ADR), 상한 · ttl 설정, 사양 갱신
- out: 분산 캐시(Redis)

## Acceptance

- [ ] 고유 x-request-id 1만 건 요청 후 캐시 항목 수 ≤ 상한
- [ ] app.md 알려진 한계에서 제거, 예외 케이스로 이동

## 체크리스트

- [ ] 구현
- [ ] 출고 게이트 (/ship-task)

## 메모

<!-- 진행 중 자유 기록. 출고(ship-task) 시 이 섹션은 삭제하고 본문을
     ## 최종 사양 / ## 예외 케이스 / ## 결정 / ## 검증 으로 압축한다 -->
