'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Navbar from '@/src/components/common/Navbar/Navbar';
import Footer from '@/src/components/common/Footer/Footer';
import StoreProductCard from '@/src/components/common/StoreProductCard/StoreProductCard';
import { BrandLogoFallback } from '@/src/components/common/GlobalBrandLoader/GlobalBrandLoader';
import { useToast } from '@/src/components/adminComponents';
import { getApiHost } from '@/src/utils/apiConfig';
import useTrendlineLang, { formatLangHref } from '@/src/hooks/useTrendlineLang';
import {
  FaHouse,
  FaChevronLeft,
  FaChevronRight,
  FaMagnifyingGlass,
  FaLayerGroup,
  FaBoxOpen,
  FaFilter,
  FaRotateLeft,
  FaGrip,
  FaList,
  FaTags,
  FaXmark,
  FaBolt,
} from 'react-icons/fa6';
import '../categories/CategoriesPage.scss';
import './SearchPage.scss';

function SearchPageContent() {
  const { lang, isRtl, setLang } = useTrendlineLang('ar');
  const currencyLabel = isRtl ? 'ج.م' : 'EGP';
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const initialQuery = searchParams?.get('q') ?? searchParams?.get('search') ?? '';
  const initialCategory = searchParams?.get('category') || 'all';
  const initialBrand = searchParams?.get('brand') || 'all';
  const initialPage = Math.max(1, Number(searchParams?.get('page')) || 1);

  const [inputText, setInputText] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [relatedSuggestions, setRelatedSuggestions] = useState([]);
  const [matchedCategories, setMatchedCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Pagination States
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(12);
  const [totalProductsCount, setTotalProductsCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Filter & Sort States
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedBrand, setSelectedBrand] = useState(initialBrand);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [sortBy, setSortBy] = useState('created_at_desc');
  const [viewMode, setViewMode] = useState('grid');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Sync URL query params when navigating from Navbar search
  useEffect(() => {
    const urlQ = searchParams?.get('q') ?? searchParams?.get('search');
    const urlCat = searchParams?.get('category');
    const urlBrand = searchParams?.get('brand');

    if (urlQ !== null) {
      setInputText(urlQ);
      setDebouncedQuery(urlQ);
      setCurrentPage(1);
    }
    if (urlCat !== null) {
      setSelectedCategory(urlCat);
      setCurrentPage(1);
    }
    if (urlBrand !== null) {
      setSelectedBrand(urlBrand);
      setCurrentPage(1);
    }
  }, [searchParams]);

  // Debounce live input refinement
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(inputText);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [inputText]);

  // Lock scroll when mobile filter drawer open
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    if (isMobileFilterOpen) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [isMobileFilterOpen]);

  // Fetch Categories & Brands once
  useEffect(() => {
    let isMounted = true;
    async function loadMeta() {
      try {
        const apiBase = getApiHost();
        const [catsRes, brandsRes] = await Promise.all([
          fetch(`${apiBase}/api/v1/catalog/categories?include_inactive=false`),
          fetch(`${apiBase}/api/v1/catalog/brands`),
        ]);
        const catsJson = await catsRes.json();
        const brandsJson = await brandsRes.json();

        if (!isMounted) return;
        if (catsJson?.success && Array.isArray(catsJson.data)) {
          setCategories(catsJson.data);
        }
        if (brandsJson?.success && Array.isArray(brandsJson.data)) {
          setBrands(brandsJson.data.filter((b) => b.is_active !== false));
        }
      } catch (_err) {
        // ignore metadata fetch error
      }
    }
    loadMeta();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch smart related suggestions & matched categories for current query
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function loadSuggestions() {
      try {
        const apiBase = getApiHost();
        const res = await fetch(
          `${apiBase}/api/v1/catalog/search-suggestions?q=${encodeURIComponent(debouncedQuery.trim())}&limit=4`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const json = await res.json();
        if (isMounted && json?.success) {
          setRelatedSuggestions(Array.isArray(json.suggestions) ? json.suggestions : []);
          setMatchedCategories(Array.isArray(json.categories) ? json.categories : []);
        }
      } catch (_err) {
        // ignore abort
      }
    }

    loadSuggestions();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [debouncedQuery]);

  // Fetch Paginated Search Results
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function fetchSearchResults() {
      setLoading(true);
      try {
        const apiBase = getApiHost();
        const qs = new URLSearchParams();
        qs.set('page', String(currentPage));
        qs.set('limit', String(pageSize));
        qs.set('is_active', 'true');
        qs.set('sort', sortBy);

        if (debouncedQuery.trim()) {
          qs.set('search', debouncedQuery.trim());
        }
        if (selectedCategory && selectedCategory !== 'all') {
          qs.set('category_id', String(selectedCategory));
        }
        if (selectedBrand && selectedBrand !== 'all') {
          qs.set('brand_id', String(selectedBrand));
        }
        if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
          qs.set('min_price', String(minPrice));
        }
        if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
          qs.set('max_price', String(maxPrice));
        }
        if (inStockOnly) {
          qs.set('in_stock_only', 'true');
        }
        if (onSaleOnly) {
          qs.set('on_sale_only', 'true');
        }

        const res = await fetch(`${apiBase}/api/v1/catalog/products?${qs.toString()}`, {
          signal: controller.signal,
        });
        const json = await res.json();

        if (!isMounted) return;
        if (json?.success) {
          setProducts(Array.isArray(json.data) ? json.data : []);
          setTotalProductsCount(Number(json.count || 0));
          setTotalPages(Math.max(1, Number(json.total_pages || 1)));
        } else {
          setProducts([]);
          setTotalProductsCount(0);
          setTotalPages(1);
        }
      } catch (err) {
        if (err?.name !== 'AbortError' && isMounted) {
          setProducts([]);
        }
      } finally {
        if (isMounted && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchSearchResults();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [
    currentPage,
    pageSize,
    debouncedQuery,
    selectedCategory,
    selectedBrand,
    minPrice,
    maxPrice,
    inStockOnly,
    onSaleOnly,
    sortBy,
  ]);

  const rootCategories = useMemo(
    () => categories.filter((c) => !c.parent_id),
    [categories]
  );

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedCategory && selectedCategory !== 'all') count += 1;
    if (selectedBrand && selectedBrand !== 'all') count += 1;
    if (inStockOnly) count += 1;
    if (onSaleOnly) count += 1;
    if (minPrice || maxPrice) count += 1;
    if (debouncedQuery.trim()) count += 1;
    return count;
  }, [selectedCategory, selectedBrand, inStockOnly, onSaleOnly, minPrice, maxPrice, debouncedQuery]);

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

  const handleHeroSubmit = (e) => {
    e.preventDefault();
    const clean = inputText.trim();
    setDebouncedQuery(clean);
    setCurrentPage(1);
    const nextUrl = clean
      ? formatLangHref(`/search?q=${encodeURIComponent(clean)}`, lang)
      : formatLangHref('/search', lang);
    router.replace(nextUrl, { scroll: false });
  };

  const applyKeywordChip = (kw) => {
    const clean = String(kw || '').trim();
    setInputText(clean);
    setDebouncedQuery(clean);
    setCurrentPage(1);
    router.replace(formatLangHref(`/search?q=${encodeURIComponent(clean)}`, lang), { scroll: false });
  };

  const handleFilterChange = (updater) => {
    updater();
    setCurrentPage(1);
  };

  const handleQuickPrice = (minVal, maxVal) => {
    setMinPrice(minVal !== null ? String(minVal) : '');
    setMaxPrice(maxVal !== null ? String(maxVal) : '');
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setInputText('');
    setDebouncedQuery('');
    setSelectedCategory('all');
    setSelectedBrand('all');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(false);
    setOnSaleOnly(false);
    setSortBy('created_at_desc');
    setCurrentPage(1);
    router.replace(formatLangHref('/search', lang), { scroll: false });
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 120, behavior: 'smooth' });
    }
  };

  const handleShareShortProductLink = (e, prod) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof window === 'undefined') return;
    const shortUrl = `${window.location.origin}/pd/${encodeURIComponent(prod.id)}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shortUrl);
      toast?.success?.(
        isRtl ? `تم نسخ الرابط القصير للمنتج: /pd/${prod.id}` : `Short link copied: /pd/${prod.id}`
      );
    }
  };

  const startItemIndex = totalProductsCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItemIndex = Math.min(totalProductsCount, currentPage * pageSize);

  return (
    <div suppressHydrationWarning className="cats-page-wrapper" dir={isRtl ? 'rtl' : 'ltr'}>
      <Navbar lang={lang} onToggleLang={setLang} />

      <div className="cats-container">
        {/* ================= SEARCH HERO BANNER ================= */}
        <section className="search-hero-banner">
          <div className="search-hero-top-row">
            <nav className="ecom-breadcrumbs" aria-label="Breadcrumb">
              <Link href={formatLangHref('/', lang)}>
                <FaHouse size={12} />
                <span>{isRtl ? 'الرئيسية' : 'Home'}</span>
              </Link>
              {isRtl ? <FaChevronLeft size={9} /> : <FaChevronRight size={9} />}
              <span className="current">{isRtl ? 'نتائج البحث' : 'Search Results'}</span>
            </nav>

            <div className="slim-meta-pills">
              <span className="meta-pill">
                <FaBoxOpen size={12} />
                <strong>{totalProductsCount}</strong>{' '}
                {isRtl ? 'نتيجة مطابقة' : 'Matching Results'}
              </span>
              <span className="meta-pill">
                <FaLayerGroup size={12} />
                <strong>{rootCategories.length}</strong>{' '}
                {isRtl ? 'أقسام' : 'Categories'}
              </span>
            </div>
          </div>

          <div className="search-hero-main-row">
            <div className="search-hero-title-group">
              <h1>
                {debouncedQuery.trim() ? (
                  <>
                    {isRtl ? 'نتائج البحث عن: ' : 'Search results for: '}
                    <span className="q-accent">&ldquo;{debouncedQuery.trim()}&rdquo;</span>
                  </>
                ) : (
                  isRtl ? 'البحث الشامل في منتجات ترند لاين' : 'Search All Trendline Products'
                )}
              </h1>
              <p>
                {isRtl
                  ? 'ابحث بالاسم العربي أو الإنجليزي، كود الصنف (SKU)، الماركة، أو القسم مع التصفية الفورية.'
                  : 'Search by product name, SKU code, brand, or category with instant filtering.'}
              </p>
            </div>

            <form className="search-hero-form" onSubmit={handleHeroSubmit} role="search">
              <div className="hero-input-box">
                <FaMagnifyingGlass className="hero-s-icon" />
                <input
                  type="text"
                  placeholder={
                    isRtl
                      ? 'اكتب اسم المنتج، الموديل، الماركة، أو SKU...'
                      : 'Type product name, model, brand, or SKU...'
                  }
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                />
                {inputText && (
                  <button
                    type="button"
                    className="hero-clear-btn"
                    onClick={() => {
                      setInputText('');
                      setDebouncedQuery('');
                      router.replace(formatLangHref('/search', lang), { scroll: false });
                    }}
                    aria-label={isRtl ? 'مسح' : 'Clear'}
                  >
                    <FaXmark size={12} />
                  </button>
                )}
              </div>
              <button type="submit" className="hero-submit-btn">
                <FaMagnifyingGlass size={14} />
                <span>{isRtl ? 'بحث الآن' : 'Search Now'}</span>
              </button>
            </form>
          </div>

          {/* Smart Related Suggestions & Matched Category Chips */}
          {(relatedSuggestions.length > 0 || matchedCategories.length > 0) && (
            <div className="search-related-bar">
              <span className="rel-label">
                <FaBolt size={11} color="#0057C2" />
                {debouncedQuery.trim()
                  ? (isRtl ? 'اقتراحات وأقسام مرتبطة:' : 'Related suggestions:')
                  : (isRtl ? 'عمليات بحث شائعة:' : 'Popular searches:')}
              </span>

              {matchedCategories.map((cat) => (
                <button
                  key={`cat-${cat.id}`}
                  type="button"
                  className={`rel-chip cat-rel-chip ${String(selectedCategory) === String(cat.id) ? 'active' : ''}`}
                  onClick={() =>
                    handleFilterChange(() =>
                      setSelectedCategory(
                        String(selectedCategory) === String(cat.id) ? 'all' : String(cat.id)
                      )
                    )
                  }
                >
                  <FaLayerGroup size={10} />
                  <span>{isRtl ? cat.name_ar || cat.name_en : cat.name_en || cat.name_ar}</span>
                </button>
              ))}

              {relatedSuggestions.slice(0, 5).map((sug, idx) => {
                const label = isRtl ? sug.text_ar || sug.text_en : sug.text_en || sug.text_ar;
                return (
                  <button
                    key={`sug-${label}-${idx}`}
                    type="button"
                    className="rel-chip"
                    onClick={() => applyKeywordChip(label)}
                  >
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Mobile Filter Backdrop */}
        <div
          className={`mobile-filter-backdrop ${isMobileFilterOpen ? 'active' : ''}`}
          onClick={() => setIsMobileFilterOpen(false)}
          aria-hidden="true"
        />

        {/* ================= MAIN WORKSPACE (FILTERS + RESULTS) ================= */}
        <div className="single-cat-workspace">
          {/* Sidebar Filters */}
          <aside className={`cat-filters-sidebar ${isMobileFilterOpen ? 'mobile-filter-open' : ''}`}>
            <div className="sidebar-head">
              <h4>
                <FaFilter color="#1d4ed8" />
                <span>{isRtl ? 'تصفية نتائج البحث' : 'Filter Search Results'}</span>
              </h4>
              <div className="sidebar-head-actions">
                <button type="button" className="reset-btn" onClick={handleResetFilters}>
                  <FaRotateLeft size={11} />
                  <span>{isRtl ? 'إعادة ضبط' : 'Reset'}</span>
                </button>
                <button
                  type="button"
                  className="mobile-close-filter-btn"
                  onClick={() => setIsMobileFilterOpen(false)}
                  aria-label={isRtl ? 'إغلاق الفلتر' : 'Close filters'}
                >
                  <FaXmark />
                </button>
              </div>
            </div>

            {/* 1. Category Tree Filter */}
            <div className="filter-group">
              <span className="fg-title">{isRtl ? 'الأقسام والتصنيفات' : 'Categories'}</span>
              <div className="sidebar-cat-tree">
                <div className="tree-root-item">
                  <button
                    type="button"
                    className={`tree-btn-row ${selectedCategory === 'all' ? 'active' : ''}`}
                    onClick={() => handleFilterChange(() => setSelectedCategory('all'))}
                  >
                    <span className="tree-lbl">
                      <span>{isRtl ? 'جميع الأقسام' : 'All Categories'}</span>
                    </span>
                  </button>
                </div>

                {rootCategories.map((root) => {
                  const isRootActive = String(selectedCategory) === String(root.id);
                  const subs = (root.subcategories || []).filter((s) => s.is_active !== false);

                  return (
                    <div className="tree-root-item" key={root.id}>
                      <button
                        type="button"
                        className={`tree-btn-row ${isRootActive ? 'active' : ''}`}
                        onClick={() => handleFilterChange(() => setSelectedCategory(String(root.id)))}
                      >
                        <span className="tree-lbl">
                          <span>{isRtl ? root.name_ar || root.name_en : root.name_en || root.name_ar}</span>
                        </span>
                      </button>

                      {subs.length > 0 && (
                        <div className="tree-sub-list">
                          {subs.map((sub) => {
                            const isSubSelected = String(selectedCategory) === String(sub.id);
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                className={`tree-sub-btn ${isSubSelected ? 'active' : ''}`}
                                onClick={() => handleFilterChange(() => setSelectedCategory(String(sub.id)))}
                              >
                                <span>{isRtl ? sub.name_ar || sub.name_en : sub.name_en || sub.name_ar}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Availability & Offers */}
            <div className="filter-group">
              <span className="fg-title">{isRtl ? 'حالة التوفر والعروض' : 'Availability & Offers'}</span>
              <div className="fg-options">
                <label className={`fg-check-row ${inStockOnly ? 'checked' : ''}`}>
                  <span className="label-left">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => handleFilterChange(() => setInStockOnly(e.target.checked))}
                    />
                    <span>{isRtl ? 'المتوفر في المخزون فقط' : 'In Stock Only'}</span>
                  </span>
                </label>
                <label className={`fg-check-row ${onSaleOnly ? 'checked' : ''}`}>
                  <span className="label-left">
                    <input
                      type="checkbox"
                      checked={onSaleOnly}
                      onChange={(e) => handleFilterChange(() => setOnSaleOnly(e.target.checked))}
                    />
                    <span>{isRtl ? 'العروض والخصومات فقط' : 'On Sale & Discounts Only'}</span>
                  </span>
                </label>
              </div>
            </div>

            {/* 3. Price Range */}
            <div className="filter-group">
              <span className="fg-title">{isRtl ? 'نطاق السعر (ج.م)' : `Price Range (${currencyLabel})`}</span>
              <div className="price-inputs-row">
                <input
                  type="number"
                  placeholder={isRtl ? 'من (الأقل)' : 'Min'}
                  value={minPrice}
                  onChange={(e) => handleFilterChange(() => setMinPrice(e.target.value))}
                />
                <input
                  type="number"
                  placeholder={isRtl ? 'إلى (الأعلى)' : 'Max'}
                  value={maxPrice}
                  onChange={(e) => handleFilterChange(() => setMaxPrice(e.target.value))}
                />
              </div>
              <div className="quick-price-presets">
                <button
                  type="button"
                  className={minPrice === '' && maxPrice === '2000' ? 'active' : ''}
                  onClick={() => handleQuickPrice(null, 2000)}
                >
                  {isRtl ? 'أقل من 2,000' : 'Under 2,000'}
                </button>
                <button
                  type="button"
                  className={minPrice === '2000' && maxPrice === '7000' ? 'active' : ''}
                  onClick={() => handleQuickPrice(2000, 7000)}
                >
                  2,000 - 7,000
                </button>
                <button
                  type="button"
                  className={minPrice === '7000' && maxPrice === '15000' ? 'active' : ''}
                  onClick={() => handleQuickPrice(7000, 15000)}
                >
                  7,000 - 15,000
                </button>
                <button
                  type="button"
                  className={minPrice === '15000' && maxPrice === '' ? 'active' : ''}
                  onClick={() => handleQuickPrice(15000, null)}
                >
                  {isRtl ? '+15,000 ج.م' : `+15,000 ${currencyLabel}`}
                </button>
              </div>
            </div>

            {/* 4. Brands Filter */}
            {brands.length > 0 && (
              <div className="filter-group">
                <span className="fg-title">
                  <FaTags size={12} color="#0057C2" />
                  <span>{isRtl ? 'العلامة التجارية' : 'Brand'}</span>
                </span>
                <div className="fg-options">
                  <label className={`fg-check-row ${selectedBrand === 'all' ? 'checked' : ''}`}>
                    <span className="label-left">
                      <input
                        type="radio"
                        name="search_brand_filter"
                        checked={selectedBrand === 'all'}
                        onChange={() => handleFilterChange(() => setSelectedBrand('all'))}
                      />
                      <span>{isRtl ? 'الكل' : 'All Brands'}</span>
                    </span>
                  </label>
                  {brands.map((b) => (
                    <label
                      className={`fg-check-row ${String(selectedBrand) === String(b.id) ? 'checked' : ''}`}
                      key={b.id}
                    >
                      <span className="label-left">
                        <input
                          type="radio"
                          name="search_brand_filter"
                          checked={String(selectedBrand) === String(b.id)}
                          onChange={() => handleFilterChange(() => setSelectedBrand(String(b.id)))}
                        />
                        <span>{isRtl ? b.name_ar || b.name_en : b.name_en || b.name_ar}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Mobile Filter Apply Bar */}
            <div className="mobile-filter-apply-bar">
              <button
                type="button"
                className="apply-filter-action-btn"
                onClick={() => setIsMobileFilterOpen(false)}
              >
                {isRtl
                  ? `تطبيق وعرض (${totalProductsCount} نتيجة)`
                  : `Apply & Show (${totalProductsCount} Results)`}
              </button>
            </div>
          </aside>

          {/* Main Results Column */}
          <div className="cat-products-main">
            {/* Toolbar */}
            <div className="cat-toolbar">
              <div className="results-summary">
                <button
                  type="button"
                  className="mobile-filter-toggle-btn"
                  onClick={() => setIsMobileFilterOpen(true)}
                  aria-label={isRtl ? 'تصفية النتائج' : 'Open filters'}
                >
                  <FaFilter size={12} />
                  <span>{isRtl ? 'تصفية النتائج' : 'Filters'}</span>
                  {activeFiltersCount > 0 && (
                    <span className="filter-badge">{activeFiltersCount}</span>
                  )}
                </button>

                <span>
                  {totalProductsCount > 0 ? (
                    isRtl ? (
                      <>
                        عرض <strong>{startItemIndex}</strong> - <strong>{endItemIndex}</strong> من أصل{' '}
                        <strong>{totalProductsCount}</strong> نتيجة
                      </>
                    ) : (
                      <>
                        Showing <strong>{startItemIndex}</strong> - <strong>{endItemIndex}</strong> of{' '}
                        <strong>{totalProductsCount}</strong> results
                      </>
                    )
                  ) : isRtl ? (
                    '0 نتيجة مطابقة'
                  ) : (
                    '0 matching results'
                  )}
                </span>

                {debouncedQuery.trim() && (
                  <span
                    className="active-filter-tag"
                    onClick={() => {
                      setInputText('');
                      setDebouncedQuery('');
                      router.replace(formatLangHref('/search', lang), { scroll: false });
                    }}
                  >
                    <span>
                      {isRtl ? `بحث: ${debouncedQuery.trim()}` : `Search: ${debouncedQuery.trim()}`}
                    </span>
                    <FaXmark size={11} />
                  </span>
                )}

                {selectedCategory !== 'all' && (
                  <span
                    className="active-filter-tag"
                    onClick={() => handleFilterChange(() => setSelectedCategory('all'))}
                  >
                    <span>{isRtl ? 'القسم المحدد' : 'Selected Category'}</span>
                    <FaXmark size={11} />
                  </span>
                )}

                {selectedBrand !== 'all' && (
                  <span
                    className="active-filter-tag"
                    onClick={() => handleFilterChange(() => setSelectedBrand('all'))}
                  >
                    <span>
                      {isRtl ? 'الماركة: ' : 'Brand: '}
                      {(() => {
                        const bObj = brands.find((b) => String(b.id) === String(selectedBrand));
                        return bObj
                          ? (isRtl ? bObj.name_ar || bObj.name_en : bObj.name_en || bObj.name_ar)
                          : selectedBrand;
                      })()}
                    </span>
                    <FaXmark size={11} />
                  </span>
                )}

                {(minPrice || maxPrice) && (
                  <span
                    className="active-filter-tag"
                    onClick={() => handleQuickPrice(null, null)}
                  >
                    <span>
                      {isRtl
                        ? `السعر: ${minPrice || 0} - ${maxPrice || '∞'} ج.م`
                        : `Price: ${minPrice || 0} - ${maxPrice || '∞'} ${currencyLabel}`}
                    </span>
                    <FaXmark size={11} />
                  </span>
                )}
              </div>

              <div className="toolbar-controls">
                <select
                  className="sort-select"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  aria-label={isRtl ? 'عدد النتائج بالصفحة' : 'Results per page'}
                >
                  <option value={12}>{isRtl ? '12 / صفحة' : '12 / page'}</option>
                  <option value={24}>{isRtl ? '24 / صفحة' : '24 / page'}</option>
                  <option value={48}>{isRtl ? '48 / صفحة' : '48 / page'}</option>
                </select>

                <select
                  className="sort-select"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="created_at_desc">{isRtl ? 'الترتيب: الأحدث أولاً' : 'Sort: Newest'}</option>
                  <option value="price_asc">{isRtl ? 'السعر: من الأقل للأعلى' : 'Price: Low to High'}</option>
                  <option value="price_desc">{isRtl ? 'السعر: من الأعلى للأقل' : 'Price: High to Low'}</option>
                  <option value="discount_desc">{isRtl ? 'الأعلى خصماً وتوفيراً' : 'Highest Discount'}</option>
                  <option value="rating">{isRtl ? 'الأعلى تقييماً' : 'Top Rated'}</option>
                </select>

                <div className="view-mode-btns">
                  <button
                    type="button"
                    className={viewMode === 'grid' ? 'active' : ''}
                    onClick={() => setViewMode('grid')}
                    title={isRtl ? 'عرض شبكي' : 'Grid View'}
                  >
                    <FaGrip />
                  </button>
                  <button
                    type="button"
                    className={viewMode === 'list' ? 'active' : ''}
                    onClick={() => setViewMode('list')}
                    title={isRtl ? 'عرض قائمة' : 'List View'}
                  >
                    <FaList />
                  </button>
                </div>
              </div>
            </div>

            {/* Products Grid / Empty / Skeleton */}
            {loading ? (
              <div className="cats-loading-grid">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div className="skeleton-card" key={n} style={{ height: '350px' }} />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="empty-cat-state">
                <div className="empty-icon">
                  <FaMagnifyingGlass />
                </div>
                <h3>
                  {debouncedQuery.trim()
                    ? isRtl
                      ? `لم نعثر على نتائج مطابقة لـ "${debouncedQuery.trim()}"`
                      : `No results found for "${debouncedQuery.trim()}"`
                    : isRtl
                    ? 'لا توجد منتجات مطابقة للفلاتر المحددة'
                    : 'No products match the selected filters'}
                </h3>
                <p>
                  {isRtl
                    ? 'تأكد من كتابة اسم المنتج أو كود SKU بشكل صحيح، أو جرّب البحث بكلمات أعم أو إعادة ضبط الفلاتر.'
                    : 'Check spelling, try broader keywords, or reset active filters.'}
                </p>
                <button type="button" className="clear-filters-btn" onClick={handleResetFilters}>
                  {isRtl ? 'عرض كل المنتجات وإعادة ضبط الفلاتر' : 'Show All Products & Reset'}
                </button>
              </div>
            ) : (
              <>
                <div className={`cat-products-grid ${viewMode === 'list' ? 'list-view' : ''}`}>
                  {products.map((prod) => (
                    <StoreProductCard
                      key={prod.id}
                      product={prod}
                      lang={lang}
                      onShareClick={handleShareShortProductLink}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <nav
                    className="ecom-pagination-bar"
                    aria-label={isRtl ? 'تصفح صفحات البحث' : 'Search Pagination'}
                  >
                    <div className="pag-info">
                      {isRtl ? (
                        <>
                          عرض النتائج <strong>{startItemIndex}</strong> إلى{' '}
                          <strong>{endItemIndex}</strong> من إجمالي{' '}
                          <strong>{totalProductsCount}</strong> منتج
                        </>
                      ) : (
                        <>
                          Showing results <strong>{startItemIndex}</strong> to{' '}
                          <strong>{endItemIndex}</strong> of{' '}
                          <strong>{totalProductsCount}</strong>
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
        </div>
      </div>

      <Footer lang={lang} />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<BrandLogoFallback />}>
      <SearchPageContent />
    </Suspense>
  );
}
