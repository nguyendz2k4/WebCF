export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const validImageName = (name: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/.test(name);

export async function readImageBody(stream: ReadableStream<Uint8Array> | null) {
  if (!stream) throw new Error('Chưa chọn ảnh.');
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) { await reader.cancel(); throw new RangeError('Ảnh tối đa 5 MB.'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}

// Images.info reports the decoded dimensions but not animation frames.
// Reject APNG and animated WebP using their length-delimited container chunks.
function animated(bytes: Buffer, png: boolean) {
  let offset = png ? 8 : 12;
  while (offset + 8 <= bytes.length) {
    const length = png ? bytes.readUInt32BE(offset) : bytes.readUInt32LE(offset + 4);
    const type = bytes.toString('ascii', offset + (png ? 4 : 0), offset + (png ? 8 : 4));
    if ((png && type === 'acTL') || (!png && (type === 'ANIM' || type === 'ANMF'))) return true;
    offset += 8 + length + (png ? 4 : length % 2);
  }
  return false;
}

export async function normalizeProductImage(bytes: Buffer, images: ImagesBinding) {
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw new RangeError('Ảnh vượt giới hạn dung lượng.');
  const stream = () => new Response(new Uint8Array(bytes)).body!;
  const info = await images.info(stream());
  if (!('width' in info) || !['image/jpeg', 'image/png', 'image/webp'].includes(info.format)
    || info.width * info.height > 25_000_000 || (info.format !== 'image/jpeg' && animated(bytes, info.format === 'image/png'))) {
    throw new Error('Chỉ hỗ trợ ảnh tĩnh JPG, PNG hoặc WebP.');
  }
  const output = await images.input(stream())
    .transform({ width: 2400, height: 2400, fit: 'scale-down' })
    .output({ format: 'image/webp', quality: 90 });
  return output.image();
}

export async function storeProductImage(image: ReadableStream<Uint8Array>, bucket: R2Bucket) {
  const name = crypto.randomUUID() + '.webp';
  // R2 requires a known length. The transformed stream is bounded to 2400 x 2400.
  const bytes = await new Response(image).arrayBuffer();
  await bucket.put(name, bytes, { httpMetadata: { contentType: 'image/webp' } });
  return '/media/products/' + name;
}
