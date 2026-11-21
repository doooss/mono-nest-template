# syntax=docker/dockerfile:1
# OPTIONAL deploy artifact — apps/api 단독 이미지. 배포를 안 쓰면 이 파일은 무시해도 된다.
#   build : docker build -f docker/api.Dockerfile -t api:local .   (context = repo root)
#   run   : docker run --rm -p 3000:3000 -e ALLOWED_ORIGINS=https://example.com -e SWAGGER_PASSWORD=<secret> api:local
# production 기동은 ALLOWED_ORIGINS 명시 + SWAGGER_PASSWORD 기본값 교체가 필수 (apps/api/src/config/env.validation.ts).

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /repo

# 1) prune — api 와 그 workspace 의존만 남긴 최소 트리 (out/json = 매니페스트, out/full = 소스)
FROM base AS pruner
COPY . .
# turbo 버전 = lockfile 의 turbo 와 맞춘다 (재현 가능한 prune)
RUN pnpm dlx turbo@2.11.13 prune api --docker

# 2) build — 의존 설치(레이어 캐시) → 빌드 → prod 전용 배포 디렉토리 생성
FROM base AS builder
# better-sqlite3 prebuilt 바이너리 실패 시 소스 빌드용 툴체인
RUN apk add --no-cache python3 make g++
COPY --from=pruner /repo/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY --from=pruner /repo/out/full/ .
RUN pnpm turbo run build --filter=api...
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm --filter=api deploy --prod --legacy /prod/api

# 3) runtime
FROM node:${NODE_VERSION}-alpine AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV DB_DATABASE=/app/data/database.sqlite
# migration 이 없는 SQLite 템플릿 — 새 볼륨에 스키마를 만들기 위해 동기화 on. migration 도입 시 false
ENV DB_SYNCHRONIZE=true
WORKDIR /app
# 앱 파일은 root 소유(런타임 사용자 쓰기 불가) — 쓰기 가능한 곳은 SQLite 데이터 디렉터리만
COPY --from=builder /prod/api ./
RUN mkdir -p /app/data && chown node:node /app/data
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
