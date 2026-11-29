import { SEO_BRAND, buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'تتبع وإدارة طلبك لحظة بلحظة',
  description:
    'تابع حالة شحنتك وخطوات تجهيز وتوصيل طلبك مباشرة عبر منصة ترندلاين (Trendline) لتكامل الأنظمة والأجهزة التقنية.',
  path: '/track-order',
  ogImage: SEO_BRAND.trackOrderOgImage,
  noIndex: true,
});

export default function TrackOrderLayout({ children }) {
  return children;
}
