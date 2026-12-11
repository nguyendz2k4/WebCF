import { bindings } from '@/lib/cloudflare';
import { validImageName } from '@/lib/product-images';

export const runtime = 'nodejs';
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!validImageName(name)) return new Response(null, { status: 404 });
  try {
    const object = await bindings().UPLOADS.get(name);
    if (!object) return new Response(null, { status: 404 });
    return new Response(object.body, { headers: {
      'ETag': object.httpEtag, 'Content-Type': 'image/webp', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable',
    } });
  } catch { return new Response(null, { status: 503 }); }
}
