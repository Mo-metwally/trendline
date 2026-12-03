'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import Navbar from '@/src/components/common/Navbar/Navbar';
import Footer from '@/src/components/common/Footer/Footer';
import { BrandLogoFallback } from '@/src/components/common/GlobalBrandLoader/GlobalBrandLoader';
import useTrendlineLang, { formatLangHref } from '@/src/hooks/useTrendlineLang';
import { CONTACT_EMAIL } from '@/src/utils/siteConfig';
import {
  FaHouse,
  FaChevronLeft,
  FaChevronRight,
  FaVideo,
  FaIdCardClip,
  FaFireExtinguisher,
  FaShieldHalved,
  FaServer,
  FaUserShield,
  FaLaptopCode,
  FaMicrochip,
  FaDesktop,
  FaChalkboardUser,
  FaNetworkWired,
  FaTowerBroadcast,
  FaComments,
  FaCompassDrafting,
  FaScrewdriverWrench,
  FaGears,
  FaAward,
  FaMedal,
  FaHandshakeAngle,
  FaLightbulb,
  FaScaleBalanced,
  FaBullseye,
  FaEye,
  FaBuilding,
  FaPhone,
  FaEnvelope,
  FaLocationDot,
  FaGlobe,
  FaWhatsapp,
  FaCopy,
  FaCheck,
  FaArrowLeft,
  FaArrowRight,
  FaLayerGroup,
} from 'react-icons/fa6';
import './AboutPage.scss';

const PRODUCTS_LIST = [
  {
    id: 'hd-cctv',
    domain: 'security',
    icon: FaVideo,
    title_ar: 'مراقبة الفيديو عالية الدقة',
    desc_ar: 'أنظمة المراقبة عالية الدقة لضمان سلامتك وأمنك.',
    title_en: 'HD Video Surveillance',
    desc_en: 'High-definition video surveillance systems to ensure your safety and security.',
  },
  {
    id: 'access-control',
    domain: 'security',
    icon: FaIdCardClip,
    title_ar: 'أنظمة التحكم في الدخول',
    desc_ar: 'حلول متقدمة للتحكم في الدخول لإدارة ومراقبة نقاط الدخول.',
    title_en: 'Access Control Systems',
    desc_en: 'Advanced access control solutions to manage and monitor facility entry points.',
  },
  {
    id: 'fire-alarm',
    domain: 'security',
    icon: FaFireExtinguisher,
    title_ar: 'أنظمة الإنذار بالحريق',
    desc_ar: 'أنظمة إنذار موثوقة للحماية من الحريق.',
    title_en: 'Fire Alarm Systems',
    desc_en: 'Reliable early-warning fire detection and alarm systems for life and asset protection.',
  },
  {
    id: 'security-systems',
    domain: 'security',
    icon: FaShieldHalved,
    title_ar: 'أنظمة الأمن',
    desc_ar: 'أنظمة أمن شاملة لحماية منشآتك.',
    title_en: 'Comprehensive Security Systems',
    desc_en: 'Integrated facility security systems engineered to safeguard your premises.',
  },
  {
    id: 'servers-nas',
    domain: 'network',
    icon: FaServer,
    title_ar: 'الخوادم وتخزين الشبكة NAS',
    desc_ar: 'حلول قوية للخوادم والتخزين الشبكي لإدارة البيانات.',
    title_en: 'Servers & NAS Storage',
    desc_en: 'Robust enterprise server and network-attached storage solutions for centralized data management.',
  },
  {
    id: 'firewalls',
    domain: 'network',
    icon: FaUserShield,
    title_ar: 'الجدران النارية',
    desc_ar: 'حلول جدران نارية متقدمة لحماية شبكتك من التهديدات الإلكترونية.',
    title_en: 'Enterprise Firewalls',
    desc_en: 'Next-generation firewall appliances to defend your network against cyber threats.',
  },
  {
    id: 'laptops-pcs',
    domain: 'computing',
    icon: FaLaptopCode,
    title_ar: 'أجهزة الكمبيوتر المحمولة وأجهزة الكمبيوتر',
    desc_ar: 'أجهزة الكمبيوتر المحمولة وأجهزة الكمبيوتر الشخصية عالية الأداء لتلبية جميع احتياجاتك الحوسبية.',
    title_en: 'Laptops & Desktop Computers',
    desc_en: 'High-performance laptops and desktop workstations built to meet all your computing demands.',
  },
  {
    id: 'pc-components',
    domain: 'computing',
    icon: FaMicrochip,
    title_ar: 'مكونات أجهزة الكمبيوتر',
    desc_ar: 'مجموعة واسعة من مكونات أجهزة الكمبيوتر لتحسين أداء نظامك.',
    title_en: 'PC Components & Hardware',
    desc_en: 'A wide range of genuine computer components to upgrade and maximize system performance.',
  },
  {
    id: 'monitors-tvs',
    domain: 'computing',
    icon: FaDesktop,
    title_ar: 'الشاشات وشاشات التلفاز',
    desc_ar: 'شاشات ذات جودة عالية لعرض واضح ونابض بالحياة.',
    title_en: 'Monitors & TV Displays',
    desc_en: 'High-clarity monitors and commercial TV displays for crisp, vibrant visuals.',
  },
  {
    id: 'interactive-screens',
    domain: 'computing',
    icon: FaChalkboardUser,
    title_ar: 'الشاشات التفاعلية',
    desc_ar: 'شاشات تفاعلية متطورة لعروض وتعاون مشوق.',
    title_en: 'Interactive Flat Panels',
    desc_en: 'Smart interactive touch displays designed for engaging presentations and collaboration.',
  },
  {
    id: 'fiber-utp',
    domain: 'network',
    icon: FaNetworkWired,
    title_ar: 'الألياف الضوئية وكابلات UTP',
    desc_ar: 'حلول ألياف ضوئية وUTP موثوقة لتوفير اتصال سلس.',
    title_en: 'Fiber Optics & UTP Cabling',
    desc_en: 'Dependable fiber optic and structured UTP cabling infrastructure for seamless connectivity.',
  },
  {
    id: 'wimax-ubiquiti',
    domain: 'network',
    icon: FaTowerBroadcast,
    title_ar: 'حلول WiMax وUbiquiti',
    desc_ar: 'حلول WiMax وUbiquiti متطورة للاتصالات اللاسلكية.',
    title_en: 'WiMax & Ubiquiti Solutions',
    desc_en: 'Advanced long-range WiMax and Ubiquiti wireless networking solutions.',
  },
];

const SERVICES_LIST = [
  {
    step: '01',
    icon: FaComments,
    title_ar: 'الاستشارات',
    desc_ar: 'استشارات خبراء لفهم وتلبية احتياجاتك الخاصة.',
    title_en: 'Consultation',
    desc_en: 'Expert engineering consultation to understand and fulfill your specific requirements.',
  },
  {
    step: '02',
    icon: FaCompassDrafting,
    title_ar: 'التصميم',
    desc_ar: 'حلول تصميم مخصصة لتلبية متطلباتك.',
    title_en: 'Design',
    desc_en: 'Tailored system architecture and custom design solutions built around your goals.',
  },
  {
    step: '03',
    icon: FaScrewdriverWrench,
    title_ar: 'التركيب',
    desc_ar: 'خدمات تركيب احترافية لضمان الأداء الأمثل.',
    title_en: 'Installation',
    desc_en: 'Professional on-site deployment and installation ensuring peak operational performance.',
  },
  {
    step: '04',
    icon: FaGears,
    title_ar: 'الصيانة',
    desc_ar: 'خدمات صيانة شاملة للحفاظ على أنظمتك تعمل بسلاسة.',
    title_en: 'Maintenance',
    desc_en: 'Comprehensive preventive and corrective maintenance to keep your systems running smoothly.',
  },
];

const WHY_CHOOSE_US = [
  {
    icon: FaAward,
    title_ar: 'الخبرة',
    desc_ar: 'فريقنا من المحترفين يتمتع بمعرفة واسعة وخبرة في تكامل الأنظمة.',
    title_en: 'Expertise',
    desc_en: 'Our team of seasoned professionals brings deep knowledge and hands-on experience in systems integration.',
  },
  {
    icon: FaMedal,
    title_ar: 'الجودة',
    desc_ar: 'نحن ملتزمون بتقديم منتجات وخدمات عالية الجودة تلبي معايير الصناعة.',
    title_en: 'Quality',
    desc_en: 'We are committed to delivering superior products and engineering services that meet global industry standards.',
  },
  {
    icon: FaHandshakeAngle,
    title_ar: 'تركيزنا على العميل',
    desc_ar: 'رضاك هو أولويتنا، نحن نقدم حلولًا مخصصة ودعمًا استثنائيًا.',
    title_en: 'Customer Focus',
    desc_en: 'Your satisfaction is our priority — we provide customized solutions backed by exceptional support.',
  },
  {
    icon: FaLightbulb,
    title_ar: 'الابتكار',
    desc_ar: 'نحن نستخدم أحدث التقنيات لتقديم حلول مبتكرة وفعالة.',
    title_en: 'Innovation',
    desc_en: 'We leverage the latest technologies to deliver forward-thinking, efficient solutions.',
  },
];

const CORE_VALUES = [
  {
    num: '01',
    icon: FaAward,
    title_ar: 'الخبرة',
    desc_ar: 'نوفر خبرات ومعارف واسعة في مجال تكامل الأنظمة لضمان تقديم أفضل الحلول لعملائنا.',
    title_en: 'Expertise',
    desc_en: 'Providing extensive knowledge in systems integration to ensure optimal solutions for our clients.',
  },
  {
    num: '02',
    icon: FaMedal,
    title_ar: 'الجودة',
    desc_ar: 'نلتزم بتقديم منتجات وخدمات عالية الجودة تتماشى مع معايير الصناعة.',
    title_en: 'Quality',
    desc_en: 'Committed to delivering high-grade products and services aligned with industry benchmarks.',
  },
  {
    num: '03',
    icon: FaHandshakeAngle,
    title_ar: 'تركيز على العميل',
    desc_ar: 'رضا العميل هو أولويتنا، نسعى لتقديم حلول مخصصة ودعم استثنائي.',
    title_en: 'Customer Centricity',
    desc_en: 'Client satisfaction comes first; we strive to offer tailored solutions and outstanding support.',
  },
  {
    num: '04',
    icon: FaLightbulb,
    title_ar: 'الابتكار',
    desc_ar: 'نستخدم أحدث التقنيات لتقديم حلول مبتكرة وفعالة.',
    title_en: 'Innovation',
    desc_en: 'Adopting cutting-edge technologies to build smart, effective infrastructure.',
  },
  {
    num: '05',
    icon: FaScaleBalanced,
    title_ar: 'النزاهة',
    desc_ar: 'نتعامل بشفافية وصدق في جميع جوانب عملنا.',
    title_en: 'Integrity',
    desc_en: 'Operating with complete transparency, honesty, and accountability across every aspect of our work.',
  },
];

function AboutPageContent() {
  const { lang, isRtl, setLang } = useTrendlineLang('ar');

  useEffect(() => {
    document.title = isRtl
      ? 'من نحن — عن ترندلاين سيستمز | Trendline Systems'
      : 'About Us — About Trendline Systems | Trendline Systems';
  }, [isRtl]);
  const [activeDomain, setActiveDomain] = useState('all');
  const [copiedField, setCopiedField] = useState('');

  const domainTabs = [
    { id: 'all', label_ar: 'جميع الحلول والمنتجات (12)', label_en: 'All Products & Solutions (12)' },
    { id: 'security', label_ar: 'الأنظمة الأمنية والتيار المنخفض', label_en: 'Security & Low-Current' },
    { id: 'network', label_ar: 'الشبكات والخوادم والاتصالات', label_en: 'Networking, Servers & Wireless' },
    { id: 'computing', label_ar: 'أجهزة الحوسبة والشاشات', label_en: 'Computing & Display Systems' },
  ];

  const visibleProducts =
    activeDomain === 'all'
      ? PRODUCTS_LIST
      : PRODUCTS_LIST.filter((item) => item.domain === activeDomain);

  const handleCopy = (value, fieldKey) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value);
      setCopiedField(fieldKey);
      setTimeout(() => setCopiedField(''), 2200);
    }
  };

  const ArrowIcon = isRtl ? FaArrowLeft : FaArrowRight;

  return (
    <div className="about-page-wrapper" dir={isRtl ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <Navbar lang={lang} onToggleLang={setLang} />

      <main className="about-main-container">
        {/* Breadcrumbs */}
        <nav className="about-breadcrumbs" aria-label="Breadcrumb">
          <Link href={formatLangHref('/', lang)}>
            <FaHouse size={13} />
            <span>{isRtl ? 'الرئيسية' : 'Home'}</span>
          </Link>
          {isRtl ? <FaChevronLeft size={10} /> : <FaChevronRight size={10} />}
          <span className="current">{isRtl ? 'من نحن' : 'About Us'}</span>
        </nav>

        {/* ================================================================
            1. ARCHITECTURAL THESIS HERO — WELCOME TO TRENDLINE
            ================================================================ */}
        <section className="about-hero-showcase">
          <div className="hero-blueprint-bg" aria-hidden="true" />

          <div className="hero-content-grid">
            <div className="hero-text-col">
              <div className="eyebrow-badge">
                <FaLayerGroup size={12} />
                <span>Trendline Systems</span>
              </div>

              <h1>
                {isRtl ? (
                  <>
                    أول وأفضل <span className="brand-accent">متجر إلكتروني معتمد</span> لأجهزة تكنولوجيا المعلومات في مصر
                  </>
                ) : (
                  <>
                    Egypt&apos;s First and Top <span className="brand-accent">Authorized IT Devices</span> Online Store
                  </>
                )}
              </h1>

              <p className="hero-lead">
                {isRtl
                  ? 'ترندلاين سيستمز هي وجهتك الإلكترونية المعتمدة والموثوقة في مصر لأجهزة تكنولوجيا المعلومات، حيث تضم علامات تجارية رائدة تشمل Hikvision وDahua وUniview وUniarch وWIZnet وBosch وHoneywell وPanduit وPremiumline وD-Link وCisco وRuijie وTP-Link وLegrand، بالإضافة إلى حلول الألياف الضوئية.'
                  : "Trendline Systems is Egypt's authorized and trusted online destination for IT devices, with brands including Hikvision, Dahua, Uniview, Uniarch, WIZnet, Bosch, Honeywell, Panduit, Premiumline, D-Link, Cisco, Ruijie, TP-Link, and Legrand, as well as fiber optics solutions."}
              </p>

              <div className="hero-cta-cluster">
                <Link href={formatLangHref('/products', lang)} className="btn-hero-primary">
                  <span>{isRtl ? 'استعرض كتالوج المنتجات' : 'Explore Product Catalog'}</span>
                  <ArrowIcon size={13} />
                </Link>
                <Link href={formatLangHref('/services', lang)} className="btn-hero-secondary">
                  <span>{isRtl ? 'خدماتنا الهندسية' : 'Engineering Services'}</span>
                </Link>
                <a href="#about-contact" className="btn-hero-ghost">
                  <FaPhone size={13} />
                  <span>{isRtl ? 'تواصل معنا' : 'Contact Us'}</span>
                </a>
              </div>
            </div>

            {/* Lifecycle Telemetry Panel */}
            <div className="hero-lifecycle-panel">
              <div className="panel-head">
                <span className="panel-tag">{isRtl ? 'منهجية العمل المتكاملة' : 'Turnkey Integration Lifecycle'}</span>
                <strong>{isRtl ? 'حلول شاملة من الفكرة للتشغيل' : 'End-to-End Engineering Execution'}</strong>
              </div>
              <div className="lifecycle-steps-mini">
                {SERVICES_LIST.map((srv) => {
                  const IconComp = srv.icon;
                  return (
                    <div key={srv.step} className="mini-step-row">
                      <span className="step-idx">{srv.step}</span>
                      <div className="step-icon-box">
                        <IconComp size={15} />
                      </div>
                      <div className="step-txt">
                        <strong>{isRtl ? srv.title_ar : srv.title_en}</strong>
                        <span>{isRtl ? srv.desc_ar : srv.desc_en}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            2. WHO WE ARE + MISSION & FUTURE VISION (EDITORIAL BENTO)
            ================================================================ */}
        <section className="about-identity-bento">
          {/* من هي الشركة */}
          <article className="identity-card who-we-are-card">
            <div className="card-top-label">
              <div className="icon-badge primary">
                <FaBuilding size={18} />
              </div>
              <span className="kicker">{isRtl ? 'نبذة تعريفية' : 'Company Profile'}</span>
            </div>
            <h2>{isRtl ? 'من هي الشركة' : 'Who We Are'}</h2>
            <p>
              {isRtl
                ? 'Trendline هي الشركة الرائدة في مجال تكامل الأنظمة المتخصصة في حلول التيار المنخفض. نقدم مجموعة شاملة من المنتجات والخدمات التي تتراوح من أنظمة المراقبة بالفيديو عالية الدقة إلى حلول الاتصال اللاسلكي المتقدمة مثل WiMax و Ubiquiti. بفضل فريقنا المحترف وخبرتنا الواسعة، نلتزم بتقديم حلول مخصصة تتناسب مع احتياجات كل عميل.'
                : 'Trendline is a leading systems integration company specializing in low-current solutions. We offer a comprehensive range of products and services spanning from high-definition video surveillance systems to advanced wireless communication solutions such as WiMax and Ubiquiti. Backed by our professional team and extensive experience, we are dedicated to delivering tailored solutions suited to each client’s needs.'}
            </p>
            <div className="identity-highlights">
              <span className="hl-pill">{isRtl ? 'تكامل الأنظمة الذكية' : 'Smart Systems Integration'}</span>
              <span className="hl-pill">{isRtl ? 'حلول التيار المنخفض' : 'Low-Current Infrastructure'}</span>
              <span className="hl-pill">WiMax & Ubiquiti</span>
              <span className="hl-pill">{isRtl ? 'مراقبة عالية الدقة' : 'HD Surveillance'}</span>
            </div>
          </article>

          {/* مهمة الشركة */}
          <article className="identity-card mission-card">
            <div className="card-top-label">
              <div className="icon-badge cobalt">
                <FaBullseye size={18} />
              </div>
              <span className="kicker">{isRtl ? 'رسالتنا ومهمتنا' : 'Our Mission'}</span>
            </div>
            <h2>{isRtl ? 'مهمة الشركة' : 'Company Mission'}</h2>
            <p>
              {isRtl
                ? 'في Trendline، نسعى جاهدين لتوفير حلول تكاملية متكاملة ذات تيار منخفض، من خلال تقديم استشارات احترافية، وتصميم مخصص، وتركيب احترافي، وخدمات صيانة شاملة تلبي جميع احتياجاتك التكنولوجية والأمنية.'
                : 'At Trendline, we strive to deliver complete integrated low-current solutions by providing professional consultation, custom system design, expert installation, and comprehensive maintenance services that fulfill all your technological and security needs.'}
            </p>
          </article>

          {/* رؤية الشركة المستقبلية */}
          <article className="identity-card vision-card">
            <div className="card-top-label">
              <div className="icon-badge dark">
                <FaEye size={18} />
              </div>
              <span className="kicker">{isRtl ? 'تطلعاتنا للمستقبل' : 'Future Outlook'}</span>
            </div>
            <h2>{isRtl ? 'رؤية الشركة المستقبلية' : 'Future Vision'}</h2>
            <p>
              {isRtl
                ? 'نتطلع في Trendline إلى أن نكون الشركة الرائدة في تقديم حلول التيار المنخفض المتكاملة في المنطقة، من خلال الابتكار المستمر وتبني أحدث التقنيات، مع الحفاظ على أعلى معايير الجودة ورضا العملاء. نسعى لتوسيع نطاق خدماتنا ومنتجاتنا لتلبية الاحتياجات المتنامية لعملائنا في عالم التكنولوجيا المتطور بسرعة.'
                : 'At Trendline, we aspire to be the region’s premier provider of integrated low-current solutions through continuous innovation and the adoption of cutting-edge technologies, while upholding the highest standards of quality and customer satisfaction. We aim to continually expand our services and product portfolio to meet our clients’ evolving demands in a rapidly advancing technological world.'}
            </p>
          </article>
        </section>

        {/* ================================================================
            3. OUR PRODUCTS & SERVICES (منتجاتنا وخدماتنا)
            ================================================================ */}
        <section className="about-offerings-section">
          <div className="section-heading-bar">
            <div className="heading-copy">
              <span className="sec-eyebrow">{isRtl ? 'منظومة الحلول المتكاملة' : 'Solutions Portfolio'}</span>
              <h2>{isRtl ? 'منتجاتنا وخدماتنا' : 'Our Products & Services'}</h2>
              <p>
                {isRtl
                  ? 'في ترندلاين، نقدم مجموعة متنوعة من المنتجات والخدمات المصممة لتلبية متطلباتك الخاصة. إليك لمحة عما نقدمه:'
                  : 'At Trendline, we offer a diverse portfolio of products and engineering services designed to meet your exact requirements. Here is an overview of what we deliver:'}
              </p>
            </div>
          </div>

          {/* 3A. المنتجات (12 Specialized Lines) */}
          <div className="sub-section-header">
            <div className="sub-label-wrap">
              <span className="sub-num">01</span>
              <h3>{isRtl ? 'المنتجات والأنظمة التقنية' : 'Products & Technical Systems'}</h3>
            </div>

            <div className="domain-filter-pills" role="tablist" aria-label={isRtl ? 'تصنيف المنتجات' : 'Product domains'}>
              {domainTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeDomain === tab.id}
                  className={`domain-pill ${activeDomain === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveDomain(tab.id)}
                >
                  {isRtl ? tab.label_ar : tab.label_en}
                </button>
              ))}
            </div>
          </div>

          <div className="products-catalog-matrix">
            {visibleProducts.map((prod, idx) => {
              const IconComp = prod.icon;
              const displayIdx = String(idx + 1).padStart(2, '0');
              return (
                <div key={prod.id} className="product-solution-card">
                  <div className="card-head-row">
                    <div className="prod-icon-wrap">
                      <IconComp size={19} />
                    </div>
                    <span className="prod-index">{displayIdx}</span>
                  </div>
                  <h4>{isRtl ? prod.title_ar : prod.title_en}</h4>
                  <p>{isRtl ? prod.desc_ar : prod.desc_en}</p>
                </div>
              );
            })}
          </div>

          {/* 3B. الخدمات (4 Engineering Services) */}
          <div className="sub-section-header services-sub-header">
            <div className="sub-label-wrap">
              <span className="sub-num">02</span>
              <h3>{isRtl ? 'الخدمات الهندسية والفنية' : 'Engineering & Technical Services'}</h3>
            </div>
            <Link href={formatLangHref('/services', lang)} className="sub-action-link">
              <span>{isRtl ? 'استكشف تفاصيل الخدمات' : 'View Full Services'}</span>
              <ArrowIcon size={12} />
            </Link>
          </div>

          <div className="services-stage-grid">
            {SERVICES_LIST.map((srv) => {
              const IconComp = srv.icon;
              return (
                <div key={srv.step} className="service-stage-card">
                  <div className="stage-top">
                    <span className="stage-number">{srv.step}</span>
                    <div className="stage-icon">
                      <IconComp size={20} />
                    </div>
                  </div>
                  <h4>{isRtl ? srv.title_ar : srv.title_en}</h4>
                  <p>{isRtl ? srv.desc_ar : srv.desc_en}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ================================================================
            4. WHY CHOOSE US (لماذا تختارنا)
            ================================================================ */}
        <section className="about-why-section">
          <div className="section-heading-bar compact">
            <div className="heading-copy">
              <span className="sec-eyebrow">{isRtl ? 'مزايا الشراكة معنا' : 'The Trendline Advantage'}</span>
              <h2>{isRtl ? 'لماذا تختارنا' : 'Why Choose Us'}</h2>
            </div>
          </div>

          <div className="why-choose-grid">
            {WHY_CHOOSE_US.map((item, idx) => {
              const IconComp = item.icon;
              return (
                <div key={idx} className="why-card">
                  <div className="why-icon">
                    <IconComp size={20} />
                  </div>
                  <div className="why-body">
                    <h3>{isRtl ? item.title_ar : item.title_en}</h3>
                    <p>{isRtl ? item.desc_ar : item.desc_en}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ================================================================
            5. CORE COMPANY VALUES (القيم الأساسية للشركة)
            ================================================================ */}
        <section className="about-values-section">
          <div className="values-banner-shell">
            <div className="values-header">
              <span className="sec-eyebrow light">{isRtl ? 'مبادئنا الراسخة' : 'Our Guiding Principles'}</span>
              <h2>{isRtl ? 'القيم الأساسية للشركة' : 'Core Company Values'}</h2>
              <p>
                {isRtl
                  ? 'نرتكز في كل مشروع وشراكة على خمس قيم جوهرية تقود جودة العمل وتضمن ثقة عملائنا على المدى الطويل.'
                  : 'Every project and client partnership at Trendline is anchored by five core values that govern our engineering quality and integrity.'}
              </p>
            </div>

            <div className="values-five-grid">
              {CORE_VALUES.map((val) => {
                const IconComp = val.icon;
                return (
                  <div key={val.num} className="value-pillar-card">
                    <div className="val-top">
                      <span className="val-num">{val.num}</span>
                      <div className="val-icon">
                        <IconComp size={17} />
                      </div>
                    </div>
                    <h3>{isRtl ? val.title_ar : val.title_en}</h3>
                    <p>{isRtl ? val.desc_ar : val.desc_en}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================
            6. CONTACT US & SHOWROOM COMMAND DOCK (اتصل بنا)
            ================================================================ */}
        <section id="about-contact" className="about-contact-dock">
          <div className="contact-dock-header">
            <div>
              <span className="sec-eyebrow">{isRtl ? 'تواصل مباشر مع فريق ترندلاين' : 'Direct Communication'}</span>
              <h2>
                {isRtl
                  ? 'اتصل بنا: لديك أسئلة أو تحتاج إلى مساعدة ؟ تواصل معنا !'
                  : 'Contact Us: Have Questions or Need Assistance? Reach Out Today!'}
              </h2>
            </div>

            <div className="quick-contact-actions">
              <a
                href="https://wa.me/201281717577"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-whatsapp-direct"
              >
                <FaWhatsapp size={17} />
                <span>{isRtl ? 'محادثة واتساب فورية' : 'Chat via WhatsApp'}</span>
              </a>
              <a href="tel:+201281717577" className="btn-call-direct">
                <FaPhone size={14} />
                <span dir="ltr">+0201281717577</span>
              </a>
            </div>
          </div>

          <div className="contact-cards-grid">
            {/* الهاتف */}
            <div className="contact-info-tile">
              <div className="tile-icon">
                <FaPhone size={17} />
              </div>
              <div className="tile-content">
                <span className="tile-label">{isRtl ? 'الهاتف' : 'Phone'}</span>
                <a href="tel:+201281717577" className="tile-value ltr-val" dir="ltr">
                  +0201281717577
                </a>
              </div>
              <button
                type="button"
                className={`copy-chip ${copiedField === 'phone' ? 'copied' : ''}`}
                onClick={() => handleCopy('+0201281717577', 'phone')}
                title={isRtl ? 'نسخ رقم الهاتف' : 'Copy phone number'}
              >
                {copiedField === 'phone' ? <FaCheck size={12} /> : <FaCopy size={12} />}
              </button>
            </div>

            {/* البريد الإلكتروني */}
            <div className="contact-info-tile">
              <div className="tile-icon">
                <FaEnvelope size={17} />
              </div>
              <div className="tile-content">
                <span className="tile-label">{isRtl ? 'البريد الإلكتروني' : 'Email Address'}</span>
                <a href={`mailto:${CONTACT_EMAIL}`} className="tile-value ltr-val" dir="ltr">
                  {CONTACT_EMAIL}
                </a>
              </div>
              <button
                type="button"
                className={`copy-chip ${copiedField === 'email' ? 'copied' : ''}`}
                onClick={() => handleCopy(CONTACT_EMAIL, 'email')}
                title={isRtl ? 'نسخ البريد الإلكتروني' : 'Copy email'}
              >
                {copiedField === 'email' ? <FaCheck size={12} /> : <FaCopy size={12} />}
              </button>
            </div>

            {/* العناوين والفروع */}
            <div className="contact-info-tile address-tile">
              <div className="tile-icon">
                <FaLocationDot size={18} />
              </div>
              <div className="tile-content">
                <span className="tile-label">{isRtl ? 'فروع ومعارض ترندلاين' : 'Showroom Branches'}</span>
                <p className="tile-value">
                  {isRtl
                    ? '• متجر صابر - الطابق السفلي - مول البستان - 5 شارع يوسف الجندي - باب اللوق'
                    : '• Saber Store - Lower Ground Floor - El-Bostan Mall - 5 Youssef El-Gendy St. - Bab El-Louk, Cairo'}
                  <br />
                  {isRtl
                    ? '• ١٦٧ شارع التحرير - باب اللوق - وسط البلد'
                    : '• 167 El-Tahrir St. - Bab El-Louk - Downtown, Cairo'}
                </p>
              </div>
            </div>

            {/* الموقع الإلكتروني */}
            <div className="contact-info-tile">
              <div className="tile-icon">
                <FaGlobe size={17} />
              </div>
              <div className="tile-content">
                <span className="tile-label">{isRtl ? 'الموقع الإلكتروني' : 'Official Website'}</span>
                <a
                  href="https://trendlineeg.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tile-value ltr-val"
                  dir="ltr"
                >
                  https://trendlineeg.com
                </a>
              </div>
            </div>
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
