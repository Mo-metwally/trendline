'use client';

import React from 'react';
import Link from 'next/link';
import {
  FaBookOpen,
  FaArrowLeft,
  FaArrowRight,
  FaRocket,
  FaPlus,
  FaFileZipper,
  FaTruckFast,
} from 'react-icons/fa6';
import GuideShell from './_components/GuideShell';
import GuideDiagram, { GuideSectionIcon } from './_components/GuideDiagram';
import { GUIDE_SECTIONS, SETUP_CHECKLIST } from './_components/guideData';

export default function AdminGuideHubPage() {
  return (
    <GuideShell activeSlug="overview">
      {({ isRtl }) => {
        const ArrowIcon = isRtl ? FaArrowLeft : FaArrowRight;

        return (
          <>
            {/* Hero Banner */}
            <section className="guide-hero-banner">
              <div className="gh-text">
                <span className="gh-eyebrow">
                  <FaBookOpen size={12} />
                  <span>
                    {isRtl
                      ? 'الدليل التفاعلي الشامل • TrendLine eg ERP'
                      : 'Interactive Operations Manual • TrendLine eg ERP'}
                  </span>
                </span>
                <h1>
                  {isRtl
                    ? 'كتيّب تعليمات استخدام لوحة تحكم TrendLine eg'
                    : 'TrendLine eg Admin & ERP Operations Manual'}
                </h1>
                <p>
                  {isRtl
                    ? 'شرح جرافيكي مفصّل بالخطوات والروابط السريعة لإدارة المنتجات، الرفع الجماعي ZIP، الأقسام والبراندات، الباقات، متابعة الطلبات، والمالية.'
                    : 'Graphical step-by-step manual with direct quick links covering products, bulk ZIP upload, categories, bundles, order fulfillment, and financials.'}
                </p>
              </div>

              <div className="gh-quick-actions">
                <Link href="/admin/products/add" className="gh-btn primary">
                  <FaPlus size={12} />
                  <span>{isRtl ? 'إضافة منتج' : 'Add Product'}</span>
                </Link>
                <Link href="/admin/products/import-guide" className="gh-btn secondary">
                  <FaFileZipper size={12} />
                  <span>{isRtl ? 'دليل ZIP' : 'ZIP Guide'}</span>
                </Link>
                <Link href="/admin/orders" className="gh-btn secondary">
                  <FaTruckFast size={12} />
                  <span>{isRtl ? 'الطلبات' : 'Orders'}</span>
                </Link>
              </div>
            </section>

            {/* 5-Step Store Setup Pipeline */}
            <section className="guide-setup-pipeline">
              <div className="gsp-head">
                <h2>
                  <FaRocket style={{ color: '#0057C2' }} />
                  <span>
                    {isRtl
                      ? 'خريطة العمل السريعة: الترتيب المثالي لإدارة المتجر'
                      : 'Quick-Start Workflow: Recommended Store Setup Order'}
                  </span>
                </h2>
                <span>
                  {isRtl
                    ? 'اضغط على أي خطوة للانتقال مباشرةً لصفحتها'
                    : 'Click any step to jump straight to its page'}
                </span>
              </div>

              <div className="gsp-steps-row">
                {SETUP_CHECKLIST.map((item) => (
                  <Link key={item.step} href={item.href} className="gsp-step-card">
                    <div>
                      <span className="step-num-pill">{item.step}</span>
                    </div>
                    <div>
                      <strong>{isRtl ? item.titleAr : item.titleEn}</strong>
                      <p>{isRtl ? item.descAr : item.descEn}</p>
                    </div>
                    <span className="step-go">
                      <span>{isRtl ? 'انتقل الآن' : 'Open'}</span>
                      <ArrowIcon size={10} />
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            {/* Visual Overview Diagram of Orders & Products */}
            <GuideDiagram diagramType="orders_lifecycle" isRtl={isRtl} />

            {/* Nested Chapters Directory Grid */}
            <section className="guide-chapters-grid" aria-label="Manual Chapters">
              {GUIDE_SECTIONS.map((sec) => (
                <article key={sec.slug} className="guide-chapter-card">
                  <div className="gcc-top">
                    <div
                      className="gcc-icon"
                      style={{
                        background: sec.bgSoft,
                        color: sec.color,
                        border: `1px solid ${sec.borderSoft}`,
                      }}
                    >
                      <GuideSectionIcon iconKey={sec.iconKey} />
                    </div>
                    <div>
                      <span
                        className="gcc-badge"
                        style={{
                          background: sec.bgSoft,
                          color: sec.color,
                        }}
                      >
                        {isRtl ? sec.badgeAr : sec.badgeEn}
                      </span>
                      <h3>{isRtl ? sec.titleAr : sec.titleEn}</h3>
                      <p>{isRtl ? sec.summaryAr : sec.summaryEn}</p>
                    </div>
                  </div>

                  <div className="gcc-quick-links">
                    {sec.quickLinks.map((ql) => (
                      <Link key={ql.href} href={ql.href} className="ql-chip">
                        <span>{isRtl ? ql.labelAr : ql.labelEn}</span>
                      </Link>
                    ))}

                    <Link href={`/admin/guide/${sec.slug}`} className="ql-open-chapter">
                      <span>{isRtl ? 'افتح الشرح التفصيلي' : 'Open Chapter'}</span>
                      <ArrowIcon size={11} />
                    </Link>
                  </div>
                </article>
              ))}
            </section>
          </>
        );
      }}
    </GuideShell>
  );
}
