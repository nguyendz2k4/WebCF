// Read-only deployment check; never creates public metadata or admin sessions.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const report = { checkedAt: new Date().toISOString(), checks: [] };
const get = url => fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
(async () => {
  try {
    for (const route of ['/', '/admin']) {
      const response = await get('https://api.coffeenowservices.vn/api/catalog/seo?path=' + encodeURIComponent(route));
      assert.equal(response.status, 200);
      const body = await response.json(); assert.equal(body.success, true);
      if (route === '/admin') assert.equal(body.data, null);
      else if (body.data !== null) {
        assert.equal(body.data.path, route); assert.equal(typeof body.data.title, 'string');
        assert.equal(body.data.version, undefined); assert.equal(body.data.updatedAt, undefined);
      }
      report.checks.push({ route, status: response.status, configured: body.data !== null });
    }
    const admin = await get('https://api.coffeenowservices.vn/api/admin/seo');
    assert.equal(admin.status, 401);
    const page = await get('https://coffeenowservices.vn/admin/seo');
    assert.ok([307, 308].includes(page.status));
    assert.equal(new URL(page.headers.get('location'), page.url).pathname, '/admin/login');
    report.checks.push({ route: 'admin API', status: admin.status }, { route: 'admin page', status: page.status });
    report.passed = true;
    console.log('PASS live Page SEO: public lookup, private-path exclusion, no internal version leak, protected admin API and login redirect. No metadata written.');
  } catch (error) { report.passed = false; report.error = error.message; throw error; }
  finally {
    fs.writeFileSync(path.resolve(__dirname, '../../output/seo/page-seo-live.json'), JSON.stringify(report, null, 2));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
