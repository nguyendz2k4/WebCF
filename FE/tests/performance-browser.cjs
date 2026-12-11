// Production-build comparison using local fixtures; no external application writes.
const assert = require('node:assert/strict');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { gzipSync } = require('node:zlib');
const { chromium } = require('playwright');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const phase = process.argv[2];
assert.ok(['before', 'after'].includes(phase), 'Use before or after');
const output = path.resolve(root, '../output/performance-refactor');
fs.mkdirSync(output, { recursive: true });
const origin = 'http://localhost:3196';
const session = { user: { id: 'perf-admin', name: 'Admin fixture', email: 'admin@example.invalid', role: 'owner' }, isAdmin: true,
  permissions: ['Permissions.Categories.View', 'Permissions.Categories.Manage'] };
const categories = [{ id: 'perf-category', name: 'Danh mục thử', code: 'espresso-machines', domain: 'equipment', isActive: true, displayOrder: 1, version: 'fixture-version' }];
const certificate = path.join(output, 'fixture-cert.pem');
const key = path.join(output, 'fixture-key.pem');
if (!fs.existsSync(certificate) || !fs.existsSync(key)
    || Date.parse(new (require('node:crypto').X509Certificate)(fs.readFileSync(certificate)).validTo) < Date.now()) {
  const gitOpenSsl = 'C:/Program Files/Git/usr/bin/openssl.exe';
  execFileSync(fs.existsSync(gitOpenSsl) ? gitOpenSsl : 'openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes',
    '-keyout', key, '-out', certificate, '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'],
  { windowsHide: true, stdio: 'ignore' });
}
const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(certificate) }, (req, res) => {
  const route = new URL(req.url, origin).pathname;
  assert.equal(req.method, 'GET', 'Comparison must not mutate fixture data');
  const reply = (data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ success: status === 200, data })); };
  if (route === '/api/admin/auth/me') return reply(session);
  if (route === '/api/auth/me') return req.headers.cookie?.includes('Application=fixture') ? reply(session) : reply(null, 401);
  if (route === '/api/catalog/seo') return reply(null);
  if (route.startsWith('/api/admin/')) return reply({ items: route.endsWith('/categories') ? categories : [], page: 1, totalPages: 1 });
  return reply({ items: [], page: 1, totalPages: 0 });
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const app = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', '3196'], {
    cwd: root, windowsHide: true, stdio: 'pipe', env: { ...process.env, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', APP_ORIGIN: 'https://coffeenowservices.vn',
      AURA_TEST_API_URL: `https://127.0.0.1:${server.address().port}/api/`, NODE_EXTRA_CA_CERTS: certificate },
  });
  let logs = ''; app.stdout.on('data', chunk => logs += chunk); app.stderr.on('data', chunk => logs += chunk);
  let browser;
  const report = { phase, checkedAt: new Date().toISOString(), pages: [] };
  try {
    for (let i = 0; i < 60; i++) {
      if (app.exitCode !== null) throw new Error(logs);
      try { if ((await fetch(origin + '/robots.txt')).ok) break; } catch {}
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    for (const [route, width] of [['/', 390], ['/', 1440], ['/admin', 1440], ['/admin/categories', 390]]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width === 390 });
      if (route.startsWith('/admin')) await context.addCookies([{ name: '.Aura.Admin.Session', value: 'fixture', url: origin }]);
      const page = await context.newPage();
      const errors = []; page.on('pageerror', error => errors.push(error.message));
      const scripts = new Map(); const reads = [];
      page.on('response', response => {
        if (response.url().includes('/_next/static/') && response.url().endsWith('.js')) {
          reads.push(response.body().then(body => scripts.set(response.url(), { raw: body.length, gzip: gzipSync(body).length })));
        }
      });
      const response = await page.goto(origin + route, { waitUntil: 'networkidle', timeout: 90000 });
      assert.equal(response.status(), 200);
      if (route === '/admin') await page.getByText('Thống kê từ dữ liệu hệ thống trong khoảng thời gian đã chọn.', { exact: true }).waitFor();
      if (route === '/admin/categories') await page.getByRole('button', { name: 'Sửa Danh mục thử', exact: true }).waitFor();
      await Promise.all(reads);
      const initialJs = [...scripts.values()].reduce((total, item) => ({ raw: total.raw + item.raw, gzip: total.gzip + item.gzip }), { raw: 0, gzip: 0 });
      if (route === '/') {
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let top = 0; top < height; top += 450) { await page.evaluate(y => scrollTo(0, y), top); await page.waitForTimeout(100); }
        await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1100);
      }
      const name = `${route.replaceAll('/', '_') || 'home'}-${width}`;
      const screenshot = path.join(output, `${phase}-${name}.png`);
      await page.screenshot({ path: screenshot, fullPage: true });
      if (phase === 'after') {
        const before = await sharp(path.join(output, `before-${name}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const after = await sharp(screenshot).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        assert.deepEqual(after.info, before.info, `${route}: page dimensions changed`);
        let changed = 0;
        for (let i = 0; i < before.data.length; i += 4) {
          if ([0, 1, 2].some(channel => Math.abs(before.data[i + channel] - after.data[i + channel]) > 12)) changed++;
        }
        const difference = changed / (before.info.width * before.info.height);
        assert.ok(difference < 0.005, `${route} ${width}px: visual difference ${(difference * 100).toFixed(3)}%`);
        report.pages.push({ route, width, initialJs, visualDifference: difference });
      } else report.pages.push({ route, width, initialJs });
      if (route === '/') {
        await page.locator('#equipment-contact-btn').click();
        const inquiry = page.getByRole('dialog', { name: 'Liên hệ tư vấn' }); await inquiry.waitFor();
        assert.equal(await inquiry.getByLabel('Sản phẩm quan tâm').inputValue(), 'Sanremo Zoe Compact 2 Group');
        await page.keyboard.press('Escape'); await inquiry.waitFor({ state: 'detached' });
        await page.evaluate(() => scrollTo(0, 0));
        if (width === 390) await page.getByRole('button', { name: 'Mở menu', exact: true }).click();
        const login = page.getByRole('button', { name: width === 390 ? 'Đăng Nhập' : 'Đăng nhập', exact: true });
        await login.click();
        const dialog = page.getByRole('dialog', { name: 'Đăng nhập', exact: true }); await dialog.waitFor();
        await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' });
      }
      if (route === '/admin/categories') {
        await page.getByRole('button', { name: 'Sửa Danh mục thử', exact: true }).click();
        await page.getByRole('dialog').waitFor(); await page.keyboard.press('Escape');
        await page.getByRole('dialog').waitFor({ state: 'detached' });
      }
      assert.deepEqual(errors, [], `${route}: browser errors`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${route}: overflow`);
      console.log(`PASS ${phase} ${width}px ${route}: initial JS ${(initialJs.gzip / 1024).toFixed(1)} KiB gzip`);
      await context.close();
    }
    fs.writeFileSync(path.join(output, `${phase}.json`), JSON.stringify(report, null, 2));
  } catch (error) { fs.writeFileSync(path.join(output, `${phase}-server.log`), logs); throw error; }
  finally { await browser?.close(); app.kill(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
