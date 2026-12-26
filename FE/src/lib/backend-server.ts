import { bindings } from '@/lib/cloudflare';
import 'server-only';
import { cookies } from 'next/headers';
import { parseSession, type Session } from './contracts';
import { sessionCookies } from './backend-policy';

import { dispatch, identityCookie } from '../../server/api.mjs';
import type { SessionScope } from './backend-policy';

export function backendUrl(path: string): URL {
  return new URL(path, 'http://aura.internal/api/');
}

// Server Components and the browser gateway share the same in-process API.
// Isolated UI contract tests can supply their loopback fixture explicitly.
export async function backendRequest(url: URL, init: RequestInit = {}, scope: SessionScope = 'store', limit = false): Promise<Response> {
  const fixture = process.env.AURA_TEST_API_URL;
  if (fixture) {
    const target = new URL(fixture);
    if (!['127.0.0.1','localhost'].includes(target.hostname)) throw new Error('Expected a local test fixture');
    target.pathname = url.pathname;
    target.search = url.search;
    return fetch(target, init);
  }
  const cookie = new Headers(init.headers).get('cookie')?.split(';').map(s => s.trim()).find(s => s.startsWith(identityCookie + '='))?.slice(identityCookie.length + 1);
  return dispatch(bindings().DB, url.pathname.slice(5), init.method ?? 'GET', url.searchParams, init.body ? JSON.parse(String(init.body)) : {}, cookie, scope, limit);
}

export async function getServerSession(scope: SessionScope = 'admin'): Promise<{ session: Session | null; unavailable: boolean }> {
  const cookie = sessionCookies((await cookies()).toString(), scope);
  if (!cookie) return { session: null, unavailable: false };
  try {
    const response = await backendRequest(backendUrl('auth/me'), {
      headers: { Cookie: cookie, Accept: 'application/json' }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
    }, scope);
    if (response.status === 401) return { session: null, unavailable: false };
    if (!response.ok) throw new Error('Session unavailable');
    return { session: parseSession(await response.json()), unavailable: false };
  } catch { return { session: null, unavailable: true }; }
}
