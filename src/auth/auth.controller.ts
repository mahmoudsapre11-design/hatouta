import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiBody } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Client, ClientMeta } from '../common/decorators/client-meta.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthUser } from '../common/types';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto, ForgotPasswordDto, ResetPasswordDto } from './dto/password.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { PasswordService } from './password.service';
import { SessionsService } from './sessions.service';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    private sessions: SessionsService,
    private passwords: PasswordService,
  ) {}

  // At most 3 new accounts per hour from the same IP (fake-account farms)
  @Throttle({ default: { limit: 3, ttl: 3_600_000 } })
  @Public()
  @ApiOperation({ summary: 'Create an account', description: 'Public sign-up creates a `parent` or a `school_admin`. Narrators, editors and admins are created by an admin (`POST /admin/staff`). Returns the user plus an access/refresh token pair. Limited to 3 accounts per hour per IP.' })
  @ApiBody({
    type: RegisterDto,
    examples: {
      parent: { summary: 'Parent', value: { email: 'sara@example.com', password: 'Secret123', name: 'Sara Ahmad', role: 'parent', locale: 'ar' } },
      school: { summary: 'School / nursery account', value: { email: 'director@example.com', password: 'Secret123', name: 'Nour Hassan', role: 'school_admin', locale: 'ar' } },
    },
  })
  @Post('register')
  register(@Body() dto: RegisterDto, @Client() meta: ClientMeta) {
    return this.auth.register(dto, meta);
  }

  // 5 attempts per minute per IP
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Public()
  @ApiOperation({ summary: 'Log in', description: 'Returns the user, a short-lived **access token** (15 min) and a rotating **refresh token**. Limited to 5 attempts per minute per IP. In this page the token is attached automatically after a successful login.' })
  @Post('login')
  login(@Body() dto: LoginDto, @Client() meta: ClientMeta) {
    return this.auth.login(dto, meta);
  }

  // Exchange the refresh token for a new access + refresh pair. The old refresh token dies.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Public()
  @ApiOperation({ summary: 'Renew the tokens', description: 'Exchanges the refresh token for a NEW access + refresh pair; the old refresh token stops working (rotation).' })
  @Post('refresh')
  refresh(@Body() dto: RefreshDto, @Client() meta: ClientMeta) {
    return this.auth.refresh(dto.refreshToken, meta);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: 'Log out this device', description: 'Ends the current session: its tokens stop working immediately.' })
  @Post('logout')
  logout(@CurrentUser() user: AuthUser) {
    return this.auth.logout(user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: 'Log out from all devices', description: 'Ends every session of the user.' })
  @Post('logout-all')
  logoutAll(@CurrentUser() user: AuthUser) {
    return this.auth.logoutAll(user);
  }

  // ----- device list -----

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List my devices', description: 'One entry per logged-in device (name, IP, created, expires).' })
  @Get('sessions')
  listSessions(@CurrentUser() user: AuthUser) {
    return this.sessions.list(user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Log out one device', description: 'Revokes a single session from the device list.' })
  @Delete('sessions/:id')
  revokeSession(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.sessions.revokeOne(user.id, id);
  }

  // ----- passwords -----

  // Always answers 200 with the same message (never reveals whether the email exists)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(200)
  @Public()
  @ApiOperation({ summary: 'Request a password-reset e-mail', description: 'Always answers 200 with the same message, so it never reveals whether the e-mail exists. The e-mail link points to `FRONTEND_URL/reset-password?token=…`. Limited to 3 per minute.' })
  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.passwords.forgot(dto.email);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Public()
  @ApiOperation({ summary: 'Set a new password with the e-mailed token', description: 'The token is single-use and expires after `RESET_TOKEN_TTL_MINUTES`. All sessions of the user are ended.' })
  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.passwords.reset(dto.token, dto.newPassword);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @ApiOperation({ summary: 'Change my password', description: 'Needs the current password. Every OTHER device is logged out; the one you are using stays signed in. Limited to 5 per minute.' })
  @Post('change-password')
  changePassword(@Body() dto: ChangePasswordDto, @CurrentUser() user: AuthUser) {
    return this.passwords.change(user, dto.currentPassword, dto.newPassword);
  }
}
