'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';

export type InquiryProduct = { id?: string; name: string; domain?: string };
const InquiryModal = dynamic(() => import('@/components/contact/ProductInquiryModal'), {
  loading: () => <p role="status" className="fixed bottom-6 left-4 z-[100] bg-white rounded p-4 shadow-lg">Đang mở biểu mẫu…</p>,
});
const Context = createContext<((product?: InquiryProduct) => void) | null>(null);
export function InquiryProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<{ product?: InquiryProduct } | null>(null);
  return <Context.Provider value={product => setSelection({ product })}>
    {children}
    {selection && <InquiryModal product={selection.product} onClose={() => setSelection(null)} />}
  </Context.Provider>;
}
export function useInquiry() {
  const open = useContext(Context);
  if (!open) throw new Error('InquiryProvider is required');
  return open;
}
