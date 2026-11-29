import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, errorText } from '../lib/api';
import { clock } from '../lib/format';
import { Logo } from '../layout/Shell';
import { Alert, CoverArt, Spinner } from '../lib/ui';

interface Shared { title: string; durationSeconds: number; audioUrl: string; coverUrl: string | null }

/** Opened from a share link (/shared/…) or a printed QR code (/q/…): no account needed. */
export default function Public({ kind }: { kind: 'shared' | 'q' }) {
  const { token = '' } = useParams();
  const [story, setStory] = useState<Shared | null>(null);
  const [audio, setAudio] = useState('');
  const [cover, setCover] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    let urls: string[] = [];
    (async () => {
      try {
        const s = await api.get<Shared>(`/${kind}/${token}`, undefined, { auth: false });
        setStory(s);
        const a = await api.blobUrl(s.audioUrl, { auth: false }); urls.push(a); setAudio(a);
        if (s.coverUrl) { const c = await api.blobUrl(s.coverUrl, { auth: false }); urls.push(c); setCover(c); }
      } catch (e) { setErr(errorText(e)); }
    })();
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [kind, token]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ink)', display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
      <div className="stack" style={{ maxWidth: 420, width: '100%', color: '#fff', textAlign: 'center' }}>
        <div className="brand" style={{ justifyContent: 'center' }}><Logo />حكاية باسمك</div>
        {err ? <Alert>{err.includes('404') || err.includes('لم نجد') ? 'هذا الرابط غير صالح أو انتهت صلاحيته' : err}</Alert> : !story ? <Spinner /> : (
          <>
            <div style={{ borderRadius: 24, overflow: 'hidden' }}>{cover ? <img className="cover" src={cover} alt="" /> : <CoverArt seed={token.length} />}</div>
            <h1 style={{ color: '#fff' }}>{story.title}</h1>
            <p style={{ color: '#b6b9e0' }}>المدة {clock(story.durationSeconds)}</p>
            {audio ? <audio controls src={audio} style={{ width: '100%' }} /> : <Spinner />}
          </>
        )}
      </div>
    </div>
  );
}
