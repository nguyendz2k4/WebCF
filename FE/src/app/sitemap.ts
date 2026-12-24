import type { MetadataRoute } from 'next';
import { getProducts, getArticles, getCategories, getBrands } from '@/lib/public-data';
import { absoluteUrl } from '@/lib/site';
import { NEWS_TOPICS } from '@/lib/news-categories';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Do not publish a partial sitemap when the upstream fails.
  const [products, articles, categories, brands] = await Promise.all([
    getProducts(),
    getArticles(),
    getCategories(),
    getBrands(),
  ]);

  const staticRoutes: {
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
  }[] = [
    { path: '/', changeFrequency: 'weekly', priority: 1.0 },
    { path: '/products', changeFrequency: 'daily', priority: 0.9 },
    { path: '/danh-muc/equipment', changeFrequency: 'daily', priority: 0.9 },
    { path: '/danh-muc/ingredients', changeFrequency: 'daily', priority: 0.9 },
    { path: '/contact', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/news', changeFrequency: 'weekly', priority: 0.7 },
    { path: '/privacy-policy', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/terms', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/chinh-sach-doi-tra', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/chinh-sach-van-chuyen', changeFrequency: 'yearly', priority: 0.4 },
  ];

  const routes: MetadataRoute.Sitemap = staticRoutes.map(({ path, changeFrequency, priority }) => ({
    url: absoluteUrl(path),
    changeFrequency,
    priority,
  }));

  routes.push(
    ...NEWS_TOPICS.map(topic => ({
      url: absoluteUrl(`/news/category/${topic.id}`),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
  );

  routes.push(
    ...categories.map(category => ({
      url: absoluteUrl(`/danh-muc/${category.domain}/${category.code}`),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  );

  routes.push(
    ...brands.map(brand => ({
      url: absoluteUrl(`/thuong-hieu/${brand.code}`),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  );

  // Omit lastmod until the API supplies the actual last significant edit.
  routes.push(
    ...products.map(product => {
      const images = product.images.filter(Boolean).map(absoluteUrl);
      return {
        url: absoluteUrl(`/products/${product.slug}`),
        changeFrequency: 'weekly' as const,
        priority: 0.8,
        ...(images.length > 0 ? { images } : {}),
      };
    }),
  );

  routes.push(
    ...articles.map(article => ({
      url: absoluteUrl(`/news/${article.slug}`),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
      ...(article.coverImage ? { images: [absoluteUrl(article.coverImage)] } : {}),
    })),
  );

  return Array.from(new Map(routes.map(route => [route.url, route])).values());
}
