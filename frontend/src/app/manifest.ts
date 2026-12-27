import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'DigiMenu - Cafe QR Menu & Store Admin',
    short_name: 'DigiMenu',
    description: 'Contactless mobile QR dining menu, live kitchen orders, and table management.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f8f9fa',
    theme_color: '#f97316',
    categories: ['food', 'business', 'productivity'],
    icons: [
      {
        src: '/icons/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Store Admin Orders',
        short_name: 'Live Orders',
        description: 'Open real-time kitchen & service board',
        url: '/admin/orders',
      },
      {
        name: 'Menu & Stock',
        short_name: 'Menu Stock',
        description: 'Toggle dish stock status and manage items',
        url: '/admin/menu',
      },
    ],
  };
}
