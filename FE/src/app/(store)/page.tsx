import PageSeoMedia from '@/components/shared/PageSeoMedia';
import { withPageSeo } from '@/lib/page-seo';
import React from 'react';
import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site';
import { JsonLd } from '@/components/shared/JsonLd';
const defaultMetadata: Metadata = { alternates: { canonical: '/' } };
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
        { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'Aura Coffee Solutions', url: SITE_URL,
          telephone: '+84349849996', sameAs: ['https://zalo.me/0349849996'], contactPoint: { '@type': 'ContactPoint', telephone: '+84349849996', contactType: 'customer service', availableLanguage: 'Vietnamese' } },
        { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: 'Aura Coffee Solutions', url: SITE_URL, inLanguage: 'vi-VN', publisher: { '@id': `${SITE_URL}/#organization` } },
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
