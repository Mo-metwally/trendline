import { SEO_BRAND, buildPageMetadata } from '@/src/utils/seoConfig';
import { fetchSeoApiCached } from '@/src/utils/seoServer';

const DEALS_FALLBACK_DESC =
  'اكتشف أقوى العروض والخصومات الحصرية وباقات التوفير المتكاملة من ترندلاين (TrendLine eg) على أنظمة المراقبة عالية الدقة، الشبكات والواي فاي، حلول التيار المنخفض، الخوادم، وأجهزة الكمبيوتر والشاشات بضمان رسمي وتوصيل سريع لكافة المحافظات.';

export async function generateMetadata() {
  const [saleJson, bundlesJson] = await Promise.all([
    fetchSeoApiCached('/api/v1/catalog/products?on_sale=true&limit=12'),
    fetchSeoApiCached('/api/v1/catalog/bundles'),
  ]);

  const saleProducts = saleJson?.success && Array.isArray(saleJson?.data) ? saleJson.data : [];
  const bundles = bundlesJson?.success && Array.isArray(bundlesJson?.data) ? bundlesJson.data : [];
  const totalDeals = (Number(saleJson?.count) || saleProducts.length) + bundles.length;

  const ogImg =
    saleProducts[0]?.images?.find((i) => i?.is_primary)?.image_url ||
    saleProducts[0]?.images?.[0]?.image_url ||
    bundles[0]?.image_url ||
    SEO_BRAND.defaultOgImage;

  const dynamicDesc =
    totalDeals > 0
      ? `لا تفوّت ${totalDeals}+ عرض وباقة توفير حصرية في كتالوج عروض ترندلاين (TrendLine eg)! خصومات حقيقية على كاميرات المراقبة، أجهزة الشبكات والـ WiFi، حلول التيار المنخفض، الخوادم، وأجهزة ومكونات الكمبيوتر بضمان الوكيل المعتمد.`
      : DEALS_FALLBACK_DESC;

  return buildPageMetadata({
    title: 'العروض والخصومات وباقات التوفير المتكاملة',
    description: dynamicDesc,
    path: '/deals',
    ogImage: ogImg,
    keywords: [
      'عروض ترندلاين',
      'خصومات أجهزة تقنية',
      'عروض كاميرات مراقبة وشبكات',
      'باقات وباندلات توفير',
      'تخفيضات أجهزة كمبيوتر ولابتوب',
      'عروض مول البستان',
    ],
  });
}

export default function DealsLayout({ children }) {
  return children;
}
