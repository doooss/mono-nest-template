---
entity: module
name: dynamodb
code: [apps/api/src/infra/dynamodb]
updated: 2026-11-21
refs: 261121_001_monorepo-bootstrap
---

# dynamodb (선택 — DynamoDB · 로컬 ExtendDB)

> `DYNAMODB_ENABLED=true` 일 때만 로드되는 global 모듈. `DynamoDBDocumentClient` 를 `DYNAMODB` 토큰으로 주입한다 (AWS SDK v3).

## 표면 (API)

HTTP 표면 없음. 서비스 API = `@Inject(DYNAMODB) db: DynamoDBDocumentClient` (JS 값 ↔ DynamoDB 타입 자동 변환) · `DynamoDbHealthIndicator`.

| env | 의미 |
| --- | --- |
| `DYNAMODB_ENABLED` | `true` 면 모듈 로드. 기본 `false` |
| `AWS_REGION` | 기본 `ap-northeast-2`. 로컬 ExtendDB 는 `us-east-1` 만 |
| `DYNAMODB_ENDPOINT` | 로컬 ExtendDB `http://127.0.0.1:18080`. AWS 에서는 비운다 |
| 자격 증명 | AWS SDK 기본 체인 — AWS 는 IAM 역할, 로컬은 `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` (ExtendDB 예시 키) |

## 흐름

1. 부팅 — `ConditionalModule` 이 `DYNAMODB_ENABLED` 를 보고 `DynamoDbModule` 을 로드 (접속은 첫 요청 때).
2. 헬스체크 — `ListTables` (`Limit: 1`). 종료 시 `destroy()`.

## 규칙 · 불변조건

- **R1** — 저장 시 `undefined` 속성은 빠진다 (`removeUndefinedValues`).
- **R2** — 테이블 생성 · 스키마는 이 모듈이 하지 않는다 (IaC 또는 각 기능이 담당). 새 테이블은 ACTIVE 까지 기다린다 (`waitUntilTableExists`).
- **R3** — 모듈이 로드되면 `/v1/health` 에 `dynamodb` 지표가 추가된다.

## 예외 케이스

| 케이스 | 동작 | 근거 |
| --- | --- | --- |
| ExtendDB + `ap-northeast-2` | `InvalidSignatureException` (region 은 `us-east-1` 만) | 실측 |
| 생성 직후 테이블에 쓰기 | `ResourceNotFoundException` — ACTIVE 까지 약 1초 | 실측, e2e 는 waiter 사용 |
| Set · 중첩 객체 · `undefined` 속성 | 왕복 정상, `undefined` 는 저장 안 됨 | `infra.e2e-spec.ts › round-trips a document` |

## 알려진 한계

- ExtendDB 는 Global tables · PITR 미지원, 단일 프로세스 — 로컬 · CI 용.

## 의존

- `@aws-sdk/client-dynamodb` · `@aws-sdk/lib-dynamodb` · 테스트 `@extenddb/dev` (메모리 서버)
- export: `DYNAMODB` · `DynamoDbHealthIndicator` (global)

## 근거

- `apps/api/src/infra/dynamodb/dynamodb.module.ts` · `apps/api/test/infra.e2e-spec.ts`
