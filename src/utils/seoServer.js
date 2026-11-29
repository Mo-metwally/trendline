import { getApiHost } from './apiConfig';

/**
 * Server-side SEO fetcher using Next.js ISR (`revalidate: 300`).
 * Uses `Promise.race` timeout instead of `AbortSignal` so fetch stays cacheable,
 * and never throws on network/API failures (enabling clean SEO fallbacks).
 */
export async function fetchSeoApiCached(endpoint, revalidateSec = 300) {
  try {
    const base = getApiHost();
    const fetchPromise = fetch(`${base}${endpoint}`, {
      next: { revalidate: revalidateSec },
    }).then(async (res) => {
      if (!res.ok) return null;
      return res.json();
    });

    const timeoutPromise = new Promise((resolve) => {
      setTimeout(() => resolve(null), 3500);
    });

    return await Promise.race([fetchPromise, timeoutPromise]);
  } catch {
    return null;
  }
}
