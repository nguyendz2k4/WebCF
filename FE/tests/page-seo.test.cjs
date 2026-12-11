const test = require('node:test');
const assert = require('node:assert/strict');
const { applyPageSeo, seoImageAttributes } = require('../src/lib/page-seo-metadata.ts');
const base = { title: 'Default', description: 'Default description', keywords: ['default'], alternates: { canonical: '/products?page=2' },
  robots: { index: false, follow: true }, openGraph: { type: 'article', url: '/news/example', publishedTime: '2026-01-01', images: ['/images/example.png'] } };
test('SEO overrides preserve canonical, robots, publication data and images', () => {
  const result = applyPageSeo(base, { path: '/products', title: 'Custom', description: 'Custom description', keywords: 'one, two', media: [], robots: { index: true } }, 2);
  assert.deepEqual(result.title, { absolute: 'Custom — Trang 2' });
  assert.equal(result.description, 'Custom description'); assert.deepEqual(result.keywords, ['one', 'two']);
  assert.deepEqual(result.alternates, base.alternates); assert.deepEqual(result.robots, base.robots);
  assert.equal(result.openGraph.type, 'article'); assert.equal(result.openGraph.publishedTime, '2026-01-01');
  assert.deepEqual(result.openGraph.images, base.openGraph.images); assert.equal(result.twitter.title, 'Custom — Trang 2');
  assert.equal(base.title, 'Default');
});
test('Missing and blank SEO values retain automatic metadata', () => {
  assert.equal(applyPageSeo(base, null), base);
  assert.deepEqual(applyPageSeo(base, { path: '/products', title: ' ', description: '', keywords: '', media: [] }), base);
});
test('Image SEO matches the original URL exactly and preserves decorative empty alt', () => {
  const media = [{ url: '/images/product.png', alt: 'Mặt trước máy', title: 'Máy cà phê' }];
  assert.deepEqual(seoImageAttributes(media, '/images/product.png', 'Default'), { alt: 'Mặt trước máy', title: 'Máy cà phê' });
  assert.deepEqual(seoImageAttributes(media, '/images/product.png', ''), { alt: '', title: undefined });
  assert.deepEqual(seoImageAttributes(media, '/images/other.png', 'Original', 'Title'), { alt: 'Original', title: 'Title' });
});
