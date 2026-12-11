import { SITE_URL } from '@/lib/site';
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

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Aura Coffee Solutions | Hệ Sinh Thái Giải Pháp Cà Phê Toàn Diện',
  description: 'Từ thiết bị espresso cao cấp, nguồn hạt chuẩn vị đến setup vận hành và bảo trì 24/7 — một hệ giải pháp đồng bộ cho quán cà phê tăng trưởng bền vững.',
  keywords: ['máy pha cà phê', 'specialty coffee', 'aura coffee solutions', 'setup quán cà phê', 'nguồn hạt cà phê', 'barista'],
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
