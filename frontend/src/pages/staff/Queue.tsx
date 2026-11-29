import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { REQUEST_STATUS, dateTime } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Meta } from '../../lib/types';
import { Badge, Empty, Load, PageHead, Pager } from '../../lib/ui';

interface Job { id: number; status: string; durationMinutes: number; submittedAt: string | null; template: { title: string }; narrator: { displayName: string }; story: { id: number } | null }

export default function Queue() {
  const { user } = useAuth();
  useTitle('طابور الإنتاج');
  const [status, setStatus] = useState(user?.role === 'narrator' ? 'recording' : 'script_review');
  const [page, setPage] = useState(1);
  const s = useAsync(() => api.page<Job>('/production/queue', { status, page, limit: 15 }), [status, page]);
  const tabs: [string, string][] = user?.role === 'narrator' ? [['recording', 'بانتظار تسجيلي']] : [['script_review', 'مراجعة النص'], ['recording', 'قيد التسجيل'], ['audio_review', 'مراجعة الصوت']];

  return (
    <>
      <PageHead title={user?.role === 'narrator' ? 'تسجيلاتي' : 'طابور الإنتاج'} sub="الأقدم أولاً: ابدأ من أعلى القائمة." />
      <div className="chips" style={{ marginBottom: '1rem' }}>{tabs.map(([v, l]) => <button key={v} className="chip" aria-pressed={status === v} onClick={() => { setStatus(v); setPage(1); }}>{l}</button>)}</div>
      <Load s={s}>{(r: { data: Job[]; meta: Meta }) => r.data.length === 0 ? <div className="panel"><Empty icon="✅" title="لا توجد أعمال في هذه المرحلة" /></div> : (
        <div className="panel flush"><div className="tbl-wrap"><table className="tbl"><thead><tr><th>#</th><th>القصة</th><th>الراوي</th><th>المدة</th><th>أُرسل</th><th>الحالة</th><th /></tr></thead><tbody>{r.data.map((j) => (
          <tr key={j.id}><td>{j.id}</td><td><b>{j.template.title}</b></td><td>{j.narrator.displayName}</td><td>{j.durationMinutes} د</td><td className="small">{dateTime(j.submittedAt)}</td><td><Badge map={REQUEST_STATUS} value={j.status} /></td><td><Link className="btn sm" to={`/studio/${j.id}`}>افتح</Link></td></tr>
        ))}</tbody></table></div><Pager meta={r.meta} onPage={setPage} /></div>
      )}</Load>
    </>
  );
}
