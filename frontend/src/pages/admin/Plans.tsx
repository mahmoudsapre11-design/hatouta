import { useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { PLAN_KIND, money } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Plan } from '../../lib/types';
import { ErrorBox, Field, Load, Modal, PageHead, useAction, useFeedback } from '../../lib/ui';

function PlanForm({ plan, onClose, onSaved }: { plan: Plan | null; onClose(): void; onSaved(): void }) {
  const a = useAction();
  const [f, setF] = useState({ code: plan?.code ?? '', kind: plan?.kind ?? 'single_story', name: plan?.name ?? '', description: plan?.description ?? '', price: plan?.price ?? '9.90', storiesIncluded: plan?.storiesIncluded ?? 1, periodDays: plan?.periodDays ?? 30 });
  const set = (k: keyof typeof f) => ({ value: f[k] as string | number, onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const price = Number(f.price);
    const body = plan ? { name: f.name.trim(), description: f.description.trim() || undefined, price } : { code: f.code.trim(), kind: f.kind, name: f.name.trim(), description: f.description.trim() || undefined, price, storiesIncluded: Number(f.storiesIncluded), ...(f.kind === 'subscription' ? { periodDays: Number(f.periodDays) } : {}) };
    if ((await a.run(() => (plan ? api.patch(`/manage/plans/${plan.id}`, body) : api.post('/manage/plans', body)))) !== undefined) onSaved();
  };
  return (
    <Modal title={plan ? `تعديل ${plan.name}` : 'باقة جديدة'} onClose={onClose}>
      <form className="stack" onSubmit={submit}><ErrorBox error={a.error} />
        {!plan && <div className="grid c2"><Field label="الرمز (إنجليزي)"><input className="input ltr" {...set('code')} required /></Field><Field label="النوع"><select className="select" {...set('kind')}>{Object.entries(PLAN_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field></div>}
        <Field label="الاسم"><input className="input" {...set('name')} required /></Field>
        <Field label="الوصف"><input className="input" {...set('description')} /></Field>
        <div className="grid c2"><Field label="السعر"><input className="input ltr" type="number" step="0.01" min="0" {...set('price')} required /></Field>
          {!plan && <Field label="عدد القصص"><input className="input ltr" type="number" min={0} {...set('storiesIncluded')} /></Field>}</div>
        {!plan && f.kind === 'subscription' && <Field label="مدة الفترة (أيام)"><input className="input ltr" type="number" min={1} {...set('periodDays')} /></Field>}
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn ghost" onClick={onClose}>إلغاء</button><button className="btn primary" disabled={a.busy}>حفظ</button></div>
      </form>
    </Modal>
  );
}

export default function Plans() {
  useTitle('الباقات');
  const { toast, confirm } = useFeedback();
  const s = useAsync(() => api.get<Plan[]>('/plans', undefined, { auth: false }), []);
  const [edit, setEdit] = useState<Plan | 'new' | null>(null);
  const off = async (p: Plan) => { if (await confirm(`ستختفي باقة «${p.name}» من المتجر. الطلبات السابقة لا تتأثر.`, 'إيقاف البيع')) { await api.patch(`/manage/plans/${p.id}`, { isActive: false }); toast('أُوقفت الباقة'); s.reload(); } };
  return (
    <>
      <PageHead title="الباقات والأسعار" sub="تظهر هنا الباقات المعروضة للبيع حالياً."><button className="btn primary" onClick={() => setEdit('new')}>+ باقة جديدة</button></PageHead>
      <Load s={s}>{(list) => <div className="panel flush"><div className="tbl-wrap"><table className="tbl"><thead><tr><th>الباقة</th><th>النوع</th><th>القصص</th><th>السعر</th><th /></tr></thead><tbody>{list.map((p) => (
        <tr key={p.id}><td><b>{p.name}</b><div className="muted small ltr">{p.code}</div></td><td>{PLAN_KIND[p.kind]}</td><td>{p.storiesIncluded}</td><td>{money(p.price)}</td><td><div className="row"><button className="btn sm ghost" onClick={() => setEdit(p)}>تعديل</button><button className="btn sm ghost" onClick={() => off(p)}>إيقاف البيع</button></div></td></tr>
      ))}</tbody></table></div></div>}</Load>
      {edit && <PlanForm plan={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); toast('حُفظت الباقة'); s.reload(); }} />}
    </>
  );
}
