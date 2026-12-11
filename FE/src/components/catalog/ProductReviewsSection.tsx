'use client';
import { useState } from 'react';
import type { Product } from '@/types/product';
import { useApp } from '@/stores/AppContext';
import { apiRequest, ApiError, errorMessage } from '@/lib/api-client';
import { parseReviewSummary, type ReviewSummary } from '@/lib/reviews';
import { displayDate } from '@/lib/display-date';

export function ProductReviewsSection({ product, initialReviews = null }: { product: Product; initialReviews?: ReviewSummary | null }) {
  const { isLoggedIn, setIsAuthModalOpen } = useApp();
  const [summary, setSummary] = useState(initialReviews);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  async function loadPage(page: number) {
    setBusy(true); setMessage('');
    try { setSummary(parseReviewSummary(await apiRequest(`/products/${product.id}/reviews?page=${page}`))); }
    catch (error) { setMessage(errorMessage(error)); } finally { setBusy(false); }
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true); setMessage('');
    try {
      await apiRequest(`/products/${product.id}/reviews`, { method: 'POST', body: { displayName: String(form.get('displayName')).trim(), rating: Number(form.get('rating')), comment: String(form.get('comment')).trim() } });
      setSent(true); setMessage('Đã gửi đánh giá. Nội dung sẽ hiển thị sau khi được duyệt.');
    } catch (error) {
      setMessage(error instanceof ApiError && error.status === 403 ? 'Vui lòng đăng nhập bằng tài khoản khách hàng để gửi đánh giá.'
        : error instanceof ApiError && error.status === 409 ? 'Bạn đã gửi đánh giá cho sản phẩm này.' : errorMessage(error));
    } finally { setBusy(false); }
  }
  return <section id="product-reviews-section" aria-label="Đánh giá sản phẩm" className="py-10 border-t border-[var(--cream-shadow)]">
    <h2 className="font-serif text-2xl mb-3">Đánh giá sản phẩm</h2>
    {summary ? <>
      {summary.count ? <p className="mb-6"><strong>{summary.average}/5</strong> · {summary.count} đánh giá</p> : <p>Chưa có đánh giá được công bố cho {product.name}.</p>}
      <div className="space-y-5">{summary.reviews.items.map(review => <article key={review.id} className="border-b border-[var(--cream-shadow)] py-4">
        <p className="font-semibold">{review.displayName}</p><p aria-label={`${review.rating} trên 5 sao`} className="text-[var(--copper-accent)]">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</p>
        <p className="text-sm my-2">{review.verifiedPurchase === true && 'Đã mua hàng · '}{displayDate(review.createdAt)}</p><p className="whitespace-pre-wrap break-words">{review.comment}</p>
      </article>)}</div>
      {summary.reviews.totalPages > 1 && <div className="flex flex-wrap gap-3 mt-4"><button className="border rounded p-3" disabled={busy || summary.reviews.page <= 1} onClick={() => loadPage(summary.reviews.page - 1)}>Trước</button><span className="p-3">Trang {summary.reviews.page} / {summary.reviews.totalPages}</span><button className="border rounded p-3" disabled={busy || summary.reviews.page >= summary.reviews.totalPages} onClick={() => loadPage(summary.reviews.page + 1)}>Sau</button></div>}
    </> : <p role="status">Chưa thể tải đánh giá. <button className="underline p-2" disabled={busy} onClick={() => loadPage(1)}>Thử lại</button></p>}
    <div className="mt-8 max-w-xl">
      <h3 className="text-xl mb-2">Chia sẻ trải nghiệm của bạn</h3><p className="text-sm mb-4">Mỗi tài khoản khách hàng được gửi một đánh giá cho mỗi sản phẩm. Hãy chia sẻ trải nghiệm thực tế; tên hiển thị, số sao và bình luận sẽ công khai sau khi duyệt.</p>
      {!isLoggedIn ? <button className="border rounded px-4 py-3" onClick={() => setIsAuthModalOpen(true)}>Đăng nhập để đánh giá</button> : !sent && <form onSubmit={submit} className="space-y-4">
        <label className="block">Tên hiển thị công khai<input name="displayName" required minLength={2} maxLength={80} className="block w-full border rounded p-3 mt-1" /></label>
        <label className="block">Số sao<select name="rating" required defaultValue="5" className="block w-full border rounded p-3 mt-1">{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} sao</option>)}</select></label>
        <label className="block">Bình luận<textarea name="comment" required minLength={10} maxLength={2000} rows={4} className="block w-full border rounded p-3 mt-1" /></label>
        <button disabled={busy} className="rounded px-5 py-3 bg-[var(--espresso-ink)] text-[var(--cream-base)]">{busy ? 'Đang gửi…' : 'Gửi đánh giá'}</button>
      </form>}
      {message && <p role="status" className="mt-4">{message}</p>}
    </div>
  </section>;
}
