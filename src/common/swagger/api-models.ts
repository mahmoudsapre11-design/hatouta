import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Every error leaves the API in this shape (see AllExceptionsFilter). Used by Swagger for the 4xx / 5xx responses. */
export class ErrorResponseDto {
  @ApiProperty({ type: Boolean, example: false })
  success: false;

  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'Bad Request' })
  error: string;

  @ApiProperty({ example: 'Validation failed', description: 'Always a human-readable string' })
  message: string;

  @ApiPropertyOptional({ type: [String], example: ['email must be an email'], description: 'Validation problems, one entry per field' })
  details?: string[];

  @ApiProperty({ example: '/auth/login' })
  path: string;

  @ApiProperty({ example: '2026-11-27T10:15:30.000Z' })
  timestamp: string;
}

/** `meta` block of every paginated list (see buildMeta in common/types.ts). */
export class PaginationMetaDto {
  @ApiProperty({ example: 42, description: 'Total rows matching the filter' })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 5 })
  totalPages: number;
}
