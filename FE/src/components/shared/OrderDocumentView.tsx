'use client';
import { formatOrderMoney as money, orderStatusLabel, type OrderDocument } from '@/lib/order-document';
export function OrderDocumentView({ receipt }: { receipt: OrderDocument }) {
  return <article className="order-document space-y-6 rounded-xl border border-[var(--cream-shadow)] bg-white p-5 sm:p-8 text-left">
    <header className="space-y-2 border-b pb-5"><p className="text-sm tracking-widest uppercase">Aura Coffee Solutions</p><h2 className="font-serif text-2xl">Phiếu xác nhận đơn hàng</h2>
      <p className="break-all">Mã đơn: <strong>{receipt.orderCode}</strong></p><p>Ngày đặt: {new Date(receipt.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} (GMT+7)</p></header>
    <div className="space-y-1 break-words"><p><strong>{receipt.recipientName}</strong></p><p>{receipt.phone} · {receipt.email}</p><p>{receipt.address}</p></div>
    <div className="space-y-1"><p>Đơn hàng: <strong>{orderStatusLabel(receipt.status)}</strong></p><p>Thanh toán: <strong>{receipt.paymentStatus}</strong></p><p>Phương thức: {receipt.paymentMethod === 'cod' ? 'Thanh toán khi nhận hàng (COD)' : 'Chuyển khoản ngân hàng'}</p></div>
    <div className="overflow-x-auto"><table className="w-full text-sm border-collapse"><caption className="sr-only">Chi tiết sản phẩm trong đơn hàng</caption>
      <thead><tr className="border-b"><th scope="col" className="py-3 text-left">Sản phẩm</th><th scope="col" className="p-2">SL</th><th scope="col" className="p-2 text-right">Đơn giá</th><th scope="col" className="py-3 text-right">Thành tiền</th></tr></thead>
      <tbody>{receipt.items.map((item, index) => <tr key={index} className="border-b align-top"><td className="py-3 pr-2 break-words">{item.productName}</td><td className="p-2 text-center">{item.quantity}</td><td className="p-2 text-right whitespace-nowrap">{money(item.unitPrice)}</td><td className="py-3 text-right whitespace-nowrap">{money(item.lineTotal)}</td></tr>)}</tbody></table></div>
    <dl className="ml-auto max-w-sm space-y-2">{([['Tiền hàng', receipt.subtotal], ['Giảm giá', receipt.discountTotal ? -receipt.discountTotal : 0], ['Vận chuyển', receipt.shippingFee], ['Tổng cộng', receipt.total], ['Đã thu (sau hoàn tiền)', receipt.paidAmount], ['Đã hoàn tiền', receipt.refundedAmount], ['Còn phải thanh toán', Math.max(0, receipt.total - receipt.paidAmount)]] as const).map(([label, value]) =>
      <div key={label} className={`flex justify-between gap-4 ${label === 'Tổng cộng' ? 'font-semibold text-lg border-t pt-3' : ''}`}><dt>{label}</dt><dd className="whitespace-nowrap">{money(value)}</dd></div>)}</dl>
    <p className="text-sm text-[var(--espresso-light)]">Phiếu xác nhận đơn hàng, không phải hoá đơn điện tử VAT. Trạng thái thanh toán được cập nhật khi cửa hàng ghi nhận tiền.</p>
    <button className="print:hidden rounded bg-[var(--espresso-ink)] px-5 py-3 text-white" onClick={() => window.print()}>In / Lưu PDF</button>
  </article>;
}
