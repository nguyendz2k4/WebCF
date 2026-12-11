import { absoluteUrl, SITE_URL } from '@/lib/site';
import { JsonLd } from './JsonLd';

export function PageSchema({ name, path, type = 'WebPage' }: { name: string; path: string; type?: 'WebPage' | 'ContactPage' | 'CollectionPage' }) {
  return <JsonLd data={{ '@context': 'https://schema.org', '@graph': [{ '@type': type,
    '@id': `${absoluteUrl(path)}#webpage`, url: absoluteUrl(path), name, inLanguage: 'vi-VN',
    isPartOf: { '@id': `${SITE_URL}/#website` }, publisher: { '@id': `${SITE_URL}/#organization` },
    breadcrumb: { '@id': `${absoluteUrl(path)}#breadcrumb` },
  }, { '@type': 'BreadcrumbList', '@id': `${absoluteUrl(path)}#breadcrumb`, itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Trang Chủ', item: absoluteUrl('/') },
    { '@type': 'ListItem', position: 2, name, item: absoluteUrl(path) },
  ] }] }} />;
}
