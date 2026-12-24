import { isRecord } from '@/lib/contracts';

export type Row = { id: string; [key: string]: string | number };
export type Dataset = Record<string, Row[]>;
export type Field = {
  key: string;
  label: string;
  type?: "number" | "email" | "date" | "textarea" | "select" | "url";
  options?: string[];
  optionLabels?: Record<string, string>;
  placeholder?: string;
  hint?: string;
  optional?: boolean;
};

export const domainLabels: Record<string, string> = {
  equipment: "Thiết bị cà phê",
  ingredients: "Nguyên liệu pha chế",
};

export const priceTypeLabels: Record<string, string> = {
  fixed: "Giá cố định",
  from: "Giá từ",
  contact: "Liên hệ báo giá",
};

export const articleCategoryLabels: Record<string, string> = {
  "new-products": "Sản phẩm mới",
  "market-trends": "Xu hướng thị trường",
  "barista-tech": "Kỹ thuật Barista",
};

export const contactServiceLabels: Record<string, string> = {
  "full-setup": "Tư vấn mở quán trọn gói",
  equipment: "Thiết bị pha chế",
  "coffee-beans": "Nguồn hạt cà phê",
  "bar-training": "Đào tạo Barista",
};

export const configs: Record<
  string,
  { title: string; singular: string; description: string; fields: Field[] }
> = {
  products: {
    title: "Sản phẩm",
    singular: "sản phẩm",
    description: "Chăm chút danh mục, từ thiết bị đến từng hạt cà phê.",
    fields: [
      { key: "name", label: "Tên sản phẩm" },
      { key: "slug", label: "Đường dẫn sản phẩm", optional: true },
      { key: "domain", label: "Nhóm sản phẩm", type: "select", options: ["equipment", "ingredients"], optionLabels: domainLabels },
      { key: "sku", label: "Mã sản phẩm", optional: true },
      { key: "categoryId", label: "Danh mục", type: "select" },
      { key: "brandId", label: "Thương hiệu", type: "select" },
      { key: "priceType", label: "Kiểu giá", type: "select", options: ["fixed", "from", "contact"], optionLabels: priceTypeLabels },
      { key: "price", label: "Giá bán (₫)", type: "number" },
      { key: "availability", label: "Nhận đơn", type: "select", options: ["Nhận đặt hàng", "Ngừng nhận đơn"] },
      {
        key: "status",
        label: "Hiển thị",
        type: "select",
        options: ["Ẩn", "Đang bán"],
      },
      { key: "image", label: "URL hình ảnh", type: "url", optional: true },
      { key: "description", label: "Mô tả", type: "textarea", optional: true },
      { key: "warranty", label: "Bảo hành (bắt buộc khi xuất bản thiết bị)", optional: true },
      { key: "unitSize", label: "Quy cách (bắt buộc khi xuất bản nguyên liệu)", optional: true },
    ],
  },
  categories: {
    title: "Danh mục",
    singular: "danh mục",
    description: "Phân loại sản phẩm con trong 2 nhóm Thiết bị cà phê & Nguyên liệu pha chế (ví dụ: Máy pha cà phê, Máy xay, Hạt cà phê…).",
    fields: [
      {
        key: "name",
        label: "Tên danh mục",
        placeholder: "Ví dụ: Máy pha cà phê, Hạt cà phê đặc sản…",
      },
      {
        key: "domain",
        label: "Nhóm sản phẩm",
        type: "select",
        options: ["equipment", "ingredients"],
        optionLabels: domainLabels,
      },
      {
        key: "displayOrder",
        label: "Thứ tự hiển thị",
        type: "number",
        optional: true,
        hint: "Tự tăng theo thứ tự thêm mới (1, 2, 3…). Số nhỏ hiển thị trước, có thể sửa lại.",
      },
      { key: "status", label: "Hiển thị", type: "select", options: ["Đang hiển thị", "Ẩn"] },
    ],
  },
  brands: {
    title: "Thương hiệu",
    singular: "thương hiệu",
    description: "Quản lý thương hiệu của sản phẩm (ví dụ: Sanremo, Mahlkönig, Aura Lab, 1883…).",
    fields: [
      { key: "name", label: "Tên thương hiệu", placeholder: "Ví dụ: Sanremo, Mahlkönig, Aura…" },
      { key: "status", label: "Hiển thị", type: "select", options: ["Đang hiển thị", "Ẩn"] },
    ],
  },
  orders: {
    title: "Đơn hàng",
    singular: "đơn hàng",
    description:
      "Theo dõi hành trình đơn hàng từ tiếp nhận đến giao thành công.",
    fields: [
      { key: "name", label: "Mã đơn hàng" },
      { key: "customer", label: "Khách hàng" },
      { key: "email", label: "Email", type: "email" },
      { key: "total", label: "Giá trị (₫)", type: "number" },
      { key: "date", label: "Ngày đặt", type: "date" },
      {
        key: "status",
        label: "Trạng thái",
        type: "select",
        options: [
          "Chờ xác nhận",
          "Đã xác nhận",
          "Đang chuẩn bị",
          "Đang giao",
          "Hoàn tất",
          "Đã hủy",
        ],
      },
      {
        key: "payment",
        label: "Thanh toán",
        type: "select",
        options: ["Chưa thanh toán", "Đã thanh toán"],
      },
      {
        key: "description",
        label: "Chi tiết sản phẩm / ghi chú",
        type: "textarea",
      },
    ],
  },
  customers: {
    title: "Khách hàng",
    singular: "khách hàng",
    description: "Một nơi lưu giữ thông tin và kết nối với khách hàng.",
    fields: [
      { key: "name", label: "Họ tên / tên doanh nghiệp" },
      { key: "email", label: "Email", type: "email" },
      { key: "phone", label: "Số điện thoại" },
      { key: "address", label: "Địa chỉ" },
      {
        key: "status",
        label: "Nhóm khách hàng",
        type: "select",
        options: ["Khách lẻ", "Đối tác", "Doanh nghiệp"],
      },
    ],
  },
  articles: {
    title: "Bài viết",
    singular: "bài viết",
    description: "Quản lý câu chuyện, kiến thức và tin tức của Aura.",
    fields: [
      { key: "name", label: "Tiêu đề" },
      { key: "slug", label: "Đường dẫn (slug)", optional: true, placeholder: "Để trống để tự tạo từ tiêu đề" },
      {
        key: "category",
        label: "Chuyên mục",
        type: "select",
        options: ["new-products", "market-trends", "barista-tech"],
        optionLabels: articleCategoryLabels,
      },
      { key: "author", label: "Tác giả" },
      {
        key: "status",
        label: "Trạng thái",
        type: "select",
        options: ["Bản nháp", "Đã xuất bản"],
      },
      { key: "description", label: "Tóm tắt", type: "textarea" },
      { key: "content", label: "Nội dung bài viết", type: "textarea" },
      { key: "image", label: "URL ảnh bìa", type: "url", optional: true },
    ],
  },
  contacts: {
    title: "Liên hệ & tư vấn",
    singular: "yêu cầu",
    description: "Tiếp nhận và theo dõi các nhu cầu tư vấn từ khách hàng.",
    fields: [
      { key: "name", label: "Khách hàng" },
      { key: "email", label: "Email", type: "email" },
      { key: "phone", label: "Số điện thoại" },
      { key: "subject", label: "Chủ đề", optionLabels: contactServiceLabels },
      {
        key: "status",
        label: "Tiến độ",
        type: "select",
        options: ["Mới", "Đang xử lý", "Đã giải quyết"],
      },
      { key: "description", label: "Nội dung", type: "textarea" },
    ],
  },
  payments: {
    title: "Thanh toán",
    singular: "giao dịch",
    description: "Theo dõi giao dịch và đối soát thanh toán tại một nơi.",
    fields: [
      { key: "name", label: "Mã giao dịch" },
      { key: "order", label: "Mã đơn hàng" },
      { key: "customer", label: "Khách hàng" },
      { key: "total", label: "Số tiền (₫)", type: "number" },
      {
        key: "method",
        label: "Phương thức",
        type: "select",
        options: ["Chuyển khoản", "VNPay", "COD"],
      },
      { key: "date", label: "Ngày giao dịch", type: "date" },
      {
        key: "status",
        label: "Trạng thái",
        type: "select",
        options: ["Thành công", "Chờ xử lý", "Thất bại", "Đã hoàn tiền"],
      },
    ],
  },
  inventory: {
    title: "Tồn kho",
    singular: "tồn kho",
    description: "Theo dõi trạng thái nhận đơn. Hệ thống chưa quản lý số lượng tồn kho vật lý.",
    fields: [
      { key: "name", label: "Sản phẩm" },
      { key: "sku", label: "SKU" },
      { key: "categoryId", label: "Danh mục" },
      { key: "availability", label: "Nhận đơn" },
    ],
  },
};

export const money = (n: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(n);

export function createEmptyData(): Dataset {
  return {
    products: [],
    categories: [],
    brands: [],
    orders: [],
    customers: [],
    articles: [],
    contacts: [],
    payments: [],
  };
}

export function parseDataset(value: unknown): Dataset {
  if (!isRecord(value)) throw new Error('Invalid dataset');
  const result = createEmptyData();
  for (const key of Object.keys(result)) {
    const rows = value[key];
    if (!Array.isArray(rows) || !rows.every(row => isRecord(row)
      && typeof row.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(row.id)
      && Object.values(row).every(v => typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v)))
      && configs[key].fields.every(field => field.optional || typeof row[field.key] === (field.type === 'number' ? 'number' : 'string')))) throw new Error('Invalid dataset');
    result[key] = rows as Row[];
  }
  return result;
}
