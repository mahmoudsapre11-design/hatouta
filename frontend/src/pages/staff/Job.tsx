import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { REQUEST_STATUS, dateTime } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import { Alert, Badge, ErrorBox, Field, Load, PageHead, useAction, useFeedback } from '../../lib/ui';

interface Review { stage: string; verdict: string; note: string | null; createdAt: string }
interface JobData { id: number; status: string; durationMinutes: number; locale: string; submittedAt: string | null; template: { id: number; title: string }; narrator: { id: number; displayName: string }; story: { id: number; status: string } | null; fields: Record<string, unknown> | null; dedication: string | null; scriptText: string | null; music: { name: string } | null; reviews: Review[] }
const FIELD_LABEL: Record<string, string> = { child_name: 'اسم الطفل', friend_name: 'الصديق', pet_name: 'الحيوان', pet_type: 'نوعه', city: 'المدينة', interest: 'الاهتمام', gender: 'الجنس', age: 'العمر' };

function Script({ job, canEdit, reload }: { job: JobData; canEdit: boolean; reload(): void }) {
  const a = useAction();
  const { toast } = useFeedback();
  const [text, setText] = useState(job.scriptText ?? '');
  const [note, setNote] = useState('');
  const dirty = text !== (job.scriptText ?? '');
  const save = async () => { if ((await a.run(() => api.patch(`/production/requests/${job.id}/script`, { scriptText: text }))) !== undefined) { toast('حُفظ النص'); reload(); } };
  const approve = async () => { if (dirty) await save(); if ((await a.run(() => api.post(`/production/requests/${job.id}/script/approve`, { note: note.trim() || undefined }))) !== undefined) { toast('اعتُمد النص وأُرسل للراوي'); reload(); } };
  return (
    <div className="panel stack">
      <h2>نص القصة</h2><ErrorBox error={a.error} />
      <textarea className="textarea" style={{ minHeight: 320, lineHeight: 2, fontSize: '1.05rem' }} value={text} onChange={(e) => setText(e.target.value)} readOnly={!canEdit} />
      {canEdit && <><Field label="ملاحظة للراوي (اختياري)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn ghost" disabled={!dirty || a.busy} onClick={save}>حفظ التعديل</button><button className="btn primary" disabled={a.busy || text.trim().length < 50} onClick={approve}>اعتماد النص</button></div></>}
    </div>
  );
}

function Recording({ job, reload }: { job: JobData; reload(): void }) {
  const a = useAction();
  const { toast } = useFeedback();
  const [file, setFile] = useState<File | null>(null);
  const [secs, setSecs] = useState(job.durationMinutes * 60);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const form = new FormData();
    form.append('file', file); form.append('durationSeconds', String(Math.round(secs)));
    if ((await a.run(() => api.upload(`/production/requests/${job.id}/audio`, form))) !== undefined) { toast('رُفع التسجيل وأُرسل للمراجعة'); reload(); }
  };
  return (
    <form className="panel stack" onSubmit={submit}>
      <h2>رفع التسجيل</h2><p className="muted small">ملف mp3 أو m4a أو wav. مدة الحكاية المطلوبة نحو {job.durationMinutes} دقيقة.</p><ErrorBox error={a.error} />
      <Field label="ملف الصوت"><input className="input" type="file" accept="audio/*" onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); if (f) { const au = new Audio(URL.createObjectURL(f)); au.onloadedmetadata = () => Number.isFinite(au.duration) && setSecs(au.duration); } }} required /></Field>
      <Field label="المدة بالثواني" hint="تُقرأ تلقائياً من الملف، ويمكنك تصحيحها"><input className="input ltr" type="number" min={10} max={3600} value={Math.round(secs)} onChange={(e) => setSecs(Number(e.target.value))} required /></Field>
      <div><button className="btn primary" disabled={a.busy || !file}>{a.busy ? 'جارٍ الرفع…' : 'رفع وإرسال للمراجعة'}</button></div>
    </form>
  );
}

function AudioReview({ job, isEditor, reload }: { job: JobData; isEditor: boolean; reload(): void }) {
  const a = useAction();
  const { toast } = useFeedback();
  const [src, setSrc] = useState('');
  const [note, setNote] = useState('');
  const [cover, setCover] = useState<File | null>(null);
  useEffect(() => { let u = ''; api.blobUrl(`/production/requests/${job.id}/audio`).then((x) => { u = x; setSrc(x); }).catch(() => undefined); return () => { if (u) URL.revokeObjectURL(u); }; }, [job.id]);
  const approve = async () => { if ((await a.run(() => api.post(`/production/requests/${job.id}/audio/approve`, { note: note.trim() || undefined }))) !== undefined) { toast('نُشرت القصة وأُبلغ ولي الأمر 🎉'); reload(); } };
  const reject = async () => { if ((await a.run(() => api.post(`/production/requests/${job.id}/audio/reject`, { note: note.trim() }))) !== undefined) { toast('أُعيدت للراوي مع ملاحظتك'); reload(); } };
  const upCover = async () => { if (!cover || !job.story) return; const f = new FormData(); f.append('file', cover); if ((await a.run(() => api.upload(`/production/stories/${job.story!.id}/cover`, f))) !== undefined) { toast('رُفع الغلاف'); setCover(null); } };
  return (
    <div className="panel stack">
      <h2>مراجعة الصوت</h2><ErrorBox error={a.error} />
      {src ? <audio controls src={src} style={{ width: '100%' }} /> : <p className="muted">جارٍ تحميل التسجيل…</p>}
      {isEditor && <>
        <Field label="ملاحظة" hint="مطلوبة عند الرفض: ما الذي يجب أن يعيده الراوي؟"><textarea className="textarea" style={{ minHeight: 80 }} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
        {job.story && <Field label="غلاف القصة (اختياري)"><div className="row"><input className="input" type="file" accept="image/*" onChange={(e) => setCover(e.target.files?.[0] ?? null)} /><button type="button" className="btn ghost" disabled={!cover || a.busy} onClick={upCover}>رفع</button></div></Field>}
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn danger" disabled={a.busy || note.trim().length < 3} onClick={reject}>رفض وإعادة</button><button className="btn primary" disabled={a.busy} onClick={approve}>اعتماد ونشر</button></div></>}
    </div>
  );
}

export default function Job() {
  const { id } = useParams();
  const { user } = useAuth();
  const s = useAsync(() => api.get<JobData>(`/production/requests/${Number(id)}`), [id]);
  useTitle(`عمل #${id}`);
  const isEditor = user?.role === 'editor' || user?.role === 'admin';

  return (
    <div className="stack l">
      <Link to="/studio" className="small">← الطابور</Link>
      <Load s={s}>{(j) => (
        <>
          <PageHead title={j.template.title} sub={`طلب #${j.id} · بصوت ${j.narrator.displayName} · ${j.durationMinutes} دقيقة · ${dateTime(j.submittedAt)}`}><Badge map={REQUEST_STATUS} value={j.status} /></PageHead>
          <div className="grid c2" style={{ alignItems: 'start' }}>
            <div className="stack">
              {j.status === 'script_review' && <Script job={j} canEdit={isEditor} reload={s.reload} />}
              {j.status === 'recording' && <>{user?.role === 'narrator' ? <Recording job={j} reload={s.reload} /> : <Alert kind="info">بانتظار تسجيل الراوي.</Alert>}<Script job={j} canEdit={false} reload={s.reload} /></>}
              {j.status === 'audio_review' && <AudioReview job={j} isEditor={isEditor} reload={s.reload} />}
              {j.status === 'ready' && <Alert kind="ok">نُشرت هذه القصة.</Alert>}
              {j.status === 'cancelled' && <Alert>أُلغي هذا الطلب.</Alert>}
            </div>
            <aside className="stack">
              <div className="panel stack s"><h3>بيانات التخصيص</h3>
                {Object.entries(j.fields ?? {}).filter(([k, v]) => v && k !== 'dedication').map(([k, v]) => <div key={k} className="row between small"><span className="muted">{FIELD_LABEL[k] ?? k}</span><b>{String(v)}</b></div>)}
                {j.dedication && <div className="small"><span className="muted">الإهداء:</span> <b>{j.dedication}</b></div>}
                {j.music && <div className="small"><span className="muted">الموسيقى:</span> <b>{j.music.name}</b></div>}</div>
              {j.reviews.length > 0 && <div className="panel stack s"><h3>سجل المراجعة</h3>{j.reviews.map((r, i) => <div key={i} className="small"><span className={'badge ' + (r.verdict === 'approved' ? 'lagoon' : 'berry')}>{r.verdict === 'approved' ? 'اعتماد' : 'رفض'}</span> {r.stage === 'script' ? 'النص' : 'الصوت'}{r.note && <div className="muted">{r.note}</div>}</div>)}</div>}
            </aside>
          </div>
        </>
      )}</Load>
    </div>
  );
}
