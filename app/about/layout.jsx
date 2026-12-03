import { SEO_BRAND, buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'من نحن — عن ترندلاين سيستمز',
  description: SEO_BRAND.coreDescriptionAr,
  path: '/about',
  keywords: [
    'من نحن ترندلاين',
    'عن ترندلاين سيستمز',
    'About Trendline Systems',
    'شركة تكامل الأنظمة مصر',
    'رؤية ومهمة ترندلاين',
  ],
});

const ABOUT_JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'AboutPage',
  name: 'من نحن — عن ترندلاين سيستمز | About Us — About Trendline Systems',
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
