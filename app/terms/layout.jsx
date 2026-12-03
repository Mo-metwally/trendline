import { buildPageMetadata } from '@/src/utils/seoConfig';

export const metadata = buildPageMetadata({
  title: 'الشروط والأحكام – Trendline Systems',
  description:
    'ترندلاين سيستمز (Trendline Systems) — Egypt\'s First and Top Authorized IT Devices Online Store. اطلع على الشروط والأحكام الرسمية وسياسة الضمان والاستبدال والاسترجاع.',
  path: '/terms',
  keywords: ['شروط وأحكام ترندلاين', 'سياسة الضمان والاسترجاع', 'ضمان الوكيل المعتمد'],
});

export default function TermsLayout({ children }) {
  return children;
}
