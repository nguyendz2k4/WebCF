import PageSeoMedia from '@/components/shared/PageSeoMedia';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProducts, getCategories } from '@/lib/public-data';
import { CollectionPage } from '@/components/catalog/CollectionPage';

type Props = { params: Promise<{ slugs: string[] }>; searchParams: Promise<{ page?: string }> };
async function resolve(slugs: string[]) {
  const [domain, code] = slugs;
  if (slugs.length > 2 || !['equipment', 'ingredients'].includes(domain)) notFound();
  const categories = (await getCategories()).filter(item => item.domain === domain);
  const category = code ? categories.find(item => item.code === code) : undefined;
  if (code && !category) notFound();
  const domainTitle = domain === 'equipment' ? 'Thiết Bị Cà Phê' : 'Nguyên Liệu Pha Chế';
  const title = category?.name || domainTitle;
  return { domain, code, title, domainTitle, categories, path: `/danh-muc/${slugs.join('/')}`,
    description: `Khám phá ${title.toLocaleLowerCase('vi')} tại Aura Coffee Solutions. Xem thông tin sản phẩm, giá và lựa chọn giải pháp phù hợp cho quán cà phê của bạn.` };
}
import { withPageSeo } from '@/lib/page-seo';
import { buildPublicMetadata } from '@/lib/site';
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const data = await resolve((await params).slugs);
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
      keywords: [data.title, data.domainTitle, 'Aura Coffee Solutions', 'thiết bị cà phê', 'nguyên liệu pha chế'],
    }),
    page,
  );
}
export default async function Page({ params, searchParams }: Props) {
  const data = await resolve((await params).slugs);
  const products = (await getProducts()).filter(item => item.domain === data.domain && (!data.code || item.category === data.code));
  return <PageSeoMedia path={data.path}><CollectionPage {...data} products={products} page={Number((await searchParams).page || 1)}
    parent={data.code ? { name: data.domainTitle, href: `/danh-muc/${data.domain}` } : { name: 'Sản phẩm', href: '/products' }}
    links={data.categories.map(item => ({ name: item.name, href: `/danh-muc/${data.domain}/${item.code}` }))} /></PageSeoMedia>;
}
