'use client';
import { useState } from 'react';
import { type ArticleSection, sectionEditorHtml, youtubeEmbedUrl } from '@/lib/article-content';
import { isSafeImageUrl } from '@/lib/security';
import ArticleRichText from './ArticleRichText';
import ProductImagePicker from './ProductImagePicker';

export default function ArticleSectionsEditor({ value, onBusy }: { value: string; onBusy: (busy: boolean) => void }) {
  const [entries, setEntries] = useState(() => {
    try {
      const data = JSON.parse(value || '[]');
      if (!Array.isArray(data) || !data.every(s => s && Array.isArray(s.body) && s.body.every((p: unknown) => typeof p === 'string'))) return null;
      return (data as ArticleSection[]).map(section => ({ key: crypto.randomUUID(), section }));
    } catch { return null; }
  });
  if (!entries) return <div className="adm-span-2"><p role="alert">Nội dung hiện có không đúng cấu trúc. Dữ liệu được giữ nguyên để kiểm tra, chưa thể mở trình soạn thảo.</p><textarea name="content" defaultValue={value} readOnly /></div>;
  const update = (key: string, patch: Partial<ArticleSection>) => setEntries(rows => rows!.map(row => row.key === key ? { ...row, section: { ...row.section, ...patch } } : row));
  const move = (index: number, offset: number) => setEntries(rows => { const next = [...rows!]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; return next; });
  return <div className="adm-span-2 article-sections">
    <input type="hidden" name="content" value={JSON.stringify(entries.map(row => row.section))} />
    <p>Chia bài viết thành các mục H2. Mỗi mục có nội dung, ảnh và video; mục lục trên website tự liên kết đến các heading.</p>
    {entries.map(({ key, section }, index) => <section className="article-section-editor" key={key}>
      <div className="article-toolbar"><strong>Mục {index + 1}</strong>
        <button type="button" disabled={index === 0} onClick={() => move(index, -1)}>Lên</button>
        <button type="button" disabled={index === entries.length - 1} onClick={() => move(index, 1)}>Xuống</button>
        <button type="button" onClick={() => setEntries(rows => rows!.filter(row => row.key !== key))}>Xóa mục {index + 1}</button>
      </div>
      <label>Tiêu đề mục {index + 1} (H2)<input value={section.heading || ''} maxLength={250} required={section.bodyFormat === 'html' && /<h[34]\b/.test(section.body.join(''))} onChange={e => update(key, { heading: e.target.value })} /></label>
      <ArticleRichText label={`Nội dung mục ${index + 1}`} content={sectionEditorHtml(section)} onChange={html => update(key, { body: [html], bodyFormat: 'html' })} />
      <details><summary>Ảnh, video và nội dung bổ sung</summary>
        <ProductImagePicker scope="article" fieldName={null} label={`Tải ảnh mục ${index + 1}`} value={section.image?.url || ''} onBusy={onBusy} onChange={url => update(key, { image: url ? { ...section.image, url, caption: section.image?.caption || '' } : undefined })} />
        <label>URL ảnh mục {index + 1}<input value={section.image?.url || ''} onChange={e => { const url = e.target.value; e.target.setCustomValidity(url && !isSafeImageUrl(url) ? 'Dùng ảnh trong website hoặc nguồn ảnh được cho phép.' : ''); update(key, { image: url ? { ...section.image, url, caption: section.image?.caption || '' } : undefined }); }} /></label>
        {section.image && <>
          <label>Alt ảnh mục {index + 1}<input value={section.image.alt ?? section.image.caption} onChange={e => update(key, { image: { ...section.image!, alt: e.target.value } })} /></label>
          <label>Title ảnh mục {index + 1}<input value={section.image.title || ''} onChange={e => update(key, { image: { ...section.image!, title: e.target.value } })} /></label>
          <label>Chú thích ảnh mục {index + 1}<input value={section.image.caption} onChange={e => update(key, { image: { ...section.image!, caption: e.target.value } })} /></label>
        </>}
        <label>Video YouTube mục {index + 1}<input type="url" value={section.videoUrl || ''} placeholder="https://www.youtube.com/watch?v=…" onChange={e => { e.target.setCustomValidity(e.target.value && !youtubeEmbedUrl(e.target.value) ? 'Nhập URL video YouTube hợp lệ.' : ''); update(key, { videoUrl: e.target.value || undefined }); }} /></label>
        <label>Trích dẫn nổi bật<textarea rows={2} value={section.pullQuote || ''} onChange={e => update(key, { pullQuote: e.target.value })} /></label>
        <label>Điểm nhấn (mỗi dòng một ý)<textarea rows={3} value={(section.keyPoints || []).join('\n')} onChange={e => update(key, { keyPoints: e.target.value.split('\n') })} /></label>
      </details>
    </section>)}
    <button type="button" className="adm-secondary" disabled={entries.length >= 40} onClick={() => setEntries(rows => [...rows!, { key: crypto.randomUUID(), section: { heading: '', body: [''] } }])}>Thêm mục nội dung</button>
  </div>;
}
