'use client';

import { isRecord } from '@/lib/contracts';
import { useState } from 'react';
import { isSafeImageUrl } from '@/lib/security';

export default function ProductImagePicker({ value, onChange, onBusy, label = 'Ảnh sản phẩm', scope = 'product', fieldName = 'image', allowUrl = false }: {
  value: string; onChange: (url: string) => void; onBusy: (busy: boolean) => void; label?: string;
  scope?: 'product' | 'article'; fieldName?: string | null; allowUrl?: boolean;
}) {
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  async function upload(file?: File) {
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024) {
      setError('Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.'); return;
    }
    setUploading(true); onBusy(true);
    try {
      const response = await fetch(scope === 'article' ? '/api/article-images' : '/api/product-images', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': file.type, 'X-Aura-Request': '1' },
        body: file, signal: AbortSignal.timeout(60000),
      });
      const result = await response.json();
      if (!isRecord(result)) throw new Error('Phản hồi ảnh không hợp lệ.');
      if (!response.ok) throw new Error(typeof result.message === 'string' ? result.message : 'Không thể tải ảnh lên.');
      if (typeof result.url !== 'string' || !result.url.startsWith('/media/products/')) throw new Error('Phản hồi ảnh không hợp lệ.');
      onChange(result.url);
    } catch (e) { setError(e instanceof Error && e.name !== 'TimeoutError' ? e.message : 'Tải ảnh quá lâu. Vui lòng thử lại.'); }
    finally { setUploading(false); onBusy(false); }
  }
  return <div className="adm-span-2">
    <label>{label}
      <input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" disabled={uploading}
        onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; void upload(file); }} />
    </label>
    {fieldName && <input type="hidden" name={fieldName} value={value} />}
    {allowUrl && <label>URL {label.toLowerCase()}<input value={value} onChange={e => { e.target.setCustomValidity(e.target.value && !isSafeImageUrl(e.target.value) ? 'Nguồn ảnh không được cho phép.' : ''); onChange(e.target.value); }} /></label>}
    <p><small>Chọn ảnh JPG, PNG hoặc WebP từ máy, tối đa 5 MB.</small></p>
    {uploading && <p role="status">Đang tải ảnh lên…</p>}
    {value && isSafeImageUrl(value) && <div>
      {/* Uploaded images are served from the same origin. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={value} alt={`${label} đã chọn`} style={{ width: 180, height: 140, objectFit: 'contain', borderRadius: 8 }} />
      <button type="button" className="adm-secondary" disabled={uploading} onClick={() => onChange('')}>Bỏ ảnh</button>
    </div>}
    {error && <p className="adm-form-error" role="alert">{error}</p>}
  </div>;
}
