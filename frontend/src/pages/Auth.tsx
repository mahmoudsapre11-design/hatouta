import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { homeFor, useAuth } from '../lib/auth';
import { useTitle } from '../lib/hooks';
import { Alert, ErrorBox, Field, useAction } from '../lib/ui';
import { Logo } from '../layout/Shell';

/** The left side of the login screen is the product in one sentence: type a name, see the story open with it. */
function Sky() {
  const [name, setName] = useState('ليلى');
  const [girl, setGirl] = useState(true);
  const n = name.trim() || (girl ? 'بطلتنا' : 'بطلنا');
  return (
    <section className="auth-sky" aria-label="مثال على قصة">
      <div className="brand" style={{ padding: 0 }}><Logo />حكاية باسمك</div>
      <h1 style={{ color: '#fff', maxWidth: 520 }}>قصة صوتية يكون طفلك بطلها</h1>
      <p style={{ color: '#c9ccee', maxWidth: 480 }}>نكتب الحكاية باسم طفلك وصديقه وحيوانه الأليف، ويرويها بصوته راوٍ حقيقي. جرّب بنفسك:</p>
      <div className="preview stack s">
        <p>كان يا ما كان، {girl ? 'بطلة' : 'بطل'} صغير{girl ? 'ة' : ''} اسمه{girl ? 'ا' : ''} <mark>{n}</mark>، {girl ? 'تحب النجوم وتنام كل ليلة وهي تسمع حكاية جديدة…' : 'يحب النجوم وينام كل ليلة وهو يسمع حكاية جديدة…'}</p>
        <div className="row wrap">
          <input className="input" style={{ maxWidth: 220 }} value={name} onChange={(e) => setName(e.target.value)} maxLength={20} aria-label="اسم الطفل" placeholder="اسم طفلك" />
          <div className="chips" role="group" aria-label="الجنس">
            <button type="button" className="chip" aria-pressed={girl} onClick={() => setGirl(true)}>بنت</button>
            <button type="button" className="chip" aria-pressed={!girl} onClick={() => setGirl(false)}>ولد</button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return <div className="auth"><div className="auth-form">{children}</div><Sky /></div>;
}

export function Login() {
  useTitle('تسجيل الدخول');
  const { user, login } = useAuth();
  const nav = useNavigate();
  const a = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  const submit = async (e: FormEvent) => { e.preventDefault(); const u = await a.run(() => login(email.trim(), password)); if (u) nav(homeFor(u.role)); };
  return (
    <Frame>
      <div><h1>أهلاً بعودتك</h1><p className="muted">سجّل الدخول لتكمل حكاياتك.</p></div>
      <form className="stack" onSubmit={submit}>
        <ErrorBox error={a.error} />
        <Field label="البريد الإلكتروني"><input className="input ltr" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        <Field label="كلمة المرور"><input className="input ltr" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        <Link to="/forgot-password" className="small">نسيت كلمة المرور؟</Link>
        <button className="btn primary" disabled={a.busy}>{a.busy ? 'جارٍ الدخول…' : 'دخول'}</button>
      </form>
      <p className="muted">ليس لديك حساب؟ <Link to="/register">أنشئ حساباً</Link></p>
      {import.meta.env.DEV && <details className="small muted"><summary>حسابات التجربة (بعد تشغيل db:seed)</summary>
        <p className="ltr">parent@hekaya.local / Parent@12345<br />school@hekaya.local / School@12345<br />editor@hekaya.local / Editor@12345<br />narrator1@hekaya.local / Narrator@12345<br />admin@hekaya.local / Admin@12345</p></details>}
    </Frame>
  );
}

export function Register() {
  useTitle('إنشاء حساب');
  const { user, register } = useAuth();
  const nav = useNavigate();
  const a = useAction();
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'parent' as 'parent' | 'school_admin' });
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  const submit = async (e: FormEvent) => { e.preventDefault(); const u = await a.run(() => register({ ...f, name: f.name.trim(), email: f.email.trim() })); if (u) nav(homeFor(u.role)); };
  return (
    <Frame>
      <div><h1>أنشئ حسابك</h1><p className="muted">دقيقة واحدة وتبدأ أول قصة.</p></div>
      <form className="stack" onSubmit={submit}>
        <ErrorBox error={a.error} />
        <div className="chips" role="group" aria-label="نوع الحساب">
          <button type="button" className="chip" aria-pressed={f.role === 'parent'} onClick={() => setF({ ...f, role: 'parent' })}>ولي أمر</button>
          <button type="button" className="chip" aria-pressed={f.role === 'school_admin'} onClick={() => setF({ ...f, role: 'school_admin' })}>مدرسة أو حضانة</button>
        </div>
        <Field label="الاسم"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={80} /></Field>
        <Field label="البريد الإلكتروني"><input className="input ltr" type="email" autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></Field>
        <Field label="كلمة المرور" hint="8 أحرف على الأقل، وفيها حرف ورقم"><input className="input ltr" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={8} /></Field>
        <button className="btn primary" disabled={a.busy}>{a.busy ? 'جارٍ الإنشاء…' : 'إنشاء الحساب'}</button>
      </form>
      <p className="muted">لديك حساب؟ <Link to="/login">سجّل الدخول</Link></p>
    </Frame>
  );
}

export function Forgot() {
  useTitle('استعادة كلمة المرور');
  const a = useAction();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); if ((await a.run(() => api.post('/auth/forgot-password', { email: email.trim() }, { auth: false }))) !== undefined) setSent(true); };
  return (
    <Frame>
      <div><h1>استعادة كلمة المرور</h1><p className="muted">اكتب بريدك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.</p></div>
      {sent ? <Alert kind="ok">إذا كان البريد مسجّلاً لدينا فقد أرسلنا إليه الرابط. تحقق من صندوق الوارد والبريد غير الهام.</Alert> : (
        <form className="stack" onSubmit={submit}>
          <ErrorBox error={a.error} />
          <Field label="البريد الإلكتروني"><input className="input ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <button className="btn primary" disabled={a.busy}>{a.busy ? 'جارٍ الإرسال…' : 'أرسل الرابط'}</button>
        </form>
      )}
      <Link to="/login">العودة لتسجيل الدخول</Link>
    </Frame>
  );
}

export function Reset() {
  useTitle('كلمة مرور جديدة');
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const a = useAction();
  const [pw, setPw] = useState('');
  const [done, setDone] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); if ((await a.run(() => api.post('/auth/reset-password', { token, newPassword: pw }, { auth: false }))) !== undefined) setDone(true); };
  return (
    <Frame>
      <div><h1>كلمة مرور جديدة</h1></div>
      {!token ? <Alert>الرابط غير مكتمل. افتحه من رسالة البريد مرة أخرى.</Alert> : done ? <Alert kind="ok">تم تغيير كلمة المرور. سُجّل خروجك من كل الأجهزة، فادخل بكلمتك الجديدة.</Alert> : (
        <form className="stack" onSubmit={submit}>
          <ErrorBox error={a.error} />
          <Field label="كلمة المرور الجديدة" hint="8 أحرف على الأقل، وفيها حرف ورقم"><input className="input ltr" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} /></Field>
          <button className="btn primary" disabled={a.busy}>{a.busy ? 'جارٍ الحفظ…' : 'حفظ'}</button>
        </form>
      )}
      <Link to="/login">تسجيل الدخول</Link>
    </Frame>
  );
}
