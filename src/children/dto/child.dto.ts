import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ToBoolean } from '../../common/utils/query.util';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export const CONSENT_VERSION = '2026-11';

export class CreateChildDto {
  @ApiProperty({ example: 'Layla' })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name: string;

  // Birth YEAR only (not a full date): enough to pick age-appropriate stories, less sensitive data
  @ApiProperty({ example: 2020, description: 'Birth YEAR only' })
  @IsInt()
  @Min(new Date().getUTCFullYear() - 14)
  @Max(new Date().getUTCFullYear())
  birthYear: number;

  @ApiPropertyOptional({ example: 'girl', description: 'Used for Arabic masculine/feminine grammar in the story' })
  @IsOptional()
  @IsIn(['boy', 'girl'])
  gender?: 'boy' | 'girl';

  @ApiPropertyOptional({ example: 'Damascus' }) @IsOptional() @IsString() @MaxLength(60) city?: string;
  @ApiPropertyOptional({ example: 'Yara' }) @IsOptional() @IsString() @MaxLength(40) bestFriendName?: string;
  @ApiPropertyOptional({ example: 'Momo' }) @IsOptional() @IsString() @MaxLength(40) petName?: string;
  @ApiPropertyOptional({ example: 'cat' }) @IsOptional() @IsString() @MaxLength(30) petType?: string;

  @ApiPropertyOptional({ example: [1,2], description: 'Ids from GET /interests (max 8)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsInt({ each: true })
  interestIds?: number[];

  // The parent must explicitly confirm consent: no consent => no child profile
  @ApiProperty({ example: true, description: 'Must be true: no consent, no child profile' })
  @IsBoolean()
  parentalConsent: boolean;
}

export class UpdateChildDto {
  @ApiPropertyOptional({ example: 'Layla' }) @IsOptional() @IsString() @MinLength(1) @MaxLength(40) name?: string;
  @IsOptional() @IsIn(['boy', 'girl']) gender?: 'boy' | 'girl';
  @ApiPropertyOptional({ example: 'Aleppo' }) @IsOptional() @IsString() @MaxLength(60) city?: string;
  @ApiPropertyOptional({ example: 'Yara' }) @IsOptional() @IsString() @MaxLength(40) bestFriendName?: string;
  @ApiPropertyOptional({ example: 'Momo' }) @IsOptional() @IsString() @MaxLength(30) petName?: string;
  @ApiPropertyOptional({ example: 'cat' }) @IsOptional() @IsString() @MaxLength(30) petType?: string;
  @ApiPropertyOptional({ example: [1,3] }) @IsOptional() @IsArray() @ArrayMaxSize(8) @IsInt({ each: true }) interestIds?: number[];
}

export class DeleteChildQueryDto {
  // true => when the profile is purged (30 days later) the child's stories and audio are erased as well
  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  eraseContent?: boolean;
}
