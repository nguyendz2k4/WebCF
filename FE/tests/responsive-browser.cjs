const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Run against a local preview; performs no writes to the backend.
const origin = process.env.RESPONSIVE_ORIGIN || 'http://localhost:3100';
const artifacts = path.resolve(__dirname, '../../output/responsive');
fs.mkdirSync(artifacts, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [320, 390, 430, 768, 1024, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: width < 768, hasTouch: width < 1024 });
      const page = await context.newPage();
      for (const route of ['/', '/contact', '/products', '/news']) {
        await page.goto(origin + route, { waitUntil: 'domcontentloaded', timeout: 120000 });
        await page.waitForTimeout(1200);
        assert.equal(await page.getByText('Chưa thể tải dữ liệu', { exact: true }).count(), 0, `${route}: data error`);
        // Exercise entrance animations at every section, not only initial render.
        for (const section of await page.locator('main section').all()) {
          await section.scrollIntoViewIfNeeded();
          await page.waitForTimeout(200);
        }
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        await page.waitForTimeout(400);
        const dimensions = await page.evaluate(() => ({ layout: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, visual: window.innerWidth }));
        assert.ok(dimensions.scroll <= width + 1 && dimensions.visual <= width + 1, `${width} ${route}: ${JSON.stringify(dimensions)}`);
        if (route === '/') {
          if (width < 1280) {
            await page.locator('#mobile-menu-btn').click();
            await page.locator('#mobile-navigation').waitFor({ state: 'visible' });
            assert.equal(await page.locator('#mobile-menu-btn').getAttribute('aria-expanded'), 'true');
            await page.locator('#mobile-menu-btn').click();
            await page.locator('#mobile-cart-btn').click();
            await page.getByRole('dialog').waitFor({ state: 'visible' });
            await page.waitForTimeout(800);
            const box = await page.getByRole('dialog').boundingBox();
            assert.ok(box.x >= -1 && box.x + box.width <= width + 1, 'Cart exceeds viewport');
            await page.getByRole('button', { name: 'Đóng giỏ hàng', exact: true }).click();
            await page.waitForTimeout(500);
          }
          await page.screenshot({ path: path.join(artifacts, `home-${width}.png`), fullPage: true });
        }
        console.log(`PASS ${width}px ${route}`);
      }
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
