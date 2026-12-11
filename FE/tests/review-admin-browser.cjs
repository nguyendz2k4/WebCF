// Isolated development browser fixture; never connects to Azure or real accounts.
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'http://localhost:3196';
const session = { user: { id: 'admin-fixture', name: 'Test', email: 'test@example.invalid', role: 'owner' }, isAdmin: true,
  permissions: ['Permissions.Products.View', 'Permissions.Products.Publish'] };
const row = { id: 'review-fixture', productName: 'Sản phẩm kiểm thử', displayName: 'Người mua', rating: 2,
  comment: 'Đánh giá ít sao vẫn có thể công khai.', status: 'pending', createdAt: '2026-09-28T01:00:00Z', version: 'AAAAAAAAAAE=' };
const mutations = [];
const server = http.createServer(async (req, res) => {
  let raw = ''; for await (const chunk of req) raw += chunk;
  const json = (data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
  if (!req.headers.cookie?.includes('review-session')) return json({}, 401);
  if (req.url === '/api/auth/me') return json(session);
  if (req.method === 'GET' && req.url.startsWith('/api/admin/reviews?')) return json({ items: [row], page: 1, totalPages: 1 });
  if (req.method === 'PATCH' && req.url === '/api/admin/reviews/review-fixture/status') {
    const body = JSON.parse(raw); mutations.push(body);
    if (body.version !== row.version) return json({}, 409);
    row.status = body.status; row.version = 'AAAAAAAAAAI='; return json({});
  }
  json({}, 404);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const child = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'dev', '-p', '3196'], {
    cwd: root, windowsHide: true, stdio: 'pipe', env: { ...process.env, APP_ORIGIN: origin, AURA_TEST_API_URL: `http://127.0.0.1:${server.address().port}/api/` } });
  let logs = ''; child.stdout.on('data', x => logs += x); child.stderr.on('data', x => logs += x);
  let browser;
  try {
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null) throw new Error(logs);
      try { await fetch(origin + '/robots.txt', { signal: AbortSignal.timeout(1000) }); break; } catch { await new Promise(r => setTimeout(r, 300)); }
    }
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto(origin + '/admin/reviews');
    assert.equal(new URL(page.url()).pathname, '/admin/login');
    await context.addCookies([{ name: '.Aura.Admin.Session', value: 'review-session', url: origin }]);
    await page.goto(origin + '/admin/reviews');
    await page.getByText(row.comment, { exact: true }).waitFor();
    assert.match(await page.locator('meta[name="robots"]').getAttribute('content'), /noindex/);
    await page.getByRole('button', { name: 'Công khai', exact: true }).click();
    await page.getByText('Trạng thái: Công khai', { exact: true }).waitFor();
    assert.deepEqual(mutations[0], { status: 'published', version: 'AAAAAAAAAAE=' });
    await page.getByRole('button', { name: 'Ẩn đánh giá', exact: true }).click();
    await page.getByText('Trạng thái: Đã ẩn', { exact: true }).waitFor();
    assert.equal(mutations[1].version, 'AAAAAAAAAAI=');
    session.permissions = ['Permissions.Products.View'];
    await page.reload(); await page.getByText(row.comment, { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Công khai', exact: true }).count(), 0);
    session.permissions = []; await page.reload(); await page.getByRole('heading', { name: 'Không có quyền xem đánh giá' }).waitFor();
    assert.equal(await page.getByText(row.comment, { exact: true }).count(), 0);
    console.log('PASS admin reviews: mobile, login, noindex, publication/hiding, current version, view/publish permission controls.');
  } finally { if (browser) await browser.close(); child.kill(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
