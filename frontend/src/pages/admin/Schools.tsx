import { useState } from 'react';
import { api, errorText } from '../../lib/api';
import { ORG_STATUS, date } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Meta, School } from '../../lib/types';
import { Badge, Empty, Load, PageHead, Pager, useFeedback } from '../../lib/ui';

export default function AdminSchools() {
  useTitle('المدارس');
  const { toast } = useFeedback();
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const s = useAsync(() => api.page<School & { createdAt?: string }>('/manage/schools', { status: status || undefined, page, limit: 15 }), [status, page]);
  const act = async (id: number, verb: 'approve' | 'suspend') => { try { await api.post(`/manage/schools/${id}/${verb}`); toast(verb === 'approve' ? 'تمت الموافقة' : 'أُوقفت المدرسة'); s.reload(); } catch (e) { toast(errorText(e), 'err'); } };
  return (
    <>
      <PageHead title="المدارس والحضانات" />
      <div className="chips" style={{ marginBottom: '1rem' }}>{[['pending', 'بانتظار الموافقة'], ['active', 'فعّالة'], ['suspended', 'موقوفة'], ['', 'الكل']].map(([v, l]) => <button key={v} className="chip" aria-pressed={status === v} onClick={() => { setStatus(v); setPage(1); }}>{l}</button>)}</div>
      <Load s={s}>{(r: { data: (School & { createdAt?: string })[]; meta: Meta }) => r.data.length === 0 ? <div className="panel"><Empty icon="🏫" title="لا توجد نتائج" /></div> : (
        <div className="panel flush"><div className="rows">{r.data.map((x) => (
          <div key={x.id} className="row wrap"><div className="grow"><b>{x.name}</b> <span className="muted small">{x.type === 'nursery' ? 'حضانة' : 'مدرسة'}{x.city && ` · ${x.city}`}</span><div className="muted small">{x.owner?.name} · <span className="ltr">{x.owner?.email}</span></div></div><Badge map={ORG_STATUS} value={x.status} />
            <div className="row">{x.status !== 'active' && <button className="btn sm primary" onClick={() => act(x.id, 'approve')}>موافقة</button>}{x.status === 'active' && <button className="btn sm ghost" onClick={() => act(x.id, 'suspend')}>إيقاف</button>}</div></div>
        ))}</div><Pager meta={r.meta} onPage={setPage} /></div>
      )}</Load>
    </>
  );
}
