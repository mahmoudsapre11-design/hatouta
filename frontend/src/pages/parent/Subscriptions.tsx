import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, errorText } from '../../lib/api';
import { SUB_STATUS, date } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Category, Narrator, Subscription } from '../../lib/types';
import { Badge, Empty, ErrorBox, Field, Load, Modal, PageHead, useAction, useFeedback } from '../../lib/ui';

function Prefs({ sub, onClose, onSaved }: { sub: Subscription; onClose(): void; onSaved(): void }) {
  const a = useAction();
  const { toast } = useFeedback();
  const lists = useAsync(async () => ({ narrators: await api.get<Narrator[]>('/narrators', undefined, { auth: false }), categories: (await api.get<Category[]>('/categories', undefined, { auth: false })).filter((c) => c.kind === 'theme') }), []);
  const [n, setN] = useState(String(sub.narrator?.id ?? ''));
  const [c, setC] = useState(String(sub.category?.id ?? ''));
  const submit = async (e: FormEvent) => { e.preventDefault(); if ((await a.run(() => api.patch(`/subscriptions/${sub.id}`, { narratorId: n ? Number(n) : undefined, categoryId: c ? Number(c) : undefined }))) !== undefined) { toast('حُفظت التفضيلات'); onSaved(); } };
  return (
    <Modal title={`تفضيلات ${sub.child.name}`} onClose={onClose}>
      <form className="stack" onSubmit={submit}><ErrorBox error={a.error} /><p className="muted small">تُستخدم هذه الاختيارات عند صنع قصة الشهر القادم.</p>
        <Load s={lists}>{(d) => <>
          <Field label="الراوي"><select className="select" value={n} onChange={(e) => setN(e.target.value)}><option value="">يختاره الفريق</option>{d.narrators.map((x) => <option key={x.id} value={x.id}>{x.displayName}</option>)}</select></Field>
          <Field label="نوع الحكايات"><select className="select" value={c} onChange={(e) => setC(e.target.value)}><option value="">متنوعة</option>{d.categories.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field></>}</Load>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn ghost" onClick={onClose}>إلغاء</button><button className="btn primary" disabled={a.busy}>حفظ</button></div>
      </form>
    </Modal>
  );
}

export default function Subscriptions() {
  useTitle('الاشتراكات');
  const { toast, confirm } = useFeedback();
  const s = useAsync(() => api.get<Subscription[]>('/subscriptions'), []);
  const [edit, setEdit] = useState<Subscription | null>(null);
  const act = async (id: number, verb: 'pause' | 'resume' | 'cancel', done: string) => { try { await api.post(`/subscriptions/${id}/${verb}`); toast(done); s.reload(); } catch (e) { toast(errorText(e), 'err'); } };

  return (
    <>
      <PageHead title="الاشتراكات" sub="قصة جديدة لطفلك كل شهر دون أن تطلبها."><Link className="btn primary" to="/shop">اشتراك جديد</Link></PageHead>
      <Load s={s}>{(list) => list.length === 0 ? <div className="panel"><Empty icon="🔁" title="لا توجد اشتراكات"><Link className="btn primary" to="/shop">اطلع على الباقات</Link></Empty></div> : (
        <div className="grid c2">{list.map((x) => (
          <article key={x.id} className="panel stack s">
            <div className="row between"><h2>{x.child.name}</h2><Badge map={SUB_STATUS} value={x.status} /></div>
            <p className="muted small">{x.plan.name} · {x.cancelAtPeriodEnd ? 'ينتهي' : 'يتجدد'} في {date(x.currentPeriodEnd)}</p>
            <p className="small">الراوي: {x.narrator?.displayName ?? 'يختاره الفريق'} · النوع: {x.category?.name ?? 'متنوعة'}</p>
            {x.deliveries.length > 0 && <div className="chips">{x.deliveries.map((d) => <span key={d.periodMonth} className="badge gray">{String(d.periodMonth).slice(0, 7)} · {d.status === 'created' ? 'أُنشئت' : d.status}</span>)}</div>}
            <div className="row wrap" style={{ marginTop: '.5rem' }}>
              <button className="btn ghost sm" onClick={() => setEdit(x)}>التفضيلات</button>
              {x.status === 'active' && <button className="btn ghost sm" onClick={() => act(x.id, 'pause', 'أُوقف الاشتراك مؤقتاً')}>إيقاف مؤقت</button>}
              {x.status === 'paused' && <button className="btn ghost sm" onClick={() => act(x.id, 'resume', 'استؤنف الاشتراك')}>استئناف</button>}
              {['active', 'paused'].includes(x.status) && <button className="btn ghost sm" onClick={async () => { if (await confirm('سيتوقف التجديد بعد انتهاء الفترة الحالية.', 'إلغاء الاشتراك')) act(x.id, 'cancel', 'أُلغي الاشتراك'); }}>إلغاء</button>}
            </div>
          </article>))}</div>
      )}</Load>
      {edit && <Prefs sub={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); s.reload(); }} />}
    </>
  );
}
