import {
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';

import { OtelLog } from '../decorators/otel-log.decorator';

@Controller('examples/otel')
export class OtelExampleController {
  /**
   * 예시 1: 기본 사용 - 자동으로 "GET /examples/otel/basic" 이벤트명
   */
  @OtelLog()
  @Get('basic')
  basicExample() {
    return {
      message: '기본 OtelLog 예시',
      timestamp: new Date(),
    };
  }

  /**
   * 예시 2: 커스텀 이벤트명
   */
  @OtelLog({ eventName: 'custom_event_example' })
  @Get('custom-event')
  customEventExample() {
    return {
      message: '커스텀 이벤트명 예시',
    };
  }

  /**
   * 예시 3: Request Body 포함
   */
  @OtelLog({
    eventName: 'create_user_example',
    includeRequestBody: true,
  })
  @Post('with-request-body')
  withRequestBodyExample(@Body() body: any) {
    return {
      message: 'Request Body가 로깅됩니다',
      received: body,
    };
  }

  /**
   * 예시 4: Response Body 포함
   */
  @OtelLog({
    eventName: 'get_data_example',
    includeResponseBody: true,
  })
  @Get('with-response-body')
  withResponseBodyExample() {
    return {
      data: {
        id: 1,
        name: 'Test Data',
        items: [1, 2, 3, 4, 5],
      },
      message: 'Response Body가 로깅됩니다',
    };
  }

  /**
   * 예시 5: 민감 정보 제외
   */
  @OtelLog({
    eventName: 'login_example',
    includeRequestBody: true,
    excludeFields: ['password', 'ssn'], // password와 ssn은 [REDACTED]로 마스킹
  })
  @Post('sensitive-data')
  sensitiveDataExample(
    @Body() body: { username: string; password: string; ssn?: string },
  ) {
    return {
      message: 'password와 ssn은 로그에서 마스킹됩니다',
      username: body.username,
    };
  }

  /**
   * 예시 6: 커스텀 속성 추가
   */
  @OtelLog({
    eventName: 'feature_usage',
    customAttributes: {
      'feature.name': 'example_feature',
      'feature.version': 'v1.0',
      'feature.category': 'demo',
    },
  })
  @Get('custom-attributes')
  customAttributesExample() {
    return {
      message: '커스텀 속성이 추가됩니다',
    };
  }

  /**
   * 예시 7: 에러 처리
   */
  @OtelLog({
    eventName: 'error_example',
  })
  @Get('error')
  errorExample() {
    throw new HttpException(
      '의도적인 에러 예시',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }

  /**
   * 예시 8: 파라미터 포함
   */
  @OtelLog({
    eventName: 'get_user_by_id',
    customAttributes: {
      'resource.type': 'user',
    },
  })
  @Get('user/:id')
  getUserExample(@Param('id') id: string) {
    return {
      userId: id,
      name: `User ${id}`,
      message: 'userId가 자동으로 추출되어 로깅됩니다',
    };
  }

  /**
   * 예시 9: 모든 옵션 사용
   */
  @OtelLog({
    eventName: 'full_example',
    includeRequestBody: true,
    includeResponseBody: true,
    excludeFields: ['secret'],
    customAttributes: {
      'example.type': 'full',
      'example.version': '1.0',
    },
  })
  @Post('full-example')
  fullExample(@Body() body: any) {
    return {
      message: '모든 OtelLog 옵션을 사용한 예시',
      received: body,
      timestamp: new Date(),
    };
  }

  /**
   * 예시 10: 로깅 없음 (데코레이터 없음)
   */
  @Get('no-logging')
  noLoggingExample() {
    return {
      message: '이 요청은 로깅되지 않습니다 (@OtelLog 데코레이터 없음)',
    };
  }
}
