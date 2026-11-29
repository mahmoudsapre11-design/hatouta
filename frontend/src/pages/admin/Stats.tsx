import { api } from '../../lib/api';
import { REQUEST_STATUS, ROLE_LABEL, money } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import { Load, PageHead, Stat } from '../../lib/ui';

interface StatsData {
  users: Record<string, number>; requests: Record<string, number>; revenue: { total: string; paidOrders: number };
  monthlyRevenue: { month: string; total: string }[]; activeSubscriptions: number; avgTurnaroundHours: number | null; printQueue: number;
  topNarrators: { id: number; displayName: string; ratingSum: number; ratingCount: number; completedCount: number }[]; topTemplates: { templateId: number; title: string; stories: number }[];
}

export default function Stats() {
  useTitle('لوحة الإدارة');
  const s = useAsync(() => api.get<StatsData>('/admin/stats'), []);
  return (
    <>
      <PageHead title="لوحة الإدارة" sub="نظرة عامة على المنصة (تتحدث كل 5 دقائق)." />
      <Load s={s}>{(d) => {
        const max = Math.max(1, ...d.monthlyRevenue.map((m) => Number(m.total)));
        const totalUsers = Object.values(d.users).reduce((a, b) => a + b, 0);
        return (
          <div className="stack l">
            <div className="grid c3">
              <Stat hot value={money(d.revenue.total)} label={`إيرادات من ${d.revenue.paidOrders} طلب مدفوع`} />
              <Stat value={totalUsers} label="مستخدم مسجّل" />
              <Stat value={d.activeSubscriptions} label="اشتراك فعّال" />
              <Stat value={d.avgTurnaroundHours === null ? '—' : `${d.avgTurnaroundHours.toFixed(1)} س`} label="متوسط زمن التسليم" />
              <Stat value={d.printQueue} label="بطاقة بانتظار الطباعة" />
              <Stat value={d.requests.ready ?? 0} label="قصة جاهزة" />
            </div>
            <div className="grid c2" style={{ alignItems: 'start' }}>
              <section className="panel"><h2>الإيراد الشهري</h2>
                {d.monthlyRevenue.length === 0 ? <p className="muted">لا توجد بيانات بعد.</p> : <div className="chart" role="img" aria-label="مخطط الإيراد الشهري">{d.monthlyRevenue.map((m) => <div key={m.month}><span>{Number(m.total).toFixed(0)}</span><i style={{ height: `${(Number(m.total) / max) * 100}%` }} /><span>{m.month.slice(5)}</span></div>)}</div>}</section>
              <section className="panel stack s"><h2>الطلبات حسب الحالة</h2>{Object.entries(REQUEST_STATUS).map(([k, [label]]) => <div key={k} className="row between"><span>{label}</span><b>{d.requests[k] ?? 0}</b></div>)}</section>
              <section className="panel stack s"><h2>المستخدمون</h2>{Object.entries(d.users).map(([r, n]) => <div key={r} className="row between"><span>{ROLE_LABEL[r] ?? r}</span><b>{n}</b></div>)}</section>
              <section className="panel stack s"><h2>الأكثر طلباً</h2>{d.topTemplates.length === 0 ? <p className="muted">لا توجد قصص جاهزة بعد.</p> : d.topTemplates.map((t) => <div key={t.templateId} className="row between"><span>{t.title}</span><b>{t.stories}</b></div>)}
                <h3 style={{ marginTop: '.75rem' }}>الرواة</h3>{d.topNarrators.map((n) => <div key={n.id} className="row between"><span>{n.displayName}</span><span className="small muted">{n.completedCount} قصة{n.ratingCount > 0 && ` · ⭐ ${(n.ratingSum / n.ratingCount).toFixed(1)}`}</span></div>)}</section>
            </div>
          </div>
        );
      }}</Load>
    </>
  );
}
