import { SetMetadata } from '@nestjs/common';

export const OTEL_LOG_KEY = 'otel:log';
export const OTEL_LOG_OPTIONS_KEY = 'otel:log:options';

export interface OtelLogOptions {
  /**
   * 커스텀 이벤트명 (기본값: HTTP Method + Path)
   */
  eventName?: string;

  /**
   * Request Body 포함 여부 (기본값: false)
   */
  includeRequestBody?: boolean;

  /**
   * Response Body 포함 여부 (기본값: false)
   */
  includeResponseBody?: boolean;

  /**
   * 추가 커스텀 속성
   */
  customAttributes?: Record<string, any>;

  /**
   * 민감 정보 필드 제외 (예: password, token 등)
   */
  excludeFields?: string[];
}

/**
 * OpenTelemetry 로깅을 활성화하는 데코레이터
 * 클래스(컨트롤러) 또는 메서드에 모두 적용 가능
 *
 * @example
 * ```typescript
 * // 메서드에 적용
 * @OtelLog()
 * @Post('create')
 * createUser() {}
 *
 * // 옵션과 함께 사용
 * @OtelLog({ eventName: 'user_login', includeRequestBody: true })
 * @Post('login')
 * login() {}
 *
 * // 컨트롤러 전체에 적용
 * @OtelLog()
 * @Controller('users')
 * export class UsersController {}
 * ```
 */
export const OtelLog = (options?: OtelLogOptions) => {
  return (
    target: any,
    propertyKey?: string | symbol,
    descriptor?: PropertyDescriptor,
  ) => {
    if (descriptor) {
      // 메서드 데코레이터
      SetMetadata(OTEL_LOG_KEY, true)(target, propertyKey!, descriptor);
      if (options) {
        SetMetadata(OTEL_LOG_OPTIONS_KEY, options)(
          target,
          propertyKey!,
          descriptor,
        );
      }
    } else {
      // 클래스 데코레이터
      SetMetadata(OTEL_LOG_KEY, true)(target);
      if (options) {
        SetMetadata(OTEL_LOG_OPTIONS_KEY, options)(target);
      }
    }
  };
};

/**
 * OpenTelemetry 로깅을 비활성화하는 데코레이터
 * (전역 설정 시 특정 메서드만 제외할 때 사용)
 */
export const BlockOtelLog = () => {
  return (
    target: any,
    propertyKey?: string | symbol,
    descriptor?: PropertyDescriptor,
  ) => {
    if (descriptor) {
      SetMetadata(OTEL_LOG_KEY, false)(target, propertyKey!, descriptor);
    } else {
      SetMetadata(OTEL_LOG_KEY, false)(target);
    }
  };
};
