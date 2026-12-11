// Read-only audit of the public deployment. Never creates catalog/customer records.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { auditStructure } = require('./seo-structure.cjs');
const origin = 'https://coffeenowservices.vn';
const report = { checkedAt: new Date().toISOString(), origin, pages: [], cors: [] };
const get = (url, options = {}) => fetch(url, { signal: AbortSignal.timeout(30000), ...options });
(async () => {
  try {
    const robots = await get(origin + '/robots.txt');
    assert.equal(robots.status, 200);
    const rules = await robots.text();
    assert.ok(rules.includes(`Sitemap: ${origin}/sitemap.xml`) && rules.includes('/account/'));
    const sitemap = await get(origin + '/sitemap.xml');
    assert.equal(sitemap.status, 200);
    const xml = await sitemap.text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1].replaceAll('&amp;', '&'));
    assert.ok(urls.length > 0 && urls.length <= 50000);
    assert.ok(Buffer.byteLength(xml) < 50 * 1024 * 1024);
    assert.equal(new Set(urls).size, urls.length);
    assert.ok(urls.every(url => url.startsWith(origin + '/') && !url.includes('?') && !/\/(admin|account|api)(\/|$)/.test(url)));
    report.sitemap = { count: urls.length, bytes: Buffer.byteLength(xml) };
    for (let start = 0; start < urls.length; start += 3) {
      await Promise.all(urls.slice(start, start + 3).map(async url => {
        const response = await get(url, { redirect: 'manual' });
        const html = await response.text();
        const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
        assert.match(head, /<meta\b[^>]*name="description"[^>]*content="[^"]+"/i, `${url}: description must be in initial head`);
        assert.match(head, /<link\b[^>]*rel="canonical"/i, `${url}: canonical must be in initial head`);
        const canonical = html.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1]?.replaceAll('&amp;', '&');
        const headings = (html.match(/<h1(?:\s|>)/g) || []).length;
        const schemas = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)].map(match => JSON.parse(match[1]));
        const structure = auditStructure(html, new URL(url).pathname);
        report.pages.push({ url, status: response.status, canonical, h1: headings, schemas: schemas.length, structure });
        assert.equal(response.status, 200, url);
        assert.equal(new URL(canonical).href, new URL(url).href, url);
        assert.equal(headings, 1, url);
        assert.ok(schemas.length > 0, `${url}: missing page schema`);
        assert.deepEqual(structure.issues, [], `${url}: heading/schema/breadcrumb audit`);
        assert.ok(!/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(html), `${url}: sitemap includes noindex page`);
      }));
    }
    for (const allowed of [origin, 'https://www.coffeenowservices.vn', 'https://not-allowed.invalid']) {
      const response = await get('https://api.coffeenowservices.vn/api/catalog/products', { method: 'OPTIONS', headers: { Origin: allowed, 'Access-Control-Request-Method': 'GET' } });
      const actual = response.headers.get('access-control-allow-origin');
      report.cors.push({ origin: allowed, status: response.status, allowOrigin: actual });
      assert.equal(actual, allowed.endsWith('.invalid') ? null : allowed);
    }
    const legacy = await get('https://auracoffee-web-ajefguczaweybpff.southeastasia-01.azurewebsites.net/news?utm_source=verify', { redirect: 'manual' });
    report.legacyRedirect = { status: legacy.status, location: legacy.headers.get('location') };
    assert.equal(legacy.status, 308);
    assert.equal(report.legacyRedirect.location, origin + '/news?utm_source=verify');
    report.passed = true;
    console.log(`PASS: ${urls.length} live sitemap pages, canonical/H1/schema/indexability, CORS and legacy host redirect.`);
  } catch (error) { report.passed = false; report.error = error.message; throw error; }
  finally {
    const destination = path.resolve(__dirname, '../../output/seo/live-audit.json');
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, JSON.stringify(report, null, 2));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
