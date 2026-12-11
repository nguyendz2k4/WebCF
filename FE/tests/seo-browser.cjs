// Isolated public API fixtures: no production writes or customer data.
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'http://localhost:3194';
const canonical = 'https://coffeenowservices.vn';
const products = Array.from({ length: 13 }, (_, index) => ({
  id: `seo-${index}`, slug: `seo-product-${index}`, title: `Máy pha thử nghiệm ${index}`, brand: 'SEO Brand',
  description: 'Sản phẩm chỉ dùng cho kiểm thử SEO.', domain: 'equipment', category: 'espresso-machines',
  price: index ? 1000000 : 0, formattedPrice: index ? '1.000.000 ₫' : 'Liên hệ', priceType: index ? 'fixed' : 'contact',
  images: ['/images/product-placeholder.svg'], inStock: true, createdAt: '2026-01-01T00:00:00Z', specs: { warranty: '12 tháng' }, suitableFor: [],
}));
const article = { id: 'seo-news', slug: 'seo-article', title: 'Bài viết kiểm thử', excerpt: 'Mô tả bài viết kiểm thử',
  category: 'barista-tech', publishedAt: '2026-09-01T00:00:00Z', readTime: 2, coverImage: '/images/product-placeholder.svg',
  tags: [], authorName: 'Tác giả kiểm thử', authorRole: 'Biên tập', leadParagraph: 'Đoạn mở đầu', content: JSON.stringify([{ heading: 'Nội dung chính', body: ['Nội dung kiểm thử.'] },
    { heading: 'Biên tập trực quan', bodyFormat: 'html', body: ['<p><strong>Chữ đậm</strong> và <u>gạch chân</u></p><h3>Hương vị &amp; kỹ thuật</h3><table><tr><th>Loại</th><td>Cà phê</td></tr></table><script>window.articleXss=1</script><a href="javascript:alert(1)">Liên kết lỗi</a>'], image: { url: '/images/product-placeholder.svg', caption: 'Chú thích', alt: 'Ảnh minh họa kỹ thuật', title: 'Thông tin ảnh' } }]) };
let upstreamFailed = false;
let seoMode = 'none';
let seoLookups = 0;
const inquiries = [];
let rejectInquiry = true;
const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, origin).pathname;
  if (pathname === '/api/catalog/seo') {
    seoLookups++;
    const requested = new URL(req.url, origin).searchParams.get('path');
    res.writeHead(seoMode === 'failed' ? 503 : 200, { 'Content-Type': 'application/json' });
    const blank = seoMode === 'blank';
    res.end(JSON.stringify({ success: true, data: seoMode === 'none' ? null : { path: seoMode === 'invalid' ? '/other' : requested,
      title: blank ? '' : `SEO ${requested}`, description: blank ? '' : `Description ${requested}`, keywords: blank ? '' : 'coffee, machine',
      media: blank ? [] : [{ url: '/images/product-placeholder.svg', alt: `Alt ${requested}`, title: `Image ${requested}` }] } })); return;
  }
  if (pathname === '/api/contacts' && req.method === 'POST') {
    let raw = ''; for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw); inquiries.push(body);
    res.writeHead(rejectInquiry ? 503 : 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: !rejectInquiry, data: {} })); return;
  }
  if (/^\/api\/products\/seo-\d+\/reviews$/.test(pathname)) {
    const reviewed = pathname.includes('/seo-1/');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, data: { count: reviewed ? 1 : 0, average: reviewed ? 4 : null,
      reviews: { page: 1, totalPages: reviewed ? 1 : 0, items: reviewed ? [{ id: 'review-fixture', displayName: 'Khách kiểm thử', rating: 4,
        comment: 'Nội dung đánh giá <script>window.reviewXss=1</script>', createdAt: '2026-09-28T01:00:00Z' }] : [] } } })); return;
  }
  if (pathname === '/api/auth/me') { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end('{}'); return; }
  const resources = { '/api/catalog/products': products, '/api/catalog/articles': [article],
    '/api/catalog/categories': [{ code: 'espresso-machines', name: 'Máy pha cà phê', domain: 'equipment' }],
    '/api/catalog/brands': [{ code: 'seo-brand', name: 'SEO Brand' }] };
  res.writeHead(upstreamFailed ? 503 : 200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ success: !upstreamFailed, data: { items: resources[pathname] || [], page: 1, totalPages: 1 } }));
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const app = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'dev', '-p', '3194'], {
    cwd: root, windowsHide: true, stdio: 'pipe', env: { ...process.env, AURA_TEST_API_URL: `http://127.0.0.1:${server.address().port}/api/`, NEXT_PUBLIC_SITE_URL: canonical, NEXT_TELEMETRY_DISABLED: '1' },
  });
  let logs = ''; app.stdout.on('data', chunk => logs += chunk); app.stderr.on('data', chunk => logs += chunk);
  let browser;
  try {
    for (let attempt = 0; attempt < 120; attempt++) {
      if (app.exitCode !== null) throw new Error(logs);
      try { if ((await fetch(origin + '/robots.txt')).ok) break; } catch {}
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    if (process.argv.includes('--auth-keyboard')) {
      browser = await chromium.launch({ channel: 'msedge', headless: true });
      const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
      await page.goto(origin + '/products/seo-product-1', { waitUntil: 'networkidle' });
      const trigger = page.getByRole('button', { name: 'Đăng nhập để đánh giá' });
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: 'Đăng nhập', exact: true });
      await dialog.waitFor();
      assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true);
      assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
      const first = dialog.getByRole('button').first();
      await first.focus(); await page.keyboard.press('Shift+Tab');
      assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true);
      assert.equal(await first.evaluate(el => el === document.activeElement), false);
      await page.keyboard.press('Tab');
      assert.equal(await first.evaluate(el => el === document.activeElement), true);
      await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' });
      assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
      assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
      console.log('PASS auth keyboard: initial focus, Tab/Shift+Tab containment, Escape close, scroll and trigger focus restored.');
      return;
    }
    if (process.env.SEO_WARMUP_ONLY || process.argv.includes('--warmup')) {
      seoMode = 'override';
      const beforeWarmup = seoLookups;
      const warmup = await fetch(origin, { headers: { 'User-Agent': 'AlwaysOn' } });
      assert.equal(warmup.status, 200); await warmup.text();
      assert.equal(seoLookups, beforeWarmup, 'Always On must not access SEO storage');
      const normal = await fetch(origin, { headers: { 'User-Agent': 'Googlebot' } });
      assert.equal(normal.status, 200);
      assert.ok((await normal.text()).includes('<title>SEO /</title>'));
      assert.ok(seoLookups > beforeWarmup, 'Real visitors/crawlers must still receive configured SEO');
      const productHtml = await (await fetch(origin + '/products/seo-product-1', { headers: { 'User-Agent': 'Googlebot' } })).text();
      const productSchemas = [...productHtml.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)].map(match => JSON.parse(match[1]));
      const breadcrumb = productSchemas.find(item => item['@type'] === 'BreadcrumbList');
      assert.equal(breadcrumb.itemListElement[2].name, 'Máy pha cà phê', 'Breadcrumb schema must use actual public taxonomy name');
      assert.match(productHtml, /<a\b[^>]*href="\/danh-muc\/equipment\/espresso-machines"[^>]*>Máy pha cà phê<\/a>/);
      console.log('PASS warmup isolation: no SEO/SQL lookup for AlwaysOn, normal Googlebot request receives configured metadata.');
      return;
    }
    if (process.env.SEO_STRUCTURE_ONLY || process.argv.includes('--structure')) {
      const { auditStructure } = require('./seo-structure.cjs');
      const structure = [];
      for (const route of ['/', '/products', '/danh-muc/equipment', '/danh-muc/equipment/espresso-machines', '/thuong-hieu/seo-brand', '/news', '/news/category/barista-tech', '/news/seo-article', '/products/seo-product-1', '/products/seo-product-0', '/contact', '/terms', '/privacy-policy', '/chinh-sach-doi-tra', '/chinh-sach-van-chuyen']) {
        const response = await fetch(origin + route, { headers: { 'User-Agent': 'Googlebot' }, signal: AbortSignal.timeout(45000) });
        assert.equal(response.status, 200);
        structure.push(auditStructure(await response.text(), route));
      }
      const output = path.resolve(root, '../output/seo'); fs.mkdirSync(output, { recursive: true });
      fs.writeFileSync(path.join(output, 'structure-fixture.json'), JSON.stringify(structure, null, 2));
      const issues = structure.flatMap(item => item.issues.map(issue => `${item.route}: ${issue}`));
      assert.deepEqual(issues, []);
      console.log('PASS structure: 15 routes, full heading hierarchy, schema types/identity and matching visible breadcrumb links.');
      return;
    }
    if (process.env.SEO_SHARE_ONLY || process.argv.includes('--share')) {
      browser = await chromium.launch({ channel: 'msedge', headless: true });
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.copiedShareUrl = text; } } });
      });
      for (const route of ['/products/seo-product-1', '/news/seo-article']) {
        await page.goto(origin + route + '?utm_source=fixture', { waitUntil: 'networkidle' });
        const group = page.getByRole('group', { name: 'Chia sẻ trang' });
        await group.getByRole('button', { name: 'Sao chép liên kết', exact: true }).click();
        await group.getByText('Đã sao chép liên kết.', { exact: true }).waitFor();
        assert.equal(await page.evaluate(() => window.copiedShareUrl), canonical + route);
        const facebook = group.getByRole('link', { name: 'Chia sẻ lên Facebook (mở tab mới)' });
        assert.equal(new URL(await facebook.getAttribute('href')).searchParams.get('u'), canonical + route);
        assert.equal(await facebook.getAttribute('rel'), 'noopener noreferrer');
        await group.getByRole('button', { name: 'Chia sẻ', exact: true }).click();
        await group.getByText('Đã sao chép liên kết.', { exact: true }).waitFor();
        await page.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: async data => { window.nativeShareData = data; } }));
        await group.getByRole('button', { name: 'Chia sẻ', exact: true }).click();
        await page.waitForFunction(() => !!window.nativeShareData);
        assert.equal(await page.evaluate(() => window.nativeShareData.url), canonical + route);
        await page.evaluate(() => {
          window.copiedShareUrl = undefined;
          Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('Cancelled', 'AbortError'); } });
        });
        await group.getByRole('button', { name: 'Chia sẻ', exact: true }).click();
        await page.waitForFunction(() => !document.querySelector('[aria-label="Chia sẻ trang"] button').disabled);
        assert.equal(await page.evaluate(() => window.copiedShareUrl), undefined);
        await page.evaluate(() => {
          Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
          Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
        });
        await group.getByRole('button', { name: 'Chia sẻ', exact: true }).click();
        assert.equal(await group.getByLabel('Liên kết để sao chép').inputValue(), canonical + route);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      console.log('PASS share actions: product/article canonical URLs, clipboard and native sharing, cancellation, manual fallback and mobile width. No social post made.');
      return;
    }
    const robots = await (await fetch(origin + '/robots.txt')).text();
    assert.ok(robots.includes(`Sitemap: ${canonical}/sitemap.xml`));
    assert.ok(robots.includes('/account/'));
    const sitemapResponse = await fetch(origin + '/sitemap.xml');
    assert.equal(sitemapResponse.status, 200);
    const sitemap = await sitemapResponse.text();
    const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
    assert.equal(urls.length, new Set(urls).size);
    assert.ok(urls.every(url => url.startsWith(canonical + '/') && !url.includes('?')));
    for (const route of ['/products/seo-product-12', '/danh-muc/equipment/espresso-machines', '/thuong-hieu/seo-brand', '/news/category/barista-tech', '/news/seo-article']) assert.ok(urls.includes(canonical + route), route);
    assert.ok(!sitemap.includes('<lastmod>'));
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const output = path.resolve(root, '../output/seo'); fs.mkdirSync(output, { recursive: true });
    const routes = ['/', '/products', '/danh-muc/equipment', '/danh-muc/equipment/espresso-machines', '/thuong-hieu/seo-brand', '/news', '/news/category/barista-tech', '/news/seo-article', '/products/seo-product-1', '/products/seo-product-0'];
    for (const width of (process.env.SEO_METADATA_ONLY ? [] : (process.env.SEO_WIDTHS || '390,1440').split(',').map(Number))) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      for (const route of routes) {
        const response = await page.goto(origin + route, { waitUntil: 'networkidle', timeout: 120000 });
        assert.equal(response.status(), 200, route);
        assert.equal(await page.locator('h1').count(), 1, `${route}: H1`);
        assert.equal(new URL(await page.locator('link[rel="canonical"]').getAttribute('href')).href, new URL(canonical + route).href, `${route}: canonical`);
        const dimensions = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
        assert.ok(dimensions.scroll <= width + 1, `${route}: overflow ${JSON.stringify(dimensions)}`);
        const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
        for (const schema of schemas) JSON.parse(schema);
        if (route === '/news/seo-article') {
          const target = page.locator('#section-1');
          await page.getByRole('navigation', { name: 'Mục lục bài viết' }).getByRole('link').first().click();
          assert.equal(new URL(page.url()).hash, '#section-1');
          assert.equal(await target.count(), 1);
          assert.equal(await page.locator('.article-rich-content strong').textContent(), 'Chữ đậm');
          assert.equal(await page.locator('.article-rich-content table td').textContent(), 'Cà phê');
          const subheading = page.getByRole('navigation', { name: 'Mục lục bài viết' }).getByRole('link', { name: 'Hương vị & kỹ thuật' });
          await subheading.click(); assert.equal(new URL(page.url()).hash, '#section-2-heading-1');
          assert.equal(await page.locator('#section-2-heading-1').count(), 1);
          assert.equal(await page.getByAltText('Ảnh minh họa kỹ thuật').getAttribute('title'), 'Thông tin ảnh');
          assert.equal(await page.evaluate(() => window.articleXss), undefined);
          assert.equal(await page.locator('a[href^="javascript:"]').count(), 0);
        }
        if (route === '/' && width < 768) {
          await page.locator('#mobile-menu-btn').click();
          await page.locator('#mobile-navigation').waitFor({ state: 'visible' });
          assert.equal(await page.locator('#mobile-menu-btn').getAttribute('aria-expanded'), 'true');
          await page.locator('#mobile-menu-btn').click();
        }
        if (route === '/products/seo-product-0') {
          const product = schemas.map(JSON.parse).find(item => item['@type'] === 'Product');
          assert.equal(product.offers, undefined); assert.equal(product.aggregateRating, undefined);
        }
        if (route === '/products/seo-product-1') {
          assert.equal(await page.getByText('Mua Ngay', { exact: true }).count(), 0);
          assert.equal(await page.locator('#navbar-cart-btn, #mobile-cart-btn').count(), 0);
          const contact = page.locator('#product-main-cta').getByRole('button', { name: 'Liên hệ tư vấn' });
          await contact.click();
          const dialog = page.getByRole('dialog', { name: 'Liên hệ tư vấn' });
          await dialog.waitFor();
          assert.equal(await dialog.getByLabel('Sản phẩm quan tâm').inputValue(), products[1].title);
          assert.equal(await dialog.getByLabel('Sản phẩm quan tâm').getAttribute('readonly'), '');
          await dialog.getByLabel('Họ và tên', { exact: true }).fill('Khách tư vấn');
          await dialog.getByLabel('Số điện thoại / Zalo').fill('0349849996');
          await dialog.getByLabel('Email', { exact: true }).fill('inquiry@example.test');
          await dialog.getByRole('checkbox').check();
          await page.screenshot({ path: path.join(output, `product-inquiry-${width}.png`) });
          rejectInquiry = true;
          await dialog.getByRole('button', { name: 'Gửi yêu cầu tư vấn' }).click();
          await dialog.getByRole('alert').waitFor();
          assert.equal(await dialog.getByLabel('Họ và tên', { exact: true }).inputValue(), 'Khách tư vấn');
          rejectInquiry = false;
          await dialog.getByRole('button', { name: 'Gửi yêu cầu tư vấn' }).click();
          await dialog.getByRole('heading', { name: 'Đã gửi yêu cầu tư vấn' }).waitFor();
          assert.equal(inquiries.at(-1).productId, products[1].id);
          assert.equal(inquiries.at(-1).serviceType, 'equipment');
          await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
          assert.equal(await page.evaluate(() => document.body.style.overflow), '');
          assert.equal(await page.locator('#footer a[href="tel:0349849996"]').count(), 1);
          assert.equal(await page.locator('#footer a[href="https://zalo.me/0349849996"]').count(), 1);
          const product = schemas.map(JSON.parse).find(item => item['@type'] === 'Product');
          assert.equal(product.offers, undefined, 'Inquiry-only catalog must not describe an online sale offer');
          assert.equal(product.aggregateRating.ratingValue, 4); assert.equal(product.aggregateRating.reviewCount, 1);
          assert.equal(product.review[0].author.name, 'Khách kiểm thử');
          assert.equal(await page.locator('#product-reviews-section').getByText(product.review[0].reviewBody, { exact: true }).count(), 1);
          assert.equal(await page.evaluate(() => window.reviewXss), undefined);
          await page.getByRole('button', { name: 'Đăng nhập để đánh giá' }).click();
          await page.getByRole('dialog').waitFor();
          assert.equal(await page.getByRole('dialog').count(), 1);
          await page.keyboard.press('Escape');
        }
        await page.screenshot({ path: path.join(output, `${route.replaceAll('/', '_') || 'home'}-${width}.png`), fullPage: true });
        await page.screenshot({ path: path.join(output, `${route.replaceAll('/', '_') || 'home'}-${width}-viewport.png`) });
        console.log(`PASS ${width}px ${route}`);
      }
      await page.goto(origin + '/danh-muc/equipment?page=2');
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), canonical + '/danh-muc/equipment?page=2');
      assert.equal(await page.locator('a[href="/products/seo-product-12"]').count() > 0, true);
      await page.close();
    }
    const metadataPage = await browser.newPage();
    seoMode = 'override';
    for (const route of [...routes, '/contact', '/terms', '/privacy-policy', '/chinh-sach-doi-tra', '/chinh-sach-van-chuyen']) {
      await metadataPage.goto(origin + route, { waitUntil: 'networkidle' });
      assert.equal(await metadataPage.title(), `SEO ${route}`);
      assert.equal(await metadataPage.locator('head meta[name="description"]').getAttribute('content'), `Description ${route}`);
      assert.equal(await metadataPage.locator('meta[property="og:title"]').getAttribute('content'), `SEO ${route}`);
      assert.equal(new URL(await metadataPage.locator('head link[rel="canonical"]').getAttribute('href')).href, new URL(canonical + route).href);
      if (['/products', '/news', '/news/seo-article', '/products/seo-product-1'].includes(route)) {
        const editedImage = metadataPage.getByAltText(`Alt ${route}`).first();
        assert.equal(await editedImage.getAttribute('title'), `Image ${route}`);
      }
    }
    const seoHtml = await (await fetch(origin + '/products/seo-product-1', { headers: { 'User-Agent': 'Googlebot' } })).text();
    assert.ok(seoHtml.includes('alt="Alt /products/seo-product-1"'), 'Image metadata must be present in server-rendered HTML');
    await metadataPage.goto(origin + '/news', { waitUntil: 'networkidle' });
    await metadataPage.locator('a[href="/news/seo-article"]').first().click();
    await metadataPage.waitForURL(origin + '/news/seo-article');
    await metadataPage.getByAltText('Alt /news/seo-article').first().waitFor();
    assert.equal(await metadataPage.locator('img[alt="Alt /news"]:visible').count(), 0, 'Visible destination must not retain previous page image overrides');
    await metadataPage.goto(origin + '/products?brand=fixture', { waitUntil: 'networkidle' });
    assert.match(await metadataPage.locator('meta[name="robots"]').getAttribute('content'), /noindex/);
    assert.equal(await metadataPage.locator('link[rel="canonical"]').getAttribute('href'), canonical + '/products');
    await metadataPage.goto(origin + '/danh-muc/equipment?page=2', { waitUntil: 'networkidle' });
    assert.equal(await metadataPage.title(), 'SEO /danh-muc/equipment — Trang 2');
    assert.equal(await metadataPage.locator('link[rel="canonical"]').getAttribute('href'), canonical + '/danh-muc/equipment?page=2');
    for (const mode of ['blank', 'invalid', 'failed']) {
      seoMode = mode;
      await metadataPage.goto(origin + '/products/seo-product-1', { waitUntil: 'networkidle' });
      assert.match(await metadataPage.title(), /Máy pha thử nghiệm 1/);
      assert.equal(await metadataPage.locator('meta[name="description"]').getAttribute('content'), products[1].description);
    }
    await metadataPage.close();
    const beforeWarmup = seoLookups;
    assert.equal((await fetch(origin, { headers: { 'User-Agent': 'AlwaysOn' } })).status, 200);
    assert.equal(seoLookups, beforeWarmup, 'Azure process warmup must not query SEO storage and defeat SQL auto-pause');
    seoMode = 'none';
    for (const route of ['/danh-muc/unknown', '/danh-muc/equipment/unknown', '/thuong-hieu/unknown', '/news/category/unknown']) {
      const response = await fetch(origin + route, { headers: { 'User-Agent': 'Googlebot' } });
      // Next streams a 200 shell before notFound; it must then emit noindex.
      const html = await response.text();
      assert.ok(response.status === 404 || (response.status === 200 && /<meta name="robots" content="noindex"/.test(html)), `${route}: invalid pages must be excluded from indexing`);
    }
    upstreamFailed = true;
    assert.equal((await fetch(origin + '/sitemap.xml')).status, 500, 'Unavailable API must not produce a partial sitemap');
    console.log('SEO browser checks passed: metadata, sitemap, JSON-LD, pagination, 404s, upstream failure, mobile/desktop widths.');
  } catch (error) { fs.mkdirSync(path.resolve(root, '../output/seo'), { recursive: true }); fs.writeFileSync(path.resolve(root, '../output/seo/server.log'), logs); throw error; }
  finally { if (browser) await browser.close(); app.kill(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
