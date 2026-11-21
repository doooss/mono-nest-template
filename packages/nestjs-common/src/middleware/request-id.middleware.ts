import { Injectable, NestMiddleware } from '@nestjs/common';
import { createHash } from 'crypto';
import dayjs from 'dayjs';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    // 클라이언트에서 보낸 ID가 있으면 우선 사용
    const clientRequestId = req.headers['x-request-id'];

    if (clientRequestId) {
      const id = Array.isArray(clientRequestId)
        ? clientRequestId[0]
        : clientRequestId;
      req['requestId'] = id;
      res.setHeader('x-request-id', id);
      return next();
    }

    // 10초 단위로 버킷팅된 Unix Timestamp 생성
    const now = dayjs();
    const unixTimestamp = now.unix(); // Unix timestamp (초 단위)
    const unixBucket = Math.floor(unixTimestamp / 10) * 10; // 10초 단위로 내림

    // Body가 파싱되었는지 확인 후 포함 (body-parser 이후 실행 보장)
    const bodyContent =
      req.body && Object.keys(req.body).length > 0
        ? JSON.stringify(req.body)
        : '';

    // Method, Path, Query, Params, Body를 조합하여 요청의 지문(Fingerprint) 생성
    const requestFingerprint = JSON.stringify({
      method: req.method,
      path: req.path, // URL에서 쿼리스트링을 제외한 경로만 사용
      params: req.params,
      query: req.query,
      body: bodyContent,
    });

    // 시간 버킷과 요청 지문을 조합하여 해시 생성 (10초 동안 동일 요청은 동일 ID)
    const hash = createHash('sha256')
      .update(`${unixBucket}-${requestFingerprint}`)
      .digest('hex')
      .substring(0, 12);

    // 최종 ID: unixBucket-hash 형태 (예: 1735664320-a1b2c3d4e5f6)
    const generatedId = `${unixBucket}-${hash}`;

    req['requestId'] = generatedId;
    res.setHeader('x-request-id', generatedId);

    next();
  }
}
