const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { stripTypeScriptTypes } = require('node:module');
const { allowedBackendRoute, allowedBackendQuery } = require('../src/lib/backend-policy.ts');
function load(file, bindings, names) {
  const source = fs.readFileSync(require.resolve(file), 'utf8').replace(/^import .*;\r?\n/gm, '').replace(/export /g, '');
  return vm.runInNewContext(stripTypeScriptTypes(source) + `\n;({ ${names} })`, bindings);
}
const contracts = load('../src/lib/contracts.ts', { isSafeImageUrl: () => true }, 'isRecord, parseReceipt');
const { parseOrderDocument, parseOrderHistory } = load('../src/lib/order-document.ts', contracts, 'parseOrderDocument, parseOrderHistory');
const receipt = { id: 'one', orderCode: 'AUR-ONE', total: 230000, status: 'submitted', paymentStatus: 'Chưa thanh toán',
  createdAt: '2026-09-15T00:00:00Z', recipientName: 'Khách', email: 'customer@example.test', phone: '0900000000', address: 'TP HCM',
  paymentMethod: 'cod', subtotal: 200000, discountTotal: 0, shippingFee: 30000, paidAmount: 0, refundedAmount: 0,
  items: [{ productName: 'Cà phê', quantity: 2, unitPrice: 100000, lineTotal: 200000 }] };
test('complete receipts survive parsing; missing or corrupt money/lines cannot be printed', () => {
  assert.equal(parseOrderDocument(receipt).items[0].productName, 'Cà phê');
  for (const change of [{ items: [] }, { items: [{ ...receipt.items[0], quantity: 0 }] }, { paidAmount: NaN }, { createdAt: 'invalid' }, { shippingFee: -1 }]) assert.throws(() => parseOrderDocument({ ...receipt, ...change }));
  assert.equal(parseOrderHistory({ items: [receipt], totalItems: 1 }).items.length, 1);
  assert.equal(parseOrderHistory({ items: [], totalItems: 0 }).items.length, 0);
  assert.throws(() => parseOrderHistory({ items: [receipt], totalItems: -1 }));
});
test('gateway allows customer history pagination but rejects customerId injection and writes', () => {
  assert.equal(allowedBackendRoute('orders', 'GET'), true);
  assert.equal(allowedBackendRoute('orders', 'DELETE'), false);
  assert.equal(allowedBackendQuery('orders', 'GET', new URLSearchParams('page=2&pageSize=10')), true);
  for (const query of ['customerId=another', 'page=0', 'page=1&page=2', 'pageSize=1000']) assert.equal(allowedBackendQuery('orders', 'GET', new URLSearchParams(query)), false);
});
