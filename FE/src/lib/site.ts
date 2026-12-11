/** Canonical public origin shared by metadata, robots, sitemap and JSON-LD. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://coffeenowservices.vn').replace(/\/+$/, '');

export function absoluteUrl(path: string): string {
  return new URL(path, `${SITE_URL}/`).toString();
}
