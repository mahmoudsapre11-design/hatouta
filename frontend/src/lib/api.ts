import type { Meta, User } from './types';

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';
const KEY = 'hb_session';

export interface StoredSession { accessToken: string; refreshToken: string; user: User }

export const session = {
  get(): StoredSession | null {
    try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
  },
  set(s: StoredSession) { localStorage.setItem(KEY, JSON.stringify(s)); },
  clear() { localStorage.removeItem(KEY); },
};

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: string[]) { super(message); }
}

/** The API speaks English; this is what the user reads. */
const AR: Record<string, string> = {
  'Invalid email or password': 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
  'Email is already registered': 'هذا البريد مسجّل مسبقاً',
  'Your account has been banned': 'تم إيقاف حسابك. تواصل مع الدعم',
  'You have no story credits left. Buy a story, a subscription or redeem a gift card.': 'لا يوجد لديك رصيد قصص. اشترِ قصة أو اشتراكاً أو استخدم بطاقة هدية.',
  'You do not have permission to perform this action': 'ليس لديك صلاحية لهذا الإجراء',
  'Session has ended. Please log in again.': 'انتهت الجلسة. سجّل الدخول من جديد',
  'Validation failed': 'بعض الحقول غير صحيحة',
};
const BY_STATUS: Record<number, string> = {
  401: 'يلزم تسجيل الدخول', 403: 'ليس لديك صلاحية', 404: 'لم نجد ما تبحث عنه', 409: 'تعذّر تنفيذ الطلب بسبب تعارض في الحالة',
  429: 'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة', 500: 'حدث خطأ من جهتنا. أعد المحاولة بعد قليل',
};
export const errorText = (e: unknown): string => {
  if (e instanceof ApiError) return AR[e.message] ?? (e.status >= 500 || e.status === 429 ? BY_STATUS[e.status] : e.message) ?? 'حدث خطأ';
  return 'تعذّر الاتصال بالخادم. تأكد أن الـ API يعمل على المنفذ 3000';
};
export const errorDetails = (e: unknown): string[] => (e instanceof ApiError && e.details ? e.details : []);

let onLogout: (() => void) | null = null;
export const setLogoutHandler = (fn: () => void) => { onLogout = fn; };

let refreshing: Promise<boolean> | null = null;
function refresh(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const s = session.get();
    if (!s) return false;
    try {
      const r = await fetch(BASE + '/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: s.refreshToken }) });
      if (!r.ok) return false;
      const j = await r.json();
      session.set({ ...s, accessToken: j.data.accessToken, refreshToken: j.data.refreshToken });
      return true;
    } catch { return false; }
  })().finally(() => { refreshing = null; });
  return refreshing;
}

interface Opts { auth?: boolean }
async function send(path: string, init: RequestInit, opts: Opts = {}, retry = true): Promise<Response> {
  const headers = new Headers(init.headers);
  const s = session.get();
  if (opts.auth !== false && s) headers.set('Authorization', 'Bearer ' + s.accessToken);
  const res = await fetch(BASE + path, { ...init, headers });
  if (res.status === 401 && opts.auth !== false && retry && s) {
    if (await refresh()) return send(path, init, opts, false);
    session.clear();
    onLogout?.();
  }
  return res;
}

async function parse<T>(res: Response): Promise<{ data: T; meta?: Meta }> {
  let j: any = null;
  try { j = await res.json(); } catch { /* not JSON */ }
  if (!res.ok) throw new ApiError(res.status, j?.message ?? `Error ${res.status}`, j?.details);
  return { data: j?.data as T, meta: j?.meta };
}

const qs = (q?: Record<string, unknown>) => {
  const p = new URLSearchParams();
  Object.entries(q ?? {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, String(v)); });
  const s = p.toString();
  return s ? '?' + s : '';
};
const json = (method: string, body?: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  async get<T>(path: string, query?: Record<string, unknown>, o?: Opts): Promise<T> { return (await parse<T>(await send(path + qs(query), {}, o))).data; },
  async page<T>(path: string, query?: Record<string, unknown>): Promise<{ data: T[]; meta: Meta }> {
    const r = await parse<T[]>(await send(path + qs(query), {}));
    return { data: r.data ?? [], meta: r.meta ?? { total: r.data?.length ?? 0, page: 1, limit: 10, totalPages: 1 } };
  },
  async post<T = unknown>(path: string, body?: unknown, o?: Opts): Promise<T> { return (await parse<T>(await send(path, json('POST', body ?? {}), o))).data; },
  async patch<T = unknown>(path: string, body?: unknown): Promise<T> { return (await parse<T>(await send(path, json('PATCH', body ?? {})))).data; },
  async del<T = unknown>(path: string, query?: Record<string, unknown>): Promise<T> { return (await parse<T>(await send(path + qs(query), { method: 'DELETE' }))).data; },
  async upload<T = unknown>(path: string, form: FormData): Promise<T> { return (await parse<T>(await send(path, { method: 'POST', body: form }))).data; },
  /** Private files (audio, covers) need the Authorization header, so they are fetched and played from a blob URL. */
  async blobUrl(path: string, o?: Opts): Promise<string> {
    const res = await send(path, {}, o);
    if (!res.ok) throw new ApiError(res.status, 'تعذّر تحميل الملف');
    return URL.createObjectURL(await res.blob());
  },
  async text(path: string): Promise<string> {
    const res = await send(path, {});
    if (!res.ok) throw new ApiError(res.status, 'تعذّر تحميل الملف');
    return res.text();
  },
  publicUrl: (path: string) => BASE + path,
};
