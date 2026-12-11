import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Product } from '@/types/product';
import { Navbar, AuthModal, Toast } from '@/components/shared';
import { SiteFooter } from '@/components/store';
import { JsonLd } from '@/components/shared/JsonLd';
import { absoluteUrl } from '@/lib/site';
import { CollectionProducts } from './CollectionProducts';

export async function CollectionPage({ title, description, path, products, page, links = [], parent }: {
  title: string; description: string; path: string; products: Product[]; page: number;
  links?: { name: string; href: string }[]; parent?: { name: string; href: string };
}) {
  const pages = Math.max(1, Math.ceil(products.length / 12));
  if (!Number.isSafeInteger(page) || page < 1 || page > pages) notFound();
  const visible = products.slice((page - 1) * 12, page * 12);
  const breadcrumbs = [{ name: 'Trang Chủ', href: '/' }, ...(parent ? [parent] : []), { name: title, href: path }];
  return <main className="min-h-screen flex flex-col bg-[var(--cream-base)]">
    <Navbar />
    <JsonLd data={{ '@context': 'https://schema.org', '@graph': [
      { '@type': 'CollectionPage', name: title, description, url: absoluteUrl(path + (page > 1 ? `?page=${page}` : '')),
        mainEntity: { '@type': 'ItemList', itemListElement: visible.map((product, index) => ({ '@type': 'ListItem', position: (page - 1) * 12 + index + 1, url: absoluteUrl(`/products/${product.slug}`), name: product.name })) } },
      { '@type': 'BreadcrumbList', itemListElement: breadcrumbs.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: absoluteUrl(item.href) })) },
    ] }} />
    <div className="w-full max-w-[var(--container-max)] mx-auto px-6 md:px-12 pt-28 pb-16 flex-1">
      <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-sm mb-6">
        {breadcrumbs.map((item, index) => <span key={item.href}>{index > 0 && <span aria-hidden="true"> / </span>}
          {index === breadcrumbs.length - 1 ? <span aria-current="page">{item.name}</span> : <Link href={item.href}>{item.name}</Link>}</span>)}
      </nav>
      <h1 className="font-serif text-4xl md:text-5xl mb-4">{title}{page > 1 ? ` — Trang ${page}` : ''}</h1>
      <p className="max-w-3xl mb-6">{description}</p>
      <nav aria-label="Khám phá danh mục" className="flex flex-wrap gap-3 mb-8">{links.map(link => <Link className="border rounded-full px-4 py-3 text-sm" key={link.href} href={link.href}>{link.name}</Link>)}</nav>
      <p className="text-sm mb-6">{products.length} sản phẩm</p>
      {visible.length ? <CollectionProducts products={visible} /> : <p>Chưa có sản phẩm trong danh mục này. Vui lòng liên hệ để được tư vấn.</p>}
      {pages > 1 && <nav aria-label="Phân trang sản phẩm" className="flex flex-wrap justify-center gap-3 mt-10">
        {page > 1 && <Link className="p-3 border rounded" href={page === 2 ? path : `${path}?page=${page - 1}`}>Trang trước</Link>}
        <span className="p-3" aria-current="page">Trang {page} / {pages}</span>
        {page < pages && <Link className="p-3 border rounded" href={`${path}?page=${page + 1}`}>Trang sau</Link>}
      </nav>}
    </div><SiteFooter /><AuthModal /><Toast />
  </main>;
}
