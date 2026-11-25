'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Navbar from '@/src/components/common/Navbar/Navbar';
import Footer from '@/src/components/common/Footer/Footer';
import { BrandLogoFallback } from '@/src/components/common/GlobalBrandLoader/GlobalBrandLoader';
import { useCart } from '@/src/context/CartContext';
import { getApiHost } from '@/src/utils/apiConfig';
import useTrendlineLang, { formatLangHref } from '@/src/hooks/useTrendlineLang';
import {
  FaHouse,
  FaChevronLeft,
  FaChevronRight,
  FaBoxesStacked,
  FaCartPlus,
  FaBagShopping,
  FaShieldHalved,
  FaCircleCheck,
  FaTruckFast,
  FaArrowLeft,
  FaArrowRight,
} from 'react-icons/fa6';
import './BundleDetail.scss';

function getProductImage(prod) {
  if (!prod) return '/assets/placeholder-tech.png';
  if (prod.primary_image) return prod.primary_image;
  if (Array.isArray(prod.images) && prod.images.length > 0) {
    const primary = prod.images.find((i) => i?.is_primary)?.image_url;
    return primary || prod.images[0]?.image_url || '/assets/placeholder-tech.png';
  }
  return '/assets/placeholder-tech.png';
}

function BundleDetailContent() {
  const { lang, isRtl, setLang } = useTrendlineLang('ar');
  const currencyLabel = isRtl ? 'ج.م' : 'EGP';
  const params = useParams();
  const router = useRouter();
  const { addToCart } = useCart();

  const rawId = params?.id ? decodeURIComponent(String(params.id)) : '';

  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!rawId) return undefined;
    let isMounted = true;

    async function fetchBundle() {
      setLoading(true);
      try {
        const apiBase = getApiHost();
        const res = await fetch(`${apiBase}/api/v1/catalog/bundles/${encodeURIComponent(rawId)}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const json = await res.json();
          if (isMounted && json?.success && json.data) {
            setBundle(json.data);
          }
        }
      } catch (err) {
        console.error('Error loading bundle details:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchBundle();
    return () => {
      isMounted = false;
    };
  }, [rawId]);

  if (loading) {
    return <BrandLogoFallback />;
  }

  if (!bundle) {
    return (
      <div className="bundle-detail-page" dir={isRtl ? 'rtl' : 'ltr'} suppressHydrationWarning>
        <Navbar lang={lang} onToggleLang={setLang} />
        <div className="bundle-detail-container">
          <div className="bundle-not-found">
            <h2>{isRtl ? 'لم يتم العثور على هذه الباقة' : 'Bundle not found'}</h2>
            <p>
              {isRtl
                ? 'قد تكون هذه الباقة غير متاحة حالياً أو انتهت صلاحية العرض الخاص بها.'
                : 'This bundle may no longer be active or its offer has expired.'}
            </p>
            <Link href={formatLangHref('/deals', lang)} className="back-deals-btn">
              <span>{isRtl ? 'العودة إلى العروض الخاصة' : 'Back to Special Deals'}</span>
            </Link>
          </div>
        </div>
        <Footer lang={lang} />
      </div>
    );
  }

  const bundleTitle = isRtl ? bundle.name_ar || bundle.name_en : bundle.name_en || bundle.name_ar;
  const bundleDesc = isRtl
    ? bundle.description_ar || bundle.description_en
    : bundle.description_en || bundle.description_ar;

  const items = Array.isArray(bundle.items) ? bundle.items : [];
  const bundlePrice = Number(bundle.effective_bundle_price ?? bundle.bundle_price ?? 0);
  const origTotal = Number(bundle.computed_original_total ?? bundle.original_total_price ?? 0);
  const savings = Number(bundle.savings_amount ?? Math.max(0, origTotal - bundlePrice));
  const discountPct = Number(bundle.effective_discount_percent ?? bundle.discount_percent ?? 0);
  const availableStock = Number(bundle.dynamic_available_stock ?? 10);
  const inStock = availableStock > 0;
  const maxQty = Math.max(1, Math.min(availableStock || 1, 20));

  const handleAddBundle = async (goToCart = false) => {
    if (!inStock || submitting) return;
    setSubmitting(true);
    try {
      const ok = await addToCart(bundle.id, qty, 'bundle', {
        lang,
        openDrawer: !goToCart,
      });
      if (ok && goToCart) {
        router.push(formatLangHref('/cart', lang));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bundle-detail-page" dir={isRtl ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <Navbar lang={lang} onToggleLang={setLang} />

      <main className="bundle-detail-container">
        {/* Breadcrumbs */}
        <nav className="bundle-breadcrumbs" aria-label="Breadcrumb">
          <Link href={formatLangHref('/', lang)}>
            <FaHouse size={12} />
            <span>{isRtl ? 'الرئيسية' : 'Home'}</span>
          </Link>
          {isRtl ? <FaChevronLeft size={9} /> : <FaChevronRight size={9} />}
          <Link href={formatLangHref('/deals', lang)}>
            <span>{isRtl ? 'عروض خاصة' : 'Special Deals'}</span>
          </Link>
          {isRtl ? <FaChevronLeft size={9} /> : <FaChevronRight size={9} />}
          <span className="current">{bundleTitle}</span>
        </nav>

        {/* Bundle Hero Overview */}
        <section className="bundle-hero-card">
          <div className="bh-badges-row">
            <span className="bh-pill blue">
              <FaBoxesStacked size={12} />
              <span>
                {isRtl
                  ? `باقة متكاملة (${items.length} منتجات)`
                  : `Complete Bundle (${items.length} Products)`}
              </span>
            </span>

            {savings > 0 && (
              <span className="bh-pill green">
                {isRtl
                  ? `توفير فوري ${savings.toLocaleString()} ${currencyLabel}${discountPct > 0 ? ` (${discountPct}%)` : ''}`
                  : `Save ${savings.toLocaleString()} ${currencyLabel}${discountPct > 0 ? ` (${discountPct}%)` : ''}`}
              </span>
            )}

            {bundle.sku && <span className="bh-pill sku">SKU: {bundle.sku}</span>}

            <span className={`bh-pill ${inStock ? 'green' : 'amber'}`}>
              {inStock
                ? isRtl
                  ? `متوفر (${availableStock} باقة جاهزة للشحن)`
                  : `In Stock (${availableStock} available)`
                : isRtl
                ? 'نفذت الكمية مؤقتاً'
                : 'Out of Stock'}
            </span>
          </div>

          <h1>{bundleTitle}</h1>
          {bundleDesc && <p className="bh-desc">{bundleDesc}</p>}

          {items.length > 0 && (
            <div className="bh-combo-strip">
              {items.map((bi, idx) => {
                const prod = bi.product || {};
                const pTitle = isRtl ? prod.name_ar || prod.name_en : prod.name_en || prod.name_ar;
                const prodHref = formatLangHref(
                  `/pd/${encodeURIComponent(prod.id || '')}/${encodeURIComponent(prod.slug || prod.id || '')}`,
                  lang
                );
                return (
                  <div className="combo-thumb-wrap" key={bi.id || idx}>
                    {idx > 0 && <span className="plus-circle">+</span>}
                    <Link href={prodHref} className="combo-thumb" title={pTitle}>
                      <img
                        src={getProductImage(prod)}
                        alt={pTitle}
                        onError={(e) => {
                          e.currentTarget.src = '/assets/placeholder-tech.png';
                        }}
                      />
                      {Number(bi.quantity || 1) > 1 && (
                        <span className="qty-chip">×{bi.quantity}</span>
                      )}
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Main 2-Column Workspace */}
        <div className="bundle-workspace-grid">
          {/* Stacked Included Products List */}
          <section className="bundle-items-section">
            <div className="sec-head">
              <h2>
                <FaBoxesStacked size={18} />
                <span>
                  {isRtl
                    ? 'المنتجات المشمولة داخل الباقة'
                    : 'Products Included in This Bundle'}
                </span>
              </h2>
              <span>
                {isRtl
                  ? 'اضغط على أي منتج لفتح صفحة تفاصيل المنتج كاملة'
                  : 'Click any item to open its full product page'}
              </span>
            </div>

            <div className="bundle-stacked-products">
              {items.map((bi, idx) => {
                const prod = bi.product || {};
                const pName = isRtl
                  ? prod.name_ar || prod.name_en || 'منتج ضمن الباقة'
                  : prod.name_en || prod.name_ar || 'Bundle Product';
                const pBrand = isRtl
                  ? prod.brand?.name_ar || prod.brand?.name_en
                  : prod.brand?.name_en || prod.brand?.name_ar;
                const unitPrice = Number(bi.unit_price ?? prod.unit_selling_price ?? prod.sale_price ?? prod.original_price ?? 0);
                const itemQty = Math.max(1, Number(bi.quantity || 1));
                const lineTotal = Number(bi.line_total ?? unitPrice * itemQty);
                const prodHref = formatLangHref(
                  `/pd/${encodeURIComponent(prod.id || '')}/${encodeURIComponent(prod.slug || prod.id || '')}`,
                  lang
                );

                return (
                  <Link
                    key={bi.id || prod.id || idx}
                    href={prodHref}
                    className="bundle-product-row-card"
                  >
                    <div className="bpr-thumb">
                      <span className="bpr-index-badge">{idx + 1}</span>
                      <img
                        src={getProductImage(prod)}
                        alt={pName}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src = '/assets/placeholder-tech.png';
                        }}
                      />
                    </div>

                    <div className="bpr-info">
                      <div className="bpr-meta-top">
                        {pBrand && <span className="brand-chip">{pBrand}</span>}
                        {prod.sku && <span className="sku-chip">SKU: {prod.sku}</span>}
                        <span className="qty-included-chip">
                          {isRtl ? `الكمية بالباقة: ×${itemQty}` : `Included Qty: ×${itemQty}`}
                        </span>
                      </div>

                      <h3>{pName}</h3>

                      <div className="bpr-unit-note">
                        {isRtl ? 'سعر القطعة منفردة: ' : 'Individual unit price: '}
                        <strong>
                          {unitPrice.toLocaleString()} {currencyLabel}
                        </strong>
                      </div>
                    </div>

                    <div className="bpr-price-cta">
                      <div className="bpr-line-price">
                        <span className="lbl">
                          {itemQty > 1
                            ? isRtl
                              ? `إجمالي (${itemQty} قطع)`
                              : `Subtotal (${itemQty} pcs)`
                            : isRtl
                            ? 'السعر منفرداً'
                            : 'Standalone Price'}
                        </span>
                        <strong>
                          {lineTotal.toLocaleString()} {currencyLabel}
                        </strong>
                      </div>

                      <span className="bpr-open-prod">
                        <span>{isRtl ? 'صفحة المنتج' : 'View Product'}</span>
                        {isRtl ? <FaArrowLeft size={11} /> : <FaArrowRight size={11} />}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Sticky Purchase Summary Card */}
          <aside className="bundle-purchase-sidebar">
            <h3 className="summary-title">
              {isRtl ? 'ملخص وشراء الباقة' : 'Bundle Purchase Summary'}
            </h3>

            <div className="price-breakdown-rows">
              <div className="pb-row">
                <span>{isRtl ? 'عدد المنتجات المشمولة' : 'Included Products'}</span>
                <span>
                  {items.reduce((acc, it) => acc + Number(it.quantity || 1), 0)}{' '}
                  {isRtl ? 'قطع' : 'pcs'}
                </span>
              </div>

              {origTotal > bundlePrice && (
                <div className="pb-row strike">
                  <span>{isRtl ? 'مجموع المنتجات منفردة' : 'Standalone Total'}</span>
                  <span>
                    {origTotal.toLocaleString()} {currencyLabel}
                  </span>
                </div>
              )}

              {savings > 0 && (
                <div className="pb-row savings">
                  <span>{isRtl ? 'قيمة توفير الباقة' : 'Bundle Savings'}</span>
                  <span>
                    - {savings.toLocaleString()} {currencyLabel}
                  </span>
                </div>
              )}
            </div>

            <div className="final-bundle-price-box">
              <span className="lbl">{isRtl ? 'سعر الباقة النهائي' : 'Bundle Price'}</span>
              <strong className="val">
                {bundlePrice.toLocaleString()}
                <small>{currencyLabel}</small>
              </strong>
            </div>

            {inStock && (
              <div className="qty-picker-row">
                <span className="q-lbl">{isRtl ? 'عدد الباقات المطلوبة' : 'Quantity'}</span>
                <div className="qty-stepper">
                  <button
                    type="button"
                    disabled={qty <= 1}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span>{qty}</span>
                  <button
                    type="button"
                    disabled={qty >= maxQty}
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div className="purchase-actions-stack">
              <button
                type="button"
                className="btn-buy-bundle-now"
                disabled={!inStock || submitting}
                onClick={() => handleAddBundle(true)}
              >
                <FaBagShopping size={15} />
                <span>
                  {inStock
                    ? isRtl
                      ? 'شراء الباقة الآن'
                      : 'Buy Bundle Now'
                    : isRtl
                    ? 'غير متوفرة حالياً'
                    : 'Currently Unavailable'}
                </span>
              </button>

              <button
                type="button"
                className="btn-add-bundle-cart"
                disabled={!inStock || submitting}
                onClick={() => handleAddBundle(false)}
              >
                <FaCartPlus size={15} />
                <span>{isRtl ? 'أضف الباقة إلى السلة' : 'Add Bundle to Cart'}</span>
              </button>
            </div>

            <div className="bundle-guarantees">
              <div className="g-item">
                <FaShieldHalved size={13} />
                <span>{isRtl ? 'ضمان رسمي معتمد على كافة قطع الباقة' : 'Official warranty on all included items'}</span>
              </div>
              <div className="g-item">
                <FaCircleCheck size={13} />
                <span>{isRtl ? 'منتجات أصلية 100% متوافقة مع بعضها' : '100% genuine & tested compatible hardware'}</span>
              </div>
              <div className="g-item">
                <FaTruckFast size={13} />
                <span>{isRtl ? 'تغليف آمن وشحن سريع لجميع المحافظات' : 'Secure packaging & fast nationwide delivery'}</span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <Footer lang={lang} />
    </div>
  );
}

export default function BundleDetailPage() {
  return (
    <Suspense fallback={<BrandLogoFallback />}>
      <BundleDetailContent />
    </Suspense>
  );
}
