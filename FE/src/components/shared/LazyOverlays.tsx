'use client';

import dynamic from 'next/dynamic';
import { useApp } from '@/stores/AppContext';

function LoadingOverlay() {
  return <p role="status" className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] rounded-lg px-5 py-3 bg-[var(--espresso-ink)] text-[var(--cream-base)] shadow-lg">Đang mở…</p>;
}
const Auth = dynamic(() => import('./AuthModal').then(module => module.AuthModal), { loading: LoadingOverlay });

export function AuthModal() {
  const { isAuthModalOpen } = useApp();
  return isAuthModalOpen ? <Auth /> : null;
}
