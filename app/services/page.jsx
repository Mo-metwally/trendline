'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import Navbar from '@/src/components/common/Navbar/Navbar';
import Footer from '@/src/components/common/Footer/Footer';
import useTrendlineLang, { formatLangHref } from '@/src/hooks/useTrendlineLang';
import { getApiHost } from '@/src/utils/apiConfig';
import { getServiceCardTheme } from '@/src/utils/serviceTheme';
import {
  FaHouse,
  FaChevronLeft,
  FaChevronRight,
  FaScrewdriverWrench,
  FaMagnifyingGlass,
  FaServer,
  FaVideo,
  FaNetworkWired,
  FaWrench,
  FaShieldHalved,
  FaCircleCheck,
  FaPhone,
  FaWhatsapp,
  FaXmark,
  FaArrowLeft,
  FaArrowRight,
  FaComments,
} from 'react-icons/fa6';
import './ServicesPage.scss';

function getServiceIcon(type = '') {
  switch (type) {
    case 'server':
      return <FaServer />;
    case 'cctv':
      return <FaVideo />;
    case 'network':
      return <FaNetworkWired />;
    case 'support':
      return <FaScrewdriverWrench />;
    default:
      return <FaWrench />;
  }
}

function ServicesPageContent() {
  const { lang, isRtl, setLang } = useTrendlineLang('ar');
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedService, setSelectedService] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function fetchServices() {
      setLoading(true);
      try {
        const apiHost = getApiHost();
        const res = await fetch(`${apiHost}/api/v1/services?is_active=true&limit=50`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data)) {
            if (isMounted) {
              setServices(json.data);
            }
            return;
          }
        }
      } catch (err) {
        console.warn('Could not load services from API:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }

      if (isMounted) {
        setServices([]);
        setLoading(false);
      }
    }

    fetchServices();
    return () => {
      isMounted = false;
    };
  }, []);

  // Filter services by search
  const filteredServices = services.filter((srv) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const nameAr = (srv.name_ar || '').toLowerCase();
    const nameEn = (srv.name_en || '').toLowerCase();
    const descAr = (srv.short_desc_ar || '').toLowerCase();
    const descEn = (srv.short_desc_en || '').toLowerCase();
    return nameAr.includes(q) || nameEn.includes(q) || descAr.includes(q) || descEn.includes(q);
  });

  return (
    <div className="services-page-wrapper" dir={isRtl ? 'rtl' : 'ltr'}>
      <Navbar lang={lang} onToggleLang={setLang} />

      <main className="services-main-container">
        {/* ================= Breadcrumbs ================= */}
        <nav className="services-breadcrumbs" aria-label="Breadcrumb">
          <Link href={formatLangHref('/', lang)} className="crumb-link">
            <FaHouse className="crumb-icon" />
            <span>{isRtl ? 'الرئيسية' : 'Home'}</span>
          </Link>
          {isRtl ? <FaChevronLeft className="crumb-sep" /> : <FaChevronRight className="crumb-sep" />}
          <span className="crumb-active">{isRtl ? 'خدمات وحلول ترندلاين' : 'Services & Solutions'}</span>
        </nav>

        {/* ================= Hero Banner ================= */}
        <section className="services-hero-banner" aria-label={isRtl ? 'مقدمة الخدمات' : 'Services Overview'}>
          <div className="hero-content">
            <div className="hero-badge">
              <FaScrewdriverWrench className="badge-icon" />
              <span>{isRtl ? 'حلول هندسية وتقنية متكاملة' : 'Turnkey Engineering & IT Solutions'}</span>
            </div>

            <h1>{isRtl ? 'خدمات وحلول ترندلاين المعتمدة' : 'TrendLine Enterprise Services & Solutions'}</h1>
            <p>
              {isRtl
                ? 'فريق متخصص يقدم أحدث الحلول الهندسية لتجهيز غرف الخوادم، شبكات الفايبر، كاميرات المراقبة، وعقود الصيانة الدورية للشركات والمؤسسات.'
                : 'Specialized enterprise team delivering turnkey data center build-outs, fiber optics, smart surveillance, and SLA maintenance.'}
            </p>
          </div>

          <div className="hero-search-col">
            <div className="services-search-bar">
              <FaMagnifyingGlass className="search-icon" />
              <input
                type="text"
                placeholder={isRtl ? 'ابحث في الخدمات الهندسية والتقنية...' : 'Search enterprise services...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={isRtl ? 'ابحث في الخدمات' : 'Search services'}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="btn-clear-search"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <FaXmark />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* ================= Services Grid ================= */}
        <div className="services-grid-wrapper">
          {loading ? (
            <div className="services-loading-stage">
              <div className="loading-spinner" />
              <span>{isRtl ? 'جاري تحميل قائمة الخدمات...' : 'Loading services...'}</span>
            </div>
          ) : filteredServices.length === 0 ? (
            <div className="services-empty-stage">
              <FaScrewdriverWrench size={38} />
              <h3>{isRtl ? 'لم يتم العثور على خدمات مطابقة' : 'No matching services found'}</h3>
              <p>{isRtl ? 'يرجى تجربة كلمات بحث أخرى أو استعراض جميع الخدمات.' : 'Try different search keywords.'}</p>
              <button
                type="button"
                className="btn-reset-search"
                onClick={() => setSearchQuery('')}
              >
                {isRtl ? 'عرض كل الخدمات' : 'View All'}
              </button>
            </div>
          ) : (
            <div className="services-cards-grid">
              {filteredServices.map((service, index) => {
                const title = isRtl
                  ? service.name_ar || service.name_en || 'خدمة ترندلاين'
                  : service.name_en || service.name_ar || 'Trendline Service';

                const shortDesc = isRtl
                  ? service.short_desc_ar || service.short_desc_en || ''
                  : service.short_desc_en || service.short_desc_ar || '';

                // Compute rich card theme matching Admin Studio exactly
                const cardTheme = getServiceCardTheme(service);
                const isDark = cardTheme.isDark;
                const finishClass = `finish-${cardTheme.finish || 'glass'}`;
                const themeClass = isDark ? 'is-dark-theme' : 'is-light-theme';

                const cardUniqueKey = `service-card-${service.id || service.slug || index}-${index}`;

                return (
                  <article
                    key={cardUniqueKey}
                    className={`service-main-card ${finishClass} ${themeClass}`}
                    style={cardTheme.style}
                  >
                    {/* Specular glare for glossy finish */}
                    {cardTheme.finish === 'glossy' && <div className="specular-glare" />}

                    {/* Media Top */}
                    <div className="service-media">
                      {service.cover_image && service.cover_image.trim() !== '' ? (
                        <img
                          src={service.cover_image}
                          alt={title}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : null}

                      <div className="media-overlay">
                        <div className="icon-badge">
                          {getServiceIcon(service.icon_type)}
                        </div>
                      </div>
                    </div>

                    {/* Body */}
                    <div className="service-card-body">
                      <h3>{title}</h3>
                      {shortDesc && <p className="service-desc">{shortDesc}</p>}

                      {/* Feature Pills */}
                      <div className="service-highlights">
                        <span className="hl-pill">
                          <FaCircleCheck size={11} />
                          <span>{isRtl ? 'فريق هندسي متخصص' : 'Specialized Engineers'}</span>
                        </span>
                        <span className="hl-pill">
                          <FaShieldHalved size={11} />
                          <span>{isRtl ? 'ضمان جودة واعتمادية' : 'Quality Guaranteed'}</span>
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="service-actions-row">
                        <Link
                          href={formatLangHref(
                            `/services/${encodeURIComponent(service.slug || service.id)}`,
                            lang
                          )}
                          className="btn-open-details"
                        >
                          <span>{isRtl ? 'عرض تفاصيل الخدمة' : 'View Full Details'}</span>
                          {isRtl ? <FaArrowLeft size={11} /> : <FaArrowRight size={11} />}
                        </Link>

                        <a
                          href="https://wa.me/201281717577"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-whatsapp-inquiry"
                          title={isRtl ? 'طلب استشارة سريعة عبر واتساب' : 'Inquire via WhatsApp'}
                        >
                          <FaWhatsapp size={15} />
                          <span>{isRtl ? 'طلب معاينة' : 'Survey'}</span>
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* ================= Consultation Callout ================= */}
        <section className="services-cta-banner">
          <div className="cta-inner">
            <div className="cta-icon-stage">
              <FaComments />
            </div>
            <div className="cta-texts">
              <h3>{isRtl ? 'تحتاج حلاً مخصصاً أو دراسة متكاملة لمشروعك؟' : 'Need a Custom Solution or Site Survey?'}</h3>
              <p>
                {isRtl
                  ? 'مهندسونا مستعدون لإجراء معاينات ميدانية وتقديم دراسات جدوى ومخططات تنفيذية بأفضل التكاليف وأعلى مواصفات.'
                  : 'Our engineers are ready to conduct on-site surveys and provide technical designs at optimal costs.'}
              </p>
            </div>
            <div className="cta-buttons">
              <a
                href="tel:+201281717577"
                className="btn-call-consultant"
              >
                <FaPhone size={13} />
                <span>{isRtl ? 'اتصل بنا مباشرة' : 'Call Engineers'}</span>
              </a>

              <a
                href="https://wa.me/201281717577"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-chat-whatsapp"
              >
                <FaWhatsapp size={15} />
                <span>{isRtl ? 'محادثة عبر واتساب' : 'Chat on WhatsApp'}</span>
              </a>
            </div>
          </div>
        </section>

        {/* ================= Details Modal ================= */}
        {selectedService && (
          <div
            className="service-modal-overlay"
            onClick={() => setSelectedService(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="service-modal-dialog"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <div className="modal-title-row">
                  <div className="modal-icon">
                    {getServiceIcon(selectedService.icon_type)}
                  </div>
                  <h3>
                    {isRtl
                      ? selectedService.name_ar || selectedService.name_en
                      : selectedService.name_en || selectedService.name_ar}
                  </h3>
                </div>

                <button
                  type="button"
                  className="btn-close-modal"
                  onClick={() => setSelectedService(null)}
                  aria-label="Close"
                >
                  <FaXmark />
                </button>
              </div>

              <div className="modal-body">
                {selectedService.cover_image && (
                  <div className="modal-media-banner">
                    <img
                      src={selectedService.cover_image}
                      alt={selectedService.name_ar || selectedService.name_en}
                    />
                  </div>
                )}

                {/* HTML Details */}
                <div
                  className="modal-rich-html"
                  dangerouslySetInnerHTML={{
                    __html: isRtl
                      ? selectedService.details_ar || selectedService.short_desc_ar || ''
                      : selectedService.details_en || selectedService.short_desc_en || '',
                  }}
                />
              </div>

              <div className="modal-footer">
                <a
                  href="https://wa.me/201281717577"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-modal-inquire"
                >
                  <FaWhatsapp size={16} />
                  <span>{isRtl ? 'طلب استشارة أو معاينة ميدانية للخدمة' : 'Request Site Survey via WhatsApp'}</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer lang={lang} />
    </div>
  );
}

export default function ServicesPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#f8fafc',
            fontFamily: 'Cairo, sans-serif',
            fontWeight: 800,
            color: '#1d4ed8',
          }}
        >
          جاري تحميل خدمات ترندلاين...
        </div>
      }
    >
      <ServicesPageContent />
    </Suspense>
  );
}
