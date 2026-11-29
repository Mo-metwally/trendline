import { buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'البحث المتقدم في المنتجات والحلول التقنية',
  description:
    'ابحث في كتالوج ترندلاين الشامل عن كاميرات المراقبة، أجهزة التحكم بالدخول، الشبكات، الخوادم وNAS، الجدران النارية، اللابتوب وأجهزة ومكونات الكمبيوتر، والشاشات التفاعلية.',
  path: '/search',
  keywords: ['بحث منتجات ترندلاين', 'البحث عن أجهزة تقنية'],
});

export default function SearchLayout({ children }) {
  return children;
}
