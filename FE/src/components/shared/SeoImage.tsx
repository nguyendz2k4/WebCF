'use client';
import { createContext, useContext, type ImgHTMLAttributes, type ReactNode } from 'react';
import NextImage, { type ImageProps } from 'next/image';
import { seoImageAttributes, type PageSeo } from '@/lib/page-seo-metadata';

const MediaContext = createContext<PageSeo['media']>([]);
export function SeoMediaProvider({ media, children }: { media: PageSeo['media']; children: ReactNode }) {
  return <MediaContext.Provider value={media}>{children}</MediaContext.Provider>;
}
export default function SeoImage({ src, alt, title, ...props }: ImageProps) {
  const media = useContext(MediaContext);
  const url = typeof src === 'string' ? src : 'default' in src ? src.default.src : src.src;
  // Uploaded WebP files are resized on ingest and served by the R2 media route.
  const unoptimized = url.startsWith('/media/products/') || props.unoptimized;
  return <NextImage {...props} unoptimized={unoptimized} src={src} {...seoImageAttributes(media, url, alt, title)} />;
}
export function SeoPlainImage({ src, alt = '', title, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const media = useContext(MediaContext);
  // Product editorial blocks have variable intrinsic dimensions.
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...props} src={src} {...seoImageAttributes(media, typeof src === 'string' ? src : '', alt, title)} />;
}
