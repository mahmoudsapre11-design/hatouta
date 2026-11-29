import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class CreateSchoolDto {
  @ApiProperty({ example: 'روضة النجوم' }) @IsString() @MinLength(2) @MaxLength(120) name: string;
  @ApiProperty({ example: 'nursery' }) @IsIn(['school', 'nursery']) type: 'school' | 'nursery';
  @ApiPropertyOptional({ example: 'Damascus' }) @IsOptional() @IsString() @MaxLength(60) city?: string;
  @ApiPropertyOptional({ example: 'Syria' }) @IsOptional() @IsString() @MaxLength(60) country?: string;
}

export class CreateClassroomDto {
  @ApiProperty({ example: 'Grade 3 - A' }) @IsString() @MinLength(1) @MaxLength(80) name: string; // "Grade 3 - A"
  @ApiPropertyOptional({ example: '3' }) @IsOptional() @IsString() @MaxLength(40) grade?: string;
}

export class AssignStoryDto {
  @ApiProperty({ example: 1 }) @IsInt() storyId: number;
}

export class SchoolsQueryDto extends PaginationDto {
  @IsOptional() @IsIn(['pending', 'active', 'suspended']) status?: string;
}
