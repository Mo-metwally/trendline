import { buildBundleSeo } from '@/src/utils/seoConfig';
import { fetchSeoApiCached } from '@/src/utils/seoServer';

export async function generateMetadata({ params }) {
  const resolved = await params;
  const rawId = resolved?.id ? decodeURIComponent(String(resolved.id)) : '';

  const json = rawId
    ? await fetchSeoApiCached(`/api/v1/catalog/bundles/${encodeURIComponent(rawId)}`)
    : null;
  const bundle = json?.success && json?.data ? json.data : null;
  const { metadata } = buildBundleSeo(bundle, rawId);
  return metadata;
}

export default function BundleDetailLayout({ children }) {
  return children;
}
