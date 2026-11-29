import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, errorText } from '../../lib/api';
import { ORG_STATUS, date, minutes } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Meta, School, Story } from '../../lib/types';
import { Alert, Badge, Empty, ErrorBox, Field, Load, Modal, PageHead, useAction, useFeedback } from '../../lib/ui';

interface ClassStory { id: number; title: string; durationSeconds: number; assignedAt: string }

function SchoolForm({ onClose, onSaved }: { onClose(): void; onSaved(): void }) {
  const a = useAction();
  const [f, setF] = useState({ name: '', type: 'school', city: '', country: '' });
  const submit = async (e: FormEvent) => { e.preventDefault(); if ((await a.run(() => api.post('/schools', { ...f, city: f.city || undefined, country: f.country || undefined }))) !== undefined) onSaved(); };
  return (
    <Modal title="تسجيل مدرسة أو حضانة" onClose={onClose}>
      <form className="stack" onSubmit={submit}><ErrorBox error={a.error} /><p className="muted small">بعد التسجيل يراجع فريقنا الطلب ويوافق عليه قبل أن تتمكن من استخدام الصفوف.</p>
        <Field label="الاسم"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={120} /></Field>
        <Field label="النوع"><select className="select" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="school">مدرسة</option><option value="nursery">حضانة / روضة</option></select></Field>
        <div className="grid c2"><Field label="المدينة"><input className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field><Field label="الدولة"><input className="input" value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} /></Field></div>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn ghost" onClick={onClose}>إلغاء</button><button className="btn primary" disabled={a.busy}>تسجيل</button></div>
      </form>
    </Modal>
  );
}

function ClassroomStories({ classId, name, onClose }: { classId: number; name: string; onClose(): void }) {
  const { toast, confirm } = useFeedback();
  const mine = useAsync(() => api.get<ClassStory[]>(`/classrooms/${classId}/stories`), [classId]);
  const lib = useAsync(() => api.page<Story>('/stories', { limit: 50 }), []);
  const [pick, setPick] = useState('');
  const assign = async () => { try { await api.post(`/classrooms/${classId}/stories`, { storyId: Number(pick) }); setPick(''); toast('أُضيفت القصة للصف'); mine.reload(); } catch (e) { toast(errorText(e), 'err'); } };
  const free = (lib.data?.data ?? []).filter((s) => !mine.data?.some((m) => m.id === s.id));
  return (
    <Modal title={`قصص صف ${name}`} onClose={onClose} wide>
      <div className="stack">
        <div className="row"><select className="select" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="اختر قصة"><option value="">اختر قصة من مكتبتك…</option>{free.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select><button className="btn" disabled={!pick} onClick={assign}>إضافة</button></div>
        <Load s={mine}>{(rows) => rows.length === 0 ? <Empty icon="📚" title="لم تُضف قصصاً لهذا الصف" /> : <div className="rows" style={{ margin: '0 -1.75rem' }}>{rows.map((s) => (
          <div key={s.id} className="row"><div className="grow"><Link to={`/stories/${s.id}`}>{s.title}</Link><div className="muted small">{minutes(s.durationSeconds)} · أُضيفت {date(s.assignedAt)}</div></div><button className="link small" onClick={async () => { if (await confirm('ستُزال القصة من هذا الصف (تبقى في مكتبتك).', 'إزالة')) { await api.del(`/classrooms/${classId}/stories/${s.id}`); mine.reload(); } }}>إزالة</button></div>
        ))}</div>}</Load>
      </div>
    </Modal>
  );
}

export default function SchoolPage() {
  useTitle('مدرستي');
  const { toast, confirm } = useFeedback();
  const s = useAsync(() => api.get<School[]>('/schools/mine'), []);
  const [form, setForm] = useState(false);
  const [room, setRoom] = useState<{ school: number } | null>(null);
  const [roomName, setRoomName] = useState('');
  const [roomGrade, setRoomGrade] = useState('');
  const [stories, setStories] = useState<{ id: number; name: string } | null>(null);
  const addRoom = async (e: FormEvent) => { e.preventDefault(); try { await api.post(`/schools/${room!.school}/classrooms`, { name: roomName.trim(), grade: roomGrade.trim() || undefined }); setRoom(null); setRoomName(''); setRoomGrade(''); toast('أُضيف الصف'); s.reload(); } catch (err) { toast(errorText(err), 'err'); } };

  return (
    <>
      <PageHead title="مدرستي" sub="سجّل مدرستك، أضف الصفوف، وأسند إليها قصصاً."><button className="btn primary" onClick={() => setForm(true)}>+ تسجيل مدرسة</button></PageHead>
      <Load s={s}>{(list) => list.length === 0 ? <div className="panel"><Empty icon="🏫" title="لم تسجّل مدرسة بعد"><button className="btn primary" onClick={() => setForm(true)}>سجّل مدرستك</button></Empty></div> : (
        <div className="stack l">{list.map((sc) => (
          <section key={sc.id} className="panel stack">
            <div className="row between wrap"><div><h2>{sc.name}</h2><p className="muted small">{sc.type === 'nursery' ? 'حضانة' : 'مدرسة'}{sc.city && ` · ${sc.city}`}</p></div><Badge map={ORG_STATUS} value={sc.status} /></div>
            {sc.status === 'pending' && <Alert kind="info">طلبك قيد المراجعة. سيصلك إشعار عند الموافقة.</Alert>}
            {sc.status === 'active' && (
              <>
                <div className="row between"><h3>الصفوف</h3><button className="btn ghost sm" onClick={() => setRoom({ school: sc.id })}>+ صف</button></div>
                {sc.classrooms.length === 0 ? <p className="muted">لا توجد صفوف بعد.</p> : <div className="rows panel flush">{sc.classrooms.map((c) => (
                  <div key={c.id} className="row"><div className="grow"><b>{c.name}</b>{c.grade && <span className="muted small"> · {c.grade}</span>}</div>
                    <Link className="btn sm" to={`/stories/new`}>قصة جديدة</Link><button className="btn sm ghost" onClick={() => setStories({ id: c.id, name: c.name })}>القصص</button>
                    <button className="btn sm ghost" onClick={async () => { if (await confirm(`سيُحذف صف «${c.name}».`, 'حذف')) { await api.del(`/classrooms/${c.id}`); s.reload(); } }}>حذف</button></div>
                ))}</div>}
              </>
            )}
          </section>
        ))}</div>
      )}</Load>
      {form && <SchoolForm onClose={() => setForm(false)} onSaved={() => { setForm(false); s.reload(); toast('أُرسل طلب التسجيل'); }} />}
      {room && <Modal title="إضافة صف" onClose={() => setRoom(null)}><form className="stack" onSubmit={addRoom}><Field label="اسم الصف"><input className="input" value={roomName} onChange={(e) => setRoomName(e.target.value)} required maxLength={80} /></Field><Field label="المرحلة (اختياري)"><input className="input" value={roomGrade} onChange={(e) => setRoomGrade(e.target.value)} maxLength={30} /></Field><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn primary">إضافة</button></div></form></Modal>}
      {stories && <ClassroomStories classId={stories.id} name={stories.name} onClose={() => setStories(null)} />}
    </>
  );
}
