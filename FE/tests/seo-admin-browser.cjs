// Isolated fixture: no production writes, credentials or metadata changes.
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'http://localhost:3197';
const session = { user: { id: 'seo-admin', name: 'Editor', email: 'editor@example.invalid', role: 'owner' }, isAdmin: true,
  permissions: ['Permissions.Seo.View', 'Permissions.Seo.Manage'] };
let entry = null;
let conflict = false;
const mutations = [];
const server = http.createServer(async (req, res) => {
  let raw = ''; for await (const chunk of req) raw += chunk;
  const json = (value, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(value)); };
  if (!req.headers.cookie?.includes('seo-session')) return json({}, 401);
  if (req.url === '/api/auth/me') return json(session);
  if (req.method === 'GET' && req.url.startsWith('/api/admin/seo?')) return json({ items: entry ? [entry] : [], page: 1, totalPages: entry ? 1 : 0 });
  if (req.method === 'PUT' && req.url === '/api/admin/seo') {
    if (!session.permissions.includes('Permissions.Seo.Manage')) return json({}, 403);
    const body = JSON.parse(raw); mutations.push(body);
    if (conflict) return json({ success: false, message: 'Phiên bản đã thay đổi. Hãy tải lại.' }, 409);
    entry = { ...body, version: 'AAAAAAAAAAE=', updatedAt: new Date().toISOString() }; return json(entry);
  }
  json({}, 404);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const child = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'dev', '-p', '3197'], {
    cwd: root, windowsHide: true, stdio: 'pipe', env: { ...process.env, APP_ORIGIN: origin, AURA_TEST_API_URL: `http://127.0.0.1:${server.address().port}/api/` } });
  let logs = ''; child.stdout.on('data', x => logs += x); child.stderr.on('data', x => logs += x);
  let browser;
  try {
    for (let i = 0; i < 120; i++) {
      if (child.exitCode !== null) throw new Error(logs);
      try { await fetch(origin + '/robots.txt', { signal: AbortSignal.timeout(1000) }); break; } catch { await new Promise(r => setTimeout(r, 300)); }
    }
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addCookies([{ name: '.Aura.Admin.Session', value: 'seo-session', url: origin }]);
    const page = await context.newPage(); const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/admin/seo', { waitUntil: 'networkidle', timeout: 120000 });
    await page.getByRole('button', { name: 'Thêm cấu hình trang', exact: true }).click();
    await page.getByLabel('Đường dẫn trang', { exact: true }).fill('/products/may-thu');
    await page.getByLabel('Title SEO', { exact: true }).fill('Máy cà phê thử');
    await page.getByLabel('Description SEO', { exact: true }).fill('Mô tả riêng của sản phẩm.');
    await page.getByLabel('Keywords', { exact: true }).fill('cà phê, máy');
    await page.getByRole('button', { name: 'Thêm thông tin ảnh', exact: true }).click();
    await page.getByLabel('URL ảnh 1', { exact: true }).fill('/images/product-placeholder.svg');
    await page.getByLabel('Alt ảnh 1', { exact: true }).fill('Máy cà phê trên bàn');
    await page.getByLabel('Title ảnh 1', { exact: true }).fill('Mặt trước máy');
    await page.getByRole('button', { name: 'Lưu SEO', exact: true }).click();
    await page.getByText('Đã lưu cấu hình SEO.', { exact: true }).waitFor();
    assert.equal(mutations.length, 1); assert.equal(mutations[0].path, '/products/may-thu');
    assert.deepEqual(mutations[0].media, [{ url: '/images/product-placeholder.svg', alt: 'Máy cà phê trên bàn', title: 'Mặt trước máy' }]);
    assert.equal(await page.getByLabel('Đường dẫn trang', { exact: true }).getAttribute('readonly'), '');
    conflict = true;
    await page.getByLabel('Title SEO', { exact: true }).fill('Nội dung chưa lưu');
    await page.getByRole('button', { name: 'Lưu SEO', exact: true }).click();
    await page.getByText('Phiên bản đã thay đổi. Hãy tải lại.', { exact: true }).waitFor();
    assert.equal(mutations[1].version, 'AAAAAAAAAAE=');
    assert.equal(await page.getByLabel('Title SEO', { exact: true }).inputValue(), 'Nội dung chưa lưu');
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const output = path.resolve(root, '../output/seo'); fs.mkdirSync(output, { recursive: true });
    await page.screenshot({ path: path.join(output, 'seo-admin-mobile.png') });
    await page.getByRole('button', { name: 'Đóng chỉnh sửa', exact: true }).click();
    conflict = false;
    await page.getByRole('button', { name: 'Sửa SEO /products/may-thu', exact: true }).click();
    assert.equal(await page.getByLabel('Title SEO', { exact: true }).inputValue(), 'Máy cà phê thử');
    await page.getByLabel('Title SEO', { exact: true }).fill('');
    await page.getByRole('button', { name: 'Xóa ảnh 1', exact: true }).click();
    await page.getByRole('button', { name: 'Lưu SEO', exact: true }).click();
    await page.getByText('Đã lưu cấu hình SEO.', { exact: true }).waitFor();
    assert.equal(mutations[2].title, ''); assert.deepEqual(mutations[2].media, []);
    session.permissions = ['Permissions.Seo.View'];
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.getByRole('button', { name: 'Thêm cấu hình trang', exact: true }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Sửa SEO /products/may-thu', exact: true }).count(), 0);
    session.permissions = ['Permissions.Products.View'];
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Không có quyền xem cấu hình SEO', exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS SEO admin: create/edit/media metadata, optimistic version, conflict draft preservation, reset fallback fields, mobile and permissions.');
  } catch (error) { console.error(logs.slice(-6000)); throw error; }
  finally { if (browser) await browser.close(); child.kill(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
