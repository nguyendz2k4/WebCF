const test = require('node:test');
const assert = require('node:assert/strict');
const { parseReviewSummary } = require('../src/lib/reviews.ts');
const { allowedBackendRoute, allowedBackendQuery } = require('../src/lib/backend-policy.ts');
const sample = () => ({ count: 1, average: 4, reviews: { items: [{ id: 'fixture', displayName: 'Khách hàng', rating: 4, comment: '<script>plain text</script>', createdAt: '2026-09-28T01:00:00Z' }], page: 1, totalPages: 1 } });
test('Review data preserves genuine ratings and empty states', () => {
  assert.deepEqual(parseReviewSummary(sample()), sample());
  const withPhotos = sample();
  withPhotos.reviews.items[0].images = ['/media/products/0421261e-05de-41c2-937f-6011d0e16678.webp'];
  assert.deepEqual(parseReviewSummary(withPhotos), withPhotos);
  const badPhotos = sample();
  badPhotos.reviews.items[0].images = ['javascript:alert(1)'];
  assert.throws(() => parseReviewSummary(badPhotos));
  const tooManyPhotos = sample();
  tooManyPhotos.reviews.items[0].images = ['/a.webp', '/b.webp', '/c.webp', '/d.webp', '/e.webp'];
  assert.throws(() => parseReviewSummary(tooManyPhotos));
  const empty = { count: 0, average: null, reviews: { items: [], page: 1, totalPages: 0 } };
  assert.deepEqual(parseReviewSummary(empty), empty);
});
test('Malformed or contradictory ratings cannot feed product schema', () => {
  for (const mutate of [v => v.count = -1, v => v.average = 5.1, v => v.average = null, v => v.count = 0,
    v => v.reviews.items[0].rating = 4.5, v => v.reviews.items[0].createdAt = 'invalid', v => v.reviews.items[0].displayName = '',
    v => v.reviews.page = 0, v => v.reviews.totalPages = 0]) {
    const value = sample(); mutate(value); assert.throws(() => parseReviewSummary(value));
  }
  for (const value of [null, {}, [], { success: false }]) assert.throws(() => parseReviewSummary(value));
});
test('Review proxy exposes only intended actions and pagination', () => {
  const path = 'products/00000000-0000-0000-0000-000000000001/reviews';
  assert.equal(allowedBackendRoute(path, 'GET'), true);
  assert.equal(allowedBackendRoute(path, 'POST'), true);
  for (const method of ['PUT', 'PATCH', 'DELETE']) assert.equal(allowedBackendRoute(path, method), false);
  assert.equal(allowedBackendRoute('admin/reviews/fixture/status', 'PATCH'), true);
  assert.equal(allowedBackendRoute('admin/reviews/fixture/status', 'POST'), false);
  assert.equal(allowedBackendQuery(path, 'GET', new URLSearchParams('page=2&pageSize=10')), true);
  for (const query of ['status=pending', 'customerId=x', 'page=1&page=2', 'pageSize=101', 'page=0'])
    assert.equal(allowedBackendQuery(path, 'GET', new URLSearchParams(query)), false);
});
