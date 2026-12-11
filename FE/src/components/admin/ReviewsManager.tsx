'use client';
import { useEffect, useState } from 'react';
import { apiRequest, errorMessage } from '@/lib/api-client';
import { isRecord } from '@/lib/contracts';
import { displayDate } from '@/lib/display-date';
type Review = { id: string; productName: string; displayName: string; rating: number; comment: string; status: string; createdAt: string; version: string };
export default function ReviewsManager({ canModerate }: { canModerate: boolean }) {
  const [rows, setRows] = useState<Review[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    apiRequest(`/admin/reviews?page=${page}&pageSize=20`, { signal: controller.signal }).then(data => {
      if (!isRecord(data) || !Array.isArray(data.items) || typeof data.totalPages !== 'number' || !Number.isSafeInteger(data.totalPages) || data.totalPages < 0
        || !data.items.every(row => isRecord(row) && ['id','productName','displayName','comment','createdAt','version'].every(key => typeof row[key] === 'string')
          && ['pending','published','rejected'].includes(String(row.status)) && typeof row.rating === 'number' && Number.isInteger(row.rating) && row.rating >= 1 && row.rating <= 5)) throw new Error('Phản hồi đánh giá không hợp lệ.');
      if (!controller.signal.aborted) { setRows(data.items as Review[]); setPages(data.totalPages); }
    }).catch(error => { if (!controller.signal.aborted) setError(errorMessage(error)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, revision]);
  async function moderate(row: Review, status: 'published' | 'rejected') {
    if (busy) return; setBusy(true); setError(''); setNotice('');
    try {
      await apiRequest(`/admin/reviews/${row.id}/status`, { method: 'PATCH', body: { status, version: row.version } });
      setNotice(status === 'published' ? 'Đã công khai đánh giá.' : 'Đã ẩn đánh giá.'); setRevision(value => value + 1);
    } catch (error) { setError(errorMessage(error)); } finally { setBusy(false); }
  }
  return <div>
    <p>Đánh giá được gửi từ tài khoản khách hàng và chờ duyệt trước khi công khai. Duyệt theo nội dung và tính xác thực, kể cả đánh giá ít sao; không coi mọi người gửi là khách đã mua hàng.</p>
    {notice && <p role="status">{notice}</p>}
    {error && <div role="alert"><p>{error}</p><button className="adm-secondary" onClick={() => setRevision(value => value + 1)}>Tải lại</button></div>}
    {loading ? <p role="status">Đang tải đánh giá…</p> : !rows.length ? <p>Chưa có đánh giá.</p> : <div className="space-y-5 mt-6">{rows.map(row => <article key={row.id} className="adm-panel p-5 space-y-3">
      <h2>{row.productName}</h2><p><strong>{row.displayName}</strong> · {row.rating}/5 sao · {displayDate(row.createdAt)}</p>
      <p className="whitespace-pre-wrap break-words">{row.comment}</p><p>Trạng thái: {({ pending: 'Chờ duyệt', published: 'Công khai', rejected: 'Đã ẩn' })[row.status]}</p>
      {canModerate && <div className="flex flex-wrap gap-3"><button className="adm-primary" disabled={busy || row.status === 'published'} onClick={() => moderate(row, 'published')}>Công khai</button><button className="adm-secondary" disabled={busy || row.status === 'rejected'} onClick={() => moderate(row, 'rejected')}>Ẩn đánh giá</button></div>}
    </article>)}</div>}
    {pages > 1 && <nav aria-label="Phân trang đánh giá" className="flex flex-wrap gap-3 mt-6"><button className="adm-secondary" disabled={loading || busy || page <= 1} onClick={() => setPage(value => value - 1)}>Trước</button><span>Trang {page} / {pages}</span><button className="adm-secondary" disabled={loading || busy || page >= pages} onClick={() => setPage(value => value + 1)}>Sau</button></nav>}
  </div>;
}
