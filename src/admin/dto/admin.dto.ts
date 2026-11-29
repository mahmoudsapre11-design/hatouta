import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsEnum, IsIn, IsOptional, IsString, MaxLength, MinLength, Matches } from 'class-validator';
import { Role } from '../../common/enums';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { ToBoolean } from '../../common/utils/query.util';
import { PASSWORD_MESSAGE, PASSWORD_RULE } from '../../auth/dto/register.dto';

export class AdminUsersQueryDto extends PaginationDto {
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @ToBoolean() @IsBoolean() banned?: boolean;
}

// Staff accounts (narrators and editors) are created by an admin, never through public sign-up
export class CreateStaffDto {
  @ApiProperty({ example: 'narrator2@hekaya.local' }) @IsEmail() @MaxLength(255) email: string;
  @ApiProperty({ example: 'Omar Khaled' }) @IsString() @MinLength(2) @MaxLength(100) name: string;
  @ApiProperty({ example: 'Narrator@12345' }) @IsString() @MinLength(8) @MaxLength(72) @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE }) password: string;
  @ApiProperty({ example: 'narrator' }) @IsIn([Role.NARRATOR, Role.EDITOR]) role: 'narrator' | 'editor';
  // narrators only
  @ApiPropertyOptional({ example: 'عمو عمر' }) @IsOptional() @IsString() @MaxLength(80) displayName?: string;
  @ApiPropertyOptional({ example: 'Voice actor for children stories' }) @IsOptional() @IsString() @MaxLength(300) bio?: string;
  @ApiPropertyOptional({ example: 'Shami' }) @IsOptional() @IsString() @MaxLength(40) dialect?: string;
}
