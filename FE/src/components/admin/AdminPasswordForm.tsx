'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { apiRequest, errorMessage } from '@/lib/api-client';

export default function AdminPasswordForm({ mode }: { mode: 'forgot' | 'reset' | 'change' }) {
  const [notice, setNotice] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const lock = useRef(false);
  const [reset, setReset] = useState<{ email: string; token: string } | null>(null);
  useEffect(() => {
    setReady(true);
    if (mode !== 'reset') return;
    const values = new URLSearchParams(window.location.hash.slice(1));
    const email = values.get('email'), token = values.get('token');
    if (email && token) {
      setReset({ email, token });
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [mode]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    if (mode !== 'forgot' && values.get('newPassword') !== values.get('confirmation')) {
      setNotice('Mật khẩu nhập lại chưa khớp.'); return;
    }
    lock.current = true; setBusy(true); setNotice('');
    try {
      const body = mode === 'forgot' ? { email: values.get('email') }
        : mode === 'change' ? { currentPassword: values.get('currentPassword'), newPassword: values.get('newPassword') }
        : { ...reset, newPassword: values.get('newPassword') };
      await apiRequest(`/admin/auth/${mode === 'forgot' ? 'forgot' : mode === 'reset' ? 'reset' : 'change'}-password`, { method: 'POST', body });
      form.reset(); setReset(null); setDone(true);
      setNotice(mode === 'forgot'
        ? 'Nếu email thuộc tài khoản quản trị đang hoạt động, bạn sẽ nhận được liên kết có hiệu lực 30 phút. Vui lòng kiểm tra cả thư rác.'
        : 'Đã cập nhật mật khẩu và thu hồi các phiên cũ. Vui lòng đăng nhập lại với mật khẩu mới và mã Authenticator.');
    } catch (error) { setNotice(errorMessage(error)); }
    finally { lock.current = false; setBusy(false); }
  }

  return <div className="adm-password-form">
    {!done && (mode !== 'reset' || reset) && <form onSubmit={submit}>
      {mode === 'forgot' && <label>Email quản trị<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>}
      {mode === 'change' && <label>Mật khẩu hiện tại<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} /></label>}
      {mode !== 'forgot' && <>
        <p>Mật khẩu dài 8–128 ký tự, có ít nhất 5 ký tự khác nhau và tránh chuỗi phổ biến. Google Authenticator vẫn được giữ nguyên.</p>
        <label>Mật khẩu mới<input name="newPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
        <label>Nhập lại mật khẩu mới<input name="confirmation" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
      </>}
      <button type="submit" className="adm-primary" disabled={busy || !ready}>{busy ? 'Đang xử lý…' : mode === 'forgot' ? 'Gửi liên kết khôi phục' : 'Lưu mật khẩu mới'}</button>
    </form>}
    {mode === 'reset' && !reset && !done && <p role="alert">Liên kết không đầy đủ. Hãy mở liên kết trong email hoặc <Link href="/admin/forgot-password">yêu cầu liên kết mới</Link>.</p>}
    {notice && <p role="status" aria-live="polite">{notice}</p>}
    <Link href="/admin/login" className="adm-back">{done && mode !== 'forgot' ? 'Đăng nhập lại' : 'Trở về đăng nhập'}</Link>
  </div>;
}
