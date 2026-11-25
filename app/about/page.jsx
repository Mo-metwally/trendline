'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import Navbar from '@/src/components/common/Navbar/Navbar';
import Footer from '@/src/components/common/Footer/Footer';
import { BrandLogoFallback } from '@/src/components/common/GlobalBrandLoader/GlobalBrandLoader';
import useTrendlineLang, { formatLangHref } from '@/src/hooks/useTrendlineLang';
import {
  FaHouse,
  FaChevronLeft,
  FaChevronRight,
  FaAward,
  FaMicrochip,
  FaNetworkWired,
  FaShieldHalved,
  FaBuilding,
} from 'react-icons/fa6';
import './AboutPage.scss';

function AboutPageContent() {
  const { lang, isRtl, setLang } = useTrendlineLang('ar');

  return (
    <div className="about-page-wrapper" dir={isRtl ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <Navbar lang={lang} onToggleLang={setLang} />

      <main className="about-main-container">
        <nav className="about-breadcrumbs" aria-label="Breadcrumb">
          <Link href={formatLangHref('/', lang)}>
            <FaHouse size={13} />
            <span>{isRtl ? 'الرئيسية' : 'Home'}</span>
          </Link>
          {isRtl ? <FaChevronLeft size={10} /> : <FaChevronRight size={10} />}
          <span className="current">{isRtl ? 'من نحن' : 'About Us'}</span>
        </nav>

        {/* Story Hero */}
        <section className="about-hero-card">
          <div className="eyebrow-badge">
            <FaBuilding size={12} />
            <span>{isRtl ? 'ترندلاين سيستمز — تأسست عام 2019' : 'TRENDLINE Systems — Est. 2019'}</span>
          </div>

          <h1>
            {isRtl
              ? 'شريكك الموثوق للأجهزة الاحترافية، الشبكات، والحلول التكنولوجية في مصر'
              : 'Your Trusted Partner for Enterprise Hardware, Networking & Smart Tech in Egypt'}
          </h1>

          <p className="lead-paragraph">
            {isRtl
              ? 'انطلقت شركة TRENDLINE Systems من قلب القاهرة (مول البستان التجاري - باب اللوق) برؤية واضحة: توفير أحدث أجهزة الكمبيوتر، محطات العمل الهندسية، معدات الشبكات، وأنظمة المراقبة الذكية الأصلية 100% بضمان الوكلاء المعتمدين، مع تجربة شراء إلكترونية وهندسية تجمع بين الثقة والسرعة والدعم الفني الحقيقي لما بعد البيع.'
              : 'Founded in Downtown Cairo (El-Bostan Mall), TRENDLINE Systems delivers 100% genuine computers, workstations, enterprise networking gear, and smart security systems backed by official distributor warranties and dedicated engineering support.'}
          </p>

          <div className="about-stats-row">
            <div className="stat-tile">
              <strong>+2019</strong>
              <span>{isRtl ? 'خبرة ممتدة في السوق المصري' : 'Serving the Egyptian market'}</span>
            </div>
            <div className="stat-tile">
              <strong>100%</strong>
              <span>{isRtl ? 'منتجات أصلية بضمان الوكيل' : 'Genuine agent-warranted gear'}</span>
            </div>
            <div className="stat-tile">
              <strong>27</strong>
              <span>{isRtl ? 'محافظة نغطيها بالشحن المؤمّن' : 'Governorates covered nationwide'}</span>
            </div>
            <div className="stat-tile">
              <strong>14 {isRtl ? 'يوماً' : 'Days'}</strong>
              <span>{isRtl ? 'ضمان استبدال واسترجاع مرن' : 'Consumer return protection'}</span>
            </div>
          </div>
        </section>

        {/* Core Pillars */}
        <section className="about-pillars-section">
          <div className="sec-title-block">
            <h2>{isRtl ? 'لماذا يثق الأفراد والشركات في ترندلاين؟' : 'Why Customers & Businesses Choose Us'}</h2>
            <p>
              {isRtl
                ? 'نلتزم بمعايير جودة صارمة في اختيار وتجهيز كل قطعة هاردوير تخرج من مستودعاتنا.'
                : 'Strict quality standards across procurement, testing, and nationwide fulfillment.'}
            </p>
          </div>

          <div className="pillars-grid">
            <div className="pillar-card">
              <div className="p-icon">
                <FaAward size={20} />
              </div>
              <div className="p-body">
                <h3>{isRtl ? 'أصالة مضمونة وفواتير رسمية معتمدة' : 'Certified Authenticity & Official Invoices'}</h3>
                <p>
                  {isRtl
                    ? 'جميع المنتجات جديدة بالكامل ومشمولة بضمان الوكلاء المحليين المعتمدين مع فاتورة مبيعات محاسبية رسمية تحفظ كافة حقوقك.'
                    : 'Every item is brand new with official local distributor warranty and a formal accounting sales invoice.'}
                </p>
              </div>
            </div>

            <div className="pillar-card">
              <div className="p-icon">
                <FaMicrochip size={20} />
              </div>
              <div className="p-body">
                <h3>{isRtl ? 'فحص هندسي وتوافقية كاملة' : 'Engineering Compatibility & Stress Testing'}</h3>
                <p>
                  {isRtl
                    ? 'يقدم مهندسونا استشارات فنية دقيقة لضمان توافق قطع التجميعات ومحطات العمل واختبار أدائها قبل التسليم.'
                    : 'Our engineers verify component compatibility and benchmark custom workstations before handover.'}
                </p>
              </div>
            </div>

            <div className="pillar-card">
              <div className="p-icon">
                <FaNetworkWired size={20} />
              </div>
              <div className="p-body">
                <h3>{isRtl ? 'توريدات وحلول متكاملة للشركات' : 'Corporate B2B & Network Infrastructure'}</h3>
                <p>
                  {isRtl
                    ? 'ندعم الشركات والمؤسسات بعروض أسعار رسمية وتوريد وتجهيز شبكات الإنترنت وأنظمة الأمان والمراقبة المتطورة.'
                    : 'Tailored corporate quotations, network infrastructure deployment, and commercial surveillance systems.'}
                </p>
              </div>
            </div>

            <div className="pillar-card">
              <div className="p-icon">
                <FaShieldHalved size={20} />
              </div>
              <div className="p-body">
                <h3>{isRtl ? 'خدمة ما بعد البيع وتتبع ذكي للطلبات' : 'Transparent Tracking & After-Sales Care'}</h3>
                <p>
                  {isRtl
                    ? 'متابعة حية لمراحل شحنتك عبر الموقع والبريد الإلكتروني مع تغليف مقاوم للصدمات ودعم فني متواصل.'
                    : 'Real-time order tracking, anti-shock protective packaging, and responsive technical support.'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Banner */}
        <section className="about-cta-banner">
          <div>
            <h3>{isRtl ? 'هل أنت مستعد لاستكشاف أحدث الأجهزة؟' : 'Ready to Explore Our Latest Hardware?'}</h3>
            <p>
              {isRtl
                ? 'تصفح كتالوج المنتجات الكامل أو تواصل مع فريق المبيعات لطلب استشارة أو عرض سعر.'
                : 'Browse our complete product catalog or reach out to our sales team for a custom quote.'}
            </p>
          </div>

          <div className="cta-btns">
            <Link href={formatLangHref('/products', lang)} className="btn-primary-cta">
              <span>{isRtl ? 'تصفح جميع المنتجات' : 'Browse Products'}</span>
            </Link>
            <Link href={formatLangHref('/services', lang)} className="btn-secondary-cta">
              <span>{isRtl ? 'استعرض خدماتنا الهندسية' : 'Our Services'}</span>
            </Link>
          </div>
        </section>
      </main>

      <Footer lang={lang} showContactTrust={true} />
    </div>
  );
}

export default function AboutPage() {
  return (
    <Suspense fallback={<BrandLogoFallback />}>
      <AboutPageContent />
    </Suspense>
  );
}
