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
        ],
        disallow: [
          '/admin/',
          '/api/',
          '/cart',
          '/order-status',
          '/track-order',
        ],
      },
    ],
    sitemap: `${SEO_BRAND.siteUrl}/sitemap.xml`,
    host: SEO_BRAND.siteUrl,
  };
}
