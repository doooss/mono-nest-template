import type { Opt } from '@mikro-orm/core';
import {
  Entity,
  Index,
  PrimaryKey,
  Property,
} from '@mikro-orm/decorators/legacy';

@Entity({ tableName: 'otel_logs' })
@Index({ properties: ['traceId'] })
@Index({ properties: ['requestTime'] })
@Index({ properties: ['userId', 'requestTime'] })
@Index({ properties: ['status'] })
@Index({ properties: ['enabled'] })
export class OtelLogEntity {
  @PrimaryKey({ type: 'integer' })
  id!: number;

  @Property({ type: 'string', length: 64 })
  traceId!: string;

  @Property({ type: 'string', length: 64 })
  spanId!: string;

  @Property({ type: 'string', length: 64, nullable: true })
  parentSpanId?: string;

  @Property({ type: 'string', length: 255 })
  name!: string;

  // 'SERVER', 'CLIENT', 'INTERNAL', 'PRODUCER', 'CONSUMER'
  @Property({ type: 'string', length: 20 })
  spanKind: string & Opt = 'SERVER';

  @Property({ type: 'json' })
  attributes!: Record<string, unknown>;

  // 'OK', 'ERROR', 'UNSET'
  @Property({ type: 'string', length: 32 })
  status!: string;

  @Property({ type: 'integer', nullable: true })
  statusCode?: number;

  @Property({ type: 'text', nullable: true })
  errorMessage?: string;

  @Property({ type: 'datetime' })
  requestTime!: Date;

  @Property({ type: 'datetime' })
  responseTime!: Date;

  @Property({ type: 'integer', comment: 'Duration in milliseconds' })
  durationMs!: number;

  @Property({ type: 'string', length: 255, nullable: true })
  userId?: string;

  @Property({ type: 'string', length: 100, nullable: true })
  serviceName?: string;

  @Property({ type: 'string', length: 50, nullable: true })
  environment?: string;

  @Property({ type: 'boolean', comment: 'Log enabled flag' })
  enabled: boolean & Opt = false;
}
