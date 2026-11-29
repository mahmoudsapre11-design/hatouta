import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { REQUEST_STATUS, date } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Meta, RequestRow } from '../../lib/types';
import { Badge, Empty, Load, PageHead, Pager, useFeedback } from '../../lib/ui';
import { errorText } from '../../lib/api';

const FLOW = ['script_review', 'recording', 'audio_review', 'ready'];
const FLOW_LABEL = ['النص', 'التسجيل', 'مراجعة الصوت', 'جاهزة'];
const FILTERS: [string, string][] = [['', 'الكل'], ['draft', 'مسودات'], ['script_review', 'قيد المراجعة'], ['recording', 'قيد التسجيل'], ['ready', 'جاهزة'], ['cancelled', 'ملغاة']];

function Progress({ status }: { status: string }) {
  const at = FLOW.indexOf(status);
  if (at < 0) return null;
  return <div className="steps" aria-label={`المرحلة: ${FLOW_LABEL[at]}`}>{FLOW.map((_, i) => <i key={i} className={i < at || status === 'ready' ? 'done' : i === at ? 'now' : ''} />)}<span>{FLOW_LABEL[at]}</span></div>;
}

export default function Requests() {
  useTitle('طلباتي');
  const { toast, confirm } = useFeedback();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const s = useAsync(() => api.page<RequestRow>('/requests', { status: status || undefined, page, limit: 10 }), [status, page]);

  const act = async (fn: () => Promise<unknown>, done: string) => { try { await fn(); toast(done); s.reload(); } catch (e) { toast(errorText(e), 'err'); } };

  return (
    <>
      <PageHead title="طلباتي" sub="تابع كل حكاية من لحظة الطلب حتى تصل مكتبتك."><Link className="btn primary" to="/stories/new">✨ قصة جديدة</Link></PageHead>
      <div className="chips" style={{ marginBottom: '1rem' }}>{FILTERS.map(([v, l]) => <button key={v} className="chip" aria-pressed={status === v} onClick={() => { setStatus(v); setPage(1); }}>{l}</button>)}</div>
      <Load s={s}>{(r: { data: RequestRow[]; meta: Meta }) => r.data.length === 0 ? <div className="panel"><Empty icon="🧾" title="لا توجد طلبات هنا" /></div> : (
        <div className="panel flush"><div className="rows">{r.data.map((q) => (
          <div key={q.id} className="row wrap">
            <div className="grow"><b>{q.template.title}</b>
              <div className="muted small">{q.child?.name ?? q.classroom?.name} · بصوت {q.narrator.displayName} · {q.durationMinutes} د · {date(q.submittedAt ?? q.createdAt)}</div>
              <div style={{ marginTop: '.4rem' }}><Progress status={q.status} /></div></div>
            <Badge map={REQUEST_STATUS} value={q.status} />
            <div className="row">
              {q.status === 'ready' && q.story && <Link className="btn sm" to={`/stories/${q.story.id}`}>استمع</Link>}
              {q.status === 'draft' && <button className="btn sm primary" onClick={() => act(() => api.post(`/requests/${q.id}/submit`), 'أُرسل للإنتاج 🎙️')}>أرسل</button>}
              {!['ready', 'cancelled', 'audio_review'].includes(q.status) && <button className="btn sm ghost" onClick={async () => { if (await confirm(q.status === 'draft' ? 'سيُحذف هذا الطلب.' : 'سيُلغى الطلب ويعود الرصيد إليك.', 'إلغاء الطلب')) act(() => api.post(`/requests/${q.id}/cancel`), 'أُلغي الطلب'); }}>إلغاء</button>}
            </div>
          </div>))}</div><Pager meta={r.meta} onPage={setPage} /></div>
      )}</Load>
    </>
  );
}
