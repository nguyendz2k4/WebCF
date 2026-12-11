import type { Metadata } from 'next';

export type PageSeo = { path: string; title: string; description: string; keywords: string; media: { url: string; alt: string; title: string }[] };

export function seoImageAttributes(media: PageSeo['media'], src: string, alt: string, title?: string) {
  // Empty alt is intentional for decorative images and gallery thumbnails.
  const match = alt ? media.find(item => item.url === src) : undefined;
  return match ? { alt: match.alt, title: match.title || undefined } : { alt, title };
}

// Only editorial fields may override generated metadata. URLs, robots, schema and
// publication facts remain owned by the route and its actual public content.
export function applyPageSeo(base: Metadata, seo: PageSeo | null, page = 1): Metadata {
  if (!seo) return base;
  const title = seo.title.trim() ? seo.title.trim() + (page > 1 ? ` — Trang ${page}` : '') : undefined;
  const description = seo.description.trim() || undefined;
  const keywords = seo.keywords.trim() || undefined;
  return {
    ...base,
    ...(title ? { title: { absolute: title } } : {}),
    ...(description ? { description } : {}),
    ...(keywords ? { keywords: keywords.split(',').map(value => value.trim()).filter(Boolean) } : {}),
    ...(title || description ? {
      openGraph: { ...base.openGraph, ...(title ? { title } : {}), ...(description ? { description } : {}) },
      twitter: { ...base.twitter, ...(title ? { title } : {}), ...(description ? { description } : {}) },
    } : {}),
  };
}
