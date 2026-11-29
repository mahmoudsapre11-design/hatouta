import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class RefreshDto {
  @ApiProperty({ example: '3f2b8c1e-0d4a-4b7e-9c11-5a6f2d8e7b10.9a8b7c6d5e4f', description: 'The refreshToken from login (or from the previous refresh)' })
  @IsString()
  @MaxLength(200)
  refreshToken: string;
}
