export type StandardResponse<T = any> = {
  data: T;
  statusCode: number;
  statusMessage: string;
  spendTime: string;
};

export type ErrorResponse = {
  statusCode: number;
  statusMessage: string;
  message: string;
  /** DTO 검증 실패(400)는 위반 메시지 배열 */
  systemMessage: string | string[];
  code: string;
  data?: any;
  path: string;
  timestamp: string;
};
