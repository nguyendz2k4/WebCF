'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/stores/AppContext';
import { apiRequest, errorMessage } from '@/lib/api-client';
import { parseOrderHistory, orderStatusLabel, formatOrderMoney, type OrderDocument } from '@/lib/order-document';
export function OrderHistory() {
  const { user, authLoading, setIsAuthModalOpen, setAuthModalMode } = useApp();
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<{ owner: string; page: number; items: OrderDocument[]; totalItems: number } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { setPage(1); }, [user?.id]);
  useEffect(() => {
    setData(null); setError('');
    if (!user) return;
    const controller = new AbortController();
    apiRequest(`/orders?page=${page}&pageSize=10`, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setData({ ...parseOrderHistory(value), owner: user.id, page });
    }).catch(error => { if (!controller.signal.aborted) setError(errorMessage(error)); });
    return () => controller.abort();
  }, [user?.id, page, revision]);
  const current = data?.owner === user?.id && data?.page === page ? data : null;
  return <section className="max-w-3xl mx-auto py-12 px-5 space-y-6"><h1 className="font-serif text-3xl">Đơn hàng của tôi</h1><p>Xem chi tiết, theo dõi thanh toán và in hoặc lưu phiếu đơn hàng.</p>
    {authLoading ? <p role="status">Đang kiểm tra tài khoản…</p> : !user ? <button className="underline" onClick={() => { setAuthModalMode('login'); setIsAuthModalOpen(true); }}>Đăng nhập để xem đơn hàng</button>
      : error ? <div role="alert"><p>{error}</p><button className="underline mt-3" onClick={() => setRevision(x => x + 1)}>Thử lại</button></div>
      : !current ? <p role="status">Đang tải đơn hàng…</p>
      : <><ul className="space-y-4">{current.items.map(order => <li key={order.id} className="rounded-xl border border-[var(--cream-shadow)] bg-white p-5 space-y-2"><p className="font-semibold break-all">{order.orderCode}</p><p>{new Date(order.createdAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} · {orderStatusLabel(order.status)}</p><p>{formatOrderMoney(order.total)} · {order.paymentStatus}</p><Link className="inline-block underline py-2" href={`/thank-you?orderId=${encodeURIComponent(order.id)}`}>Xem phiếu đơn hàng</Link></li>)}</ul>
      {current.totalItems === 0 ? <p>Bạn chưa có đơn hàng nào. <Link className="underline" href="/products">Khám phá sản phẩm</Link></p> : <nav aria-label="Phân trang đơn hàng" className="flex items-center justify-between gap-4"><button disabled={page <= 1} className="disabled:opacity-40 underline p-2" onClick={() => setPage(x => x - 1)}>Trang trước</button><span>Trang {page}</span><button disabled={page * 10 >= current.totalItems} className="disabled:opacity-40 underline p-2" onClick={() => setPage(x => x + 1)}>Trang sau</button></nav>}</>}
  </section>;
}
