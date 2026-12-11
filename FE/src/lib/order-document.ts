import { isRecord, parseReceipt, type OrderReceipt } from './contracts';
export interface OrderDocument extends OrderReceipt {
  createdAt: string; recipientName: string; email: string | null; phone: string; address: string;
  paymentMethod: string; subtotal: number; discountTotal: number; shippingFee: number;
  paidAmount: number; refundedAmount: number;
  items: { productName: string; quantity: number; unitPrice: number; lineTotal: number }[];
}
export const orderStatusLabel = (status: string) => ({ submitted: 'Chờ xác nhận', confirmed: 'Đã xác nhận', processing: 'Đang chuẩn bị', dispatched: 'Đang giao hàng', completed: 'Hoàn tất', cancelled: 'Đã huỷ' }[status] ?? status);
export const formatOrderMoney = (amount: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
export function parseOrderDocument(value: unknown): OrderDocument {
  parseReceipt(value);
  if (!isRecord(value) || !['createdAt', 'recipientName', 'phone', 'address', 'paymentMethod'].every(key => typeof value[key] === 'string')
    || !Number.isFinite(Date.parse(String(value.createdAt))) || !(value.email == null || typeof value.email === 'string')
    || !['subtotal', 'discountTotal', 'shippingFee', 'paidAmount', 'refundedAmount'].every(key => typeof value[key] === 'number' && Number.isFinite(value[key]) && value[key] >= 0)
    || !Array.isArray(value.items) || value.items.length === 0 || !value.items.every(item => isRecord(item)
      && typeof item.productName === 'string' && typeof item.quantity === 'number' && Number.isSafeInteger(item.quantity) && item.quantity > 0
      && ['unitPrice', 'lineTotal'].every(key => typeof item[key] === 'number' && Number.isFinite(item[key]) && item[key] >= 0))) throw new Error('Invalid order document');
  return value as unknown as OrderDocument;
}
export function parseOrderHistory(value: unknown): { items: OrderDocument[]; totalItems: number } {
  if (!isRecord(value) || !Array.isArray(value.items) || typeof value.totalItems !== 'number' || !Number.isSafeInteger(value.totalItems) || value.totalItems < 0) throw new Error('Invalid order history');
  return { items: value.items.map(parseOrderDocument), totalItems: value.totalItems };
}
