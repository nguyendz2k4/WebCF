'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { apiRequest, errorMessage } from '@/lib/api-client';
import { CONTACT_CHANNELS } from '@/data/contact';
import type { InquiryProduct } from '@/stores/InquiryContext';

export default function ProductInquiryModal({ product, onClose }: { product?: InquiryProduct; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    dialog.current?.showModal(); document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (lock.current) return;
    const form = new FormData(event.currentTarget);
    lock.current = true; setBusy(true); setError('');
    try {
      await apiRequest('/contacts', { method: 'POST', body: {
        fullName: String(form.get('fullName')).trim(), phone: String(form.get('phone')).replace(/\s/g, ''),
        email: String(form.get('email')).trim(), businessName: '', budgetRange: 'custom',
        serviceType: product?.domain === 'ingredients' ? 'coffee-beans' : product ? 'equipment' : 'full-setup',
        message: String(form.get('message')).trim(), ...(product?.id ? { productId: product.id } : {}),
      } });
      setSent(true);
    } catch (error) { setError(errorMessage(error)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <dialog ref={dialog} aria-labelledby="product-inquiry-title" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    className="m-auto w-[92vw] max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl p-6 bg-[var(--cream-base)] text-[var(--espresso-ink)] backdrop:bg-black/50 shadow-xl" data-lenis-prevent>
    <div className="flex items-start justify-between gap-4 mb-5"><h2 id="product-inquiry-title" className="font-serif text-2xl">Liên hệ tư vấn</h2><button type="button" aria-label="Đóng biểu mẫu tư vấn" disabled={busy} onClick={onClose} className="min-w-11 min-h-11 border rounded-full">✕</button></div>
    {sent ? <div role="status" className="space-y-4"><h3 className="font-semibold">Đã gửi yêu cầu tư vấn</h3><p>Chúng tôi đã nhận được thông tin{product ? ` về ${product.name}` : ''} và sẽ liên hệ với bạn.</p><button onClick={onClose} className="border rounded px-5 py-3">Đóng</button></div> : <form onSubmit={submit} className="space-y-4">
      {product && <label className="block">Sản phẩm quan tâm<input name="productName" value={product.name} readOnly className="block w-full rounded border p-3 mt-1 bg-[var(--cream-deep)]" /></label>}
      <label className="block">Họ và tên<input name="fullName" required maxLength={150} autoComplete="name" className="block w-full border rounded p-3 mt-1" /></label>
      <label className="block">Số điện thoại / Zalo<input name="phone" type="tel" required pattern="(0|\+84)[0-9 ]{9,13}" autoComplete="tel" className="block w-full border rounded p-3 mt-1" /></label>
      <label className="block">Email<input name="email" type="email" required maxLength={254} autoComplete="email" className="block w-full border rounded p-3 mt-1" /></label>
      <label className="block">Nhu cầu tư vấn<textarea name="message" required maxLength={2000} rows={3} defaultValue={product ? `Tôi muốn được tư vấn về ${product.name}.` : ''} className="block w-full border rounded p-3 mt-1" /></label>
      <label className="flex gap-2 items-start text-sm"><input type="checkbox" required className="mt-1" /><span>Tôi đồng ý để Aura Coffee liên hệ tư vấn theo <Link href="/privacy-policy" className="underline" target="_blank" rel="noopener">chính sách bảo mật</Link>.</span></label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="w-full rounded px-5 py-3 bg-[var(--espresso-ink)] text-[var(--cream-base)]">{busy ? 'Đang gửi…' : 'Gửi yêu cầu tư vấn'}</button>
    </form>}
    <div className="flex flex-wrap gap-4 mt-5 border-t pt-4 text-sm"><a href={CONTACT_CHANNELS.hotline} className="underline py-2">Gọi {CONTACT_CHANNELS.hotlineDisplay}</a><a href="https://zalo.me/0349849996" target="_blank" rel="noopener noreferrer" className="underline py-2">Nhắn Zalo</a></div>
  </dialog>;
}
