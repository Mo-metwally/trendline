import { buildCategorySeo } from '@/src/utils/seoConfig';
import { fetchSeoApiCached } from '@/src/utils/seoServer';

export async function generateMetadata({ params }) {
  const resolved = await params;
  const rawId = resolved?.id ? decodeURIComponent(String(resolved.id)) : '';
  const rawSlug = resolved?.slug ? decodeURIComponent(String(resolved.slug)) : '';

  const [catJson, prodJson] = rawId
    ? await Promise.all([
        fetchSeoApiCached(`/api/v1/catalog/categories/${encodeURIComponent(rawId)}`),
        fetchSeoApiCached(`/api/v1/catalog/products?category=${encodeURIComponent(rawId)}&limit=12`),
      ])
    : [null, null];

  const category = catJson?.success && catJson?.data ? catJson.data : null;
  const products = prodJson?.success && Array.isArray(prodJson?.data) ? prodJson.data : [];
  const { metadata } = buildCategorySeo(category, products, rawId, rawSlug);
  return metadata;
}

export default function SingleCategorySlugLayout({ children }) {
  return children;
}
