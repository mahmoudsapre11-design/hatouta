import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseIntPipe, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { sendPrivateFile } from '../common/files/stream.util';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types';
import { LibraryQueryDto, ListenDto, RateDto, ShareDto } from './dto/story.dto';
import { StoriesService } from './stories.service';

@ApiTags('Stories (library)')
@ApiBearerAuth()
@Controller('stories')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.PARENT, Role.SCHOOL_ADMIN, Role.ADMIN)
export class StoriesController {
  constructor(private stories: StoriesService) {}

  // ?childId=&search=&page=&limit=
  @ApiOperation({ summary: 'My story library', description: 'Published stories, newest first. Filter by `childId`. Each story has `coverUrl`, `audioUrl` and `myRating`.' })
  @Get()
  library(@CurrentUser() user: AuthUser, @Query() q: LibraryQueryDto) {
    return this.stories.library(user, q);
  }

  // Declared before ':id' so "shares" is never parsed as an id
  @ApiOperation({ summary: 'Revoke a share link', description: 'The link stops working immediately.' })
  @Delete('shares/:shareId')
  revokeShare(@CurrentUser() user: AuthUser, @Param('shareId', ParseIntPipe) shareId: number) {
    return this.stories.revokeShare(user, shareId);
  }

  @ApiOperation({ summary: 'Story details', description: 'Includes the script, dedication, narrator and music.' })
  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.stories.get(user, id);
  }

  // Private audio, supports Range requests (seeking). The player must send the Authorization header
  // (native players can; for a plain <audio> tag use a share link or the QR link instead).
  @ApiOperation({ summary: 'Stream the story audio', description: 'Private file: call it with the Authorization header. Supports `Range` requests so players can seek.' })
  @Get(':id/audio')
  async audio(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const s = await this.stories.requireReadable(user, id);
    return sendPrivateFile(res, s.audioPath);
  }

  @ApiOperation({ summary: 'Story cover image' })
  @Get(':id/cover')
  async cover(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const s = await this.stories.requireReadable(user, id);
    if (!s.coverPath) throw new NotFoundException('This story has no cover yet');
    return sendPrivateFile(res, s.coverPath);
  }

  @ApiOperation({ summary: 'Rate the story and its narrator', description: '1 to 5 stars with an optional comment. Rating again replaces the previous one. The narrator is notified.' })
  @Post(':id/rate')
  rate(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: RateDto) {
    return this.stories.rate(user, id, dto);
  }

  @HttpCode(200)
  @ApiOperation({ summary: 'Record a listening event', description: 'Analytics: where it was played (`app`, `qr`, `share`) and for how many seconds.' })
  @Post(':id/listen')
  listen(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ListenDto) {
    return this.stories.listen(user, id, dto);
  }

  // Family sharing link (e.g. grandparents abroad)
  @ApiOperation({ summary: 'Create a share link', description: 'Returns `/shared/{token}`, valid for `days` (1–90, default 30). Anyone with the link can listen, without an account.' })
  @Post(':id/share')
  share(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ShareDto) {
    return this.stories.createShare(user, id, dto.days);
  }

  @ApiOperation({ summary: 'List the share links of a story' })
  @Get(':id/shares')
  shares(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.stories.listShares(user, id);
  }
}

// ------------------------------------------------------------------ public share links (no login)
@ApiTags('Public links')
@Controller('shared')
export class SharedController {
  constructor(private stories: StoriesService) {}

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Open a story from a share link', description: 'No login. Returns the title, duration and the audio/cover URLs.' })
  @Get(':token')
  open(@Param('token') token: string) {
    return this.stories.openShare(token);
  }

  @Public()
  @Throttle({ default: { limit: 120, ttl: 60_000 } }) // audio players send several Range requests
  @ApiOperation({ summary: 'Stream audio of a shared story' })
  @Get(':token/audio')
  async audio(@Param('token') token: string, @Res() res: Response) {
    return sendPrivateFile(res, await this.stories.shareAudioPath(token));
  }

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Cover of a shared story' })
  @Get(':token/cover')
  async cover(@Param('token') token: string, @Res() res: Response) {
    const share = await this.stories.resolveShare(token);
    if (!share.story.coverPath) throw new NotFoundException('No cover');
    return sendPrivateFile(res, share.story.coverPath);
  }
}
