const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { normalizeProductImage, readImageBody, MAX_IMAGE_BYTES, validImageName } = require('../src/lib/product-images.ts');

let platform;
test.before(async () => {
  const { testBindings } = await import('./worker-bindings.mjs');
  platform = await testBindings();
});
test.after(async () => platform?.dispose());

for (const format of ['jpeg', 'png', 'webp']) test(`decodes real ${format} and writes displayable WebP`, async () => {
  const input = await sharp({ create: { width: 24, height: 16, channels: 3, background: '#775544' } }).toFormat(format).toBuffer();
  const body = await normalizeProductImage(input, platform.env.IMAGES);
  const output = Buffer.from(await new Response(body).arrayBuffer());
  const metadata = await sharp(output).metadata();
  assert.equal(metadata.format, 'webp');
  assert.equal(metadata.width, 24);
  assert.equal(metadata.height, 16);
});
test('rejects fake images, SVG, empty and oversized files', async () => {
  for (const input of [Buffer.from('not a webp'), Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>'), Buffer.alloc(0), Buffer.alloc(MAX_IMAGE_BYTES + 1)])
    await assert.rejects(normalizeProductImage(input, platform.env.IMAGES));
});
test('bounds chunked bodies even when Content-Length is absent', async () => {
  const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(MAX_IMAGE_BYTES)); controller.enqueue(new Uint8Array(1)); controller.close(); } });
  await assert.rejects(readImageBody(stream), RangeError);
});
test('public image filenames cannot traverse directories or serve arbitrary files', () => {
  assert.equal(validImageName('d9428888-122b-4111-8c44-111111111111.webp'), true);
  for (const name of ['../settings.json', '%2e%2e', 'file.svg', '/tmp/a.webp', 'a.webp']) assert.equal(validImageName(name), false);
});
