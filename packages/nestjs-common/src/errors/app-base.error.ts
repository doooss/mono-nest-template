import { HttpStatus } from '@nestjs/common';

import { ErrorCode } from '../consts/error-code';

export class AppBaseError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly clientMessage: string,
    public readonly systemMessage: string,
    public readonly status: number = HttpStatus.INTERNAL_SERVER_ERROR,
    public readonly data: any = null,
  ) {
    super(systemMessage);
  }
}
