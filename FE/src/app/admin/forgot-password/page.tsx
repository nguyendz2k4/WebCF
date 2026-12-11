import AdminPasswordForm from '@/components/admin/AdminPasswordForm';

export default function ForgotPasswordPage() {
  return <main className="admin-root adm-password-page"><section className="adm-login-box">
    <span className="adm-eyebrow">AURA WORKSPACE</span>
    <h1>Quên mật khẩu quản trị</h1>
    <p>Nhập email đăng nhập để nhận liên kết đặt lại mật khẩu.</p>
    <AdminPasswordForm mode="forgot" />
  </section></main>;
}
