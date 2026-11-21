import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { StandardResponse } from '@repo/types';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { BuiltResponse } from '../decorators/standard-response.decorator';

@Injectable()
export class StandardResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const now = Date.now();
    const ctx = context.switchToHttp();
    const request = ctx.getRequest();
    const response = ctx.getResponse();

    return next.handle().pipe(
      map((data) => {
        const spendTime = `${Date.now() - now}ms`;
        const statusCode = response?.statusCode || HttpStatus.OK;
        const statusMessage = response?.statusMessage || 'OK';

        // 파일 스트림은 감싸지 않는다
        if (data instanceof StreamableFile) return data;

        // GET 요청에서 JSON이 아닌 응답이면 가공하지 않고 그대로 반환
        if (
          request.method === 'GET' &&
          response.getHeader('content-type') &&
          !response
            .getHeader('content-type')
            ?.toString()
            .includes('application/json')
        ) {
          return data;
        }

        // ResponseBuilder 결과만 메시지 형태로. `data` 속성이 있는 일반 객체는 그대로 감싼다
        if (data instanceof BuiltResponse) {
          return {
            data: data.data,
            statusCode: data.code || statusCode,
            systemMessage: data.systemMessage || statusMessage,
            message: statusMessage,
            clientMessage: data.clientMessage || statusMessage,
            spendTime,
          };
        }

        // 표준 응답으로 감싸기
        return {
          data,
          statusCode,
          statusMessage,
          spendTime,
        } as StandardResponse<typeof data>;
      }),
    );
  }
}
