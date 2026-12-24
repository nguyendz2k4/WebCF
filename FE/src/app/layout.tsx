import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_PATH, SITE_NAME, SITE_URL } from '@/lib/site';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { connection } from 'next/server';
import { LegacyStorageCleanup } from '@/components/shared/LegacyStorageCleanup';

const cormorantGaramond = localFont({
  src: [
    { path: './fonts/CormorantGaramond.woff2', weight: '300 700', style: 'normal' },
    { path: './fonts/CormorantGaramond-Italic.woff2', weight: '300 700', style: 'italic' },
  ],
  variable: '--font-serif',
  display: 'swap',
});

const dmSans = localFont({
  src: './fonts/DMSans.woff2',
  weight: '100 1000',
  variable: '--font-sans',
  display: 'swap',
});

const defaultTitle = 'Aura Coffee Solutions | Hệ Sinh Thái Giải Pháp Cà Phê Toàn Diện';
const defaultDescription =
  'Từ thiết bị espresso cao cấp, nguồn hạt chuẩn vị đến setup vận hành và bảo trì 24/7 — một hệ giải pháp đồng bộ cho quán cà phê tăng trưởng bền vững.';

const googleSiteVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const bingSiteVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();
const fbDomainVerification = process.env.NEXT_PUBLIC_FB_DOMAIN_VERIFICATION?.trim();
const otherVerification: Record<string, string> = {
  ...(bingSiteVerification ? { 'msvalidate.01': bingSiteVerification } : {}),
  ...(fbDomainVerification ? { 'facebook-domain-verification': fbDomainVerification } : {}),
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: defaultTitle,
  description: defaultDescription,
  keywords: [
    'máy pha cà phê',
    'specialty coffee',
    'aura coffee solutions',
    'setup quán cà phê',
    'nguồn hạt cà phê',
    'máy xay cà phê chuyên nghiệp',
    'thiết bị pha chế nghệ an',
    'barista',
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'Specialty Coffee & F&B Equipment',
  formatDetection: { telephone: false, address: false, email: false },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    title: defaultTitle,
    description: defaultDescription,
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: 'vi_VN',
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: defaultTitle,
    description: defaultDescription,
    images: [DEFAULT_OG_IMAGE_PATH],
  },
  ...(googleSiteVerification || Object.keys(otherVerification).length > 0
    ? {
        verification: {
          ...(googleSiteVerification ? { google: googleSiteVerification } : {}),
          ...(Object.keys(otherVerification).length > 0 ? { other: otherVerification } : {}),
        },
      }
    : {}),
};

export const viewport: Viewport = {
  themeColor: '#F5EFE6',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return (
    <html lang="vi" data-scroll-behavior="smooth" className={`scroll-smooth ${cormorantGaramond.variable} ${dmSans.variable}`}>
      <body>
        <LegacyStorageCleanup />
        {children}
      </body>
    </html>
  );
}
