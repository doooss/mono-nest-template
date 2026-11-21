import { SetMetadata } from '@nestjs/common';

export const CACHE_BY_REQUEST_ID_KEY = 'cacheByRequestId';
export const CACHE_TTL_KEY = 'cacheByRequestIdTtl';

/**
 * Request ID 기반 응답 캐싱 데코레이터
 * @param ttlSeconds 캐시 유지 시간 (초 단위, 기본값: 10초)
 */
export const CacheByRequestId = (ttlSeconds: number = 10) => {
  return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {
    SetMetadata(CACHE_BY_REQUEST_ID_KEY, true)(target, propertyKey, descriptor);
    SetMetadata(CACHE_TTL_KEY, ttlSeconds)(target, propertyKey, descriptor);
    return descriptor;
  };
};
