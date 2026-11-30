'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  FaArrowLeft,
  FaArrowRight,
  FaLightbulb,
  FaBookOpen,
} from 'react-icons/fa6';
import GuideShell from '../_components/GuideShell';
import GuideDiagram, { GuideSectionIcon } from '../_components/GuideDiagram';
import { GUIDE_SECTIONS } from '../_components/guideData';

export default function AdminGuideSectionPage() {
  const params = useParams();
  const slug = Array.isArray(params?.section) ? params.section[0] : params?.section || '';

  const sectionIdx = GUIDE_SECTIONS.findIndex((s) => s.slug === slug);
  const section = sectionIdx >= 0 ? GUIDE_SECTIONS[sectionIdx] : null;
  const prevSection = sectionIdx > 0 ? GUIDE_SECTIONS[sectionIdx - 1] : null;
  const nextSection =
    sectionIdx >= 0 && sectionIdx < GUIDE_SECTIONS.length - 1
      ? GUIDE_SECTIONS[sectionIdx + 1]
      : null;

  return (
    <GuideShell activeSlug={section?.slug || 'overview'}>
      {({ isRtl }) => {
        const ForwardArrow = isRtl ? FaArrowLeft : FaArrowRight;
        const BackwardArrow = isRtl ? FaArrowRight : FaArrowLeft;

        if (!section) {
          return (
            <section className="guide-diagram-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
              <FaBookOpen size={34} style={{ color: '#0057C2', marginBottom: '12px' }} />
              <h2 style={{ margin: '0 0 8px', fontWeight: 900 }}>
                {isRtl ? 'لم يتم العثور على هذا الفصل في كتيّب التعليمات' : 'Guide Chapter Not Found'}
              </h2>
              <p style={{ color: '#64748b', marginBottom: '20px' }}>
                {isRtl
                  ? 'يمكنك العودة لصفحة الدليل الرئيسية لاختيار القسم المطلوب.'
                  : 'Return to the main Operations Manual to browse all chapters.'}
              </p>
              <Link
                href="/admin/guide"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 20px',
                  borderRadius: '10px',
                  background: '#0057C2',
                  color: '#fff',
                  textDecoration: 'none',
                  fontWeight: 800,
                }}
              >
                <span>{isRtl ? 'العودة لكتيّب التعليمات' : 'Back to Manual'}</span>
              </Link>
            </section>
          );
        }

        return (
          <>
            {/* Section Hero Header with Direct Quick Links */}
            <section className="guide-hero-banner">
              <div className="gh-text">
                <span className="gh-eyebrow">
                  <GuideSectionIcon iconKey={section.iconKey} />
                  <span>{isRtl ? section.badgeAr : section.badgeEn}</span>
                </span>
                <h1>{isRtl ? section.titleAr : section.titleEn}</h1>
                <p>{isRtl ? section.summaryAr : section.summaryEn}</p>
              </div>

              <div className="gh-quick-actions">
                {section.quickLinks.map((ql) => (
                  <Link
                    key={ql.href}
                    href={ql.href}
                    className={`gh-btn ${ql.primary ? 'primary' : 'secondary'}`}
                  >
                    <span>{isRtl ? ql.labelAr : ql.labelEn}</span>
                    <ForwardArrow size={11} />
                  </Link>
                ))}
              </div>
            </section>

            {/* Graphical Visual Diagram for This Section */}
            <GuideDiagram diagramType={section.diagramType} isRtl={isRtl} />

            {/* Detailed Step-by-Step Guide Cards */}
            <section className="guide-steps-list" aria-label="Step-by-step instructions">
              {section.steps.map((step) => (
                <article key={step.num} className="guide-step-row-card">
                  <div className="step-badge-num">{step.num}</div>

                  <div className="step-content">
                    <h3>{isRtl ? step.titleAr : step.titleEn}</h3>
                    <p>{isRtl ? step.descAr : step.descEn}</p>
                    <div className="step-tip-box">
                      <FaLightbulb size={12} />
                      <span>{isRtl ? step.tipAr : step.tipEn}</span>
                    </div>
                  </div>

                  <Link href={step.actionHref} className="step-action-link">
                    <span>{isRtl ? step.actionLabelAr : step.actionLabelEn}</span>
                    <ForwardArrow size={11} />
                  </Link>
                </article>
              ))}
            </section>

            {/* Previous / Next Chapter Navigation */}
            <div className="guide-chapter-pager">
              {prevSection ? (
                <Link href={`/admin/guide/${prevSection.slug}`} className="pager-btn">
                  <BackwardArrow size={12} />
                  <span>
                    {isRtl ? 'السابق:' : 'Previous:'}{' '}
                    {isRtl ? prevSection.titleAr : prevSection.titleEn}
                  </span>
                </Link>
              ) : (
                <Link href="/admin/guide" className="pager-btn">
                  <BackwardArrow size={12} />
                  <span>{isRtl ? 'فهرس كتيّب التعليمات' : 'Manual Overview'}</span>
                </Link>
              )}

              {nextSection && (
                <Link href={`/admin/guide/${nextSection.slug}`} className="pager-btn">
                  <span>
                    {isRtl ? 'الفصل التالي:' : 'Next:'}{' '}
                    {isRtl ? nextSection.titleAr : nextSection.titleEn}
                  </span>
                  <ForwardArrow size={12} />
                </Link>
              )}
            </div>
          </>
        );
      }}
    </GuideShell>
  );
}
