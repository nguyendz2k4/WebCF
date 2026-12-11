'use client';
import { useState } from 'react';
import type { Product } from '@/types/product';
import { ProductGrid } from './ProductGrid';
import { QuickSpecDrawer } from './QuickSpecDrawer';

export function CollectionProducts({ products }: { products: Product[] }) {
  const [selected, setSelected] = useState<Product | null>(null);
  return <><ProductGrid products={products} view="grid" onOpenQuickSpec={setSelected} />
    <QuickSpecDrawer product={selected} isOpen={selected !== null} onClose={() => setSelected(null)} /></>;
}
