import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class LibraryQueryDto extends PaginationDto {
  @IsOptional() @IsInt() childId?: number;
}

export class RateDto {
  @ApiProperty({ example: 5 }) @IsInt() @Min(1) @Max(5) rating: number;
  @ApiPropertyOptional({ example: 'My daughter asks for it every night' }) @IsOptional() @IsString() @MaxLength(500) comment?: string;
}

export class ShareDto {
  // link validity in days (default 30)
  @ApiPropertyOptional({ example: 30 }) @IsOptional() @IsInt() @Min(1) @Max(90) days?: number;
}

export class ListenDto {
  @ApiProperty({ example: 'app' }) @IsIn(['app', 'qr', 'share']) via: 'app' | 'qr' | 'share';
  @ApiPropertyOptional({ example: 1 }) @IsOptional() @IsInt() childId?: number;
  @ApiProperty({ example: 240 }) @IsInt() @Min(0) @Max(7200) seconds: number;
}
