'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  FaChevronRight,
  FaChevronLeft,
  FaArrowLeft,
  FaArrowRight,
  FaShieldHalved,
  FaCircleCheck,
} from 'react-icons/fa6';
import { getApiHost } from '@/src/utils/apiConfig';
import { formatLangHref } from '@/src/hooks/useTrendlineLang';
import './BrandsCarousel.scss';

export const DEFAULT_BRANDS_CAROUSEL_CONFIG = {
  enabled: true,
  card_style: 'glass_elevated', // 'glass_elevated' | 'circle_card' | 'minimal_tile' | 'capsule_pill' | 'dark_tech'
  dark_tech_theme: 'navy', // 'navy' | 'primary' | 'gradient'
  content_mode: 'logo_and_name', // 'logo_and_name' | 'logo_only' | 'name_only'
  show_product_count: true,
  only_featured: false,
  autoplay: true,
  autoplay_speed: 3200,
};

function getBrandInitials(brand) {
  const raw = (brand?.name_en || brand?.name_ar || 'TL').trim();
  const parts = raw.split(/[\s-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return raw.slice(0, 2).toUpperCase();
}

function isPlaceholderLogo(url) {
  if (!url || typeof url !== 'string') return true;
  const clean = url.trim();
  return !clean || clean === '/icons/category-default.svg' || clean === 'null' || clean === 'undefined';
}

/**
 * Reusable Brand Showcase Card — shared between Storefront Carousel & Admin Live Preview
 */
export function BrandShowcaseCard({
  brand,
  config = DEFAULT_BRANDS_CAROUSEL_CONFIG,
  lang = 'ar',
  isPreview = false,
  onPreventDragClick,
}) {
  const isRtl = lang === 'ar';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [brand?.logo_url]);

  const cardStyle = config.card_style || 'glass_elevated';
  const darkTechTheme = config.dark_tech_theme || 'navy';
  const contentMode = config.content_mode || 'logo_and_name';
  const showLogo = contentMode === 'logo_and_name' || contentMode === 'logo_only';
  const showName = contentMode === 'logo_and_name' || contentMode === 'name_only';
  const showCount = Boolean(config.show_product_count);
  const hasMetaBlock = showName || showCount;

  const displayName = isRtl
    ? brand?.name_ar || brand?.name_en || 'Brand'
    : brand?.name_en || brand?.name_ar || 'Brand';
  const secondaryName = !isRtl
    ? brand?.name_ar
    : brand?.name_en && brand?.name_en !== brand?.name_ar
      ? brand.name_en
      : '';

  const hasValidLogo = !isPlaceholderLogo(brand?.logo_url) && !imgFailed;
  const productsCount = Math.max(0, Number(brand?.products_count || 0));
  const href = formatLangHref(`/products?brand=${encodeURIComponent(brand?.id || '')}`, lang);

  const cardClasses = [
    'tl-brand-showcase-card',
    `style-${cardStyle}`,
    cardStyle === 'dark_tech' ? `dark-theme-${darkTechTheme}` : '',
    `mode-${contentMode}`,
    showCount ? 'has-count' : 'no-count',
    hasMetaBlock ? 'has-meta' : 'pure-logo',
    brand?.is_featured ? 'is-featured' : '',
    isPreview ? 'is-preview-card' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const innerContent = (
    <>
      {brand?.is_featured && cardStyle !== 'minimal_tile' && cardStyle !== 'circle_card' && (
        <span
          className="tl-brand-verified-dot"
          title={isRtl ? 'علامة تجارية معتمدة' : 'Authorized Partner'}
          aria-hidden="true"
        >
          <FaCircleCheck size={10} />
        </span>
      )}

      {showLogo && (
        <div className="tl-brand-logo-wrap">
          {brand?.is_featured && cardStyle === 'circle_card' && (
            <span
              className="tl-brand-circle-verified"
              title={isRtl ? 'علامة تجارية معتمدة' : 'Authorized Partner'}
              aria-hidden="true"
            >
              <FaCircleCheck size={12} />
            </span>
          )}
          <div className="tl-brand-logo-stage">
            {hasValidLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={brand.logo_url}
                alt={displayName}
                loading="lazy"
                draggable={false}
                onError={() => setImgFailed(true)}
              />
            ) : (
              <span className="tl-brand-monogram" aria-hidden="true">
                {getBrandInitials(brand)}
              </span>
            )}
          </div>
        </div>
      )}

      {hasMetaBlock && (
        <div className="tl-brand-meta">
          {showName && (
            <span className="tl-brand-name" title={displayName}>
              {displayName}
            </span>
          )}
          {showName && contentMode === 'name_only' && secondaryName && cardStyle !== 'circle_card' && (
            <span className="tl-brand-subname" dir="ltr">
              {secondaryName}
            </span>
          )}
          {showCount && (
            <span className="tl-brand-count">
              {productsCount}{' '}
              {isRtl
                ? productsCount === 1
                  ? 'منتج'
                  : 'منتجات'
                : productsCount === 1
                  ? 'item'
                  : 'items'}
            </span>
          )}
        </div>
      )}
    </>
  );

  if (isPreview) {
    return (
      <div className={cardClasses} title={displayName}>
        {innerContent}
      </div>
    );
  }

  return (
    <Link
      href={href}
      className={cardClasses}
      title={
        isRtl
          ? `تصفح منتجات ${displayName}`
          : `Browse ${displayName} products`
      }
      aria-label={displayName}
      draggable={false}
      onClick={onPreventDragClick}
    >
      {innerContent}
    </Link>
  );
}

export default function BrandsCarousel({ lang = 'ar', config: externalConfig = null }) {
  const isRtl = lang === 'ar';
  const trackRef = useRef(null);

  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchedConfig, setFetchedConfig] = useState(null);
  const [isPaused, setIsPaused] = useState(false);

  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);

  // Drag-to-scroll state
  const isDragging = useRef(false);
  const didDragMove = useRef(false);
  const startX = useRef(0);
  const scrollLeftStart = useRef(0);

  const mergedConfig = useMemo(() => {
    return {
      ...DEFAULT_BRANDS_CAROUSEL_CONFIG,
      ...(fetchedConfig || {}),
      ...(externalConfig || {}),
    };
  }, [fetchedConfig, externalConfig]);

  // Fetch active brands (and config if not passed by parent)
  useEffect(() => {
    let isMounted = true;

    async function loadBrandsData() {
      setLoading(true);
      try {
        const apiHost = getApiHost();
        const requests = [fetch(`${apiHost}/api/v1/catalog/brands`, { cache: 'no-store' })];
        if (!externalConfig) {
          requests.push(fetch(`${apiHost}/api/v1/cms/settings`, { cache: 'no-store' }));
        }

        const [brandsRes, settingsRes] = await Promise.all(requests);

        if (brandsRes?.ok) {
          const brandsJson = await brandsRes.json();
          if (brandsJson?.success && Array.isArray(brandsJson.data) && isMounted) {
            setBrands(brandsJson.data.filter((b) => b.is_active !== false));
          }
        }

        if (settingsRes?.ok) {
          const settingsJson = await settingsRes.json();
          const rawCfg = settingsJson?.data?.brands_carousel_config;
          if (rawCfg && isMounted) {
            try {
              const parsed = typeof rawCfg === 'string' ? JSON.parse(rawCfg) : rawCfg;
              setFetchedConfig(parsed);
            } catch {
              // ignore malformed JSON
            }
          }
        }
      } catch (err) {
        console.warn('Failed to load brands carousel:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadBrandsData();
    return () => {
      isMounted = false;
    };
  }, [externalConfig]);

  // Filter & order brands (featured prioritized, or featured-only with graceful fallback)
  const displayBrands = useMemo(() => {
    if (!Array.isArray(brands) || brands.length === 0) return [];
    let list = [...brands];
    if (mergedConfig.only_featured) {
      const featuredOnly = list.filter((b) => b.is_featured);
      if (featuredOnly.length > 0) {
        list = featuredOnly;
      }
    }
    return list.sort((a, b) => {
      if (Boolean(b.is_featured) !== Boolean(a.is_featured)) {
        return b.is_featured ? 1 : -1;
      }
      const orderDiff = (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
      if (orderDiff !== 0) return orderDiff;
      return (Number(b.products_count) || 0) - (Number(a.products_count) || 0);
    });
  }, [brands, mergedConfig.only_featured]);

  const updateScrollBoundaries = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;

    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 4) {
      setCanScrollPrev(false);
      setCanScrollNext(false);
      return;
    }

    const current = Math.abs(el.scrollLeft);
    setCanScrollPrev(current > 6);
    setCanScrollNext(current < maxScroll - 6);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;

    updateScrollBoundaries();
    el.addEventListener('scroll', updateScrollBoundaries, { passive: true });
    window.addEventListener('resize', updateScrollBoundaries);

    return () => {
      el.removeEventListener('scroll', updateScrollBoundaries);
      window.removeEventListener('resize', updateScrollBoundaries);
    };
  }, [displayBrands, mergedConfig.card_style, mergedConfig.content_mode, updateScrollBoundaries]);

  const handleScroll = useCallback(
    (direction) => {
      const el = trackRef.current;
      if (!el) return;

      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return;

      const step = Math.max(240, el.clientWidth * 0.65);
      const current = Math.abs(el.scrollLeft);

      if (direction === 'next' && current >= maxScroll - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
        return;
      }

      const multiplier = direction === 'next' ? 1 : -1;
      el.scrollBy({
        left: isRtl ? -multiplier * step : multiplier * step,
        behavior: 'smooth',
      });
    },
    [isRtl]
  );

  // Autoplay interval (respects pause & prefers-reduced-motion)
  useEffect(() => {
    if (!mergedConfig.autoplay || isPaused || displayBrands.length < 3) return undefined;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }

    const speed = Math.max(1800, Number(mergedConfig.autoplay_speed) || 3200);
    const timer = setInterval(() => {
      const el = trackRef.current;
      if (!el) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return;

      const current = Math.abs(el.scrollLeft);
      if (current >= maxScroll - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({
          left: isRtl ? -230 : 230,
          behavior: 'smooth',
        });
      }
    }, speed);

    return () => clearInterval(timer);
  }, [mergedConfig.autoplay, mergedConfig.autoplay_speed, isPaused, displayBrands.length, isRtl]);

  // Mouse drag handlers
  const handleMouseDown = (e) => {
    const el = trackRef.current;
    if (!el) return;
    isDragging.current = true;
    didDragMove.current = false;
    startX.current = e.pageX - el.offsetLeft;
    scrollLeftStart.current = el.scrollLeft;
    el.classList.add('is-dragging');
  };

  const handleMouseMove = (e) => {
    if (!isDragging.current || !trackRef.current) return;
    const x = e.pageX - trackRef.current.offsetLeft;
    const delta = x - startX.current;
    if (Math.abs(delta) > 6) {
      didDragMove.current = true;
    }
    trackRef.current.scrollLeft = scrollLeftStart.current - delta * 1.25;
  };

  const stopDragging = () => {
    isDragging.current = false;
    if (trackRef.current) {
      trackRef.current.classList.remove('is-dragging');
    }
  };

  const handleCardClick = (e) => {
    if (didDragMove.current) {
      e.preventDefault();
      didDragMove.current = false;
    }
  };

  if (mergedConfig.enabled === false) return null;
  if (!loading && displayBrands.length === 0) return null;

  return (
    <section
      className={`brands-carousel-section section-style-${mergedConfig.card_style}`}
      dir={isRtl ? 'rtl' : 'ltr'}
      aria-label={isRtl ? 'العلامات التجارية المعتمدة' : 'Authorized Brands'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => {
        setIsPaused(false);
        stopDragging();
      }}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
    >
      <div className="brands-carousel-container">
        {/* Header Row */}
        <div className="bc-header-row">
          <div className="bc-title-cluster">
            {/* <div className="bc-eyebrow-pill">
              <FaShieldHalved className="bc-eyebrow-icon" />
              <span>
                {isRtl ? 'موزع وشريك معتمد رسمياً' : 'Official Authorized Brands'}
              </span>
            </div> */}

            <div className="bc-heading-line">
              <h2 className="bc-title">
                {isRtl ? 'تسوق حسب العلامة التجارية' : 'Shop by Authorized Brand'}
              </h2>
              <p className="bc-subtitle">
                {isRtl
                  ? 'أجهزة أصلية بضمان الوكيل المعتمد من كبرى الشركات العالمية في تكنولوجيا المعلومات والشبكات'
                  : 'Genuine hardware backed by official warranty from global leaders in IT & networking'}
              </p>
            </div>
          </div>

          <div className="bc-controls-cluster">
            <Link href={formatLangHref('/products', lang)} className="bc-view-catalog-link">
              <span>{isRtl ? 'كل المنتجات' : 'All Products'}</span>
              {isRtl ? <FaArrowLeft size={12} /> : <FaArrowRight size={12} />}
            </Link>

            <div className="bc-nav-arrows">
              <button
                type="button"
                className="bc-arrow-btn"
                onClick={() => handleScroll('prev')}
                disabled={!canScrollPrev}
                aria-label={isRtl ? 'السابق' : 'Previous brands'}
              >
                {isRtl ? <FaChevronRight size={13} /> : <FaChevronLeft size={13} />}
              </button>
              <button
                type="button"
                className="bc-arrow-btn"
                onClick={() => handleScroll('next')}
                disabled={!canScrollNext && displayBrands.length < 4}
                aria-label={isRtl ? 'التالي' : 'Next brands'}
              >
                {isRtl ? <FaChevronLeft size={13} /> : <FaChevronRight size={13} />}
              </button>
            </div>
          </div>
        </div>

        {/* Track Viewport */}
        <div
          className={`bc-viewport-wrap ${canScrollPrev ? 'has-prev' : ''} ${canScrollNext ? 'has-next' : ''
            }`}
        >
          {loading ? (
            <div className="bc-skeleton-row" aria-hidden="true">
              {Array.from({ length: 7 }).map((_, idx) => (
                <div
                  key={idx}
                  className={`bc-skeleton-card skel-${mergedConfig.card_style} skel-${mergedConfig.content_mode}`}
                />
              ))}
            </div>
          ) : (
            <div
              ref={trackRef}
              className="bc-scroll-track"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={stopDragging}
              onTouchStart={() => setIsPaused(true)}
              onTouchEnd={() => setIsPaused(false)}
            >
              {displayBrands.map((brand) => (
                <BrandShowcaseCard
                  key={brand.id}
                  brand={brand}
                  config={mergedConfig}
                  lang={lang}
                  onPreventDragClick={handleCardClick}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
