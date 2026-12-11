import type { MetadataRoute } from 'next';
import { getProducts, getArticles, getCategories, getBrands } from '@/lib/public-data';
import { absoluteUrl } from '@/lib/site';
import { NEWS_TOPICS } from '@/lib/news-categories';
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Do not publish a partial sitemap when the upstream fails.
  const [products, articles, categories, brands] = await Promise.all([getProducts(), getArticles(), getCategories(), getBrands()]);
  const routes: MetadataRoute.Sitemap = [
    '/', '/products', '/news', '/contact', '/privacy-policy', '/terms',
    '/chinh-sach-doi-tra', '/chinh-sach-van-chuyen',
    '/danh-muc/equipment', '/danh-muc/ingredients',
  ].map(path => ({ url: absoluteUrl(path) }));
  routes.push(...NEWS_TOPICS.map(topic => ({ url: absoluteUrl(`/news/category/${topic.id}`) })));
  routes.push(...categories.map(category => ({ url: absoluteUrl(`/danh-muc/${category.domain}/${category.code}`) })));
  routes.push(...brands.map(brand => ({ url: absoluteUrl(`/thuong-hieu/${brand.code}`) })));
  // Omit lastmod until the API supplies the actual last significant edit.
  routes.push(...products.map(product => ({
    url: absoluteUrl('/products/' + product.slug),
    images: product.images.map(absoluteUrl),
  })));
  routes.push(...articles.map(article => ({
    url: absoluteUrl('/news/' + article.slug),
    images: [absoluteUrl(article.coverImage)],
  })));
  return Array.from(new Map(routes.map(route => [route.url, route])).values());
}
