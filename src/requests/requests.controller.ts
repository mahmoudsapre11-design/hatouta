import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiBody } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types';
import { CreateRequestDto, RequestsQueryDto } from './dto/request.dto';
import { RequestsService } from './requests.service';

@ApiTags('Story requests')
@ApiBearerAuth()
@Controller('requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.PARENT, Role.SCHOOL_ADMIN)
export class RequestsController {
  constructor(private requests: RequestsService) {}

  // "Make my story": spends one credit and sends the story to production (submit:false = save as draft)
  @ApiOperation({ summary: 'Make my story', description: 'The "make my story" form: who the story is for (`childId` for parents, `classroomId` for schools — exactly one), the template, narrator, music and length. With `submit: true` (default) one story credit is spent and the request goes to production; with `false` it is saved as a `draft`. The script is generated from the template.' })
  @ApiBody({
    type: CreateRequestDto,
    examples: {
      parent: { summary: 'Parent: spend a credit now', value: { childId: 1, templateId: 1, narratorId: 1, musicId: 1, durationMinutes: 8, dedication: 'To Layla, with love from Grandma', submit: true } },
      draft: { summary: 'Save as a draft (no credit spent)', value: { childId: 1, templateId: 1, narratorId: 1, submit: false } },
      school: { summary: 'School: story for a classroom', value: { classroomId: 1, templateId: 1, narratorId: 1, durationMinutes: 6 } },
    },
  })
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateRequestDto) {
    return this.requests.create(user, dto);
  }

  @ApiOperation({ summary: 'List my story requests', description: 'Filter by `status` or `childId`.' })
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: RequestsQueryDto) {
    return this.requests.list(user, q);
  }

  @ApiOperation({ summary: 'Story request details', description: '`scriptText` is returned only once the story is `ready`.' })
  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.requests.get(user, id);
  }

  @HttpCode(200)
  @ApiOperation({ summary: 'Submit a draft', description: 'Spends one credit and moves `draft` → `script_review`. Answers 402 when there are no credits left.' })
  @Post(':id/submit')
  submit(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.requests.submit(user, id);
  }

  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel a request', description: 'Gives the credit back. Not possible once the audio is in review or the story is ready (409).' })
  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.requests.cancel(user, id);
  }
}
