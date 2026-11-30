'use client';

import React from 'react';
import Link from 'next/link';
import {
  FaBoxOpen,
  FaFolderTree,
  FaCubes,
  FaTruckFast,
  FaChartLine,
  FaArrowLeft,
  FaArrowRight,
  FaFileZipper,
  FaFolderOpen,
  FaImage,
  FaFileCsv,
} from 'react-icons/fa6';

export function GuideSectionIcon({ iconKey }) {
  switch (iconKey) {
    case 'box':
      return <FaBoxOpen />;
    case 'tree':
      return <FaFolderTree />;
    case 'cubes':
      return <FaCubes />;
    case 'orders':
      return <FaTruckFast />;
    case 'finance':
    default:
      return <FaChartLine />;
  }
}

export default function GuideDiagram({ diagramType, isRtl = true }) {
  const ArrowIcon = isRtl ? FaArrowLeft : FaArrowRight;

  if (diagramType === 'products_pipeline') {
    return (
      <section className="guide-diagram-card">
        <div className="gdc-header">
          <div className="gdc-title">
            <div className="gdc-ico">
              <FaBoxOpen />
            </div>
            <div>
              <h2>
                {isRtl
                  ? 'المخطط الجرافيكي لرفع المنتجات (فردي أو جماعي ZIP)'
                  : 'Visual Product Upload Architecture (Single & Bulk ZIP)'}
              </h2>
              <p>
                {isRtl
                  ? 'مساران متكاملان لإدخال المنتجات، ضغط الصور تلقائياً، وتفعيل التقييمات'
                  : 'Two streamlined paths for catalog entry, automatic WebP compression, and reviews'}
              </p>
            </div>
          </div>
        </div>

        <div className="diagram-products-split">
          <div className="diag-lane">
            <div className="lane-title">
              <FaBoxOpen />
              <span>
                {isRtl
                  ? 'المسار الأول: إضافة منتج فردي عبر الاستوديو'
                  : 'Path A: Single Product Studio'}
              </span>
            </div>
            <div className="flow-nodes">
              <div className="f-node">
                <strong>{isRtl ? '1. الاسم والـ Slug' : '1. Name & Slug'}</strong>
                <small>{isRtl ? 'عربي + إنجليزي + فحص التكرار' : 'Bilingual + unique check'}</small>
              </div>
              <ArrowIcon className="f-arrow" />
              <div className="f-node">
                <strong>{isRtl ? '2. السعر والـ SKU' : '2. Price & SKU'}</strong>
                <small>{isRtl ? 'التكلفة + البيع + EAN-13' : 'Cost + Sale + EAN-13'}</small>
              </div>
              <ArrowIcon className="f-arrow" />
              <div className="f-node">
                <strong>{isRtl ? '3. الصور والمواصفات' : '3. Media & Specs'}</strong>
                <small>{isRtl ? 'ضغط WebP + فيديو + تبويبات' : 'WebP + Video + Tabs'}</small>
              </div>
              <ArrowIcon className="f-arrow" />
              <div className="f-node">
                <strong>{isRtl ? '4. نشر + تقييمات' : '4. Publish + Reviews'}</strong>
                <small>{isRtl ? 'ظهور بالمتجر + 5 نجوم' : 'Storefront + 5-star'}</small>
              </div>
            </div>
          </div>

          <div className="zip-tree-mockup">
            <div className="zip-head">
              <FaFileZipper />
              <span>catalog_upload.zip (Bulk Import)</span>
            </div>
            <div className="tree-line">
              <FaFileCsv style={{ color: '#4ade80' }} />
              <span>products.csv</span>
              <span className="tag-ok">[UTF-8 • All SKUs & Prices]</span>
            </div>
            <div className="tree-line indent-1">
              <FaFolderOpen style={{ color: '#fbbf24' }} />
              <span>1/ (folder_number = 1)</span>
            </div>
            <div className="tree-line indent-2">
              <FaImage />
              <span>cover.jpg, gallery-1.png</span>
            </div>
            <div className="tree-line indent-1">
              <FaFolderOpen style={{ color: '#fbbf24' }} />
              <span>2/ (folder_number = 2)</span>
            </div>
            <div className="tree-line indent-2">
              <FaImage />
              <span>main.webp, side.jpg</span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (diagramType === 'categories_tree') {
    return (
      <section className="guide-diagram-card">
        <div className="gdc-header">
          <div className="gdc-title">
            <div className="gdc-ico">
              <FaFolderTree />
            </div>
            <div>
              <h2>
                {isRtl
                  ? 'مخطط هيكلية الأقسام وربط الوسوم الذكية'
                  : 'Category Tree & Smart Tag Auto-Linking Flow'}
              </h2>
              <p>
                {isRtl
                  ? 'كيف تتصل الأقسام الرئيسية بالفرعية والبراندات والوسوم التلقائية'
                  : 'How root categories, subcategories, brands, and auto-tagging work together'}
              </p>
            </div>
          </div>
        </div>

        <div className="diagram-categories-flow">
          <div className="cat-diag-box">
            <span className="cdb-badge">{isRtl ? '1. شجرة الأقسام' : '1. Category Tree'}</span>
            <div className="cdb-tree">
              <div className="node-root">{isRtl ? 'قسم رئيسي (مثلاً: الشبكات)' : 'Root (e.g. Networking)'}</div>
              <div className="node-sub">{isRtl ? '↳ قسم فرعي: راوترات 5G' : '↳ Sub: 5G Routers'}</div>
              <div className="node-sub">{isRtl ? '↳ قسم فرعي: سويتشات PoE' : '↳ Sub: PoE Switches'}</div>
            </div>
          </div>

          <div className="cat-diag-box">
            <span className="cdb-badge">{isRtl ? '2. قواعد الوسوم الذكية' : '2. Smart Tag Rules'}</span>
            <div className="cdb-tree">
              <div className="node-root">{isRtl ? 'وسم: #شبكات_مؤسسية' : 'Tag: #Enterprise_Net'}</div>
              <div className="node-sub">{isRtl ? 'يُنسخ تلقائياً للمنتج' : 'Auto-copied to product'}</div>
              <div className="node-sub">{isRtl ? 'يربط المنتج بالأقسام المتطابقة' : 'Auto-links matching categories'}</div>
            </div>
          </div>

          <div className="cat-diag-box">
            <span className="cdb-badge">{isRtl ? '3. العلامات التجارية' : '3. Brand Identity'}</span>
            <div className="cdb-tree">
              <div className="node-root">{isRtl ? 'البراند (Cisco / HP / Hikvision)' : 'Brand (Cisco / HP)'}</div>
              <div className="node-sub">{isRtl ? 'شعار رسمي + فلتر بحث' : 'Official Logo + Search Filter'}</div>
              <div className="node-sub">{isRtl ? 'يظهر في كارت وصفحة المنتج' : 'Shown on Cards & Product Page'}</div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (diagramType === 'bundle_logic') {
    return (
      <section className="guide-diagram-card">
        <div className="gdc-header">
          <div className="gdc-title">
            <div className="gdc-ico">
              <FaCubes />
            </div>
            <div>
              <h2>
                {isRtl
                  ? 'معادلة خصم الباقات الذكية (Bundle Pricing Engine)'
                  : 'Smart Bundle Pricing & Discount Unlock Logic'}
              </h2>
              <p>
                {isRtl
                  ? 'يُطبق الخصم تلقائياً عندما يختار العميل جميع عناصر الباقة معاً'
                  : 'Bundle savings apply automatically when all bundle items are selected'}
              </p>
            </div>
          </div>
        </div>

        <div className="diagram-bundle-visual">
          <div className="bv-items">
            <div className="bv-item">
              <strong>{isRtl ? 'المنتج الأساسي' : 'Primary Item'}</strong>
              <span>{isRtl ? 'مثلاً: كاميرا مراقبة' : 'e.g. CCTV Camera'}</span>
            </div>
            <span className="bv-op">+</span>
            <div className="bv-item">
              <strong>{isRtl ? 'منتج مكمل' : 'Addon Item'}</strong>
              <span>{isRtl ? 'مثلاً: هارد تسجيل' : 'e.g. Surveillance HDD'}</span>
            </div>
            <span className="bv-op">+</span>
            <div className="bv-item">
              <strong>{isRtl ? 'ملحق / كابل' : 'Accessory'}</strong>
              <span>{isRtl ? 'مثلاً: كابل + باور' : 'e.g. Cable + PSU'}</span>
            </div>
          </div>

          <div className="bv-result">
            <strong>{isRtl ? '= سعر الباقة المخفض + مدة صلاحية' : '= Discounted Bundle Price'}</strong>
            <span>
              {isRtl
                ? 'تظهر تلقائياً في صفحة كل منتج مشمول وتُضاف للعربة كباقة واحدة'
                : 'Auto-displayed on every included product page'}
            </span>
          </div>
        </div>
      </section>
    );
  }

  if (diagramType === 'orders_lifecycle') {
    return (
      <section className="guide-diagram-card">
        <div className="gdc-header">
          <div className="gdc-title">
            <div className="gdc-ico">
              <FaTruckFast />
            </div>
            <div>
              <h2>
                {isRtl
                  ? 'دورة حياة الطلب وحركة المخزون التلقائية'
                  : 'Order Fulfillment Lifecycle & Inventory Sync'}
              </h2>
              <p>
                {isRtl
                  ? 'تتبع كل مرحلة من لحظة طلب العميل وحتى التسليم أو المرتجع RMA'
                  : 'Every stage from placement to delivery or RMA return'}
              </p>
            </div>
          </div>
        </div>

        <div className="diagram-orders-pipeline">
          <div className="order-stage-box">
            <span className="os-pill new">1. NEW</span>
            <strong>{isRtl ? 'طلب جديد' : 'Order Placed'}</strong>
            <small>{isRtl ? 'حجز الكمية مؤقتاً في المخزن (Reserved)' : 'Stock reserved automatically'}</small>
          </div>
          <div className="order-stage-box">
            <span className="os-pill conf">2. CONFIRMED</span>
            <strong>{isRtl ? 'تأكيد الطلب' : 'Confirmed'}</strong>
            <small>{isRtl ? 'مراجعة بيانات العميل والمحافظة' : 'Verify address & payment'}</small>
          </div>
          <div className="order-stage-box">
            <span className="os-pill proc">3. PROCESSING</span>
            <strong>{isRtl ? 'جاري التجهيز' : 'Processing'}</strong>
            <small>{isRtl ? 'تغليف المنتجات بالمستودع' : 'Picking & packing in WMS'}</small>
          </div>
          <div className="order-stage-box">
            <span className="os-pill ship">4. SHIPPED</span>
            <strong>{isRtl ? 'تم الشحن' : 'Shipped'}</strong>
            <small>{isRtl ? 'مع المندوب — يظهر بصفحة التتبع' : 'In transit • Live tracking'}</small>
          </div>
          <div className="order-stage-box">
            <span className="os-pill deliv">5. DELIVERED</span>
            <strong>{isRtl ? 'تم التسليم' : 'Delivered'}</strong>
            <small>{isRtl ? 'خصم فعلي للمخزون + قيد مالي' : 'Stock deducted + P&L posted'}</small>
          </div>
        </div>

        <div className="diagram-orders-pipeline" style={{ marginTop: '12px' }}>
          <div className="order-stage-box">
            <span className="os-pill proc">RMA 1. REQUESTED</span>
            <strong>{isRtl ? 'طلب مرتجع' : 'Return Requested'}</strong>
            <small>{isRtl ? 'من /admin/orders أو /admin/returns' : 'From Orders or Returns'}</small>
          </div>
          <div className="order-stage-box">
            <span className="os-pill new">RMA 2. APPROVED</span>
            <strong>{isRtl ? 'اعتماد المرتجع' : 'Approved'}</strong>
            <small>{isRtl ? 'إشعار بالبريد للعميل تلقائياً' : 'Auto-emails customer'}</small>
          </div>
          <div className="order-stage-box">
            <span className="os-pill conf">RMA 3. RECEIVED</span>
            <strong>{isRtl ? 'استلام بالمستودع' : 'In Warehouse'}</strong>
            <small>{isRtl ? 'وصول الشحنة المرتجعة' : 'Package arrived at WMS'}</small>
          </div>
          <div className="order-stage-box">
            <span className="os-pill ship">RMA 4. QC INSPECT</span>
            <strong>{isRtl ? 'فحص الجودة (QC)' : 'QC Inspection'}</strong>
            <small>{isRtl ? 'إرجاع للمتاح أو نقل للتوالف' : 'Restock available or damaged'}</small>
          </div>
          <div className="order-stage-box">
            <span className="os-pill deliv">RMA 5. REFUNDED</span>
            <strong>{isRtl ? 'تسوية ورد المبلغ' : 'Refunded'}</strong>
            <small>{isRtl ? 'خصم من المبيعات والأرباح + إيميل' : 'Deducted from P&L + Email'}</small>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="guide-diagram-card">
      <div className="gdc-header">
        <div className="gdc-title">
          <div className="gdc-ico">
            <FaChartLine />
          </div>
          <div>
            <h2>
              {isRtl
                ? 'منظومة العمليات المالية والتسويق والخدمات'
                : 'Finance, Promotions, Hero Slider & Services Hub'}
            </h2>
            <p>
              {isRtl
                ? 'اضغط على أي بطاقة للانتقال المباشر إلى إدارتها في لوحة التحكم'
                : 'Click any module card to jump directly to its Admin tool'}
            </p>
          </div>
        </div>
      </div>

      <div className="diagram-ops-grid">
        <Link href="/admin/finance" className="ops-mini-card">
          <strong>{isRtl ? 'الدفتر المالي (P&L)' : 'Financial Ledger'}</strong>
          <span>{isRtl ? 'الإيرادات، التكاليف، صافي الربح، والمرتجعات.' : 'Revenue, COGS, Net Profit & Refunds.'}</span>
        </Link>
        <Link href="/admin/coupons" className="ops-mini-card">
          <strong>{isRtl ? 'كوبونات الخصم' : 'Promo Coupons'}</strong>
          <span>{isRtl ? 'أكواد خصم بنسبة أو مبلغ ثابت وحد أدنى للطلب.' : 'Percentage or fixed discount codes.'}</span>
        </Link>
        <Link href="/admin/slider" className="ops-mini-card">
          <strong>{isRtl ? 'سلايدر الرئيسية' : 'Hero Slider'}</strong>
          <span>{isRtl ? 'تحديث بانرات الصفحة الرئيسية والروابط.' : 'Update homepage banners & CTAs.'}</span>
        </Link>
        <Link href="/admin/services" className="ops-mini-card">
          <strong>{isRtl ? 'الخدمات الفنية' : 'Technical Services'}</strong>
          <span>{isRtl ? 'إضافة وتعديل خدمات التركيب والصيانة.' : 'Manage installation & support services.'}</span>
        </Link>
      </div>
    </section>
  );
}
