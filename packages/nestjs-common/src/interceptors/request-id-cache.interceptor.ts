import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Cache } from 'cache-manager';
import { Request } from 'express';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';

import {
  CACHE_BY_REQUEST_ID_KEY,
  CACHE_TTL_KEY,
} from '../decorators/cache-by-request-id.decorator';

@Injectable()
export class RequestIdCacheInterceptor implements NestInterceptor {
  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private reflector: Reflector,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const handler = context.getHandler();

    // @CacheByRequestId 데코레이터 확인
    const isCacheEnabled = this.reflector.get<boolean>(
      CACHE_BY_REQUEST_ID_KEY,
      handler,
    );

    if (!isCacheEnabled) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<Request>();
    const requestId = request['requestId'] as string | undefined;

    // requestId가 없으면 캐싱하지 않음
    if (!requestId) {
      return next.handle();
    }

    // 캐시 키 생성
    // 키 = method + URL + request id. id 만 쓰면 클라이언트가 같은 x-request-id 를 다른 경로 / 쿼리에
    // 재사용할 때 다른 응답이 돌아오고, 캐시 HIT 가 ValidationPipe 보다 먼저라 검증도 건너뛴다.
    // 사용자 구분은 없음 — 인증 응답을 캐시하려면 사용자 id 를 키에 추가해야 한다.
    const cacheKey = `request-id-cache:${request.method}:${request.originalUrl}:${requestId}`;

    // 캐시된 응답 확인
    const cachedResponse = await this.cacheManager.get(cacheKey);
    if (cachedResponse !== undefined && cachedResponse !== null) {
      // 캐시 히트 헤더 추가
      const response = context.switchToHttp().getResponse();
      response.setHeader('X-Cache-Status', 'HIT');
      return of(cachedResponse);
    }

    // TTL 가져오기 (기본값: 10초)
    const ttl = this.reflector.get<number>(CACHE_TTL_KEY, handler) || 10;

    // 캐시 미스 헤더를 미리 설정 (응답 전송 전)
    const response = context.switchToHttp().getResponse();
    response.setHeader('X-Cache-Status', 'MISS');
    response.setHeader('X-Cache-TTL', ttl.toString());

    // 캐시 미스 - 응답을 처리하고 캐싱
    return next.handle().pipe(
      tap(async (data) => {
        // 응답을 캐싱 (밀리초 단위로 변환)
        await this.cacheManager.set(cacheKey, data, ttl * 1000);
      }),
    );
  }
}
