'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, errorMessage } from '@/lib/api-client';
import { isRecord } from '@/lib/contracts';
import { isSafeImageUrl } from '@/lib/security';

type Media = { url: string; alt: string; title: string };
type Entry = { path: string; title: string; description: string; keywords: string; media: Media[]; version?: string };
const empty = (): Entry => ({ path: '', title: '', description: '', keywords: '', media: [] });
function parseEntry(value: unknown): Entry {
  if (!isRecord(value) || !['path', 'title', 'description', 'keywords', 'version'].every(key => typeof value[key] === 'string')
    || typeof value.path !== 'string' || !/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(value.path)
    || !Array.isArray(value.media) || value.media.length > 30 || !value.media.every(item => isRecord(item)
      && typeof item.url === 'string' && isSafeImageUrl(item.url) && typeof item.alt === 'string' && typeof item.title === 'string')) throw new Error('Invalid SEO response');
  return value as Entry;
}

export default function SeoManager({ canManage }: { canManage: boolean }) {
  const [rows, setRows] = useState<Entry[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState<Entry | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    apiRequest(`/admin/seo?page=${page}&pageSize=20`, { signal: controller.signal }).then(value => {
      if (!isRecord(value) || !Array.isArray(value.items) || typeof value.totalPages !== 'number' || !Number.isSafeInteger(value.totalPages) || value.totalPages < 0) throw new Error('Invalid SEO list');
      const entries = value.items.map(parseEntry);
      if (!controller.signal.aborted) { setRows(entries); setPages(value.totalPages); }
    }).catch(error => { if (!controller.signal.aborted) setError(errorMessage(error)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, revision]);
  async function save(event: FormEvent) {
    event.preventDefault(); if (!draft || !canManage || busy) return;
    if (draft.media.some(item => !isSafeImageUrl(item.url)) || new Set(draft.media.map(item => item.url)).size !== draft.media.length) {
      setError('Mỗi ảnh cần một URL hợp lệ và không trùng nhau.'); return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const saved = parseEntry(await apiRequest('/admin/seo', { method: 'PUT', body: draft }));
      setDraft(saved); setNotice('Đã lưu cấu hình SEO.'); setRevision(value => value + 1);
    } catch (error) { setError(errorMessage(error)); } finally { setBusy(false); }
  }
  function changeMedia(index: number, key: keyof Media, value: string) {
    setDraft(current => current && ({ ...current, media: current.media.map((item, i) => i === index ? { ...item, [key]: value } : item) }));
  }
  return <div className="space-y-5">
    <p>Cấu hình theo đường dẫn trang đã công khai. Để trống title, description hoặc keywords để dùng nội dung tự động. Thay đổi ở đây không đổi URL của trang.</p>
    <p>URL ảnh phải khớp với ảnh đang dùng trên trang. Alt mô tả nội dung ảnh; title là thông tin bổ sung. Xóa một dòng ảnh để dùng lại mô tả mặc định.</p>
    {notice && <p role="status">{notice}</p>}
    {error && <div role="alert"><p>{error}</p><button type="button" className="adm-secondary" disabled={busy} onClick={() => setRevision(value => value + 1)}>Tải lại danh sách</button></div>}
    {canManage && !draft && <button className="adm-primary" onClick={() => { setDraft(empty()); setNotice(''); }}>Thêm cấu hình trang</button>}
    {draft && <form onSubmit={save} className="adm-panel seo-editor p-5 space-y-4" aria-label="Cấu hình SEO">
      <fieldset disabled={busy} className="space-y-4 min-w-0">
        <label className="block">Đường dẫn trang<input className="adm-input w-full" value={draft.path} required maxLength={450} readOnly={!!draft.version} placeholder="/products/ten-san-pham" onChange={event => setDraft({ ...draft, path: event.target.value })} /></label>
        <label className="block">Title SEO<input className="adm-input w-full" value={draft.title} maxLength={160} onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
        <label className="block">Description SEO<textarea className="adm-input w-full" value={draft.description} rows={3} maxLength={500} onChange={event => setDraft({ ...draft, description: event.target.value })} /></label>
        <label className="block">Keywords<input className="adm-input w-full" value={draft.keywords} maxLength={500} onChange={event => setDraft({ ...draft, keywords: event.target.value })} /></label>
        <div className="space-y-4">{draft.media.map((item, index) => <fieldset className="border rounded p-3 space-y-3 min-w-0" key={index}>
          <legend>Ảnh {index + 1}</legend>
          <label className="block">URL ảnh {index + 1}<input className="adm-input w-full" value={item.url} required maxLength={2048} onChange={event => changeMedia(index, 'url', event.target.value)} /></label>
          <label className="block">Alt ảnh {index + 1}<input className="adm-input w-full" value={item.alt} maxLength={500} onChange={event => changeMedia(index, 'alt', event.target.value)} /></label>
          <label className="block">Title ảnh {index + 1}<input className="adm-input w-full" value={item.title} maxLength={250} onChange={event => changeMedia(index, 'title', event.target.value)} /></label>
          <button className="adm-secondary" type="button" onClick={() => setDraft({ ...draft, media: draft.media.filter((_, i) => i !== index) })}>Xóa ảnh {index + 1}</button>
        </fieldset>)}</div>
        <button className="adm-secondary" type="button" disabled={draft.media.length >= 30} onClick={() => setDraft({ ...draft, media: [...draft.media, { url: '', alt: '', title: '' }] })}>Thêm thông tin ảnh</button>
        <div className="flex flex-wrap gap-3"><button className="adm-primary" type="submit">{busy ? 'Đang lưu…' : 'Lưu SEO'}</button><button className="adm-secondary" type="button" onClick={() => setDraft(null)}>Đóng chỉnh sửa</button></div>
      </fieldset>
    </form>}
    {loading ? <p role="status">Đang tải cấu hình…</p> : !rows.length ? <p>Chưa có cấu hình riêng. Các trang đang dùng metadata tự động.</p> : <ul className="space-y-3">{rows.map(row => <li className="adm-panel p-4 break-words" key={row.path}>
      <a className="underline" href={row.path} target="_blank" rel="noopener noreferrer">{row.path}</a><p>{row.title || 'Title tự động'}</p>
      {canManage && <button className="adm-secondary" disabled={busy || !!draft} onClick={() => { setDraft(structuredClone(row)); setNotice(''); setError(''); }} aria-label={`Sửa SEO ${row.path}`}>Chỉnh sửa</button>}
    </li>)}</ul>}
    {pages > 1 && <nav aria-label="Phân trang cấu hình SEO" className="flex flex-wrap gap-3"><button className="adm-secondary" disabled={loading || busy || page <= 1} onClick={() => setPage(value => value - 1)}>Trước</button><span>Trang {page} / {pages}</span><button className="adm-secondary" disabled={loading || busy || page >= pages} onClick={() => setPage(value => value + 1)}>Sau</button></nav>}
  </div>;
}
