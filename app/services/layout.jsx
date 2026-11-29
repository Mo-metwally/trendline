import { buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'الخدمات الهندسية وحلول التيار المنخفض (استشارات، تصميم، تركيب، صيانة)',
  description:
    'في ترندلاين (Trendline) نقدم استشارات خبراء، حلول تصميم مخصصة، خدمات تركيب احترافية، وصيانة شاملة لأنظمة التيار المنخفض، مراقبة الفيديو عالية الدقة، التحكم بالدخول، الإنذار بالحريق، الخوادم وNAS، الألياف الضوئية، وحلول WiMax وUbiquiti.',
  path: '/services',
  keywords: [
    'خدمات ترندلاين الهندسية',
    'استشارات وتصميم شبكات',
    'تركيب كاميرات مراقبة وأنظمة أمنية',
    'صيانة أنظمة التيار المنخفض',
    'تجهيز غرف سيرفرات وشبكات فايبر',
  ],
});

export default function ServicesRootLayout({ children }) {
  return children;
}
