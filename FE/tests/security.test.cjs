const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { serializeJsonLd, isSafeImageUrl, csvCell, isSameOriginMutation, contentSecurityPolicy } = require('../src/lib/security.ts');
const { allowedBackendRoute, allowedBackendQuery, sessionCookies, secureSessionCookie } = require('../src/lib/backend-policy.ts');
const { apiRequest, ApiError } = require('../src/lib/api-client.ts');

test('API client unwraps BE data for cart and checkout and rejects failed envelopes', async () => {
  const previous = global.fetch;
  try {
    global.fetch = async () => Response.json({ success: true, data: { items: [], totalAmount: 0 } });
    assert.deepEqual(await apiRequest('/cart'), { items: [], totalAmount: 0 });
    global.fetch = async () => Response.json({ success: false, data: { items: [] } });
    await assert.rejects(apiRequest('/cart'), error => error instanceof ApiError && error.status === 502);
  } finally { global.fetch = previous; }
});

test('JSON-LD cannot close its script element, while data round-trips intact', () => {
  const payload = { name: '</script><script>globalThis.pwned=1</script>&\u2028\u2029' };
  const encoded = serializeJsonLd(payload);
  assert.ok(!encoded.includes('<') && !encoded.includes('>') && !encoded.includes('&'));
  assert.deepEqual(JSON.parse(encoded), payload);
});
test('image sources reject executable schemes, external hosts and credentials', () => {
  for (const url of ['javascript:alert(1)', 'data:image/svg+xml,<svg onload=alert(1)>', '//evil.test/a', '/\\evil.test/a', 'https://evil.test/a', 'https://user@images.unsplash.com/a', 'https://images.unsplash.com:444/a']) assert.equal(isSafeImageUrl(url), false, url);
  assert.equal(isSafeImageUrl('/images/a.png'), true);
  assert.equal(isSafeImageUrl('https://images.unsplash.com/a?w=100'), true);
});
test('CSV escapes formulas even behind leading whitespace and quotes', () => {
  for (const value of ['=1+1', ' +CMD()', '\t@SUM(1)', '\r-1', '  =HYPERLINK("evil")']) assert.ok(csvCell(value).startsWith('"\''));
  assert.equal(csvCell('a"b'), '"a""b"');
});
test('CSRF requires exact origin, JSON and custom header; sibling subdomains denied', () => {
  const headers = new Headers({ origin: 'https://shop.test', 'content-type': 'application/json', 'x-aura-request': '1', 'sec-fetch-site': 'same-origin' });
  assert.equal(isSameOriginMutation(headers, 'https://shop.test'), true);
  for (const [key, value] of [['origin', 'https://evil.test'], ['origin', 'null'], ['origin', 'https://shop.test.evil.test'], ['content-type', 'text/plain'], ['x-aura-request', ''], ['sec-fetch-site', 'same-site']]) {
    const changed = new Headers(headers); changed.set(key, value);
    assert.equal(isSameOriginMutation(changed, 'https://shop.test'), false);
  }
  headers.delete('origin'); assert.equal(isSameOriginMutation(headers, 'https://shop.test'), false);
});
test('production CSP requires a nonce and forbids inline script handlers / eval', () => {
  const policy = contentSecurityPolicy('testNonce', false);
  const scripts = policy.split('; ').find(part => part.startsWith('script-src '));
  assert.ok(scripts.includes("'nonce-testNonce'"));
  assert.ok(!scripts.includes('unsafe-inline') && !scripts.includes('unsafe-eval'));
  assert.ok(policy.includes("script-src-attr 'none'") && policy.includes("frame-ancestors 'none'") && policy.includes("object-src 'none'"));
  assert.ok(contentSecurityPolicy('dev', true).includes('unsafe-eval'));
});
test('gateway has no open proxy or generic payment/order mutation surface', () => {
  assert.equal(allowedBackendRoute('admin/seo', 'GET'), true);
  assert.equal(allowedBackendRoute('admin/seo', 'PUT'), true);
  for (const method of ['POST', 'DELETE', 'PATCH']) assert.equal(allowedBackendRoute('admin/seo', method), false);
  assert.equal(allowedBackendQuery('admin/seo', 'GET', new URLSearchParams('page=2&pageSize=20')), true);
  assert.equal(allowedBackendQuery('admin/seo', 'GET', new URLSearchParams('url=https://evil.test')), false);
  for (const route of ['https://evil.test', '../auth/me', 'admin/payments', 'admin/orders/id', 'admin/products/../me', 'admin/products/x/y', 'auth/me?admin=true']) assert.equal(allowedBackendRoute(route, 'POST'), false);
  assert.equal(allowedBackendRoute('admin/payments/id', 'PUT'), false);
  assert.equal(allowedBackendRoute('admin/orders/id', 'DELETE'), false);
  assert.equal(allowedBackendRoute('admin/orders/id', 'PATCH'), false);
  assert.equal(allowedBackendRoute('admin/orders/id/status', 'PATCH'), true);
  assert.equal(allowedBackendRoute('admin/products/id/price', 'PATCH'), true);
  assert.equal(allowedBackendRoute('admin/products/id/publish', 'PATCH'), true);
  assert.equal(allowedBackendRoute('admin/workspace', 'GET'), false);
  assert.equal(allowedBackendQuery('admin/products', 'GET', new URLSearchParams('page=2&pageSize=100')), true);
  for (const query of ['page=0', 'pageSize=101', 'url=https://evil.test', 'page=1&page=2']) assert.equal(allowedBackendQuery('admin/products', 'GET', new URLSearchParams(query)), false);
  assert.equal(allowedBackendRoute('auth/logout', 'GET'), false);
  for (const route of ['checkout/quote', 'orders', 'cart/items']) assert.equal(allowedBackendRoute(route, 'POST'), false);
  assert.equal(allowedBackendRoute('cart', 'GET'), false);
  assert.equal(allowedBackendRoute('orders', 'GET'), true);
  assert.equal(allowedBackendRoute('contacts', 'POST'), true);
});
test('only session cookies are relayed and security attributes cannot be weakened', () => {
  assert.equal(sessionCookies('role=admin; .Aura.Store.Session=opaque; theme=dark; .Aura.Store.SessionC1=chunk'), '.AspNetCore.Identity.Application=opaque; .AspNetCore.Identity.ApplicationC1=chunk');
  const cookie = secureSessionCookie('.AspNetCore.Identity.Application=x; Domain=evil.test; Path=/evil; SameSite=None', true);
  assert.equal(cookie, '.Aura.Store.Session=x; Path=/; HttpOnly; SameSite=Lax; Secure');
  assert.equal(secureSessionCookie('role=admin; Path=/', true), null);
  assert.ok(secureSessionCookie('.AspNetCore.Identity.Application=; Max-Age=0', true).includes('Max-Age=0'));
});
test('API client fails closed, sanitizes errors and sends no browser bearer token', async () => {
  const previous = global.fetch;
  try {
    global.fetch = async (url, options) => {
      assert.equal(url, '/api/backend/auth/login'); assert.equal(options.credentials, 'same-origin');
      assert.equal(options.cache, 'no-store'); assert.equal(options.headers['X-Aura-Request'], '1');
      assert.equal(options.headers.Authorization, undefined);
      return new Response('<script>secret stack trace</script>', { status: 500 });
    };
    await assert.rejects(apiRequest('/auth/login', { method: 'POST', body: { email: 'test', password: 'test' } }), error => error instanceof ApiError && !error.message.includes('secret'));
    global.fetch = async () => new Response('<html>login</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    await assert.rejects(apiRequest('/auth/me'), ApiError);
    global.fetch = async () => { throw new Error('private connection details'); };
    await assert.rejects(apiRequest('/cart'), error => error.status === 503 && !error.message.includes('private'));
    await assert.rejects(apiRequest('//evil.test/path'), ApiError);
  } finally { global.fetch = previous; }
});
test('application never persists business data or credentials to browser storage', () => {
  function walk(dir) { return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]); }
  for (const file of walk(path.join(__dirname, '../src')).filter(file => /\.tsx?$/.test(file))) {
    const source = fs.readFileSync(file, 'utf8');
    assert.ok(!/(?:localStorage|sessionStorage)\s*\.\s*(?:setItem|getItem)/.test(source), file);
  }
});


test('admin and store cookies, chunks, carts and deletion stay isolated', () => {
  const header = '.Aura.Admin.Session=admin; .Aura.Admin.SessionC1=a; .Aura.Store.Session=store; .Aura.Store.SessionC1=s; .Aura.Cart=cart; .AspNetCore.Identity.Application=legacy';
  assert.equal(sessionCookies(header, 'admin'), '.AspNetCore.Identity.Application=admin; .AspNetCore.Identity.ApplicationC1=a');
  assert.equal(sessionCookies(header), '.AspNetCore.Identity.Application=store; .AspNetCore.Identity.ApplicationC1=s; .Aura.Cart=cart');
  assert.equal(sessionCookies('.AspNetCore.Identity.Application=legacy'), '');
  assert.equal(sessionCookies('.Aura.Admin.Session=admin'), '');
  assert.equal(sessionCookies('.Aura.Store.Session=store', 'admin'), '');
  assert.equal(secureSessionCookie('.Aura.Cart=cart', false, 'admin'), null);
  assert.equal(secureSessionCookie('.AspNetCore.Identity.ApplicationC1=; Max-Age=0', true, 'admin'), '.Aura.Admin.SessionC1=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax; Secure');
  assert.equal(allowedBackendRoute('admin/auth/login', 'POST'), true);
  assert.equal(allowedBackendRoute('admin/auth/logout', 'POST'), true);
  assert.equal(allowedBackendRoute('admin/auth/me', 'GET'), true);
  assert.equal(allowedBackendRoute('admin/auth/register', 'POST'), false);
});


test('password management is exposed only through the admin gateway namespace', () => {
  for (const action of ['forgot-password', 'reset-password', 'change-password']) {
    assert.equal(allowedBackendRoute('admin/auth/' + action, 'POST'), true);
    assert.equal(allowedBackendRoute('admin/auth/' + action, 'GET'), false);
    assert.equal(allowedBackendRoute('auth/' + action, 'POST'), false);
  }
});
