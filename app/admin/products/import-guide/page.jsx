'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import JSZip from 'jszip';
import {
  AdminSidebar,
  AdminHeader,
  useToast,
} from '@/src/components/adminComponents';
import {
  FaArrowRight,
  FaArrowLeft,
  FaFileZipper,
  FaFileCsv,
  FaFolderOpen,
  FaFolderTree,
  FaImage,
  FaVideo,
  FaCompress,
  FaCircleCheck,
  FaWandMagicSparkles,
  FaLanguage,
  FaPlus,
  FaTrashCan,
  FaCopy,
  FaCheck,
  FaDownload,
  FaLayerGroup,
  FaBarcode,
  FaScrewdriverWrench,
  FaBolt,
  FaBookOpen,
} from 'react-icons/fa6';
import './ImportGuide.scss';

function toCSVRow(arr) {
  return arr
    .map((val) => {
      if (val === null || val === undefined) return '""';
      return `"${String(val).replace(/"/g, '""')}"`;
    })
    .join(',');
}

async function createSamplePng(title, subtitle, accent, tag) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 900, 900);
  grad.addColorStop(0, '#061228');
  grad.addColorStop(0.6, '#0b224c');
  grad.addColorStop(1, accent);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 900, 900);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, 816, 816);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 32px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(tag, 450, 340);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial';
  ctx.fillText(title, 450, 520);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '28px Arial';
  ctx.fillText(subtitle, 450, 585);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png', 0.92));
}

function ImportGuideContent() {
  const toast = useToast();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [lang, setLang] = useState('ar');
  const isRtl = lang === 'ar';

  const [categoriesTree, setCategoriesTree] = useState([]);
  const [copiedKey, setCopiedKey] = useState('');
  const [downloadingZip, setDownloadingZip] = useState(false);

  // Interactive Dynamic Specs Helper State
  const [demoSpecs, setDemoSpecs] = useState([
    { key_ar: 'القدرة الكهربائية', value_ar: '2200 وات', key_en: 'Motor Power', value_en: '2200W' },
    { key_ar: 'السعة اللترية', value_ar: '45 لتر', key_en: 'Capacity', value_en: '45 Liters' },
    { key_ar: 'فترة الضمان', value_ar: 'سنتان شامل', key_en: 'Warranty', value_en: '2 Years Full' },
  ]);

  useEffect(() => {
    fetch('/api/v1/catalog/categories/tree')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.data) setCategoriesTree(json.data);
      })
      .catch(() => {});
  }, []);

  const generatedSpecsAr = demoSpecs
    .filter((s) => s.key_ar.trim() && s.value_ar.trim())
    .map((s) => `${s.key_ar.trim()}: ${s.value_ar.trim()}`)
    .join(' | ');

  const generatedSpecsEn = demoSpecs
    .filter((s) => (s.key_en || s.key_ar).trim() && (s.value_en || s.value_ar).trim())
    .map((s) => `${(s.key_en || s.key_ar).trim()}: ${(s.value_en || s.value_ar).trim()}`)
    .join(' | ');

  const copyText = (text, keyLabel) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyLabel);
    toast?.success?.(isRtl ? 'تم النسخ للحافظة بنجاح!' : 'Copied to clipboard!');
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const CSV_HEADERS = [
    'folder_number',
    'name_ar',
    'name_en',
    'parent_category',
    'subcategories',
    'brand',
    'original_price',
    'sale_price',
    'cost_price',
    'stock_quantity',
    'specs_ar',
    'specs_en',
    'short_desc_ar',
    'short_desc_en',
    'description_ar',
    'description_en',
    'sku',
    'barcode',
    'id',
  ];

  const handleDownloadCsvOnly = () => {
    const sampleRoot = categoriesTree[0]?.name_ar || 'أجهزة كهربائية';
    const sampleSubs =
      categoriesTree[0]?.subcategories?.slice(0, 2).map((s) => s.name_ar).join(' | ') ||
      'غسالات | ثلاجات';

    const rows = [
      [
        '1',
        'غسالة ملابس أوتوماتيك ديجيتال 9 كيلو إنفرتر',
        'Digital Inverter Front Load Washing Machine 9KG',
        sampleRoot,
        sampleSubs,
        'LG',
        '24500',
        '22900',
        '19500',
        '12',
        'السعة: 9 كجم | سرعة الدوران: 1400 لفة/دقيقة | الموتور: Direct Drive Inverter | الضمان: 10 سنوات على الموتور',
        'Capacity: 9 KG | Spin Speed: 1400 RPM | Motor: Direct Drive Inverter | Warranty: 10 Years Motor',
        'غسالة ذكية موفرة للطاقة بالبخار المضاد للحساسية',
        'Energy-saving smart steam washing machine with AI DD',
        'مزودة بتقنية البخار الصحي لإزالة 99.9% من مسببات الحساسية مع هدوء تام أثناء التشغيل.',
        'Equipped with Steam+ hygiene care and ultra-quiet Direct Drive inverter motor.',
        '',
        '',
        '',
      ],
    ];

    const csvContent = '\uFEFF' + [toCSVRow(CSV_HEADERS), ...rows.map(toCSVRow)].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'products_template_bilingual.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast?.success?.(isRtl ? 'تم تحميل قالب CSV المتوافق مع Excel بنجاح!' : 'CSV template downloaded!');
  };

  const handleDownloadFullStarterZip = async () => {
    setDownloadingZip(true);
    try {
      const zip = new JSZip();
      const sampleRoot = categoriesTree[0]?.name_ar || 'أجهزة كهربائية';
      const rows = [
        [
          '1',
          'شاشة ذكية 55 بوصة 4K UHD HDR10',
          'Smart TV 55 Inch 4K UHD HDR10',
          sampleRoot,
          'شاشات ذكية | أجهزة العرض والترفيه',
          'Samsung',
          '21500',
          '19490',
          '17200',
          '15',
          'الدقة: 4K Ultra HD | معدل التحديث: 120 هرتز | النظام: Tizen OS | الضمان: سنتان شامل',
          'Resolution: 4K Ultra HD | Refresh Rate: 120Hz | OS: Smart Tizen | Warranty: 2 Years',
          'شاشة ذكية فائقة الوضوح بدقة 4K مع معالج ألوان كريستالي',
          'Ultra-clear 4K Crystal UHD Smart TV with HDR10+',
          'تصميم نحيف بدون حواف وصوت محيطي دولبي مع دعم الأوامر الصوتية بالعربية والإنجليزية.',
          'Sleek bezel-less design with Dolby Digital Plus audio and bilingual voice control.',
          '',
          '',
          '',
        ],
        [
          '2',
          'مكنسة كهربائية ذكية بدون كيس 2200 وات',
          'Smart Bagless Vacuum Cleaner 2200W',
          sampleRoot,
          'مكانس كهربائية | العناية بالمنزل',
          'LG',
          '7800',
          '6950',
          '5800',
          '25',
          'القدرة الكهربائية: 2200 وات | سعة الحاوية: 2.5 لتر | الفلتر: HEPA 13',
          'Motor Power: 2200W | Dust Capacity: 2.5L | Filter: HEPA 13',
          'مكنسة فائقة الشفط بتقنية الإعصار المزدوج وفلتر تنقية الهواء',
          'High-suction twin-cyclone bagless vacuum cleaner with HEPA 13 filter',
          'خفيفة الوزن مع أنبوب تلسكوبي معدني وفرشاة متعددة الأسطح.',
          'Lightweight ergonomic build with metal telescopic tube.',
          '',
          '',
          '',
        ],
      ];

      zip.file('products.csv', '\uFEFF' + [toCSVRow(CSV_HEADERS), ...rows.map(toCSVRow)].join('\r\n'));
      const imgRoot = zip.folder('images');
      const f1 = imgRoot.folder('1');
      const f2 = imgRoot.folder('2');

      const [p1c1, p1c2, p2c1, p2c2] = await Promise.all([
        createSamplePng('Smart TV 55" 4K', 'Primary Cover (C1)', '#0057C2', 'images/1/C1.png'),
        createSamplePng('Smart TV Ports', 'Gallery Photo (C2)', '#0284c7', 'images/1/C2.png'),
        createSamplePng('Vacuum 2200W', 'Primary Cover (C1)', '#059669', 'images/2/C1.png'),
        createSamplePng('HEPA 13 Filter', 'Gallery Photo (C2)', '#0d9488', 'images/2/C2.png'),
      ]);

      f1.file('C1.png', p1c1);
      f1.file('C2.png', p1c2);
      f2.file('C1.png', p2c1);
      f2.file('C2.png', p2c2);

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'trendline_numbered_starter_pack.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast?.success?.(isRtl ? 'تم تحميل حزمة ZIP القياسية بنجاح!' : 'Starter ZIP downloaded!');
    } catch (e) {
      toast?.error?.(isRtl ? 'تعذر إنشاء ملف الـ ZIP' : 'Failed to build ZIP');
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <div className={`admin-page-container ${isRtl ? 'dir-rtl' : 'dir-ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      <AdminSidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        lang={lang}
      />

      <div className={`admin-main-wrapper ${sidebarCollapsed ? 'sidebar-collapsed collapsed' : ''}`}>
        <AdminHeader
          lang={lang}
          onToggleLanguage={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          isSidebarCollapsed={sidebarCollapsed}
          title={isRtl ? 'الدليل الجرافيكي لاستيراد المنتجات (ZIP & CSV)' : 'Visual Bulk Import Guide'}
        />

        <main className="tl-import-guide-page">
          {/* Top Breadcrumb */}
          <div className="guide-breadcrumb">
            <Link href="/admin/products" className="back-pill">
              {isRtl ? <FaArrowRight size={12} /> : <FaArrowLeft size={12} />}
              <span>{isRtl ? 'العودة لإدارة المنتجات' : 'Back to Products'}</span>
            </Link>
            <span>/</span>
            <strong>{isRtl ? 'شرح منظومة الاستيراد الذكي عبر ZIP و CSV' : 'Smart ZIP & CSV Import Documentation'}</strong>
          </div>

          {/* ===============================================================
              1. HERO BANNER WITH INSTANT DOWNLOAD TEMPLATES
             =============================================================== */}
          <section className="guide-hero-banner">
            <div className="hero-text">
              <span className="hero-kicker">
                <FaBookOpen size={12} />
                <span>{isRtl ? 'دليل التشغيل الجرافيكي خطوة بخطوة' : 'Step-by-Step Graphical Blueprint'}</span>
              </span>
              <h1>
                {isRtl
                  ? 'كيف ترفع عشرات المنتجات بصورها وفيديوهاتها ومواصفاتها في خطوة واحدة؟'
                  : 'Bulk Import Products, Numbered Media Folders & Dynamic Specs'}
              </h1>
              <p>
                {isRtl
                  ? 'صُممت منظومة الاستيراد الذكي لتوفير الوقت بالكامل: مجلدات مرقمة تلقائياً (1, 2, 3...)، تعيين تلقائي لصورة الغلاف (C1)، ضغط وتحويل تلقائي للصور والفيديوهات عبر محرك formatFactory، وصيغة CSV مبسطة باللغتين العربية والإنجليزية بدون تعقيد.'
                  : 'Designed for effortless speed: numbered folders, automatic C1 cover detection, formatFactory WebP/720p optimization, and simplified bilingual CSV syntax.'}
              </p>

              <div className="hero-cta-row">
                <button
                  type="button"
                  className="btn-hero-primary"
                  disabled={downloadingZip}
                  onClick={handleDownloadFullStarterZip}
                >
                  <FaFileZipper size={15} />
                  <span>
                    {downloadingZip
                      ? isRtl
                        ? 'جاري تجهيز الأرشيف...'
                        : 'Building ZIP...'
                      : isRtl
                      ? 'تحميل قالب ZIP كامل جاهز للتجربة'
                      : 'Download Ready Starter ZIP'}
                  </span>
                </button>

                <button type="button" className="btn-hero-secondary" onClick={handleDownloadCsvOnly}>
                  <FaFileCsv size={15} />
                  <span>{isRtl ? 'تحميل شيت CSV مبسط (يدعم Excel)' : 'Download Excel CSV Sheet'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* ===============================================================
              2. GRAPHICAL DIAGRAM: ZIP FOLDER & C1, C2 MEDIA ARCHITECTURE
             =============================================================== */}
          <section className="guide-section-card">
            <div className="sec-head">
              <div className="sec-icon blue">
                <FaFolderTree size={18} />
              </div>
              <div>
                <h2>{isRtl ? '1. الهيكل الجرافيكي لملف الـ ZIP والمجلدات المرقمة' : '1. ZIP Folder Structure & Numbered Media'}</h2>
                <p>
                  {isRtl
                    ? 'كل منتج في ملف الـ CSV يقابله مجلد بنفس رقمه التسلسلي داخل مجلد images/ بدايةً من رقم 1'
                    : 'Each CSV row maps to its matching numbered subfolder inside images/ starting from 1'}
                </p>
              </div>
            </div>

            <div className="visual-tree-infographic">
              {/* Left side: Interactive Visual Tree */}
              <div className="tree-diagram-box" dir="ltr">
                <div className="tree-node root-zip">
                  <FaFileZipper className="ico zip" />
                  <strong>my_store_products.zip</strong>
                </div>

                <div className="tree-children">
                  <div className="tree-node csv-file">
                    <FaFileCsv className="ico csv" />
                    <strong>products.csv</strong>
                    <span className="node-tag ar-note">بيانات المنتجات (الصف 1، الصف 2...)</span>
                  </div>

                  <div className="tree-node img-root">
                    <FaFolderOpen className="ico folder" />
                    <strong>images/</strong>
                    <span className="node-tag">المجلد الرئيسي للوسائط</span>
                  </div>

                  <div className="tree-children">
                    {/* Folder 1 */}
                    <div className="tree-node prod-folder">
                      <FaFolderOpen className="ico sub-folder" />
                      <strong>1/</strong>
                      <span className="node-tag highlight">خاص بالمنتج الأول (صف رقم 1)</span>
                    </div>
                    <div className="tree-children leaf-group">
                      <div className="tree-node media-leaf cover">
                        <FaImage className="ico img" />
                        <code>C1.jpg</code>
                        <span className="cover-badge">صورة الغلاف الأساسية تلقائياً ★</span>
                      </div>
                      <div className="tree-node media-leaf">
                        <FaImage className="ico img" />
                        <code>C2.png</code>
                        <span className="leaf-sub">صورة إضافية 2 في المعرض</span>
                      </div>
                      <div className="tree-node media-leaf">
                        <FaImage className="ico img" />
                        <code>C3.webp</code>
                        <span className="leaf-sub">صورة إضافية 3 في المعرض</span>
                      </div>
                      <div className="tree-node media-leaf video">
                        <FaVideo className="ico vid" />
                        <code>C4.mp4</code>
                        <span className="vid-badge">فيديو المنتج (اختياري ≤ 60 ثانية)</span>
                      </div>
                    </div>

                    {/* Folder 2 */}
                    <div className="tree-node prod-folder">
                      <FaFolderOpen className="ico sub-folder" />
                      <strong>2/</strong>
                      <span className="node-tag highlight">خاص بالمنتج الثاني (صف رقم 2)</span>
                    </div>
                    <div className="tree-children leaf-group">
                      <div className="tree-node media-leaf cover">
                        <FaImage className="ico img" />
                        <code>C1.png</code>
                        <span className="cover-badge">صورة الغلاف الأساسية تلقائياً ★</span>
                      </div>
                      <div className="tree-node media-leaf">
                        <FaImage className="ico img" />
                        <code>C2.jpg</code>
                        <span className="leaf-sub">صورة إضافية 2 في المعرض</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right side: Golden Rules */}
              <div className="tree-rules-cards">
                <div className="rule-card">
                  <span className="rule-num">01</span>
                  <div>
                    <h4>ترقيم المجلدات من 1 إلى عدد المنتجات</h4>
                    <p>
                      إذا كنت ترفع 10 منتجات في ملف الـ CSV، أنشئ داخل مجلد <code dir="ltr">images/</code> مجلدات بأرقام{' '}
                      <code dir="ltr">1</code> ثم <code dir="ltr">2</code> حتى <code dir="ltr">10</code> بالترتيب.
                    </p>
                  </div>
                </div>

                <div className="rule-card">
                  <span className="rule-num">02</span>
                  <div>
                    <h4>قاعدة التسمية (C1, C2, C3...) وصورة الغلاف</h4>
                    <p>
                      سمِّ ملفات المنتج داخل مجلده بـ <code dir="ltr">C1</code>، <code dir="ltr">C2</code>،{' '}
                      <code dir="ltr">C3</code> بغض النظر عن الامتداد الأصلي (<code dir="ltr">.jpg, .png, .webp</code>).
                      الصورة رقم <strong>C1</strong> تصبح تلقائياً <strong>صورة الغلاف الرئيسية</strong> للمنتج!
                    </p>
                  </div>
                </div>

                <div className="rule-card">
                  <span className="rule-num">03</span>
                  <div>
                    <h4>دعم الصور والفيديوهات معاً</h4>
                    <p>
                      يمكنك وضع ما يصل إلى <strong>10 صور</strong> + <strong>فيديوهين (MP4 / MOV / WebM)</strong> داخل كل
                      مجلد منتج، وسيقوم النظام بفرزها ومعالجتها آلياً.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ===============================================================
              3. GRAPHICAL PIPELINE: formatFactory ENGINE
             =============================================================== */}
          <section className="guide-section-card ff-pipeline-card">
            <div className="sec-head">
              <div className="sec-icon purple">
                <FaCompress size={18} />
              </div>
              <div>
                <h2>{isRtl ? '2. المعالجة التلقائية الإجبارية عبر محرك formatFactory' : '2. Automatic formatFactory Media Pipeline'}</h2>
                <p>
                  {isRtl
                    ? 'لا تحتاج لضغط الصور أو تحويل صيغتها يدوياً قبل الرفع — تمر كافة الوسائط تلقائياً عبر formatFactory'
                    : 'Every extracted image and video automatically passes through formatFactory'}
                </p>
              </div>
            </div>

            <div className="pipeline-flow-grid">
              <div className="pipe-stage">
                <span className="stage-tag">المرحلة 1 — الاستخراج</span>
                <h4>ملفاتك الأصلية الخام</h4>
                <p>يقرأ النظام الصور بأي صيغة (PNG, JPG, JPEG, BMP) والفيديوهات (MP4, MOV, WebM) مباشرةً من المجلدات المرقمة.</p>
              </div>

              <div className="pipe-arrow">
                <FaBolt />
              </div>

              <div className="pipe-stage active-engine">
                <span className="stage-tag">المرحلة 2 — محرك formatFactory</span>
                <h4>الضغط الذكي وتحويل الصيغة</h4>
                <ul>
                  <li>تحويل كافة الصور إلى صيغة <strong>WebP</strong> القياسية بجودة <strong>80%</strong>.</li>
                  <li>ضبط الأبعاد التناسبي (بحد أقصى 1920px) مع الحفاظ الكامل على الـ Aspect Ratio.</li>
                  <li>فحص الفيديوهات (بحد أقصى 60 ثانية) وضغطها إلى دقة <strong>720p HD</strong> لسرعة البث.</li>
                </ul>
              </div>

              <div className="pipe-arrow">
                <FaCircleCheck />
              </div>

              <div className="pipe-stage emerald-stage">
                <span className="stage-tag">المرحلة 3 — النتيجة النهائية</span>
                <h4>سرعة تحميل فائقة بالمتجر</h4>
                <p>توفير يصل إلى <strong>65% - 85%</strong> من حجم الملفات مع معاينة حية قبل الحفظ النهائي بقاعدة البيانات.</p>
              </div>
            </div>
          </section>

          {/* ===============================================================
              4. MANDATORY VS OPTIONAL FIELDS MATRIX
             =============================================================== */}
          <section className="guide-two-cols">
            {/* Mandatory Fields */}
            <div className="guide-section-card mandatory-card">
              <div className="sec-head">
                <div className="sec-icon emerald">
                  <FaCircleCheck size={18} />
                </div>
                <div>
                  <h2>الحقول الإجبارية الأساسية (يجب توافرها)</h2>
                  <p>تُكتب باللغتين العربية والإنجليزية لضمان ظهور المتجر باحترافية كاملة</p>
                </div>
              </div>

              <div className="fields-list">
                <div className="field-row req">
                  <code dir="ltr">name_ar</code> + <code dir="ltr">name_en</code>
                  <div>
                    <strong>اسم المنتج بالعربية والإنجليزية *</strong>
                    <span>مثال: شاشة سمارت 55 بوصة / Smart TV 55 Inch</span>
                  </div>
                </div>

                <div className="field-row req">
                  <code dir="ltr">parent_category</code>
                  <div>
                    <strong>اختر القسم الرئيسي (Parent Category) *</strong>
                    <span>مثال: أجهزة كهربائية (يطابق القسم الموجود أو ينشئه تلقائياً)</span>
                  </div>
                </div>

                <div className="field-row req">
                  <code dir="ltr">subcategories</code>
                  <div>
                    <strong>الأقسام الفرعية التابعة للقسم الرئيسي *</strong>
                    <span>افصل بين الأقسام الفرعية بعلامة <code>|</code> مثال: <code>شاشات ذكية | أجهزة العرض</code></span>
                  </div>
                </div>

                <div className="field-row req">
                  <code dir="ltr">specs_ar</code> + <code dir="ltr">specs_en</code>
                  <div>
                    <strong>المواصفات الفنية والسمات التقنية (حقول دايناميكية) *</strong>
                    <span>تقبل أي عدد من المواصفات مفصولة بـ <code>|</code> كما هو موضح بالمولّد التفاعلي أدناه.</span>
                  </div>
                </div>

                <div className="field-row req">
                  <code dir="ltr">original_price</code>
                  <div>
                    <strong>السعر الأساسي للمنتج (ج.م) *</strong>
                    <span>رقم أكبر من صفر (مثال: <code>21500</code>) — بينما <code>sale_price</code> و <code>cost_price</code> اختيارية.</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Optional Auto-Generated Fields */}
            <div className="guide-section-card optional-card">
              <div className="sec-head">
                <div className="sec-icon sky">
                  <FaBarcode size={18} />
                </div>
                <div>
                  <h2>حقول غير إجبارية (يولّدها النظام تلقائياً!)</h2>
                  <p>يمكنك ترك هذه الأعمدة فارغة تماماً أو حذفها من ملف الـ CSV</p>
                </div>
              </div>

              <div className="fields-list">
                <div className="field-row opt">
                  <code dir="ltr">id</code>
                  <div>
                    <strong>المعرّف الرقمي الفريد للمنتج (Product ID)</strong>
                    <span>غير مطلوب — يقوم النظام بتوليد معرّف فريد ومؤمّن تلقائياً لكل منتج جديد.</span>
                  </div>
                </div>

                <div className="field-row opt">
                  <code dir="ltr">sku</code>
                  <div>
                    <strong>رمز SKU التعريفي للمخزون</strong>
                    <span>غير مطلوب — في حال تركه فارغاً يولّد النظام كود SKU قياسي غير مكرر تلقائياً.</span>
                  </div>
                </div>

                <div className="field-row opt">
                  <code dir="ltr">barcode</code>
                  <div>
                    <strong>الباركود الدولي القياسي (EAN-13)</strong>
                    <span>غير مطلوب — يولّد النظام باركود دولي من 13 رقماً شاملاً رقم التحقق القياسي (Check Digit).</span>
                  </div>
                </div>

                <div className="field-row opt">
                  <code dir="ltr">folder_number</code>
                  <div>
                    <strong>رقم مجلد الوسائط</strong>
                    <span>اختياري — افتراضياً يأخذ المنتج الأول مجلد <code>1</code> والثاني مجلد <code>2</code> وهكذا تلقائياً.</span>
                  </div>
                </div>

                <div className="field-row opt">
                  <code dir="ltr">short_desc / description</code>
                  <div>
                    <strong>الوصف المختصر والتفصيلي (AR / EN)</strong>
                    <span>اختياري (<code dir="ltr">short_desc_ar, short_desc_en, description_ar, description_en</code>).</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ===============================================================
              5. LIVE STORE CATEGORIES HIERARCHY CHEAT-SHEET
             =============================================================== */}
          <section className="guide-section-card">
            <div className="sec-head">
              <div className="sec-icon blue">
                <FaLayerGroup size={18} />
              </div>
              <div>
                <h2>3. كيف تتعامل مع القسم الرئيسي والأقسام الفرعية التابعة له؟</h2>
                <p>
                  في عمود <code dir="ltr">parent_category</code> اكتب اسم القسم الرئيسي (مثل: <strong>أجهزة كهربائية</strong>)،
                  وفي عمود <code dir="ltr">subcategories</code> اكتب قسماً فرعياً واحداً أو عدة أقسام فرعية مفصولة بعلامة <code>|</code>
                </p>
              </div>
            </div>

            {categoriesTree.length > 0 && (
              <div className="live-cats-showcase">
                <div className="showcase-caption">
                  الأقسام المسجلة حالياً في متجرك (انقر على أي قسم لنسخ اسمه مباشرة لملف الـ CSV):
                </div>
                <div className="cats-cards-grid">
                  {categoriesTree.map((root) => (
                    <div key={root.id} className="cat-tree-card">
                      <button
                        type="button"
                        className="root-cat-copy-btn"
                        onClick={() => copyText(root.name_ar, `root_${root.id}`)}
                      >
                        <strong>{root.name_ar}</strong>
                        <small dir="ltr">({root.name_en})</small>
                        {copiedKey === `root_${root.id}` ? <FaCheck size={11} /> : <FaCopy size={11} />}
                      </button>

                      <div className="sub-pills-wrap">
                        {(root.subcategories || []).length === 0 ? (
                          <span className="empty-sub">يمكنك كتابة أي قسم فرعي جديد وسيُنشأ تحته تلقائياً</span>
                        ) : (
                          root.subcategories.map((sub) => (
                            <button
                              key={sub.id}
                              type="button"
                              className="sub-copy-chip"
                              onClick={() => copyText(sub.name_ar, `sub_${sub.id}`)}
                            >
                              <span>{sub.name_ar}</span>
                              {copiedKey === `sub_${sub.id}` ? <FaCheck size={9} /> : <FaCopy size={9} />}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* ===============================================================
              6. INTERACTIVE DYNAMIC BILINGUAL SPECS BUILDER FOR CSV
             =============================================================== */}
          <section className="guide-section-card specs-builder-section">
            <div className="sec-head">
              <div className="sec-icon emerald">
                <FaScrewdriverWrench size={18} />
              </div>
              <div>
                <h2>4. التعامل المبسط مع المواصفات الفنية الدايناميكية (عربي + إنجليزي)</h2>
                <p>
                  لأن كل منتج يمتلك عدداً مختلفاً من المواصفات الفنية، لا تحتاج لإنشاء عشرات الأعمدة المعقدة! فقط اكتب{' '}
                  <code>اسم الخاصية: القيمة</code> وافصل بين كل مواصفة وأخرى بعلامة <code>|</code> (أو سطر جديد داخل الخلية).
                </p>
              </div>
            </div>

            <div className="interactive-specs-studio">
              <div className="studio-top-note">
                <FaWandMagicSparkles />
                <span>
                  <strong>أداة مساعدة تفاعلية:</strong> أضف أي عدد من المواصفات بالأسفل وانسخ النص الجاهز مباشرة إلى خليتي{' '}
                  <code dir="ltr">specs_ar</code> و <code dir="ltr">specs_en</code> في ملف Excel / CSV!
                </span>
              </div>

              <div className="specs-rows-editor">
                {demoSpecs.map((row, idx) => (
                  <div key={idx} className="spec-edit-grid-row">
                    <input
                      type="text"
                      placeholder="اسم المواصفة بالعربي (مثال: المعالج)"
                      value={row.key_ar}
                      onChange={(e) => {
                        const copy = [...demoSpecs];
                        copy[idx].key_ar = e.target.value;
                        setDemoSpecs(copy);
                      }}
                    />
                    <input
                      type="text"
                      placeholder="القيمة بالعربي (مثال: Core i7)"
                      value={row.value_ar}
                      onChange={(e) => {
                        const copy = [...demoSpecs];
                        copy[idx].value_ar = e.target.value;
                        setDemoSpecs(copy);
                      }}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="Spec Name EN (e.g. Processor)"
                      value={row.key_en}
                      onChange={(e) => {
                        const copy = [...demoSpecs];
                        copy[idx].key_en = e.target.value;
                        setDemoSpecs(copy);
                      }}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="Value EN (e.g. Core i7)"
                      value={row.value_en}
                      onChange={(e) => {
                        const copy = [...demoSpecs];
                        copy[idx].value_en = e.target.value;
                        setDemoSpecs(copy);
                      }}
                    />
                    <button
                      type="button"
                      className="btn-del-spec"
                      disabled={demoSpecs.length <= 1}
                      onClick={() => setDemoSpecs(demoSpecs.filter((_, i) => i !== idx))}
                      title="حذف السطر"
                    >
                      <FaTrashCan size={12} />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  className="btn-add-spec-row"
                  onClick={() =>
                    setDemoSpecs([...demoSpecs, { key_ar: '', value_ar: '', key_en: '', value_en: '' }])
                  }
                >
                  <FaPlus size={11} />
                  <span>إضافة حقل مواصفة دايناميكية جديدة</span>
                </button>
              </div>

              {/* Generated Copyable CSV Cell Outputs */}
              <div className="generated-cells-grid">
                <div className="gen-cell-box">
                  <div className="gen-head">
                    <span>
                      <FaLanguage /> قيمة خلية <code dir="ltr">specs_ar</code> الجاهزة للنسخ:
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(generatedSpecsAr, 'specs_ar')}
                    >
                      {copiedKey === 'specs_ar' ? <FaCheck size={11} /> : <FaCopy size={11} />}
                      <span>{copiedKey === 'specs_ar' ? 'تم النسخ' : 'نسخ لـ Excel'}</span>
                    </button>
                  </div>
                  <div className="gen-code-preview">{generatedSpecsAr || '—'}</div>
                </div>

                <div className="gen-cell-box">
                  <div className="gen-head">
                    <span>
                      <FaLanguage /> قيمة خلية <code dir="ltr">specs_en</code> الجاهزة للنسخ:
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(generatedSpecsEn, 'specs_en')}
                    >
                      {copiedKey === 'specs_en' ? <FaCheck size={11} /> : <FaCopy size={11} />}
                      <span>{copiedKey === 'specs_en' ? 'تم النسخ' : 'نسخ لـ Excel'}</span>
                    </button>
                  </div>
                  <div className="gen-code-preview" dir="ltr">
                    {generatedSpecsEn || '—'}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export default function ImportGuidePage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#f4f7fb',
            fontFamily: 'Cairo, sans-serif',
            fontWeight: 800,
            color: '#0057C2',
          }}
        >
          جاري تحميل دليل الاستيراد الجرافيكي...
        </div>
      }
    >
      <ImportGuideContent />
    </Suspense>
  );
}
