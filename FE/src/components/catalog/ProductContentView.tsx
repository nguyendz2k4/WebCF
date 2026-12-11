import type { ProductContent } from '@/types/product-content';
import { isSafeImageUrl } from '@/lib/security';
import { SeoPlainImage } from '@/components/shared/SeoImage';

export default function ProductContentView({ content }: { content?: ProductContent }) {
  if (!content) return null;
  return <div className="max-w-4xl py-10 space-y-10 text-[var(--espresso-ink)]">
    {content.specificationGroups?.map((group,index)=><section key={index}>
      <h2 className="text-xl font-semibold mb-4">{group.name}</h2>
      <dl className="border border-[var(--cream-shadow)] rounded-xl overflow-hidden">
        {group.items.map((item,i)=><div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_2fr] gap-2 sm:gap-8 px-5 py-4 odd:bg-[var(--cream-deep)] border-b last:border-0 border-[var(--cream-shadow)]">
          <dt className="text-[var(--espresso-light)]">{item.label}</dt><dd className="whitespace-pre-wrap break-words">{item.value}</dd>
        </div>)}
      </dl>
    </section>)}
    {!!content.highlights?.length&&<section><h2 className="text-2xl mb-4 font-semibold">Ưu điểm nổi bật</h2><ul className="list-disc pl-6 space-y-3">{content.highlights.map((text,i)=><li key={i}>{text}</li>)}</ul></section>}
    {content.sections?.map((section,i)=><section key={i} className="space-y-5">
      {section.heading&&<h2 className="text-2xl font-semibold">{section.heading}</h2>}
      {section.text&&<div className="whitespace-pre-wrap leading-8 break-words">{section.text}</div>}
      {section.imageUrl&&isSafeImageUrl(section.imageUrl)&&<figure>
        <SeoPlainImage src={section.imageUrl} alt={section.imageCaption||section.heading||'Chi tiết sản phẩm'} className="w-full h-auto rounded-xl" loading="lazy"/>
        {section.imageCaption&&<figcaption className="text-center text-sm italic mt-3">{section.imageCaption}</figcaption>}
      </figure>}
    </section>)}
  </div>;
}
