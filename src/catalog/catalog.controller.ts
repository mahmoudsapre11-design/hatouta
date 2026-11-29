import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiBody, ApiConsumes } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { deleteUploaded, musicUpload, sampleUpload, verifyUploads } from '../common/files/upload.util';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types';
import { BadRequestException } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { CreateCategoryDto, CreateInterestDto, CreateMusicDto, CreatePlanDto, CreateTemplateDto, TemplatesQueryDto, UpdateCategoryDto, UpdatePlanDto, UpdateTemplateDto } from './dto/catalog.dto';

// ---------------------------------------------------------------- public catalogue (the "make my story" form)
@ApiTags('Catalog')
@Controller()
export class CatalogController {
  constructor(private catalog: CatalogService) {}

  @Public() @ApiOperation({ summary: 'List story categories', description: '`kind` is `theme` (adventure, space…) or `value` (honesty, sharing…).' }) @Get('categories') categories() { return this.catalog.listCategories(); }
  @Public() @ApiOperation({ summary: 'List child interests' }) @Get('interests') interests() { return this.catalog.listInterests(); }
  @Public() @ApiOperation({ summary: 'List active narrators', description: 'Includes rating and completed-story counters and the voice sample path.' }) @Get('narrators') narrators() { return this.catalog.listNarrators(); }
  @Public() @ApiOperation({ summary: 'List background music tracks' }) @Get('music') music() { return this.catalog.listMusic(); }
  @Public() @ApiOperation({ summary: 'List active pricing plans', description: '`kind`: `single_story`, `subscription`, `school_package`, `print_card`. Prices are decimal strings.' }) @Get('plans') plans() { return this.catalog.listPlans(); }

  // ?categoryId=&age=&locale=&search=&page=&limit=   (the script body is never returned)
  @Public() @ApiOperation({ summary: 'Browse story templates', description: 'Filter by `categoryId`, the child\'s `age`, `locale` or a title `search`. Only published templates are listed.' }) @Get('templates') templates(@Query() q: TemplatesQueryDto) { return this.catalog.listTemplates(q); }
  @Public() @ApiOperation({ summary: 'Story template details' }) @Get('templates/:id') template(@Param('id', ParseIntPipe) id: number) { return this.catalog.getTemplate(id); }
}

// ---------------------------------------------------------------- staff management of the catalogue
@ApiTags('Catalog (staff)')
@ApiBearerAuth()
@Controller('manage')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CatalogAdminController {
  constructor(private catalog: CatalogService) {}

  @Roles(Role.ADMIN) @ApiOperation({ summary: 'Create a category' }) @Post('categories') createCategory(@Body() dto: CreateCategoryDto) { return this.catalog.createCategory(dto); }
  @Roles(Role.ADMIN) @ApiOperation({ summary: 'Rename a category' }) @Patch('categories/:id') updateCategory(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCategoryDto) { return this.catalog.updateCategory(id, dto); }
  @Roles(Role.ADMIN) @ApiOperation({ summary: 'Create an interest' }) @Post('interests') createInterest(@Body() dto: CreateInterestDto) { return this.catalog.createInterest(dto); }
  @Roles(Role.ADMIN) @ApiOperation({ summary: 'Create a pricing plan' }) @Post('plans') createPlan(@Body() dto: CreatePlanDto) { return this.catalog.createPlan(dto); }
  @Roles(Role.ADMIN) @ApiOperation({ summary: 'Update a pricing plan', description: 'Change the name, description, price or switch it off with `isActive: false`.' }) @Patch('plans/:id') updatePlan(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePlanDto) { return this.catalog.updatePlan(id, dto); }

  // Editors write the story templates (scripts); admins too
  @Roles(Role.ADMIN, Role.EDITOR) @ApiOperation({ summary: 'Create a story template', description: 'The `body` is the script with `{{child_name}}`, `{{friend_name}}`, `{{pet_name}}`, `{{city}}`, `{{interest}}`, `{{dedication}}` and `{{g:بطل|بطلة}}` (masculine|feminine). No code is ever executed.' }) @Post('templates') createTemplate(@CurrentUser() u: AuthUser, @Body() dto: CreateTemplateDto) { return this.catalog.createTemplate(u.id, dto); }
  @Roles(Role.ADMIN, Role.EDITOR) @ApiOperation({ summary: 'Get a template for editing', description: 'Includes the unpublished ones and the full `body`.' }) @Get('templates/:id') template(@Param('id', ParseIntPipe) id: number) { return this.catalog.getTemplateForStaff(id); }
  @Roles(Role.ADMIN, Role.EDITOR) @ApiOperation({ summary: 'Update a template' }) @Patch('templates/:id') updateTemplate(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTemplateDto) { return this.catalog.updateTemplate(id, dto); }

  // multipart: name, mood + file
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Upload a music track', description: 'Multipart form: `file` (audio), `name`, `mood`.' })
  @Post('music')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file', 'name', 'mood'], properties: { file: { type: 'string', format: 'binary' }, name: { type: 'string', example: 'Soft piano' }, mood: { type: 'string', example: 'calm' } } } })
  @UseInterceptors(FileInterceptor('file', musicUpload))
  async createMusic(@Body() dto: CreateMusicDto, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Audio file is required (field "file")');
    await verifyUploads([file]);
    try {
      return await this.catalog.createMusic(dto, file);
    } catch (e) {
      await deleteUploaded([file]);
      throw e;
    }
  }

  // A narrator's public voice sample (parents listen before choosing)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Upload a narrator voice sample', description: 'Multipart form: `file`. Served publicly under `/uploads` so parents can preview the voice.' })
  @Post('narrators/:id/sample')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', sampleUpload))
  async sample(@Param('id', ParseIntPipe) id: number, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Audio file is required (field "file")');
    await verifyUploads([file]);
    try {
      return await this.catalog.setNarratorSample(id, file);
    } catch (e) {
      await deleteUploaded([file]);
      throw e;
    }
  }
}
