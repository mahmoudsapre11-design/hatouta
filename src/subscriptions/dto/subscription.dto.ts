import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional } from 'class-validator';

export class UpdateSubscriptionDto {
  @ApiPropertyOptional({ example: 1 }) @IsOptional() @IsInt() narratorId?: number;
  @ApiPropertyOptional({ example: 1 }) @IsOptional() @IsInt() categoryId?: number; // favourite theme for the monthly story
  @ApiPropertyOptional({ example: 1 }) @IsOptional() @IsInt() musicId?: number;
}
