import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PASSWORD_MESSAGE, PASSWORD_RULE } from './register.dto';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'sara@example.com' })
  @IsEmail()
  email: string;
}

export class ResetPasswordDto {
  @ApiProperty({ example: 'token-from-the-e-mail-link', description: 'The `token` query parameter of the link in the e-mail' })
  @IsString()
  @MaxLength(300)
  token: string;

  @ApiProperty({ example: 'NewSecret123' })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  newPassword: string;
}

export class ChangePasswordDto {
  @ApiProperty({ example: 'Secret123' })
  @IsString()
  @MaxLength(72)
  currentPassword: string;

  @ApiProperty({ example: 'NewSecret123' })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  newPassword: string;
}
