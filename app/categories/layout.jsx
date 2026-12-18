import { buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'جميع الأقسام والتصنيفات التقنية وأجهزة تكنولوجيا المعلومات',
  description:
    'استعرض جميع أقسام وتصنيفات ترندلاين (Trendline) — أول وأفضل متجر إلكتروني معتمد لأجهزة تكنولوجيا المعلومات في مصر: أنظمة المراقبة، التحكم في الدخول، الإنذار بالحريق، الشبكات، الخوادم وتخزين NAS، الجدران النارية، وحلول الألياف الضوئية.',
  path: '/categories',
  keywords: [
    'أقسام ترندلاين',
    'تصنيفات أجهزة تكنولوجيا المعلومات',
    'أقسام الشبكات والألياف الضوئية',
    'أجهزة الشبكات والمراقبة',
    'إكسسوارات ومكونات الكمبيوتر',
  ],
});

export default function CategoriesRootLayout({ children }) {
  return children;
}
