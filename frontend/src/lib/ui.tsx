import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, errorDetails, errorText } from './api';
import type { Tone } from './format';
import type { Meta } from './types';

/* ---------- toasts + confirm dialog ---------- */
interface Feedback { toast(msg: string, kind?: 'ok' | 'err'): void; confirm(msg: string, okLabel?: string): Promise<boolean> }
const FeedbackCtx = createContext<Feedback>(null as unknown as Feedback);
export const useFeedback = () => useContext(FeedbackCtx);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: string }[]>([]);
  const [ask, setAsk] = useState<{ msg: string; ok: string; done(v: boolean): void } | null>(null);
  const toast = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  const confirm = useCallback((msg: string, ok = 'تأكيد') => new Promise<boolean>((done) => setAsk({ msg, ok, done })), []);
  return (
    <FeedbackCtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" aria-live="polite">{toasts.map((t) => <div key={t.id} className={'toast ' + (t.kind === 'err' ? 'err' : '')}>{t.msg}</div>)}</div>
      {ask && (
        <Modal title="هل أنت متأكد؟" onClose={() => { ask.done(false); setAsk(null); }}>
          <p>{ask.msg}</p>
          <div className="row" style={{ marginTop: '1.5rem', justifyContent: 'flex-end' }}>
            <button className="btn ghost" onClick={() => { ask.done(false); setAsk(null); }}>تراجع</button>
            <button className="btn danger" onClick={() => { ask.done(true); setAsk(null); }}>{ask.ok}</button>
          </div>
        </Modal>
      )}
    </FeedbackCtx.Provider>
  );
}

/* ---------- small pieces ---------- */
export const Spinner = () => <div className="spinner" role="status" aria-label="جارٍ التحميل" />;

export function Alert({ kind = 'err', children }: { kind?: 'err' | 'ok' | 'info'; children: ReactNode }) {
  return <div className={'alert ' + kind} role={kind === 'err' ? 'alert' : 'status'}>{children}</div>;
}

/** Shows what an API error says, with the per-field problems listed underneath. */
export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  const details = errorDetails(error);
  return <Alert>{errorText(error)}{details.length > 0 && <ul style={{ margin: '.4rem 0 0', paddingInlineStart: '1.2rem' }}>{details.map((d) => <li key={d} className="ltr">{d}</li>)}</ul>}</Alert>;
}

export function Badge({ map, value }: { map: Record<string, [string, Tone]>; value: string }) {
  const [label, tone] = map[value] ?? [value, 'gray' as Tone];
  return <span className={'badge ' + tone}>{label}</span>;
}

export function Empty({ icon = '🌙', title, children }: { icon?: string; title: string; children?: ReactNode }) {
  return <div className="empty"><span className="big" aria-hidden>{icon}</span><h3>{title}</h3>{children && <div className="stack s" style={{ alignItems: 'center', marginTop: '.75rem' }}>{children}</div>}</div>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return <div className="page-head"><div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>{children && <div className="row wrap">{children}</div>}</div>;
}

export function Field({ label, hint, children, error }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return <div className={'field' + (error ? ' bad' : '')}><label>{label}</label>{children}{error ? <span className="hint" style={{ color: 'var(--berry-d)' }}>{error}</span> : hint && <span className="hint">{hint}</span>}</div>;
}

/** Wraps the three states of a request: loading, failed (with retry) and done. */
export function Load<T>({ s, children }: { s: { data: T | null; error: string; loading: boolean; reload(): void }; children: (d: T) => ReactNode }) {
  if (s.loading && !s.data) return <Spinner />;
  if (s.error) return <div className="stack"><Alert>{s.error}</Alert><div><button className="btn ghost sm" onClick={s.reload}>أعد المحاولة</button></div></div>;
  return <>{s.data !== null && children(s.data)}</>;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose(): void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="row between" style={{ marginBottom: '1.25rem' }}><h2>{title}</h2><button className="link" onClick={onClose} aria-label="إغلاق">✕</button></div>
        {children}
      </div>
    </div>
  );
}

export function Pager({ meta, onPage }: { meta?: Meta; onPage(p: number): void }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="pager">
      <button className="btn ghost sm" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>السابق</button>
      <span className="muted small">صفحة {meta.page} من {meta.totalPages}</span>
      <button className="btn ghost sm" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>التالي</button>
    </div>
  );
}

export const Stat = ({ value, label, hot }: { value: ReactNode; label: string; hot?: boolean }) => <div className={'stat' + (hot ? ' hot' : '')}><b>{value}</b><span>{label}</span></div>;

/** Submit helper: runs `fn`, shows errors, and tells the caller when it is busy. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true); setError(null);
    try { return await fn(); } catch (e) { setError(e); return undefined; } finally { setBusy(false); }
  }, []);
  return { busy, error, run, clear: () => setError(null) };
}

/* ---------- covers ---------- */
const SKIES = [['#3d4388', '#1f2347'], ['#2bb3a3', '#1f2347'], ['#e4577a', '#3d4388'], ['#ffc83d', '#e4577a'], ['#6b7bd6', '#1f2347']];
export function CoverArt({ seed, label }: { seed: number; label?: string }) {
  const [a, b] = SKIES[seed % SKIES.length];
  const id = `g${seed}`;
  return (
    <svg className="cover" viewBox="0 0 200 200" role="img" aria-label={label ?? 'غلاف القصة'}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
      <rect width="200" height="200" fill={`url(#${id})`} />
      <path d="M128 34a46 46 0 1 0 26 62A38 38 0 0 1 128 34z" fill="#ffc83d" opacity=".95" />
      {[[40, 50, 3], [70, 120, 2], [160, 150, 3], [30, 160, 2], [150, 30, 2]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity=".85" />)}
    </svg>
  );
}

/** A private image (needs the Authorization header): fetched once and shown from a blob URL. */
export function AuthImage({ path, seed, label }: { path: string | null; seed: number; label?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    let url = '';
    let live = true;
    api.blobUrl(path).then((u) => { url = u; if (live) setSrc(u); }).catch(() => undefined);
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [path]);
  return src ? <img className="cover" src={src} alt={label ?? 'غلاف القصة'} /> : <CoverArt seed={seed} label={label} />;
}
