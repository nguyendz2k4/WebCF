// Browser UI fixture only; API responses are intercepted and no customer data or email is used.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const receipt = { id: 'test-order', orderCode: 'AUR-TEST-2026', total: 230000, status: 'submitted', paymentStatus: 'Chưa thanh toán', createdAt: '2026-09-15T00:00:00Z', recipientName: 'Khách kiểm thử', email: 'test@example.test', phone: '0900000000', address: '123 Đường Cà Phê, TP HCM', paymentMethod: 'cod', subtotal: 200000, discountTotal: 0, shippingFee: 30000, paidAmount: 0, refundedAmount: 0, items: [{ productName: 'Cà phê Arabica Đà Lạt', quantity: 2, unitPrice: 100000, lineTotal: 200000 }] };
(async () => {
  const browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge' });
  try {
    const page = await browser.newPage();
    let loggedIn = true;
    await page.route('**/api/backend/**', route => {
      const pathname = new URL(route.request().url()).pathname;
      let data;
      if (pathname.endsWith('/auth/me')) data = { user: { id: 'customer-test', name: 'Khách kiểm thử', email: 'test@example.test', role: 'owner' }, isAdmin: false };
      else if (pathname.endsWith('/cart')) data = { items: [] };
      else if (pathname.endsWith('/orders/test-order')) data = receipt;
      else if (pathname.endsWith('/orders')) data = { items: [receipt], totalItems: 1 };
      else data = {};
      return route.fulfill({ status: loggedIn ? 200 : 401, contentType: 'application/json', body: JSON.stringify({ success: loggedIn, data }) });
    });
    const base = process.env.ORDER_TEST_ORIGIN || 'http://127.0.0.1:3000';
    await page.goto(base + '/account/orders');
    await page.getByRole('link', { name: 'Xem phiếu đơn hàng' }).click();
    await page.getByRole('heading', { name: 'Phiếu xác nhận đơn hàng' }).waitFor();
    assert.equal(await page.locator('.order-document').getByText('Cà phê Arabica Đà Lạt').count(), 1);
    const output = path.join(__dirname, '..', '.next', 'order-qa'); fs.mkdirSync(output, { recursive: true });
    await page.screenshot({ path: path.join(output, 'desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({ path: path.join(output, 'mobile.png'), fullPage: true });
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('#navbar').isVisible(), false);
    assert.equal(await page.getByRole('button', { name: 'In / Lưu PDF' }).isVisible(), false);
    await page.pdf({ path: path.join(output, 'receipt.pdf'), format: 'A4', printBackground: true });
    await page.emulateMedia({ media: 'screen' });
    loggedIn = false;
    await page.evaluate(() => window.dispatchEvent(new Event('aura:session-expired')));
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).waitFor();
    assert.equal(await page.locator('.order-document').count(), 0);
    console.log('PASS history navigation, receipt details, mobile width, print rules, session-expiry privacy');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
