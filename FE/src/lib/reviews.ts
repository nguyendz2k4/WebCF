export const MAX_REVIEW_IMAGES = 4;

function safeReviewImage(value: string): boolean {
  if (/^\/(?!\/)/.test(value) && !/[\\\x00-\x20]/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'images.unsplash.com' && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

export interface PublishedReview {
  id: string;
  displayName: string;
  rating: number;
  comment: string;
  images?: string[];
  createdAt: string;
  verifiedPurchase?: boolean;
}

export interface ReviewSummary {
  count: number;
  average: number | null;
  reviews: { items: PublishedReview[]; page: number; totalPages: number };
}

export function parseReviewSummary(value: unknown): ReviewSummary {
  const record = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (
    !record(value)
    || !Number.isSafeInteger(value.count)
    || value.count < 0
    || (value.count === 0 ? value.average !== null : typeof value.average !== 'number' || !Number.isFinite(value.average) || value.average < 1 || value.average > 5)
    || !record(value.reviews)
    || !Array.isArray(value.reviews.items)
    || value.reviews.items.length > Math.min(100, value.count)
    || !Number.isSafeInteger(value.reviews.page)
    || value.reviews.page < 1
    || !Number.isSafeInteger(value.reviews.totalPages)
    || value.reviews.totalPages < 0
    || (value.count === 0 ? value.reviews.totalPages !== 0 : value.reviews.totalPages < 1)
    || !value.reviews.items.every((r: unknown) =>
      record(r)
      && ['id', 'displayName', 'comment', 'createdAt'].every(k => typeof r[k] === 'string' && r[k].trim().length > 0)
      && (r.verifiedPurchase === undefined || typeof r.verifiedPurchase === 'boolean')
      && (r.images === undefined || (Array.isArray(r.images) && r.images.length <= MAX_REVIEW_IMAGES && r.images.every((u: unknown) => typeof u === 'string' && safeReviewImage(u))))
      && Number.isInteger(r.rating)
      && r.rating >= 1
      && r.rating <= 5
      && Number.isFinite(Date.parse(r.createdAt)),
    )
  ) {
    throw new Error('Invalid review data');
  }
  return value as ReviewSummary;
}
