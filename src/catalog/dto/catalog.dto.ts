import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsPositive, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { ToBoolean } from '../../common/utils/query.util';

export class CreateCategoryDto {
  @ApiProperty({ example: 'مغامرات' }) @IsString() @MinLength(2) @MaxLength(60) name: string;
  @ApiPropertyOptional({ example: 'Adventure' }) @IsOptional() @IsString() @MaxLength(60) nameEn?: string;
  @ApiPropertyOptional({ example: 'theme' }) @IsOptional() @IsIn(['theme', 'value']) kind?: 'theme' | 'value';
}
export class UpdateCategoryDto {
  @ApiPropertyOptional({ example: 'مغامرات' }) @IsOptional() @IsString() @MinLength(2) @MaxLength(60) name?: string;
  @ApiPropertyOptional({ example: 'Adventure' }) @IsOptional() @IsString() @MaxLength(60) nameEn?: string;
}

export class CreateInterestDto {
  @ApiProperty({ example: 'الفضاء' }) @IsString() @MinLength(2) @MaxLength(40) name: string;
  @ApiPropertyOptional({ example: 'Space' }) @IsOptional() @IsString() @MaxLength(40) nameEn?: string;
}

export class TemplatesQueryDto extends PaginationDto {
  @IsOptional() @IsInt() categoryId?: number;
  // the child's age: returns templates whose age range contains it
  @IsOptional() @IsInt() @Min(0) @Max(14) age?: number;
  @IsOptional() @IsIn(['ar', 'en']) locale?: 'ar' | 'en';
}

export class CreateTemplateDto {
  @ApiProperty({ example: 1 }) @IsInt() categoryId: number;
  @ApiProperty({ example: 'رحلة إلى القمر' }) @IsString() @MinLength(3) @MaxLength(120) title: string;
  @ApiProperty({ example: 'بطل صغير يسافر إلى القمر مع صديقه ويتعلم الشجاعة' }) @IsString() @MinLength(3) @MaxLength(300) summary: string;
  // The script with {{placeholders}} (see common/utils/template.util.ts)
  @ApiProperty({ example: 'كان يا ما كان، {{child_name}} {{g:بطل|بطلة}} يحب {{interest}} ويعيش في {{city}}. ومعه صديقه {{friend_name}} وحيوانه {{pet_name}}.', description: 'Script with {{placeholders}}' }) @IsString() @MinLength(50) @MaxLength(20000) body: string;
  @ApiPropertyOptional({ example: 'ar' }) @IsOptional() @IsIn(['ar', 'en']) locale?: 'ar' | 'en';
  @ApiPropertyOptional({ example: 3 }) @IsOptional() @IsInt() @Min(0) @Max(14) ageMin?: number;
  @ApiPropertyOptional({ example: 8 }) @IsOptional() @IsInt() @Min(0) @Max(14) ageMax?: number;
  @ApiPropertyOptional({ example: 8 }) @IsOptional() @IsInt() @Min(1) @Max(30) durationMin?: number;
  @ApiPropertyOptional({ example: false }) @IsOptional() @ToBoolean() @IsBoolean() isPublished?: boolean;
}
export class UpdateTemplateDto {
  @IsOptional() @IsInt() categoryId?: number;
  @ApiPropertyOptional({ example: 'رحلة إلى القمر' }) @IsOptional() @IsString() @MinLength(3) @MaxLength(120) title?: string;
  @IsOptional() @IsString() @MinLength(3) @MaxLength(300) summary?: string;
  @IsOptional() @IsString() @MinLength(50) @MaxLength(20000) body?: string;
  @IsOptional() @IsInt() @Min(0) @Max(14) ageMin?: number;
  @IsOptional() @IsInt() @Min(0) @Max(14) ageMax?: number;
  @IsOptional() @IsInt() @Min(1) @Max(30) durationMin?: number;
  @ApiPropertyOptional({ example: true }) @IsOptional() @IsBoolean() isPublished?: boolean;
}

export class CreatePlanDto {
  @ApiProperty({ example: 'single_story_special' }) @IsString() @MinLength(2) @MaxLength(40) code: string;
  @ApiProperty({ example: 'single_story' }) @IsIn(['single_story', 'subscription', 'school_package', 'print_card']) kind: string;
  @ApiProperty({ example: 'قصة واحدة' }) @IsString() @MinLength(2) @MaxLength(80) name: string;
  @ApiPropertyOptional({ example: 'قصة صوتية واحدة باسم طفلك' }) @IsOptional() @IsString() @MaxLength(300) description?: string;
  @ApiProperty({ example: 9.9 }) @IsNumber({ maxDecimalPlaces: 2 }) @IsPositive() @Max(100000) price: number;
  @ApiPropertyOptional({ example: 1 }) @IsOptional() @IsInt() @Min(0) @Max(1000) storiesIncluded?: number;
  @ApiPropertyOptional({ example: 30, description: 'Subscriptions only' }) @IsOptional() @IsInt() @Min(1) @Max(366) periodDays?: number;
}
export class UpdatePlanDto {
  @ApiPropertyOptional({ example: 'قصة واحدة' }) @IsOptional() @IsString() @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(300) description?: string;
  @ApiPropertyOptional({ example: 11.5 }) @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @IsPositive() @Max(100000) price?: number;
  @ApiPropertyOptional({ example: true }) @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateMusicDto {
  @ApiProperty({ example: 'Soft piano' }) @IsString() @MinLength(2) @MaxLength(60) name: string;
  @ApiProperty({ example: 'calm' }) @IsString() @MinLength(2) @MaxLength(30) mood: string;
}
