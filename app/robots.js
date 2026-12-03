import { SEO_BRAND } from '@/src/utils/seoConfig';

export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/products',
          '/pd/',
          '/categories',
          '/deals',
          '/bundles/',
          '/services',
          '/about',
          '/contact',
          '/terms',
          '/search',
          '/cart',
          '/order-status',
          '/track-order',
          '/favicon.ico',
          '/favicon.svg',
          '/favicon-96x96.png',
          '/apple-touch-icon.png',
          '/web-app-manifest-192x192.png',
          '/web-app-manifest-512x512.png',
          '/site.webmanifest',
          '/logo.png',
          '/showCase.jpg',
          '/uploads/',
          '/assets/',
        ],
        disallow: [
          '/admin/',
          '/admin/login',
          '/login',
          '/api/',
        ],
      },
    ],
    sitemap: `${SEO_BRAND.siteUrl}/sitemap.xml`,
    host: SEO_BRAND.siteUrl,
  };
}
