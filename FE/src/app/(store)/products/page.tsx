import PageSeoMedia from '@/components/shared/PageSeoMedia';
import { SITE_URL } from '@/lib/site';
import { withPageSeo } from '@/lib/page-seo';
import React, { Suspense } from 'react';
import { getProducts, getBrands } from '@/lib/public-data';
import Link from 'next/link';
import { PageSchema } from '@/components/shared/PageSchema';
import { permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import { Navbar, AuthModal, Toast } from '@/components/shared';
import { SiteFooter } from '@/components/store';
import { CatalogClientView } from '@/components/catalog';

const baseUrl = SITE_URL;

const catalogMetadata: Metadata = {
  title: 'Bộ Sưu Tập Thiết Bị & Nguyên Liệu Chuẩn Atelier | Aura Coffee Solutions',
  description:
    'Tuyển chọn máy pha cà phê đa nồi hơi, máy xay chuyên nghiệp, máy rang và nguồn hạt đặc sản Cầu Đất, siro 1883 Pháp dành cho các chủ quán specialty café và chuỗi F&B.',
  keywords: [
    'máy pha cà phê espresso',
    'sanremo cafe racer',
    'mahlkonig ek43s',
    'victoria arduino',
    'cà phê cầu đất',
    'siro 1883',
    'matcha uji',
    'aura coffee catalog',
  ],
  alternates: {
    canonical: `${baseUrl}/products`,
  },
  openGraph: {
    title: 'Bộ Sưu Tập Thiết Bị & Nguyên Liệu Chuẩn Atelier | Aura Coffee Solutions',
    description:
      'Tuyển chọn máy pha cà phê đa nồi hơi, máy xay chuyên nghiệp, máy rang và nguồn hạt đặc sản Cầu Đất, siro 1883 Pháp.',
    url: `${baseUrl}/products`,
    siteName: 'Aura Coffee Solutions',
    locale: 'vi_VN',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Bộ Sưu Tập Thiết Bị & Nguyên Liệu Chuẩn Atelier | Aura Coffee Solutions',
    description:
      'Tuyển chọn máy pha cà phê đa nồi hơi, máy xay chuyên nghiệp, máy rang và nguồn hạt đặc sản Cầu Đất, siro 1883 Pháp.',
  },
};

function CatalogLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--cream-base)] pt-28 pb-16">
      <div className="max-w-[var(--container-max)] mx-auto px-6 md:px-12 space-y-8 animate-pulse">
        {/* Header Skeleton */}
        <div className="space-y-4">
          <div className="w-32 h-4 bg-[var(--cream-shadow)] rounded" />
          <div className="w-96 max-w-full h-12 bg-[var(--cream-shadow)] rounded" />
          <div className="w-full max-w-xl h-6 bg-[var(--cream-deep)] rounded" />
        </div>

        {/* Control Bar Skeleton */}
        <div className="w-full h-12 bg-[var(--cream-deep)] rounded-full border border-[var(--cream-shadow)]" />

        {/* Grid Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="space-y-3">
              <div className="w-full aspect-4/3 bg-[var(--cream-deep)] rounded-xl border border-[var(--cream-shadow)]" />
              <div className="w-24 h-3 bg-[var(--cream-shadow)] rounded" />
              <div className="w-48 h-5 bg-[var(--cream-shadow)] rounded" />
              <div className="w-36 h-4 bg-[var(--cream-deep)] rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

type ProductsPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ searchParams }: ProductsPageProps): Promise<Metadata> {
  const query = await searchParams;
  return withPageSeo('/products', { ...catalogMetadata, ...(Object.keys(query).length ? { robots: { index: false, follow: true } } : {}) });
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const query = await searchParams;
  if (Object.keys(query).length > 0 && Object.keys(query).every(key => ['domain', 'category'].includes(key))) {
    const domain = typeof query.domain === 'string' ? query.domain : 'equipment';
    const category = typeof query.category === 'string' && query.category !== 'all' ? `/${encodeURIComponent(query.category)}` : '';
    if (['equipment', 'ingredients'].includes(domain)) permanentRedirect(`/danh-muc/${domain}${category}`);
  }
  const products = await getProducts();
  const brands = await getBrands();
  return (
    <PageSeoMedia path={'/products'}><main className="min-h-screen flex flex-col bg-[var(--cream-base)]">
      <PageSchema name="Thiết Bị & Nguyên Liệu Cà Phê" path="/products" type="CollectionPage" />
      {/* Global Navigation Bar */}
      <Navbar />

      {/* Main Catalog View wrapped in Suspense */}
      <div className="flex-1">
        <Suspense fallback={<CatalogLoadingSkeleton />}>
          <CatalogClientView products={products} />
        </Suspense>
        <nav aria-label="Thương hiệu" className="max-w-[var(--container-max)] mx-auto px-6 md:px-12 py-8 flex flex-wrap gap-4">
          {brands.map(brand => <Link className="border rounded-full px-4 py-3" key={brand.code} href={`/thuong-hieu/${brand.code}`}>{brand.name}</Link>)}
        </nav>
      </div>

      {/* Global Footer */}
      <SiteFooter />

      {/* Global Overlays & Modals */}
      <AuthModal />
      <Toast />
    </main></PageSeoMedia>
  );
}
