import { SEO_BRAND, buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'اتصل بنا — فروع مول البستان وشارع التحرير والدعم الفني والمبيعات',
  description: `تواصل مع فريق ترندلاين (TrendLine) للاستشارات الهندسية وطلبات الشراء وعروض الأسعار. الهاتف: ${SEO_BRAND.displayPhone} — البريد: ${SEO_BRAND.email} — الفروع: ${SEO_BRAND.streetAddressAr} | ${SEO_BRAND.secondStreetAddressAr}.`,
  path: '/contact',
  keywords: [
    'اتصل بترندلاين',
    'رقم تليفون ترندلاين',
    'عنوان ترندلاين مول البستان',
    'عنوان ترندلاين شارع التحرير',
    '١٦٧ شارع التحرير باب اللوق وسط البلد',
    'متجر صابر مول البستان باب اللوق',
    'دعم فني ترندلاين',
  ],
});

const CONTACT_JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'ContactPage',
  name: 'اتصل بنا | ترندلاين لتكامل الأنظمة (TrendLine)',
  url: `${SEO_BRAND.siteUrl}/contact`,
  mainEntity: { '@id': `${SEO_BRAND.siteUrl}/#organization` },
});

export default function ContactLayout({ children }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: CONTACT_JSON_LD }}
      />
      {children}
    </>
  );
}
