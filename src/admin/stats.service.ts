import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppCache } from '../common/cache/app-cache.service';
import { OrderStatus, RequestStatus } from '../common/enums';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Dashboard numbers: computed once and cached for 5 minutes (opening the page never recomputes them);
 * concurrent requests during computation share one run (single-flight in AppCache).
 */
@Injectable()
export class StatsService {
  constructor(
    private prisma: PrismaService,
    private cache: AppCache,
  ) {}

  dashboard() {
    return this.cache.wrap('stats', 'dashboard', () => this.compute(), 300);
  }

  private async compute() {
    const now = new Date();
    const sixMonthsStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

    const [usersByRole, requestsByStatus, revenue, monthly, liveSubs, avgTurnaround, topNarrators, topTemplates, pendingPrint] = await Promise.all([
      this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
      this.prisma.storyRequest.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.order.aggregate({ where: { status: OrderStatus.PAID }, _sum: { total: true }, _count: { _all: true } }),
      this.prisma.$queryRaw<{ month: Date; total: Prisma.Decimal }[]>`
        SELECT date_trunc('month', paid_at) AS month, SUM(total) AS total
        FROM orders WHERE status = 'paid' AND paid_at >= ${sixMonthsStart} GROUP BY 1 ORDER BY 1`,
      this.prisma.subscription.count({ where: { status: 'active' } }),
      // average hours from "submitted" to "ready" for finished stories
      this.prisma.$queryRaw<{ hours: number | null }[]>`
        SELECT AVG(EXTRACT(EPOCH FROM (s.published_at - r.submitted_at)) / 3600)::float AS hours
        FROM stories s JOIN story_requests r ON r.id = s.request_id
        WHERE s.published_at IS NOT NULL AND r.submitted_at IS NOT NULL`,
      this.prisma.narrator.findMany({ select: { id: true, displayName: true, ratingSum: true, ratingCount: true, completedCount: true }, orderBy: { completedCount: 'desc' }, take: 5 }),
      this.prisma.storyRequest.groupBy({ by: ['templateId'], where: { status: RequestStatus.READY }, _count: { _all: true }, orderBy: { _count: { templateId: 'desc' } }, take: 5 }),
      this.prisma.printCard.count({ where: { status: 'queued' } }),
    ]);

    const titles = await this.prisma.storyTemplate.findMany({ where: { id: { in: topTemplates.map((t) => t.templateId) } }, select: { id: true, title: true } });
    return {
      users: Object.fromEntries(usersByRole.map((u) => [u.role, u._count._all])),
      requests: Object.fromEntries(requestsByStatus.map((r) => [r.status, r._count._all])),
      revenue: { total: revenue._sum.total ?? '0', paidOrders: revenue._count._all },
      monthlyRevenue: monthly.map((m) => ({ month: m.month.toISOString().slice(0, 7), total: m.total })),
      activeSubscriptions: liveSubs,
      avgTurnaroundHours: avgTurnaround[0]?.hours ?? null,
      printQueue: pendingPrint,
      topNarrators,
      topTemplates: topTemplates.map((t) => ({ templateId: t.templateId, title: titles.find((x) => x.id === t.templateId)?.title, stories: t._count._all })),
    };
  }
}
