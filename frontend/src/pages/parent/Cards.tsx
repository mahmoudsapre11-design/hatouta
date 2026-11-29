import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { PRINT_STATUS, date } from '../../lib/format';
import { useAsync, useTitle } from '../../lib/hooks';
import type { Meta, PrintCard } from '../../lib/types';
import { Badge, Empty, Load, Modal, PageHead, Pager, useFeedback } from '../../lib/ui';

function Qr({ card, onClose }: { card: PrintCard; onClose(): void }) {
  const [svg, setSvg] = useState('');
  useEffect(() => { api.text(`/print-cards/${card.id}/qr.svg`).then((t) => setSvg('data:image/svg+xml;utf8,' + encodeURIComponent(t))).catch(() => undefined); }, [card.id]);
  return <Modal title="رمز QR للبطاقة" onClose={onClose}><div className="stack center"><p className="muted small">يفتح هذا الرمز القصة «{card.story.title}» لمن يمسحه بهاتفه.</p>{svg && <img src={svg} alt="رمز QR" style={{ width: 240, margin: '0 auto' }} />}{svg && <a className="btn ghost" href={svg} download={`card-${card.id}.svg`}>تنزيل الصورة</a>}</div></Modal>;
}

export default function Cards() {
  useTitle('البطاقات المطبوعة');
  const { toast, confirm } = useFeedback();
  const [page, setPage] = useState(1);
  const [qr, setQr] = useState<PrintCard | null>(null);
  const s = useAsync(() => api.page<PrintCard>('/print-cards/mine', { page, limit: 10 }), [page]);
  const revoke = async (c: PrintCard) => { if (await confirm('سيتوقف رمز QR المطبوع عن العمل نهائياً. استخدم هذا إذا ضاعت البطاقة.', 'إبطال الرمز')) { await api.post(`/print-cards/${c.id}/revoke`); toast('أُبطل الرمز'); s.reload(); } };

  return (
    <>
      <PageHead title="البطاقات المطبوعة" sub="بطاقات عليها رمز QR تفتح القصة بمسحة من الهاتف."><Link className="btn primary" to="/shop">اطلب بطاقة</Link></PageHead>
      <Load s={s}>{(r: { data: PrintCard[]; meta: Meta }) => r.data.length === 0 ? <div className="panel"><Empty icon="🖨️" title="لا توجد بطاقات بعد" /></div> : (
        <div className="panel flush"><div className="rows">{r.data.map((c) => (
          <div key={c.id} className="row wrap"><div className="grow"><b>{c.story.title}</b> × {c.quantity}<div className="muted small">إلى {c.address.recipientName} · {c.address.city} · {date(c.createdAt)}{c.trackingNo && ` · تتبع: ${c.trackingNo}`} · فُتحت {c.scanCount} مرة</div></div>
            {c.revokedAt ? <span className="badge berry">أُبطل الرمز</span> : <Badge map={PRINT_STATUS} value={c.status} />}
            {!c.revokedAt && c.status !== 'cancelled' && <div className="row"><button className="btn sm ghost" onClick={() => setQr(c)}>عرض QR</button><button className="btn sm ghost" onClick={() => revoke(c)}>إبطال</button></div>}</div>
        ))}</div><Pager meta={r.meta} onPage={setPage} /></div>
      )}</Load>
      {qr && <Qr card={qr} onClose={() => setQr(null)} />}
    </>
  );
}
