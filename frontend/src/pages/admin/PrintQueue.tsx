import { useState } from 'react';
import { api } from '../../lib/api';
import { PRINT_STATUS, date } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Meta, PrintCard } from '../../lib/types';
import { Badge, Empty, ErrorBox, Field, Load, Modal, PageHead, Pager, useAction, useFeedback } from '../../lib/ui';

const NEXT: Record<string, [string, string][]> = {
  queued: [['printed', 'تمت الطباعة'], ['cancelled', 'إلغاء']], printed: [['shipped', 'تم الشحن'], ['cancelled', 'إلغاء']], shipped: [['delivered', 'تم التسليم']],
};

function Move({ card, to, label, onClose, onDone }: { card: PrintCard; to: string; label: string; onClose(): void; onDone(): void }) {
  const a = useAction();
  const [track, setTrack] = useState(card.trackingNo ?? '');
  const go = async () => { if ((await a.run(() => api.patch(`/print-cards/${card.id}`, { status: to, trackingNo: track.trim() || undefined }))) !== undefined) onDone(); };
  return (
    <Modal title={`${label}: ${card.story.title}`} onClose={onClose}>
      <div className="stack"><ErrorBox error={a.error} />
        {to === 'shipped' && <Field label="رقم التتبع"><input className="input ltr" value={track} onChange={(e) => setTrack(e.target.value)} maxLength={60} /></Field>}
        <p className="muted small">سيصل إشعار إلى صاحب البطاقة.</p>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn ghost" onClick={onClose}>تراجع</button><button className={'btn ' + (to === 'cancelled' ? 'danger' : 'primary')} disabled={a.busy} onClick={go}>{label}</button></div></div>
    </Modal>
  );
}

export default function PrintQueue() {
  useTitle('طابور الطباعة');
  const { toast } = useFeedback();
  const [status, setStatus] = useState('queued');
  const [page, setPage] = useState(1);
  const [move, setMove] = useState<{ card: PrintCard; to: string; label: string } | null>(null);
  const s = useAsync(() => api.page<PrintCard>('/print-cards', { status: status || undefined, page, limit: 15 }), [status, page]);
  return (
    <>
      <PageHead title="طابور الطباعة" />
      <div className="chips" style={{ marginBottom: '1rem' }}>{[['queued', 'بانتظار الطباعة'], ['printed', 'طُبعت'], ['shipped', 'في الشحن'], ['delivered', 'وصلت'], ['', 'الكل']].map(([v, l]) => <button key={v} className="chip" aria-pressed={status === v} onClick={() => { setStatus(v); setPage(1); }}>{l}</button>)}</div>
      <Load s={s}>{(r: { data: PrintCard[]; meta: Meta }) => r.data.length === 0 ? <div className="panel"><Empty icon="🖨️" title="لا توجد بطاقات" /></div> : (
        <div className="panel flush"><div className="rows">{r.data.map((c) => (
          <div key={c.id} className="row wrap"><div className="grow"><b>{c.story.title}</b> × {c.quantity}<div className="muted small">{c.address.recipientName} · {c.address.city}، {c.address.country} · {date(c.createdAt)}{c.trackingNo && ` · ${c.trackingNo}`}</div></div><Badge map={PRINT_STATUS} value={c.status} />
            <div className="row">{(NEXT[c.status] ?? []).map(([to, label]) => <button key={to} className={'btn sm ' + (to === 'cancelled' ? 'ghost' : 'primary')} onClick={() => setMove({ card: c, to, label })}>{label}</button>)}</div></div>
        ))}</div><Pager meta={r.meta} onPage={setPage} /></div>
      )}</Load>
      {move && <Move {...move} onClose={() => setMove(null)} onDone={() => { setMove(null); toast('تم التحديث'); s.reload(); }} />}
    </>
  );
}
