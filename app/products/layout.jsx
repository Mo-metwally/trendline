import { SEO_BRAND, buildPageMetadata } from '@/src/utils/seoConfig';
import { fetchSeoApiCached } from '@/src/utils/seoServer';

const ALL_PRODUCTS_FALLBACK_DESC =
  'تصفح كتالوج جميع منتجات ترندلاين (TrendLine eg) الأصلية بضمان رسمي في مصر: أنظمة مراقبة الفيديو عالية الدقة، التحكم في الدخول، الإنذار بالحريق، الخوادم وتخزين NAS، الجدران النارية، اللابتوب وأجهزة ومكونات الكمبيوتر، الشاشات التفاعلية، الألياف الضوئية وكابلات UTP، وحلول WiMax وUbiquiti.';

export async function generateMetadata() {
  const prodJson = await fetchSeoApiCached('/api/v1/catalog/products?limit=12');
  const products = prodJson?.success && Array.isArray(prodJson?.data) ? prodJson.data : [];
  const totalCount = Number(prodJson?.count) || products.length || 0;

  const firstImg =
    products[0]?.images?.find((i) => i?.is_primary)?.image_url ||
    products[0]?.images?.[0]?.image_url ||
    SEO_BRAND.defaultOgImage;

  const dynamicDesc =
    totalCount > 0
      ? `تسوق من كتالوج ترندلاين الشامل (${totalCount}+ منتج أصلي بضمان معتمد): أنظمة المراقبة عالية الدقة، التحكم في الدخول، الخوادم وNAS، الجدران النارية، الراوترات والسويتشات، الفايبر وUTP، حلول WiMax وUbiquiti، وأجهزة الكمبيوتر والشاشات بأفضل الأسعار في مصر.`
      : ALL_PRODUCTS_FALLBACK_DESC;

  return buildPageMetadata({
    title: 'كتالوج جميع المنتجات والأجهزة التقنية وحلول التيار المنخفض',
    description: dynamicDesc,
    path: '/products',
    ogImage: firstImg,
    keywords: [
      'كتالوج منتجات ترندلاين',
      'جميع المنتجات التقنية',
      'شراء أجهزة شبكات ومراقبة',
      'أسعار كاميرات المراقبة والراوترات في مصر',
      'أجهزة كمبيوتر ولابتوب وشاشات',
      'خوادم NAS وجدران نارية',
    ],
  });
}

export default function AllProductsLayout({ children }) {
  return children;
}
