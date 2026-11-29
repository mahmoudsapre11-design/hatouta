import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'parent@hekaya.local', description: 'Demo account (after npm run db:seed)' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Parent@12345' })
  @IsString()
  @MaxLength(72)
  password: string;

  @ApiPropertyOptional({ example: 'Sara\'s iPhone', description: 'Label shown in the device list' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  deviceName?: string;
}
