import { buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'الشروط والأحكام وسياسة الضمان والاستبدال والاسترجاع',
  description:
    'اطلع على الشروط والأحكام الرسمية وسياسة الضمان المعتمد والاستبدال والاسترجاع خلال 14 يوماً وسياسة الخصوصية لدى شركة ترندلاين لتكامل الأنظمة (Trendline).',
  path: '/terms',
  keywords: ['شروط وأحكام ترندلاين', 'سياسة الضمان والاسترجاع', 'ضمان الوكيل المعتمد'],
});

export default function TermsLayout({ children }) {
  return children;
}
