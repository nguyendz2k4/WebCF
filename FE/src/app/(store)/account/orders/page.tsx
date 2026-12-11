import type { Metadata } from 'next';
import { Navbar, AuthModal, Toast } from '@/components/shared';
import { SiteFooter } from '@/components/store';
import { OrderHistory } from './OrderHistory';
export const metadata: Metadata = { title: 'Đơn hàng của tôi | Aura Coffee', robots: { index: false, follow: false } };
export default function OrdersPage() {
  return <main className="min-h-screen flex flex-col bg-[var(--cream-base)]"><Navbar /><div className="flex-1 pt-28 pb-16"><OrderHistory /></div><SiteFooter /><AuthModal /><Toast /></main>;
}
