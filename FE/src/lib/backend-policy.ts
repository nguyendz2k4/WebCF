const resources = 'products|categories|brands|articles';
export function allowedBackendRoute(path: string, method: string): boolean {
  if (path === 'admin/seo') return ['GET', 'PUT'].includes(method);
  if (/^products\/[a-zA-Z0-9_-]+\/reviews$/.test(path)) return ['GET', 'POST'].includes(method);
  if (path === 'admin/reviews') return method === 'GET';
  if (/^admin\/reviews\/[a-zA-Z0-9_-]+\/status$/.test(path)) return method === 'PATCH';
  if (path === 'admin/products/editor') return method === 'POST';
  if (/^admin\/products\/[a-zA-Z0-9_-]+\/editor$/.test(path)) return method === 'PUT';
  if (/^(?:admin\/)?auth\/(login|logout)$/.test(path)) return method === 'POST';
  if (/^admin\/auth\/(forgot-password|reset-password|change-password)$/.test(path)) return method === 'POST';
  if (path === 'auth/register') return method === 'POST';
  if (path === 'auth/me' || path === 'admin/auth/me') return method === 'GET';
  if (path === 'orders') return method === 'GET';
  if (/^orders\/[a-zA-Z0-9_-]+$/.test(path)) return method === 'GET';
  if (path === 'contacts') return method === 'POST';
  if (path === 'newsletter/subscriptions') return method === 'POST';
  if (/^admin\/(products|categories|brands|orders|articles|contacts|customers|payments)$/.test(path) && method === 'GET') return true;
  if (/^admin\/(products|articles)\/[a-zA-Z0-9_-]+\/publish$/.test(path)) return method === 'PATCH';
  if (/^admin\/products\/[a-zA-Z0-9_-]+\/price$/.test(path)) return method === 'PATCH';
  if (/^admin\/(orders|contacts)\/[a-zA-Z0-9_-]+\/status$/.test(path)) return method === 'PATCH';
  if (new RegExp(`^admin/(${resources})$`).test(path)) return method === 'POST';
  return new RegExp(`^admin/(${resources})/[a-zA-Z0-9_-]+$`).test(path) && ['PUT', 'DELETE'].includes(method);
}

export function allowedBackendQuery(path: string, method: string, query: URLSearchParams): boolean {
  if (!query.size) return true;
  if (method !== 'GET' || !(path === 'orders' || /^products\/[a-zA-Z0-9_-]+\/reviews$/.test(path) || /^admin\/(seo|reviews|products|categories|brands|orders|articles|contacts|customers|payments)$/.test(path))) return false;
  return [...query.keys()].every(key => ['page', 'pageSize'].includes(key) && query.getAll(key).length === 1
    && /^[1-9]\d*$/.test(query.get(key) ?? '') && Number(query.get(key)) <= (key === 'pageSize' ? 100 : 1000000));
}

// Browser sessions are independent. Never accept the legacy shared cookie.
export type SessionScope = 'store' | 'admin';
const backendIdentity = '.AspNetCore.Identity.Application';
const identityCookie = /^\.AspNetCore\.Identity\.Application(?:C[1-9]\d*)?$/;
const browserIdentity = (scope: SessionScope) => scope === 'admin' ? '.Aura.Admin.Session' : '.Aura.Store.Session';
export function sessionCookies(header: string, scope: SessionScope = 'store'): string {
  const prefix = browserIdentity(scope);
  return header.split(';').map(part => part.trim()).flatMap(part => {
    const name = part.split('=')[0];
    if (scope === 'store' && name === '.Aura.Cart') return [part];
    if (!name.startsWith(prefix)) return [];
    const suffix = name.slice(prefix.length);
    if (suffix !== '' && !/^C[1-9]\d*$/.test(suffix)) return [];
    return [backendIdentity + suffix + part.slice(name.length)];
  }).join('; ');
}
export function secureSessionCookie(header: string, production: boolean, scope: SessionScope = 'store'): string | null {
  const [pair, ...attributes] = header.split(';').map(part => part.trim());
  const name = pair.split('=')[0];
  let browserPair: string;
  if (identityCookie.test(name)) browserPair = browserIdentity(scope) + pair.slice(backendIdentity.length);
  else if (scope === 'store' && name === '.Aura.Cart') browserPair = pair;
  else return null;
  const expiry = attributes.filter(attribute => /^(expires|max-age)=/i.test(attribute));
  return [browserPair, ...expiry, 'Path=/', 'HttpOnly', 'SameSite=Lax', ...(production ? ['Secure'] : [])].join('; ');
}
