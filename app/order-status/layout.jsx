import { SEO_BRAND, buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'تفاصيل وحالة الطلب',
  description: 'ملخص تأكيد وحالة الطلب والشحن من ترندلاين لتكامل الأنظمة (Trendline).',
  path: '/order-status',
  ogImage: SEO_BRAND.trackOrderOgImage,
  noIndex: true,
});

export default function OrderStatusLayout({ children }) {
  return children;
}
