import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class PrintQueryDto extends PaginationDto {
  @IsOptional() @IsIn(['awaiting_payment', 'queued', 'printed', 'shipped', 'delivered', 'cancelled']) status?: string;
}

export class UpdatePrintDto {
  @ApiProperty({ example: 'shipped' }) @IsIn(['queued', 'printed', 'shipped', 'delivered', 'cancelled']) status: string;
  @ApiPropertyOptional({ example: 'TRK-123456' }) @IsOptional() @IsString() @MaxLength(60) trackingNo?: string;
}
