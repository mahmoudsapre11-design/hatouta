import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { minutes } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Child, Meta, Story } from '../../lib/types';
import { AuthImage, Empty, Load, PageHead, Pager } from '../../lib/ui';

export default function Library() {
  useTitle('مكتبتي');
  const { user } = useAuth();
  const [child, setChild] = useState('');
  const [page, setPage] = useState(1);
  const kids = useAsync(() => (user?.role === 'parent' ? api.get<Child[]>('/children') : Promise.resolve([] as Child[])), [user?.role]);
  const s = useAsync(() => api.page<Story>('/stories', { childId: child || undefined, page, limit: 12 }), [child, page]);

  return (
    <>
      <PageHead title="مكتبتي" sub="كل الحكايات التي صُنعت لك.">
        {(kids.data?.length ?? 0) > 0 && <select className="select" style={{ width: 'auto' }} value={child} onChange={(e) => { setChild(e.target.value); setPage(1); }} aria-label="تصفية حسب الطفل"><option value="">كل الأطفال</option>{kids.data!.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
      </PageHead>
      <Load s={s}>{(r: { data: Story[]; meta: Meta }) => r.data.length === 0 ? <div className="panel"><Empty icon="📚" title="مكتبتك فارغة حتى الآن"><p>ستظهر هنا كل قصة بعد أن يُسجَّل صوتها ويوافق عليها المحرر.</p><Link className="btn primary" to="/stories/new">اصنع أول قصة</Link></Empty></div> : (
        <>
          <div className="grid c3">{r.data.map((st) => (
            <Link key={st.id} to={`/stories/${st.id}`} className="tile"><AuthImage path={st.coverUrl} seed={st.id} /><div className="meta"><b>{st.title}</b><span className="muted small">{[st.child?.name, minutes(st.durationSeconds), st.myRating ? '⭐'.repeat(st.myRating) : null].filter(Boolean).join(' · ')}</span></div></Link>
          ))}</div>
          <Pager meta={r.meta} onPage={setPage} />
        </>
      )}</Load>
    </>
  );
}
