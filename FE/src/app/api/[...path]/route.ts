import { bindings } from '@/lib/cloudflare';
import { NextRequest } from 'next/server';
import { dispatch, identityCookie } from '../../../../server/api.mjs';
import { readLimited } from '@/lib/limited-body';

// Compatibility entry point for direct API clients. The storefront uses /api/backend.
export const runtime = 'nodejs';
async function handle(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const fail = (status: number) => Response.json({ success: false, message: 'Yêu cầu không hợp lệ.' }, { status, headers: { 'Cache-Control': 'no-store' } });
  if (path.some(p => !/^[A-Za-z0-9_-]+$/.test(p))) return fail(404);
  let body = {};
  if (request.method !== 'GET') {
    // Browser mutations go through the scoped cookie gateway and its origin checks.
    if (request.headers.has('sec-fetch-site') || request.headers.has('origin') || request.headers.has('referer')) return fail(403);
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return fail(415);
    try { body = JSON.parse(await readLimited(request.body, 1048576)); }
    catch (e) { return fail(e instanceof RangeError ? 413 : 400); }
  }
  const bearer = /^Bearer ([\w.-]+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  return dispatch(bindings().DB, path.join('/'), request.method, request.nextUrl.searchParams, body, bearer ?? request.cookies.get(identityCookie)?.value, 'direct', true);
}
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };

