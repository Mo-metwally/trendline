import { SEO_BRAND } from '@/src/utils/seoConfig';
import { fetchSeoApiCached } from '@/src/utils/seoServer';

export default async function sitemap() {
  const baseUrl = SEO_BRAND.siteUrl;
  const now = new Date();

  const staticEntries = [
    { url: baseUrl, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/products`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${baseUrl}/deals`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${baseUrl}/categories`, lastModified: now, changeFrequency: 'daily', priority: 0.92 },
    { url: `${baseUrl}/services`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.82 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.78 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.55 },
  ];

  const [catsJson, prodsJson, bundlesJson, servicesJson] = await Promise.all([
    fetchSeoApiCached('/api/v1/catalog/categories'),
    fetchSeoApiCached('/api/v1/catalog/products?limit=500'),
    fetchSeoApiCached('/api/v1/catalog/bundles'),
    fetchSeoApiCached('/api/v1/services'),
  ]);

  const categories = catsJson?.success && Array.isArray(catsJson?.data) ? catsJson.data : [];
  const products = prodsJson?.success && Array.isArray(prodsJson?.data) ? prodsJson.data : [];
  const bundles = bundlesJson?.success && Array.isArray(bundlesJson?.data) ? bundlesJson.data : [];
  const services = servicesJson?.success && Array.isArray(servicesJson?.data) ? servicesJson.data : [];

  const categoryEntries = categories
    .filter((c) => c?.id && c.is_active !== false)
    .map((c) => ({
      url: `${baseUrl}/categories/${encodeURIComponent(c.id)}/${encodeURIComponent(c.slug || c.id)}`,
      lastModified: c.updatedAt ? new Date(c.updatedAt) : now,
      changeFrequency: 'daily',
      priority: 0.88,
    }));

  const productEntries = products
    .filter((p) => p?.id && p.is_active !== false)
    .map((p) => ({
      url: `${baseUrl}/pd/${encodeURIComponent(p.id)}/${encodeURIComponent(p.slug || p.id)}`,
      lastModified: p.updatedAt ? new Date(p.updatedAt) : now,
      changeFrequency: 'daily',
      priority: 0.9,
    }));

  const bundleEntries = bundles
    .filter((b) => b?.id && b.is_active !== false)
    .map((b) => ({
      url: `${baseUrl}/bundles/${encodeURIComponent(b.id)}`,
      lastModified: b.updatedAt ? new Date(b.updatedAt) : now,
      changeFrequency: 'daily',
      priority: 0.84,
    }));

  const serviceEntries = services
    .filter((s) => (s?.slug || s?.id) && s.is_active !== false)
    .map((s) => ({
      url: `${baseUrl}/services/${encodeURIComponent(s.slug || s.id)}`,
      lastModified: s.updatedAt ? new Date(s.updatedAt) : now,
      changeFrequency: 'weekly',
      priority: 0.8,
    }));

  return [
    ...staticEntries,
    ...categoryEntries,
    ...productEntries,
    ...bundleEntries,
    ...serviceEntries,
  ];
}
