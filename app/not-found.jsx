'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  FaHouse,
  FaLayerGroup,
  FaChevronLeft,
  FaChevronRight,
  FaArrowLeft,
  FaArrowRight,
} from 'react-icons/fa6';
import StoreProductCard from '@/src/components/common/StoreProductCard/StoreProductCard';
import { useToast } from '@/src/context/ToastContext';
import useTrendlineLang from '@/src/hooks/useTrendlineLang';
import './NotFound.scss';

export default function NotFoundPage() {
  const { lang, isRtl, setLang } = useTrendlineLang('ar');
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const trackRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/catalog/products?limit=10&sort=rating')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.success && Array.isArray(json.data)) {
          setProducts(json.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const scrollTrack = (dir) => {
    if (!trackRef.current) return;
    const step = 340;
    const delta = isRtl ? (dir === 'next' ? -step : step) : (dir === 'next' ? step : -step);
    trackRef.current.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleShareCard = (e, item) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof window === 'undefined') return;
    const shortUrl = `${window.location.origin}/pd/${encodeURIComponent(item.id)}`;
    navigator.clipboard?.writeText?.(shortUrl);
    toast?.success?.(isRtl ? 'تم نسخ رابط المنتج بنجاح' : 'Product link copied');
  };

  return (
    <div className="nf-page-wrapper" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* 1. Top Brand Logo */}
      <header className="nf-top-header">
        <Link href="/" className="nf-logo-link" aria-label="TrendLine eg Home">
          <Image
            src="/assets/logo.png"
            alt="TrendLine eg"
            width={165}
            height={42}
            priority
          />
        </Link>

        <button
          type="button"
          className="nf-lang-btn"
          onClick={() => setLang(isRtl ? 'en' : 'ar')}
        >
          {isRtl ? 'English' : 'العربية'}
        </button>
      </header>

      {/* 2. Center 404 Glass Card */}
      <main className="nf-center-stage">
        <div className="nf-glass-card">
          <div className="nf-code-badge">404</div>
          <h1>
            {isRtl ? 'عذراً، الصفحة غير موجودة' : 'Oops! Page Not Found'}
          </h1>
          <p>
            {isRtl
              ? 'يبدو أن الرابط الذي تحاول الوصول إليه قد تم نقله أو حذفه، أو أن هناك خطأً في كتابة العنوان. يمكنك العودة للرئيسية أو استعراض المنتجات المقترحة بالأسفل.'
              : 'The page you are looking for may have been moved, removed, or the URL might be incorrect. Return home or explore our recommended products below.'}
          </p>

          <div className="nf-actions">
            <Link href="/" className="nf-btn-primary">
              <FaHouse size={14} />
              <span>{isRtl ? 'العودة للصفحة الرئيسية' : 'Back to Home'}</span>
            </Link>
            <Link href="/categories" className="nf-btn-secondary">
              <FaLayerGroup size={14} />
              <span>{isRtl ? 'تصفح جميع الأقسام' : 'Browse Categories'}</span>
            </Link>
          </div>
        </div>
      </main>

      {/* 3. Bottom Home-Style StoreProductCard Carousel */}
      {products.length > 0 && (
        <section
          className="nf-carousel-section"
          aria-label={isRtl ? 'منتجات مشابهة ومقترحة' : 'Suggested Products'}
        >
          <div className="nf-car-head">
            <div className="nf-car-title-col">
              <h2>
                {isRtl ? 'منتجات قد تهمك في ترندلاين' : 'Recommended Products at TrendLine'}
              </h2>
              <p>
                {isRtl
                  ? 'أحدث الأجهزة الإلكترونية والحلول التقنية المتاحة بالمتجر'
                  : 'Latest electronics and enterprise tech solutions in store'}
              </p>
            </div>

            <div className="nf-car-controls">
              <Link href="/categories" className="nf-view-all-btn">
                <span>{isRtl ? 'عرض الكل' : 'View All'}</span>
                {isRtl ? <FaArrowLeft size={11} /> : <FaArrowRight size={11} />}
              </Link>
              <div className="nf-car-nav">
                <button
                  type="button"
                  onClick={() => scrollTrack('prev')}
                  aria-label={isRtl ? 'السابق' : 'Previous'}
                >
                  {isRtl ? <FaChevronRight size={11} /> : <FaChevronLeft size={11} />}
                </button>
                <button
                  type="button"
                  onClick={() => scrollTrack('next')}
                  aria-label={isRtl ? 'التالي' : 'Next'}
                >
                  {isRtl ? <FaChevronLeft size={11} /> : <FaChevronRight size={11} />}
                </button>
              </div>
            </div>
          </div>

          <div className="nf-car-track" ref={trackRef}>
            {products.map((prod) => (
              <div key={prod.id} className="nf-car-slide">
                <StoreProductCard
                  product={prod}
                  lang={lang}
                  onShareClick={handleShareCard}
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
