import { getApiHost } from './apiConfig';

export const SEO_BRAND = {
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || 'https://trendlineeg.com').replace(/\/+$/, ''),
  siteNameAr: 'ترندلاين | TrendLine eg',
  siteNameEn: 'TrendLine eg',
  shortBrandAr: 'ترندلاين TrendLine',
  phone: '+201281717577',
  displayPhone: '+0201281717577',
  email: 'ahmed.sayed@trendlineeg.com',
  addressAr:
    'متجر صابر - الطابق السفلي - مول البستان - 5 شارع يوسف الجندي - باب اللوق، القاهرة | ١٦٧ شارع التحرير - باب اللوق - وسط البلد، القاهرة',
  streetAddressAr: 'متجر صابر - الطابق السفلي - مول البستان - 5 شارع يوسف الجندي - باب اللوق',
  secondStreetAddressAr: '١٦٧ شارع التحرير - باب اللوق - وسط البلد',
  addressEn:
    'Saber Store - Lower Ground Floor - El-Bostan Mall - 5 Youssef El-Gendy St. - Bab El-Louk, Cairo | 167 El-Tahrir St. - Bab El-Louk - Downtown, Cairo, Egypt',
  defaultOgImage: '/showCase.jpg',
  trackOrderOgImage: '/assets/track-order-hero.webp',
  faviconPath: '/favicon.ico',
  logoPath: '/assets/logo.png',
  coreDescriptionAr:
    'مرحبًا بكم في ترندلاين (TrendLine)، نظامكم الموثوق لتكامل الأنظمة المتخصص في مجموعة شاملة من حلول التيار المنخفض المتكاملة في مصر. نقدم استشارات وتصميم وتركيب وصيانة احترافية لأنظمة مراقبة الفيديو عالية الدقة، التحكم في الدخول، الإنذار بالحريق، الخوادم وتخزين الشبكة NAS، الجدران النارية، اللابتوب وأجهزة ومكونات الكمبيوتر، الشاشات التفاعلية، الألياف الضوئية وكابلات UTP، وحلول WiMax وUbiquiti.',
  shortDescriptionAr:
    'ترندلاين (TrendLine) — شريككم الموثوق لتكامل الأنظمة وحلول التيار المنخفض والأجهزة التقنية في مصر: كاميرات مراقبة عالية الدقة، تحكم بالدخول، إنذار حريق، خوادم NAS، جدران نارية، فايبر وUTP، حلول WiMax وUbiquiti، وأجهزة الكمبيوتر والشاشات مع استشارات وتصميم وتركيب وصيانة شاملة.',
  coreDescriptionEn:
    'Welcome to TrendLine, your trusted systems integration partner in Egypt specializing in integrated low-current solutions, HD video surveillance, access control, fire alarms, NAS servers, firewalls, laptops & PC hardware, interactive displays, fiber optics, UTP cabling, and WiMax & Ubiquiti wireless networks.',
  coreKeywords: [
    'ترندلاين',
    'TrendLine',
    'TrendLine eg',
    'trendlineeg',
    'تكامل الأنظمة',
    'حلول التيار المنخفض',
    'مراقبة الفيديو عالية الدقة',
    'كاميرات مراقبة',
    'أنظمة التحكم في الدخول',
    'أنظمة الإنذار بالحريق',
    'أنظمة الأمن',
    'الخوادم وتخزين الشبكة NAS',
    'سيرفرات NAS',
    'الجدران النارية',
    'فايروول',
    'أجهزة الكمبيوتر المحمولة',
    'لابتوب وكمبيوتر',
    'مكونات أجهزة الكمبيوتر',
    'الشاشات التفاعلية',
    'الألياف الضوئية وكابلات UTP',
    'حلول WiMax وUbiquiti',
    'راوترات وسويتشات',
    'مول البستان باب اللوق',
    'استشارات وتصميم وتركيب وصيانة شبكات',
    'Low Current Solutions Egypt',
    'Systems Integration Cairo',
    'CCTV Surveillance Egypt',
    'Ubiquiti Egypt',
  ],
};

/**
 * Resolves any relative or absolute media URL to a full HTTPS URL suitable for OpenGraph & Schema.org.
 * Ignores base64 data URIs which crawlers cannot index as social images.
 */
export function toAbsoluteUrl(urlOrPath = '') {
  if (!urlOrPath || typeof urlOrPath !== 'string') {
    return `${SEO_BRAND.siteUrl}${SEO_BRAND.defaultOgImage}`;
  }
  const trimmed = urlOrPath.trim();
  if (
    !trimmed ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('<svg') ||
    trimmed === '/assets/placeholder-tech.png' ||
    trimmed === 'assets/placeholder-tech.png' ||
    trimmed.startsWith('/icons/')
  ) {
    return `${SEO_BRAND.siteUrl}${SEO_BRAND.defaultOgImage}`;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${SEO_BRAND.siteUrl}${normalizedPath}`;
}

/**
 * Strips HTML tags and normalizes whitespace for clean meta descriptions.
 */
export function stripHtml(raw = '') {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks if a database description is genuinely informative vs empty or placeholder test text.
 */
export function isMeaningfulText(text = '') {
  const cleaned = stripHtml(text);
  if (!cleaned || cleaned.length < 18) return false;
  const lower = cleaned.toLowerCase();
  const placeholderPatterns = [
    'وصف فئة',
    'category description',
    'test description',
    'تست',
    'test',
    'lorem ipsum',
  ];
  return !placeholderPatterns.some((pat) => lower === pat || lower.startsWith(`${pat} -`));
}

/**
 * Truncates text cleanly on word boundaries for optimal SERP snippet length (~160-170 chars).
 */
export function truncateMeta(text = '', maxLength = 168) {
  const clean = stripHtml(text);
  if (!clean) return SEO_BRAND.shortDescriptionAr;
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 90 ? sliced.slice(0, lastSpace) : sliced).trim()}...`;
}

/**
 * Humanizes a URL slug when a dynamic entity cannot be fetched (fallback title).
 */
export function humanizeSlug(slugOrId = '') {
  if (!slugOrId) return '';
  try {
    return decodeURIComponent(String(slugOrId))
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  } catch {
    return String(slugOrId).replace(/[-_]+/g, ' ').trim();
  }
}

/**
 * Server-safe cached API fetcher with strict timeout so SSR/Metadata never hangs or throws.
 */
export async function fetchSeoApi(endpoint, revalidateSec = 300) {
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

/**
 * Builds canonical & hreflang alternates for any storefront path.
 */
export function buildAlternates(pathname = '/') {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const canonicalUrl = cleanPath === '/' ? SEO_BRAND.siteUrl : `${SEO_BRAND.siteUrl}${cleanPath}`;
  const sep = cleanPath.includes('?') ? '&' : '?';

  return {
    canonical: canonicalUrl,
    languages: {
      'ar-EG': `${canonicalUrl}${sep}lang=ar`,
      'en-US': `${canonicalUrl}${sep}lang=en`,
      'x-default': canonicalUrl,
    },
  };
}

/**
 * Builds standardized Next.js Metadata for static & collection pages.
 */
export function buildPageMetadata({
  title,
  description,
  path = '/',
  keywords = [],
  ogImage,
  ogType = 'website',
  noIndex = false,
}) {
  const finalDescription = truncateMeta(
    isMeaningfulText(description) ? description : SEO_BRAND.shortDescriptionAr,
    170
  );
  const resolvedOgImage = toAbsoluteUrl(ogImage || SEO_BRAND.defaultOgImage);
  const canonicalUrl = path === '/' ? SEO_BRAND.siteUrl : `${SEO_BRAND.siteUrl}${path}`;
  const mergedKeywords = Array.from(new Set([...keywords.filter(Boolean), ...SEO_BRAND.coreKeywords]));

  const socialTitle =
    title && title.includes(SEO_BRAND.shortBrandAr)
      ? title
      : `${title} | ${SEO_BRAND.shortBrandAr}`;

  return {
    title: title && title.includes(SEO_BRAND.shortBrandAr) ? { absolute: title } : title,
    description: finalDescription,
    keywords: mergedKeywords,
    alternates: buildAlternates(path),
    openGraph: {
      title: socialTitle,
      description: finalDescription,
      url: canonicalUrl,
      siteName: SEO_BRAND.siteNameAr,
      locale: 'ar_EG',
      alternateLocale: ['en_US'],
      type: ogType,
      images: [
        {
          url: resolvedOgImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description: finalDescription,
      images: [resolvedOgImage],
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          googleBot: { index: false, follow: false },
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        },
  };
}

/**
 * Global Organization + ElectronicsStore (LocalBusiness) + WebSite SearchAction JSON-LD
 */
export function buildGlobalJsonLd() {
  const productOfferings = [
    'مراقبة الفيديو عالية الدقة (HD Video Surveillance)',
    'أنظمة التحكم في الدخول (Access Control Systems)',
    'أنظمة الإنذار بالحريق (Fire Alarm Systems)',
    'أنظمة الأمن المتكاملة (Comprehensive Security Systems)',
    'الخوادم وتخزين الشبكة NAS (Servers & NAS Storage)',
    'الجدران النارية (Enterprise Firewalls)',
    'أجهزة الكمبيوتر المحمولة وأجهزة الكمبيوتر (Laptops & Desktop PCs)',
    'مكونات أجهزة الكمبيوتر (PC Components)',
    'الشاشات وشاشات التلفاز (Monitors & TV Displays)',
    'الشاشات التفاعلية (Interactive Flat Panels)',
    'الألياف الضوئية وكابلات UTP (Fiber Optics & UTP Cabling)',
    'حلول WiMax وUbiquiti للاتصالات اللاسلكية',
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'ElectronicsStore', 'ComputerStore'],
        '@id': `${SEO_BRAND.siteUrl}/#organization`,
        name: 'TrendLine eg | ترندلاين',
        alternateName: ['TrendLine', 'TrendLine eg', 'ترندلاين'],
        url: SEO_BRAND.siteUrl,
        logo: toAbsoluteUrl('/assets/logo.png'),
        image: toAbsoluteUrl(SEO_BRAND.defaultOgImage),
        description: SEO_BRAND.coreDescriptionAr,
        telephone: SEO_BRAND.phone,
        email: SEO_BRAND.email,
        sameAs: [
          'https://www.facebook.com/Trendlineeg/',
          'https://www.instagram.com/trendlineeg/',
        ],
        priceRange: '$$',
        currenciesAccepted: 'EGP',
        paymentAccepted: 'Cash, Credit Card, Debit Card, Meeza, InstaPay, Vodafone Cash',
        address: [
          {
            '@type': 'PostalAddress',
            streetAddress: SEO_BRAND.streetAddressAr,
            addressLocality: 'باب اللوق، وسط البلد، القاهرة',
            addressRegion: 'Cairo',
            addressCountry: 'EG',
          },
          {
            '@type': 'PostalAddress',
            streetAddress: SEO_BRAND.secondStreetAddressAr,
            addressLocality: 'باب اللوق، وسط البلد، القاهرة',
            addressRegion: 'Cairo',
            addressCountry: 'EG',
          },
        ],
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: [
              'Monday',
              'Tuesday',
              'Wednesday',
              'Thursday',
              'Friday',
              'Saturday',
              'Sunday',
            ],
            opens: '09:00',
            closes: '23:59',
          },
        ],
        contactPoint: [
          {
            '@type': 'ContactPoint',
            telephone: SEO_BRAND.phone,
            email: SEO_BRAND.email,
            contactType: 'customer service',
            areaServed: 'EG',
            availableLanguage: ['Arabic', 'English'],
          },
          {
            '@type': 'ContactPoint',
            telephone: SEO_BRAND.phone,
            email: SEO_BRAND.email,
            contactType: 'technical support',
            areaServed: 'EG',
            availableLanguage: ['Arabic', 'English'],
          },
        ],
        knowsAbout: [
          ...productOfferings,
          'استشارات الأنظمة الأمنية والشبكات',
          'تصميم حلول التيار المنخفض',
          'تركيب وصيانة الشبكات وأنظمة المراقبة',
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${SEO_BRAND.siteUrl}/#website`,
        url: SEO_BRAND.siteUrl,
        name: SEO_BRAND.siteNameAr,
        alternateName: SEO_BRAND.siteNameEn,
        description: SEO_BRAND.shortDescriptionAr,
        inLanguage: ['ar-EG', 'en-US'],
        publisher: {
          '@id': `${SEO_BRAND.siteUrl}/#organization`,
        },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${SEO_BRAND.siteUrl}/search?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };
}

/**
 * Builds Dynamic Product Metadata + Rich Product/Offer/Breadcrumb JSON-LD
 * Includes comprehensive fallback if the product API fails or returns partial fields.
 */
export function buildProductSeo(product, rawId = '', rawSlug = '') {
  if (!product || !product.id) {
    const readableName = humanizeSlug(rawSlug || rawId);
    const fallbackTitle = readableName
      ? `${readableName} — مواصفات وأسعار رسمية | ${SEO_BRAND.shortBrandAr}`
      : `تفاصيل المنتج والمواصفات الفنية | ${SEO_BRAND.shortBrandAr}`;
    const fallbackPath =
      rawId && rawSlug
        ? `/pd/${encodeURIComponent(rawId)}/${encodeURIComponent(rawSlug)}`
        : rawId
          ? `/pd/${encodeURIComponent(rawId)}`
          : '/products';

    const fallbackDesc = readableName
      ? `تسوق ${readableName} الأصلي بضمان معتمد وأفضل سعر في مصر من ترندلاين (Trendline) — شريككم الموثوق لتكامل الأنظمة، حلول التيار المنخفض، الشبكات، المراقبة، وأجهزة الكمبيوتر مع استشارات ودعم فني متكامل.`
      : SEO_BRAND.coreDescriptionAr;

    return {
      metadata: buildPageMetadata({
        title: fallbackTitle,
        description: fallbackDesc,
        path: fallbackPath,
        keywords: readableName ? [readableName] : [],
      }),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: SEO_BRAND.siteUrl },
          { '@type': 'ListItem', position: 2, name: 'المنتجات', item: `${SEO_BRAND.siteUrl}/products` },
          {
            '@type': 'ListItem',
            position: 3,
            name: readableName || 'تفاصيل المنتج',
            item: `${SEO_BRAND.siteUrl}${fallbackPath}`,
          },
        ],
      },
    };
  }

  const nameAr = product.name_ar || product.name || product.name_en || 'منتج تقني';
  const nameEn = product.name_en || '';
  const brandAr = product.brand?.name_ar || '';
  const brandEn = product.brand?.name_en || '';
  const canonicalSlug = product.slug || rawSlug || product.id;
  const canonicalPath = `/pd/${encodeURIComponent(product.id)}/${encodeURIComponent(canonicalSlug)}`;
  const canonicalUrl = `${SEO_BRAND.siteUrl}${canonicalPath}`;

  // Compute effective price & stock
  const origPrice = Number(product.original_price) || 0;
  const salePrice = Number(product.sale_price) || 0;
  const effectivePrice = salePrice > 0 && salePrice < origPrice ? salePrice : origPrice || salePrice;
  const availableQty =
    product.available_to_sell !== undefined
      ? Number(product.available_to_sell)
      : Number(product.stock_quantity || 0) - Number(product.reserved_stock || 0);
  const inStock = availableQty > 0 && product.is_active !== false;

  // Primary & gallery images
  const rawImages = Array.isArray(product.images) ? product.images : [];
  const sortedImages = [...rawImages].sort((a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0));
  const imageUrls = sortedImages
    .map((img) => img?.image_url)
    .filter((u) => u && !String(u).startsWith('data:'))
    .map((u) => toAbsoluteUrl(u));
  if (imageUrls.length === 0 && product.primary_image) {
    imageUrls.push(toAbsoluteUrl(product.primary_image));
  }
  if (imageUrls.length === 0) {
    imageUrls.push(toAbsoluteUrl(SEO_BRAND.defaultOgImage));
  }

  // Primary category for breadcrumbs & contextual fallback
  const categories = Array.isArray(product.categories) ? product.categories : [];
  const primaryCategory =
    categories.find((c) => c?.ProductCategory?.is_primary) ||
    categories.find((c) => c?.parent_id) ||
    categories[0] ||
    null;

  // Craft rich, high-CTR description with automatic fallback
  const rawDesc =
    (isMeaningfulText(product.short_desc_ar) && product.short_desc_ar) ||
    (isMeaningfulText(product.description_ar) && product.description_ar) ||
    (isMeaningfulText(product.short_desc_en) && product.short_desc_en) ||
    (isMeaningfulText(product.description_en) && product.description_en) ||
    '';

  const priceSnippet = effectivePrice > 0 ? ` بسعر ${effectivePrice.toLocaleString('en-US')} ج.م` : '';
  const brandSnippet = brandAr ? ` من علامة ${brandAr}${brandEn ? ` (${brandEn})` : ''}` : '';
  const catSnippet = primaryCategory?.name_ar ? ` ضمن قسم ${primaryCategory.name_ar}` : '';

  const synthesizedDesc = rawDesc
    ? `${stripHtml(rawDesc)}${priceSnippet} — متوفر لدى ترندلاين بضمان رسمي ودعم هندسي وشحن لجميع المحافظات.`
    : `اطلب الآن ${nameAr}${nameEn ? ` (${nameEn})` : ''}${brandSnippet}${catSnippet}${priceSnippet} من ترندلاين (Trendline) لتكامل الأنظمة وحلول التيار المنخفض في مصر بضمان معتمد واستشارات فنية احترافية.`;

  const metaDescription = truncateMeta(synthesizedDesc, 170);

  // Title optimized for Arabic + English model search queries
  const titleBrandSuffix = brandAr && !nameAr.includes(brandAr) ? ` - ${brandAr}` : '';
  const pageTitle = `${nameAr}${titleBrandSuffix}${nameEn && !nameAr.includes(nameEn) ? ` | ${nameEn}` : ''} | ${SEO_BRAND.shortBrandAr}`;

  // Rich keywords from product attributes
  const productKeywords = [
    nameAr,
    nameEn,
    product.sku,
    product.barcode,
    brandAr,
    brandEn,
    ...categories.flatMap((c) => [c?.name_ar, c?.name_en]),
    ...(Array.isArray(product.tags) ? product.tags.flatMap((t) => [t?.name_ar, t?.name_en]) : []),
    `سعر ${nameAr}`,
    `مواصفات ${nameAr}`,
  ].filter(Boolean);

  const metadata = {
    ...buildPageMetadata({
      title: pageTitle,
      description: metaDescription,
      path: canonicalPath,
      keywords: productKeywords,
      ogImage: imageUrls[0],
      ogType: 'website',
    }),
    openGraph: {
      title: `${pageTitle} | ${SEO_BRAND.shortBrandAr}`,
      description: metaDescription,
      url: canonicalUrl,
      siteName: SEO_BRAND.siteNameAr,
      locale: 'ar_EG',
      alternateLocale: ['en_US'],
      type: 'website',
      images: imageUrls.slice(0, 4).map((url) => ({
        url,
        width: 1200,
        height: 630,
        alt: nameAr,
      })),
    },
  };

  // Schema.org Product + Offer + AggregateRating + BreadcrumbList
  const ratingAvg = Number(product.rating_avg) || 0;
  const reviewsCount = Number(product.reviews_count) || 0;
  const nextYearDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const productSchema = {
    '@type': 'Product',
    '@id': `${canonicalUrl}#product`,
    name: nameAr,
    alternateName: nameEn || undefined,
    description: stripHtml(rawDesc) || synthesizedDesc,
    image: imageUrls,
    sku: product.sku || String(product.id),
    mpn: product.sku || String(product.id),
    ...(product.barcode && String(product.barcode).length >= 8 ? { gtin: String(product.barcode) } : {}),
    ...(brandAr || brandEn
      ? {
          brand: {
            '@type': 'Brand',
            name: brandEn || brandAr,
          },
        }
      : {
          brand: {
            '@type': 'Brand',
            name: 'Trendline',
          },
        }),
    ...(primaryCategory?.name_ar ? { category: primaryCategory.name_ar } : {}),
    ...(ratingAvg > 0 && reviewsCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: ratingAvg.toFixed(1),
            reviewCount: reviewsCount,
            bestRating: '5',
            worstRating: '1',
          },
        }
      : {}),
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: 'EGP',
      price: effectivePrice > 0 ? effectivePrice.toFixed(2) : '0.00',
      priceValidUntil: product.sale_ends_at
        ? new Date(product.sale_ends_at).toISOString().split('T')[0]
        : nextYearDate,
      itemCondition: 'https://schema.org/NewCondition',
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: {
        '@id': `${SEO_BRAND.siteUrl}/#organization`,
      },
    },
  };

  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: SEO_BRAND.siteUrl },
    { '@type': 'ListItem', position: 2, name: 'المنتجات', item: `${SEO_BRAND.siteUrl}/products` },
  ];
  if (primaryCategory?.id) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: primaryCategory.name_ar || primaryCategory.name_en,
      item: `${SEO_BRAND.siteUrl}/categories/${encodeURIComponent(primaryCategory.id)}/${encodeURIComponent(primaryCategory.slug || primaryCategory.id)}`,
    });
  }
  breadcrumbItems.push({
    '@type': 'ListItem',
    position: breadcrumbItems.length + 1,
    name: nameAr,
    item: canonicalUrl,
  });

  return {
    metadata,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        productSchema,
        {
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbItems,
        },
      ],
    },
  };
}

/**
 * Builds Dynamic Category Metadata + CollectionPage / ItemList / BreadcrumbList JSON-LD
 * Automatically synthesizes rich SEO descriptions when category.description_ar is null or placeholder!
 */
export function buildCategorySeo(category, categoryProducts = [], rawId = '', rawSlug = '') {
  if (!category || !category.id) {
    const readableCat = humanizeSlug(rawSlug || rawId);
    const fallbackTitle = readableCat
      ? `قسم ${readableCat} — تسوق أفضل الأجهزة والحلول التقنية | ${SEO_BRAND.shortBrandAr}`
      : `تصفح أقسام المنتجات وحلول التيار المنخفض | ${SEO_BRAND.shortBrandAr}`;
    const fallbackPath =
      rawId && rawSlug
        ? `/categories/${encodeURIComponent(rawId)}/${encodeURIComponent(rawSlug)}`
        : '/categories';

    const fallbackDesc = readableCat
      ? `اكتشف أفضل منتجات وحلول ${readableCat} الأصلية من ترندلاين (Trendline) — شريككم الموثوق لتكامل الأنظمة، حلول التيار المنخفض، مراقبة الفيديو، الشبكات، الخوادم، وأجهزة الكمبيوتر بضمان رسمي وأسعار تنافسية.`
      : SEO_BRAND.coreDescriptionAr;

    return {
      metadata: buildPageMetadata({
        title: fallbackTitle,
        description: fallbackDesc,
        path: fallbackPath,
        keywords: readableCat ? [readableCat] : [],
      }),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: fallbackTitle,
        description: fallbackDesc,
        url: `${SEO_BRAND.siteUrl}${fallbackPath}`,
      },
    };
  }

  const nameAr = category.name_ar || category.name_en || 'القسم';
  const nameEn = category.name_en || '';
  const canonicalSlug = category.slug || rawSlug || category.id;
  const canonicalPath = `/categories/${encodeURIComponent(category.id)}/${encodeURIComponent(canonicalSlug)}`;
  const canonicalUrl = `${SEO_BRAND.siteUrl}${canonicalPath}`;

  const subcats = Array.isArray(category.subcategories) ? category.subcategories : [];
  const subcatNames = subcats.map((s) => s?.name_ar).filter(Boolean);
  const parentNameAr = category.parent?.name_ar || '';
  const startingPrice = Number(category.starting_price) || 0;
  const productsCount = Number(category.products_count) || categoryProducts.length || 0;

  // Smart Category Description with Automatic Rich Fallback
  let richDesc = '';
  if (isMeaningfulText(category.description_ar)) {
    richDesc = stripHtml(category.description_ar);
  } else if (isMeaningfulText(category.description_en)) {
    richDesc = `${nameAr} (${stripHtml(category.description_en)}) — تسوق من ترندلاين لتكامل الأنظمة بضمان معتمد.`;
  } else {
    const subcatClause =
      subcatNames.length > 0 ? ` شاملاً ${subcatNames.slice(0, 4).join('، ')}` : '';
    const parentClause = parentNameAr ? ` ضمن منظومة ${parentNameAr}` : '';
    const priceClause =
      startingPrice > 0 ? ` بأسعار تبدأ من ${startingPrice.toLocaleString('en-US')} ج.م` : '';
    const countClause = productsCount > 0 ? ` (${productsCount}+ منتج متاح)` : '';

    richDesc = `تسوق أفضل منتجات وحلول ${nameAr}${nameEn ? ` (${nameEn})` : ''}${parentClause}${subcatClause}${countClause}${priceClause} من ترندلاين (Trendline) لتكامل الأنظمة وحلول التيار المنخفض في مصر مع استشارات فنية، تركيب احترافي، وضمان رسمي.`;
  }

  const pageTitle = `${nameAr}${nameEn ? ` (${nameEn})` : ''} — أفضل الأسعار والمواصفات في مصر | ${SEO_BRAND.shortBrandAr}`;
  const ogImg = category.image_url || categoryProducts[0]?.images?.[0]?.image_url || SEO_BRAND.defaultOgImage;

  const categoryKeywords = [
    nameAr,
    nameEn,
    `أسعار ${nameAr}`,
    `شراء ${nameAr}`,
    parentNameAr,
    ...subcatNames,
    ...(Array.isArray(category.tags) ? category.tags.flatMap((t) => [t?.name_ar, t?.name_en]) : []),
  ].filter(Boolean);

  const metadata = buildPageMetadata({
    title: pageTitle,
    description: richDesc,
    path: canonicalPath,
    keywords: categoryKeywords,
    ogImage: ogImg,
  });

  // Breadcrumbs: Home -> Categories -> (Parent Category if subcategory) -> Category
  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: SEO_BRAND.siteUrl },
    { '@type': 'ListItem', position: 2, name: 'الأقسام', item: `${SEO_BRAND.siteUrl}/categories` },
  ];
  if (category.parent?.id) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: category.parent.name_ar || category.parent.name_en,
      item: `${SEO_BRAND.siteUrl}/categories/${encodeURIComponent(category.parent.id)}/${encodeURIComponent(category.parent.slug || category.parent.id)}`,
    });
  }
  breadcrumbItems.push({
    '@type': 'ListItem',
    position: breadcrumbItems.length + 1,
    name: nameAr,
    item: canonicalUrl,
  });

  const itemListElements = categoryProducts.slice(0, 12).map((prod, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    url: `${SEO_BRAND.siteUrl}/pd/${encodeURIComponent(prod.id)}/${encodeURIComponent(prod.slug || prod.id)}`,
    name: prod.name_ar || prod.name_en,
  }));

  return {
    metadata,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${canonicalUrl}#collection`,
          name: pageTitle,
          description: truncateMeta(richDesc, 220),
          url: canonicalUrl,
          isPartOf: { '@id': `${SEO_BRAND.siteUrl}/#website` },
          ...(itemListElements.length > 0
            ? {
                mainEntity: {
                  '@type': 'ItemList',
                  numberOfItems: productsCount || itemListElements.length,
                  itemListElement: itemListElements,
                },
              }
            : {}),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbItems,
        },
      ],
    },
  };
}

/**
 * Builds CollectionPage + ItemList JSON-LD for Catalog pages (/products, /deals, /categories)
 */
export function buildCatalogJsonLd({ title, description, path, items = [], breadcrumbLabel }) {
  const canonicalUrl = `${SEO_BRAND.siteUrl}${path}`;
  const itemListElement = items.slice(0, 16).map((prod, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    url: prod.customUrl
      ? `${SEO_BRAND.siteUrl}${prod.customUrl}`
      : `${SEO_BRAND.siteUrl}/pd/${encodeURIComponent(prod.id)}/${encodeURIComponent(prod.slug || prod.id)}`,
    name: prod.name_ar || prod.name_en || prod.title,
  }));

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#collection`,
        name: title,
        description,
        url: canonicalUrl,
        isPartOf: { '@id': `${SEO_BRAND.siteUrl}/#website` },
        ...(itemListElement.length > 0
          ? {
              mainEntity: {
                '@type': 'ItemList',
                numberOfItems: itemListElement.length,
                itemListElement,
              },
            }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: SEO_BRAND.siteUrl },
          { '@type': 'ListItem', position: 2, name: breadcrumbLabel || title, item: canonicalUrl },
        ],
      },
    ],
  };
}

/**
 * Builds Dynamic Bundle Metadata + Offer JSON-LD with Fallback
 */
export function buildBundleSeo(bundle, rawId = '') {
  const path = rawId ? `/bundles/${encodeURIComponent(rawId)}` : '/deals';
  if (!bundle || !bundle.id) {
    return {
      metadata: buildPageMetadata({
        title: 'باقة توفير متكاملة — عروض وباندلات ترندلاين',
        description:
          'وفر أكثر مع باقات وباندلات ترندلاين المتكاملة لأنظمة المراقبة، الشبكات، حلول التيار المنخفض، وأجهزة الكمبيوتر بضمان رسمي وتوافق هندسي 100%.',
        path,
        keywords: ['باقات توفير', 'باندلات أجهزة', 'عروض ترندلاين'],
      }),
      jsonLd: null,
    };
  }

  const nameAr = bundle.name_ar || bundle.name_en || 'باقة توفير متكاملة';
  const nameEn = bundle.name_en || '';
  const price = Number(bundle.effective_bundle_price || bundle.bundle_price) || 0;
  const discountPct = Number(bundle.effective_discount_percent || bundle.discount_percent) || 0;

  const cleanDesc = isMeaningfulText(bundle.description_ar)
    ? stripHtml(bundle.description_ar)
    : `احصل على ${nameAr}${discountPct > 0 ? ` بخصم حصري ${discountPct}%` : ''}${price > 0 ? ` بسعر ${price.toLocaleString('en-US')} ج.م` : ''} من ترندلاين لتكامل الأنظمة بضمان رسمي وتوصيل سريع.`;

  const title = `${nameAr}${nameEn && nameEn !== 'test' ? ` | ${nameEn}` : ''} — باقات وعروض ترندلاين`;
  const ogImg = bundle.image_url || bundle.items?.[0]?.product?.primary_image || SEO_BRAND.defaultOgImage;

  return {
    metadata: buildPageMetadata({
      title,
      description: cleanDesc,
      path,
      keywords: [nameAr, nameEn, 'عروض وباندلات', 'باقة متكاملة'].filter(Boolean),
      ogImage: ogImg,
    }),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: nameAr,
      description: cleanDesc,
      image: [toAbsoluteUrl(ogImg)],
      sku: bundle.sku || String(bundle.id),
      brand: { '@type': 'Brand', name: 'Trendline' },
      offers: {
        '@type': 'Offer',
        url: `${SEO_BRAND.siteUrl}${path}`,
        priceCurrency: 'EGP',
        price: price > 0 ? price.toFixed(2) : '0.00',
        availability:
          Number(bundle.dynamic_available_stock ?? 1) > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    },
  };
}

/**
 * Builds Dynamic Service Metadata + Service JSON-LD with Fallback
 */
export function buildServiceSeo(service, rawIdentifier = '') {
  const path = rawIdentifier ? `/services/${encodeURIComponent(rawIdentifier)}` : '/services';
  if (!service || (!service.name_ar && !service.name_en)) {
    const humanName = humanizeSlug(rawIdentifier);
    const fallbackTitle = humanName
      ? `${humanName} — خدمات تكامل الأنظمة والتيار المنخفض`
      : 'الخدمات الهندسية وحلول التيار المنخفض (استشارات، تصميم، تركيب، صيانة)';
    const fallbackDesc =
      'نقدم في ترندلاين (Trendline) استشارات احترافية، تصميم مخصص، تركيب احترافي، وخدمات صيانة شاملة لكافة أنظمة التيار المنخفض، المراقبة عالية الدقة، التحكم بالدخول، الإنذار بالحريق، الخوادم، والشبكات السلكية واللاسلكية.';

    return {
      metadata: buildPageMetadata({
        title: fallbackTitle,
        description: fallbackDesc,
        path,
        keywords: ['استشارات تقنية', 'تصميم شبكات', 'تركيب كاميرات مراقبة', 'صيانة أنظمة التيار المنخفض'],
      }),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: fallbackTitle,
        description: fallbackDesc,
        provider: { '@id': `${SEO_BRAND.siteUrl}/#organization` },
        areaServed: 'EG',
      },
    };
  }

  const nameAr = service.name_ar || service.name_en;
  const nameEn = service.name_en || '';
  const desc = isMeaningfulText(service.short_desc_ar)
    ? stripHtml(service.short_desc_ar)
    : isMeaningfulText(service.details_ar)
      ? stripHtml(service.details_ar)
      : SEO_BRAND.coreDescriptionAr;

  return {
    metadata: buildPageMetadata({
      title: `${nameAr}${nameEn ? ` | ${nameEn}` : ''} — خدمات ترندلاين الهندسية`,
      description: desc,
      path,
      keywords: [nameAr, nameEn, 'خدمات هندسية', 'تكامل الأنظمة', 'تيار منخفض'].filter(Boolean),
      ogImage: service.cover_image || SEO_BRAND.defaultOgImage,
    }),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: nameAr,
      alternateName: nameEn || undefined,
      description: truncateMeta(desc, 240),
      url: `${SEO_BRAND.siteUrl}${path}`,
      provider: { '@id': `${SEO_BRAND.siteUrl}/#organization` },
      areaServed: { '@type': 'Country', name: 'Egypt' },
    },
  };
}
