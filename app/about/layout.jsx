import { SEO_BRAND, buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'من نحن — الشركة الرائدة في تكامل الأنظمة وحلول التيار المنخفض',
  description: SEO_BRAND.coreDescriptionAr,
  path: '/about',
  keywords: [
    'من نحن ترندلاين',
    'عن شركة Trendline',
    'شركة تكامل الأنظمة مصر',
    'حلول التيار المنخفض باب اللوق',
    'رؤية ومهمة ترندلاين',
  ],
});

const ABOUT_JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'AboutPage',
  name: 'من نحن | ترندلاين لتكامل الأنظمة (Trendline)',
  description: SEO_BRAND.coreDescriptionAr,
  url: `${SEO_BRAND.siteUrl}/about`,
  mainEntity: { '@id': `${SEO_BRAND.siteUrl}/#organization` },
});

export default function AboutLayout({ children }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: ABOUT_JSON_LD }}
      />
      {children}
    </>
  );
}
