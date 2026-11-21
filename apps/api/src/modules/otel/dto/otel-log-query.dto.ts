import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginateQueryDto } from '@repo/nestjs-common';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';

export class OtelLogQueryDto extends PaginateQueryDto {
  @ApiPropertyOptional({
    description: '시작 시간 (ISO 8601)',
    example: '2025-01-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  startTime?: string;

  @ApiPropertyOptional({
    description: '종료 시간 (ISO 8601)',
    example: '2025-01-31T23:59:59.999Z',
  })
  @IsOptional()
  @IsDateString()
  endTime?: string;

  @ApiPropertyOptional({
    description: 'Trace ID로 필터링',
    example: '1234567890abcdef1234567890abcdef',
  })
  @IsOptional()
  @IsString()
  traceId?: string;

  @ApiPropertyOptional({
    description: '사용자 ID로 필터링',
    example: 'user123',
  })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({
    description: '상태로 필터링',
    enum: ['OK', 'ERROR'],
    example: 'OK',
  })
  @IsOptional()
  @IsEnum(['OK', 'ERROR'])
  status?: 'OK' | 'ERROR';

  @ApiPropertyOptional({
    description: 'HTTP 메서드로 필터링',
    example: 'GET',
  })
  @IsOptional()
  @IsString()
  method?: string;

  @ApiPropertyOptional({
    description: 'URL 경로로 검색 (LIKE)',
    example: '/api/users',
  })
  @IsOptional()
  @IsString()
  path?: string;
}
