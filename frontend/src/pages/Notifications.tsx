import { useState } from 'react';
import { api } from '../lib/api';
import { dateTime } from '../lib/format';
import { useAsync, useTitle } from '../lib/hooks';
import { Empty, Load, PageHead, Pager, useFeedback } from '../lib/ui';
import type { Meta, Notice } from '../lib/types';

export default function Notifications() {
  useTitle('الإشعارات');
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(false);
  const { toast } = useFeedback();
  const s = useAsync(() => api.page<Notice>('/notifications', { page, limit: 15, unread: unread || undefined }), [page, unread]);

  const read = async (n: Notice) => { if (!n.readAt) { await api.patch(`/notifications/${n.id}/read`).catch(() => undefined); s.reload(); } };
  const readAll = async () => { await api.patch('/notifications/read-all'); toast('تم تعليم الكل كمقروء'); s.reload(); };

  return (
    <>
      <PageHead title="الإشعارات">
        <div className="chips"><button className="chip" aria-pressed={!unread} onClick={() => { setUnread(false); setPage(1); }}>الكل</button><button className="chip" aria-pressed={unread} onClick={() => { setUnread(true); setPage(1); }}>غير المقروءة</button></div>
        <button className="btn ghost sm" onClick={readAll}>تعليم الكل كمقروء</button>
      </PageHead>
      <Load s={s}>{(r: { data: Notice[]; meta: Meta }) => r.data.length === 0 ? <div className="panel"><Empty icon="🔔" title="لا توجد إشعارات" /></div> : (
        <div className="panel flush"><div className="rows">
          {r.data.map((n) => (
            <div key={n.id} className="row" style={{ alignItems: 'flex-start', background: n.readAt ? undefined : '#fffaf0' }} onClick={() => read(n)}>
              <span aria-hidden style={{ fontSize: '1.4rem' }}>{n.readAt ? '✉️' : '🌟'}</span>
              <div className="grow"><b>{n.title}</b>{n.body && <p className="muted small">{n.body}</p>}<span className="muted small">{dateTime(n.createdAt)}</span></div>
              {!n.readAt && <span className="badge moon">جديد</span>}
            </div>
          ))}
        </div><Pager meta={r.meta} onPage={setPage} /></div>
      )}</Load>
    </>
  );
}
