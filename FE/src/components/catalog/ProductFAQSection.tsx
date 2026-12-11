'use client';

import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  decisionRequired?: boolean;
}

const PRODUCT_FAQS: FaqItem[] = [
  { id: 'faq-selection', question: 'Tôi nên chọn thiết bị hoặc nguyên liệu như thế nào?', answer: 'Xem thông số, quy cách và mô tả trên từng sản phẩm. Bạn có thể gửi nhu cầu sử dụng qua trang Liên hệ để được tư vấn trước khi đặt hàng.' },
  { id: 'faq-contact-price', question: 'Làm thế nào để biết giá của sản phẩm ghi Liên hệ?', answer: 'Hãy gửi tên sản phẩm và số lượng dự kiến qua trang Liên hệ. Đội ngũ tư vấn sẽ xác nhận báo giá và tình trạng hàng.' },
  { id: 'faq-policy', question: 'Tôi xem thông tin giao hàng và đổi trả ở đâu?', answer: 'Các trang Chính sách vận chuyển và Chính sách đổi trả được liên kết ở cuối website. Với yêu cầu lắp đặt hoặc bảo hành cụ thể, hãy liên hệ trước khi đặt hàng.' },
];

export const ProductFAQSection: React.FC = () => {
  const [openId, setOpenId] = useState<string | null>(PRODUCT_FAQS[0].id);

  const toggleFaq = (id: string) => {
    setOpenId((current) => (current === id ? null : id));
  };

  return (
    <section
      id="product-faq-section"
      aria-label="Các câu hỏi thường gặp"
      className="py-14 border-t border-[var(--cream-shadow)]"
    >
      <div className="max-w-3xl">
        <div className="flex items-center gap-2 mb-2">
          <span className="w-5 h-px bg-[var(--copper-accent)]" />
          <span className="text-[11px] font-sans font-medium uppercase tracking-[0.16em] text-[var(--copper-accent)]">
            Hỏi Đáp Chuyên Sâu · FAQ
          </span>
        </div>

        <h2
          className="text-2xl md:text-3xl text-[var(--espresso-ink)] font-normal mb-8"
          style={{ fontFamily: 'var(--font-serif)' }}
        >
          Câu Hỏi Thường Gặp Khi Mua Thiết Bị & Hạt
        </h2>

        <div className="divide-y divide-[var(--cream-shadow)] border-y border-[var(--cream-shadow)]">
          {PRODUCT_FAQS.map((faq) => {
            const isOpen = openId === faq.id;
            return (
              <div key={faq.id} className="py-4">
                <button
                  type="button"
                  id={`faq-btn-${faq.id}`}
                  onClick={() => toggleFaq(faq.id)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${faq.id}`}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer group"
                >
                  <span
                    className={`text-sm sm:text-base font-normal transition-colors ${
                      isOpen
                        ? 'text-[var(--copper-accent)] font-medium'
                        : 'text-[var(--espresso-ink)] group-hover:text-[var(--copper-accent)]'
                    }`}
                    style={{ fontFamily: 'var(--font-serif)' }}
                  >
                    {faq.question}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`text-[var(--espresso-light)] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[var(--copper-accent)]' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div
                    id={`faq-panel-${faq.id}`}
                    role="region"
                    aria-labelledby={`faq-btn-${faq.id}`}
                    className="mt-3 pr-6 text-xs sm:text-sm text-[var(--espresso-mid)] leading-relaxed font-light animate-in fade-in duration-200"
                  >
                    <p className="bg-[var(--cream-deep)]/60 p-3.5 rounded-lg border border-[var(--cream-shadow)]/60">
                      {faq.answer}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
