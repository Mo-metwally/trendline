import { buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'سلة التسوق وإتمام الطلب',
  description: 'راجع سلة مشترياتك وأتمم طلبك بأمان عبر ترندلاين (Trendline) مع خيارات دفع متنوعة وشحن سريع لكافة محافظات مصر.',
  path: '/cart',
  noIndex: true,
});

export default function CartLayout({ children }) {
  return children;
}
