import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/backend-server';
import SeoManager from '@/components/admin/SeoManager';

export default async function Page() {
  const { session, unavailable } = await getServerSession();
  if (unavailable) return <main className="admin-root adm-loading"><p role="alert">Chưa thể xác minh phiên đăng nhập. Vui lòng tải lại.</p></main>;
  if (!session) redirect('/admin/login');
  if (!session.isAdmin || !session.permissions.includes('Permissions.Seo.View')) return <main className="admin-root adm-loading"><h1>Không có quyền xem cấu hình SEO</h1><Link href="/admin">Về quản trị</Link></main>;
  return <main className="admin-root"><div className="adm-content max-w-5xl mx-auto">
    <Link href="/admin" className="adm-secondary">← Về quản trị</Link>
    <h1 className="text-3xl my-6">SEO từng trang</h1>
    <SeoManager canManage={session.permissions.includes('Permissions.Seo.Manage')} />
  </div></main>;
}
