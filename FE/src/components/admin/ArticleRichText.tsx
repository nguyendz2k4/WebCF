'use client';
import { useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TextStyleKit } from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import { TableKit } from '@tiptap/extension-table';

export default function ArticleRichText({ content, onChange, label }: { content: string; onChange: (html: string) => void; label: string }) {
  const [link, setLink] = useState('');
  const [newTab, setNewTab] = useState(true);
  const [error, setError] = useState('');
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [3, 4] }, codeBlock: false, code: false, link: { openOnClick: false } }),
      TextStyleKit, TextAlign.configure({ types: ['heading', 'paragraph'] }), TableKit.configure({ table: { resizable: false } })],
    content,
    editorProps: { attributes: { role: 'textbox', 'aria-label': label, 'aria-multiline': 'true', class: 'article-rich-content' } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });
  if (!editor) return <p role="status">Đang mở trình soạn thảo…</p>;
  const button = (name: string, action: () => void, active = false) => <button type="button" aria-pressed={active} onClick={action}>{name}</button>;
  return <div className="article-editor">
    <div className="article-toolbar" role="group" aria-label={`Định dạng ${label}`}>
      {button('Đậm', () => editor.chain().focus().toggleBold().run(), editor.isActive('bold'))}
      {button('Nghiêng', () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic'))}
      {button('Gạch chân', () => editor.chain().focus().toggleUnderline().run(), editor.isActive('underline'))}
      {button('Đoạn văn', () => editor.chain().focus().setParagraph().run())}
      {button('H3', () => editor.chain().focus().toggleHeading({ level: 3 }).run())}
      {button('H4', () => editor.chain().focus().toggleHeading({ level: 4 }).run())}
      {button('Trích dẫn', () => editor.chain().focus().toggleBlockquote().run())}
      {button('Danh sách', () => editor.chain().focus().toggleBulletList().run())}
      {button('Đánh số', () => editor.chain().focus().toggleOrderedList().run())}
      {(['left', 'center', 'right', 'justify'] as const).map((align, index) => <span key={align}>{button(['Căn trái', 'Căn giữa', 'Căn phải', 'Căn đều'][index], () => editor.chain().focus().setTextAlign(align).run())}</span>)}
      <label>Phông<select aria-label="Phông chữ" defaultValue="" onChange={e => e.target.value ? editor.chain().focus().setFontFamily(e.target.value).run() : editor.chain().focus().unsetFontFamily().run()}><option value="">Mặc định</option>{['Arial', 'Georgia', 'Verdana'].map(font => <option key={font}>{font}</option>)}</select></label>
      <label>Cỡ chữ<select aria-label="Cỡ chữ" defaultValue="" onChange={e => e.target.value ? editor.chain().focus().setFontSize(e.target.value).run() : editor.chain().focus().unsetFontSize().run()}><option value="">Mặc định</option>{[14, 16, 18, 20, 24, 28, 32].map(size => <option key={size} value={`${size}px`}>{size}</option>)}</select></label>
      <label>Màu chữ<input aria-label="Màu chữ" type="color" onChange={e => editor.chain().focus().setColor(e.target.value).run()} /></label>
      <label>Màu nền<input aria-label="Màu nền chữ" type="color" defaultValue="#ffffff" onChange={e => editor.chain().focus().setBackgroundColor(e.target.value).run()} /></label>
      {button('Tạo bảng', () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}
      {button('Thêm hàng', () => editor.chain().focus().addRowAfter().run())}
      {button('Xóa hàng', () => editor.chain().focus().deleteRow().run())}
      {button('Thêm cột', () => editor.chain().focus().addColumnAfter().run())}
      {button('Xóa cột', () => editor.chain().focus().deleteColumn().run())}
      {button('Xóa bảng', () => editor.chain().focus().deleteTable().run())}
      {button('Xóa định dạng', () => editor.chain().focus().unsetAllMarks().clearNodes().run())}
      {button('Hoàn tác', () => editor.chain().focus().undo().run())}
      {button('Làm lại', () => editor.chain().focus().redo().run())}
    </div>
    <div className="article-toolbar">
      <label>Đường dẫn<input type="text" inputMode="url" placeholder="https://…" value={link} onChange={e => setLink(e.target.value)} /></label>
      <label><input type="checkbox" checked={newTab} onChange={e => setNewTab(e.target.checked)} />Mở tab mới</label>
      {button('Gắn link', () => { if (!/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(link.trim())) { setError('Nhập đường dẫn https, email, điện thoại hoặc đường dẫn nội bộ.'); return; } setError(''); editor.chain().focus().extendMarkRange('link').setLink({ href: link.trim(), target: newTab ? '_blank' : null }).run(); })}
      {button('Bỏ link', () => editor.chain().focus().unsetLink().run())}
    </div>
    {error && <p role="alert">{error}</p>}
    <EditorContent editor={editor} />
  </div>;
}
