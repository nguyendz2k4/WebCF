'use client';
import { useEffect, useState } from 'react';
import { apiRequest, errorMessage } from '@/lib/api-client';
import { isRecord } from '@/lib/contracts';
import { isSafeImageUrl } from '@/lib/security';
import { displayDate } from '@/lib/display-date';

type Review = {
  id: string;
  productName: string;
  displayName: string;
  rating: number;
  comment: string;
  images?: string[];
  status: string;
  createdAt: string;
  version: string;
};

function AdminStars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} trên 5 sao`} style={{ verticalAlign: 'middle' }}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= rating;
        return (
          <svg key={star} width={16} height={16} viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 2.4l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.36l-5.87 3.08 1.12-6.53L2.51 9.29l6.56-.95L12 2.4z"
              fill={filled ? '#FBBF24' : '#FFFFFF'}
              stroke={filled ? '#D97706' : '#CBD5E1'}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        );
      })}
    </span>
  );
}

export default function ReviewsManager({ canModerate }: { canModerate: boolean }) {
  const [rows, setRows] = useState<Review[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    apiRequest(`/admin/reviews?page=${page}&pageSize=20`, { signal: controller.signal })
      .then((data) => {
        if (
          !isRecord(data)
          || !Array.isArray(data.items)
          || typeof data.totalPages !== 'number'
          || !Number.isSafeInteger(data.totalPages)
          || data.totalPages < 0
          || !data.items.every(
            (row) =>
              isRecord(row)
              && ['id', 'productName', 'displayName', 'comment', 'createdAt', 'version'].every((key) => typeof row[key] === 'string')
              && ['pending', 'published', 'rejected'].includes(String(row.status))
              && (row.images === undefined || (Array.isArray(row.images) && row.images.every((u) => typeof u === 'string' && isSafeImageUrl(u))))
              && typeof row.rating === 'number'
              && Number.isInteger(row.rating)
              && row.rating >= 1
              && row.rating <= 5,
          )
        ) {
          throw new Error('Phản hồi đánh giá không hợp lệ.');
        }
        if (!controller.signal.aborted) {
          setRows(data.items as Review[]);
          setPages(data.totalPages);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, revision]);

  async function moderate(row: Review, status: 'published' | 'rejected') {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/admin/reviews/${row.id}/status`, { method: 'PATCH', body: { status, version: row.version } });
      setNotice(status === 'published' ? 'Đã công khai đánh giá.' : 'Đã ẩn đánh giá.');
      setRevision((value) => value + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p>
        Đánh giá được gửi từ tài khoản khách hàng và chờ duyệt trước khi công khai. Duyệt theo nội dung, ảnh minh chứng và tính xác thực, kể cả đánh giá ít sao; không coi mọi người gửi là khách đã mua hàng.
      </p>
      {notice && <p role="status">{notice}</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button className="adm-secondary" onClick={() => setRevision((value) => value + 1)}>
            Tải lại
          </button>
        </div>
      )}
      {loading ? (
        <p role="status">Đang tải đánh giá…</p>
      ) : !rows.length ? (
        <p>Chưa có đánh giá.</p>
      ) : (
        <div className="space-y-5 mt-6">
          {rows.map((row) => (
            <article key={row.id} className="adm-panel p-5 space-y-3">
              <h2>{row.productName}</h2>
              <p className="flex flex-wrap items-center gap-2">
                <strong>{row.displayName}</strong> · <AdminStars rating={row.rating} /> <span>({row.rating}/5 sao)</span> · {displayDate(row.createdAt)}
              </p>
              <p className="whitespace-pre-wrap break-words">{row.comment}</p>
              {row.images && row.images.length > 0 && (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {row.images.map((url, idx) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setPreviewImg(url)}
                      aria-label={`Xem ảnh minh chứng ${idx + 1}`}
                      style={{
                        width: 76,
                        height: 76,
                        padding: 0,
                        borderRadius: 10,
                        overflow: 'hidden',
                        border: '1px solid rgba(0,0,0,0.14)',
                        cursor: 'pointer',
                        background: '#f8fafc',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`Ảnh minh chứng ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </button>
                  ))}
                </div>
              )}
              <p>Trạng thái: {({ pending: 'Chờ duyệt', published: 'Công khai', rejected: 'Đã ẩn' })[row.status]}</p>
              {canModerate && (
                <div className="flex flex-wrap gap-3">
                  <button className="adm-primary" disabled={busy || row.status === 'published'} onClick={() => moderate(row, 'published')}>
                    Công khai
                  </button>
                  <button className="adm-secondary" disabled={busy || row.status === 'rejected'} onClick={() => moderate(row, 'rejected')}>
                    Ẩn đánh giá
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Phân trang đánh giá" className="flex flex-wrap gap-3 mt-6">
          <button className="adm-secondary" disabled={loading || busy || page <= 1} onClick={() => setPage((value) => value - 1)}>
            Trước
          </button>
          <span>
            Trang {page} / {pages}
          </span>
          <button className="adm-secondary" disabled={loading || busy || page >= pages} onClick={() => setPage((value) => value + 1)}>
            Sau
          </button>
        </nav>
      )}
      {previewImg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ảnh minh chứng đánh giá"
          onClick={() => setPreviewImg(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(0,0,0,0.82)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewImg}
            alt="Ảnh minh chứng phóng to"
            style={{ maxWidth: '92vw', maxHeight: '88vh', borderRadius: 12, objectFit: 'contain' }}
          />
        </div>
      )}
    </div>
  );
}
