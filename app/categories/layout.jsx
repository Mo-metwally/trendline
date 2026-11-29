import { buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'جميع الأقسام والتصنيفات التقنية وحلول التيار المنخفض',
  description:
    'استعرض جميع أقسام وتصنيفات ترندلاين (Trendline): أنظمة مراقبة الفيديو عالية الدقة، التحكم في الدخول، الإنذار بالحريق، الشبكات والواي فاي، الخوادم وتخزين NAS، الجدران النارية، الألياف الضوئية وكابلات UTP، حلول WiMax وUbiquiti، وأجهزة ومكونات الكمبيوتر والشاشات.',
  path: '/categories',
  keywords: [
    'أقسام ترندلاين',
    'تصنيفات الأجهزة التقنية',
    'أقسام التيار المنخفض',
    'أجهزة الشبكات والمراقبة',
    'إكسسوارات ومكونات الكمبيوتر',
  ],
});

export default function CategoriesRootLayout({ children }) {
  return children;
}
