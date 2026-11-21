import type { Opt } from '@mikro-orm/core';
import { PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

/**
 * 공통 컬럼. soft delete = `deletedAt` (조회 조건은 BaseService 가 붙인다).
 * reflect-metadata 메타데이터 공급자 → 타입을 데코레이터에 명시한다.
 */
export abstract class BaseEntity {
  @PrimaryKey({ type: 'integer' })
  id!: number;

  @Property({ type: 'datetime' })
  createdAt: Date & Opt = new Date();

  @Property({ type: 'datetime', onUpdate: () => new Date() })
  updatedAt: Date & Opt = new Date();

  @Property({ type: 'datetime', nullable: true })
  deletedAt?: Date;
}
