import React from 'react';
import { serializeJsonLd } from '@/lib/security';
import { Product } from '@/types/product';
import type { ReviewSummary } from '@/lib/reviews';
import { EQUIPMENT_CATEGORIES, INGREDIENT_CATEGORIES } from '@/components/catalog/catalogUtils';

interface ProductSchemaProps {
  product: Product;
  siteUrl: string;
  nonce: string;
  reviews?: ReviewSummary | null;
  categoryName?: string;
}

export const ProductSchema: React.FC<ProductSchemaProps> = ({ product, siteUrl, nonce, reviews, categoryName }) => {
  const isEquipment = product.domain === 'equipment';
  const domainLabel = isEquipment ? 'Thiết Bị Cà Phê' : 'Nguyên Liệu Pha Chế';
  const domainUrl = `${siteUrl}/danh-muc/${product.domain}`;

  const categoryList = isEquipment ? EQUIPMENT_CATEGORIES : INGREDIENT_CATEGORIES;
  const categoryItem = categoryList.find((c) => c.slug === product.category);
  const categoryLabel = categoryName ?? categoryItem?.label ?? product.category;
  const categoryUrl = `${siteUrl}/danh-muc/${product.domain}/${product.category}`;

  const productUrl = `${siteUrl}/products/${product.slug}`;

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    '@id': `${productUrl}#product`,
    url: productUrl,
    image: product.images.map(image => new URL(image, siteUrl).toString()),
    description: product.shortDescription,
    sku: product.sku || product.id,
    ...(reviews && reviews.count > 0 && reviews.average !== null ? {
      aggregateRating: { '@type': 'AggregateRating', ratingValue: reviews.average, reviewCount: reviews.count, bestRating: 5, worstRating: 1 },
      review: reviews.reviews.items.map(review => ({ '@type': 'Review', author: { '@type': 'Person', name: review.displayName }, datePublished: review.createdAt,
        reviewBody: review.comment, ...(review.images?.length ? { image: review.images.map(img => new URL(img, siteUrl).toString()) } : {}),
        reviewRating: { '@type': 'Rating', ratingValue: review.rating, bestRating: 5, worstRating: 1 } })),
    } : {}),
    brand: {
      '@type': 'Brand',
      name: product.brand,
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Trang Chủ',
        item: siteUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: domainLabel,
        item: domainUrl,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: categoryLabel,
        item: categoryUrl,
      },
      {
        '@type': 'ListItem',
        position: 4,
        name: product.name,
        item: productUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
    </>
  );
};
