import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

import { ErrorCode } from '../consts/error-code';
import { AppBaseError } from '../errors/app-base.error';

export interface AllExceptionsFilterOptions {
  /** false = 5xx 응답의 systemMessage 를 숨긴다 (production). 로그에는 항상 남는다 */
  exposeInternalErrors?: boolean;
}

function codeFor(status: number): ErrorCode {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return ErrorCode.BAD_REQUEST;
    case HttpStatus.UNAUTHORIZED:
      return ErrorCode.UNAUTHORIZED;
    case HttpStatus.FORBIDDEN:
      return ErrorCode.FORBIDDEN;
    case HttpStatus.NOT_FOUND:
      return ErrorCode.NOT_FOUND;
    case HttpStatus.TOO_MANY_REQUESTS:
      return ErrorCode.TOO_MANY_REQUESTS;
    default:
      return ErrorCode.INTERNAL_SERVER_ERROR;
  }
}

// express 미들웨어(body-parser 등)가 던지는 http-errors — HttpException 이 아니지만 4xx status 를 가진다
function clientErrorStatus(exception: unknown): number | null {
  const status = (exception as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500
    ? status
    : null;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly options: AllExceptionsFilterOptions = {}) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const errorInfo = (() => {
      if (exception instanceof AppBaseError) {
        return {
          status: exception.status,
          code: exception.code,
          clientMessage: exception.clientMessage,
          systemMessage: exception.systemMessage,
          data: exception.data,
        };
      }

      if (exception instanceof HttpException) {
        const status = exception.getStatus();
        const res = exception.getResponse() as any;
        const systemMessage = res.message || exception.message;
        const rawClientMessage =
          typeof res === 'string' ? res : res.message || '오류가 발생했습니다.';
        const clientMessage = Array.isArray(rawClientMessage)
          ? rawClientMessage.join(', ')
          : rawClientMessage;

        return {
          status,
          code: codeFor(status),
          clientMessage,
          systemMessage,
          data: null,
        };
      }

      const clientStatus = clientErrorStatus(exception);
      if (clientStatus !== null) {
        const message =
          exception instanceof Error ? exception.message : 'Bad Request';
        return {
          status: clientStatus,
          code: codeFor(clientStatus),
          clientMessage: message,
          systemMessage: message,
          data: null,
        };
      }

      const systemMessage =
        exception instanceof Error
          ? exception.message
          : 'Internal Server Error';

      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        code: ErrorCode.INTERNAL_SERVER_ERROR,
        clientMessage: '서버 내부 오류가 발생했습니다.',
        systemMessage,
        data: null,
      };
    })();

    const { status, code, clientMessage, systemMessage, data } = errorInfo;
    const isServerError = status >= 500;
    const hideInternal =
      isServerError && this.options.exposeInternalErrors === false;

    const errorResponse = {
      statusCode: status,
      statusMessage: HttpStatus[status] || 'Error',
      message: clientMessage,
      systemMessage: hideInternal ? 'Internal Server Error' : systemMessage,
      code: code,
      data: data,
      path: request.url,
      timestamp: new Date().toISOString(),
    };

    // 로그 = method · path(쿼리 제외) · status · 메시지. 5xx 만 error + stack
    const line = `[${request.method}] ${request.path} - ${status} - ${systemMessage}`;
    if (isServerError)
      this.logger.error(
        line,
        exception instanceof Error ? exception.stack : undefined,
      );
    else this.logger.warn(line);

    response.status(status).json(errorResponse);
  }
}
