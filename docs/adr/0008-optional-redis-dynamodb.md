# ADR-0008 — 선택 인프라: Redis(ElastiCache) · DynamoDB(로컬 ExtendDB)

- **Status**: Accepted
- **Date**: 2026-11-21
- **Refs**: 261121_001_monorepo-bootstrap
- **Supersedes**: —

## Context

개인 설계에서 캐시 · 키값 저장소로 ElastiCache · Redis · DynamoDB 를 쓴다. 템플릿에 기본 설정을 참고 코드로 두되, 쓰지 않는 프로젝트가 인프라 없이 부팅되어야 한다. 로컬 DynamoDB 는 AWS 가 공개한 [ExtendDB](https://github.com/ExtendDB/extenddb) (DynamoDB 호환, Apache-2.0) 를 쓴다.

## Decision

- `infra/redis` · `infra/dynamodb` global 모듈, `ConditionalModule` 로 env 가 있을 때만 로드 (`REDIS_URL` / `DYNAMODB_ENABLED`). 로드되면 헬스체크에 지표 추가.
- Redis 클라이언트 = node-redis. ElastiCache 와 로컬 Redis 는 같은 모듈 — `rediss://`(TLS) · `REDIS_CLUSTER`(클러스터 모드 · Serverless) · `REDIS_PASSWORD`(AUTH 토큰)로 구분.
- DynamoDB = AWS SDK v3 `DynamoDBDocumentClient`, 자격 증명은 SDK 기본 체인.
- 로컬 = `docker-compose.yml` (redis:8 · extenddb-dev 1.0.0, 127.0.0.1 만). e2e = `@extenddb/dev` 메모리 서버 (Docker 불필요) + CI Redis 서비스.

## Alternatives

| 대안 | 기각 이유 |
| --- | --- |
| DynamoDB Local (Amazon) | ExtendDB 가 트랜잭션 · 스트림 · PartiQL 등 더 넓게 지원하고 npm 으로 테스트 안에서 띄울 수 있다 |
| ioredis · Valkey GLIDE | node-redis 가 공식 클라이언트 — 클러스터 · TLS 지원으로 충분. GLIDE 는 네이티브 바이너리 추가 |
| 항상 로드 | 쓰지 않는 프로젝트가 Redis · AWS 없이 부팅하지 못한다 |

## Consequences

- **긍정**: env 만으로 켜고 끈다. DynamoDB 는 CI 에서도 실제 API 로 검증.
- **부정 / 비용**: 모듈이 꺼질 수 있으니 쓰는 쪽이 고려해야 한다. ElastiCache IAM 인증 · TLS 경로는 미검증 / 미구현.
- **후속**: request-id 캐시를 Redis 로 (`@keyv/redis`), ElastiCache IAM 인증.
