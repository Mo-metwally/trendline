'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { CONTACT_EMAIL } from '@/src/utils/siteConfig';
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
import { useToast } from '@/src/context/ToastContext';
import './Footer.scss';

const INITIAL_YEAR = new Date().getFullYear();

export default function Footer({ lang = 'ar', showContactTrust = true }) {
  const isRtl = lang === 'ar';
  const toast = useToast();
  const [currentYear, setCurrentYear] = useState(INITIAL_YEAR);

  useEffect(() => {
    const liveYear = new Date().getFullYear();
    if (liveYear !== currentYear) {
      setCurrentYear(liveYear);
    }
  }, [currentYear]);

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
  const [invalidField, setInvalidField] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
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
    navigator.clipboard.writeText(CONTACT_EMAIL);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  const normalizePhoneDigits = (raw = '') => {
    const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
    const easternArabic = '۰۱۲۳۴۵۶۷۸۹';
    return String(raw)
      .replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String(easternArabic.indexOf(d)))
      .replace(/[\s\-().]/g, '')
      .trim();
  };

  const isValidEgyptPhone = (raw = '') => {
    const cleaned = normalizePhoneDigits(raw);
    return /^(?:(?:\+|00)?20|0)?1[0125]\d{8}$/.test(cleaned) || /^(?:(?:\+|00)?20|0)[2-9]\d{7,8}$/.test(cleaned);
  };

  const focusContactField = (fieldId, fieldName) => {
    setInvalidField(fieldName);
    if (typeof document !== 'undefined') {
      const el = document.getElementById(fieldId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => el.focus?.(), 180);
      }
    }
  };

  const handleContactFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (invalidField === field) {
      setInvalidField('');
    }
  };

  // Submit Contact Form (All Fields Required + Toast Notifications)
  const handleSubmitContact = async (e) => {
    e.preventDefault();
    setInvalidField('');

    // 1. Inquiry Category (Required)
    const categoryObj = inquiryCategories.find((c) => c.id === selectedInquiry);
    if (!selectedInquiry || !categoryObj) {
      toast?.error?.(
        isRtl ? 'يرجى اختيار نوع الاستفسار أولاً' : 'Please select an inquiry topic first',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      setInvalidField('inquiry');
      return;
    }

    // 2. Full Name (Required)
    const cleanName = formData.full_name.trim();
    if (!cleanName) {
      toast?.error?.(
        isRtl ? 'يرجى إدخال الاسم بالكامل' : 'Please enter your full name',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusContactField('contact_full_name', 'full_name');
      return;
    }
    if (cleanName.length < 3 || !/^[\p{L}\s.'-]+$/u.test(cleanName)) {
      toast?.warning?.(
        isRtl
          ? 'يرجى كتابة الاسم بالكامل بشكل صحيح (أحرف حقيقية، 3 أحرف على الأقل)'
          : 'Please enter a valid full name (letters only, at least 3 characters)',
        isRtl ? 'تحقق من الاسم' : 'Invalid Name'
      );
      focusContactField('contact_full_name', 'full_name');
      return;
    }

    // 3. Phone / WhatsApp (Required)
    const cleanPhone = normalizePhoneDigits(formData.phone);
    if (!cleanPhone) {
      toast?.error?.(
        isRtl ? 'يرجى إدخال رقم الهاتف أو واتساب للتواصل' : 'Please enter your phone or WhatsApp number',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusContactField('contact_phone', 'phone');
      return;
    }
    if (!isValidEgyptPhone(cleanPhone)) {
      toast?.error?.(
        isRtl
          ? 'يرجى إدخال رقم هاتف مصري صحيح للتواصل (مثال: 01012345678)'
          : 'Please enter a valid Egyptian phone number (e.g. 01012345678)',
        isRtl ? 'رقم الهاتف غير صحيح' : 'Invalid Phone'
      );
      focusContactField('contact_phone', 'phone');
      return;
    }

    // 4. Email Address (Required)
    const cleanEmail = formData.email.trim();
    if (!cleanEmail) {
      toast?.error?.(
        isRtl ? 'يرجى إدخال البريد الإلكتروني للتواصل وإرسال عرض السعر' : 'Please enter your email address',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusContactField('contact_email', 'email');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      toast?.error?.(
        isRtl
          ? 'يرجى إدخال صيغة بريد إلكتروني صحيحة (مثال: name@example.com)'
          : 'Please enter a valid email address (e.g. name@example.com)',
        isRtl ? 'البريد الإلكتروني غير صحيح' : 'Invalid Email'
      );
      focusContactField('contact_email', 'email');
      return;
    }

    // 5. Message / Quote Details (Required)
    const cleanMessage = formData.message.trim();
    if (!cleanMessage) {
      toast?.error?.(
        isRtl
          ? 'يرجى كتابة تفاصيل رسالتك أو طلب عرض السعر'
          : 'Please write your message or quote request details',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusContactField('contact_message', 'message');
      return;
    }
    if (cleanMessage.length < 10) {
      toast?.warning?.(
        isRtl
          ? 'يرجى توضيح تفاصيل الرسالة أو المنتجات المطلوبة بشكل كافٍ (10 أحرف على الأقل)'
          : 'Please provide enough details in your message (at least 10 characters)',
        isRtl ? 'تفاصيل غير كافية' : 'Message Too Short'
      );
      focusContactField('contact_message', 'message');
      return;
    }
    if (cleanMessage.length > 2000) {
      toast?.warning?.(
        isRtl
          ? 'تفاصيل الرسالة تتجاوز الحد المسموح (2000 حرف كحد أقصى)'
          : 'Message cannot exceed 2000 characters',
        isRtl ? 'تنبيه طول الرسالة' : 'Message Too Long'
      );
      focusContactField('contact_message', 'message');
      return;
    }

    setSubmitting(true);

    const enrichedMessage = `[تصنيف الاستفسار: ${categoryObj?.label || selectedInquiry}]\n${cleanMessage}`;

    try {
      const apiHost = getApiHost();
      const res = await fetch(`${apiHost}/api/v1/cms/contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          full_name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          message: enrichedMessage,
          locale: isRtl ? 'ar' : 'en',
        }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setSubmitSuccess(true);
        setFormData({ full_name: '', email: '', phone: '', message: '' });
        toast?.success?.(
          isRtl
            ? 'تم استلام رسالتك بنجاح! سيتواصل معك فريق ترندلاين في أقرب وقت.'
            : 'Your message has been sent! Trendline team will contact you shortly.',
          isRtl ? 'تم الإرسال بنجاح' : 'Message Sent'
        );
      } else {
        const rawMsg =
          json.message || (isRtl ? 'فشل إرسال الرسالة، يرجى المحاولة لاحقاً' : 'Failed to send message');
        toast?.error?.(
          translateSystemMessage(rawMsg, lang),
          isRtl ? 'تعذر إرسال الرسالة' : 'Submission Failed'
        );
      }
    } catch (err) {
      console.error('Contact submit error:', err);
      toast?.error?.(
        isRtl ? 'تعذر الاتصال بالخادم، يرجى المحاولة لاحقاً' : 'Server connection error, please try again',
        isRtl ? 'خطأ في الاتصال' : 'Connection Error'
      );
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

          {/* 1B. Calm & Minimal Contact Section */}
          <section className="ecom-contact-section" id="contact-section">
            <div className="ecom-contact-container">
              {/* Minimal Header */}
              <div className="contact-sec-header">
                <h2>{isRtl ? 'تواصل معنا' : 'Get in Touch'}</h2>
                <p>
                  {isRtl
                    ? 'متاحون للرد يومياً من 9:00 صباحاً حتى 12:00 منتصف الليل عبر القنوات المباشرة أو نموذج المراسلة.'
                    : 'Available daily from 9:00 AM to 12:00 AM via direct channels or the inquiry form below.'}
                </p>
              </div>

              {/* TIER 1: QUIET, UNIFIED 3-CHANNEL STRIP */}
              <div
                className="minimal-channels-bar"
                role="region"
                aria-label={isRtl ? 'قنوات التواصل المباشر' : 'Direct Contact Channels'}
              >
                {/* 1. Phone */}
                <div className="mc-item">
                  <a href="tel:+201281717577" className="mc-main-link">
                    <span className="mc-icon phone">
                      <FaPhone size={15} />
                    </span>
                    <span className="mc-text">
                      <span className="mc-label">{isRtl ? 'الاتصال والمبيعات' : 'Phone & Sales'}</span>
                      <strong className="mc-value" dir="ltr">+20 128 171 7577</strong>
                    </span>
                  </a>
                  <button
                    type="button"
                    className={`mc-copy-btn ${copiedPhone ? 'copied' : ''}`}
                    onClick={copyPhoneNumber}
                    aria-label={isRtl ? 'نسخ رقم الهاتف' : 'Copy phone number'}
                    title={copiedPhone ? (isRtl ? 'تم النسخ' : 'Copied') : (isRtl ? 'نسخ الرقم' : 'Copy')}
                  >
                    {copiedPhone ? <FaCheck size={13} /> : <FaCopy size={13} />}
                  </button>
                </div>

                {/* 2. WhatsApp */}
                <div className="mc-item">
                  <a
                    href="https://wa.me/201281717577?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%20%D8%AA%D8%B1%D9%86%D8%AF%D9%84%D8%A7%D9%8A%D9%86%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mc-main-link"
                  >
                    <span className="mc-icon whatsapp">
                      <FaWhatsapp size={18} />
                    </span>
                    <span className="mc-text">
                      <span className="mc-label">{isRtl ? 'واتساب مباشر' : 'WhatsApp Chat'}</span>
                      <strong className="mc-value">
                        {isRtl ? 'تحدث مع المبيعات الآن' : 'Start WhatsApp Chat'}
                      </strong>
                    </span>
                  </a>
                  <a
                    href="https://wa.me/201281717577?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%20%D8%AA%D8%B1%D9%86%D8%AF%D9%84%D8%A7%D9%8A%D9%86%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mc-copy-btn ext-link"
                    aria-label={isRtl ? 'فتح محادثة واتساب' : 'Open WhatsApp'}
                    title={isRtl ? 'فتح محادثة واتساب' : 'Open WhatsApp'}
                  >
                    <FaArrowUpRightFromSquare size={12} />
                  </a>
                </div>

                {/* 3. Official Email */}
                <div className="mc-item">
                  <a href={`mailto:${CONTACT_EMAIL}`} className="mc-main-link">
                    <span className="mc-icon email">
                      <FaEnvelope size={15} />
                    </span>
                    <span className="mc-text">
                      <span className="mc-label">{isRtl ? 'البريد الإلكتروني وعروض الأسعار' : 'Email & Corporate Quotes'}</span>
                      <strong className="mc-value" dir="ltr">{CONTACT_EMAIL}</strong>
                    </span>
                  </a>
                  <button
                    type="button"
                    className={`mc-copy-btn ${copiedEmail ? 'copied' : ''}`}
                    onClick={copyEmailAddress}
                    aria-label={isRtl ? 'نسخ البريد الإلكتروني' : 'Copy email address'}
                    title={copiedEmail ? (isRtl ? 'تم النسخ' : 'Copied') : (isRtl ? 'نسخ البريد' : 'Copy')}
                  >
                    {copiedEmail ? <FaCheck size={13} /> : <FaCopy size={13} />}
                  </button>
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
                    <form className="clean-contact-form" noValidate onSubmit={handleSubmitContact}>
                      {/* Inquiry Type Selector */}
                      <div className={`inquiry-selector-block ${invalidField === 'inquiry' ? 'has-field-error' : ''}`}>
                        <span className="selector-label">
                          {isRtl ? 'نوع الاستفسار *' : 'Inquiry Topic *'}
                        </span>
                        <div className="selector-pills">
                          {inquiryCategories.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              className={`topic-pill ${selectedInquiry === cat.id ? 'active' : ''}`}
                              onClick={() => {
                                setSelectedInquiry(cat.id);
                                if (invalidField === 'inquiry') setInvalidField('');
                              }}
                            >
                              {cat.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="form-row-2col">
                        <div className={`form-field ${invalidField === 'full_name' ? 'has-field-error' : ''}`}>
                          <label htmlFor="contact_full_name">{isRtl ? 'الاسم بالكامل *' : 'Full Name *'}</label>
                          <div className="input-wrap">
                            <FaUser className="in-icon" size={13} />
                            <input
                              id="contact_full_name"
                              name="full_name"
                              type="text"
                              placeholder={isRtl ? 'الاسم الثلاثي' : 'Your full name'}
                              value={formData.full_name}
                              onChange={(e) => handleContactFieldChange('full_name', e.target.value)}
                            />
                          </div>
                        </div>

                        <div className={`form-field ${invalidField === 'phone' ? 'has-field-error' : ''}`}>
                          <label htmlFor="contact_phone">{isRtl ? 'رقم الهاتف / واتساب *' : 'Phone / WhatsApp *'}</label>
                          <div className="input-wrap">
                            <FaPhone className="in-icon" size={13} />
                            <input
                              id="contact_phone"
                              name="phone"
                              type="tel"
                              dir="ltr"
                              placeholder={isRtl ? '01xxxxxxxxx' : '+20 1xxxxxxxxx'}
                              value={formData.phone}
                              onChange={(e) => handleContactFieldChange('phone', e.target.value)}
                            />
                          </div>
                        </div>
                      </div>

                      <div className={`form-field ${invalidField === 'email' ? 'has-field-error' : ''}`}>
                        <label htmlFor="contact_email">{isRtl ? 'البريد الإلكتروني *' : 'Email Address *'}</label>
                        <div className="input-wrap">
                          <FaEnvelope className="in-icon" size={13} />
                          <input
                            id="contact_email"
                            name="email"
                            type="email"
                            dir="ltr"
                            placeholder="name@example.com"
                            value={formData.email}
                            onChange={(e) => handleContactFieldChange('email', e.target.value)}
                          />
                        </div>
                      </div>

                      <div className={`form-field ${invalidField === 'message' ? 'has-field-error' : ''}`}>
                        <label htmlFor="contact_message">{isRtl ? 'تفاصيل الرسالة أو الطلب *' : 'Your Message *'}</label>
                        <textarea
                          id="contact_message"
                          name="message"
                          rows={3}
                          placeholder={
                            isRtl
                              ? 'اكتب استفسارك أو تفاصيل المنتجات المطلوبة...'
                              : 'Write your question or required product specs...'
                          }
                          value={formData.message}
                          onChange={(e) => handleContactFieldChange('message', e.target.value)}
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
                      <h3>{isRtl ? 'معارض وفروع ترندلاين الرسمية' : 'Official Showrooms & Branches'}</h3>
                      {/* <p>
                        {isRtl
                          ? 'تشرفنا زيارتكم لمعاينة الأجهزة أو استلام طلباتكم مباشرة من فروعنا بوسط البلد.'
                          : 'Visit our Downtown showrooms to inspect devices in person or pick up your order.'}
                      </p> */}
                    </div>
                    <span className="open-status-badge">
                      <i className="dot" />
                      {isRtl ? 'مفتوح يومياً' : 'Open Daily'}
                    </span>
                  </div>

                  <div className="showroom-facts-list">
                    <div className="sr-fact-row">
                      <div className="fact-icon">
                        <FaLocationDot size={15} />
                      </div>
                      <div className="fact-content">
                        <span className="fact-label">{isRtl ? 'فرع مول البستان' : 'El-Bostan Mall Branch'}</span>
                        <strong>
                          {isRtl
                            ? 'متجر صابر — الطابق السفلي — مول البستان — 5 شارع يوسف الجندي، باب اللوق، وسط البلد'
                            : 'Saber Store — Lower Ground — El-Bostan Mall — 5 Youssef El-Gendy St., Bab El-Louk, Downtown'}
                        </strong>
                      </div>
                    </div>

                    <div className="sr-fact-row">
                      <div className="fact-icon">
                        <FaLocationDot size={15} />
                      </div>
                      <div className="fact-content">
                        <span className="fact-label">{isRtl ? 'فرع شارع التحرير' : 'El-Tahrir St. Branch'}</span>
                        <strong>
                          {isRtl
                            ? '١٦٧ شارع التحرير، باب اللوق، وسط البلد، القاهرة'
                            : '167 El-Tahrir St., Bab El-Louk, Downtown, Cairo'}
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
                        <span className="fact-label">{isRtl ? 'خدمات الفروع' : 'In-Store Services'}</span>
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
                  alt="Trendline"
                  width={176}
                  height={50}
                  className="footer-logo-img"
                  priority={false}
                />
              </Link>

              {/* <p className="brand-summary">
                {isRtl
                  ? 'ترندلاين سيستمز هي وجهتك الإلكترونية المعتمدة والموثوقة في مصر لأجهزة تكنولوجيا المعلومات، حيث تضم علامات تجارية رائدة تشمل Hikvision وDahua وUniview وUniarch وWIZnet وBosch وHoneywell وPanduit وPremiumline وD-Link وCisco وRuijie وTP-Link وLegrand، بالإضافة إلى حلول الألياف الضوئية.'
                  : "Trendline Systems is Egypt's authorized and trusted online destination for IT devices, with brands including Hikvision, Dahua, Uniview, Uniarch, WIZnet, Bosch, Honeywell, Panduit, Premiumline, D-Link, Cisco, Ruijie, TP-Link, and Legrand, as well as fiber optics solutions."}
              </p> */}

              <div className="brand-about-pillars">
                <span className="pillars-heading">{isRtl ? 'من نحن' : 'About Us'}</span>
                <ul className="pillars-mini-list">
                  <li>
                    <strong>{isRtl ? 'الخبرة:' : 'Expertise:'}</strong>{' '}
                    {isRtl
                      ? 'فريقنا من المحترفين يتمتع بمعرفة واسعة وخبرة في تكامل الأنظمة.'
                      : 'Our team of professionals has extensive knowledge and experience in systems integration.'}
                  </li>
                  <li>
                    <strong>{isRtl ? 'الجودة:' : 'Quality:'}</strong>{' '}
                    {isRtl
                      ? 'نحن ملتزمون بتقديم منتجات وخدمات عالية الجودة تلبي معايير الصناعة.'
                      : 'We are committed to delivering high-quality products and services that meet industry standards.'}
                  </li>
                  <li>
                    <strong>{isRtl ? 'تركيزنا على العميل:' : 'Customer Focus:'}</strong>{' '}
                    {isRtl
                      ? 'رضاك هو أولويتنا، نحن نقدم حلولًا مخصصة ودعمًا استثنائيًا.'
                      : 'Your satisfaction is our priority; we provide tailored solutions and exceptional support.'}
                  </li>
                  <li>
                    <strong>{isRtl ? 'الابتكار:' : 'Innovation:'}</strong>{' '}
                    {isRtl
                      ? 'نحن نستخدم أحدث التقنيات لتقديم حلول مبتكرة وفعالة.'
                      : 'We leverage the latest technologies to deliver innovative and effective solutions.'}
                  </li>
                </ul>
              </div>

              <div className="footer-social-row">
                <a
                  href="https://api.whatsapp.com/send?phone=201281717577"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="soc-link whatsapp"
                  aria-label={isRtl ? 'واتساب ترندلاين' : 'WhatsApp'}
                  title={isRtl ? 'تواصل عبر واتساب' : 'Chat on WhatsApp'}
                >
                  <FaWhatsapp size={16} />
                </a>
                <a
                  href="https://www.facebook.com/Trendlineeg/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="soc-link facebook"
                  aria-label="Facebook"
                  title="Facebook"
                >
                  <FaFacebookF size={14} />
                </a>
                <a
                  href="https://www.instagram.com/trendlineeg/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="soc-link instagram"
                  aria-label="Instagram"
                  title="Instagram"
                >
                  <FaInstagram size={15} />
                </a>
                <a
                  href="tel:+201281717577"
                  className="soc-link phone"
                  aria-label={isRtl ? 'اتصال هاتفي مباشر' : 'Direct Phone Call'}
                  title={isRtl ? 'اتصال مباشر: +20 128 171 7577' : 'Call Now: +20 128 171 7577'}
                >
                  <FaPhone size={14} />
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
                    {isRtl ? 'البحث في المتجر' : 'Advanced Search'}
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
                  <Link href={formatLangHref('/about', lang)}>
                    {isRtl ? 'من نحن — عن ترندلاين' : 'About Trendline'}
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
                    <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">
                      {CONTACT_EMAIL}
                    </a>
                  </div>
                </li>
                <li>
                  <FaLocationDot className="cs-icon" size={13} />
                  <div>
                    <span className="cs-lbl">{isRtl ? 'العنوان (1):' : 'Branch 1:'}</span>
                    <span>
                      {isRtl
                        ? 'متجر صابر - الطابق السفلي - مول البستان - 5 شارع يوسف الجندي - باب اللوق'
                        : 'Saber Store - Lower Ground Floor - El-Bostan Mall - 5 Youssef El-Gendy St. - Bab El-Louk'}
                    </span>
                  </div>
                </li>
                <li>
                  <FaLocationDot className="cs-icon" size={13} />
                  <div>
                    <span className="cs-lbl">{isRtl ? 'العنوان (2):' : 'Branch 2:'}</span>
                    <span>
                      {isRtl
                        ? '١٦٧ شارع التحرير - باب اللوق - وسط البلد'
                        : '167 El-Tahrir St. - Bab El-Louk - Downtown, Cairo'}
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
            <p className="copyright-txt" suppressHydrationWarning>
              {`© 2019 - ${currentYear} `}
              <strong>Trendline</strong>.{' '}
              {isRtl ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}
            </p>

            {/* <p className="tax-txt">
              {isRtl
                ? 'سجل تجاري وبطاقة ضريبية معتمدة | متجر إلكتروني رسمي'
                : 'Registered Commercial Entity & Certified Tax ID'}
            </p> */}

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
