import { buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'الخدمات الهندسية وحلول تكنولوجيا المعلومات والشبكات (استشارات، تصميم، تركيب، صيانة)',
  description:
    'في ترندلاين (Trendline) نقدم استشارات خبراء، حلول تصميم مخصصة، خدمات تركيب احترافية، وصيانة شاملة لأجهزة تكنولوجيا المعلومات، مراقبة الفيديو عالية الدقة، التحكم بالدخول، الإنذار بالحريق، الخوادم وNAS، وحلول الألياف الضوئية.',
  path: '/services',
  keywords: [
    'خدمات ترندلاين الهندسية',
    'استشارات وتصميم شبكات',
    'تركيب كاميرات مراقبة وأنظمة أمنية',
    'حلول الألياف الضوئية والشبكات',
    'تجهيز غرف سيرفرات وشبكات فايبر',
  ],
});

export default function ServicesRootLayout({ children }) {
  return children;
}
