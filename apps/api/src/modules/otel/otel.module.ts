import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { OtelLogController } from './controllers/otel-log.controller';
import { OtelLogEntity } from './entities/otel-log.entity';
import { OtelExampleController } from './examples/otel-example.controller';
import { OtelLogInterceptor } from './interceptors/otel-log.interceptor';
import { OtelLogService } from './services/otel-log.service';

@Module({
  imports: [MikroOrmModule.forFeature([OtelLogEntity])],
  controllers: [OtelExampleController, OtelLogController],
  providers: [OtelLogService, OtelLogInterceptor],
  exports: [OtelLogService, OtelLogInterceptor],
})
export class OtelModule {}
