const test = require('node:test');
const assert = require('node:assert/strict');
const { browserLoginResponse, securityFields } = require('../src/lib/login-security.ts');
const { allowUpload } = require('../src/lib/upload-rate-limit.ts');

test('browser login strips bearer token while retaining MFA challenge and one-time recovery codes', () => {
  const original = { success: true, data: { token: 'must-not-reach-browser', requiresMfa: true, setupToken: 'limited-setup-only', recoveryCodes: ['one-time'] } };
  const value = browserLoginResponse(original);
  assert.equal(value.data.token, undefined);
  assert.equal(value.data.setupToken, 'limited-setup-only');
  assert.deepEqual(value.data.recoveryCodes, ['one-time']);
  assert.ok(original.data.token);
});
test('security fields forward only explicit MFA/password-change input', () => {
  const form = new FormData();
  form.set('twoFactorCode', '123 456'); form.set('isAdmin', 'true');
  assert.deepEqual(securityFields(form, { setupToken: 'setup' }), { twoFactorCode: '123456', setupToken: 'setup' });
  assert.deepEqual(securityFields(new FormData(), null), {});
});
test('upload quota isolates accounts and resets after one minute', async t => {
  const { testBindings } = await import('./worker-bindings.mjs');
  const platform = await testBindings();
  t.after(() => platform.dispose());
  const { DB } = platform.env;
  for (const id of ['test-a', 'test-b']) {
    await DB.prepare('INSERT INTO AppUser(Id,DisplayName,Email,Version) VALUES(?,?,?,?)')
      .bind(id, id, id + '@example.test', 'test').run();
  }
  for (let i = 0; i < 10; i++) assert.equal(await allowUpload(DB, 'test-a', 1000), true);
  assert.equal(await allowUpload(DB, 'test-a', 1001), false);
  assert.equal(await allowUpload(DB, 'test-b', 1001), true);
  assert.equal(await allowUpload(DB, 'test-a', 61000), true);
});
