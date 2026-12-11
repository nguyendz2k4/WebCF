'use client';
import type { Product } from '@/types/product';
import { useInquiry } from '@/stores/InquiryContext';

export function ProductDetailClientActions({ product }: { product: Product }) {
  const openInquiry = useInquiry();
  return <div id="product-main-cta" className="space-y-3">
    <button type="button" onClick={() => openInquiry(product)} className="w-full inline-flex items-center justify-center py-3 px-6 rounded-full font-semibold bg-[var(--espresso-ink)] text-[var(--cream-base)]">Liên hệ tư vấn</button>
    <p className="text-sm text-[var(--espresso-mid)]">Để lại thông tin để được tư vấn cấu hình, báo giá và giải đáp về sản phẩm.</p>
  </div>;
}
