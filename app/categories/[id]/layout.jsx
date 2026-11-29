import { buildCategorySeo } from '@/src/utils/seoConfig';
import { fetchSeoApiCached } from '@/src/utils/seoServer';

export async function generateMetadata({ params }) {
  const resolved = await params;
  const rawId = resolved?.id ? decodeURIComponent(String(resolved.id)) : '';

  const catJson = rawId
    ? await fetchSeoApiCached(`/api/v1/catalog/categories/${encodeURIComponent(rawId)}`)
    : null;
  const category = catJson?.success && catJson?.data ? catJson.data : null;
  const { metadata } = buildCategorySeo(category, [], rawId, category?.slug || '');
  return metadata;
}

export default function CategoryShortIdLayout({ children }) {
  return children;
}
