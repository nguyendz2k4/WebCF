import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Aura Coffee Solutions — Hệ Sinh Thái Giải Pháp Cà Phê Toàn Diện',
    short_name: 'Aura Coffee',
    description:
      'Thiết bị pha cà phê chuyên nghiệp, nguồn hạt specialty chuẩn vị, tư vấn setup quầy bar và bảo trì kỹ thuật cho quán cà phê.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F5EFE6',
    theme_color: '#1A1208',
    lang: 'vi',
    categories: ['business', 'food', 'shopping'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
