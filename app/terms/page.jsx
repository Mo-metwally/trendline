'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import Navbar from '@/src/components/common/Navbar/Navbar';
import Footer from '@/src/components/common/Footer/Footer';
import useTrendlineLang, { formatLangHref } from '@/src/hooks/useTrendlineLang';
import {
  FaHouse,
  FaChevronLeft,
  FaChevronRight,
  FaShieldHalved,
  FaCreditCard,
  FaTruckFast,
  FaMagnifyingGlass,
  FaPrint,
  FaCheck,
  FaMoneyBillWave,
  FaBuildingColumns,
  FaBolt,
  FaFileInvoiceDollar,
  FaHandHoldingDollar,
  FaScaleBalanced,
  FaWhatsapp,
  FaPhone,
  FaXmark,
  FaArrowLeft,
  FaArrowRight,
  FaCircleCheck,
} from 'react-icons/fa6';
import './TermsPage.scss';

const TERMS_DATA = {
  ar: {
    badge: "ترندلاين سيستمز (Trendline Systems) — Egypt's First and Top Authorized IT Devices Online Store",
    pageTitle: 'الشروط والأحكام – Trendline Systems',
    welcomeLead: 'عزيزي العميل، برجاء الاطلاع على الشروط التالية لضمان تقديم أفضل خدمة.',
    searchPlaceholder: 'ابحث في بنود الضمان، الاستبدال، الدفع، أو التسليم...',
    printBtn: 'طباعة الشروط والأحكام',
    clearSearch: 'مسح البحث',
    noResults: 'لا توجد بنود مطابقة لعبارة البحث الحالية.',
    tocHeading: 'فهرس الأقسام الرئيسية',
    needHelpTitle: 'هل لديك استفسار حول عرض سعر أو ضمان؟',
    needHelpText: 'فريق المبيعات والدعم الفني في TrendLine جاهز لمساعدتك وتوضيح كافة التفاصيل.',
    whatsappBtn: 'تواصل عبر واتساب',
    callBtn: 'اتصال مباشر',
    browseProductsBtn: 'تصفح منتجات المتجر',
    highlights: [
      {
        num: '14 يوماً',
        label: 'مهلة الاستبدال والاسترجاع في حالة عيوب الصناعة وفق الشروط المعتمدة',
      },
      {
        num: '6 وسائل سداد',
        label: 'نقدي، تحويل بنكي، InstaPay، شيك، بطاقات Visa، وتقسيط بنكي معتمد',
      },
      {
        num: 'اعتماد رسمي',
        label: 'توثيق واضح لعروض الأسعار والضرائب ومحاضر الفحص والاستلام',
      },
    ],
    sections: [
      {
        id: 'warranty-terms',
        numberTag: '01',
        kicker: 'القسم الأول',
        title: 'أولاً: شروط الضمان',
        theme: 'warranty',
        clauses: [
          {
            num: 1,
            heading: 'مدة الضمان:',
            body: 'تكون مدة الضمان وفقًا للمدة المحددة في عرض السعر أو فاتورة البيع، وتبدأ من تاريخ الشراء.',
          },
          {
            num: 2,
            heading: 'نطاق الضمان:',
            body: 'يغطي الضمان عيوب الصناعة فقط، ولا يشمل الأعطال الناتجة عن سوء الاستخدام أو الحوادث أو التلف المادي أو الكسر أو الحرق أو تقلبات التيار الكهربائي.',
          },
          {
            num: 3,
            heading: 'الاستبدال والاسترجاع:',
            body: 'يُسمح بطلب الاستبدال أو الاسترجاع خلال 14 يومًا من تاريخ الشراء في حالة وجود عيب صناعة، وبعد فحص المنتج والتأكد من حالته الأصلية واكتمال جميع ملحقاته وتغليفه الأصلي.',
          },
          {
            num: 4,
            heading: 'إلغاء الضمان:',
            body: 'يُلغى الضمان في حالة فتح الجهاز أو محاولة إصلاحه أو إجراء تعديلات عليه خارج مركز الصيانة المعتمد من الشركة أو الوكيل.',
          },
          {
            num: 5,
            heading: 'البرامج والبيانات:',
            body: 'لا يشمل الضمان أنظمة التشغيل أو البرامج أو التطبيقات أو التعريفات (Drivers)، كما لا تتحمل الشركة مسؤولية فقدان البيانات أو تلفها، بما في ذلك البيانات المخزنة على الأقراص الصلبة (HDD).',
          },
          {
            num: 6,
            heading: 'الملحقات والبطاريات:',
            body: 'تخضع البطاريات والشواحن والملحقات لمدة الضمان المحددة لها في الفاتورة أو عرض السعر، إن وجدت.',
          },
          {
            num: 7,
            heading: 'توقف المنتج:',
            body: 'في حالة توقف إنتاج المنتج أو عدم توافره، يجوز تقديم بديل مناسب وفقًا للمواصفات والتوافر، بعد الاتفاق مع العميل على أي فروق سعرية أو تسويات لازمة.',
          },
          {
            num: 8,
            heading: 'فحص المنتج عند الاستلام:',
            body: 'يقر العميل باستلام المنتج بالحالة الظاهرية السليمة وبكامل ملحقاته، مع ضرورة الإبلاغ عن أي تلف ظاهري أو نقص قبل مغادرة مقر الاستلام أو توقيع محضر التسليم.',
          },
          {
            num: 9,
            heading: 'الشاشات والبكسلات:',
            body: 'تخضع الشاشات لسياسة العيوب المعتمدة من الشركة المصنعة، ولا يُعتبر وجود من 1 إلى 5 بكسلات معيبة عيبًا يستوجب الاستبدال إلا إذا نصت سياسة الشركة المصنعة على خلاف ذلك.',
          },
          {
            num: 10,
            heading: 'الصيانة:',
            body: 'يتم تسليم المنتجات للصيانة وفقًا لإجراءات مركز الصيانة المعتمد. وتختلف مدة الإصلاح حسب طبيعة العطل وتوافر قطع الغيار، مع مراعاة شروط الضمان الخاصة بالمنتج.',
          },
        ],
      },
      {
        id: 'payment-terms',
        numberTag: '02',
        kicker: 'القسم الثاني',
        title: 'ثانيًا: شروط الدفع',
        theme: 'payment',
        clauses: [
          {
            num: 1,
            heading: '',
            body: 'يتم السداد بإحدى الوسائل المتفق عليها والمعتمدة في عرض السعر:',
            paymentMethods: [
              { label: 'الدفع النقدي.', icon: 'cash' },
              { label: 'التحويل البنكي.', icon: 'bank' },
              { label: 'InstaPay.', icon: 'instapay' },
              { label: 'شيك باسم الشركة.', icon: 'cheque' },
              { label: 'الدفع ببطاقات Visa.', icon: 'visa' },
              {
                label: 'التقسيط من خلال البنوك أو الجهات المتاحة والمعتمدة، وفقًا لشروط كل جهة.',
                icon: 'installment',
              },
            ],
          },
          {
            num: 2,
            heading: '',
            body: 'يتم تأكيد الطلب بعد الاتفاق على طريقة الدفع واعتماد عرض السعر.',
          },
          {
            num: 3,
            heading: '',
            body: 'في حالة الاتفاق على دفعة مقدمة أو دفعات مرحلية، يتم الالتزام بمواعيد ونسب السداد الموضحة في عرض السعر أو الاتفاق الكتابي المعتمد.',
          },
          {
            num: 4,
            heading: '',
            body: 'لا تُطبق أي تسهيلات ائتمانية أو آجال سداد إلا بموافقة كتابية مسبقة من الشركة.',
          },
          {
            num: 5,
            heading: '',
            body: 'تخضع الأسعار والضرائب وأي خصومات أو رسوم إضافية لما هو موضح صراحةً في عرض السعر المعتمد.',
          },
        ],
      },
      {
        id: 'sales-delivery-terms',
        numberTag: '03',
        kicker: 'القسم الثالث',
        title: 'ثالثًا: شروط البيع والتسليم',
        theme: 'delivery',
        clauses: [
          {
            num: 1,
            heading: 'صلاحية عرض السعر:',
            body: 'يسري عرض السعر خلال المدة المحددة به، وفي حالة عدم تحديد مدة، تظل الأسعار خاضعة لتأكيد الشركة عند اعتماد الطلب.',
          },
          {
            num: 2,
            heading: 'توافر المنتجات:',
            body: 'تخضع الكميات ومواعيد التوريد لتوافر المنتجات لدى الشركة والموردين. ويتم إبلاغ العميل بأي تغيير جوهري قبل تأكيد الطلب.',
          },
          {
            num: 3,
            heading: 'موعد التسليم:',
            body: 'يتم تحديد موعد التسليم بعد اعتماد عرض السعر وتأكيد الطلب واستيفاء شروط الدفع المتفق عليها.',
          },
          {
            num: 4,
            heading: 'مكان التسليم:',
            body: 'يكون التسليم في مقر الشركة أو في الموقع المتفق عليه كتابةً. ولا تشمل الأسعار تكلفة الشحن أو النقل إلا إذا تم النص على خلاف ذلك في عرض السعر.',
          },
          {
            num: 5,
            heading: 'التركيب والبرمجة:',
            body: 'لا تشمل الأسعار أعمال التوصيل أو التركيب أو البرمجة أو الإعداد أو التشغيل، إلا إذا كانت مدرجة صراحةً ضمن بنود عرض السعر.',
          },
          {
            num: 6,
            heading: 'الضرائب:',
            body: 'يتم توضيح قيمة ضريبة القيمة المضافة وأي خصومات ضريبية أو تجارية مطبقة في عرض السعر أو الفاتورة، وفقًا للمعاملة الضريبية المعتمدة.',
          },
          {
            num: 7,
            heading: 'تغيير الطلب أو إلغاؤه:',
            body: 'تخضع طلبات تعديل الكميات أو المواصفات أو إلغاء الطلب بعد اعتماده لموافقة الشركة، مع تسوية أي التزامات أو تكاليف تم تحملها بالفعل وفقًا للاتفاق المعتمد.',
          },
          {
            num: 8,
            heading: 'مسؤولية الاستلام:',
            body: 'يلتزم العميل أو من ينوب عنه بفحص الكميات والموديلات والملحقات عند الاستلام، وإثبات أي اختلاف أو نقص في مستند التسليم.',
          },
          {
            num: 9,
            heading: 'الاعتماد الكتابي:',
            body: 'يُعتد بالتعديلات أو الاستثناءات المتفق عليها متى تم توثيقها كتابيًا واعتمادها من الطرفين.',
          },
        ],
      },
    ],
  },
  en: {
    badge: "Trendline Systems — Egypt's First and Top Authorized IT Devices Online Store",
    pageTitle: 'Terms & Conditions – Trendline Systems',
    welcomeLead: 'Dear Customer, please review the following terms carefully to ensure we deliver the best service experience.',
    searchPlaceholder: 'Search warranty, returns, payment, or delivery clauses...',
    printBtn: 'Print Charter',
    clearSearch: 'Clear',
    noResults: 'No clauses matched your current search query.',
    tocHeading: 'Charter Sections',
    needHelpTitle: 'Questions about a quotation or warranty?',
    needHelpText: 'Our engineering sales and customer support team at TrendLine is ready to assist you.',
    whatsappBtn: 'WhatsApp Support',
    callBtn: 'Direct Call',
    browseProductsBtn: 'Explore Store Catalog',
    highlights: [
      {
        num: '14-Day Window',
        label: 'Replacement & return eligibility for verified manufacturing defects in original condition',
      },
      {
        num: '6 Payment Channels',
        label: 'Cash, Bank Transfer, InstaPay, Corporate Cheque, Visa Cards & Approved Installments',
      },
      {
        num: 'Certified Handover',
        label: 'Transparent quotations, tax documentation, and formal delivery inspection records',
      },
    ],
    sections: [
      {
        id: 'warranty-terms',
        numberTag: '01',
        kicker: 'Section One',
        title: 'First: Warranty Terms',
        theme: 'warranty',
        clauses: [
          {
            num: 1,
            heading: 'Warranty Duration:',
            body: 'The warranty period follows the duration stated in the quotation or sales invoice and commences from the date of purchase.',
          },
          {
            num: 2,
            heading: 'Warranty Coverage:',
            body: 'Warranty covers manufacturing defects only and excludes malfunctions caused by misuse, accidents, physical damage, breakage, burn damage, or electrical power fluctuations.',
          },
          {
            num: 3,
            heading: 'Replacement & Returns:',
            body: 'Replacement or return requests are permitted within 14 days of purchase in the event of a manufacturing defect, subject to technical inspection confirming original condition, complete accessories, and original packaging.',
          },
          {
            num: 4,
            heading: 'Warranty Voiding:',
            body: 'Warranty is voided if the device is opened, repaired, or modified outside an authorized company or distributor service center.',
          },
          {
            num: 5,
            heading: 'Software & Data:',
            body: 'Warranty does not cover operating systems, software, applications, or drivers, and the company bears no liability for data loss or corruption, including data stored on hard disk drives (HDD).',
          },
          {
            num: 6,
            heading: 'Accessories & Batteries:',
            body: 'Batteries, chargers, and accessories are governed by their specific warranty period stated in the invoice or quotation, if applicable.',
          },
          {
            num: 7,
            heading: 'Discontinued Products:',
            body: 'If a product is discontinued or unavailable, a suitable alternative matching specifications and availability may be offered upon mutual agreement on any price differences or adjustments.',
          },
          {
            num: 8,
            heading: 'Inspection Upon Receipt:',
            body: 'The customer acknowledges receiving the product in sound external condition with full accessories, and must report any visible damage or shortage prior to leaving the pickup premises or signing the delivery note.',
          },
          {
            num: 9,
            heading: 'Displays & Pixel Policy:',
            body: 'Monitors and displays follow the manufacturer’s official pixel policy; 1 to 5 defective pixels are not considered a replaceable defect unless the manufacturer’s policy explicitly states otherwise.',
          },
          {
            num: 10,
            heading: 'Maintenance Procedures:',
            body: 'Products are submitted for servicing in accordance with authorized service center procedures. Turnaround time varies based on fault nature, spare-part availability, and product warranty terms.',
          },
        ],
      },
      {
        id: 'payment-terms',
        numberTag: '02',
        kicker: 'Section Two',
        title: 'Second: Payment Terms',
        theme: 'payment',
        clauses: [
          {
            num: 1,
            heading: '',
            body: 'Payment is settled via one of the agreed methods approved in the quotation:',
            paymentMethods: [
              { label: 'Cash payment.', icon: 'cash' },
              { label: 'Bank transfer.', icon: 'bank' },
              { label: 'InstaPay.', icon: 'instapay' },
              { label: 'Corporate cheque payable to the company.', icon: 'cheque' },
              { label: 'Visa card payment.', icon: 'visa' },
              {
                label: 'Installment plans via available & approved banks or financing providers, subject to each provider’s terms.',
                icon: 'installment',
              },
            ],
          },
          {
            num: 2,
            heading: '',
            body: 'Orders are confirmed upon agreeing on the payment method and approving the official quotation.',
          },
          {
            num: 3,
            heading: '',
            body: 'Where an advance payment or milestone payments are agreed upon, payment schedules and percentages stated in the quotation or written agreement apply strictly.',
          },
          {
            num: 4,
            heading: '',
            body: 'No credit facilities or deferred payment terms apply without prior written approval from the company.',
          },
          {
            num: 5,
            heading: '',
            body: 'Prices, taxes, discounts, and any additional fees are governed strictly by what is explicitly stated in the approved quotation.',
          },
        ],
      },
      {
        id: 'sales-delivery-terms',
        numberTag: '03',
        kicker: 'Section Three',
        title: 'Third: Sales & Delivery Terms',
        theme: 'delivery',
        clauses: [
          {
            num: 1,
            heading: 'Quotation Validity:',
            body: 'Quotations remain valid for the duration specified therein; if unspecified, prices remain subject to company confirmation upon order approval.',
          },
          {
            num: 2,
            heading: 'Product Availability:',
            body: 'Quantities and supply schedules are subject to stock availability with the company and suppliers. Customers are notified of any material change prior to order confirmation.',
          },
          {
            num: 3,
            heading: 'Delivery Schedule:',
            body: 'Delivery dates are scheduled after quotation approval, order confirmation, and fulfillment of agreed payment terms.',
          },
          {
            num: 4,
            heading: 'Delivery Location:',
            body: 'Delivery takes place at company premises or the location agreed in writing. Prices exclude shipping or transport charges unless explicitly stated in the quotation.',
          },
          {
            num: 5,
            heading: 'Installation & Configuration:',
            body: 'Prices exclude cabling, installation, programming, setup, or commissioning unless explicitly itemized in the quotation.',
          },
          {
            num: 6,
            heading: 'Taxes:',
            body: 'VAT and any applicable tax or commercial deductions are detailed in the quotation or invoice in accordance with approved tax regulations.',
          },
          {
            num: 7,
            heading: 'Order Modification or Cancellation:',
            body: 'Requests to amend quantities, specifications, or cancel an approved order require company approval and settlement of any incurred commitments or costs.',
          },
          {
            num: 8,
            heading: 'Receipt Responsibility:',
            body: 'The customer or authorized representative must inspect quantities, models, and accessories upon receipt and record any discrepancy on the delivery note.',
          },
          {
            num: 9,
            heading: 'Written Amendments:',
            body: 'Any agreed modifications or exceptions are valid only when documented in writing and signed/approved by both parties.',
          },
        ],
      },
    ],
  },
};

function renderSectionIcon(theme) {
  if (theme === 'warranty') return <FaShieldHalved />;
  if (theme === 'payment') return <FaCreditCard />;
  return <FaTruckFast />;
}

function renderPaymentMethodIcon(iconKey) {
  switch (iconKey) {
    case 'cash':
      return <FaMoneyBillWave />;
    case 'bank':
      return <FaBuildingColumns />;
    case 'instapay':
      return <FaBolt />;
    case 'cheque':
      return <FaFileInvoiceDollar />;
    case 'visa':
      return <FaCreditCard />;
    case 'installment':
    default:
      return <FaHandHoldingDollar />;
  }
}

function TermsPageContent() {
  const { lang, isRtl, setLang } = useTrendlineLang('ar');

  useEffect(() => {
    document.title = isRtl
      ? 'الشروط والأحكام – Trendline Systems'
      : 'Terms & Conditions – Trendline Systems';
  }, [isRtl]);
  const content = lang === 'en' ? TERMS_DATA.en : TERMS_DATA.ar;

  const [searchQuery, setSearchQuery] = useState('');
  const [activeSectionId, setActiveSectionId] = useState('warranty-terms');
  const [readingProgress, setReadingProgress] = useState(0);

  // Scroll spy & top reading progress bar
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0) {
        setReadingProgress(Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)));
      }

      const sectionIds = ['warranty-terms', 'payment-terms', 'sales-delivery-terms'];
      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const el = document.getElementById(sectionIds[i]);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 190) {
            setActiveSectionId(sectionIds[i]);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return content.sections;

    return content.sections
      .map((sec) => {
        const matchingClauses = sec.clauses.filter((cl) => {
          const inHead = (cl.heading || '').toLowerCase().includes(q);
          const inBody = (cl.body || '').toLowerCase().includes(q);
          const inMethods = (cl.paymentMethods || []).some((m) =>
            m.label.toLowerCase().includes(q)
          );
          return inHead || inBody || inMethods;
        });
        return { ...sec, clauses: matchingClauses };
      })
      .filter((sec) => sec.clauses.length > 0);
  }, [content.sections, searchQuery]);

  const scrollToSection = (id) => {
    setActiveSectionId(id);
    const el = document.getElementById(id);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 108;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  return (
    <div className="terms-page-root" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Subtle Top Reading Progress Indicator */}
      <div className="terms-reading-progress-track no-print" aria-hidden="true">
        <div className="terms-reading-progress-fill" style={{ width: `${readingProgress}%` }} />
      </div>

      <div className="no-print">
        <Navbar lang={lang} onToggleLang={setLang} />
      </div>

      {/* =====================================================================
          1. THESIS CHARTER HERO (DEEP SAPPHIRE ARCHITECTURE)
          ===================================================================== */}
      <section className="terms-hero-stage">
        <div className="hero-grid-mesh" aria-hidden="true" />
        <div className="hero-radial-aura aura-primary" aria-hidden="true" />
        <div className="hero-radial-aura aura-secondary" aria-hidden="true" />

        <div className="terms-hero-container">
          {/* Breadcrumbs */}
          <nav className="terms-breadcrumbs no-print" aria-label="Breadcrumb">
            <Link href={formatLangHref('/', lang)} className="crumb-link">
              <FaHouse size={13} />
              <span>{isRtl ? 'الرئيسية' : 'Home'}</span>
            </Link>
            {isRtl ? <FaChevronLeft className="crumb-sep" size={11} /> : <FaChevronRight className="crumb-sep" size={11} />}
            <span className="crumb-current">{isRtl ? 'الشروط والأحكام' : 'Terms & Conditions'}</span>
          </nav>

          <div className="hero-charter-header">
            <div className="charter-kicker-pill">
              <FaScaleBalanced size={13} />
              <span>{content.badge}</span>
            </div>

            <h1 className="charter-main-title">{content.pageTitle}</h1>
            <p className="charter-welcome-lead">{content.welcomeLead}</p>

            {/* Search & Print Controls */}
            <div className="charter-controls-bar no-print">
              <div className="charter-search-box">
                <FaMagnifyingGlass className="search-ico" size={15} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={content.searchPlaceholder}
                  aria-label={content.searchPlaceholder}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="btn-clear-query"
                    onClick={() => setSearchQuery('')}
                    title={content.clearSearch}
                  >
                    <FaXmark size={13} />
                  </button>
                )}
              </div>

              <button
                type="button"
                className="btn-print-charter"
                onClick={() => window.print()}
              >
                <FaPrint size={14} />
                <span>{content.printBtn}</span>
              </button>
            </div>
          </div>

          {/* 3 Executive Highlights Strip */}
          <div className="charter-highlights-strip">
            {content.highlights.map((hl, idx) => (
              <div key={idx} className="highlight-glass-tile">
                <div className="hl-check-dot">
                  <FaCircleCheck size={14} />
                </div>
                <div className="hl-copy">
                  <strong>{hl.num}</strong>
                  <span>{hl.label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. MAIN EDITORIAL CHARTER LAYOUT (STICKY INDEX + CLAUSES)
          ===================================================================== */}
      <main className="terms-editorial-main">
        <div className="terms-layout-grid">
          {/* Sticky Table of Contents & Support Sidebar */}
          <aside className="terms-sidebar-nav no-print">
            <div className="sidebar-sticky-box">
              <div className="toc-card">
                <h2 className="toc-title">{content.tocHeading}</h2>
                <div className="toc-links-stack">
                  {content.sections.map((sec) => {
                    const isActive = activeSectionId === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        className={`toc-nav-btn theme-${sec.theme} ${isActive ? 'active' : ''}`}
                        onClick={() => scrollToSection(sec.id)}
                      >
                        <span className="toc-num">{sec.numberTag}</span>
                        <div className="toc-meta">
                          <strong>{sec.title}</strong>
                          <small>
                            {sec.clauses.length} {isRtl ? 'بنود معتمدة' : 'clauses'}
                          </small>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Direct Support Card */}
              <div className="charter-help-card">
                <h3>{content.needHelpTitle}</h3>
                <p>{content.needHelpText}</p>
                <div className="help-actions">
                  <a
                    href="https://wa.me/201281717577"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="help-btn wa"
                  >
                    <FaWhatsapp size={15} />
                    <span>{content.whatsappBtn}</span>
                  </a>
                  <a href="tel:+201281717577" className="help-btn call">
                    <FaPhone size={13} />
                    <span>{content.callBtn}</span>
                  </a>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Clauses Document Stream */}
          <div className="terms-document-column">
            {filteredSections.length === 0 ? (
              <div className="terms-empty-search">
                <p>{content.noResults}</p>
                <button type="button" onClick={() => setSearchQuery('')}>
                  {content.clearSearch}
                </button>
              </div>
            ) : (
              filteredSections.map((section) => (
                <article
                  key={section.id}
                  id={section.id}
                  className={`terms-section-block theme-${section.theme}`}
                >
                  {/* Section Architectural Header */}
                  <header className="section-block-header">
                    <div className="sec-icon-badge">{renderSectionIcon(section.theme)}</div>
                    <div className="sec-titles">
                      <span className="sec-eyebrow">
                        {section.numberTag} — {section.kicker}
                      </span>
                      <h2>{section.title}</h2>
                    </div>
                  </header>

                  {/* Numbered Clauses List */}
                  <ol className="clauses-ordered-list">
                    {section.clauses.map((clause) => (
                      <li key={clause.num} className="clause-card">
                        <div className="clause-num-badge" aria-hidden="true">
                          {String(clause.num).padStart(2, '0')}
                        </div>

                        <div className="clause-content-wrap">
                          <p className="clause-paragraph">
                            {clause.heading && (
                              <strong className="clause-lead-title">{clause.heading} </strong>
                            )}
                            <span>{clause.body}</span>
                          </p>

                          {/* Approved Payment Channels Sub-Grid (Section 2, Clause 1) */}
                          {clause.paymentMethods && (
                            <ul className="approved-payment-methods-grid">
                              {clause.paymentMethods.map((pm, idx) => (
                                <li
                                  key={idx}
                                  className={`pm-method-pill ${idx === 5 ? 'span-wide' : ''}`}
                                >
                                  <span className="pm-ico">{renderPaymentMethodIcon(pm.icon)}</span>
                                  <span className="pm-txt">{pm.label}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                </article>
              ))
            )}

            {/* =================================================================
                OFFICIAL TRENDLINE EG CLOSING SIGNATURE SEAL
                ================================================================= */}
            {/* <section className="charter-signature-seal">
              <div className="seal-glow" aria-hidden="true" />
              <div className="seal-content">
                <div className="seal-badge-mark">
                  <FaCheck size={16} />
                </div>
                <div className="seal-brand-block" dir="ltr">
                  <h3 className="seal-brand-name">TrendLine eg</h3>
                  <p className="seal-brand-motto">Empowering Connectivity, Securing Growth.</p>
                </div>
              </div>

              <div className="seal-cta no-print">
                <Link href={formatLangHref('/products', lang)} className="btn-seal-explore">
                  <span>{content.browseProductsBtn}</span>
                  {isRtl ? <FaArrowLeft size={13} /> : <FaArrowRight size={13} />}
                </Link>
              </div>
            </section> */}
          </div>
        </div>
      </main>

      <div className="no-print">
        <Footer lang={lang} showContactTrust={false} />
      </div>
    </div>
  );
}

export default function TermsAndConditionsPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#061228',
            color: '#ffffff',
            fontFamily: 'Cairo, sans-serif',
            fontWeight: 800,
          }}
        >
          TrendLine — جاري تحميل الشروط والأحكام...
        </div>
      }
    >
      <TermsPageContent />
    </Suspense>
  );
}
