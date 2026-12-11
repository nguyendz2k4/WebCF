import { bindings } from '@/lib/cloudflare';
import { NextRequest } from 'next/server';
import { getServerSession } from '@/lib/backend-server';
import { MAX_IMAGE_BYTES, readImageBody, normalizeProductImage, storeProductImage } from '@/lib/product-images';
import { allowUpload } from '@/lib/upload-rate-limit';

export const runtime = 'nodejs';
const fail = (status: number, message: string) => Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: NextRequest) {
  const env = bindings();
  if (env.DISABLE_PRODUCT_UPLOADS === 'true') return fail(503, 'Tải ảnh đang tạm dừng.');
  const production = process.env.NODE_ENV === 'production';
  if (production && !process.env.APP_ORIGIN) return fail(503, 'Chưa cấu hình dịch vụ ảnh.');
  let origin: string;
  try { origin = new URL(process.env.APP_ORIGIN ?? request.nextUrl.origin).origin; }
  catch { return fail(503, 'Chưa cấu hình dịch vụ ảnh.'); }
  if (request.headers.get('origin') !== origin || request.headers.get('x-aura-request') !== '1'
    || ['cross-site', 'same-site'].includes(request.headers.get('sec-fetch-site') ?? '')) return fail(403, 'Yêu cầu không hợp lệ.');
  const { session, unavailable } = await getServerSession();
  if (unavailable) return fail(503, 'Không thể kiểm tra phiên đăng nhập.');
  if (!session) return fail(401, 'Vui lòng đăng nhập lại.');
  if (!session.isAdmin || !session.permissions.some(p => ['Permissions.Products.Create', 'Permissions.Products.EditGeneral'].includes(p)))
    return fail(403, 'Bạn không có quyền tải ảnh sản phẩm.');
  const { DB, UPLOADS, IMAGES } = env;
  if (!await allowUpload(DB, session.user.id)) return Response.json({ message: 'Tối đa 10 ảnh mỗi phút. Vui lòng thử lại sau.' }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' } });
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(request.headers.get('content-type') ?? ''))
    return fail(415, 'Chọn ảnh JPG, PNG hoặc WebP.');
  if (Number(request.headers.get('content-length')) > MAX_IMAGE_BYTES) return fail(413, 'Ảnh tối đa 5 MB.');
  let image: ReadableStream<Uint8Array>;
  try { image = await normalizeProductImage(await readImageBody(request.body), IMAGES); }
  catch (error) { return fail(error instanceof RangeError ? 413 : 400, 'Ảnh không hợp lệ. Chọn ảnh tĩnh JPG, PNG hoặc WebP tối đa 5 MB và 25 triệu điểm ảnh.'); }
  try { return Response.json({ url: await storeProductImage(image, UPLOADS) }, { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return fail(503, 'Không thể lưu ảnh. Vui lòng thử lại.'); }
}
