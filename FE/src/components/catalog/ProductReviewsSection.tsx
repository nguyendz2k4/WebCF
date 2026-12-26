'use client';

import React, { useEffect, useId, useState } from 'react';
import { Camera, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Trash2, X } from 'lucide-react';
import type { Product } from '@/types/product';
import { useApp } from '@/stores/AppContext';
import { apiRequest, ApiError, errorMessage } from '@/lib/api-client';
import { MAX_REVIEW_IMAGES, parseReviewSummary, type ReviewSummary } from '@/lib/reviews';
import { displayDate } from '@/lib/display-date';

const RATING_LABELS: Record<number, string> = {
  1: 'Không hài lòng',
  2: 'Chưa hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Tuyệt vời',
};

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

function StarIcon({ filled, size = 20 }: { filled: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{
        transition: 'transform 160ms ease, filter 160ms ease',
        filter: filled ? 'drop-shadow(0 2px 5px rgba(245, 158, 11, 0.32))' : 'none',
      }}
    >
      <path
        d="M12 2.4l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.36l-5.87 3.08 1.12-6.53L2.51 9.29l6.56-.95L12 2.4z"
        fill={filled ? '#FBBF24' : '#FFFFFF'}
        stroke={filled ? '#D97706' : '#C4B5A3'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StarRatingDisplay({ value, size = 18 }: { value: number; size?: number }) {
  const rounded = Math.round(value);
  return (
    <span
      aria-label={`${value} trên 5 sao`}
      className="inline-flex items-center gap-1"
      style={{ verticalAlign: 'middle' }}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <StarIcon key={star} filled={star <= rounded} size={size} />
      ))}
    </span>
  );
}

export function ProductReviewsSection({
  product,
  initialReviews = null,
}: {
  product: Product;
  initialReviews?: ReviewSummary | null;
}) {
  const { user, isLoggedIn, setIsAuthModalOpen } = useApp();
  const uploadId = useId();
  const [summary, setSummary] = useState(initialReviews);
  const [rating, setRating] = useState(5);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [displayName, setDisplayName] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [lightbox, setLightbox] = useState<{ urls: string[]; index: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (user?.name && !displayName) {
      setDisplayName(user.name);
    }
  }, [user?.name, displayName]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      else if (e.key === 'ArrowLeft') {
        setLightbox((cur) => (cur ? { ...cur, index: (cur.index - 1 + cur.urls.length) % cur.urls.length } : null));
      } else if (e.key === 'ArrowRight') {
        setLightbox((cur) => (cur ? { ...cur, index: (cur.index + 1) % cur.urls.length } : null));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  async function loadPage(page: number) {
    setBusy(true);
    setMessage('');
    try {
      setSummary(parseReviewSummary(await apiRequest(`/products/${product.id}/reviews?page=${page}`)));
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || uploading || busy) return;
    setUploadError('');
    const remaining = MAX_REVIEW_IMAGES - images.length;
    if (remaining <= 0) {
      setUploadError(`Tối đa ${MAX_REVIEW_IMAGES} ảnh minh chứng cho mỗi đánh giá.`);
      return;
    }
    const selected = Array.from(fileList).slice(0, remaining);
    for (const file of selected) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setUploadError('Vui lòng chọn ảnh định dạng JPG, PNG hoặc WebP.');
        return;
      }
      if (file.size > MAX_BYTES) {
        setUploadError('Mỗi ảnh tối đa 5 MB. Vui lòng chọn ảnh nhẹ hơn.');
        return;
      }
    }

    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of selected) {
        const res = await fetch('/api/review-images', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': file.type, 'X-Aura-Request': '1' },
          body: file,
        });
        const body = (await res.json().catch(() => ({}))) as { url?: unknown; message?: unknown };
        if (!res.ok || typeof body.url !== 'string') {
          throw new Error(typeof body.message === 'string' ? body.message : 'Chưa thể tải ảnh lên. Vui lòng thử lại.');
        }
        uploaded.push(body.url);
      }
      setImages((prev) => [...new Set([...prev, ...uploaded])].slice(0, MAX_REVIEW_IMAGES));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Chưa thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || uploading) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    try {
      await apiRequest(`/products/${product.id}/reviews`, {
        method: 'POST',
        body: {
          displayName: String(form.get('displayName') || displayName).trim(),
          rating,
          comment: String(form.get('comment') || '').trim(),
          ...(images.length > 0 ? { images } : {}),
        },
      });
      setSent(true);
      setMessage('Đã gửi đánh giá. Nội dung và ảnh minh chứng sẽ hiển thị sau khi được duyệt.');
    } catch (error) {
      setMessage(
        error instanceof ApiError && error.status === 403
          ? 'Vui lòng đăng nhập bằng tài khoản khách hàng để gửi đánh giá.'
          : error instanceof ApiError && error.status === 409
            ? 'Bạn đã gửi đánh giá cho sản phẩm này.'
            : errorMessage(error),
      );
    } finally {
      setBusy(false);
    }
  }

  const activeStarValue = hoveredRating || rating;

  return (
    <section id="product-reviews-section" aria-label="Đánh giá sản phẩm" className="py-10 border-t border-[var(--cream-shadow)]">
      <h2 className="font-serif text-2xl md:text-3xl mb-4 text-[var(--espresso-ink)]">Đánh giá sản phẩm</h2>

      {summary ? (
        <>
          {summary.count && summary.average !== null ? (
            <div className="mb-8 inline-flex flex-wrap items-center gap-4 px-5 py-3.5 rounded-2xl bg-[var(--cream-deep)] border border-[var(--cream-shadow)]">
              <div className="flex items-baseline gap-1">
                <strong className="font-serif text-3xl text-[var(--espresso-ink)]">{summary.average}</strong>
                <span className="text-sm text-[var(--espresso-light)]">/ 5</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <StarRatingDisplay value={summary.average} size={20} />
                <span className="text-xs text-[var(--espresso-mid)]">{summary.count} đánh giá từ khách hàng</span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[var(--espresso-mid)] mb-6">
              Chưa có đánh giá được công bố cho {product.name}.
            </p>
          )}

          <div className="space-y-6">
            {summary.reviews.items.map((review) => (
              <article
                key={review.id}
                className="border-b border-[var(--cream-shadow)] pb-6 pt-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="w-8 h-8 rounded-full bg-[var(--cream-deep)] border border-[var(--cream-shadow)] flex items-center justify-center text-xs font-semibold text-[var(--espresso-ink)] uppercase"
                    >
                      {review.displayName.trim().charAt(0) || 'K'}
                    </span>
                    <div>
                      <p className="font-semibold text-sm text-[var(--espresso-ink)]">{review.displayName}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--espresso-light)]">
                        {review.verifiedPurchase === true && (
                          <span className="inline-flex items-center gap-1 text-[var(--copper-accent)] font-medium">
                            <CheckCircle2 size={12} />
                            Đã mua hàng
                          </span>
                        )}
                        <span>{displayDate(review.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  <StarRatingDisplay value={review.rating} size={18} />
                </div>

                <p className="whitespace-pre-wrap break-words text-sm md:text-[15px] text-[var(--espresso-ink)] leading-relaxed mt-2.5">
                  {review.comment}
                </p>

                {review.images && review.images.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 mt-3.5" aria-label="Ảnh thực tế từ khách hàng">
                    {review.images.map((imgUrl, idx) => (
                      <button
                        key={imgUrl}
                        type="button"
                        onClick={() => setLightbox({ urls: review.images!, index: idx })}
                        className="group relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden border border-[var(--cream-shadow)] bg-[var(--cream-deep)] cursor-pointer focus:outline-2 focus:outline-[var(--copper-accent)]"
                        aria-label={`Xem ảnh minh chứng ${idx + 1} của ${review.displayName}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imgUrl}
                          alt={`Ảnh thực tế ${idx + 1} từ ${review.displayName}`}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>

          {summary.reviews.totalPages > 1 && (
            <div className="flex flex-wrap items-center gap-3 mt-5">
              <button
                type="button"
                className="border border-[var(--cream-shadow)] rounded-lg px-4 py-2 text-sm disabled:opacity-50 cursor-pointer"
                disabled={busy || summary.reviews.page <= 1}
                onClick={() => loadPage(summary.reviews.page - 1)}
              >
                Trước
              </button>
              <span className="px-2 text-sm text-[var(--espresso-mid)]">
                Trang {summary.reviews.page} / {summary.reviews.totalPages}
              </span>
              <button
                type="button"
                className="border border-[var(--cream-shadow)] rounded-lg px-4 py-2 text-sm disabled:opacity-50 cursor-pointer"
                disabled={busy || summary.reviews.page >= summary.reviews.totalPages}
                onClick={() => loadPage(summary.reviews.page + 1)}
              >
                Sau
              </button>
            </div>
          )}
        </>
      ) : (
        <p role="status" className="text-sm text-[var(--espresso-mid)]">
          Chưa thể tải đánh giá.{' '}
          <button type="button" className="underline p-2 cursor-pointer" disabled={busy} onClick={() => loadPage(1)}>
            Thử lại
          </button>
        </p>
      )}

      {/* ── Write a Review Card ── */}
      <div className="mt-9 max-w-xl rounded-2xl bg-[var(--cream-deep)]/60 border border-[var(--cream-shadow)] p-6">
        <h3 className="font-serif text-xl text-[var(--espresso-ink)] mb-1.5">Chia sẻ trải nghiệm của bạn</h3>
        <p className="text-xs sm:text-sm text-[var(--espresso-mid)] mb-5 leading-relaxed">
          Mỗi tài khoản khách hàng được gửi một đánh giá cho mỗi sản phẩm. Bạn có thể chấm sao, viết cảm nhận thực tế và đính kèm ảnh minh chứng.
        </p>

        {!isLoggedIn ? (
          <button
            type="button"
            className="border border-[var(--espresso-ink)] rounded-full px-5 py-2.5 text-sm font-medium text-[var(--espresso-ink)] hover:bg-[var(--espresso-ink)] hover:text-[var(--cream-base)] transition-colors cursor-pointer"
            onClick={() => setIsAuthModalOpen(true)}
          >
            Đăng nhập để đánh giá
          </button>
        ) : !sent ? (
          <form onSubmit={submit} className="space-y-4">
            {/* 5-Star Interactive Selector (Golden lit stars + White unlit stars) */}
            <div>
              <span className="block text-sm font-medium text-[var(--espresso-ink)] mb-2">
                Mức độ hài lòng
              </span>
              <input type="hidden" name="rating" value={rating} />
              <div className="flex flex-wrap items-center gap-3">
                <div
                  role="radiogroup"
                  aria-label="Chọn số sao đánh giá"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--cream-base)] border border-[var(--cream-shadow)]"
                  onMouseLeave={() => setHoveredRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((value) => {
                    const isLit = value <= activeStarValue;
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={rating === value}
                        aria-label={`${value} sao`}
                        onClick={() => setRating(value)}
                        onMouseEnter={() => setHoveredRating(value)}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                            e.preventDefault();
                            setRating((r) => Math.min(5, r + 1));
                          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                            e.preventDefault();
                            setRating((r) => Math.max(1, r - 1));
                          }
                        }}
                        className="p-1 rounded-lg hover:scale-110 active:scale-95 transition-transform cursor-pointer focus:outline-2 focus:outline-[var(--copper-accent)]"
                      >
                        <StarIcon filled={isLit} size={30} />
                      </button>
                    );
                  })}
                </div>
                <span className="text-sm font-medium text-[var(--copper-accent)]">
                  {activeStarValue}/5 sao · {RATING_LABELS[activeStarValue]}
                </span>
              </div>
            </div>

            <label className="block text-sm font-medium text-[var(--espresso-ink)]">
              Tên hiển thị công khai
              <input
                name="displayName"
                required
                minLength={2}
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ví dụ: Anh Minh — Quán Cà Phê Phố"
                className="block w-full bg-[var(--cream-base)] border border-[var(--cream-shadow)] rounded-xl p-3 mt-1.5 text-sm font-normal focus:outline-none focus:border-[var(--copper-accent)]"
              />
            </label>

            <label className="block text-sm font-medium text-[var(--espresso-ink)]">
              Nhận xét chi tiết
              <textarea
                name="comment"
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                placeholder="Chia sẻ cảm nhận thực tế của bạn về chất lượng máy, độ ổn định hoặc hương vị sản phẩm (tối thiểu 10 ký tự)…"
                className="block w-full bg-[var(--cream-base)] border border-[var(--cream-shadow)] rounded-xl p-3 mt-1.5 text-sm font-normal focus:outline-none focus:border-[var(--copper-accent)]"
              />
            </label>

            {/* Proof Photos Uploader */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-medium text-[var(--espresso-ink)]">
                  Ảnh thực tế / minh chứng <span className="font-normal text-xs text-[var(--espresso-light)]">(Tùy chọn · tối đa {MAX_REVIEW_IMAGES} ảnh)</span>
                </span>
                <span className="text-xs text-[var(--espresso-light)]">{images.length}/{MAX_REVIEW_IMAGES}</span>
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-2">
                {images.map((imgUrl, idx) => (
                  <div
                    key={imgUrl}
                    className="relative w-20 h-20 rounded-xl overflow-hidden border border-[var(--cream-shadow)] bg-[var(--cream-base)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgUrl}
                      alt={`Ảnh đính kèm ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      disabled={busy || uploading}
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Xóa ảnh đính kèm ${idx + 1}`}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}

                {images.length < MAX_REVIEW_IMAGES && (
                  <label
                    htmlFor={uploadId}
                    className={`w-20 h-20 rounded-xl border border-dashed border-[var(--copper-accent)]/60 bg-[var(--cream-base)] hover:bg-[var(--cream-base)]/80 flex flex-col items-center justify-center gap-1 text-xs text-[var(--espresso-mid)] transition-colors ${
                      uploading || busy ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:border-[var(--copper-accent)]'
                    }`}
                  >
                    {uploading ? (
                      <Loader2 size={18} className="animate-spin text-[var(--copper-accent)]" />
                    ) : (
                      <Camera size={18} className="text-[var(--copper-accent)]" />
                    )}
                    <span className="text-[11px]">{uploading ? 'Đang tải…' : 'Thêm ảnh'}</span>
                    <input
                      id={uploadId}
                      type="file"
                      accept={ALLOWED_TYPES.join(',')}
                      multiple
                      disabled={uploading || busy}
                      className="sr-only"
                      onChange={(e) => {
                        void handleFiles(e.currentTarget.files);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                )}
              </div>
              <p className="text-[11px] text-[var(--espresso-light)] mt-1.5">
                Hỗ trợ ảnh JPG, PNG, WebP (tối đa 5 MB/ảnh).
              </p>
              {uploadError && (
                <p role="alert" className="text-xs text-red-700 mt-1.5">
                  {uploadError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={busy || uploading}
              className="rounded-full px-6 py-3 text-sm font-medium bg-[var(--espresso-ink)] text-[var(--cream-base)] hover:bg-[var(--espresso-mid)] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {uploading ? 'Đang tải ảnh…' : busy ? 'Đang gửi…' : 'Gửi đánh giá'}
            </button>
          </form>
        ) : null}

        {message && (
          <p role="status" className="mt-4 text-sm font-medium text-[var(--espresso-ink)]">
            {message}
          </p>
        )}
      </div>

      {/* ── Lightbox Modal for Viewing Proof Images ── */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh minh chứng đánh giá"
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            aria-label="Đóng xem ảnh"
            onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X size={20} />
          </button>

          {lightbox.urls.length > 1 && (
            <button
              type="button"
              aria-label="Ảnh trước"
              onClick={(e) => {
                e.stopPropagation();
                setLightbox((cur) => (cur ? { ...cur, index: (cur.index - 1 + cur.urls.length) % cur.urls.length } : null));
              }}
              className="absolute left-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft size={22} />
            </button>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox.urls[lightbox.index]}
            alt={`Ảnh minh chứng ${lightbox.index + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-xl object-contain shadow-2xl"
          />

          {lightbox.urls.length > 1 && (
            <button
              type="button"
              aria-label="Ảnh tiếp theo"
              onClick={(e) => {
                e.stopPropagation();
                setLightbox((cur) => (cur ? { ...cur, index: (cur.index + 1) % cur.urls.length } : null));
              }}
              className="absolute right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronRight size={22} />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
