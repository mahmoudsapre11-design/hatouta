import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types';
import { UpdateSubscriptionDto } from './dto/subscription.dto';
import { SubscriptionsService } from './subscriptions.service';

// A subscription is BOUGHT through POST /orders (plan kind = subscription); here it is managed.
@ApiTags('Subscriptions')
@ApiBearerAuth()
@Controller('subscriptions')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.PARENT)
export class SubscriptionsController {
  constructor(private subs: SubscriptionsService) {}

  @ApiOperation({ summary: 'My subscriptions', description: 'With the last 6 monthly deliveries of each.' })
  @Get() list(@CurrentUser() user: AuthUser) { return this.subs.list(user.id); }
  @ApiOperation({ summary: 'Subscription details' })
  @Get(':id') get(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.subs.get(user.id, id); }
  @ApiOperation({ summary: 'Choose narrator, theme and music', description: 'The monthly story is made with these preferences.' })
  @Patch(':id') update(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSubscriptionDto) { return this.subs.update(user.id, id, dto); }
  @HttpCode(200) @ApiOperation({ summary: 'Pause a subscription' }) @Post(':id/pause') pause(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.subs.pause(user.id, id); }
  @HttpCode(200) @ApiOperation({ summary: 'Resume a subscription' }) @Post(':id/resume') resume(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.subs.resume(user.id, id); }
  @HttpCode(200) @ApiOperation({ summary: 'Cancel a subscription' }) @Post(':id/cancel') cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.subs.cancel(user.id, id); }
}
