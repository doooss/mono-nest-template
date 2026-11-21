# Testing

**테스트는 버그를 잡을 수 있을 때만 쓴다. 과도한 테스트는 지운다.** Jest 30.

## 쓴다

| 층 | 대상 | 위치 |
| --- | --- | --- |
| unit | 분기 있는 순수 로직 — 계산 · 검증 · 변환 · 상태 전이 | `<file>.spec.ts` (같은 폴더) |
| e2e | HTTP 계약 — 라우트 · 가드 · DTO 검증 · 응답 / 에러 포맷 · 실제 DB(SQLite) | `apps/api/test/<feature>.e2e-spec.ts` |

- DB 를 쓰는 로직은 순수 부분만 unit 으로 떼고, DB 경로는 e2e 로 실제 SQLite 에 태운다.
- 실행기는 `apps/api` 에만 있다. `packages/*` 로직은 앱 e2e 로 검증한다.

## 쓰지 않는다

- **DB mock** — `EntityRepository` / `EntityManager` 를 `jest.fn()` · `getRepositoryToken()` 으로 대체. mock 이 mock 값을 돌려주는 걸 확인할 뿐이다.
- 실제 AI 호출 — 프로바이더 대신 `FakeModel` (`@nestjs/ai/testing`) 로. 프롬프트 문구 자체를 단언하지 않는다.
- 프레임워크 · 라이브러리 동작 재확인 (Nest DI 주입 여부, zod 가 범위를 거르는지).
- 샘플 · 자명한 코드 ("Hello World" 반환, getter), 상태 코드 + `data` 존재만 보는 형식 단언.
- 같은 경로를 입력만 바꿔 반복하는 케이스, 큰 응답 snapshot.

## 규칙

- 버그 수정 · 리뷰에서 수용한 finding → 재현할 수 있으면 실패하는 테스트 먼저.
- 시간 · 랜덤 · 네트워크는 고정 (`jest.useFakeTimers()`, HTTP mock).
- 테스트 이름 = 문장 (`it('returns 404 when the log does not exist')`).
