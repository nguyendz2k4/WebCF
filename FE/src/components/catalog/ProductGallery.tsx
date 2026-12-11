'use client';
import { useState } from 'react';
import Image from '@/components/shared/SeoImage';

export default function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [active, setActive] = useState(0);
  return <div className="space-y-4">
    <div className="relative aspect-4/3 rounded-2xl overflow-hidden border border-[var(--cream-shadow)] bg-white">
      <Image src={images[active]||images[0]} alt={`${name} — ảnh ${active+1}`} fill priority sizes="(max-width: 1024px) 100vw, 60vw" className="object-contain p-4" />
    </div>
    {images.length>1&&<div className="flex gap-3 overflow-x-auto pb-2" aria-label="Thư viện ảnh sản phẩm">{images.map((src,i)=><button key={src+i} type="button" aria-label={`Xem ảnh ${i+1}`} aria-pressed={active===i} onClick={()=>setActive(i)} className={`relative w-24 h-24 shrink-0 rounded-lg overflow-hidden border-2 bg-white ${active===i?'border-[var(--copper-accent)]':'border-transparent'}`}>
      <Image src={src} alt="" fill sizes="96px" className="object-contain p-1"/>
    </button>)}</div>}
  </div>;
}
