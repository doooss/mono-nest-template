# Code Style

모든 코드 변경에 적용.

1. **요청된 변경만.** 같은 파일의 무관한 리팩터 · 스타일 정리를 끼워 넣지 않는다 (lint fix 제외).
2. **lint + type clean.** `pnpm lint` · `pnpm check-types` 통과 (CI 동일). lint 에 prettier 포함 → `pnpm lint:fix`. `eslint-disable` · `@ts-ignore` 대신 원인을 고치고, 불가피하면 `// @ts-expect-error <사유>`.
3. **경계에서 검증.** HTTP 입력 = DTO, env · 외부 API 응답 = zod. `any` 로 경계를 통과시키지 않는다.
4. **계층 · DI.** 계층은 [nestjs.md](nestjs.md). 서비스 · 클라이언트는 주입받는다 — 사용처에서 `new` 하지 않는다.
5. **로그.** 출하 경로에 `console.log` 금지 — Nest `Logger` (bootstrap 배너 예외).

## 이름 · import

- 파일 kebab-case — `<feature>.service.ts` · `dto/create-<x>.dto.ts` · `entities/<x>.entity.ts` · `test/<feature>.e2e-spec.ts`. named export.
- alias: 앱 내부 `@/*` → `apps/api/src/*`, 패키지 `@repo/<pkg>`. 새 alias = `tsconfig.json` + jest `moduleNameMapper` 같은 커밋.
