import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, errorText } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ORDER_STATUS, PLAN_KIND, date, money } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Address, Child, Meta, OrderRow, Plan, Story } from '../../lib/types';
import { Alert, Badge, Empty, ErrorBox, Field, Load, Modal, PageHead, Pager, Stat, useAction, useFeedback } from '../../lib/ui';

const GIFTABLE = ['single_story', 'subscription'];

function PayStep({ order, onDone }: { order: OrderRow; onDone(): void }) {
  const a = useAction();
  const { toast } = useFeedback();
  const [fail, setFail] = useState(false);
  const pay = async () => { if ((await a.run(() => api.post(`/orders/${order.id}/pay`, { simulateFailure: fail || undefined }))) !== undefined) { toast('تم الدفع بنجاح 🎉'); onDone(); } };
  return (
    <div className="stack">
      <p>الطلب رقم <b>{order.id}</b> جاهز للدفع.</p>
      <div className="panel" style={{ background: 'var(--mist)' }}>{order.items.map((i) => <div key={i.id} className="row between"><span>{i.plan.name} × {i.quantity}</span><b>{money(i.lineTotal, order.currency)}</b></div>)}<hr style={{ border: 0, borderTop: '1px solid var(--line)' }} /><div className="row between"><b>الإجمالي</b><b>{money(order.total, order.currency)}</b></div></div>
      <Alert kind="info">بوابة الدفع الحالية تجريبية: لا يُخصم أي مبلغ حقيقي.</Alert>
      {import.meta.env.DEV && <label className="check"><input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /><span className="small">محاكاة بطاقة مرفوضة (للتجربة فقط)</span></label>}
      <ErrorBox error={a.error} />
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn ghost" onClick={onDone}>لاحقاً</button><button className="btn primary" disabled={a.busy} onClick={pay}>{a.busy ? 'جارٍ الدفع…' : `ادفع ${money(order.total, order.currency)}`}</button></div>
    </div>
  );
}

function AddressForm({ onSaved }: { onSaved(a: Address): void }) {
  const act = useAction();
  const [f, setF] = useState({ recipientName: '', phone: '', country: '', city: '', line1: '', postalCode: '' });
  const submit = async () => { const r = await act.run(() => api.post<Address>('/addresses', { ...f, postalCode: f.postalCode || undefined })); if (r) onSaved(r); };
  const set = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  return (
    <div className="stack s panel" style={{ background: 'var(--mist)' }}>
      <ErrorBox error={act.error} />
      <div className="grid c2"><Field label="اسم المستلم"><input className="input" {...set('recipientName')} /></Field><Field label="الهاتف"><input className="input ltr" {...set('phone')} /></Field>
        <Field label="الدولة"><input className="input" {...set('country')} /></Field><Field label="المدينة"><input className="input" {...set('city')} /></Field></div>
      <Field label="العنوان"><input className="input" {...set('line1')} /></Field>
      <div><button type="button" className="btn sm" disabled={act.busy} onClick={submit}>حفظ العنوان</button></div>
    </div>
  );
}

function Buy({ plan, preStory, onClose, onOrdered }: { plan: Plan; preStory: number | null; onClose(): void; onOrdered(): void }) {
  const a = useAction();
  const { user } = useAuth();
  const [qty, setQty] = useState(1);
  const [child, setChild] = useState('');
  const [story, setStory] = useState(preStory ? String(preStory) : '');
  const [address, setAddress] = useState('');
  const [newAddr, setNewAddr] = useState(false);
  const [gift, setGift] = useState(false);
  const [g, setG] = useState({ recipientName: '', recipientEmail: '', message: '' });
  const [order, setOrder] = useState<OrderRow | null>(null);

  const kids = useAsync(() => (plan.kind === 'subscription' && user?.role === 'parent' ? api.get<Child[]>('/children') : Promise.resolve([] as Child[])), []);
  const stories = useAsync(() => (plan.kind === 'print_card' ? api.page<Story>('/stories', { limit: 50 }) : Promise.resolve(null)), []);
  const addresses = useAsync(() => (plan.kind === 'print_card' ? api.get<Address[]>('/addresses') : Promise.resolve([] as Address[])), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const item: Record<string, unknown> = { planId: plan.id };
    if (plan.kind === 'single_story' || plan.kind === 'print_card') item.quantity = qty;
    if (plan.kind === 'subscription' && !gift) item.childId = Number(child);
    if (plan.kind === 'print_card') { item.storyId = Number(story); item.addressId = Number(address); }
    if (gift) item.gift = { recipientName: g.recipientName.trim(), recipientEmail: g.recipientEmail.trim() || undefined, message: g.message.trim() || undefined };
    const o = await a.run(() => api.post<OrderRow>('/orders', { items: [item] }));
    if (o) { setOrder(o); onOrdered(); }
  };

  const needsChild = plan.kind === 'subscription' && !gift;
  const ready = (!needsChild || !!child) && (plan.kind !== 'print_card' || (!!story && !!address)) && (!gift || g.recipientName.trim().length >= 2);

  return (
    <Modal title={order ? 'الدفع' : plan.name} onClose={onClose}>
      {order ? <PayStep order={order} onDone={onClose} /> : (
        <form className="stack" onSubmit={submit}>
          <p className="muted">{plan.description} <b>{money(plan.price)}</b></p>
          <ErrorBox error={a.error} />
          {(plan.kind === 'single_story' || plan.kind === 'print_card') && <Field label="الكمية"><input className="input ltr" type="number" min={1} max={20} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></Field>}
          {needsChild && <Field label="الاشتراك لأي طفل؟"><select className="select" value={child} onChange={(e) => setChild(e.target.value)} required><option value="">اختر</option>{kids.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
          {plan.kind === 'print_card' && (
            <>
              <Field label="القصة"><select className="select" value={story} onChange={(e) => setStory(e.target.value)} required><option value="">اختر</option>{stories.data?.data.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></Field>
              <Field label="عنوان الشحن"><select className="select" value={address} onChange={(e) => { if (e.target.value === 'new') setNewAddr(true); else { setNewAddr(false); setAddress(e.target.value); } }} required={!newAddr}><option value="">اختر</option>{addresses.data?.map((ad) => <option key={ad.id} value={ad.id}>{ad.recipientName} — {ad.city}، {ad.country}</option>)}<option value="new">+ عنوان جديد</option></select></Field>
              {newAddr && <AddressForm onSaved={(ad) => { addresses.reload(); setAddress(String(ad.id)); setNewAddr(false); }} />}
            </>
          )}
          {GIFTABLE.includes(plan.kind) && user?.role === 'parent' && <label className="check"><input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} /><span>هدية لشخص آخر (يستلم رمزاً يستخدمه بنفسه)</span></label>}
          {gift && <div className="stack s"><Field label="اسم المُهدى إليه"><input className="input" value={g.recipientName} onChange={(e) => setG({ ...g, recipientName: e.target.value })} minLength={2} maxLength={60} required /></Field>
            <Field label="بريده (نرسل له الرمز تلقائياً)"><input className="input ltr" type="email" value={g.recipientEmail} onChange={(e) => setG({ ...g, recipientEmail: e.target.value })} /></Field>
            <Field label="رسالة (اختياري)"><textarea className="textarea" style={{ minHeight: 70 }} value={g.message} onChange={(e) => setG({ ...g, message: e.target.value })} maxLength={300} /></Field></div>}
          <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn ghost" onClick={onClose}>إلغاء</button><button className="btn primary" disabled={a.busy || !ready}>متابعة إلى الدفع</button></div>
        </form>
      )}
    </Modal>
  );
}

export default function Shop() {
  useTitle('المتجر');
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'plans' | 'orders'>('plans');
  const [buying, setBuying] = useState<Plan | null>(null);
  const [payOrder, setPay] = useState<OrderRow | null>(null);
  const [page, setPage] = useState(1);
  const plans = useAsync(() => api.get<Plan[]>('/plans', undefined, { auth: false }), []);
  const credits = useAsync(() => api.get<{ remaining: number }>('/credits/balance'), []);
  const orders = useAsync(() => api.page<OrderRow>('/orders', { page, limit: 10 }), [page]);
  const preStory = Number(params.get('story')) || null;

  // /shop?story=7 (from a story page) opens the printed-card purchase straight away
  useEffect(() => { if (preStory && plans.data && !buying) setBuying(plans.data.find((p) => p.kind === 'print_card') ?? null); }, [preStory, plans.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { setBuying(null); if (params.has('story')) setParams({}); credits.reload(); orders.reload(); };

  const visible = (plans.data ?? []).filter((p) => (user?.role === 'school_admin' ? p.kind !== 'subscription' : p.kind !== 'school_package'));
  const groups = Object.keys(PLAN_KIND).filter((k) => visible.some((p) => p.kind === k));

  return (
    <>
      <PageHead title="المتجر" sub="اشترِ قصصاً أو اشتراكاً شهرياً أو بطاقة مطبوعة.">{credits.data && <Stat hot value={credits.data.remaining} label="قصص في رصيدك" />}</PageHead>
      <div className="chips" style={{ marginBottom: '1rem' }}><button className="chip" aria-pressed={tab === 'plans'} onClick={() => setTab('plans')}>الباقات</button><button className="chip" aria-pressed={tab === 'orders'} onClick={() => setTab('orders')}>طلباتي</button></div>

      {tab === 'plans' && <Load s={plans}>{() => <div className="stack l">{groups.map((k) => (
        <section key={k} className="stack s"><h2>{PLAN_KIND[k]}</h2>
          <div className="grid c3">{visible.filter((p) => p.kind === k).map((p) => (
            <article key={p.id} className="panel stack s"><h3>{p.name}</h3><p className="muted small" style={{ minHeight: '2.8em' }}>{p.description}</p><b style={{ fontFamily: 'var(--head)', fontSize: '1.6rem' }}>{money(p.price)}{p.kind === 'subscription' && <small className="muted"> / شهر</small>}</b><button className="btn primary" onClick={() => setBuying(p)}>اشترِ</button></article>
          ))}</div></section>
      ))}</div>}</Load>}

      {tab === 'orders' && <Load s={orders}>{(r: { data: OrderRow[]; meta: Meta }) => r.data.length === 0 ? <div className="panel"><Empty icon="🛍️" title="لا توجد طلبات بعد" /></div> : (
        <div className="panel flush"><div className="rows">{r.data.map((o) => (
          <div key={o.id} className="row wrap"><div className="grow"><b>طلب #{o.id}</b> · {date(o.createdAt)}<div className="muted small">{o.items.map((i) => `${i.plan.name} × ${i.quantity}`).join('، ')}</div></div><b>{money(o.total, o.currency)}</b><Badge map={ORDER_STATUS} value={o.status} />
            {o.status === 'pending' && <div className="row"><button className="btn sm primary" onClick={() => setPay(o)}>ادفع</button><button className="btn sm ghost" onClick={async () => { if (await confirm('سيُلغى هذا الطلب غير المدفوع.', 'إلغاء الطلب')) { try { await api.post(`/orders/${o.id}/cancel`); toast('أُلغي الطلب'); orders.reload(); } catch (e) { toast(errorText(e), 'err'); } } }}>إلغاء</button></div>}</div>
        ))}</div><Pager meta={r.meta} onPage={setPage} /></div>
      )}</Load>}

      {buying && <Buy plan={buying} preStory={buying.kind === 'print_card' ? preStory : null} onClose={close} onOrdered={() => orders.reload()} />}
      {payOrder && <Modal title="الدفع" onClose={() => { setPay(null); close(); }}><PayStep order={payOrder} onDone={() => { setPay(null); close(); }} /></Modal>}
    </>
  );
}
