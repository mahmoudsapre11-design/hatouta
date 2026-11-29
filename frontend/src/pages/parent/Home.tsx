import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { REQUEST_STATUS, minutes } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Child, Meta, RequestRow, Story } from '../../lib/types';
import { AuthImage, Badge, Empty, Load, Stat } from '../../lib/ui';

export default function Home() {
  useTitle('الرئيسية');
  const { user } = useAuth();
  const s = useAsync(async () => {
    const [credits, children, requests, stories] = await Promise.all([
      api.get<{ remaining: number }>('/credits/balance'), api.get<Child[]>('/children'),
      api.page<RequestRow>('/requests', { limit: 4 }), api.page<Story>('/stories', { limit: 4 }),
    ]);
    return { credits: credits.remaining, children, requests: requests.data, stories: stories.data, storyTotal: (stories.meta as Meta).total };
  }, []);

  return (
    <div className="stack l">
      <div><h1>أهلاً {user?.name.split(' ')[0]} 👋</h1><p className="muted">كل ما يخص حكايات أطفالك في مكان واحد.</p></div>
      <Load s={s}>{(d) => (
        <>
          <div className="grid c3">
            <Stat hot value={d.credits} label="قصص متبقية في رصيدك" />
            <Stat value={d.storyTotal} label="قصة في مكتبتك" />
            <Stat value={d.children.length} label="ملفات أطفال" />
          </div>
          {d.children.length === 0 ? (
            <div className="panel"><Empty icon="🧒" title="ابدأ بإضافة طفلك"><p>نحتاج اسمه وسنة ميلاده واهتماماته لنكتب قصة تشبهه.</p><Link className="btn primary" to="/children">أضف طفلاً</Link></Empty></div>
          ) : (
            <div className="panel row wrap between" style={{ background: 'var(--moon-l)', borderColor: 'var(--moon)' }}>
              <div><h2>جاهز لحكاية جديدة؟</h2><p>{d.credits > 0 ? `لديك ${d.credits} من القصص في رصيدك.` : 'رصيدك فارغ، اشترِ قصة أو اشتراكاً أولاً.'}</p></div>
              <div className="row wrap">{d.credits <= 0 && <Link className="btn ghost" to="/shop">المتجر</Link>}<Link className="btn primary" to="/stories/new">✨ اصنع قصة</Link></div>
            </div>
          )}
          <section className="stack s">
            <div className="row between"><h2>آخر القصص</h2><Link to="/stories">كل المكتبة</Link></div>
            {d.stories.length === 0 ? <div className="panel"><Empty icon="📚" title="لا توجد قصص بعد" /></div> : (
              <div className="grid c3">{d.stories.map((st) => (
                <Link key={st.id} to={`/stories/${st.id}`} className="tile"><AuthImage path={st.coverUrl} seed={st.id} /><div className="meta"><b>{st.title}</b><span className="muted small">{st.child?.name} · {minutes(st.durationSeconds)}</span></div></Link>
              ))}</div>
            )}
          </section>
          {d.requests.length > 0 && (
            <section className="stack s">
              <div className="row between"><h2>طلباتي الأخيرة</h2><Link to="/requests">كل الطلبات</Link></div>
              <div className="panel flush"><div className="rows">{d.requests.map((r) => (
                <div key={r.id} className="row"><div className="grow"><b>{r.template.title}</b><div className="muted small">{r.child?.name ?? r.classroom?.name} · بصوت {r.narrator.displayName}</div></div><Badge map={REQUEST_STATUS} value={r.status} /></div>
              ))}</div></div>
            </section>
          )}
        </>
      )}</Load>
    </div>
  );
}
