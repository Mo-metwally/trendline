'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { AdminSidebar, AdminHeader } from '@/src/components/adminComponents';
import { CONTACT_EMAIL } from '@/src/utils/siteConfig';
import {
  FaBookOpen,
  FaChevronLeft,
  FaChevronRight,
  FaHouse,
  FaArrowLeft,
  FaArrowRight,
} from 'react-icons/fa6';
import { GUIDE_SECTIONS } from './guideData';
import { GuideSectionIcon } from './GuideDiagram';
import '../AdminGuide.scss';

export default function GuideShell({ activeSlug = 'overview', children }) {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [adminUser, setAdminUser] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [lang, setLang] = useState('ar');
  const isRtl = lang === 'ar';

  useEffect(() => {
    const hasTokenCookie = document.cookie
      .split('; ')
      .some(
        (row) =>
          row.startsWith('trendline_token=') ||
          row.startsWith('token=') ||
          row.startsWith('next-auth.session-token=')
      );

    const localUser = localStorage.getItem('trendline_admin_user');
    if (!hasTokenCookie && status === 'unauthenticated' && !localUser) {
      router.replace('/admin/login');
      return;
    }

    if (localUser) {
      try {
        setAdminUser(JSON.parse(localUser));
      } catch {}
    } else if (session?.user) {
      setAdminUser(session.user);
    } else {
      setAdminUser({ name: 'مدير المتجر', email: CONTACT_EMAIL, role: 'SUPER_ADMIN' });
    }
  }, [session, status, router]);

  const currentSection = GUIDE_SECTIONS.find((s) => s.slug === activeSlug) || null;
  const CrumbSep = isRtl ? FaChevronLeft : FaChevronRight;
  const BackArrow = isRtl ? FaArrowRight : FaArrowLeft;

  return (
    <div className="admin-portal-container" dir={isRtl ? 'rtl' : 'ltr'}>
      <AdminSidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        lang={lang}
      />

      <div className="admin-main-wrapper">
        <AdminHeader
          adminUser={adminUser}
          lang={lang}
          onToggleLanguage={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          isSidebarCollapsed={sidebarCollapsed}
        />

        <main className="admin-guide-body">
          {/* Top Breadcrumbs + Back to Dashboard */}
          <div className="guide-top-nav">
            <nav className="guide-breadcrumbs" aria-label="Breadcrumb">
              <Link href="/admin">
                <FaHouse size={12} />
                <span>{isRtl ? 'لوحة التحكم' : 'Dashboard'}</span>
              </Link>
              <CrumbSep className="sep" />
              {currentSection ? (
                <>
                  <Link href="/admin/guide">
                    <FaBookOpen size={12} />
                    <span>{isRtl ? 'كتيّب التعليمات' : 'Operations Manual'}</span>
                  </Link>
                  <CrumbSep className="sep" />
                  <span className="current">
                    {isRtl ? currentSection.titleAr : currentSection.titleEn}
                  </span>
                </>
              ) : (
                <span className="current">
                  {isRtl ? 'كتيّب تعليمات استخدام لوحة التحكم' : 'Admin Operations Manual'}
                </span>
              )}
            </nav>

            <Link href="/admin" className="guide-back-dash">
              <BackArrow size={12} />
              <span>{isRtl ? 'العودة للرئيسية (/admin)' : 'Back to Dashboard'}</span>
            </Link>
          </div>

          {/* Nested Routes Chapter Navigation Strip */}
          <nav className="guide-chapter-tabs" aria-label="Guide Chapters">
            <Link
              href="/admin/guide"
              className={`chapter-tab-pill ${activeSlug === 'overview' ? 'active' : ''}`}
            >
              <FaBookOpen size={13} />
              <span>{isRtl ? 'نظرة عامة والخريطة' : 'Overview & Map'}</span>
            </Link>
            {GUIDE_SECTIONS.map((sec) => (
              <Link
                key={sec.slug}
                href={`/admin/guide/${sec.slug}`}
                className={`chapter-tab-pill ${activeSlug === sec.slug ? 'active' : ''}`}
              >
                <GuideSectionIcon iconKey={sec.iconKey} />
                <span>{isRtl ? sec.titleAr : sec.titleEn}</span>
              </Link>
            ))}
          </nav>

          {typeof children === 'function' ? children({ lang, isRtl }) : children}
        </main>
      </div>
    </div>
  );
}
