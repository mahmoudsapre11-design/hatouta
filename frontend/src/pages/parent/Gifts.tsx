import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { GIFT_STATUS, date } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Child, Gift } from '../../lib/types';
import { Badge, Empty, ErrorBox, Field, Load, Modal, PageHead, useAction, useFeedback } from '../../lib/ui';

function Redeem({ onClose, onDone }: { onClose(): void; onDone(): void }) {
  const a = useAction();
  const { toast } = useFeedback();
  const kids = useAsync(() => api.get<Child[]>('/children'), []);
  const [code, setCode] = useState('');
  const [child, setChild] = useState('');
  const submit = async (e: FormEvent) => { e.preventDefault(); const r = await a.run(() => api.post<{ plan: string }>('/gifts/redeem', { code: code.trim().toUpperCase(), childId: child ? Number(child) : undefined })); if (r) { toast(`تم تفعيل الهدية: ${r.plan} 🎁`); onDone(); } };
  return (
    <Modal title="استخدام بطاقة هدية" onClose={onClose}>
      <form className="stack" onSubmit={submit}><ErrorBox error={a.error} />
        <Field label="رمز الهدية"><input className="input ltr" value={code} onChange={(e) => setCode(e.target.value)} required minLength={8} maxLength={30} placeholder="XXXX-XXXX-XXXX" /></Field>
        <Field label="الطفل" hint="مطلوب فقط إذا كانت الهدية اشتراكاً شهرياً"><select className="select" value={child} onChange={(e) => setChild(e.target.value)}><option value="">لا أحد (قصص في الرصيد)</option>{kids.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn ghost" onClick={onClose}>إلغاء</button><button className="btn primary" disabled={a.busy}>تفعيل</button></div>
      </form>
    </Modal>
  );
}

export default function Gifts() {
  useTitle('الهدايا');
  const { toast } = useFeedback();
  const s = useAsync(() => api.get<Gift[]>('/gifts/sent'), []);
  const [redeem, setRedeem] = useState(false);
  const copy = async (c: string) => { await navigator.clipboard.writeText(c); toast('نُسخ الرمز'); };
  const resend = async (g: Gift) => { const email = g.recipientEmail ?? prompt('أدخل بريد المُهدى إليه') ?? ''; if (!email) return; try { await api.post(`/gifts/${g.id}/resend`, { recipientEmail: email }); toast('أُعيد إرسال الهدية'); s.reload(); } catch { toast('تعذّر الإرسال، حاول لاحقاً', 'err'); } };

  return (
    <>
      <PageHead title="الهدايا" sub="أهدِ قصة باسم طفل تحبه، أو فعّل هدية وصلتك."><button className="btn ghost" onClick={() => setRedeem(true)}>لدي رمز هدية</button><Link className="btn primary" to="/shop">🎁 أهدِ قصة</Link></PageHead>
      <Load s={s}>{(list) => list.length === 0 ? <div className="panel"><Empty icon="🎁" title="لم تُهدِ أحداً بعد" /></div> : (
        <div className="panel flush"><div className="tbl-wrap"><table className="tbl"><thead><tr><th>إلى</th><th>الهدية</th><th>الرمز</th><th>الحالة</th><th>تنتهي</th><th /></tr></thead><tbody>{list.map((g) => (
          <tr key={g.id}><td><b>{g.recipientName}</b><div className="muted small ltr">{g.recipientEmail}</div></td><td>{g.plan.name}</td><td>{g.status === 'active' ? <button className="link ltr" onClick={() => copy(g.code)}>{g.code}</button> : '—'}</td><td><Badge map={GIFT_STATUS} value={g.status} /></td><td>{date(g.expiresAt)}</td><td>{g.status === 'active' && <button className="btn ghost sm" onClick={() => resend(g)}>إعادة إرسال</button>}</td></tr>
        ))}</tbody></table></div></div>
      )}</Load>
      {redeem && <Redeem onClose={() => setRedeem(false)} onDone={() => { setRedeem(false); s.reload(); }} />}
    </>
  );
}
