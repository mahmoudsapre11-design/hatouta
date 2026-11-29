import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { OrgStatus, Role } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types';
import { AssignStoryDto, CreateClassroomDto, CreateSchoolDto, SchoolsQueryDto } from './dto/school.dto';
import { SchoolsService } from './schools.service';

@ApiTags('Schools & nurseries')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class SchoolsController {
  constructor(private schools: SchoolsService) {}

  @Roles(Role.SCHOOL_ADMIN) @ApiOperation({ summary: 'Register a school or nursery', description: 'Created as `pending`; an admin must approve it before classrooms can be used.' }) @Post('schools') create(@CurrentUser() u: AuthUser, @Body() dto: CreateSchoolDto) { return this.schools.create(u.id, dto); }
  @Roles(Role.SCHOOL_ADMIN) @ApiOperation({ summary: 'My schools', description: 'With their classrooms.' }) @Get('schools/mine') mine(@CurrentUser() u: AuthUser) { return this.schools.mine(u.id); }
  @Roles(Role.SCHOOL_ADMIN) @ApiOperation({ summary: 'Add a classroom' }) @Post('schools/:id/classrooms') addClass(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CreateClassroomDto) { return this.schools.createClassroom(u.id, id, dto); }
  @Roles(Role.SCHOOL_ADMIN) @ApiOperation({ summary: 'List the classrooms of a school' }) @Get('schools/:id/classrooms') classes(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.schools.listClassrooms(u.id, id); }
  @Roles(Role.SCHOOL_ADMIN) @ApiOperation({ summary: 'Delete a classroom' }) @Delete('classrooms/:id') removeClass(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.schools.removeClassroom(u.id, id); }

  @Roles(Role.SCHOOL_ADMIN) @ApiOperation({ summary: 'Assign a story to a classroom', description: 'Only your own published stories.' }) @Post('classrooms/:id/stories') assign(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: AssignStoryDto) { return this.schools.assign(u.id, id, dto); }
  @Roles(Role.SCHOOL_ADMIN) @ApiOperation({ summary: 'Stories assigned to a classroom' }) @Get('classrooms/:id/stories') stories(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) { return this.schools.classStories(u.id, id); }
  @Roles(Role.SCHOOL_ADMIN) @ApiOperation({ summary: 'Remove a story from a classroom' }) @Delete('classrooms/:id/stories/:storyId') unassign(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Param('storyId', ParseIntPipe) storyId: number) { return this.schools.unassign(u.id, id, storyId); }

  // ---- admin: verify institutions ----
  @Roles(Role.ADMIN) @ApiOperation({ summary: 'List all schools (admin)', description: 'Filter by `status`: `pending`, `active`, `suspended`.' }) @Get('manage/schools') all(@Query() q: SchoolsQueryDto) { return this.schools.listAll(q); }
  @Roles(Role.ADMIN) @HttpCode(200) @ApiOperation({ summary: 'Approve a school', description: 'The owner is notified.' }) @Post('manage/schools/:id/approve') approve(@Param('id', ParseIntPipe) id: number) { return this.schools.setStatus(id, OrgStatus.ACTIVE); }
  @Roles(Role.ADMIN) @HttpCode(200) @ApiOperation({ summary: 'Suspend a school' }) @Post('manage/schools/:id/suspend') suspend(@Param('id', ParseIntPipe) id: number) { return this.schools.setStatus(id, OrgStatus.SUSPENDED); }
}
