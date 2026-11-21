import type {
  EntityRepository,
  FilterQuery,
  RequiredEntityData,
} from '@mikro-orm/core';

import { PaginateQueryDto, PaginationBuilder } from '../paginate';
import { BaseEntity } from './base.entity';

/** soft delete 를 반영한 기본 CRUD. 조회는 `deletedAt` 이 없는 행만. */
export abstract class BaseService<T extends BaseEntity> {
  constructor(protected readonly repository: EntityRepository<T>) {}

  protected get em() {
    return this.repository.getEntityManager();
  }

  protected alive(where: Record<string, unknown> = {}): FilterQuery<T> {
    return { ...where, deletedAt: null } as FilterQuery<T>;
  }

  async paginate(query: PaginateQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const [items, total] = await this.repository.findAndCount(this.alive(), {
      limit,
      offset: (page - 1) * limit,
      orderBy: { id: 'desc' } as never,
    });
    return PaginationBuilder.build(items, total, page, limit);
  }

  async findAll(): Promise<T[]> {
    return this.repository.find(this.alive());
  }

  async findOne(id: number | null | undefined): Promise<T | null> {
    // undefined 조건으로 첫 행이 나오는 것을 막는다
    if (id === undefined || id === null) return null;
    return this.repository.findOne(this.alive({ id }));
  }

  async create(data: RequiredEntityData<T>): Promise<T> {
    const entity = this.repository.create(data);
    await this.em.persist(entity).flush();
    return entity;
  }

  async update(id: number, data: Partial<T>): Promise<T | null> {
    const entity = await this.findOne(id);
    if (!entity) return null;
    Object.assign(entity, data);
    await this.em.persist(entity).flush();
    return entity;
  }

  async remove(id: number): Promise<void> {
    const entity = await this.findOne(id);
    if (entity) await this.em.remove(entity).flush();
  }

  async softRemove(id: number): Promise<void> {
    const entity = await this.findOne(id);
    if (!entity) return;
    entity.deletedAt = new Date();
    await this.em.persist(entity).flush();
  }
}
