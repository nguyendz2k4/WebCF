import PageSeoMedia from '@/components/shared/PageSeoMedia';
import { withPageSeo } from '@/lib/page-seo';
import React from 'react';
import type { Metadata } from 'next';
import { absoluteUrl, buildPublicMetadata, DEFAULT_OG_IMAGE_PATH, SITE_NAME, SITE_URL } from '@/lib/site';
import { CONTACT_CHANNELS } from '@/data/contact';
import { JsonLd } from '@/components/shared/JsonLd';

const defaultMetadata: Metadata = buildPublicMetadata({
  canonical: '/',
  title: 'Aura Coffee Solutions | Hệ Sinh Thái Giải Pháp Cà Phê Toàn Diện',
  description:
    'Từ thiết bị espresso cao cấp, nguồn hạt chuẩn vị đến setup vận hành và bảo trì 24/7 — một hệ giải pháp đồng bộ cho quán cà phê tăng trưởng bền vững.',
  keywords: [
    'máy pha cà phê',
    'specialty coffee',
    'aura coffee solutions',
    'setup quán cà phê',
    'nguồn hạt cà phê',
    'máy xay cà phê chuyên nghiệp',
    'thiết bị cà phê nghệ an',
    'barista',
  ],
});
import {
  Hero,
  PhilosophySection,
  SixPillars,
  EquipmentConfigurator,
  BeansSelection,
  ProcessTrack,
  CommitmentStatement,
  ProjectBuilder,
  SolutionsSection,
  ContactSection,
  SiteFooter,
} from '@/components/store';
import { Navbar, AuthModal, Toast } from '@/components/shared';

export async function generateMetadata(): Promise<Metadata> {
  return withPageSeo('/', defaultMetadata);
}

export default function Home() {
  return (
    <PageSeoMedia path={'/'}><main style={{ minHeight: '100vh' }}>
      <JsonLd data={{ '@context': 'https://schema.org', '@graph': [
        {
          '@type': 'Organization',
          '@id': `${SITE_URL}/#organization`,
          name: SITE_NAME,
          url: SITE_URL,
          logo: {
            '@type': 'ImageObject',
            url: absoluteUrl('/icons/icon-512.png'),
            width: 512,
            height: 512,
          },
          image: absoluteUrl(DEFAULT_OG_IMAGE_PATH),
          email: CONTACT_CHANNELS.emailConcierge,
          telephone: '+84349849996',
          address: {
            '@type': 'PostalAddress',
            addressLocality: 'Nghệ An',
            addressRegion: 'Nghệ An',
            addressCountry: 'VN',
          },
          areaServed: { '@type': 'Country', name: 'VN' },
          sameAs: ['https://zalo.me/0349849996'],
          contactPoint: {
            '@type': 'ContactPoint',
            telephone: '+84349849996',
            email: CONTACT_CHANNELS.emailConcierge,
            contactType: 'customer service',
            areaServed: 'VN',
            availableLanguage: ['Vietnamese'],
          },
        },
        {
          '@type': 'WebSite',
          '@id': `${SITE_URL}/#website`,
          name: SITE_NAME,
          url: SITE_URL,
          inLanguage: 'vi-VN',
          publisher: { '@id': `${SITE_URL}/#organization` },
        },
      ] }} />
      {/* ── Global Overlay Navigation ── */}
      <Navbar />

      {/* 01 · Hero */}
      <Hero />

      {/* 02 · Philosophy — empty editorial beat */}
      <PhilosophySection />

      {/* 03 · Six Pillars — ecosystem map */}
      <SixPillars />

      {/* 04 · Equipment — full-bleed machine portrait */}
      <EquipmentConfigurator />

      {/* 05 · Beans & Origin — provenance */}
      <BeansSelection />

      {/* 06 · Process — four-step horizontal track */}
      <ProcessTrack />

      {/* 07 · Commitment — typography-only trust */}
      <CommitmentStatement />

      {/* 08 · Project Builder — configurator */}
      <ProjectBuilder />

      {/* 09 · Solutions — three packages */}
      <SolutionsSection />

      {/* 10 · Contact / CTA — dark close */}
      <ContactSection />

      {/* 11 · Footer — typographic base */}
      <SiteFooter />

      {/* ── Global Overlays ── */}
      <AuthModal />
      <Toast />
    </main></PageSeoMedia>
  );
}
