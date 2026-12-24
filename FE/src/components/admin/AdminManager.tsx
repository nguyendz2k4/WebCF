"use client";
import dynamic from 'next/dynamic';
import { useState } from "react";
import { Search, Plus, Download, Pencil, Trash2, X, Coffee, ChevronLeft, ChevronRight, Check, ShieldCheck, Eye } from "lucide-react";
import { configs, money, type Dataset, type Field, type Row } from "./model";
import { csvCell, isSafeImageUrl } from "@/lib/security";
import ProductImagePicker from './ProductImagePicker';
import ProductEditor from './ProductEditor';
import { Badge, Modal } from './AdminPrimitives';

const ArticleSectionsEditor = dynamic(() => import('./ArticleSectionsEditor'), { ssr: false, loading: () => <p role="status">Đang mở nội dung bài viết…</p> });

export default function Manager({
  section,
  data,
  commit,
  notify,
  busy,
  permissions,
  onProductSaved,
}: {
  section: string;
  data: Dataset;
  commit: (resource: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', row: Row) => Promise<boolean>;
  busy: boolean;
  permissions: string[];
  notify: (s: string) => void;
  onProductSaved: () => void;
}) {
  const inventory = section === "inventory";
  const key = inventory ? "products" : section;
  const config = configs[section];
  const rows = data[key] || [];
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Row | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [view, setView] = useState<Row | null>(null);
  const [error, setError] = useState("");

  const permissionName: Record<string, string> = { products: 'Products', articles: 'Articles', categories: 'Categories', brands: 'Brands', orders: 'Orders', contacts: 'Contacts' };
  const can = (action: string) => permissions.includes(`Permissions.${permissionName[section]}.${action}`);
  const canCreate = ['products', 'articles'].includes(section) ? can('Create') : ['categories', 'brands'].includes(section) && can('Manage');
  const canEdit = section === 'products' ? can('EditGeneral') : section === 'articles' ? can('Edit') : section === 'orders' ? can('UpdateStatus') : ['categories', 'brands', 'contacts'].includes(section) && can('Manage');
  const canDelete = ['products', 'articles'].includes(section) ? can('Delete') : ['categories', 'brands'].includes(section) && can('Manage');
  const existingEditor = !!editor && rows.some(r => r.id === editor.id);
  const editable = (field: string) => editor?._action === 'price' ? ['price', 'priceType'].includes(field)
    : section === 'orders' ? ['status', 'description'].includes(field)
    : section === 'contacts' ? field === 'status'
    : ['products', 'articles'].includes(section) && field === 'status' ? false
    : section === 'products' && existingEditor && ['price', 'priceType'].includes(field) ? false : true;

  const nextCategoryOrder = () =>
    rows.reduce((max, r) => Math.max(max, Number(r.displayOrder) || 0), 0) + 1;

  const fields = inventory
    ? config.fields
    : config.fields.map((f) =>
        section === "products" && ["categoryId", "brandId"].includes(f.key)
          ? { ...f, options: [...new Set([...data[f.key === "categoryId" ? "categories" : "brands"].map((row) => row.id), ...(editor?.[f.key] ? [String(editor[f.key])] : [])])] }
          : f,
      );

  const displayLabel = (f: Field | undefined, raw: unknown): string => {
    const str = String(raw ?? "");
    if (!f) return str || "—";
    if (["categoryId", "brandId"].includes(f.key)) {
      return String(data[f.key === "categoryId" ? "categories" : "brands"].find(row => row.id === str)?.name ?? (str || "—"));
    }
    return f.optionLabels?.[str] ?? (str || "—");
  };

  const filterKey = inventory
    ? "availability"
    : section === "products"
      ? "categoryId"
      : section === "categories"
        ? "domain"
        : config.fields.some((f) => f.key === "status")
          ? "status"
          : "";
  const filterField = fields.find((f) => f.key === filterKey);

  const filtered = rows.filter(
    (r) =>
      (!query ||
        Object.values(r).some((v) =>
          String(v)
            .toLocaleLowerCase("vi")
            .includes(query.toLocaleLowerCase("vi")),
        ) ||
        fields.some((f) =>
          displayLabel(f, r[f.key])
            .toLocaleLowerCase("vi")
            .includes(query.toLocaleLowerCase("vi")),
        )) &&
      (filter === "all" ||
        (inventory
          ? filter === "out"
            ? r.availability === 'Ngừng nhận đơn'
            : r.availability === 'Nhận đặt hàng'
          : String(r[filterKey]) === filter)),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 8));
  const current = Math.min(page, pages);

  const visibleColumns: Record<string, string[]> = {
    products: ["name", "sku", "categoryId", "price", "availability", "status"],
    categories: ["name", "domain", "displayOrder", "status"],
    brands: ["name", "status"],
    inventory: ["name", "sku", "categoryId", "availability"],
    orders: ["name", "customer", "total", "date", "status", "payment"],
    customers: ["name", "email", "phone", "status"],
    articles: ["name", "category", "author", "status"],
    contacts: ["name", "phone", "subject", "status"],
    payments: ["name", "order", "customer", "total", "method", "date", "status"],
  };
  const columns = visibleColumns[section].map((colKey) => fields.find((f) => f.key === colKey)!);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editor || busy || imageUploading) return;
    const values = new FormData(e.currentTarget);
    const updated = { ...editor };
    for (const f of fields) {
      if (section === 'products' && ['slug', 'sku'].includes(f.key)) continue;
      if (!editable(f.key)) continue;
      const v = String(values.get(f.key) || "").trim();
      if (!v) {
        if (section === "categories" && f.key === "displayOrder") {
          updated.displayOrder = existingEditor ? Number(editor.displayOrder) || 1 : nextCategoryOrder();
          continue;
        }
        if (!f.optional) {
          setError(`Vui lòng nhập ${f.label.toLowerCase()}.`);
          return;
        }
        updated[f.key] = "";
        continue;
      }
      if (
        f.type === "number" &&
        (!Number.isSafeInteger(Number(v)) || Number(v) < 0)
      ) {
        setError(`${f.label} phải là số nguyên không âm hợp lệ.`);
        return;
      }
      if (["slug", "code"].includes(f.key) && v && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)) {
        setError(f.label + " chỉ gồm chữ thường, số và dấu gạch ngang.");
        return;
      }
      if (v.length > (f.type === 'textarea' ? 20000 : 2000)) { setError(f.label + " quá dài."); return; }
      if (f.type === 'url' && v && !isSafeImageUrl(v)) { setError("URL ảnh phải thuộc nguồn ảnh được cho phép."); return; }
      if (f.type === 'select' && !f.options?.includes(v)) { setError(f.label + " không hợp lệ."); return; }
      updated[f.key] = f.type === "number" ? Number(v) : v;
    }
    const selectedCategory = data.categories.find(row => row.id === updated.categoryId);
    if (section === 'products' && selectedCategory && selectedCategory.domain !== updated.domain) { setError('Danh mục không thuộc nhóm sản phẩm đã chọn.'); return; }
    if (section === 'articles') {
      try { const value = JSON.parse(String(updated.content)); if (!Array.isArray(value) || !value.every(s => s && Array.isArray(s.body) && s.body.every((p: unknown) => typeof p === 'string'))) throw new Error(); }
      catch { setError('Nội dung phải là mảng JSON, ví dụ: [{"body":["Đoạn văn"]}].'); return; }
    }
    const unique =
      ["orders", "categories", "payments"].includes(section)
          ? "name"
          : null;
    if (
      unique &&
      rows.some(
        (r) =>
          r.id !== updated.id &&
          String(r[unique]).toLocaleLowerCase("vi") ===
            String(updated[unique]).toLocaleLowerCase("vi"),
      )
    ) {
      setError("Tên này đã tồn tại. Vui lòng sử dụng tên khác.");
      return;
    }
    const exists = rows.some(row => row.id === updated.id);
    if (await commit(key, updated._action === 'price' || ['orders', 'contacts'].includes(section) ? 'PATCH' : exists ? 'PUT' : 'POST', updated)) setEditor(null);
  }

  async function remove() {
    if (!deleting || busy) return;
    if (await commit(key, 'DELETE', deleting)) setDeleting(null);
  }

  function csv() {
    const escape = csvCell;
    const content =
      "\uFEFF" +
      [
        fields.map((f) => escape(f.label)).join(","),
        ...filtered.map((r) => fields.map((f) => escape(displayLabel(f, r[f.key]))).join(",")),
      ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `aura-${section}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Đã xuất ${filtered.length} bản ghi theo bộ lọc hiện tại.`);
  }

  return (
    <>
      {section === "payments" && (
        <div className="adm-info-line">
          <ShieldCheck size={16} />
          Trạng thái thanh toán phải được xác nhận bởi hệ thống xử lý giao dịch.
        </div>
      )}
      {inventory && (
        <div className="adm-inventory-summary">
          {[
            ["Tổng sản phẩm", rows.length],
            ["Nhận đặt hàng", rows.filter(r => r.availability === 'Nhận đặt hàng').length],
            ["Ngừng nhận đơn", rows.filter(r => r.availability === 'Ngừng nhận đơn').length],
          ].map(([label, value]) => (
            <div className="adm-panel" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      <section className="adm-panel adm-manager">
        <div className="adm-manager-heading">
          <div>
            <h2>
              Danh sách {config.singular}{" "}
              <span className="adm-count">{rows.length}</span>
            </h2>
            <p>
              {inventory
                ? "Trạng thái nhận đơn được chỉnh sửa tại mục Sản phẩm. Chưa có sổ số lượng tồn kho."
                : section === "categories"
                  ? "Mỗi danh mục thuộc 1 trong 2 nhóm: Thiết bị cà phê hoặc Nguyên liệu pha chế. Mã đường dẫn và thứ tự được tạo tự động."
                  : "Xem, tìm kiếm và cập nhật dữ liệu của bạn."}
            </p>
          </div>
          <div className="adm-actions">
            <button className="adm-secondary" onClick={csv}>
              <Download size={16} />
              Xuất CSV
            </button>
            {canCreate && (
              <button
                className="adm-primary"
                onClick={() => {
                  setError("");
                  setEditor({
                    id: crypto.randomUUID(),
                    ...Object.fromEntries(
                      fields.map((f) => [
                        f.key,
                        f.type === "select"
                          ? f.options?.[0] || ""
                          : f.type === "number"
                            ? (section === "categories" && f.key === "displayOrder" ? nextCategoryOrder() : 0)
                            : f.key === 'content' ? '[{"body":[""]}]' : "",
                      ]),
                    ),
                  });
                }}
              >
                <Plus size={17} />
                Thêm {config.singular}
              </button>
            )}
          </div>
        </div>
        <div className="adm-filters">
          <div className="adm-search">
            <Search size={18} />
            <input
              placeholder={`Tìm kiếm ${config.singular}…`}
              aria-label={`Tìm kiếm ${config.singular}`}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
            {query && (
              <button aria-label="Xóa tìm kiếm" onClick={() => setQuery("")}>
                <X size={15} />
              </button>
            )}
          </div>
          {filterKey && (
            <select
              aria-label="Lọc danh sách"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">
                {inventory
                  ? "Tất cả trạng thái nhận đơn"
                  : filterKey === "categoryId"
                    ? "Tất cả danh mục"
                    : filterKey === "domain"
                      ? "Tất cả nhóm sản phẩm"
                      : "Tất cả trạng thái"}
              </option>
              {inventory ? (
                <>
                  <option value="low">Nhận đặt hàng</option>
                  <option value="out">Ngừng nhận đơn</option>
                </>
              ) : (
                Array.from(new Set(rows.map((r) => String(r[filterKey])))).map(
                  (s) => (
                    <option key={s} value={s}>
                      {displayLabel(filterField, s)}
                    </option>
                  ),
                )
              )}
            </select>
          )}
          <span className="adm-result-count">{filtered.length} kết quả</span>
        </div>
        <div className="adm-table-scroll">
          <table>
            <thead>
              <tr>
                {columns.map((f) => (
                  <th key={f.key}>{f.label}</th>
                ))}
                {inventory && <th>Tình trạng</th>}
                <th className="adm-align-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice((current - 1) * 8, current * 8).map((r) => (
                <tr key={r.id}>
                  {columns.map((f, i) => (
                    <td key={f.key}>
                      {f.key === "status" || f.key === "payment" ? (
                        <Badge value={r[f.key]} />
                      ) : ["price", "total"].includes(f.key) ? (
                        <span className="adm-numeric">
                          {money(Number(r[f.key]))}
                        </span>
                      ) : i === 0 ? (
                        <div className="adm-name-cell">
                          {section === "products" && (
                            <span className="adm-product-symbol">
                              <Coffee size={20} />
                            </span>
                          )}
                          <strong>{r[f.key]}</strong>
                        </div>
                      ) : f.key === "date" ? (
                        new Date(
                          String(r[f.key]) + "T12:00:00",
                        ).toLocaleDateString("vi-VN")
                      ) : (
                        displayLabel(f, r[f.key])
                      )}
                    </td>
                  ))}
                  {inventory && (
                    <td>
                      <Badge value={String(r.availability)} />
                    </td>
                  )}
                  <td>
                    <div className="adm-row-actions">
                      <button
                        className="adm-icon"
                        aria-label={`Xem ${r.name}`}
                        onClick={() => setView(r)}
                      >
                        <Eye size={16} />
                      </button>
                      {canEdit && <button
                        className="adm-icon"
                        disabled={busy || (section === 'articles' && r.status === 'Đã xuất bản') || (section === 'products' && r.status === 'Đang bán' && !can('Publish'))}
                        aria-label={`Sửa ${r.name}`}
                        onClick={() => {
                          setError("");
                          setEditor(r);
                        }}
                      >
                        <Pencil size={16} />
                      </button>}
                      {['products', 'articles'].includes(section) && can('Publish') && <button className="adm-secondary" disabled={busy} onClick={() => void commit(key, 'PATCH', { ...r, _action: 'publish', publish: ['Đang bán', 'Đã xuất bản'].includes(String(r.status)) ? 0 : 1 })}>{['Đang bán', 'Đã xuất bản'].includes(String(r.status)) ? 'Chuyển nháp' : 'Xuất bản'}</button>}
                      {canDelete && (
                        <button
                          className="adm-icon adm-danger"
                          aria-label={`Xóa ${r.name}`}
                          onClick={() => setDeleting(r)}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <div className="adm-empty">
              <Search size={28} />
              <h3>Chưa tìm thấy {config.singular}</h3>
              <p>
                {section === "categories"
                  ? "Bấm “Thêm danh mục” ở góc trên để tạo các nhóm như Máy pha cà phê, Máy xay cà phê, Hạt cà phê đặc sản…"
                  : "Thử thay đổi từ khóa, bộ lọc hoặc thêm bản ghi mới."}
              </p>
              {(query || filter !== "all") && (
                <button
                  className="adm-secondary"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>
          )}
        </div>
        <div className="adm-pagination">
          <span>
            {filtered.length
              ? `${(current - 1) * 8 + 1}–${Math.min(current * 8, filtered.length)}`
              : "0"}{" "}
            trên {filtered.length} bản ghi
          </span>
          <div>
            <button
              className="adm-icon"
              aria-label="Trang trước"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <span>
              Trang {current} / {pages}
            </span>
            <button
              className="adm-icon"
              aria-label="Trang sau"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>
      {editor && (
        <Modal
          wide={section === 'products' || section === 'articles'}
          title={`${rows.some((r) => r.id === editor.id) ? "Chỉnh sửa" : "Thêm"} ${config.singular}`}
          close={() => { if (!busy && !imageUploading) setEditor(null); }}
        >
          {section === 'products' ? <ProductEditor row={editor} data={data} permissions={permissions} onBusy={setImageUploading}
            onSaved={() => { setEditor(null); onProductSaved(); }} onCancel={() => setEditor(null)} /> : <form onSubmit={save}>
            <fieldset disabled={busy || imageUploading} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="adm-form-grid">
              {fields.filter(f => section !== 'products' || !['slug', 'sku'].includes(f.key)).map((f) => section === 'articles' && f.key === 'content' ? <ArticleSectionsEditor key={`${editor.id}-content`} value={String(editor.content || '[]')} onBusy={setImageUploading} /> : section === 'articles' && f.key === 'image' ? <ProductImagePicker key={f.key} scope="article" label="Ảnh bìa bài viết" allowUrl value={String(editor.image || '')} onBusy={setImageUploading} onChange={url => setEditor(current => current ? { ...current, image: url } : null)} /> : section === 'products' && f.key === 'image' && editor._action !== 'price' ? (
                <ProductImagePicker key={f.key} value={String(editor.image || '')} onBusy={setImageUploading}
                  onChange={url => setEditor(current => current ? { ...current, image: url } : null)} />
              ) : (
                <label
                  key={f.key}
                  className={f.type === "textarea" || (section === "categories" && f.key === "name") ? "adm-span-2" : ""}
                >
                  <span>
                    {f.label}
                    {!f.optional && <span className="adm-required"> *</span>}
                  </span>
                  {f.type === "select" ? (
                    <select
                      name={f.key}
                      defaultValue={editor[f.key]}
                      disabled={!editable(f.key)}
                      required={!f.optional}
                    >
                      {!f.options?.includes(String(editor[f.key] ?? "")) && (
                        <option value="">Chọn {f.label.toLowerCase()}</option>
                      )}
                      {f.options?.map((o) => (
                        <option key={o} value={o}>{displayLabel(f, o)}</option>
                      ))}
                    </select>
                  ) : f.type === "textarea" ? (
                    <textarea
                      name={f.key}
                      defaultValue={editor[f.key]}
                      placeholder={f.placeholder}
                      required={!f.optional}
                      rows={f.key === "content" ? 8 : 3}
                      readOnly={!editable(f.key)}
                    />
                  ) : (
                    <input
                      name={f.key}
                      type={f.type === 'url' ? 'text' : f.type || "text"}
                      inputMode={f.type === 'url' ? 'url' : undefined}
                      defaultValue={editor[f.key]}
                      placeholder={f.placeholder}
                      required={!f.optional}
                      readOnly={!editable(f.key)}
                      min={f.type === "number" ? 0 : undefined}
                      step={f.type === "number" ? 1 : undefined}
                    />
                  )}
                  {f.hint && (
                    <small style={{ display: 'block', marginTop: 4, fontSize: 12, opacity: 0.75, fontWeight: 400 }}>
                      {f.hint}
                    </small>
                  )}
                </label>
              ))}
            </div>
            {error && (
              <p className="adm-form-error" role="alert">
                {error}
              </p>
            )}
            <div className="adm-modal-footer">
              <span>{busy ? "Đang lưu…" : "Lưu vào hệ thống"}</span>
              <button
                type="button"
                className="adm-secondary"
                onClick={() => setEditor(null)}
              >
                Hủy
              </button>
              <button className="adm-primary" type="submit">
                <Check size={16} />
                Lưu thay đổi
              </button>
            </div>
            </fieldset>
          </form>}
        </Modal>
      )}
      {deleting && (
        <Modal
          title={`Xóa ${config.singular}?`}
          close={() => { if (!busy) setDeleting(null); }}
        >
          <div className="adm-delete-body">
            <span className="adm-delete-icon">
              <Trash2 size={24} />
            </span>
            <p>
              Bạn muốn xóa <strong>{deleting.name}</strong>?
            </p>
            <p>
              Bản ghi sẽ bị ẩn/lưu trữ khỏi cửa hàng công khai.
            </p>
          </div>
          <div className="adm-modal-footer">
            <button className="adm-secondary" onClick={() => setDeleting(null)}>
              Giữ lại
            </button>
            <button className="adm-primary adm-delete-button" disabled={busy} onClick={remove}>
              Xóa bản ghi
            </button>
          </div>
        </Modal>
      )}
      {view && (
        <Modal
          title={`Chi tiết ${config.singular}`}
          close={() => setView(null)}
        >
          <dl className="adm-detail">
            {fields.map((f) => (
              <div key={f.key}>
                <dt>{f.label}</dt>
                <dd>
                  {["price", "total"].includes(f.key)
                    ? money(Number(view[f.key]))
                    : displayLabel(f, view[f.key])}
                </dd>
              </div>
            ))}
            {section === "categories" && view.code && (
              <div>
                <dt>Đường dẫn tự động</dt>
                <dd>{`/danh-muc/${view.domain}/${view.code}`}</dd>
              </div>
            )}
          </dl>
          <div className="adm-modal-footer">
            <button className="adm-secondary" onClick={() => setView(null)}>
              Đóng
            </button>
            {section !== "payments" && <button
              className="adm-primary"
              onClick={() => {
                setError("");
                setEditor(view);
                setView(null);
              }}
            >
              <Pencil size={16} />
              Chỉnh sửa
            </button>}
          </div>
        </Modal>
      )}
    </>
  );
}
