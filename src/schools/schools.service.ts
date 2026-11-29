import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NotificationType, OrgStatus, StoryStatus } from '../common/enums';
import { buildMeta } from '../common/types';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { AssignStoryDto, CreateClassroomDto, CreateSchoolDto, SchoolsQueryDto } from './dto/school.dto';

@Injectable()
export class SchoolsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  /** A school starts `pending`: an admin verifies it is a real institution before it can buy packages. */
  create(ownerId: number, dto: CreateSchoolDto) {
    return this.prisma.organization.create({ data: { ownerId, name: dto.name.trim(), type: dto.type, city: dto.city?.trim(), country: dto.country?.trim() } });
  }

  mine(ownerId: number) {
    return this.prisma.organization.findMany({ where: { ownerId }, include: { classrooms: { select: { id: true, name: true, grade: true } } }, orderBy: { createdAt: 'desc' } });
  }

  private async requireOrg(ownerId: number, id: number) {
    const org = await this.prisma.organization.findFirst({ where: { id, ownerId } });
    if (!org) throw new NotFoundException('School not found');
    return org;
  }

  private async requireClassroom(ownerId: number, id: number) {
    const c = await this.prisma.classroom.findFirst({ where: { id, organization: { ownerId } }, include: { organization: { select: { status: true } } } });
    if (!c) throw new NotFoundException('Classroom not found');
    return c;
  }

  async createClassroom(ownerId: number, orgId: number, dto: CreateClassroomDto) {
    await this.requireOrg(ownerId, orgId);
    return this.prisma.classroom.create({ data: { organizationId: orgId, name: dto.name.trim(), grade: dto.grade?.trim() } });
  }

  async listClassrooms(ownerId: number, orgId: number) {
    await this.requireOrg(ownerId, orgId);
    return this.prisma.classroom.findMany({ where: { organizationId: orgId }, orderBy: { name: 'asc' } });
  }

  async removeClassroom(ownerId: number, id: number) {
    await this.requireClassroom(ownerId, id);
    await this.prisma.classroom.delete({ where: { id } });
    return { message: 'Classroom deleted' };
  }

  // ------------------------------ class stories (service 103) ------------------------------

  /** Plays in this class: a story the school owns (made for any class) can be assigned to many classes. */
  async assign(ownerId: number, classroomId: number, dto: AssignStoryDto) {
    await this.requireClassroom(ownerId, classroomId);
    const story = await this.prisma.story.findFirst({ where: { id: dto.storyId, ownerId, status: StoryStatus.PUBLISHED }, select: { id: true } });
    if (!story) throw new NotFoundException('Story not found');
    try {
      await this.prisma.classroomStory.create({ data: { classroomId, storyId: story.id } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('This story is already assigned to the class');
      throw e;
    }
    return { message: 'Story assigned' };
  }

  async unassign(ownerId: number, classroomId: number, storyId: number) {
    await this.requireClassroom(ownerId, classroomId);
    const res = await this.prisma.classroomStory.deleteMany({ where: { classroomId, storyId } });
    if (res.count === 0) throw new NotFoundException('Story is not assigned to this class');
    return { message: 'Story removed from the class' };
  }

  async classStories(ownerId: number, classroomId: number) {
    await this.requireClassroom(ownerId, classroomId);
    const rows = await this.prisma.classroomStory.findMany({
      where: { classroomId, story: { status: StoryStatus.PUBLISHED } },
      select: { assignedAt: true, story: { select: { id: true, title: true, durationSeconds: true } } },
      orderBy: { assignedAt: 'desc' },
    });
    return rows.map((r) => ({ ...r.story, assignedAt: r.assignedAt, audioUrl: `/stories/${r.story.id}/audio` }));
  }

  // ------------------------------ admin ------------------------------

  async listAll(q: SchoolsQueryDto) {
    const where: Prisma.OrganizationWhereInput = q.status ? { status: q.status } : {};
    const [data, total] = await this.prisma.$transaction([
      this.prisma.organization.findMany({ where, include: { owner: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: 'asc' }, skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.organization.count({ where }),
    ]);
    return { data, meta: buildMeta(total, q.page, q.limit) };
  }

  async setStatus(id: number, status: string) {
    const org = await this.prisma.organization.findUnique({ where: { id }, select: { ownerId: true, name: true } });
    if (!org) throw new NotFoundException('School not found');
    const created = await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({ where: { id }, data: { status } });
      if (status !== OrgStatus.ACTIVE) return [];
      return this.notifications.createMany(tx, [{ userId: org.ownerId, type: NotificationType.ORG_APPROVED, title: 'Your school was approved ✅', body: org.name, email: true }]);
    });
    await this.notifications.dispatch(created);
    return { message: `School is now ${status}` };
  }
}
