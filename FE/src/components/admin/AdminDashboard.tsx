"use client";
import Link from "next/link";
import { useState } from "react";
import { Package, ShoppingBag, CreditCard, ArrowUpRight, ArrowRight, ShieldCheck, AlertTriangle } from "lucide-react";
import { money, type Dataset, type Row } from "./model";
import { Badge } from './AdminPrimitives';

export default function Dashboard({ data }: { data: Dataset }) {
  const [period, setPeriod] = useState("month");
  const [anchor, setAnchor] = useState(() => {
    const today = new Date();
    return [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");
  });
  const end = new Date(anchor + "T23:59:59");
  const start = new Date(end);
  if (period === "week") start.setDate(end.getDate() - 6);
  if (period === "month") start.setDate(1);
  if (period === "year") {
    start.setMonth(0, 1);
  }
  start.setHours(0, 0, 0, 0);
  const inRange = (r: Row) =>
    new Date(String(r.date) + "T12:00:00") >= start &&
    new Date(String(r.date) + "T12:00:00") <= end;
  const orders = data.orders.filter(inRange);
  const paid = orders.filter(
    (o) => o.payment === "Đã thanh toán" && o.status !== "Đã hủy",
  );
  const revenue = paid.reduce((s, r) => s + Number(r.total), 0);
  const low = data.products.filter(p => p.availability === 'Ngừng nhận đơn');
  const count = period === "year" ? 12 : period === "week" ? 7 : end.getDate();
  const buckets = Array.from({ length: count }, (_, i) => {
    const d = new Date(start);
    if (period === "year") d.setMonth(i);
    else d.setDate(start.getDate() + i);
    return {
      label:
        period === "year" ? `T${i + 1}` : `${d.getDate()}/${d.getMonth() + 1}`,
      value: paid
        .filter((o) => {
          const od = new Date(String(o.date) + "T12:00:00");
          return period === "year"
            ? od.getMonth() === i
            : od.toDateString() === d.toDateString();
        })
        .reduce((s, o) => s + Number(o.total), 0),
    };
  });
  const max = Math.max(1, ...buckets.map((b) => b.value));
  return (
    <>
      <div className="adm-dashboard-tools">
        <div className="adm-tabs">
          {[
            ["week", "Tuần"],
            ["month", "Tháng"],
            ["year", "Năm"],
          ].map(([key, label]) => (
            <button
              className={period === key ? "selected" : ""}
              key={key}
              onClick={() => setPeriod(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="adm-date-input">
          Đến ngày{" "}
          <input
            aria-label="Ngày kết thúc thống kê"
            type="date"
            value={anchor}
            onChange={(e) => {
              if (e.target.value) setAnchor(e.target.value);
            }}
          />
        </label>
      </div>
      <div className="adm-stats">
        {[
          {
            label: "Doanh thu đã thanh toán",
            value: money(revenue),
            note: "Không gồm đơn đã hủy",
            icon: CreditCard,
          },
          {
            label: "Đơn hàng trong kỳ",
            value: orders.length,
            note: `${orders.filter((o) => o.status === "Chờ xác nhận").length} đơn chờ xác nhận`,
            icon: ShoppingBag,
          },
          {
            label: "Giá trị đơn trung bình",
            value: money(paid.length ? revenue / paid.length : 0),
            note: "Trên các đơn đã thanh toán",
            icon: ArrowUpRight,
          },
          {
            label: "Sản phẩm ngừng nhận đơn",
            value: low.length,
            note: "Theo trạng thái nhận đơn của sản phẩm",
            icon: Package,
          },
        ].map((s, i) => (
          <article
            className={`adm-stat ${i === 0 ? "featured" : ""}`}
            key={s.label}
          >
            <div>
              <span>{s.label}</span>
              <s.icon size={19} />
            </div>
            <strong>{s.value}</strong>
            <small>
              {i === 3 ? (
                <AlertTriangle size={13} />
              ) : (
                <span className="adm-stat-dot" />
              )}
              {s.note}
            </small>
          </article>
        ))}
      </div>
      <div className="adm-chart-grid">
        <section className="adm-panel">
          <div className="adm-panel-heading">
            <div>
              <h2>Nhịp tăng trưởng doanh thu</h2>
              <p>
                {start.toLocaleDateString("vi-VN")} —{" "}
                {end.toLocaleDateString("vi-VN")}
              </p>
            </div>
            <span className="adm-legend">
              <i />
              Doanh thu
            </span>
          </div>
          <div className="adm-chart-total">
            {money(revenue)}
            <span> trong kỳ đã chọn</span>
          </div>
          <div
            className="adm-chart"
            role="img"
            aria-label={`Biểu đồ doanh thu ${period === "year" ? "theo tháng" : "theo ngày"}, tổng ${money(revenue)}`}
          >
            <div className="adm-yaxis">
              {[1, 0.75, 0.5, 0.25, 0].map((v) => (
                <span key={v}>
                  {((max * v) / 1000000).toLocaleString("vi-VN", {
                    maximumFractionDigits: 1,
                  })}{" "}
                  tr
                </span>
              ))}
            </div>
            <div className="adm-bars">
              {buckets.map((b, i) => (
                <div className="adm-bar-column" key={i}>
                  <div className="adm-bar-track">
                    <div
                      className="adm-bar"
                      style={{
                        height: `${(b.value / max) * 100}%`,
                        minHeight: b.value ? 4 : 0,
                      }}
                      tabIndex={0}
                      aria-label={`${b.label}: ${money(b.value)}`}
                    >
                      <span className="adm-chart-tooltip">
                        {b.label}
                        <strong>{money(b.value)}</strong>
                      </span>
                    </div>
                  </div>
                  <small>{count > 15 && i % 5 !== 0 ? "" : b.label}</small>
                </div>
              ))}
            </div>
          </div>
          {!paid.length && (
            <p className="adm-chart-empty">Chưa có doanh thu trong kỳ này.</p>
          )}
          <details className="adm-chart-details">
            <summary>Xem số liệu biểu đồ</summary>
            <div>
              {buckets.map((b) => (
                <p key={b.label}>
                  {b.label}
                  <strong>{money(b.value)}</strong>
                </p>
              ))}
            </div>
          </details>
        </section>
        <section className="adm-panel">
          <div className="adm-panel-heading">
            <div>
              <h2>Trạng thái đơn hàng</h2>
              <p>Phân bổ trong kỳ đã chọn</p>
            </div>
            <ShoppingBag size={19} />
          </div>
          <div
            className="adm-donut"
            style={{
              background: orders.length
                ? `conic-gradient(#285b4c 0 ${(orders.filter((o) => o.status === "Hoàn tất").length / orders.length) * 100}%, #d8b77d 0 ${(orders.filter((o) => ["Hoàn tất", "Đang giao"].includes(String(o.status))).length / orders.length) * 100}%, #e6eae6 0 100%)`
                : "#e6eae6",
            }}
          >
            <div>
              <strong>{orders.length}</strong>
              <span>đơn hàng</span>
            </div>
          </div>
          <div className="adm-order-legend">
            {["Hoàn tất", "Đang giao", "Khác"].map((status, i) => (
              <div key={status}>
                <span>
                  <i
                    style={{ background: ["#285b4c", "#d8b77d", "#e6eae6"][i] }}
                  />
                  {status}
                </span>
                <strong>
                  {
                    orders.filter((o) =>
                      status === "Khác"
                        ? !["Hoàn tất", "Đang giao"].includes(String(o.status))
                        : o.status === status,
                    ).length
                  }
                </strong>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="adm-bottom-grid">
        <section className="adm-panel">
          <div className="adm-panel-heading">
            <div>
              <h2>Đơn hàng gần đây</h2>
              <p>Các đơn mới nhất trong kỳ</p>
            </div>
            <Link href="/admin/orders">
              Xem tất cả <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="adm-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Đơn hàng / Khách hàng</th>
                  <th>Giá trị</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {[...orders]
                  .sort((a, b) => String(b.date).localeCompare(String(a.date)))
                  .slice(0, 5)
                  .map((o) => (
                    <tr key={o.id}>
                      <td>
                        <strong>{o.name}</strong>
                        <small>{o.customer}</small>
                      </td>
                      <td>{money(Number(o.total))}</td>
                      <td>
                        <Badge value={o.status} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {!orders.length && (
              <div className="adm-empty">Không có đơn hàng trong kỳ này.</div>
            )}
          </div>
        </section>
        <section className="adm-panel">
          <div className="adm-panel-heading">
            <div>
              <h2>Cần chú ý</h2>
              <p>Chủ động bổ sung hàng hóa</p>
            </div>
            <span className="adm-count">{low.length}</span>
          </div>
          <div className="adm-alert-items">
            {low.slice(0, 4).map((p) => (
              <div key={p.id}>
                <span className="adm-product-symbol">
                  <Package size={19} />
                </span>
                <div>
                  <strong>{p.name}</strong>
                  <small>{p.sku}</small>
                </div>
                  <b className="adm-red">
                    Ngừng nhận đơn
                </b>
              </div>
            ))}
            {!low.length && (
                <p>{data.products.length ? "Tất cả sản phẩm đang nhận đặt hàng." : "Chưa có dữ liệu sản phẩm."}</p>
            )}
          </div>
          <Link className="adm-panel-link" href="/admin/inventory">
            Kiểm tra tồn kho <ArrowRight size={16} />
          </Link>
        </section>
      </div>
      <div className="adm-info-line">
        <ShieldCheck size={16} />
        Thống kê từ dữ liệu hệ thống trong khoảng thời gian đã chọn.
      </div>
    </>
  );
}
