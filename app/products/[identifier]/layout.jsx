import { buildProductSeo } from '@/src/utils/seoConfig';
import { fetchSeoApiCached } from '@/src/utils/seoServer';

export async function generateMetadata({ params }) {
  const resolved = await params;
  const identifier = resolved?.identifier ? decodeURIComponent(String(resolved.identifier)) : '';

  const json = identifier
    ? await fetchSeoApiCached(`/api/v1/catalog/products/${encodeURIComponent(identifier)}`)
    : null;
  const product = json?.success && json?.data ? json.data : null;
  const { metadata } = buildProductSeo(product, product?.id || identifier, product?.slug || identifier);
  return metadata;
}

export default function LegacyProductIdentifierLayout({ children }) {
  return children;
}
