import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { clock, date } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Story } from '../../lib/types';
import { Alert, AuthImage, Load, Spinner, useFeedback } from '../../lib/ui';

const R = 38;
const C = 2 * Math.PI * R;

function Player({ story }: { story: Story }) {
  const [src, setSrc] = useState('');
  const [err, setErr] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(story.durationSeconds);
  const el = useRef<HTMLAudioElement>(null);
  const heard = useRef(0);
  const last = useRef(0);

  useEffect(() => {
    let url = '';
    api.blobUrl(story.audioUrl).then((u) => { url = u; setSrc(u); }).catch(() => setErr(true));
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [story.audioUrl]);

  // listening analytics: only seconds really played, sent when the child pauses or the story ends
  const flush = () => {
    const seconds = Math.round(heard.current);
    heard.current = 0;
    if (seconds >= 5) api.post(`/stories/${story.id}/listen`, { via: 'app', seconds, childId: story.child?.id }).catch(() => undefined);
  };
  useEffect(() => flush, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <Alert>تعذّر تحميل الصوت. أعد فتح الصفحة.</Alert>;
  const toggle = () => { const a = el.current; if (a) (a.paused ? a.play() : a.pause()); };
  return (
    <div className="stack s" style={{ width: '100%' }}>
      <audio ref={el} src={src || undefined} preload="metadata"
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDur(e.currentTarget.duration)}
        onTimeUpdate={(e) => { const c = e.currentTarget.currentTime; const d = c - last.current; if (d > 0 && d < 1.5) heard.current += d; last.current = c; setT(c); }}
        onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); flush(); }} onEnded={() => { setPlaying(false); flush(); }} />
      <div className="row">
        <div className="ring">
          <svg viewBox="0 0 84 84" aria-hidden><circle cx="42" cy="42" r={R} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="5" /><circle cx="42" cy="42" r={R} fill="none" stroke="#ffc83d" strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, t / (dur || 1)))} /></svg>
          <button onClick={toggle} disabled={!src} aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}>{!src ? '…' : playing ? '❚❚' : '▶'}</button>
        </div>
        <div className="grow">
          <input className="seek" type="range" min={0} max={dur || 1} step={0.5} value={t} aria-label="موضع التشغيل" disabled={!src}
            onChange={(e) => { const v = Number(e.target.value); if (el.current) el.current.currentTime = v; last.current = v; setT(v); }} />
          <div className="times"><span>{clock(t)}</span><span>{clock(dur)}</span></div>
        </div>
      </div>
    </div>
  );
}

function Rating({ story }: { story: Story }) {
  const { toast } = useFeedback();
  const [stars, setStars] = useState(story.myRating ?? 0);
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(!!story.myRating);
  const send = async (n: number) => { setStars(n); try { await api.post(`/stories/${story.id}/rate`, { rating: n, comment: comment.trim() || undefined }); setSent(true); toast('شكراً لتقييمك 💛'); } catch { toast('تعذّر حفظ التقييم', 'err'); } };
  return (
    <div className="panel stack s">
      <h2>ما رأيك بالقصة؟</h2>
      <div className="stars" role="group" aria-label="التقييم">{[1, 2, 3, 4, 5].map((n) => <button key={n} className={n <= stars ? 'on' : ''} aria-label={`${n} من 5`} onClick={() => send(n)}>★</button>)}</div>
      <input className="input" placeholder="تعليق للراوي (اختياري)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} />
      <span className="muted small">{sent ? 'يمكنك تغيير تقييمك في أي وقت.' : 'تقييمك يصل إلى الراوي ويساعدنا على التحسين.'}</span>
    </div>
  );
}

interface Share { id: number; expiresAt: string; revokedAt: string | null; playCount: number; createdAt: string }

function Sharing({ id }: { id: number }) {
  const { toast, confirm } = useFeedback();
  const shares = useAsync(() => api.get<Share[]>(`/stories/${id}/shares`), [id]);
  const [days, setDays] = useState(30);
  const [link, setLink] = useState('');
  const create = async () => { const r = await api.post<{ url: string }>(`/stories/${id}/share`, { days }); setLink(location.origin + r.url); shares.reload(); };
  const copy = async () => { await navigator.clipboard.writeText(link); toast('نُسخ الرابط'); };
  return (
    <div className="panel stack s">
      <h2>شارك القصة مع العائلة</h2>
      <p className="muted small">رابط يفتح القصة للاستماع بدون حساب، ويمكنك إلغاؤه متى شئت.</p>
      <div className="row wrap"><select className="select" style={{ width: 'auto' }} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="مدة الصلاحية"><option value={7}>7 أيام</option><option value={30}>30 يوماً</option><option value={90}>90 يوماً</option></select><button className="btn" onClick={create}>أنشئ رابطاً</button></div>
      {link && <div className="row"><input className="input ltr" readOnly value={link} onFocus={(e) => e.target.select()} /><button className="btn ghost" onClick={copy}>نسخ</button></div>}
      <Load s={shares}>{(rows) => <div className="rows" style={{ margin: '0 -1.5rem' }}>{rows.filter((r) => !r.revokedAt).map((r) => (
        <div key={r.id} className="row"><div className="grow small">ينتهي {date(r.expiresAt)} · فُتح {r.playCount} مرة</div><button className="link small" onClick={async () => { if (await confirm('سيتوقف هذا الرابط عن العمل فوراً.', 'إلغاء الرابط')) { await api.del(`/stories/shares/${r.id}`); shares.reload(); } }}>إلغاء</button></div>
      ))}</div>}</Load>
    </div>
  );
}

export default function StoryPage() {
  const { id } = useParams();
  const sid = Number(id);
  const s = useAsync(() => api.get<Story>(`/stories/${sid}`), [sid]);
  useTitle(s.data?.title ?? 'القصة');
  const [open, setOpen] = useState(false);

  return (
    <div className="stack l">
      <Link to="/stories" className="small">← المكتبة</Link>
      <Load s={s}>{(st) => (
        <>
          <section className="player">
            <AuthImage path={st.coverUrl} seed={st.id} label={st.title} />
            <div className="stack">
              <div><h1>{st.title}</h1><p style={{ color: '#b6b9e0' }}>{[st.child && `لـ ${st.child.name}`, st.narrator && `بصوت ${st.narrator.displayName}`, st.music && `موسيقى: ${st.music}`].filter(Boolean).join(' · ')}</p></div>
              <Player story={st} />
            </div>
          </section>
          {st.dedication && <div className="panel" style={{ background: 'var(--moon-l)', borderColor: 'var(--moon)' }}><b>الإهداء:</b> {st.dedication}</div>}
          <div className="grid c2" style={{ alignItems: 'start' }}><Rating story={st} /><Sharing id={st.id} /></div>
          <div className="row wrap">
            <Link className="btn ghost" to={`/shop?story=${st.id}`}>🖨️ اطلب بطاقة مطبوعة بهذه القصة</Link>
            {st.script && <button className="btn ghost" onClick={() => setOpen(!open)}>{open ? 'إخفاء النص' : '📖 اقرأ النص'}</button>}
          </div>
          {open && st.script && <article className="panel" style={{ whiteSpace: 'pre-wrap', fontSize: '1.1rem', lineHeight: 2 }}>{st.script}</article>}
          <p className="muted small">نُشرت في {date(st.publishedAt)}</p>
        </>
      )}</Load>
      {s.loading && !s.data && <Spinner />}
    </div>
  );
}
