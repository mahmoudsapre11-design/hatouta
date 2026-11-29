import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, errorText } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ageOf, ageText } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Category, Child, Meta, Music, Narrator, School, Template } from '../../lib/types';
import { Alert, Empty, ErrorBox, Field, Load, PageHead, Spinner, useAction, useFeedback } from '../../lib/ui';

const STEPS = ['لمن القصة؟', 'اختر الحكاية', 'الراوي والموسيقى', 'اللمسات الأخيرة'];
interface Target { id: number; label: string; sub: string; child?: Child }

export default function NewStory() {
  useTitle('قصة جديدة');
  const { user } = useAuth();
  const isSchool = user?.role === 'school_admin';
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { toast } = useFeedback();
  const a = useAction();

  const base = useAsync(async () => {
    const [narrators, music, categories, targets] = await Promise.all([
      api.get<Narrator[]>('/narrators', undefined, { auth: false }), api.get<Music[]>('/music', undefined, { auth: false }), api.get<Category[]>('/categories', undefined, { auth: false }),
      isSchool
        ? api.get<School[]>('/schools/mine').then((ss) => ss.filter((s) => s.status === 'active').flatMap((s): Target[] => s.classrooms.map((c) => ({ id: c.id, label: c.name, sub: s.name }))))
        : api.get<Child[]>('/children').then((cs) => cs.map((c): Target => ({ id: c.id, label: c.name, sub: ageText(c.birthYear), child: c }))),
    ]);
    return { narrators, music, categories, targets };
  }, [isSchool]);

  const [step, setStep] = useState(1);
  const [who, setWho] = useState<Target | null>(null);
  const [cat, setCat] = useState<number | null>(null);
  const [tpl, setTpl] = useState<Template | null>(null);
  const [narrator, setNarrator] = useState<number | null>(null);
  const [music, setMusic] = useState<number | null>(null);
  const [minutes, setMinutes] = useState(8);
  const [x, setX] = useState({ friendName: '', petName: '', petType: '', city: '', interest: '', dedication: '' });
  const [noCredits, setNoCredits] = useState(false);

  // a link such as /stories/new?child=3 starts with that child chosen
  useEffect(() => {
    const id = Number(params.get('child'));
    const t = base.data?.targets.find((c) => c.id === id);
    if (t && !who) pickWho(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base.data]);

  const pickWho = (t: Target) => {
    setWho(t); setTpl(null);
    const c = t.child;
    if (c) setX({ friendName: c.bestFriendName ?? '', petName: c.petName ?? '', petType: c.petType ?? '', city: c.city ?? '', interest: c.interests[0]?.name ?? '', dedication: '' });
  };

  const tpls = useAsync(() => (step === 2 ? api.page<Template>('/templates', { categoryId: cat ?? undefined, age: who?.child ? Math.min(14, Math.max(0, ageOf(who.child.birthYear))) : undefined, limit: 50 }) : Promise.resolve(null)), [step, cat, who?.id]);

  const send = async (submit: boolean) => {
    setNoCredits(false);
    const text = (v: string) => v.trim() || undefined;
    const body = { ...(isSchool ? { classroomId: who!.id } : { childId: who!.id }), templateId: tpl!.id, narratorId: narrator!, musicId: music ?? undefined, durationMinutes: minutes,
      friendName: text(x.friendName), petName: text(x.petName), petType: text(x.petType), city: text(x.city), interest: text(x.interest), dedication: text(x.dedication), submit };
    const r = await a.run(() => api.post('/requests', body));
    if (r !== undefined) { toast(submit ? 'أُرسلت الحكاية إلى فريق الإنتاج 🎙️' : 'حُفظت كمسودة'); nav('/requests'); }
  };
  useEffect(() => { if (a.error && errorText(a.error).includes('رصيد')) setNoCredits(true); }, [a.error]);

  const ok = [!!who, !!tpl, !!narrator, true][step - 1];

  return (
    <>
      <PageHead title={isSchool ? 'قصة جديدة لصف' : 'قصة جديدة'} sub="أربع خطوات قصيرة، ثم نتولى نحن الباقي." />
      <div className="wizard-steps" aria-label="الخطوات">{STEPS.map((s, i) => <span key={s} className={i + 1 === step ? 'now' : i + 1 < step ? 'done' : ''}>{i + 1}. {s}</span>)}</div>
      <Load s={base}>{(d) => (
        <div className="panel stack">
          {step === 1 && (d.targets.length === 0
            ? <Empty icon={isSchool ? '🏫' : '🧒'} title={isSchool ? 'لا يوجد صف جاهز بعد' : 'أضف طفلاً أولاً'}><p>{isSchool ? 'يلزم صف في مدرسة تمت الموافقة عليها.' : 'القصة تُكتب انطلاقاً من ملف الطفل.'}</p><Link className="btn primary" to={isSchool ? '/school' : '/children'}>{isSchool ? 'إلى صفحة المدرسة' : 'إضافة طفل'}</Link></Empty>
            : <div className="grid c2">{d.targets.map((t) => <button key={t.id} className="pick" aria-pressed={who?.id === t.id} onClick={() => pickWho(t)}><b>{t.label}</b><div className="muted small">{t.sub}</div></button>)}</div>)}

          {step === 2 && (
            <>
              <div className="chips"><button className="chip" aria-pressed={cat === null} onClick={() => setCat(null)}>الكل</button>{d.categories.map((c) => <button key={c.id} className="chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</button>)}</div>
              {tpls.loading ? <Spinner /> : tpls.error ? <Alert>{tpls.error}</Alert> : (tpls.data as { data: Template[]; meta: Meta } | null)?.data.length === 0 ? <Empty icon="🔎" title="لا توجد حكايات مناسبة" /> : (
                <div className="grid c2">{(tpls.data as { data: Template[] } | null)?.data.map((t) => (
                  <button key={t.id} className="pick" aria-pressed={tpl?.id === t.id} onClick={() => { setTpl(t); setMinutes(Math.min(30, Math.max(1, t.durationMin))); }}>
                    <b>{t.title}</b><div className="muted small">{t.summary}</div><div className="row" style={{ marginTop: '.5rem' }}><span className="badge ink">{t.category?.name}</span><span className="badge gray">{t.ageMin}–{t.ageMax} سنوات</span><span className="badge gray">{t.durationMin} د</span></div>
                  </button>))}</div>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <div className="field"><span className="label">من يروي الحكاية؟</span>
                <div className="grid c2">{d.narrators.map((n) => (
                  <div key={n.id} className="pick" role="button" tabIndex={0} aria-pressed={narrator === n.id} onClick={() => setNarrator(n.id)} onKeyDown={(e) => e.key === 'Enter' && setNarrator(n.id)}>
                    <div className="row between"><b>{n.displayName}</b>{n.ratingCount > 0 && <span className="small">⭐ {(n.ratingSum / n.ratingCount).toFixed(1)}</span>}</div>
                    <div className="muted small">{[n.dialect, n.bio].filter(Boolean).join(' · ')}</div>
                    {n.samplePath && <audio controls preload="none" src={api.publicUrl(n.samplePath)} style={{ width: '100%', marginTop: '.5rem' }} onClick={(e) => e.stopPropagation()} />}
                  </div>))}</div>
              </div>
              <div className="grid c2">
                <Field label="موسيقى خلفية"><select className="select" value={music ?? ''} onChange={(e) => setMusic(e.target.value ? Number(e.target.value) : null)}><option value="">بدون موسيقى</option>{d.music.map((m) => <option key={m.id} value={m.id}>{m.name} — {m.mood}</option>)}</select></Field>
                <Field label={`مدة القصة: ${minutes} دقيقة`}><input type="range" min={1} max={30} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} style={{ accentColor: 'var(--ink)' }} /></Field>
              </div>
            </>
          )}

          {step === 4 && tpl && who && (
            <>
              <p className="muted">هذه اللمسات تجعل القصة تشبه {isSchool ? 'الصف' : who.label}. عبّأنا ما نعرفه من الملف، عدّل ما تشاء.</p>
              <div className="grid c2">
                <Field label="اسم الصديق"><input className="input" value={x.friendName} onChange={(e) => setX({ ...x, friendName: e.target.value })} maxLength={40} /></Field>
                <Field label="المدينة"><input className="input" value={x.city} onChange={(e) => setX({ ...x, city: e.target.value })} maxLength={60} /></Field>
                <Field label="الحيوان الأليف"><input className="input" value={x.petName} onChange={(e) => setX({ ...x, petName: e.target.value })} maxLength={40} /></Field>
                <Field label="نوعه"><input className="input" value={x.petType} onChange={(e) => setX({ ...x, petType: e.target.value })} maxLength={30} /></Field>
                <Field label="اهتمام يدخل في الحكاية"><input className="input" value={x.interest} onChange={(e) => setX({ ...x, interest: e.target.value })} maxLength={40} /></Field>
              </div>
              <Field label="إهداء (اختياري)" hint="يُقرأ في بداية القصة، مثلاً: إلى ليلى، بحب من جدتها"><textarea className="textarea" value={x.dedication} onChange={(e) => setX({ ...x, dedication: e.target.value })} maxLength={300} /></Field>
              <div className="panel" style={{ background: 'var(--mist)' }}><b>الملخص:</b> «{tpl.title}» لـ {who.label}، {minutes} دقيقة، بصوت {d.narrators.find((n) => n.id === narrator)?.displayName}.<div className="muted small">الإرسال يستهلك قصة واحدة من رصيدك. المسودة لا تستهلك شيئاً.</div></div>
              <ErrorBox error={a.error} />
              {noCredits && <Alert kind="info">لا يوجد رصيد كافٍ. <Link to="/shop">اشترِ قصة أو اشتراكاً</Link> ثم عد وأرسل مسودتك من صفحة «طلباتي».</Alert>}
            </>
          )}

          <div className="row between" style={{ marginTop: '.5rem' }}>
            <button className="btn ghost" disabled={step === 1} onClick={() => setStep(step - 1)}>السابق</button>
            {step < 4 ? <button className="btn" disabled={!ok} onClick={() => setStep(step + 1)}>التالي</button> : (
              <div className="row wrap"><button className="btn ghost" disabled={a.busy} onClick={() => send(false)}>حفظ كمسودة</button><button className="btn primary" disabled={a.busy} onClick={() => send(true)}>{a.busy ? 'جارٍ الإرسال…' : 'أرسل للإنتاج'}</button></div>
            )}
          </div>
        </div>
      )}</Load>
    </>
  );
}
