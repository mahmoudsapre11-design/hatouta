import { useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { ageText } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Child, Interest } from '../../lib/types';
import { ErrorBox, Empty, Field, Load, Modal, PageHead, useAction, useFeedback } from '../../lib/ui';

const THIS_YEAR = new Date().getFullYear();
const blank = { name: '', birthYear: THIS_YEAR - 5, gender: '' as '' | 'boy' | 'girl', city: '', bestFriendName: '', petName: '', petType: '', interestIds: [] as number[], parentalConsent: false };

function ChildForm({ child, interests, onClose, onSaved }: { child: Child | null; interests: Interest[]; onClose(): void; onSaved(): void }) {
  const a = useAction();
  const { toast } = useFeedback();
  const [f, setF] = useState(child ? { ...blank, ...child, gender: child.gender ?? '', city: child.city ?? '', bestFriendName: child.bestFriendName ?? '', petName: child.petName ?? '', petType: child.petType ?? '', interestIds: child.interests.map((i) => i.id) } : blank);
  const set = (k: string, v: unknown) => setF({ ...f, [k]: v });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const text = (v: string) => v.trim() || undefined;
    const body = { name: f.name.trim(), birthYear: Number(f.birthYear), gender: f.gender || undefined, city: text(f.city), bestFriendName: text(f.bestFriendName), petName: text(f.petName), petType: text(f.petType), interestIds: f.interestIds };
    const ok = await a.run(() => (child ? api.patch(`/children/${child.id}`, body) : api.post('/children', { ...body, parentalConsent: f.parentalConsent })));
    if (ok !== undefined) { toast(child ? 'تم حفظ التعديلات' : 'أُضيف الطفل'); onSaved(); }
  };

  return (
    <Modal title={child ? `تعديل ${child.name}` : 'إضافة طفل'} onClose={onClose} wide>
      <form className="stack" onSubmit={submit}>
        <ErrorBox error={a.error} />
        <div className="grid c2">
          <Field label="اسم الطفل"><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} required maxLength={40} /></Field>
          <Field label="سنة الميلاد" hint="نحفظ السنة فقط، لا التاريخ الكامل"><input className="input ltr" type="number" min={THIS_YEAR - 14} max={THIS_YEAR} value={f.birthYear} onChange={(e) => set('birthYear', e.target.value)} required /></Field>
          <Field label="الجنس" hint="لتكون صيغة القصة صحيحة لغوياً"><select className="select" value={f.gender} onChange={(e) => set('gender', e.target.value)}><option value="">غير محدد</option><option value="girl">بنت</option><option value="boy">ولد</option></select></Field>
          <Field label="المدينة"><input className="input" value={f.city} onChange={(e) => set('city', e.target.value)} maxLength={60} /></Field>
          <Field label="اسم أعز أصدقائه"><input className="input" value={f.bestFriendName} onChange={(e) => set('bestFriendName', e.target.value)} maxLength={40} /></Field>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Field label="حيوانه الأليف"><input className="input" value={f.petName} onChange={(e) => set('petName', e.target.value)} maxLength={40} /></Field>
            <Field label="نوعه"><input className="input" placeholder="قطة" value={f.petType} onChange={(e) => set('petType', e.target.value)} maxLength={30} /></Field>
          </div>
        </div>
        <div className="field"><span className="label">اهتماماته (حتى 8)</span>
          <div className="chips">{interests.map((i) => {
            const on = f.interestIds.includes(i.id);
            return <button type="button" key={i.id} className="chip" aria-pressed={on} onClick={() => set('interestIds', on ? f.interestIds.filter((x) => x !== i.id) : f.interestIds.length < 8 ? [...f.interestIds, i.id] : f.interestIds)}>{i.name}</button>;
          })}</div>
        </div>
        {!child && <label className="check"><input type="checkbox" checked={f.parentalConsent} onChange={(e) => set('parentalConsent', e.target.checked)} required /><span>أنا ولي أمر هذا الطفل وأوافق على استخدام هذه المعلومات لكتابة قصصه فقط. يمكنني حذف الملف وكل محتواه في أي وقت.</span></label>}
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn ghost" onClick={onClose}>إلغاء</button><button className="btn primary" disabled={a.busy}>{a.busy ? 'جارٍ الحفظ…' : 'حفظ'}</button></div>
      </form>
    </Modal>
  );
}

function DeleteChild({ child, onClose, onDone }: { child: Child; onClose(): void; onDone(): void }) {
  const a = useAction();
  const [erase, setErase] = useState(false);
  const { toast } = useFeedback();
  return (
    <Modal title={`حذف ${child.name}`} onClose={onClose}>
      <div className="stack">
        <ErrorBox error={a.error} />
        <p>سيُحذف ملف الطفل ويُمحى نهائياً بعد 30 يوماً. تبقى القصص في مكتبتك ما لم تطلب مسحها.</p>
        <label className="check"><input type="checkbox" checked={erase} onChange={(e) => setErase(e.target.checked)} /><span>امسح أيضاً قصصه وملفاتها الصوتية</span></label>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn ghost" onClick={onClose}>تراجع</button>
          <button className="btn danger" disabled={a.busy} onClick={async () => { if ((await a.run(() => api.del(`/children/${child.id}`, { eraseContent: erase }))) !== undefined) { toast('تم حذف الملف'); onDone(); } }}>حذف</button></div>
      </div>
    </Modal>
  );
}

export default function Children() {
  useTitle('أطفالي');
  const kids = useAsync(() => api.get<Child[]>('/children'), []);
  const interests = useAsync(() => api.get<Interest[]>('/interests', undefined, { auth: false }), []);
  const [edit, setEdit] = useState<Child | 'new' | null>(null);
  const [del, setDel] = useState<Child | null>(null);

  return (
    <>
      <PageHead title="أطفالي" sub="كل قصة تُكتب انطلاقاً من ملف الطفل: اسمه وأصدقاؤه واهتماماته."><button className="btn primary" onClick={() => setEdit('new')}>+ إضافة طفل</button></PageHead>
      <Load s={kids}>{(list) => list.length === 0 ? <div className="panel"><Empty icon="🧒" title="لم تضف أي طفل بعد"><button className="btn primary" onClick={() => setEdit('new')}>أضف أول طفل</button></Empty></div> : (
        <div className="grid c2">{list.map((c) => (
          <article key={c.id} className="panel stack s">
            <div className="row between"><h2>{c.name}</h2><span className="badge ink">{ageText(c.birthYear)}</span></div>
            <p className="muted small">{[c.gender === 'girl' ? 'بنت' : c.gender === 'boy' ? 'ولد' : null, c.city, c.bestFriendName && `صديقه ${c.bestFriendName}`, c.petName && `${c.petType ?? 'حيوان'} اسمه ${c.petName}`].filter(Boolean).join(' · ') || 'لا توجد تفاصيل إضافية'}</p>
            <div className="chips">{c.interests.map((i) => <span key={i.id} className="badge gray">{i.name}</span>)}</div>
            <div className="row" style={{ marginTop: '.5rem' }}><button className="btn ghost sm" onClick={() => setEdit(c)}>تعديل</button><button className="btn ghost sm" onClick={() => setDel(c)}>حذف</button></div>
          </article>
        ))}</div>
      )}</Load>
      {edit && interests.data && <ChildForm child={edit === 'new' ? null : edit} interests={interests.data} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); kids.reload(); }} />}
      {del && <DeleteChild child={del} onClose={() => setDel(null)} onDone={() => { setDel(null); kids.reload(); }} />}
    </>
  );
}
