import { buildProductSeo } from '@/src/utils/seoConfig';
import { fetchSeoApiCached } from '@/src/utils/seoServer';

export async function generateMetadata({ params }) {
  const resolved = await params;
  const rawId = resolved?.id ? decodeURIComponent(String(resolved.id)) : '';
  const rawSlug = resolved?.slug ? decodeURIComponent(String(resolved.slug)) : '';

  const json = rawId
    ? await fetchSeoApiCached(`/api/v1/catalog/products/${encodeURIComponent(rawId)}`)
    : null;
  const product = json?.success && json?.data ? json.data : null;
  const { metadata } = buildProductSeo(product, rawId, rawSlug);
  return metadata;
}

export default function ProductDetailSlugLayout({ children }) {
  return children;
}
