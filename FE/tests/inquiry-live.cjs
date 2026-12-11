// Production smoke: opens the inquiry form but NEVER submits a lead or sends an email.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const origin = 'https://coffeenowservices.vn';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const report = { checkedAt: new Date().toISOString(), submittedLeads: 0, widths: [] };
  const output = path.resolve(__dirname, '../../output/seo');
  fs.mkdirSync(output, { recursive: true });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = []; page.on('pageerror', error => errors.push(error.message));
      const response = await page.goto(origin, { waitUntil: 'networkidle', timeout: 90000 });
      assert.equal(response.status(), 200);
      assert.equal(await page.locator('#navbar-cart-btn, #mobile-cart-btn').count(), 0);
      assert.equal(await page.getByRole('button', { name: 'Mua Ngay', exact: true }).count(), 0);
      assert.equal(await page.locator('#footer a[href="tel:0349849996"]').count(), 1);
      assert.equal(await page.locator('#footer a[href="https://zalo.me/0349849996"]').count(), 1);
      await page.locator('#equipment-contact-btn').click();
      const dialog = page.getByRole('dialog', { name: 'Liên hệ tư vấn' });
      await dialog.waitFor();
      const selected = await dialog.getByLabel('Sản phẩm quan tâm').inputValue();
      assert.equal(selected, 'Sanremo Zoe Compact 2 Group');
      assert.equal(await dialog.getByLabel('Sản phẩm quan tâm').getAttribute('readonly'), '');
      assert.ok((await dialog.getByLabel('Nhu cầu tư vấn').inputValue()).includes(selected));
      assert.equal(await dialog.getByRole('button', { name: 'Gửi yêu cầu tư vấn' }).isEnabled(), true);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: path.join(output, `inquiry-live-${width}.png`) });
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
      assert.deepEqual(errors, []);
      report.widths.push({ width, selected, passed: true });
      await page.close();
    }
    const cart = await fetch('https://api.coffeenowservices.vn/api/cart', { signal: AbortSignal.timeout(30000) });
    assert.equal(cart.status, 404);
    report.cartStatus = cart.status; report.passed = true;
    console.log('PASS live inquiry model: mobile/desktop prefilled form, phone/Zalo, no purchase buttons, cart retired; no lead submitted.');
  } catch (error) { report.passed = false; report.error = error.message; throw error; }
  finally { fs.writeFileSync(path.join(output, 'inquiry-live.json'), JSON.stringify(report, null, 2)); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
