import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class PaginateQueryDto {
  @ApiProperty({
    required: false,
    default: 1,
    example: 1,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({
    required: false,
    default: 10,
    maximum: 100,
    example: 10,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;
}

export type Paginate<T> = {
  items: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    isLast: boolean;
  };
};

export class PaginationBuilder {
  static build<T>(
    items: T[],
    total: number,
    page: number,
    limit: number,
  ): Paginate<T> {
    const totalPages = Math.ceil(total / limit);
    return {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        isLast: page >= totalPages,
      },
    };
  }
}
