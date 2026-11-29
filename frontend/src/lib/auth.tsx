import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, session, setLogoutHandler } from './api';
import type { Role, User } from './types';

interface Ctx {
  user: User | null;
  login(email: string, password: string): Promise<User>;
  register(input: { name: string; email: string; password: string; role: 'parent' | 'school_admin' }): Promise<User>;
  logout(): Promise<void>;
  setUser(u: User): void;
}
const AuthCtx = createContext<Ctx>(null as unknown as Ctx);
export const useAuth = () => useContext(AuthCtx);

interface AuthReply { user: User; accessToken: string; refreshToken: string }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(() => session.get()?.user ?? null);

  const store = (r: AuthReply) => { session.set({ accessToken: r.accessToken, refreshToken: r.refreshToken, user: r.user }); setUserState(r.user); return r.user; };
  const setUser = useCallback((u: User) => { const s = session.get(); if (s) session.set({ ...s, user: u }); setUserState(u); }, []);

  useEffect(() => { setLogoutHandler(() => setUserState(null)); }, []);
  // keep the stored profile fresh (role changes, renamed account)
  useEffect(() => { if (session.get()) api.get<User>('/users/me').then(setUser).catch(() => undefined); }, [setUser]);

  const value = useMemo<Ctx>(() => ({
    user,
    setUser,
    login: async (email, password) => store(await api.post<AuthReply>('/auth/login', { email, password, deviceName: navigator.userAgent.includes('Mobile') ? 'متصفح الجوال' : 'متصفح الحاسوب' }, { auth: false })),
    register: async (input) => store(await api.post<AuthReply>('/auth/register', { ...input, locale: 'ar' }, { auth: false })),
    logout: async () => { try { await api.post('/auth/logout'); } catch { /* already gone */ } session.clear(); setUserState(null); },
  }), [user, setUser]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const isStaff = (r?: Role) => r === 'editor' || r === 'narrator' || r === 'admin';
export const homeFor = (r?: Role) => (r === 'admin' ? '/admin' : r === 'editor' || r === 'narrator' ? '/studio' : r === 'school_admin' ? '/school' : '/home');
