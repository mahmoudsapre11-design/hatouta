import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types';
import { AdminService } from './admin.service';
import { AdminUsersQueryDto, CreateStaffDto } from './dto/admin.dto';
import { StatsService } from './stats.service';

@ApiTags('Admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(
    private admin: AdminService,
    private stats: StatsService,
  ) {}

  // The dashboard page (cached for 5 minutes)
  @ApiOperation({ summary: 'Dashboard numbers', description: 'Users by role, requests by status, revenue, monthly revenue (6 months), active subscriptions, average turnaround, print queue, top narrators and templates. Cached for 5 minutes.' })
  @Get('stats') dashboard() { return this.stats.dashboard(); }

  // ?role=&banned=&search=&page=&limit=
  @ApiOperation({ summary: 'List users', description: 'Filter by `role` and `banned`; `search` matches name / e-mail.' })
  @Get('users') users(@Query() q: AdminUsersQueryDto) { return this.admin.listUsers(q); }

  // Narrator / editor accounts
  @ApiOperation({ summary: 'Create a narrator or editor account', description: 'Staff accounts are never created through public sign-up. A narrator also gets a public profile (display name, bio, dialect).' })
  @Post('staff') createStaff(@Body() dto: CreateStaffDto) { return this.admin.createStaff(dto); }

  @HttpCode(200) @ApiOperation({ summary: 'Ban a user', description: 'All their sessions end at once; a banned account gets 403 even with a still-valid token.' }) @Post('users/:id/ban') ban(@Param('id', ParseIntPipe) id: number, @CurrentUser() admin: AuthUser) { return this.admin.ban(id, admin); }
  @HttpCode(200) @ApiOperation({ summary: 'Lift a ban' }) @Post('users/:id/unban') unban(@Param('id', ParseIntPipe) id: number) { return this.admin.unban(id); }

  // Runs the nightly job now (subscriptions, gift expiry, purge of deleted children ...). 202: done in the background.
  @HttpCode(202) @ApiOperation({ summary: 'Run the nightly jobs now', description: 'Monthly stories for subscribers, ended subscriptions and expired gift cards (normally every day at 00:10). Answers 202; the work runs in the background queue.' }) @Post('maintenance/nightly') nightly() { return this.admin.runNightlyNow(); }
}
