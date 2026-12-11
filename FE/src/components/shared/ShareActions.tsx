'use client';
import { useState } from 'react';
import { Share2, Copy } from 'lucide-react';

export default function ShareActions({ title, url }: { title: string; url: string }) {
  const [message, setMessage] = useState('');
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setManual(false); setMessage('Đã sao chép liên kết.');
    } catch {
      setManual(true); setMessage('Bạn có thể chọn và sao chép liên kết bên dưới.');
    }
  }
  async function share() {
    if (busy) return;
    setBusy(true); setMessage(''); setManual(false);
    try {
      if (navigator.share) await navigator.share({ title, url });
      else await copy();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copy();
    } finally { setBusy(false); }
  }
  const style = 'inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--cream-shadow)] px-3 py-2 min-h-11 text-sm text-[var(--espresso-ink)] hover:bg-[var(--cream-deep)]';
  return <div className="my-5" role="group" aria-label="Chia sẻ trang">
    <div className="flex flex-wrap gap-2">
      <button type="button" className={style} disabled={busy} onClick={share}><Share2 size={16} aria-hidden="true" />Chia sẻ</button>
      <button type="button" className={style} disabled={busy} onClick={copy}><Copy size={16} aria-hidden="true" />Sao chép liên kết</button>
      <a className={style} href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" aria-label="Chia sẻ lên Facebook (mở tab mới)">Facebook</a>
    </div>
    {message && <p role="status" className="mt-2 text-sm">{message}</p>}
    {manual && <input aria-label="Liên kết để sao chép" className="mt-2 w-full rounded border p-3 text-sm" value={url} readOnly onFocus={event => event.currentTarget.select()} />}
  </div>;
}
