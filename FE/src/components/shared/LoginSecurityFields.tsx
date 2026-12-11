'use client';
import type { LoginSecurity } from '@/lib/login-security';

export default function LoginSecurityFields({ challenge }: { challenge: LoginSecurity | null }) {
  if (!challenge) return null;
  return <fieldset style={{ display: 'grid', gap: 12, border: '1px solid #b8a894', padding: 16 }}>
    <legend>Xác minh tài khoản</legend>
    {challenge.sharedKey && <div>
      <p>Thêm tài khoản AuraCoffee trong ứng dụng Authenticator, chọn nhập khóa thiết lập và mã theo thời gian. Nhập mã 6 số để hoàn tất trong 5 phút.</p>
      <code style={{ display: 'block', overflowWrap: 'anywhere', userSelect: 'all', margin: '8px 0' }}>{challenge.sharedKey}</code>
      <small>Giữ kín khóa này. Chưa có phiên đăng nhập cho đến khi xác minh thành công.</small>
    </div>}
    {challenge.requiresMfa && <>
      <label>Mã Authenticator<input name="twoFactorCode" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="6 chữ số" /></label>
      {!challenge.sharedKey && <label>Hoặc mã khôi phục<input name="recoveryCode" autoComplete="off" maxLength={32} placeholder="Mã dùng một lần" /></label>}
    </>}
    {challenge.requiresPasswordChange && <label>Mật khẩu mới
      <input name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
      <small>Dùng 8–128 ký tự, ít nhất 5 ký tự khác nhau; tránh chuỗi phổ biến và tên cửa hàng.</small>
    </label>}
  </fieldset>;
}

export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return <section role="status" style={{ display: 'grid', gap: 12, padding: 16, border: '1px solid #b8a894' }}>
    <h3>Lưu mã khôi phục MFA</h3>
    <p>Mỗi mã chỉ dùng một lần khi mất Authenticator. Lưu trong trình quản lý mật khẩu; các mã này chỉ hiển thị lần này.</p>
    <pre style={{ userSelect: 'all' }}>{codes.join('\n')}</pre>
    <button type="button" onClick={onDone}>Tôi đã lưu mã — tiếp tục</button>
  </section>;
}
