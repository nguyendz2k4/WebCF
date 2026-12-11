'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { apiRequest, errorMessage } from '@/lib/api-client';
import { parseOrderDocument, type OrderDocument } from '@/lib/order-document';
import { OrderDocumentView } from '@/components/shared/OrderDocumentView';
import { useApp } from '@/stores/AppContext';

export function ThankYouClientView() {
  const params = useSearchParams();
  const id = params.get('orderId');
  const { user, authLoading, setIsAuthModalOpen, setAuthModalMode } = useApp();
  const [loaded, setLoaded] = useState<{ owner: string; receipt: OrderDocument } | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    setLoaded(null); setError('');
    if (!user) return;
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) { setError('Không tìm thấy mã đơn hàng hợp lệ.'); return; }
    const controller = new AbortController();
    apiRequest('/orders/' + encodeURIComponent(id), { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setLoaded({ owner: user.id, receipt: parseOrderDocument(value) });
    }).catch(error => { if (!controller.signal.aborted) setError(errorMessage(error)); });
    return () => controller.abort();
  }, [id, revision, user?.id]);
  const receipt = loaded?.owner === user?.id && loaded?.receipt.id === id ? loaded.receipt : null;
  return <section className="order-document-page max-w-3xl mx-auto py-12 px-5 space-y-5">
    <h1 className="print:hidden font-serif text-3xl">Thông tin đơn hàng</h1>
    {authLoading ? <p role="status">Đang kiểm tra tài khoản…</p> : !user ? <div><p>Đăng nhập tài khoản đã đặt hàng để xem phiếu.</p><button className="underline mt-3" onClick={() => { setAuthModalMode('login'); setIsAuthModalOpen(true); }}>Đăng nhập</button></div>
      : error ? <div role="alert"><p>{error}</p><button className="underline mt-3" onClick={() => setRevision(value => value + 1)}>Thử lại</button></div>
      : receipt ? <OrderDocumentView receipt={receipt} /> : <p role="status">Đang xác minh đơn hàng…</p>}
    <nav className="print:hidden flex flex-wrap gap-5"><Link className="underline" href="/account/orders">Đơn hàng của tôi</Link><Link className="underline" href="/products">Tiếp tục xem sản phẩm</Link></nav>
  </section>;
}
