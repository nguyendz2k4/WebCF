"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";


export function Badge({ value }: { value: string | number }) {
  const s = String(value);
  return (
    <span
      className={`adm-badge ${["Hoàn tất", "Đã thanh toán", "Thành công", "Đang bán", "Đã xuất bản", "Đã giải quyết"].includes(s) ? "green" : ["Đã hủy", "Thất bại", "Hết hàng"].includes(s) ? "red" : ["Chờ xác nhận", "Chờ xử lý", "Mới", "Sắp hết hàng", "Chưa thanh toán"].includes(s) ? "amber" : ""}`}
    >
      <i />
      {s}
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const node = ref.current;
    const get = () =>
      Array.from(
        node?.querySelectorAll<HTMLElement>(
          "button, input, select, textarea, a[href]",
        ) || [],
      );
    get()[0]?.focus();
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const all = get();
        const first = all[0],
          last = all[all.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", listener);
    return () => {
      document.body.style.overflow = bodyOverflow;
      document.removeEventListener("keydown", listener);
      previous?.focus();
    };
  }, [close]);
  return (
    <div
      className="adm-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className={`adm-modal${wide ? ' pe-modal' : ''}`}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header>
          <div>
            <span className="adm-eyebrow">AURA WORKSPACE</span>
            <h2>{title}</h2>
          </div>
          <button className="adm-icon" aria-label="Đóng" onClick={close}>
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
