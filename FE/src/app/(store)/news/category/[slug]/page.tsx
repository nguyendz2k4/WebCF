import PageSeoMedia from '@/components/shared/PageSeoMedia';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { NEWS_TOPICS } from '@/lib/news-categories';
import { getArticles } from '@/lib/public-data';
import { absoluteUrl, buildPublicMetadata } from '@/lib/site';
import { JsonLd } from '@/components/shared/JsonLd';
import { Navbar, AuthModal, Toast } from '@/components/shared';
import { SiteFooter } from '@/components/store';
import { NewsCard } from '@/components/news';
type Props = { params: Promise<{ slug: string }> };
function resolve(slug: string) {
  const topic = NEWS_TOPICS.find(item => item.id === slug);
  if (!topic) notFound();
  return topic;
}
import { withPageSeo } from '@/lib/page-seo';
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const topic = resolve((await params).slug);
  return withPageSeo(
    `/news/category/${topic.id}`,
    buildPublicMetadata({
      canonical: `/news/category/${topic.id}`,
      title: `${topic.label} | Aura Coffee Journal`,
      description: `Tổng hợp bài viết chuyên sâu về ${topic.label.toLocaleLowerCase('vi')}, xu hướng thiết bị pha chế và vận hành quán từ Aura Coffee Solutions.`,
      keywords: [topic.label, 'Aura Coffee Journal', 'tin tức cà phê', 'specialty coffee'],
    }),
  );
}
export default async function Page({ params }: Props) {
  const topic = resolve((await params).slug);
  const articles = (await getArticles()).filter(item => item.category === topic.id);
  const url = absoluteUrl(`/news/category/${topic.id}`);
  return <PageSeoMedia path={`/news/category/${topic.id}`}><main className="min-h-screen flex flex-col bg-[var(--cream-base)]"><Navbar />
    <JsonLd data={{ '@context': 'https://schema.org', '@graph': [
      { '@type': 'CollectionPage', name: topic.label, url, mainEntity: { '@type': 'ItemList', itemListElement: articles.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.title, url: absoluteUrl(`/news/${item.slug}`) })) } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Trang Chủ', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: 'Tin Tức', item: absoluteUrl('/news') },
        { '@type': 'ListItem', position: 3, name: topic.label, item: url },
      ] },
    ] }} />
    <div className="w-full max-w-[var(--container-max)] mx-auto px-6 md:px-12 pt-28 pb-16 flex-1">
      <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 mb-6 text-sm"><Link href="/">Trang Chủ</Link><span aria-hidden="true">/</span><Link href="/news">Tin Tức</Link><span aria-hidden="true">/</span><span aria-current="page">{topic.label}</span></nav>
      <h1 className="font-serif text-4xl md:text-5xl mb-6">{topic.label}</h1>
      <nav aria-label="Chủ đề bài viết" className="flex flex-wrap gap-3 mb-8"><Link className="border rounded-full px-4 py-3" href="/news">Tất cả</Link>{NEWS_TOPICS.map(item => <Link className="border rounded-full px-4 py-3" key={item.id} href={`/news/category/${item.id}`} aria-current={item.id === topic.id ? 'page' : undefined}>{item.label}</Link>)}</nav>
      {articles.length ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">{articles.map(article => <NewsCard key={article.id} article={article} />)}</div> : <p>Chưa có bài viết trong chủ đề này.</p>}
    </div><SiteFooter /><AuthModal /><Toast /></main></PageSeoMedia>;
}
