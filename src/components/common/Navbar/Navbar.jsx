'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useCart } from '@/src/context/CartContext';
import { getApiHost } from '@/src/utils/apiConfig';
import { getInitialLang, setAppLang, formatLangHref } from '@/src/hooks/useTrendlineLang';
import './Navbar.scss';

const RECENT_SEARCHES_KEY = 'trendline_recent_searches_v1';

function extractPrimaryThumb(prod) {
  if (Array.isArray(prod?.images) && prod.images.length > 0) {
    const primary = prod.images.find((i) => i?.is_primary) || prod.images[0];
    const url = typeof primary === 'string' ? primary : primary?.image_url || primary?.url || '';
    if (url) return url;
  }
  if (prod?.primary_image) return prod.primary_image;
  return '/assets/placeholder-tech.png';
}

function highlightMatch(text, query) {
  const str = String(text || '');
  const q = String(query || '').trim();
  if (!q || !str) return str;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = str.split(new RegExp(`(${escaped})`, 'gi'));
  if (parts.length <= 1) return str;
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={idx} className="search-hl-mark">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export default function Navbar({ lang = 'ar', onToggleLang }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, status } = useSession();

  const [currentLang, setCurrentLang] = useState(lang || 'ar');
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [categoriesDropdownOpen, setCategoriesDropdownOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [mobileSearchDropdownOpen, setMobileSearchDropdownOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchPayload, setSearchPayload] = useState({
    query: '',
    total_products: 0,
    suggestions: [],
    categories: [],
    brands: [],
    products: [],
  });
  const [recentSearches, setRecentSearches] = useState([]);

  const { cart, openCart } = useCart();
  const cartCount = cart?.items_count || 0;

  const dropdownRef = useRef(null);
  const desktopSearchRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const initialDefaultPayloadRef = useRef(null);

  useEffect(() => {
    if (lang && (lang === 'ar' || lang === 'en')) {
      setCurrentLang(lang);
    }
  }, [lang]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const initial = getInitialLang();
    if (initial === 'ar' || initial === 'en') {
      setCurrentLang(initial);
    }

    const handleLangSync = (e) => {
      const next = e?.detail || getInitialLang() || 'ar';
      if (next === 'ar' || next === 'en') {
        setCurrentLang(next);
      }
    };

    window.addEventListener('trendline_lang_changed', handleLangSync);
    window.addEventListener('storage', handleLangSync);
    return () => {
      window.removeEventListener('trendline_lang_changed', handleLangSync);
      window.removeEventListener('storage', handleLangSync);
    };
  }, []);

  // Detect if Admin is logged in (NextAuth session, JWT cookie, or localStorage token)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hasTokenCookie = document.cookie
      .split('; ')
      .some(
        (row) =>
          (row.startsWith('token=') && row.split('=')[1] && row.split('=')[1] !== 'null') ||
          (row.startsWith('trendline_token=') && row.split('=')[1] && row.split('=')[1] !== 'null') ||
          row.startsWith('next-auth.session-token=') ||
          row.startsWith('__Secure-next-auth.session-token=')
      );
    const localToken = localStorage.getItem('trendline_admin_token');
    const localUser = localStorage.getItem('trendline_admin_user');
    const hasValidLocal =
      (localToken && localToken !== 'undefined' && localToken !== 'null') ||
      (localUser && localUser !== 'undefined' && localUser !== 'null');

    setIsAdminLoggedIn(status === 'authenticated' || Boolean(session?.user) || hasTokenCookie || Boolean(hasValidLocal));
  }, [status, session, pathname]);

  const handleToggleLanguage = () => {
    const nextLang = currentLang === 'ar' ? 'en' : 'ar';
    setCurrentLang(nextLang);
    setAppLang(nextLang);
    if (typeof onToggleLang === 'function') {
      onToggleLang(nextLang);
    }
  };

  // Prevent background scroll when mobile drawer is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (mobileMenuOpen) {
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
  }, [mobileMenuOpen]);

  // Close dropdowns on route navigation & sync search query from URL if on /search or /products
  useEffect(() => {
    setMobileMenuOpen(false);
    setCategoriesDropdownOpen(false);
    setSearchDropdownOpen(false);
    setMobileSearchDropdownOpen(false);
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const urlQ = sp.get('q') ?? sp.get('search');
      if (urlQ !== null && (pathname === '/search' || pathname === '/products')) {
        setSearchQuery(urlQ);
      }
    }
  }, [pathname]);

  // Load recent searches from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]');
      if (Array.isArray(saved)) {
        setRecentSearches(saved.slice(0, 6));
      }
    } catch (_e) {
      setRecentSearches([]);
    }
  }, []);

  const saveRecentSearch = useCallback((term) => {
    const clean = String(term || '').trim();
    if (!clean || typeof window === 'undefined') return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch (_e) {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const removeRecentSearch = (e, term) => {
    e.preventDefault();
    e.stopPropagation();
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch (_e) {
        // ignore
      }
      return next;
    });
  };

  const clearAllRecentSearches = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch (_e) {
      // ignore
    }
  };

  // Handle scroll effect for glassmorphism elevation
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Fetch categories for the dynamic dropdown
  useEffect(() => {
    let isMounted = true;
    const fetchCategories = async () => {
      try {
        const apiHost = getApiHost();
        const res = await fetch(`${apiHost}/api/v1/catalog/categories/tree`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data) && isMounted) {
            setCategories(json.data);
          }
        }
      } catch (_err) {
        // Fallback default categories if offline or server loading
        if (isMounted) {
          setCategories([
            { id: 1, name_ar: 'أجهزة الشبكات والواي فاي', name_en: 'Networking & WiFi', slug: 'networking' },
            { id: 2, name_ar: 'أنظمة الأمان والمراقبة', name_en: 'Security & Surveillance', slug: 'surveillance' },
            { id: 3, name_ar: 'إكسسوارات كمبيوتر ولابتوب', name_en: 'Computer Accessories', slug: 'accessories' },
            { id: 4, name_ar: 'راوترات ومقويات إشارة', name_en: 'Routers & Extenders', slug: 'routers' },
          ]);
        }
      }
    };

    fetchCategories();
    return () => { isMounted = false; };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setCategoriesDropdownOpen(false);
      }
      if (desktopSearchRef.current && !desktopSearchRef.current.contains(e.target)) {
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch live search suggestions & preliminary product results (debounced + AbortController)
  useEffect(() => {
    if (!searchDropdownOpen && !mobileSearchDropdownOpen) return undefined;

    const trimmed = searchQuery.trim();

    // Instant restore cached empty-query payload if available
    if (!trimmed && initialDefaultPayloadRef.current) {
      setSearchPayload(initialDefaultPayloadRef.current);
      setSearchLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setSearchLoading(true);

    const timer = setTimeout(
      async () => {
        try {
          const apiHost = getApiHost();
          const res = await fetch(
            `${apiHost}/api/v1/catalog/search-suggestions?q=${encodeURIComponent(trimmed)}&limit=6`,
            { signal: controller.signal }
          );
          if (!res.ok) throw new Error('Search suggestions failed');
          const json = await res.json();
          if (json?.success) {
            const nextPayload = {
              query: json.query || trimmed,
              total_products: Number(json.total_products || 0),
              suggestions: Array.isArray(json.suggestions) ? json.suggestions : [],
              categories: Array.isArray(json.categories) ? json.categories : [],
              brands: Array.isArray(json.brands) ? json.brands : [],
              products: Array.isArray(json.products) ? json.products : [],
            };
            if (!trimmed) {
              initialDefaultPayloadRef.current = nextPayload;
            }
            setSearchPayload(nextPayload);
          }
        } catch (err) {
          if (err?.name !== 'AbortError') {
            setSearchPayload((prev) => ({ ...prev, query: trimmed }));
          }
        } finally {
          if (!controller.signal.aborted) {
            setSearchLoading(false);
          }
        }
      },
      trimmed ? 200 : 0
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, searchDropdownOpen, mobileSearchDropdownOpen]);

  // Navigate to dedicated Search Page (/search)
  const navigateToSearchPage = useCallback(
    (rawTerm) => {
      const clean = String(rawTerm !== undefined ? rawTerm : searchQuery).trim();
      setSearchDropdownOpen(false);
      setMobileSearchDropdownOpen(false);
      setMobileMenuOpen(false);
      if (clean) {
        saveRecentSearch(clean);
        router.push(formatLangHref(`/search?q=${encodeURIComponent(clean)}`, currentLang));
      } else {
        router.push(formatLangHref('/search', currentLang));
      }
    },
    [searchQuery, currentLang, router, saveRecentSearch]
  );

  // Handle Search Submission
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    navigateToSearchPage(searchQuery);
  };

  // Smooth scroll to Home #contact-section (or navigate to /#contact-section from inner pages)
  const handleContactNavClick = useCallback(
    (e) => {
      setMobileMenuOpen(false);
      setCategoriesDropdownOpen(false);
      setSearchDropdownOpen(false);
      setMobileSearchDropdownOpen(false);

      if (pathname === '/') {
        e.preventDefault();
        if (typeof window !== 'undefined') {
          const contactEl = document.getElementById('contact-section');
          if (contactEl) {
            const y = contactEl.getBoundingClientRect().top + window.scrollY - 105;
            window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
            window.history.replaceState(null, '', formatLangHref('/#contact-section', currentLang));
          }
        }
      } else if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem('tl_scroll_to_contact', '1');
        } catch (_err) {
          // ignore
        }
      }
    },
    [pathname, currentLang]
  );

  const isRtl = currentLang === 'ar';
  const currencyLabel = isRtl ? 'ج.م' : 'EGP';

  const renderLiveSearchDropdown = (isMobileDrawer = false) => {
    const trimmed = searchQuery.trim();
    const hasQuery = trimmed.length > 0;
    const productsList = searchPayload.products || [];
    const suggestionsList = searchPayload.suggestions || [];
    const matchedCats = searchPayload.categories || [];
    const matchedBrands = searchPayload.brands || [];
    const totalCount = Number(searchPayload.total_products || 0);

    const allResultsHref = hasQuery
      ? formatLangHref(`/search?q=${encodeURIComponent(trimmed)}`, currentLang)
      : formatLangHref('/search', currentLang);

    return (
      <div
        className={`nav-live-search-dropdown ${isMobileDrawer ? 'in-mobile-drawer' : ''}`}
        role="listbox"
        aria-label={isRtl ? 'اقتراحات ونتائج البحث الأولية' : 'Search suggestions and preliminary results'}
      >
        <div className="search-dd-scroll-body">
          {/* 1. Recent Searches (shown when input is empty and user has history) */}
          {!hasQuery && recentSearches.length > 0 && (
            <div className="search-dd-section">
              <div className="search-dd-sec-header">
                <span className="sec-title">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                  {isRtl ? 'عمليات البحث الأخيرة' : 'Recent Searches'}
                </span>
                <button type="button" className="clear-recent-btn" onClick={clearAllRecentSearches}>
                  {isRtl ? 'مسح السجل' : 'Clear'}
                </button>
              </div>
              <div className="recent-chips-wrap">
                {recentSearches.map((term) => (
                  <div key={term} className="recent-search-chip">
                    <button
                      type="button"
                      className="recent-chip-main"
                      onClick={() => {
                        setSearchQuery(term);
                        navigateToSearchPage(term);
                      }}
                    >
                      <span>{term}</span>
                    </button>
                    <button
                      type="button"
                      className="recent-chip-del"
                      onClick={(e) => removeRecentSearch(e, term)}
                      aria-label={isRtl ? 'حذف' : 'Remove'}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. Autocomplete Keyword Suggestions & Quick Category/Brand Chips */}
          {(suggestionsList.length > 0 || (hasQuery && (matchedCats.length > 0 || matchedBrands.length > 0))) && (
            <div className="search-dd-section">
              <div className="search-dd-sec-header">
                <span className="sec-title">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                  </svg>
                  {hasQuery
                    ? (isRtl ? 'اقتراحات البحث الذكية' : 'Smart Suggestions')
                    : (isRtl ? 'اقتراحات وكلمات شائعة' : 'Popular Suggestions')}
                </span>
              </div>

              {hasQuery ? (
                <div className="autocomplete-list">
                  {suggestionsList.slice(0, 5).map((sug, idx) => {
                    const label = isRtl ? sug.text_ar || sug.text_en : sug.text_en || sug.text_ar;
                    const typeBadge =
                      sug.type === 'category'
                        ? isRtl ? 'قسم' : 'Category'
                        : sug.type === 'brand'
                          ? isRtl ? 'ماركة' : 'Brand'
                          : sug.type === 'tag'
                            ? isRtl ? 'وسم' : 'Tag'
                            : null;

                    return (
                      <div key={`${label}-${idx}`} className="autocomplete-row">
                        <button
                          type="button"
                          className="autocomplete-main-btn"
                          onClick={() => {
                            if (sug.type === 'category' && sug.id) {
                              setSearchDropdownOpen(false);
                              setMobileSearchDropdownOpen(false);
                              setMobileMenuOpen(false);
                              router.push(
                                formatLangHref(
                                  `/categories/${encodeURIComponent(sug.id)}/${encodeURIComponent(sug.slug || sug.id)}`,
                                  currentLang
                                )
                              );
                            } else {
                              setSearchQuery(label);
                              navigateToSearchPage(label);
                            }
                          }}
                        >
                          <svg className="ac-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="11" cy="11" r="8"></circle>
                            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                          </svg>
                          <span className="ac-text">{highlightMatch(label, trimmed)}</span>
                          {typeBadge && <span className={`ac-badge type-${sug.type}`}>{typeBadge}</span>}
                        </button>
                        <button
                          type="button"
                          className="ac-fill-btn"
                          title={isRtl ? 'وضع في خانة البحث' : 'Fill search box'}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSearchQuery(label);
                          }}
                        >
                          ↖
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="quick-suggest-pills">
                  {suggestionsList.slice(0, 6).map((sug, idx) => {
                    const label = isRtl ? sug.text_ar || sug.text_en : sug.text_en || sug.text_ar;
                    return (
                      <button
                        key={`${label}-${idx}`}
                        type="button"
                        className="quick-sug-pill"
                        onClick={() => {
                          setSearchQuery(label);
                          navigateToSearchPage(label);
                        }}
                      >
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. Preliminary Product Search Results */}
          <div className="search-dd-section products-preview-section">
            <div className="search-dd-sec-header">
              <span className="sec-title">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="7" height="7" x="3" y="3" rx="1"></rect>
                  <rect width="7" height="7" x="14" y="3" rx="1"></rect>
                  <rect width="7" height="7" x="14" y="14" rx="1"></rect>
                  <rect width="7" height="7" x="3" y="14" rx="1"></rect>
                </svg>
                {hasQuery
                  ? (isRtl ? 'نتائج البحث الأولية' : 'Preliminary Results')
                  : (isRtl ? 'منتجات مقترحة لك' : 'Suggested Products')}
              </span>
              {hasQuery && !searchLoading && (
                <span className="sec-count-badge">
                  {totalCount} {isRtl ? 'نتيجة' : 'found'}
                </span>
              )}
            </div>

            {searchLoading && productsList.length === 0 ? (
              <div className="search-dd-loading">
                <span className="dd-spinner" />
                <span>{isRtl ? 'جاري البحث الفوري في الكتالوج...' : 'Searching catalog...'}</span>
              </div>
            ) : productsList.length > 0 ? (
              <div className="prelim-products-list">
                {productsList.map((prod) => {
                  const title = isRtl
                    ? prod.name_ar || prod.name_en || 'منتج'
                    : prod.name_en || prod.name_ar || 'Product';
                  const brandName = isRtl
                    ? prod.brand?.name_ar || prod.brand?.name_en
                    : prod.brand?.name_en || prod.brand?.name_ar;
                  const catName = isRtl
                    ? prod.categories?.[0]?.name_ar || prod.categories?.[0]?.name_en
                    : prod.categories?.[0]?.name_en || prod.categories?.[0]?.name_ar;
                  const salePrice = Number(prod.sale_price || prod.original_price || 0);
                  const origPrice = Number(prod.original_price || 0);
                  const hasDiscount = salePrice > 0 && origPrice > salePrice;
                  const availStock = Math.max(
                    0,
                    Number(prod.stock_quantity ?? 10) - Number(prod.reserved_stock ?? 0)
                  );
                  const prodHref = formatLangHref(
                    `/pd/${encodeURIComponent(prod.id)}/${encodeURIComponent(prod.slug || prod.id)}`,
                    currentLang
                  );

                  return (
                    <Link
                      key={prod.id}
                      href={prodHref}
                      className="prelim-product-row"
                      onClick={() => {
                        if (hasQuery) saveRecentSearch(trimmed);
                        setSearchDropdownOpen(false);
                        setMobileSearchDropdownOpen(false);
                        setMobileMenuOpen(false);
                      }}
                    >
                      <div className="prelim-thumb">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={extractPrimaryThumb(prod)}
                          alt={title}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/assets/placeholder-tech.png';
                          }}
                        />
                      </div>

                      <div className="prelim-info">
                        <div className="prelim-title">{highlightMatch(title, trimmed)}</div>
                        <div className="prelim-meta">
                          {(brandName || catName) && (
                            <span className="meta-cat">{brandName || catName}</span>
                          )}
                          {prod.sku && (
                            <span className="meta-sku" dir="ltr">
                              {highlightMatch(prod.sku, trimmed)}
                            </span>
                          )}
                          <span className={`meta-stock ${availStock > 0 ? 'in' : 'out'}`}>
                            {availStock > 0
                              ? (isRtl ? 'متوفر' : 'In stock')
                              : (isRtl ? 'نفد' : 'Out')}
                          </span>
                        </div>
                      </div>

                      <div className="prelim-price-col">
                        <strong className="p-sale">
                          {salePrice.toLocaleString('en-US')} <small>{currencyLabel}</small>
                        </strong>
                        {hasDiscount && (
                          <span className="p-orig">
                            {origPrice.toLocaleString('en-US')} {currencyLabel}
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="search-dd-empty">
                <p>
                  {isRtl
                    ? `لا توجد نتائج أولية مطابقة لـ "${trimmed}"`
                    : `No preliminary matches found for "${trimmed}"`}
                </p>
                <span>
                  {isRtl
                    ? 'جرّب البحث بكلمة أخرى أو افتح صفحة البحث لاستعراض جميع الفلاتر والأقسام.'
                    : 'Try another keyword or open the search page to browse all filters.'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 4. Pinned Bottom Button: View All Results (/search) */}
        <div className="search-dd-footer">
          <Link
            href={allResultsHref}
            className="btn-view-all-search-results"
            onClick={() => {
              if (hasQuery) saveRecentSearch(trimmed);
              setSearchDropdownOpen(false);
              setMobileSearchDropdownOpen(false);
              setMobileMenuOpen(false);
            }}
          >
            <span className="btn-all-label">
              {hasQuery
                ? isRtl
                  ? `كل النتائج لـ "${trimmed}" (${totalCount})`
                  : `All Results for "${trimmed}" (${totalCount})`
                : isRtl
                  ? 'كل النتائج — الانتقال إلى صفحة البحث المتقدم'
                  : 'All Results — Go to Search Page'}
            </span>
            <span className="btn-all-arrow">{isRtl ? '←' : '→'}</span>
          </Link>
        </div>
      </div>
    );
  };

  return (
    <header
      suppressHydrationWarning
      className={`trendline-navbar-wrapper ${isScrolled ? 'scrolled' : ''}`}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* ---------------- Upper Bar ---------------- */}
      <div className="navbar-upper-bar" suppressHydrationWarning>
        {/* Brand Logo Area */}
        <div className="nav-brand-area">
          <Link href={formatLangHref('/', currentLang)} className="brand-logo-link" aria-label="TrendLine Home">
            <Image
              src="/assets/logo.png"
              alt="TrendLine"
              width={180}
              height={50}
              priority
              className="brand-logo-img"
            />
          </Link>
        </div>

        {/* Central Search Box (Pill Shape + Live Suggestions Dropdown) */}
        <div className="nav-search-container" ref={desktopSearchRef}>
          <form className="search-form" onSubmit={handleSearchSubmit} role="search">
            <input
              type="text"
              className="search-input"
              placeholder={isRtl ? 'ابحث عن منتجات، ماركات، أكواد SKU، أو أقسام...' : 'Search products, brands, SKU, or categories...'}
              value={searchQuery}
              autoComplete="off"
              onFocus={() => setSearchDropdownOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!searchDropdownOpen) setSearchDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearchDropdownOpen(false);
                }
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setSearchQuery('');
                  setSearchDropdownOpen(true);
                }}
                aria-label={isRtl ? 'مسح البحث' : 'Clear search'}
              >
                ×
              </button>
            )}
            <button type="submit" className="search-icon-btn" aria-label="Search">
              {searchLoading && searchDropdownOpen ? (
                <span className="input-mini-spinner" />
              ) : (
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
              )}
            </button>
          </form>

          {searchDropdownOpen && renderLiveSearchDropdown(false)}
        </div>

        {/* User Actions & Cart */}
        <div className="nav-user-actions">
          {/* Language Switcher Button */}
          <button
            type="button"
            className="user-link-item lang-switch-btn"
            onClick={handleToggleLanguage}
            title={isRtl ? 'Switch to English' : 'التبديل إلى العربية'}
          >
            <span className="link-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="2" y1="12" x2="22" y2="12"></line>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
              </svg>
            </span>
            <span>{isRtl ? 'English' : 'العربية'}</span>
          </button>

          {/* Conditional Action: Dashboard (if Admin Logged In) OR Contact Us */}
          {isAdminLoggedIn ? (
            <Link href="/admin" className="user-link-item admin-dashboard-btn">
              <span className="link-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" rx="1"></rect>
                  <rect x="14" y="3" width="7" height="7" rx="1"></rect>
                  <rect x="14" y="14" width="7" height="7" rx="1"></rect>
                  <rect x="3" y="14" width="7" height="7" rx="1"></rect>
                </svg>
              </span>
              <span>{isRtl ? 'لوحة التحكم' : 'Dashboard'}</span>
            </Link>
          ) : (
            <Link
              href={formatLangHref('/#contact-section', currentLang)}
              scroll={false}
              onClick={handleContactNavClick}
              className="user-link-item contact-us-btn"
            >
              <span className="link-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                </svg>
              </span>
              <span>{isRtl ? 'تواصل معنا' : 'Contact Us'}</span>
            </Link>
          )}

          {/* Shopping Cart Icon with Badge */}
          <button
            type="button"
            onClick={openCart}
            className="cart-btn-wrapper"
            aria-label={isRtl ? 'سلة المشتريات' : 'Shopping Cart'}
            title={isRtl ? 'سلة المشتريات' : 'Shopping Cart'}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
            <span className="cart-badge">{cartCount}</span>
          </button>

          {/* Mobile Menu Toggle Button */}
          <button
            className={`mobile-menu-toggle ${mobileMenuOpen ? 'is-active' : ''}`}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              {mobileMenuOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </>
              ) : (
                <>
                  <line x1="3" y1="12" x2="21" y2="12"></line>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <line x1="3" y1="18" x2="21" y2="18"></line>
                </>
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Drawer Glassmorphic Backdrop */}
      <div
        className={`mobile-menu-backdrop ${mobileMenuOpen ? 'active' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
        aria-hidden="true"
      />

      {/* ---------------- Lower Bar / Mobile Drawer ---------------- */}
      <nav className={`navbar-lower-bar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="lower-nav-content">
          {/* Mobile Search inside Drawer */}
          <div className="mobile-drawer-search">
            <form
              className="drawer-search-form"
              onSubmit={(e) => {
                handleSearchSubmit(e);
              }}
            >
              <input
                ref={mobileSearchInputRef}
                type="text"
                className="drawer-search-input"
                placeholder={isRtl ? 'ابحث عن منتجات، ماركات، فئات...' : 'Search for products, brands...'}
                value={searchQuery}
                autoComplete="off"
                onFocus={() => setMobileSearchDropdownOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!mobileSearchDropdownOpen) setMobileSearchDropdownOpen(true);
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="drawer-search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  aria-label={isRtl ? 'مسح' : 'Clear'}
                >
                  ×
                </button>
              )}
              <button type="submit" className="drawer-search-btn" aria-label="Search">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
              </button>
            </form>

            {mobileSearchDropdownOpen && renderLiveSearchDropdown(true)}
          </div>

          <ul className="nav-links-list">
            {/* الرئيسية (Active on root) */}
            <li className={`nav-link-item ${pathname === '/' ? 'active' : ''}`}>
              <Link
                href={formatLangHref('/', currentLang)}
                className="nav-anchor"
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className="nav-anchor-left">
                  <span className="nav-item-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                      <polyline points="9 22 9 12 15 12 15 22"></polyline>
                    </svg>
                  </span>
                  <span className="nav-item-label">{isRtl ? 'الرئيسية' : 'Home'}</span>
                </div>
              </Link>
            </li>

            {/* المنتجات */}
            <li className={`nav-link-item ${pathname?.startsWith('/products') ? 'active' : ''}`}>
              <Link
                href={formatLangHref('/products', currentLang)}
                className="nav-anchor"
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className="nav-anchor-left">
                  <span className="nav-item-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="7" height="7" x="3" y="3" rx="1"></rect>
                      <rect width="7" height="7" x="14" y="3" rx="1"></rect>
                      <rect width="7" height="7" x="14" y="14" rx="1"></rect>
                      <rect width="7" height="7" x="3" y="14" rx="1"></rect>
                    </svg>
                  </span>
                  <span className="nav-item-label">{isRtl ? 'المنتجات' : 'Products'}</span>
                </div>
              </Link>
            </li>

            {/* الأقسام (With Dropdown — unmounted when closed so it can never block clicks) */}
            <li
              className={`nav-link-item ${pathname?.startsWith('/categories') ? 'active' : ''} ${categoriesDropdownOpen ? 'categories-expanded' : ''}`}
              ref={dropdownRef}
              onMouseEnter={() => {
                if (typeof window !== 'undefined' && window.innerWidth > 860) {
                  setCategoriesDropdownOpen(true);
                  setSearchDropdownOpen(false);
                }
              }}
              onMouseLeave={() => {
                if (typeof window !== 'undefined' && window.innerWidth > 860) {
                  setCategoriesDropdownOpen(false);
                }
              }}
            >
              <Link
                href={formatLangHref('/categories', currentLang)}
                className="nav-anchor"
                onClick={(e) => {
                  if (typeof window !== 'undefined' && window.innerWidth <= 860) {
                    e.preventDefault();
                    setCategoriesDropdownOpen((prev) => !prev);
                  } else {
                    setCategoriesDropdownOpen(false);
                    setMobileMenuOpen(false);
                  }
                }}
              >
                <div className="nav-anchor-left">
                  <span className="nav-item-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                      <polyline points="2 17 12 22 22 17"></polyline>
                      <polyline points="2 12 12 17 22 12"></polyline>
                    </svg>
                  </span>
                  <span className="nav-item-label">{isRtl ? 'الأقسام' : 'Categories'}</span>
                </div>
                <svg
                  className="dropdown-chevron"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </Link>

              {/* Conditionally mounted Dropdown Menu so hidden state never intercepts pointer events */}
              {categoriesDropdownOpen && (
                <div
                  suppressHydrationWarning
                  className="categories-dropdown-menu show"
                >
                  {categories.length > 0 ? (
                    categories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={formatLangHref(`/categories/${encodeURIComponent(cat.id)}/${encodeURIComponent(cat.slug || cat.id)}`, currentLang)}
                        className="dropdown-category-link"
                        onClick={() => {
                          setCategoriesDropdownOpen(false);
                          setMobileMenuOpen(false);
                        }}
                      >
                        <div className="cat-left-meta">
                          <span className="cat-bullet"></span>
                          <span className="cat-name">{isRtl ? (cat.name_ar || cat.name) : (cat.name_en || cat.name)}</span>
                        </div>
                        {cat.subcategories?.length > 0 && (
                          <span className="cat-tag">
                            {cat.subcategories.length} {isRtl ? 'أقسام' : 'subs'}
                          </span>
                        )}
                      </Link>
                    ))
                  ) : (
                    <div className="p-3 text-sm text-slate-400 text-center" suppressHydrationWarning>
                      {isRtl ? 'جاري تحميل الأقسام...' : 'Loading categories...'}
                    </div>
                  )}
                  <div className="dropdown-divider"></div>
                  <Link
                    href={formatLangHref('/categories', currentLang)}
                    className="dropdown-category-link view-all-cats"
                    onClick={() => {
                      setCategoriesDropdownOpen(false);
                      setMobileMenuOpen(false);
                    }}
                  >
                    {isRtl ? 'عرض جميع الأقسام ←' : 'View All Categories →'}
                  </Link>
                </div>
              )}
            </li>

            {/* عروض خاصة */}
            <li className={`nav-link-item ${pathname === '/deals' ? 'active' : ''}`}>
              <Link
                href={formatLangHref('/deals', currentLang)}
                className="nav-anchor"
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className="nav-anchor-left">
                  <span className="nav-item-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path>
                    </svg>
                  </span>
                  <span className="nav-item-label">{isRtl ? 'عروض خاصة' : 'Special Deals'}</span>
                </div>
                {/* <span className="nav-item-badge hot-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span>{isRtl ? 'عروض' : 'Hot'}</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2c.5 3.2-1.5 5.3-3 7-1.4 1.5-2.5 3.1-2.5 5.2a5.5 5.5 0 0 0 11 0c0-3.1-1.9-5.8-4.5-7.8.4 1.6-.2 2.9-1 3.7-.3-2.5 0-5.4 0-8.1z" />
                  </svg>
                </span> */}
              </Link>
            </li>

            {/* خدماتنا */}
            <li className={`nav-link-item ${pathname === '/services' ? 'active' : ''}`}>
              <Link
                href={formatLangHref('/services', currentLang)}
                className="nav-anchor"
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className="nav-anchor-left">
                  <span className="nav-item-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
                    </svg>
                  </span>
                  <span className="nav-item-label">{isRtl ? 'خدماتنا' : 'Services'}</span>
                </div>
              </Link>
            </li>

            {/* سلة المشتريات ف السايد بار الموبايل */}
            {/* <li className={`nav-link-item ${pathname === '/cart' ? 'active' : ''}`}>
              <button
                type="button"
                className="nav-anchor"
                style={{ width: '100%', background: 'none', border: 'none', textAlign: 'inherit', cursor: 'pointer' }}
                onClick={() => {
                  setMobileMenuOpen(false);
                  openCart();
                }}
              >
                <div className="nav-anchor-left">
                  <span className="nav-item-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="9" cy="21" r="1"></circle>
                      <circle cx="20" cy="21" r="1"></circle>
                      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                    </svg>
                  </span>
                  <span className="nav-item-label">{isRtl ? 'سلة المشتريات' : 'Shopping Cart'}</span>
                </div>
                {cartCount > 0 && (
                  <span className="nav-item-badge hot-badge" style={{ background: '#2563eb', color: '#ffffff' }}>
                    {cartCount}
                  </span>
                )}
              </button>
            </li> */}

            {/* تتبع الطلب */}
            <li className={`nav-link-item ${pathname === '/track-order' ? 'active' : ''}`}>
              <Link
                href={formatLangHref('/track-order', currentLang)}
                className="nav-anchor"
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className="nav-anchor-left">
                  <span className="nav-item-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path>
                      <path d="M15 18H9"></path>
                      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"></path>
                      <circle cx="17" cy="18" r="2"></circle>
                      <circle cx="7" cy="18" r="2"></circle>
                    </svg>
                  </span>
                  <span className="nav-item-label">{isRtl ? 'تتبع الطلب' : 'Track Order'}</span>
                </div>
              </Link>
            </li>

            {/* من نحن */}
            <li className={`nav-link-item ${pathname === '/about' ? 'active' : ''}`}>
              <Link
                href={formatLangHref('/about', currentLang)}
                className="nav-anchor"
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className="nav-anchor-left">
                  <span className="nav-item-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"></circle>
                      <path d="M12 16v-4"></path>
                      <path d="M12 8h.01"></path>
                    </svg>
                  </span>
                  <span className="nav-item-label">{isRtl ? 'من نحن' : 'About Us'}</span>
                </div>
              </Link>
            </li>

            {/* تواصل معنا (يسكرول لسكشن الكونتاكت في الهوم) */}
            <li className="nav-link-item">
              <Link
                href={formatLangHref('/#contact-section', currentLang)}
                scroll={false}
                className="nav-anchor"
                onClick={handleContactNavClick}
              >
                <div className="nav-anchor-left">
                  <span className="nav-item-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                    </svg>
                  </span>
                  <span className="nav-item-label">{isRtl ? 'تواصل معنا' : 'Contact Us'}</span>
                </div>
              </Link>
            </li>
          </ul>

          {/* Quick Action Footer inside Drawer */}
          <div className="mobile-drawer-footer">
            <button
              type="button"
              className="drawer-footer-btn lang-toggle"
              onClick={() => {
                handleToggleLanguage();
                setMobileMenuOpen(false);
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="2" y1="12" x2="22" y2="12"></line>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
              </svg>
              <span>{currentLang === 'ar' ? 'English (EN)' : 'العربية (AR)'}</span>
            </button>

            {isAdminLoggedIn && (
              <Link
                href="/admin/products"
                className="drawer-footer-btn admin-dashboard"
                onClick={() => setMobileMenuOpen(false)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="7" height="7" x="3" y="3" rx="1"></rect>
                  <rect width="7" height="7" x="14" y="3" rx="1"></rect>
                  <rect width="7" height="7" x="14" y="14" rx="1"></rect>
                  <rect width="7" height="7" x="3" y="14" rx="1"></rect>
                </svg>
                <span>{isRtl ? 'لوحة التحكم' : 'Dashboard'}</span>
              </Link>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
