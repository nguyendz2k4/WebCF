import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { backendUrl, backendRequest } from './backend-server';
import { isRecord } from './contracts';
import { isSafeImageUrl } from './security';
import { applyPageSeo, type PageSeo } from './page-seo-metadata';

export const getPageSeo = cache(async (path: string): Promise<PageSeo | null> => {
  // App Service pings / every five minutes with this documented user agent.
  // A process warmup must not wake the serverless database and defeat auto-pause.
  if ((await headers()).get('user-agent') === 'AlwaysOn') return null;
  // Optional metadata must not take the storefront down during an API outage or
  // rolling deployment. Do not cache failed lookups across requests.
  try {
    const url = backendUrl('catalog/seo'); url.searchParams.set('path', path);
    const response = await backendRequest(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3000), headers: { Accept: 'application/json' } });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    if (!isRecord(body) || body.success !== true || !isRecord(body.data)) return null;
    const data = body.data;
    if (data.path !== path || !['title', 'description', 'keywords'].every(key => typeof data[key] === 'string')
      || !Array.isArray(data.media) || data.media.length > 30 || !data.media.every(item => isRecord(item)
        && typeof item.url === 'string' && isSafeImageUrl(item.url) && typeof item.alt === 'string' && typeof item.title === 'string')) return null;
    return { path, title: String(data.title), description: String(data.description), keywords: String(data.keywords), media: data.media as PageSeo['media'] };
  } catch { return null; }
});

export async function withPageSeo(path: string, base: Metadata, page = 1): Promise<Metadata> {
  return applyPageSeo(base, await getPageSeo(path), page);
}
