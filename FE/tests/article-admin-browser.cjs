// Local API fixture only. Never changes a real article or contacts production.
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, firefox, webkit } = require('playwright');
const browserName = process.env.ARTICLE_BROWSER || 'msedge';
const root = path.resolve(__dirname, '..');
const origin = 'http://localhost:3198';
const session = { user: { id: 'article-admin', name: 'Editor', email: 'editor@example.invalid', role: 'owner' }, isAdmin: true,
  permissions: ['Permissions.Articles.View', 'Permissions.Articles.Edit', 'Permissions.Articles.Create'] };
const originalSections = [{ heading: 'Mục ban đầu', body: ['Đoạn gốc <strong>ký hiệu</strong>'], pullQuote: 'Trích dẫn gốc', keyPoints: ['Ý gốc'], customField: 'must-survive' }];
let row = { id: 'article-fixture', title: 'Bài viết thử', slug: 'bai-viet-thu', excerpt: 'Tóm tắt bài viết', categoryCode: 'barista-tech', authorName: 'Biên tập viên', authorRole: 'Tác giả',
  coverImageUrl: '/images/product-placeholder.svg', sectionsJson: JSON.stringify(originalSections), isPublished: false, readTimeMinutes: 5, tagsJson: '[]', leadParagraph: 'Lời mở đầu', version: 'AAAAAAAAAAE=' };
const mutations = [];
const server = http.createServer(async (req, res) => {
  let raw = ''; for await (const chunk of req) raw += chunk;
  const json = (data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
  if (!req.headers.cookie?.includes('article-session')) return json({}, 401);
  if (req.url === '/api/auth/me') return json(session);
  if (req.method === 'GET' && req.url.startsWith('/api/admin/articles?')) return json({ items: [row], page: 1, totalPages: 1 });
  if (req.method === 'PUT' && req.url === '/api/admin/articles/article-fixture') {
    const body = JSON.parse(raw); mutations.push(body); row = { ...row, ...body }; return json(row);
  }
  json({}, 404);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const child = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'dev', '-p', '3198'], {
    cwd: root, windowsHide: true, stdio: 'pipe', env: { ...process.env, APP_ORIGIN: origin, PRODUCT_IMAGE_DIRECTORY: path.resolve(root, '../output/article-upload-fixture'), AURA_TEST_API_URL: `http://127.0.0.1:${server.address().port}/api/` } });
  let logs = ''; child.stdout.on('data', x => logs += x); child.stderr.on('data', x => logs += x);
  let browser;
  try {
    for (let i = 0; i < 120; i++) {
      if (child.exitCode !== null) throw new Error(logs);
      try { await fetch(origin + '/robots.txt', { signal: AbortSignal.timeout(1000) }); break; } catch { await new Promise(r => setTimeout(r, 300)); }
    }
    browser = browserName === 'firefox' ? await firefox.launch({ headless: true }) : browserName === 'webkit' ? await webkit.launch({ headless: true }) : await chromium.launch({ channel: browserName, headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addCookies([{ name: '.Aura.Admin.Session', value: 'article-session', url: origin }]);
    const page = await context.newPage(); const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/admin/articles', { waitUntil: 'networkidle', timeout: 120000 });
    await page.getByRole('button', { name: 'Sửa Bài viết thử', exact: true }).click();
    const editor = page.getByRole('textbox', { name: 'Nội dung mục 1', exact: true });
    await editor.waitFor();
    assert.equal(await editor.textContent(), originalSections[0].body[0]);
    await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    assert.deepEqual(JSON.parse(mutations[0].sectionsJson), originalSections, 'Opening/saving must preserve legacy content and unknown fields');
    await page.getByRole('button', { name: 'Sửa Bài viết thử', exact: true }).click();
    await editor.waitFor(); await editor.fill('Nội dung định dạng'); await editor.press('Control+a');
    await page.getByRole('button', { name: 'Đậm', exact: true }).click();
    assert.equal(await editor.locator('strong').textContent(), 'Nội dung định dạng');
    await editor.press('Control+End'); await editor.press('Enter');
    await page.getByRole('button', { name: 'Tạo bảng', exact: true }).click();
    assert.equal(await editor.locator('table').count(), 1);
    await page.getByText('Ảnh, video và nội dung bổ sung', { exact: true }).click();
    const png = await require('sharp')({ create: { width: 2, height: 2, channels: 3, background: '#ffffff' } }).png().toBuffer();
    const uploaded = page.waitForResponse(response => response.url().endsWith('/api/article-images') && response.request().method() === 'POST');
    await page.getByLabel('Tải ảnh mục 1', { exact: true }).setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: png });
    const uploadResponse = await uploaded; assert.equal(uploadResponse.status(), 200); const uploadData = await uploadResponse.json();
    await page.getByLabel('Alt ảnh mục 1', { exact: true }).fill('Ảnh do biên tập viên tải lên');
    await page.getByLabel('Title ảnh mục 1', { exact: true }).fill('Thông tin ảnh');
    await page.getByRole('button', { name: 'Thêm mục nội dung', exact: true }).click();
    await page.getByLabel('Tiêu đề mục 2 (H2)', { exact: true }).fill('Mục mới');
    const second = page.getByRole('textbox', { name: 'Nội dung mục 2', exact: true }); await second.waitFor(); await second.fill('Nội dung thứ hai');
    await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    const saved = JSON.parse(mutations[1].sectionsJson);
    assert.equal(saved[0].bodyFormat, 'html'); assert.match(saved[0].body[0], /<strong>Nội dung định dạng<\/strong>/); assert.match(saved[0].body[0], /<table/);
    assert.equal(saved[0].customField, 'must-survive'); assert.equal(saved[0].pullQuote, 'Trích dẫn gốc'); assert.equal(saved[1].heading, 'Mục mới');
    assert.equal(saved[0].image.url, uploadData.url); assert.equal(saved[0].image.alt, 'Ảnh do biên tập viên tải lên');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Sửa Bài viết thử', exact: true }).click(); await editor.waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const output = path.resolve(root, '../output/seo'); fs.mkdirSync(output, { recursive: true });
    await page.screenshot({ path: path.join(output, 'article-editor-mobile.png') });
    await editor.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(output, `article-editor-content-${browserName}-mobile.png`) });
    assert.deepEqual(errors, []);
    session.permissions = ['Permissions.Products.Create'];
    const denied = await context.request.post(origin + '/api/article-images', { data: png, headers: { Origin: origin, 'X-Aura-Request': '1', 'Content-Type': 'image/png' } });
    assert.equal(denied.status(), 403, 'Product upload permission must not grant article uploads');
    console.log(`PASS article editor (${browserName}): legacy/unknown data preservation, rich bold/table, sections, save payload, mobile layout, no runtime errors.`);
  } catch (error) { console.error(logs.slice(-6000)); throw error; }
  finally { if (browser) await browser.close(); child.kill(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
