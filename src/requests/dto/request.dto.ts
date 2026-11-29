import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { ToBoolean } from '../../common/utils/query.util';

// "Make my story" form (service 97-99): who, which story, which narrator / music / length
export class CreateRequestDto {
  // exactly one of these two (a child for parents, a classroom for schools)
  @ApiPropertyOptional({ example: 1, description: 'Parents: the child the story is for (send this OR classroomId)' }) @IsOptional() @IsInt() childId?: number;
  @ApiPropertyOptional({ example: 1, description: 'Schools: the classroom the story is for (send this OR childId)' }) @IsOptional() @IsInt() classroomId?: number;

  @ApiProperty({ example: 1, description: 'From GET /templates' }) @IsInt() templateId: number;
  @ApiProperty({ example: 1, description: 'From GET /narrators' }) @IsInt() narratorId: number;
  @ApiPropertyOptional({ example: 1, description: 'From GET /music (optional)' }) @IsOptional() @IsInt() musicId?: number;
  @ApiPropertyOptional({ example: 8 }) @IsOptional() @IsInt() @Min(1) @Max(30) durationMinutes?: number;

  // Optional personalization; when omitted the values saved on the child profile are used
  @ApiPropertyOptional({ example: 'Yara' }) @IsOptional() @IsString() @MaxLength(40) friendName?: string;
  @ApiPropertyOptional({ example: 'Momo' }) @IsOptional() @IsString() @MaxLength(40) petName?: string;
  @ApiPropertyOptional({ example: 'cat' }) @IsOptional() @IsString() @MaxLength(30) petType?: string;
  @ApiPropertyOptional({ example: 'Damascus' }) @IsOptional() @IsString() @MaxLength(60) city?: string;
  @ApiPropertyOptional({ example: 'space' }) @IsOptional() @IsString() @MaxLength(40) interest?: string;
  @ApiPropertyOptional({ example: 'To Layla, with love from Grandma' }) @IsOptional() @IsString() @MaxLength(300) dedication?: string; // "To Layla, with love from Grandma"

  // true (default) = spend a credit and send it to production now; false = save as a draft
  @ApiPropertyOptional({ example: true, description: 'true (default): spend a credit and send to production now; false: save a draft' }) @IsOptional() @ToBoolean() @IsBoolean() submit?: boolean;
}

export class RequestsQueryDto extends PaginationDto {
  @IsOptional() @IsIn(['draft', 'script_review', 'recording', 'audio_review', 'ready', 'cancelled']) status?: string;
  @IsOptional() @IsInt() childId?: number;
}
