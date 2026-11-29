import { BadRequestException, Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiBody, ApiConsumes } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { audioUpload, coverUpload, deleteUploaded, verifyUploads } from '../common/files/upload.util';
import { sendPrivateFile } from '../common/files/stream.util';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types';
import { CoverDto, EditScriptDto, QueueQueryDto, RejectDto, ReviewNoteDto, UploadAudioDto } from './dto/production.dto';
import { ProductionService } from './production.service';

@ApiTags('Production')
@ApiBearerAuth()
@Controller('production')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProductionController {
  constructor(private production: ProductionService) {}

  // Editors: scripts and audio waiting for review. Narrators: only their own recording jobs.
  @Roles(Role.EDITOR, Role.ADMIN, Role.NARRATOR)
  @ApiOperation({ summary: 'Work queue', description: 'Editors and admins see the requests waiting for script review / audio review; a narrator sees only the recording jobs assigned to them. Filter by `status`.' })
  @Get('queue')
  queue(@CurrentUser() user: AuthUser, @Query() q: QueueQueryDto) {
    return this.production.queue(user, q);
  }

  @Roles(Role.EDITOR, Role.ADMIN, Role.NARRATOR)
  @ApiOperation({ summary: 'Job details', description: 'Script, personalization fields and the review history.' })
  @Get('requests/:id')
  job(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.production.job(user, id);
  }

  // ---- script ----
  @Roles(Role.EDITOR, Role.ADMIN)
  @ApiOperation({ summary: 'Edit the generated script', description: 'Editors fix grammar and tone before approving.' })
  @Patch('requests/:id/script')
  editScript(@Param('id', ParseIntPipe) id: number, @Body() dto: EditScriptDto) {
    return this.production.editScript(id, dto.scriptText);
  }

  @Roles(Role.EDITOR, Role.ADMIN)
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve the script', description: '`script_review` → `recording`. The narrator is notified. Concurrent clicks cannot move the request twice.' })
  @Post('requests/:id/script/approve')
  approveScript(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ReviewNoteDto) {
    return this.production.approveScript(user, id, dto.note);
  }

  // ---- audio ----
  // multipart: file (mp3/m4a/wav) + durationSeconds
  @Roles(Role.NARRATOR)
  @ApiOperation({ summary: 'Upload the recording (narrator)', description: 'Multipart form: `file` (mp3 / m4a / wav) and `durationSeconds`. `recording` → `audio_review`; the editors are notified.' })
  @Post('requests/:id/audio')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file', 'durationSeconds'], properties: { file: { type: 'string', format: 'binary' }, durationSeconds: { type: 'integer', example: 420, minimum: 10, maximum: 3600 } } } })
  @UseInterceptors(FileInterceptor('file', audioUpload))
  async uploadAudio(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UploadAudioDto, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Audio file is required (field "file")');
    await verifyUploads([file]);
    try {
      return await this.production.uploadAudio(user, id, file, dto.durationSeconds);
    } catch (e) {
      await deleteUploaded([file]);
      throw e;
    }
  }

  // Review listening (editor / admin / the narrator who recorded it)
  @Roles(Role.EDITOR, Role.ADMIN, Role.NARRATOR)
  @ApiOperation({ summary: 'Listen to the uploaded recording', description: 'For the editor review. Supports `Range` requests.' })
  @Get('requests/:id/audio')
  async listen(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    return sendPrivateFile(res, await this.production.audioPathForStaff(user, id));
  }

  @Roles(Role.EDITOR, Role.ADMIN)
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve the audio', description: '`audio_review` → `ready`: the story is published, the parent gets a notification and an e-mail.' })
  @Post('requests/:id/audio/approve')
  approveAudio(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ReviewNoteDto) {
    return this.production.approveAudio(user, id, dto.note);
  }

  @Roles(Role.EDITOR, Role.ADMIN)
  @HttpCode(200)
  @ApiOperation({ summary: 'Reject the audio', description: 'A `note` explaining what to fix is required. The request goes back to `recording` and the narrator is notified.' })
  @Post('requests/:id/audio/reject')
  rejectAudio(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: RejectDto) {
    return this.production.rejectAudio(user, id, dto.note);
  }

  // ---- cover (service 100): multipart file + coverStyle ----
  @Roles(Role.EDITOR, Role.ADMIN)
  @ApiOperation({ summary: 'Upload the story cover', description: 'Multipart form: `file` (image) and an optional `coverStyle`.' })
  @Post('stories/:id/cover')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' }, coverStyle: { type: 'string', example: 'watercolor' } } } })
  @UseInterceptors(FileInterceptor('file', coverUpload))
  async cover(@Param('id', ParseIntPipe) id: number, @Body() dto: CoverDto, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Image file is required (field "file")');
    await verifyUploads([file]);
    try {
      return await this.production.setCover(id, file, dto.coverStyle);
    } catch (e) {
      await deleteUploaded([file]);
      throw e;
    }
  }
}
