import { SetMetadata } from '@nestjs/common';

/**
 * 데코레이터: 신규 API에서 표준 응답 형식을 강제합니다.
 */
export const EnforceStandardResponse = () =>
  SetMetadata('enforceStandardResponse', true);

/** ResponseBuilder 결과 — StandardResponseInterceptor 가 클래스로 식별한다 (`data` 속성 추측 X). */
export class BuiltResponse<T> {
  constructor(
    readonly data: T,
    readonly clientMessage: string,
    readonly systemMessage: string,
    readonly code: number,
  ) {}
}

/**
 * 표준 응답 형식 빌더
 */
export class ResponseBuilder {
  static build<T>(
    data: T,
    clientMessage: string,
    systemMessage: string,
    code: number = 200,
  ): BuiltResponse<T> {
    return new BuiltResponse(data, clientMessage, systemMessage, code);
  }
}
