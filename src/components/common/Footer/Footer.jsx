'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  FaTruckFast,
  FaAward,
  FaShieldHalved,
  FaPhone,
  FaEnvelope,
  FaLocationDot,
  FaClock,
  FaPaperPlane,
  FaUser,
  FaWhatsapp,
  FaChevronUp,
  FaCircleCheck,
  FaMicrochip,
  FaBoxesStacked,
  FaHeadset,
  FaCheck,
  FaCopy,
  FaLock,
  FaFacebookF,
  FaInstagram,
  FaYoutube,
  FaTiktok,
  FaArrowUpRightFromSquare,
} from 'react-icons/fa6';
import { formatLangHref } from '@/src/hooks/useTrendlineLang';
import { getApiHost } from '@/src/utils/apiConfig';
import { translateSystemMessage } from '@/src/utils/messageTranslator';
import './Footer.scss';

export default function Footer({ lang = 'ar', showContactTrust = true }) {
  const isRtl = lang === 'ar';

  // Inquiry category selection (clean, calm labels without noisy emojis)
  const inquiryCategories = isRtl
    ? [
        { id: 'general', label: 'استفسار عام أو طلب شراء' },
        { id: 'gaming', label: 'تجميعة حاسوب وهاردوير' },
        { id: 'enterprise', label: 'شبكات وحلول شركات' },
        { id: 'maintenance', label: 'صيانة ودعم فني' },
      ]
    : [
        { id: 'general', label: 'General & Sales Inquiry' },
        { id: 'gaming', label: 'Custom PC & Hardware' },
        { id: 'enterprise', label: 'Corporate Networks' },
        { id: 'maintenance', label: 'Maintenance & Support' },
      ];

  const [selectedInquiry, setSelectedInquiry] = useState(inquiryCategories[0].id);

  // Contact Form State
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Scroll to Top visibility
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 350);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const copyPhoneNumber = (e) => {
    e.preventDefault();
    navigator.clipboard.writeText('+201281717577');
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2500);
  };

  const copyEmailAddress = (e) => {
    e.preventDefault();
    navigator.clipboard.writeText('ahmed.sayed@trendlineeg.com');
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  // Submit Contact Form
  const handleSubmitContact = async (e) => {
    e.preventDefault();
    if (!formData.full_name.trim() || !formData.email.trim() || !formData.message.trim()) {
      setSubmitError(
        isRtl
          ? 'يرجى ملء الحقول المطلوبة (الاسم، البريد الإلكتروني، والرسالة)'
          : 'Please fill all required fields'
      );
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    const categoryObj = inquiryCategories.find((c) => c.id === selectedInquiry);
    const enrichedMessage = `[تصنيف الاستفسار: ${categoryObj?.label || selectedInquiry}]\n${formData.message}`;

    try {
      const apiHost = getApiHost();
      const res = await fetch(`${apiHost}/api/v1/cms/contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          full_name: formData.full_name,
          email: formData.email,
          phone: formData.phone,
          message: enrichedMessage,
          locale: isRtl ? 'ar' : 'en',
        }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setSubmitSuccess(true);
        setFormData({ full_name: '', email: '', phone: '', message: '' });
      } else {
        const rawMsg =
          json.message || (isRtl ? 'فشل إرسال الرسالة، يرجى المحاولة لاحقاً' : 'Failed to send message');
        setSubmitError(translateSystemMessage(rawMsg, lang));
      }
    } catch (err) {
      console.error('Contact submit error:', err);
      setSubmitError(isRtl ? 'تعذر الاتصال بالخادم، يرجى المحاولة لاحقاً' : 'Server connection error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="trendline-footer-root-wrapper" dir={isRtl ? 'rtl' : 'ltr'} suppressHydrationWarning>
      {/* =========================================================================
          SECTION 1: CALM E-COMMERCE VALUE BAR & CLEAN CONTACT SECTION
          ========================================================================= */}
      {showContactTrust && (
        <>
          {/* 1A. E-Commerce Trust & Features Strip (Pure White) */}
          <div className="ecom-trust-features-bar">
            <div className="ecom-trust-container">
              <div className="trust-feature-item">
                <div className="tf-icon">
                  <FaTruckFast size={19} />
                </div>
                <div className="tf-text">
                  <strong>{isRtl ? 'شحن سريع ومؤمّن' : 'Fast Insured Shipping'}</strong>
                  <span>{isRtl ? 'توصيل خلال 24-48 ساعة لجميع المحافظات' : '24–48h delivery nationwide'}</span>
                </div>
              </div>

              <div className="trust-feature-item">
                <div className="tf-icon">
                  <FaAward size={19} />
                </div>
                <div className="tf-text">
                  <strong>{isRtl ? 'ضمان الوكيل الرسمي 100%' : '100% Official Warranty'}</strong>
                  <span>{isRtl ? 'منتجات أصلية جديدة بفاتورة معتمدة' : 'Genuine products with official invoice'}</span>
                </div>
              </div>

              <div className="trust-feature-item">
                <div className="tf-icon">
                  <FaShieldHalved size={19} />
                </div>
                <div className="tf-text">
                  <strong>{isRtl ? 'استبدال واسترجاع 14 يوماً' : '14-Day Easy Returns'}</strong>
                  <span>{isRtl ? 'سياسة واضحة لحماية حقوق العميل' : 'Full consumer protection policy'}</span>
                </div>
              </div>

              <div className="trust-feature-item">
                <div className="tf-icon">
                  <FaMicrochip size={19} />
                </div>
                <div className="tf-text">
                  <strong>{isRtl ? 'دعم واستشارات فنية' : 'Expert Tech Support'}</strong>
                  <span>{isRtl ? 'فحص وتوافقية هندسية قبل التسليم' : 'Verified hardware compatibility'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 1B. Calm & Clearly Segmented Contact Section */}
          <section className="ecom-contact-section" id="contact-section">
            <div className="ecom-contact-container">
              {/* Main Header */}
              <div className="contact-sec-header">
                <span className="sec-eyebrow">
                  <FaHeadset size={12} />
                  <span>{isRtl ? 'خدمة العملاء والمبيعات' : 'Customer Care & Sales'}</span>
                </span>
                <h2>{isRtl ? 'تواصل معنا بالطريقة الأنسب لك' : 'Get in Touch Your Way'}</h2>
                <p>
                  {isRtl
                    ? 'اختر قناة التواصل المباشر السريعة أو أرسل تفاصيل استفسارك وطلبك عبر النموذج المخصص أدناه.'
                    : 'Choose a direct communication channel below or send your detailed inquiry through our contact form.'}
                </p>
              </div>

              {/* TIER 1: CLEARLY SEGMENTED 3-COLUMN "قنوات التواصل المباشر" */}
              <div className="direct-channels-showcase">
                <div className="dc-showcase-bar">
                  <div className="dc-bar-title">
                    <span className="dc-bar-dot" />
                    <h3>{isRtl ? 'قنوات التواصل المباشر' : 'Direct Contact Channels'}</h3>
                  </div>
                  <span className="dc-bar-hours">
                    <FaClock size={12} />
                    <span>
                      {isRtl
                        ? 'مواعيد الرد المباشر: يومياً 9:00 ص – 12:00 منتصف الليل'
                        : 'Available Daily: 9:00 AM – 12:00 AM'}
                    </span>
                  </span>
                </div>

                <div className="direct-channels-cards-grid">
                  {/* Channel Card 1: Phone Hotline */}
                  <div className="dc-channel-card card-phone">
                    <div className="dc-card-top">
                      <div className="dc-icon-box phone">
                        <FaPhone size={17} />
                      </div>
                      <span className="dc-tag tag-blue">
                        {isRtl ? 'خط المبيعات المباشر' : 'Sales Hotline'}
                      </span>
                    </div>

                    <div className="dc-card-body">
                      <h4>{isRtl ? 'الاتصال الهاتفي وخدمة العملاء' : 'Phone Support & Sales'}</h4>
                      <p>
                        {isRtl
                          ? 'للاستفسار السريع عن توفر الأجهزة والأسعار ومتابعة وتأكيد الطلبات.'
                          : 'For quick product availability checks, pricing, and order confirmation.'}
                      </p>
                      <div className="dc-value-pill" dir="ltr">
                        +20 128 171 7577
                      </div>
                    </div>

                    <div className="dc-card-actions dual-actions">
                      <a href="tel:+201281717577" className="dc-btn primary-blue">
                        <FaPhone size={12} />
                        <span>{isRtl ? 'اتصال الآن' : 'Call Now'}</span>
                      </a>
                      <button
                        type="button"
                        className="dc-btn ghost-copy"
                        onClick={copyPhoneNumber}
                        title={isRtl ? 'نسخ رقم الهاتف' : 'Copy phone number'}
                      >
                        {copiedPhone ? <FaCheck size={12} /> : <FaCopy size={12} />}
                        <span>{copiedPhone ? (isRtl ? 'تم النسخ' : 'Copied') : (isRtl ? 'نسخ الرقم' : 'Copy')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Channel Card 2: WhatsApp Instant Chat */}
                  <div className="dc-channel-card card-whatsapp">
                    <div className="dc-card-top">
                      <div className="dc-icon-box whatsapp">
                        <FaWhatsapp size={20} />
                      </div>
                      <span className="dc-tag tag-green">
                        <i className="live-dot" />
                        {isRtl ? 'رد فوري ومباشر' : 'Instant Reply'}
                      </span>
                    </div>

                    <div className="dc-card-body">
                      <h4>{isRtl ? 'محادثة واتساب الفورية' : 'WhatsApp Live Chat'}</h4>
                      <p>
                        {isRtl
                          ? 'تحدث مباشرة مع مستشاري المبيعات وأرسل مواصفات التجميعة أو الأجهزة المطلوبة.'
                          : 'Chat directly with our sales engineers and share your required hardware specs.'}
                      </p>
                      <div className="dc-value-pill" dir="ltr">
                        +20 128 171 7577
                      </div>
                    </div>

                    <div className="dc-card-actions">
                      <a
                        href="https://wa.me/201281717577?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%20%D8%AA%D8%B1%D9%86%D8%AF%D9%84%D8%A7%D9%8A%D9%86%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dc-btn primary-whatsapp"
                      >
                        <FaWhatsapp size={15} />
                        <span>{isRtl ? 'بدء محادثة واتساب' : 'Start WhatsApp Chat'}</span>
                      </a>
                    </div>
                  </div>

                  {/* Channel Card 3: Official Email & B2B */}
                  <div className="dc-channel-card card-email">
                    <div className="dc-card-top">
                      <div className="dc-icon-box email">
                        <FaEnvelope size={17} />
                      </div>
                      <span className="dc-tag tag-slate">
                        {isRtl ? 'عروض أسعار وتوريدات' : 'B2B & Quotes'}
                      </span>
                    </div>

                    <div className="dc-card-body">
                      <h4>{isRtl ? 'البريد الإلكتروني الرسمي' : 'Official Email & Corporate'}</h4>
                      <p>
                        {isRtl
                          ? 'لطلبات التوريد للمؤسسات والشركات وعروض الأسعار الرسمية والمراسلات المعتمدة.'
                          : 'For corporate procurement, official price quotations, and formal inquiries.'}
                      </p>
                      <div className="dc-value-pill email-val" dir="ltr">
                        ahmed.sayed@trendlineeg.com
                      </div>
                    </div>

                    <div className="dc-card-actions dual-actions">
                      <a href="mailto:ahmed.sayed@trendlineeg.com" className="dc-btn primary-slate">
                        <FaEnvelope size={12} />
                        <span>{isRtl ? 'إرسال بريد' : 'Send Email'}</span>
                      </a>
                      <button
                        type="button"
                        className="dc-btn ghost-copy"
                        onClick={copyEmailAddress}
                        title={isRtl ? 'نسخ البريد الإلكتروني' : 'Copy email'}
                      >
                        {copiedEmail ? <FaCheck size={12} /> : <FaCopy size={12} />}
                        <span>{copiedEmail ? (isRtl ? 'تم النسخ' : 'Copied') : (isRtl ? 'نسخ البريد' : 'Copy')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* TIER 2: BALANCED 2-COLUMN WORKSPACE (FORM + SHOWROOM DETAILS) */}
              <div className="ecom-contact-grid">
                {/* Contact Form Card (Clean White) */}
                <div className="clean-contact-form-card">
                  <div className="workspace-card-head">
                    <div>
                      <h3>{isRtl ? 'أرسل رسالة أو اطلب عرض سعر' : 'Send a Message or Request a Quote'}</h3>
                      <p>
                        {isRtl
                          ? 'املأ البيانات التالية وسيقوم المختص بالتواصل معك في أقرب وقت.'
                          : 'Fill out the form below and our specialist will respond promptly.'}
                      </p>
                    </div>
                  </div>

                  {submitSuccess ? (
                    <div className="contact-success-box">
                      <div className="success-badge-circle">
                        <FaCircleCheck size={32} />
                      </div>
                      <h3>{isRtl ? 'تم إرسال رسالتك بنجاح' : 'Message Sent Successfully'}</h3>
                      <p>
                        {isRtl
                          ? 'شكراً لتواصلك مع ترندلاين. سيقوم فريق خدمة العملاء بالرد عليك في أقرب وقت عبر الهاتف أو البريد الإلكتروني.'
                          : 'Thank you for contacting Trendline. Our support team will get back to you shortly.'}
                      </p>
                      <button
                        type="button"
                        className="btn-send-another"
                        onClick={() => setSubmitSuccess(false)}
                      >
                        {isRtl ? 'إرسال رسالة أخرى' : 'Send Another Message'}
                      </button>
                    </div>
                  ) : (
                    <form className="clean-contact-form" onSubmit={handleSubmitContact}>
                      {submitError && <div className="form-error-banner">{submitError}</div>}

                      {/* Inquiry Type Selector */}
                      <div className="inquiry-selector-block">
                        <span className="selector-label">
                          {isRtl ? 'نوع الاستفسار' : 'Inquiry Topic'}
                        </span>
                        <div className="selector-pills">
                          {inquiryCategories.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              className={`topic-pill ${selectedInquiry === cat.id ? 'active' : ''}`}
                              onClick={() => setSelectedInquiry(cat.id)}
                            >
                              {cat.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="form-row-2col">
                        <div className="form-field">
                          <label>{isRtl ? 'الاسم بالكامل *' : 'Full Name *'}</label>
                          <div className="input-wrap">
                            <FaUser className="in-icon" size={13} />
                            <input
                              type="text"
                              placeholder={isRtl ? 'الاسم الثلاثي' : 'Your full name'}
                              value={formData.full_name}
                              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                              required
                            />
                          </div>
                        </div>

                        <div className="form-field">
                          <label>{isRtl ? 'رقم الهاتف / واتساب' : 'Phone / WhatsApp'}</label>
                          <div className="input-wrap">
                            <FaPhone className="in-icon" size={13} />
                            <input
                              type="tel"
                              dir="ltr"
                              placeholder={isRtl ? '01xxxxxxxxx' : '+20 1xxxxxxxxx'}
                              value={formData.phone}
                              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="form-field">
                        <label>{isRtl ? 'البريد الإلكتروني *' : 'Email Address *'}</label>
                        <div className="input-wrap">
                          <FaEnvelope className="in-icon" size={13} />
                          <input
                            type="email"
                            dir="ltr"
                            placeholder="name@example.com"
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            required
                          />
                        </div>
                      </div>

                      <div className="form-field">
                        <label>{isRtl ? 'تفاصيل الرسالة أو الطلب *' : 'Your Message *'}</label>
                        <textarea
                          rows={3}
                          placeholder={
                            isRtl
                              ? 'اكتب استفسارك أو تفاصيل المنتجات المطلوبة...'
                              : 'Write your question or required product specs...'
                          }
                          value={formData.message}
                          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                          required
                        />
                      </div>

                      <button type="submit" className="btn-submit-contact" disabled={submitting}>
                        {submitting ? (
                          <span>{isRtl ? 'جاري الإرسال...' : 'Sending...'}</span>
                        ) : (
                          <>
                            <span>{isRtl ? 'إرسال الرسالة' : 'Send Message'}</span>
                            <FaPaperPlane size={13} />
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </div>

                {/* Structured Showroom & Branch Details Card */}
                <div className="showroom-structured-card">
                  <div className="workspace-card-head showroom-head">
                    <div>
                      <h3>{isRtl ? 'معرض ومقر ترندلاين الرسمي' : 'Official Showroom & HQ'}</h3>
                      <p>
                        {isRtl
                          ? 'تشرفنا زيارتكم لمعاينة الأجهزة أو استلام طلباتكم مباشرة من المعرض.'
                          : 'Visit our showroom to inspect devices in person or pick up your order.'}
                      </p>
                    </div>
                    <span className="open-status-badge">
                      <i className="dot" />
                      {isRtl ? 'مفتوح يومياً' : 'Open Daily'}
                    </span>
                  </div>

                  <div className="showroom-facts-list">
                    <div className="sr-fact-row">
                      <div className="fact-icon">
                        <FaBoxesStacked size={14} />
                      </div>
                      <div className="fact-content">
                        <span className="fact-label">{isRtl ? 'الفرع والمعرض' : 'Showroom Branch'}</span>
                        <strong>
                          {isRtl
                            ? 'مول البستان التجاري — متجر صابر (الطابق السفلي)'
                            : 'El-Bostan Mall — Saber Store (Lower Ground)'}
                        </strong>
                      </div>
                    </div>

                    <div className="sr-fact-row">
                      <div className="fact-icon">
                        <FaLocationDot size={15} />
                      </div>
                      <div className="fact-content">
                        <span className="fact-label">{isRtl ? 'العنوان التفصيلي' : 'Detailed Address'}</span>
                        <strong>
                          {isRtl
                            ? '5 شارع يوسف الجندي، باب اللوق، وسط البلد، القاهرة'
                            : '5 Youssef El-Guindy St, Bab El-Louk, Downtown, Cairo'}
                        </strong>
                      </div>
                    </div>

                    <div className="sr-fact-row">
                      <div className="fact-icon">
                        <FaClock size={14} />
                      </div>
                      <div className="fact-content">
                        <span className="fact-label">{isRtl ? 'مواعيد العمل الرسمية' : 'Working Hours'}</span>
                        <strong>
                          {isRtl
                            ? 'يومياً طوال الأسبوع من 9:00 صباحاً حتى 12:00 منتصف الليل'
                            : '7 Days a Week: 9:00 AM – 12:00 AM'}
                        </strong>
                      </div>
                    </div>

                    <div className="sr-fact-row">
                      <div className="fact-icon">
                        <FaShieldHalved size={14} />
                      </div>
                      <div className="fact-content">
                        <span className="fact-label">{isRtl ? 'خدمات الفرع' : 'In-Store Services'}</span>
                        <strong>
                          {isRtl
                            ? 'مبيعات مباشرة • استلام وفحص الطلبات • دعم فني وضمان'
                            : 'Direct Sales • Order Pickup & Inspection • Warranty Care'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="showroom-footer-cta">
                    <a
                      href="https://maps.google.com/?q=El-Bostan+Mall+Bab+El+Louk+Cairo"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="sr-map-full-btn"
                    >
                      <FaLocationDot size={13} />
                      <span>{isRtl ? 'عرض موقع المعرض على خرائط Google' : 'Open Showroom in Google Maps'}</span>
                      <FaArrowUpRightFromSquare size={11} />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* =========================================================================
          SECTION 2: CLEAN, MINIMAL WHITE E-COMMERCE FOOTER
          ========================================================================= */}
      <footer className="clean-ecommerce-footer" suppressHydrationWarning>
        <div className="footer-inner-container">
          {/* Main 4-Column E-Commerce Footer Grid */}
          <div className="footer-main-grid">
            {/* Col 1: Brand Identity & Social */}
            <div className="footer-col brand-col">
              <Link href={formatLangHref('/', lang)} className="footer-logo-link">
                <Image
                  src="/assets/logo.png"
                  alt="Trendline Systems"
                  width={176}
                  height={50}
                  className="footer-logo-img"
                  priority={false}
                />
              </Link>

              <p className="brand-summary">
                {isRtl
                  ? 'متجر ترندلاين سيستمز — وجهتك الموثوقة لأجهزة الكمبيوتر، الشبكات، أنظمة المراقبة، والهاردوير الأصلي بضمان رسمي وتوصيل سريع لكافة محافظات مصر.'
                  : 'Trendline Systems — Your trusted store for authentic computers, networking gear, security systems, and enterprise hardware across Egypt.'}
              </p>

              <div className="footer-social-row">
                <a
                  href="https://wa.me/201281717577"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="soc-link whatsapp"
                  aria-label="WhatsApp"
                >
                  <FaWhatsapp size={16} />
                </a>
                <a
                  href="https://facebook.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="soc-link facebook"
                  aria-label="Facebook"
                >
                  <FaFacebookF size={14} />
                </a>
                <a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="soc-link instagram"
                  aria-label="Instagram"
                >
                  <FaInstagram size={15} />
                </a>
                <a
                  href="https://youtube.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="soc-link youtube"
                  aria-label="YouTube"
                >
                  <FaYoutube size={15} />
                </a>
                <a
                  href="https://tiktok.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="soc-link tiktok"
                  aria-label="TikTok"
                >
                  <FaTiktok size={14} />
                </a>
              </div>
            </div>

            {/* Col 2: التسوق والأقسام */}
            <div className="footer-col">
              <h4 className="col-title">{isRtl ? 'التسوق والأقسام' : 'Shop & Categories'}</h4>
              <ul className="clean-links-list">
                <li>
                  <Link href={formatLangHref('/', lang)}>
                    {isRtl ? 'الصفحة الرئيسية' : 'Home'}
                  </Link>
                </li>
                <li>
                  <Link href={formatLangHref('/products', lang)}>
                    {isRtl ? 'جميع المنتجات' : 'All Products'}
                  </Link>
                </li>
                <li>
                  <Link href={formatLangHref('/categories', lang)}>
                    {isRtl ? 'الأقسام والتصنيفات' : 'Categories'}
                  </Link>
                </li>
                <li>
                  <Link href={formatLangHref('/search', lang)}>
                    {isRtl ? 'البحث المتقدم في المتجر' : 'Advanced Search'}
                  </Link>
                </li>
                <li>
                  <Link href={formatLangHref('/products?on_sale=true', lang)}>
                    {isRtl ? 'العروض والخصومات' : 'Deals & Offers'}
                  </Link>
                </li>
                <li>
                  <Link href={formatLangHref('/services', lang)}>
                    {isRtl ? 'الخدمات الهندسية والتقنية' : 'Engineering Services'}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 3: خدمة العملاء والسياسات */}
            <div className="footer-col">
              <h4 className="col-title">{isRtl ? 'خدمة العملاء' : 'Customer Service'}</h4>
              <ul className="clean-links-list">
                <li>
                  <Link href={formatLangHref('/track-order', lang)} className="track-highlight-link">
                    <FaBoxesStacked size={13} />
                    <span>{isRtl ? 'تتبع وإدارة طلبك' : 'Track & Manage Order'}</span>
                  </Link>
                </li>
                <li>
                  <Link href={formatLangHref('/cart', lang)}>
                    {isRtl ? 'سلة التسوق وإتمام الشراء' : 'Shopping Cart'}
                  </Link>
                </li>
                <li>
                  <Link href={formatLangHref('/terms', lang)}>
                    {isRtl ? 'الشروط والأحكام وسياسة الضمان' : 'Terms & Warranty Policy'}
                  </Link>
                </li>
                <li>
                  <a href="#contact-section">
                    {isRtl ? 'تواصل مع الدعم الفني' : 'Contact Support'}
                  </a>
                </li>
                <li className="static-guarantee-note">
                  <FaShieldHalved size={13} />
                  <span>{isRtl ? 'استبدال واسترجاع خلال 14 يوماً' : '14-Day Return Guarantee'}</span>
                </li>
              </ul>
            </div>

            {/* Col 4: معلومات التواصل والفرع */}
            <div className="footer-col contact-summary-col">
              <h4 className="col-title">{isRtl ? 'معلومات التواصل' : 'Contact Info'}</h4>
              <ul className="contact-summary-list">
                <li>
                  <FaPhone className="cs-icon" size={13} />
                  <div>
                    <span className="cs-lbl">{isRtl ? 'الهاتف:' : 'Phone:'}</span>
                    <a href="tel:+201281717577" dir="ltr">
                      +20 128 171 7577
                    </a>
                  </div>
                </li>
                <li>
                  <FaEnvelope className="cs-icon" size={13} />
                  <div>
                    <span className="cs-lbl">{isRtl ? 'البريد:' : 'Email:'}</span>
                    <a href="mailto:ahmed.sayed@trendlineeg.com" dir="ltr">
                      ahmed.sayed@trendlineeg.com
                    </a>
                  </div>
                </li>
                <li>
                  <FaLocationDot className="cs-icon" size={13} />
                  <div>
                    <span className="cs-lbl">{isRtl ? 'المعرض:' : 'Showroom:'}</span>
                    <span>
                      {isRtl
                        ? 'مول البستان التجاري، الطابق السفلي، باب اللوق، القاهرة'
                        : 'El-Bostan Mall, Lower Ground Floor, Bab El-Louk, Cairo'}
                    </span>
                  </div>
                </li>
                <li>
                  <FaClock className="cs-icon" size={13} />
                  <div>
                    <span className="cs-lbl">{isRtl ? 'المواعيد:' : 'Hours:'}</span>
                    <span>{isRtl ? 'يومياً 9:00 ص – 12:00 م' : 'Daily 9:00 AM – 12:00 AM'}</span>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          {/* Calm Payment Methods & SSL Security Row */}
          <div className="footer-payments-bar">
            <div className="ssl-secure-note">
              <FaLock size={13} />
              <span>
                {isRtl
                  ? 'معاملات دفع آمنة ومشفّرة بالكامل — وسائل الدفع المتاحة:'
                  : '100% Secure Encrypted Checkout — Accepted Payment Methods:'}
              </span>
            </div>

            <div className="clean-payment-pills">
              <span className="p-logo-card" title="Visa">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/payments/visa.svg" alt="Visa" className="pay-logo-img visa-img" />
              </span>

              <span className="p-logo-card" title="Mastercard">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/payments/mastercard.svg"
                  alt="Mastercard"
                  className="pay-logo-img mastercard-img"
                />
              </span>

              <span className="p-logo-card" title={isRtl ? 'بطاقة ميزة الوطنية' : 'Meeza'}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/payments/meeza.svg" alt="Meeza" className="pay-logo-img meeza-img" />
              </span>

              <span className="p-logo-card" title="InstaPay Egypt">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/payments/instapay.png"
                  alt="InstaPay"
                  className="pay-logo-img instapay-img"
                />
              </span>

              <span className="p-logo-card vodafone-cash-card" title="Vodafone Cash" dir="ltr">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/payments/vodafone.svg"
                  alt="Vodafone"
                  className="pay-logo-img vodafone-img"
                />
                <span className="vf-cash-tag">Cash</span>
              </span>

              <span className="p-logo-card cod-card" title={isRtl ? 'الدفع عند الاستلام' : 'Cash on Delivery'}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/payments/cod.svg"
                  alt=""
                  aria-hidden="true"
                  className="pay-logo-img cod-img"
                />
                <span className="cod-label">{isRtl ? 'الدفع عند الاستلام' : 'Cash on Delivery'}</span>
              </span>
            </div>
          </div>

          {/* Bottom Copyright Bar */}
          <div className="footer-legal-bottom">
            <p className="copyright-txt">
              © 2019 - 2026 <strong>TrendLine Systems Eg</strong>.{' '}
              {isRtl ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}
            </p>

            <p className="tax-txt">
              {isRtl
                ? 'سجل تجاري وبطاقة ضريبية معتمدة | متجر إلكتروني رسمي'
                : 'Registered Commercial Entity & Certified Tax ID'}
            </p>

            <p className="dev-credit">
              <span>{isRtl ? 'تصميم وتطوير: ' : 'Developed by: '}</span>
              <a href="https://missanvip.com/" target="_blank" rel="noopener noreferrer">
                Missan VIP
              </a>
            </p>
          </div>
        </div>

        {/* Calm Floating Quick Actions (WhatsApp + Scroll to Top) */}
        <div className="floating-actions-cluster">
          <a
            href="https://wa.me/201281717577?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%20%D8%AA%D8%B1%D9%86%D8%AF%D9%84%D8%A7%D9%8A%D9%86%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B3%D8%B1%D9%8A%D8%B9"
            target="_blank"
            rel="noopener noreferrer"
            className="floating-btn whatsapp-btn"
            aria-label="WhatsApp Support"
            title={isRtl ? 'تواصل عبر واتساب' : 'Chat on WhatsApp'}
          >
            <FaWhatsapp size={22} />
          </a>

          {showScrollTop && (
            <button
              type="button"
              className="floating-btn scroll-top-btn"
              onClick={scrollToTop}
              aria-label={isRtl ? 'الرجوع لأعلى الصفحة' : 'Scroll to top'}
              title={isRtl ? 'الرجوع لأعلى الصفحة' : 'Scroll to top'}
            >
              <FaChevronUp size={15} />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
