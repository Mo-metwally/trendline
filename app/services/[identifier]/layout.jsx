import { buildServiceSeo } from '@/src/utils/seoConfig';
import { fetchSeoApiCached } from '@/src/utils/seoServer';

export async function generateMetadata({ params }) {
  const resolved = await params;
  const identifier = resolved?.identifier ? decodeURIComponent(String(resolved.identifier)) : '';

  const json = identifier
    ? await fetchSeoApiCached(`/api/v1/services/${encodeURIComponent(identifier)}`)
    : null;
  const service = json?.success && json?.data ? json.data : null;
  const { metadata } = buildServiceSeo(service, identifier);
  return metadata;
}

export default function SingleServiceLayout({ children }) {
  return children;
}
