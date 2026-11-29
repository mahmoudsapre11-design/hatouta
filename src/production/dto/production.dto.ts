import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class QueueQueryDto extends PaginationDto {
  @IsOptional() @IsIn(['script_review', 'recording', 'audio_review']) status?: string;
}

export class EditScriptDto {
  @ApiProperty({ example: 'كان يا ما كان، في مدينة دمشق، بنت اسمها ليلى تحب القمر وتحكي مع نجومه كل مساء.', description: 'At least 50 characters' }) @IsString() @MinLength(50) @MaxLength(20000) scriptText: string;
}

export class ReviewNoteDto {
  @ApiPropertyOptional({ example: 'Clear reading, approved' }) @IsOptional() @IsString() @MaxLength(500) note?: string;
}

// A rejection must explain what to fix
export class RejectDto {
  @ApiProperty({ example: 'Please re-record the second paragraph: background noise at 01:20', description: 'What the narrator must fix' }) @IsString() @MinLength(3) @MaxLength(500) note: string;
}

export class UploadAudioDto {
  // Length of the recording in seconds (the editor re-checks it by listening)
  @ApiProperty({ example: 420 }) @IsInt() @Min(10) @Max(3600) durationSeconds: number;
}

export class CoverDto {
  @ApiPropertyOptional({ example: 'watercolor' }) @IsOptional() @IsString() @MaxLength(40) coverStyle?: string; // watercolor, cartoon, ...
}
