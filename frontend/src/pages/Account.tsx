import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { dateTime, ROLE_LABEL } from '../lib/format';
import { useAsync, useTitle } from '../lib/hooks';
import type { DeviceSession, User } from '../lib/types';
import { ErrorBox, Field, Load, PageHead, useAction, useFeedback } from '../lib/ui';

export default function Account() {
  useTitle('حسابي');
  const { user, setUser, logout } = useAuth();
  const nav = useNavigate();
  const { toast, confirm } = useFeedback();
  const profile = useAction();
  const pw = useAction();
  const [f, setF] = useState({ name: user?.name ?? '', phone: user?.phone ?? '' });
  const [p, setP] = useState({ currentPassword: '', newPassword: '' });
  const sessions = useAsync(() => api.get<DeviceSession[]>('/auth/sessions'), []);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const u = await profile.run(() => api.patch<User>('/users/me', { name: f.name.trim(), phone: f.phone.trim() || undefined }));
    if (u) { setUser(u); toast('تم حفظ بياناتك'); }
  };
  const changePw = async (e: FormEvent) => {
    e.preventDefault();
    if ((await pw.run(() => api.post('/auth/change-password', p))) !== undefined) { setP({ currentPassword: '', newPassword: '' }); toast('تم تغيير كلمة المرور وسُجّل خروج باقي الأجهزة'); sessions.reload(); }
  };
  const logoutDevice = async (s: DeviceSession) => {
    if (!(await confirm(s.current ? 'سيتم تسجيل خروجك من هذا الجهاز.' : 'سيتم تسجيل الخروج من هذا الجهاز.', 'تسجيل الخروج'))) return;
    await api.del(`/auth/sessions/${s.id}`);
    if (s.current) { await logout(); nav('/login'); } else sessions.reload();
  };
  const logoutAll = async () => { if (await confirm('سيتم تسجيل خروجك من كل الأجهزة، بما فيها هذا الجهاز.', 'خروج من الكل')) { await api.post('/auth/logout-all'); await logout(); nav('/login'); } };

  return (
    <>
      <PageHead title="حسابي" sub={`${user?.email} · ${user ? ROLE_LABEL[user.role] : ''}`} />
      <div className="grid c2" style={{ alignItems: 'start' }}>
        <form className="panel stack" onSubmit={saveProfile}>
          <h2>بياناتي</h2><ErrorBox error={profile.error} />
          <Field label="الاسم"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} /></Field>
          <Field label="الهاتف (اختياري)"><input className="input ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <div><button className="btn" disabled={profile.busy}>حفظ</button></div>
        </form>
        <form className="panel stack" onSubmit={changePw}>
          <h2>كلمة المرور</h2><ErrorBox error={pw.error} />
          <Field label="الحالية"><input className="input ltr" type="password" autoComplete="current-password" value={p.currentPassword} onChange={(e) => setP({ ...p, currentPassword: e.target.value })} required /></Field>
          <Field label="الجديدة" hint="8 أحرف على الأقل، وفيها حرف ورقم. سيُسجَّل خروجك من باقي الأجهزة"><input className="input ltr" type="password" autoComplete="new-password" value={p.newPassword} onChange={(e) => setP({ ...p, newPassword: e.target.value })} required minLength={8} /></Field>
          <div><button className="btn" disabled={pw.busy}>تغيير</button></div>
        </form>
      </div>
      <div className="panel flush" style={{ marginTop: '1.5rem' }}>
        <div className="row between" style={{ padding: '1.25rem 1.5rem' }}><div><h2>الأجهزة المتصلة</h2><p className="muted small">إن لم تعرف جهازاً في القائمة فسجّل خروجه فوراً.</p></div><button className="btn ghost sm" onClick={logoutAll}>خروج من كل الأجهزة</button></div>
        <Load s={sessions}>{(rows) => <div className="rows" style={{ borderTop: '1px solid var(--line)' }}>{rows.map((s) => (
          <div key={s.id} className="row wrap"><div className="grow"><b>{s.device ?? 'جهاز غير معروف'}</b> {s.current && <span className="badge lagoon">هذا الجهاز</span>}<div className="muted small ltr">{s.ip} · آخر نشاط {dateTime(s.lastActiveAt)}</div></div><button className="btn ghost sm" onClick={() => logoutDevice(s)}>تسجيل الخروج</button></div>
        ))}</div>}</Load>
      </div>
    </>
  );
}
