import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ROLE_LABEL } from '../lib/format';
import type { Role } from '../lib/types';

export const Logo = () => (
  <svg viewBox="0 0 64 64" aria-hidden><rect width="64" height="64" rx="16" fill="#ffc83d" /><path d="M40 12a22 22 0 1 0 12 30A18 18 0 0 1 40 12z" fill="#1f2347" /><circle cx="46" cy="18" r="2.5" fill="#1f2347" /><circle cx="52" cy="28" r="1.6" fill="#1f2347" /></svg>
);

type Item = { to: string; label: string; icon: string; end?: boolean; bell?: boolean } | 'sep';
const COMMON: Item[] = ['sep', { to: '/notifications', label: 'الإشعارات', icon: '🔔', bell: true }, { to: '/account', label: 'حسابي', icon: '⚙️' }];
const NAV: Record<Role, Item[]> = {
  parent: [
    { to: '/home', label: 'الرئيسية', icon: '🏠' }, { to: '/stories/new', label: 'قصة جديدة', icon: '✨' }, { to: '/stories', label: 'مكتبتي', icon: '📚', end: true },
    { to: '/requests', label: 'طلباتي', icon: '🧾' }, { to: '/children', label: 'أطفالي', icon: '🧒' }, 'sep',
    { to: '/shop', label: 'المتجر', icon: '🛍️' }, { to: '/subscriptions', label: 'الاشتراكات', icon: '🔁' }, { to: '/gifts', label: 'الهدايا', icon: '🎁' }, { to: '/cards', label: 'البطاقات المطبوعة', icon: '🖨️' }, ...COMMON,
  ],
  school_admin: [
    { to: '/school', label: 'مدرستي', icon: '🏫' }, { to: '/stories/new', label: 'قصة لصف', icon: '✨' }, { to: '/stories', label: 'المكتبة', icon: '📚', end: true },
    { to: '/requests', label: 'الطلبات', icon: '🧾' }, 'sep', { to: '/shop', label: 'المتجر', icon: '🛍️' }, { to: '/cards', label: 'البطاقات المطبوعة', icon: '🖨️' }, ...COMMON,
  ],
  editor: [{ to: '/studio', label: 'طابور الإنتاج', icon: '🎙️' }, ...COMMON],
  narrator: [{ to: '/studio', label: 'تسجيلاتي', icon: '🎙️' }, ...COMMON],
  admin: [
    { to: '/admin', label: 'لوحة الإدارة', icon: '📊', end: true }, { to: '/studio', label: 'طابور الإنتاج', icon: '🎙️' }, { to: '/admin/users', label: 'المستخدمون', icon: '👥' },
    { to: '/admin/schools', label: 'المدارس', icon: '🏫' }, { to: '/admin/print', label: 'طابور الطباعة', icon: '🖨️' }, { to: '/admin/plans', label: 'الباقات', icon: '💳' }, ...COMMON,
  ],
};

export default function Shell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    let live = true;
    const tick = () => api.get<{ unreadCount: number }>('/notifications/unread-count').then((r) => live && setUnread(r.unreadCount)).catch(() => undefined);
    tick();
    const t = setInterval(tick, 45000);
    return () => { live = false; clearInterval(t); };
  }, [loc.pathname]);

  if (!user) return null;
  return (
    <div className="shell">
      <header className="topbar">
        <NavLink to="/" className="brand"><Logo />حكاية باسمك</NavLink>
        <button onClick={() => setOpen(true)} aria-label="القائمة">☰</button>
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={'side' + (open ? ' open' : '')}>
        <NavLink to="/" className="brand"><Logo />حكاية باسمك</NavLink>
        <nav className="nav" aria-label="القائمة الرئيسية">
          {NAV[user.role].map((it, i) => it === 'sep' ? <div key={i} className="sep" /> : (
            <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span className="ico" aria-hidden>{it.icon}</span>{it.label}{it.bell && unread > 0 && <span className="count">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="who">
          <b>{user.name}</b><span>{ROLE_LABEL[user.role]}</span>
          <div><button className="btn sm ghost" style={{ color: '#fff', borderColor: 'var(--ink-3)' }} onClick={async () => { await logout(); nav('/login'); }}>تسجيل الخروج</button></div>
        </div>
      </aside>
      <main className="main"><Outlet /></main>
    </div>
  );
}
