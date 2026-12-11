import 'server-only';
import type { ReactNode } from 'react';
import { getPageSeo } from '@/lib/page-seo';
import { SeoMediaProvider } from './SeoImage';

export default async function PageSeoMedia({ path, children }: { path: string; children: ReactNode }) {
  const seo = await getPageSeo(path);
  return <SeoMediaProvider media={seo?.media || []}>{children}</SeoMediaProvider>;
}
