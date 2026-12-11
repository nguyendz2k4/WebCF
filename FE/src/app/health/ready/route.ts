import { bindings } from '@/lib/cloudflare';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const state = await bindings().DB.prepare('SELECT revision, (SELECT Id FROM Product LIMIT 1) AS product FROM BusinessRevision WHERE id=1').first();
    if (!state) throw new Error('Missing D1 migration');
    return Response.json({ status: 'ready' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ status: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

