import {
  Controller,
  Get,
  NotFoundException,
  Query,
  Version,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CacheByRequestId,
  PaginateQueryDto,
  PaginationBuilder,
  ResponseBuilder,
} from '@repo/nestjs-common';

import { AppService } from './app.service';
import { OtelLog } from './modules/otel';

@ApiTags('App')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @OtelLog()
  @Get()
  @ApiOperation({ summary: 'Hello World' })
  @CacheByRequestId()
  getHello(): string {
    return this.appService.getHello();
  }

  @OtelLog()
  @Get('pagination-example')
  @ApiOperation({ summary: 'Pagination Example' })
  @CacheByRequestId()
  getPaginationExample(@Query() query: PaginateQueryDto) {
    const items = [
      {
        id: 1,
        name: 'sample-job',
        status: 'COMPLETED',
        stats: { total: 100, completed: 95, failed: 5, pending: 0 },
        progressPercentage: 100,
        createdAt: '2025-01-20T10:00:00.000Z',
        updatedAt: '2025-01-20T10:30:00.000Z',
      },
    ];
    return PaginationBuilder.build(
      items,
      100,
      query.page || 1,
      query.limit || 10,
    );
  }

  @Get('status')
  getStatus() {
    return {
      value: 'Object Storage Service is running',
    };
  }

  @Get('data')
  getData() {
    return {
      data: {
        version: '1.00',
      },
    };
  }

  @Get('error')
  getError() {
    throw new Error('This is a test error');
  }

  @Get('decorator-test')
  decoratorTest() {
    return ResponseBuilder.build(
      {
        message: 'This is a test for the decorator',
      },
      'This is a client message',
      'This is a system message',
      203,
    );
  }

  @Get('not-found')
  notFound() {
    throw new NotFoundException('This resource was not found');
  }

  @Version('2')
  @Get('hello')
  v2Hello() {
    return {
      message: 'Hello from v2!',
    };
  }
}
