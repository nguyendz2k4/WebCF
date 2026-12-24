import type { Metadata } from 'next';

/** Canonical public origin shared by metadata, robots, sitemap and JSON-LD. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://coffeenowservices.vn').replace(/\/+$/, '');
export const SITE_NAME = 'Aura Coffee Solutions';
export const DEFAULT_OG_IMAGE_PATH = '/images/og-default.png';

export function absoluteUrl(path: string): string {
  return new URL(path, `${SITE_URL}/`).toString();
}

export const DEFAULT_OG_IMAGE = {
  url: DEFAULT_OG_IMAGE_PATH,
  width: 1200,
  height: 630,
  alt: 'Aura Coffee Solutions — Hệ Sinh Thái Giải Pháp Cà Phê Toàn Diện',
} as const;

type PublicMetadataOptions = {
  canonical: string;
  title: string;
  description: string;
  keywords?: string[];
  type?: 'website' | 'article';
  ogTitle?: string;
  images?: { url: string; width?: number; height?: number; alt?: string }[];
  publishedTime?: string;
  robots?: Metadata['robots'];
};

export function buildPublicMetadata({
  canonical,
  title,
  description,
  keywords,
  type = 'website',
  ogTitle,
  images,
  publishedTime,
  robots,
}: PublicMetadataOptions): Metadata {
  const validImages = images?.filter(item => Boolean(item.url?.trim()));
  const resolvedImages = validImages && validImages.length > 0 ? validImages : [DEFAULT_OG_IMAGE];
  const shareTitle = ogTitle ?? title;
  const canonicalUrl = canonical.startsWith('http') ? canonical : absoluteUrl(canonical);
  return {
    title,
    description,
    ...(keywords?.length ? { keywords } : {}),
    ...(robots ? { robots } : {}),
    alternates: { canonical },
    openGraph: {
      title: shareTitle,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      locale: 'vi_VN',
      type,
      ...(type === 'article' && publishedTime ? { publishedTime } : {}),
      images: resolvedImages,
    },
    twitter: {
      card: 'summary_large_image',
      title: shareTitle,
      description,
      images: resolvedImages.map(item => item.url),
    },
  };
}
