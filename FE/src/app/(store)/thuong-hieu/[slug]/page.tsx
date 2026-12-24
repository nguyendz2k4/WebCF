import PageSeoMedia from '@/components/shared/PageSeoMedia';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getBrands, getProducts } from '@/lib/public-data';
import { CollectionPage } from '@/components/catalog/CollectionPage';
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };
async function resolve(slug: string) {
  const brand = (await getBrands()).find(item => item.code === slug);
  if (!brand) notFound();
  return { ...brand, title: brand.name, path: `/thuong-hieu/${brand.code}`, description: `Khám phá sản phẩm ${brand.name} tại Aura Coffee Solutions. So sánh thông số, xem giá và nhận tư vấn lựa chọn sản phẩm phù hợp.` };
}
import { withPageSeo } from '@/lib/page-seo';
import { buildPublicMetadata } from '@/lib/site';
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const data = await resolve((await params).slug);
  const page = Number((await searchParams).page || 1);
  const canonical = data.path + (page > 1 ? `?page=${page}` : '');
  const fullTitle = `${data.title}${page > 1 ? ` — Trang ${page}` : ''} | Aura Coffee Solutions`;
  return withPageSeo(
    data.path,
    buildPublicMetadata({
      canonical,
      title: fullTitle,
      ogTitle: data.title,
      description: data.description,
      keywords: [data.title, `sản phẩm ${data.title}`, 'Aura Coffee Solutions', 'thiết bị cà phê chính hãng'],
    }),
    page,
  );
}
export default async function Page({ params, searchParams }: Props) {
  const data = await resolve((await params).slug);
  const products = (await getProducts()).filter(item => item.brand === data.name);
  return <PageSeoMedia path={data.path}><CollectionPage {...data} products={products} page={Number((await searchParams).page || 1)}
    parent={{ name: 'Sản phẩm', href: '/products' }} links={(await getBrands()).map(item => ({ name: item.name, href: `/thuong-hieu/${item.code}` }))} /></PageSeoMedia>;
}
