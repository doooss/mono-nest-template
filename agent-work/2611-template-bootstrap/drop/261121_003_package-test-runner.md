---
id: 261121_003_package-test-runner
date: 2026-11-21
task: package-test-runner
epic: 2611-template-bootstrap
status: drop
dropped-at: 2026-11-21
drop-reason: 테스트 원칙 — 패키지 로직은 앱 e2e(실제 HTTP · SQLite)로 검증, 패키지 전용 실행기는 과도
related-code: [packages/nestjs-common, packages/types]
spec: []
adr: pending
review: pending
acceptance:
  - `pnpm test` 가 packages 테스트도 실행
  - testing.md 의 "packages 실행기 없음" 문구 제거
links: [261121_001_monorepo-bootstrap, 리뷰 B12]
---

# 공유 패키지 jest 실행기

## 목표

`packages/*` 에 테스트 실행기가 없어 공유 로직(paginate, request-id, filter)을 패키지 단위로 테스트할 수 없다 (적대적 리뷰 B12 이월).

## 범위

- in: 패키지 jest 설정 + turbo test 연결 + paginate / request-id unit 테스트
- out: 기존 앱 테스트 이동

## Acceptance

- [ ] `pnpm test` 가 packages 테스트도 실행
- [ ] testing.md 의 "packages 실행기 없음" 문구 제거

## 체크리스트

- [ ] 구현
- [ ] 출고 게이트 (/ship-task)

## 메모

<!-- 진행 중 자유 기록. 출고(ship-task) 시 이 섹션은 삭제하고 본문을
     ## 최종 사양 / ## 예외 케이스 / ## 결정 / ## 검증 으로 압축한다 -->
