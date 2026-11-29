'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Navbar from '@/src/components/common/Navbar/Navbar';
import Footer from '@/src/components/common/Footer/Footer';
import StoreProductCard from '@/src/components/common/StoreProductCard/StoreProductCard';
import { BrandLogoFallback } from '@/src/components/common/GlobalBrandLoader/GlobalBrandLoader';
import { useCart } from '@/src/context/CartContext';
import { useToast } from '@/src/context/ToastContext';
import { getApiHost } from '@/src/utils/apiConfig';
import { SEO_BRAND, buildCatalogJsonLd } from '@/src/utils/seoConfig';
import useTrendlineLang, { formatLangHref } from '@/src/hooks/useTrendlineLang';
import {
  FaHouse,
  FaChevronLeft,
  FaChevronRight,
  FaFire,
  FaTags,
  FaBoxOpen,
  FaBoxesStacked,
  FaCartPlus,
  FaArrowLeft,
  FaArrowRight,
} from 'react-icons/fa6';
import '../categories/CategoriesPage.scss';
import '../search/SearchPage.scss';
import './DealsPage.scss';

function getItemThumb(prod) {
  if (!prod) return '/assets/placeholder-tech.png';
  if (prod.primary_image) return prod.primary_image;
  if (Array.isArray(prod.images) && prod.images.length > 0) {
    const primary = prod.images.find((i) => i?.is_primary)?.image_url;
    return primary || prod.images[0]?.image_url || '/assets/placeholder-tech.png';
  }
  return '/assets/placeholder-tech.png';
}

function DealsPageContent() {
  const { lang, isRtl, setLang } = useTrendlineLang('ar');
  const currencyLabel = isRtl ? 'ج.م' : 'EGP';
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToCart } = useCart();
  const toast = useToast();
  const productsAnchorRef = useRef(null);

  const initialPage = Math.max(1, Number(searchParams?.get('page')) || 1);
  const initialCat = searchParams?.get('category') || 'all';

  const [saleProducts, setSaleProducts] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(initialCat);
  const [sortBy, setSortBy] = useState('discount_desc');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(12);
  const [totalProductsCount, setTotalProductsCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [isFallbackFeatured, setIsFallbackFeatured] = useState(false);

  // Fetch Bundles & Categories once
  useEffect(() => {
    let isMounted = true;

    async function fetchStaticDealsMeta() {
      try {
        const apiBase = getApiHost();
        const [bundlesRes, catsRes] = await Promise.all([
          fetch(`${apiBase}/api/v1/catalog/bundles`),
          fetch(`${apiBase}/api/v1/catalog/categories?include_inactive=false`),
        ]);
        const bundlesJson = await bundlesRes.json();
        const catsJson = await catsRes.json();

        if (!isMounted) return;

        if (catsJson?.success && Array.isArray(catsJson.data)) {
          setCategories(catsJson.data.filter((c) => !c.parent_id));
        }

        if (bundlesJson?.success && Array.isArray(bundlesJson.data)) {
          setBundles(bundlesJson.data.filter((b) => b.is_active !== false));
        }
      } catch (err) {
        console.error('Error loading deals metadata:', err);
      }
    }

    fetchStaticDealsMeta();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch Paginated Deals Products
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function fetchPaginatedDeals() {
      setLoading(true);
      try {
        const apiBase = getApiHost();
        const qs = new URLSearchParams({
          page: String(currentPage),
          limit: String(pageSize),
          is_active: 'true',
          on_sale_only: 'true',
          sort: sortBy,
        });
        if (selectedCategory !== 'all') {
          qs.set('category_id', String(selectedCategory));
        }

        const dealsRes = await fetch(`${apiBase}/api/v1/catalog/products?${qs.toString()}`, {
          signal: controller.signal,
        });
        const dealsJson = await dealsRes.json();

        if (!isMounted) return;

        const dealsTotal = Number(dealsJson?.count || 0);
        const fetchedDeals = dealsJson?.success && Array.isArray(dealsJson.data) ? dealsJson.data : [];

        if (dealsTotal > 0 || fetchedDeals.length > 0) {
          setSaleProducts(fetchedDeals);
          setTotalProductsCount(dealsTotal || fetchedDeals.length);
          setTotalPages(
            Math.max(1, Number(dealsJson?.total_pages || Math.ceil((dealsTotal || fetchedDeals.length) / pageSize)))
          );
          setIsFallbackFeatured(false);
        } else {
          const fbQs = new URLSearchParams({
            page: String(currentPage),
            limit: String(pageSize),
            is_active: 'true',
            sort: sortBy === 'discount_desc' ? 'created_at_desc' : sortBy,
          });
          if (selectedCategory !== 'all') {
            fbQs.set('category_id', String(selectedCategory));
          }
          const fbRes = await fetch(`${apiBase}/api/v1/catalog/products?${fbQs.toString()}`, {
            signal: controller.signal,
          });
          const fbJson = await fbRes.json();
          if (isMounted) {
            const fbList = fbJson?.success && Array.isArray(fbJson.data) ? fbJson.data : [];
            const fbTotal = Number(fbJson?.count || fbList.length || 0);
            setSaleProducts(fbList);
            setTotalProductsCount(fbTotal);
            setTotalPages(
              Math.max(1, Number(fbJson?.total_pages || Math.ceil(fbTotal / pageSize) || 1))
            );
            setIsFallbackFeatured(true);
          }
        }
      } catch (err) {
        if (err?.name !== 'AbortError') {
          console.error('Error loading paginated deals:', err);
        }
      } finally {
        if (isMounted && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchPaginatedDeals();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [currentPage, pageSize, selectedCategory, sortBy]);

  const syncDealsUrl = (nextPage, nextCat = selectedCategory) => {
    const params = new URLSearchParams();
    if (nextCat && nextCat !== 'all') params.set('category', String(nextCat));
    if (nextPage > 1) params.set('page', String(nextPage));
    const base = params.toString() ? `/deals?${params.toString()}` : '/deals';
    router.replace(formatLangHref(base, lang), { scroll: false });
  };

  const handleSelectCategory = (catVal) => {
    setSelectedCategory(catVal);
    setCurrentPage(1);
    syncDealsUrl(1, catVal);
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    syncDealsUrl(newPage, selectedCategory);

    if (typeof window !== 'undefined') {
      if (productsAnchorRef.current) {
        const y = productsAnchorRef.current.getBoundingClientRect().top + window.scrollY - 105;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 140, behavior: 'smooth' });
      }
    }
  };

  const pageNumbers = useMemo(() => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    for (let i = start; i <= end; i += 1) {
      pages.push(i);
    }
    return pages;
  }, [currentPage, totalPages]);

  const handleShareShortLink = (e, prod) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof window === 'undefined') return;
    const shortUrl = `${window.location.origin}/pd/${encodeURIComponent(prod.id)}`;
    navigator.clipboard?.writeText?.(shortUrl);
    toast?.success?.(
      isRtl ? `تم نسخ الرابط القصير للمنتج: /pd/${prod.id}` : `Short link copied: /pd/${prod.id}`
    );
  };

  const startItemIndex = totalProductsCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItemIndex = Math.min(totalProductsCount, currentPage * pageSize);

  const dealsJsonLd = useMemo(
    () =>
      buildCatalogJsonLd({
        title: 'العروض والخصومات وباقات التوفير | ترندلاين TrendLine',
        description: SEO_BRAND.shortDescriptionAr,
        path: '/deals',
        items: saleProducts,
        breadcrumbLabel: 'العروض والخصومات',
      }),
    [saleProducts]
  );

  return (
    <div suppressHydrationWarning className="cats-page-wrapper" dir={isRtl ? 'rtl' : 'ltr'}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(dealsJsonLd) }}
      />
      <Navbar lang={lang} onToggleLang={setLang} />

      <div className="cats-container">
        {/* Clean E-Commerce Deals Hero */}
        <section className="search-hero-banner">
          <div className="search-hero-top-row">
            <nav className="ecom-breadcrumbs" aria-label="Breadcrumb">
              <Link href={formatLangHref('/', lang)}>
                <FaHouse size={12} />
                <span>{isRtl ? 'الرئيسية' : 'Home'}</span>
              </Link>
              {isRtl ? <FaChevronLeft size={9} /> : <FaChevronRight size={9} />}
              <span className="current">{isRtl ? 'عروض خاصة وباقات التوفير' : 'Special Deals & Bundles'}</span>
            </nav>

            <div className="slim-meta-pills">
              <span className="meta-pill">
                <FaFire size={12} color="#ef4444" />
                <strong>{totalProductsCount}</strong>{' '}
                {isRtl ? 'عرض متاح' : 'Available Offers'}
              </span>
              {bundles.length > 0 && (
                <span className="meta-pill">
                  <FaBoxesStacked size={12} />
                  <strong>{bundles.length}</strong>{' '}
                  {isRtl ? 'باقات توفير' : 'Value Bundles'}
                </span>
              )}
            </div>
          </div>

          <div className="search-hero-title-group">
            <h1>
              {isRtl
                ? 'العروض الخاصة والتخفيضات الحصرية'
                : 'Exclusive Special Deals & Hardware Offers'}
            </h1>
            <p>
              {isRtl
                ? 'استفد من أقوى خصومات ترندلاين على أجهزة الكمبيوتر، الشبكات، كاميرات المراقبة، وباقات التوفير المتكاملة بضمان الوكيل الرسمي.'
                : 'Save on genuine computers, networking equipment, surveillance gear, and curated value bundles backed by official warranty.'}
            </p>
          </div>

          {/* Quick Category Filter Pills */}
          <div className="search-related-bar">
            <span className="rel-label">
              <FaTags size={11} color="#0057C2" />
              {isRtl ? 'تصفية حسب القسم:' : 'Filter by category:'}
            </span>
            <button
              type="button"
              className={`rel-chip ${selectedCategory === 'all' ? 'active' : ''}`}
              onClick={() => handleSelectCategory('all')}
            >
              {isRtl ? 'جميع العروض' : 'All Deals'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`rel-chip ${String(selectedCategory) === String(cat.id) ? 'active' : ''}`}
                onClick={() => handleSelectCategory(String(cat.id))}
              >
                {isRtl ? cat.name_ar || cat.name_en : cat.name_en || cat.name_ar}
              </button>
            ))}
          </div>
        </section>

        {/* Concise Visual Savings Bundles Section */}
        {bundles.length > 0 && selectedCategory === 'all' && (
          <section className="deals-bundles-showcase">
            <div className="deals-sec-header">
              <div className="title-group">
                <span className="accent-bar" />
                <h2>{isRtl ? 'باقات التوفير المتكاملة (Bundles)' : 'Value Hardware Bundles'}</h2>
              </div>
              <span className="sub-badge">
                {isRtl ? 'اضغط على أي باقة لعرض منتجاتها وتفاصيلها' : 'Click any bundle to view included items'}
              </span>
            </div>

            <div className="deals-bundles-grid">
              {bundles.map((b) => {
                const title = isRtl ? b.name_ar || b.name_en : b.name_en || b.name_ar;
                const price = Number(b.effective_bundle_price ?? b.bundle_price ?? 0);
                const origTotal = Number(b.computed_original_total ?? b.original_total_price ?? 0);
                const savings = Number(b.savings_amount ?? Math.max(0, origTotal - price));
                const bundleItems = Array.isArray(b.items) ? b.items : [];
                const visiblePhotos = bundleItems.slice(0, 3);
                const extraCount = Math.max(0, bundleItems.length - visiblePhotos.length);
                const bundleHref = formatLangHref(
                  `/bundles/${encodeURIComponent(b.slug || b.id)}`,
                  lang
                );

                const conciseItemsHint = bundleItems
                  .map((bi) =>
                    isRtl
                      ? bi.product?.name_ar || bi.product?.name_en
                      : bi.product?.name_en || bi.product?.name_ar
                  )
                  .filter(Boolean)
                  .join(' + ');

                return (
                  <article key={b.id} className="deal-bundle-card">
                    <Link href={bundleHref} className="bundle-card-link-area">
                      <div className="bundle-top-badges">
                        <span className="b-pill type-pill">
                          <FaBoxesStacked size={11} />
                          <span>
                            {isRtl
                              ? `${bundleItems.length} منتجات بالباقة`
                              : `${bundleItems.length} Items`}
                          </span>
                        </span>
                        {savings > 0 && (
                          <span className="b-pill save-pill">
                            {isRtl
                              ? `وفّر ${savings.toLocaleString()} ${currencyLabel}`
                              : `Save ${savings.toLocaleString()} ${currencyLabel}`}
                          </span>
                        )}
                      </div>

                      {/* Product Photos Strip */}
                      <div className="bundle-visual-photos-stage">
                        {visiblePhotos.length > 0 ? (
                          visiblePhotos.map((bi, idx) => {
                            const pName = isRtl
                              ? bi.product?.name_ar || bi.product?.name_en || ''
                              : bi.product?.name_en || bi.product?.name_ar || '';
                            return (
                              <div key={bi.id || idx} className="b-prod-photo-item" title={pName}>
                                {idx > 0 && <span className="b-plus-sign">+</span>}
                                <div className="b-photo-box">
                                  <img
                                    src={getItemThumb(bi.product)}
                                    alt={pName}
                                    loading="lazy"
                                    onError={(e) => {
                                      e.currentTarget.src = '/assets/placeholder-tech.png';
                                    }}
                                  />
                                  {Number(bi.quantity || 1) > 1 && (
                                    <span className="b-qty-tag">×{bi.quantity}</span>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="b-prod-photo-item">
                            <div className="b-photo-box">
                              <img
                                src={b.image_url || '/assets/placeholder-tech.png'}
                                alt={title}
                                loading="lazy"
                              />
                            </div>
                          </div>
                        )}

                        {extraCount > 0 && <span className="b-more-count">+{extraCount}</span>}
                      </div>

                      <div className="bundle-title-block">
                        <h3>{title}</h3>
                        {conciseItemsHint && (
                          <p className="b-items-names-hint">{conciseItemsHint}</p>
                        )}
                      </div>
                    </Link>

                    <div className="bundle-footer-bar">
                      <div className="b-price-block">
                        <strong>
                          {price.toLocaleString()} {currencyLabel}
                        </strong>
                        {origTotal > price && (
                          <span>
                            {origTotal.toLocaleString()} {currencyLabel}
                          </span>
                        )}
                      </div>

                      <div className="bundle-cta-group">
                        <Link href={bundleHref} className="btn-view-bundle">
                          <span>{isRtl ? 'تفاصيل الباقة' : 'View Bundle'}</span>
                          {isRtl ? <FaArrowLeft size={11} /> : <FaArrowRight size={11} />}
                        </Link>
                        <button
                          type="button"
                          className="btn-add-bundle-icon"
                          onClick={() => addToCart(b.id, 1, 'bundle', { lang, openDrawer: true })}
                          title={isRtl ? 'أضف الباقة للسلة' : 'Add Bundle to Cart'}
                          aria-label={isRtl ? 'أضف الباقة للسلة' : 'Add Bundle to Cart'}
                        >
                          <FaCartPlus size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Paginated Deals Toolbar + Products Grid */}
        <div ref={productsAnchorRef} className="products-toolbar" style={{ marginBottom: '18px' }}>
          <div className="toolbar-left">
            <span className="results-counter">
              {totalProductsCount > 0 ? (
                isRtl ? (
                  <>
                    {isFallbackFeatured ? 'منتجات مختارة — ' : ''}
                    عرض <strong>{startItemIndex}</strong> - <strong>{endItemIndex}</strong> من أصل{' '}
                    <strong>{totalProductsCount}</strong> {isFallbackFeatured ? 'منتج' : 'عرض'}{' '}
                    (صفحة {currentPage} من {totalPages})
                  </>
                ) : (
                  <>
                    Showing <strong>{startItemIndex}</strong> - <strong>{endItemIndex}</strong> of{' '}
                    <strong>{totalProductsCount}</strong> offers (Page {currentPage} of {totalPages})
                  </>
                )
              ) : isRtl ? (
                '0 عروض مطابقة'
              ) : (
                '0 matching offers'
              )}
            </span>
          </div>

          <div className="toolbar-right">
            <select
              className="sort-select"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
                syncDealsUrl(1, selectedCategory);
              }}
              aria-label={isRtl ? 'عدد العروض بالصفحة' : 'Offers per page'}
            >
              <option value={12}>{isRtl ? '12 / صفحة' : '12 / page'}</option>
              <option value={24}>{isRtl ? '24 / صفحة' : '24 / page'}</option>
              <option value={36}>{isRtl ? '36 / صفحة' : '36 / page'}</option>
            </select>

            <select
              className="sort-select"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setCurrentPage(1);
                syncDealsUrl(1, selectedCategory);
              }}
            >
              <option value="discount_desc">{isRtl ? 'الأعلى نسبة خصم' : 'Highest Discount'}</option>
              <option value="price_asc">{isRtl ? 'السعر: من الأقل للأعلى' : 'Price: Low to High'}</option>
              <option value="price_desc">{isRtl ? 'السعر: من الأعلى للأقل' : 'Price: High to Low'}</option>
              <option value="created_at_desc">{isRtl ? 'الأحدث إضافة' : 'Newest First'}</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="cats-loading-grid">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div className="skeleton-card" key={n} style={{ height: '350px' }} />
            ))}
          </div>
        ) : saleProducts.length === 0 ? (
          <div className="cats-empty-state">
            <div className="empty-icon">
              <FaBoxOpen />
            </div>
            <h3>{isRtl ? 'لا توجد عروض مطابقة لهذا القسم حالياً' : 'No offers in this category right now'}</h3>
            <button type="button" className="reset-cta" onClick={() => handleSelectCategory('all')}>
              {isRtl ? 'عرض جميع العروض' : 'View All Deals'}
            </button>
          </div>
        ) : (
          <>
            <div className="cat-products-grid" style={{ marginBottom: '22px' }}>
              {saleProducts.map((prod) => (
                <StoreProductCard
                  key={prod.id}
                  product={prod}
                  lang={lang}
                  onShareClick={handleShareShortLink}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                className="deals-pagination-bar"
                aria-label={isRtl ? 'تصفح صفحات العروض' : 'Deals Pagination'}
              >
                <div className="pag-info">
                  {isRtl ? (
                    <>
                      عرض العروض <strong>{startItemIndex}</strong> إلى{' '}
                      <strong>{endItemIndex}</strong> من إجمالي{' '}
                      <strong>{totalProductsCount}</strong> منتج
                    </>
                  ) : (
                    <>
                      Showing offers <strong>{startItemIndex}</strong> to{' '}
                      <strong>{endItemIndex}</strong> of{' '}
                      <strong>{totalProductsCount}</strong> products
                    </>
                  )}
                </div>

                <div className="pag-controls">
                  <button
                    type="button"
                    className="pag-nav-btn"
                    disabled={currentPage <= 1}
                    onClick={() => handlePageChange(currentPage - 1)}
                  >
                    {isRtl ? <FaChevronRight size={11} /> : <FaChevronLeft size={11} />}
                    <span>{isRtl ? 'السابق' : 'Prev'}</span>
                  </button>

                  {pageNumbers[0] > 1 && (
                    <>
                      <button
                        type="button"
                        className="pag-num-btn"
                        onClick={() => handlePageChange(1)}
                      >
                        1
                      </button>
                      {pageNumbers[0] > 2 && <span className="pag-dots">...</span>}
                    </>
                  )}

                  {pageNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`pag-num-btn ${num === currentPage ? 'active' : ''}`}
                      onClick={() => handlePageChange(num)}
                    >
                      {num}
                    </button>
                  ))}

                  {pageNumbers[pageNumbers.length - 1] < totalPages && (
                    <>
                      {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && (
                        <span className="pag-dots">...</span>
                      )}
                      <button
                        type="button"
                        className="pag-num-btn"
                        onClick={() => handlePageChange(totalPages)}
                      >
                        {totalPages}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    className="pag-nav-btn"
                    disabled={currentPage >= totalPages}
                    onClick={() => handlePageChange(currentPage + 1)}
                  >
                    <span>{isRtl ? 'التالي' : 'Next'}</span>
                    {isRtl ? <FaChevronLeft size={11} /> : <FaChevronRight size={11} />}
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </div>

      <Footer lang={lang} />
    </div>
  );
}

export default function DealsPage() {
  return (
    <Suspense fallback={<BrandLogoFallback />}>
      <DealsPageContent />
    </Suspense>
  );
}
