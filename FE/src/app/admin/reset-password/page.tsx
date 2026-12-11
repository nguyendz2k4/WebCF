import AdminPasswordForm from '@/components/admin/AdminPasswordForm';

export default function ResetPasswordPage() {
  return <main className="admin-root adm-password-page"><section className="adm-login-box">
    <span className="adm-eyebrow">AURA WORKSPACE</span>
    <h1>Đặt lại mật khẩu quản trị</h1>
    <AdminPasswordForm mode="reset" />
  </section></main>;
}
