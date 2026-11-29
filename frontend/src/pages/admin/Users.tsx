import { useState, type FormEvent } from 'react';
import { api, errorText } from '../../lib/api';
import { ROLE_LABEL, date } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Meta, User } from '../../lib/types';
import { ErrorBox, Field, Load, Modal, PageHead, Pager, useAction, useFeedback } from '../../lib/ui';

function StaffForm({ onClose, onSaved }: { onClose(): void; onSaved(): void }) {
  const a = useAction();
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'narrator', displayName: '', dialect: '', bio: '' });
  const set = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { name: f.name.trim(), email: f.email.trim(), password: f.password, role: f.role, ...(f.role === 'narrator' ? { displayName: f.displayName.trim() || f.name.trim(), dialect: f.dialect.trim() || undefined, bio: f.bio.trim() || undefined } : {}) };
    if ((await a.run(() => api.post('/admin/staff', body))) !== undefined) onSaved();
  };
  return (
    <Modal title="إضافة موظف" onClose={onClose}>
      <form className="stack" onSubmit={submit}><ErrorBox error={a.error} />
        <Field label="الدور"><select className="select" {...set('role')}><option value="narrator">راوٍ</option><option value="editor">محرر</option></select></Field>
        <div className="grid c2"><Field label="الاسم"><input className="input" {...set('name')} required /></Field><Field label="البريد"><input className="input ltr" type="email" {...set('email')} required /></Field></div>
        <Field label="كلمة مرور مؤقتة" hint="8 أحرف على الأقل، فيها حرف ورقم"><input className="input ltr" type="text" {...set('password')} required minLength={8} /></Field>
        {f.role === 'narrator' && <><div className="grid c2"><Field label="الاسم الظاهر للأهالي"><input className="input" {...set('displayName')} /></Field><Field label="اللهجة"><input className="input" {...set('dialect')} /></Field></div><Field label="نبذة"><input className="input" {...set('bio')} maxLength={300} /></Field></>}
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn ghost" onClick={onClose}>إلغاء</button><button className="btn primary" disabled={a.busy}>إنشاء</button></div>
      </form>
    </Modal>
  );
}

export default function Users() {
  useTitle('المستخدمون');
  const { toast, confirm } = useFeedback();
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(false);
  const s = useAsync(() => api.page<User>('/admin/users', { role: role || undefined, search: q || undefined, page, limit: 15 }), [role, q, page]);

  const toggle = async (u: User) => {
    if (!u.isBanned && !(await confirm(`سيُوقف حساب ${u.name} وتنتهي كل جلساته فوراً.`, 'إيقاف الحساب'))) return;
    try { await api.post(`/admin/users/${u.id}/${u.isBanned ? 'unban' : 'ban'}`); toast(u.isBanned ? 'رُفع الإيقاف' : 'أُوقف الحساب'); s.reload(); } catch (e) { toast(errorText(e), 'err'); }
  };

  return (
    <>
      <PageHead title="المستخدمون"><button className="btn primary" onClick={() => setForm(true)}>+ إضافة موظف</button></PageHead>
      <form className="row wrap" style={{ marginBottom: '1rem' }} onSubmit={(e) => { e.preventDefault(); setQ(search.trim()); setPage(1); }}>
        <input className="input" style={{ maxWidth: 280 }} placeholder="بحث بالاسم أو البريد" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="select" style={{ width: 'auto' }} value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="الدور"><option value="">كل الأدوار</option>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn ghost">بحث</button>
      </form>
      <Load s={s}>{(r: { data: User[]; meta: Meta }) => (
        <div className="panel flush"><div className="tbl-wrap"><table className="tbl"><thead><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>انضم</th><th>الحالة</th><th /></tr></thead><tbody>{r.data.map((u) => (
          <tr key={u.id}><td><b>{u.name}</b></td><td className="ltr">{u.email}</td><td>{ROLE_LABEL[u.role]}</td><td className="small">{date(u.createdAt)}</td><td>{u.isBanned ? <span className="badge berry">موقوف</span> : <span className="badge lagoon">فعّال</span>}</td><td>{u.role !== 'admin' && <button className="btn sm ghost" onClick={() => toggle(u)}>{u.isBanned ? 'رفع الإيقاف' : 'إيقاف'}</button>}</td></tr>
        ))}</tbody></table></div><Pager meta={r.meta} onPage={setPage} /></div>
      )}</Load>
      {form && <StaffForm onClose={() => setForm(false)} onSaved={() => { setForm(false); toast('أُنشئ الحساب'); s.reload(); }} />}
    </>
  );
}
