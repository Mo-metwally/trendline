'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import JSZip from 'jszip';
import { formatFactory, formatBytes } from '@/src/utils/formatFactory';
import {
  FaFileZipper,
  FaFileCsv,
  FaUpload,
  FaDownload,
  FaImage,
  FaVideo,
  FaFileArrowDown,
  FaCircleCheck,
  FaTriangleExclamation,
  FaCircleExclamation,
  FaXmark,
  FaCheck,
  FaSpinner,
  FaMagnifyingGlass,
  FaBookOpen,
  FaArrowUpRightFromSquare,
  FaCompress,
  FaFolderTree,
  FaListCheck,
} from 'react-icons/fa6';
import './ProductZipManager.scss';

// Robust CSV Parser (Handles quotes, internal commas, multi-line values, and UTF-8 BOM)
export function parseCSV(text) {
  if (!text) return [];
  if (text.charCodeAt(0) === 0xFEFF) {
    text = text.slice(1);
  }
  const lines = [];
  let row = [''];
  let inQuotes = false;
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        row[row.length - 1] += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push('');
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      lines.push(row);
      row = [''];
    } else {
      row[row.length - 1] += char;
    }
    i++;
  }
  if (row.length > 1 || (row.length === 1 && row[0] !== '')) {
    lines.push(row);
  }
  return lines;
}

export function toCSVRow(arr) {
  return arr
    .map((val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    })
    .join(',');
}

function fileToDataUrl(fileOrBlob) {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(fileOrBlob);
    } catch {
      resolve('');
    }
  });
}

function normalizeSpecsToArray(rawSpecs) {
  if (!rawSpecs) return [];
  if (Array.isArray(rawSpecs)) {
    return rawSpecs.filter((s) => s && (s.key_ar || s.key_en || s.key || s.value_ar || s.value));
  }
  if (typeof rawSpecs === 'object') {
    if (Array.isArray(rawSpecs.items)) {
      return rawSpecs.items.filter((s) => s && (s.key_ar || s.key_en || s.key || s.value_ar || s.value));
    }
    return Object.entries(rawSpecs)
      .filter(([k, v]) => k !== 'media_videos' && k !== 'items' && v !== null && v !== undefined && typeof v !== 'object')
      .map(([k, v]) => ({
        key_ar: String(k),
        key_en: String(k),
        value_ar: String(v),
        value_en: String(v),
        key: String(k),
        value: String(v),
      }));
  }
  return [];
}

const MIME_BY_EXT = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  m4v: 'video/mp4',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
};

/**
 * Parse simplified human-friendly Dynamic Bilingual Specifications from CSV cells:
 * Supports:
 * 1) Paired `specs_ar` ("المعالج: Core i7 | الرام: 16 جيجا") + `specs_en` ("CPU: Core i7 | RAM: 16GB")
 * 2) Combined single column `specs` ("المعالج=Core i7 :: CPU=Core i7 | الرام=16GB :: RAM=16GB")
 * 3) Dynamic extra columns `spec_1_ar`, `spec_1_en`, `spec_2_ar`...
 * 4) JSON fallback if exported as JSON array
 */
export function parseSimplifiedSpecs(specsArRaw = '', specsEnRaw = '', dynamicPairs = []) {
  const trimmedAr = String(specsArRaw || '').trim();
  const trimmedEn = String(specsEnRaw || '').trim();

  // JSON array fallback
  if (trimmedAr.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmedAr);
      if (Array.isArray(parsed)) {
        return parsed
          .map((s) => ({
            key_ar: String(s.key_ar || s.key || '').trim(),
            key_en: String(s.key_en || s.key_ar || s.key || '').trim(),
            value_ar: String(s.value_ar || s.value || '').trim(),
            value_en: String(s.value_en || s.value_ar || s.value || '').trim(),
            key: String(s.key_ar || s.key || '').trim(),
            value: String(s.value_ar || s.value || '').trim(),
          }))
          .filter((s) => s.key_ar && s.value_ar);
      }
    } catch (e) {
      // fall through to human-readable parser
    }
  }

  const splitEntries = (str) =>
    String(str || '')
      .split(/\||\r?\n|؛/)
      .map((s) => s.trim())
      .filter(Boolean);

  const splitKeyVal = (pairStr) => {
    const sepMatch = pairStr.match(/[:=]/);
    if (!sepMatch) return { k: pairStr.trim(), v: '-' };
    const idx = sepMatch.index;
    return {
      k: pairStr.slice(0, idx).trim(),
      v: pairStr.slice(idx + 1).trim(),
    };
  };

  const arParts = splitEntries(trimmedAr);
  const enParts = splitEntries(trimmedEn);
  const maxLen = Math.max(arParts.length, enParts.length);
  const result = [];

  for (let i = 0; i < maxLen; i++) {
    const rawAr = arParts[i] || '';
    const rawEn = enParts[i] || '';

    // Check inline "::" bilingual notation inside single cell e.g. "اللون: أسود :: Color: Black"
    if (rawAr.includes('::') && !rawEn) {
      const [arHalf, enHalf] = rawAr.split('::').map((s) => s.trim());
      const arKV = splitKeyVal(arHalf);
      const enKV = enHalf ? splitKeyVal(enHalf) : arKV;
      if (arKV.k) {
        result.push({
          key_ar: arKV.k,
          value_ar: arKV.v,
          key_en: enKV.k || arKV.k,
          value_en: enKV.v || arKV.v,
          key: arKV.k,
          value: arKV.v,
        });
      }
      continue;
    }

    const arKV = rawAr ? splitKeyVal(rawAr) : null;
    const enKV = rawEn ? splitKeyVal(rawEn) : null;
    const keyAr = arKV?.k || enKV?.k || '';
    const valAr = arKV?.v || enKV?.v || '';
    const keyEn = enKV?.k || arKV?.k || '';
    const valEn = enKV?.v || arKV?.v || '';

    if (keyAr) {
      result.push({
        key_ar: keyAr,
        value_ar: valAr,
        key_en: keyEn,
        value_en: valEn,
        key: keyAr,
        value: valAr,
      });
    }
  }

  // Append any extra dynamic columns (spec_1_ar / spec_1_en ...)
  for (const dyn of dynamicPairs) {
    if (!dyn.ar && !dyn.en) continue;
    const arKV = dyn.ar ? splitKeyVal(dyn.ar) : null;
    const enKV = dyn.en ? splitKeyVal(dyn.en) : null;
    const keyAr = arKV?.k || enKV?.k || '';
    if (keyAr) {
      result.push({
        key_ar: keyAr,
        value_ar: arKV?.v || enKV?.v || '',
        key_en: enKV?.k || keyAr,
        value_en: enKV?.v || arKV?.v || '',
        key: keyAr,
        value: arKV?.v || enKV?.v || '',
      });
    }
  }

  return result;
}

/**
 * Generate a ready-to-use Sample Starter ZIP following the exact numbered folder specification:
 * - products.csv (Bilingual AR/EN + Parent Category + Subcategories + Dynamic Specs + Optional ID/SKU/Barcode)
 * - images/1/C1.png, C2.png
 * - images/2/C1.png, C2.png
 */
export async function generateStandardSampleZip(categories = []) {
  const sampleZip = new JSZip();

  const csvHeaders = [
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

  const parentCat1 = categories.find((c) => !c.parent_id)?.name_ar || 'أجهزة كهربائية';
  const parentCat2 = categories.filter((c) => !c.parent_id)?.[1]?.name_ar || 'أنظمة الشبكات والأمان';

  const sampleRows = [
    [
      '1',
      'شاشة ذكية 55 بوصة 4K UHD HDR10+',
      'Smart TV 55 Inch 4K UHD HDR10+',
      parentCat1,
      'شاشات ذكية | أجهزة العرض المنزلي',
      'Samsung',
      '24500',
      '21900',
      '18800',
      '15',
      'حجم الشاشة: 55 بوصة | الدقة: 4K Ultra HD | معدل التحديث: 120 هرتز | الضمان: سنتان شامل',
      'Screen Size: 55 Inch | Resolution: 4K Ultra HD | Refresh Rate: 120Hz | Warranty: 2 Years',
      'شاشة ذكية فائقة الوضوح بتقنية Crystal 4K ونظام تشغيل ذكي متكامل',
      'Ultra-clear 4K Smart TV with HDR10+ and built-in streaming ecosystem',
      'تتميز الشاشة بمعالج رباعي النواة وتصميم نحيف بدون حواف مع صوت محيطي Dolby Atmos.',
      'Powered by a quad-core 4K processor, bezel-less design, and immersive Dolby Atmos sound.',
      '', // Optional SKU — auto-generated!
      '', // Optional EAN-13 Barcode — auto-generated!
      '', // Optional ID — auto-generated!
    ],
    [
      '2',
      'راوتر وايرلس احترافي Wi-Fi 6 AX3000 ثنائي النطاق',
      'Dual-Band Wi-Fi 6 AX3000 Gigabit Router',
      parentCat2,
      'راوترات | مقويات إشارة',
      'TP-Link',
      '3850',
      '3490',
      '2750',
      '30',
      'السرعة القصوى: 3000 ميجابت/ث | الهوائيات: 4 هوائيات خارجية | المنافذ: 4 منافذ جيجابت | الأمان: WPA3',
      'Max Speed: 3000 Mbps | Antennas: 4 High-Gain | Ports: 4x Gigabit LAN | Security: WPA3',
      'راوتر الجيل السادس فائق السرعة لتغطية المساحات الواسعة والألعاب السحابية',
      'Next-gen Wi-Fi 6 Gigabit router engineered for low-latency gaming and wide coverage',
      'يدعم توصيل أكثر من 64 جهازاً في نفس الوقت بكفاءة عالية وتقنية OFDMA و MU-MIMO.',
      'Supports 64+ simultaneous devices seamlessly with OFDMA and MU-MIMO technology.',
      '', // Optional SKU
      '', // Optional Barcode
      '', // Optional ID
    ],
  ];

  const csvString = '\uFEFF' + [toCSVRow(csvHeaders), ...sampleRows.map(toCSVRow)].join('\r\n');
  sampleZip.file('products.csv', csvString);

  // Create real PNG blobs via Canvas so formatFactory converts them to WebP smoothly
  const createSamplePngBlob = (title, sub, badge, accentHex) =>
    new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 900;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, 900, 900);
      grad.addColorStop(0, '#061228');
      grad.addColorStop(1, '#0b224c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 900, 900);

      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 8;
      ctx.strokeRect(40, 40, 820, 820);

      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.arc(450, 320, 115, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 46px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(badge, 450, 336);

      ctx.font = 'bold 38px Arial';
      ctx.fillText(title, 450, 540);

      ctx.fillStyle = '#93c5fd';
      ctx.font = '28px Arial';
      ctx.fillText(sub, 450, 600);

      ctx.fillStyle = '#64748b';
      ctx.font = '22px Arial';
      ctx.fillText('TrendLine eg — Numbered Folder Sample', 450, 760);

      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });

  const imagesRoot = sampleZip.folder('images');
  const folder1 = imagesRoot.folder('1');
  const folder2 = imagesRoot.folder('2');

  const [p1c1, p1c2, p2c1, p2c2] = await Promise.all([
    createSamplePngBlob('Smart TV 55" 4K UHD', 'Cover Photo (C1)', 'C1', '#0057C2'),
    createSamplePngBlob('Smart TV 55" — Side Angle', 'Gallery Photo (C2)', 'C2', '#0284c7'),
    createSamplePngBlob('Wi-Fi 6 AX3000 Router', 'Cover Photo (C1)', 'C1', '#059669'),
    createSamplePngBlob('AX3000 Gigabit Ports', 'Gallery Photo (C2)', 'C2', '#10b981'),
  ]);

  if (p1c1) folder1.file('C1.png', p1c1);
  if (p1c2) folder1.file('C2.png', p1c2);
  if (p2c1) folder2.file('C1.png', p2c1);
  if (p2c2) folder2.file('C2.png', p2c2);

  return sampleZip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export default function ProductZipManager({
  isOpen,
  onClose,
  exportOpen,
  onCloseExport,
  onSuccess,
  categories = [],
  selectedProductIds = [],
  products = [],
  totalCount = 0,
  lang = 'ar',
  showToast = () => {},
}) {
  const isRtl = lang === 'ar';
  const fileInputRef = useRef(null);

  // IMPORT STATE
  const [isDragging, setIsDragging] = useState(false);
  const [parsingZip, setParsingZip] = useState(false);
  const [parsingStep, setParsingStep] = useState('');
  const [zipFileName, setZipFileName] = useState('');
  const [zipFileSize, setZipFileSize] = useState('');
  const [parsedProducts, setParsedProducts] = useState(null);
  const [filterTab, setFilterTab] = useState('all'); // all | ready | issues
  const [searchPreview, setSearchPreview] = useState('');
  const [savingProgress, setSavingProgress] = useState(null); // { current, total, message }
  const [zoomImage, setZoomImage] = useState(null);

  // EXPORT STATE
  const [exportScope, setExportScope] = useState('all');
  const [exportCategoryId, setExportCategoryId] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(null);

  useEffect(() => {
    return () => {
      if (parsedProducts) {
        parsedProducts.forEach((p) => {
          if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
          (p.processedImages || []).forEach((im) => {
            if (im.previewUrl) URL.revokeObjectURL(im.previewUrl);
          });
          (p.processedVideos || []).forEach((vd) => {
            if (vd.previewUrl) URL.revokeObjectURL(vd.previewUrl);
          });
        });
      }
    };
  }, [parsedProducts]);

  const ensureValidToken = async () => {
    if (typeof window === 'undefined') return '';
    try {
      const res = await fetch('/api/auth/token');
      if (res.ok) {
        const data = await res.json();
        if (data?.token) {
          localStorage.setItem('trendline_admin_token', data.token);
          return data.token;
        }
      }
    } catch (e) {}
    const local = localStorage.getItem('trendline_admin_token');
    if (local && local !== 'undefined' && local !== 'null') return local;
    return '';
  };

  // ---------------------------------------------------------------------------
  // 1. DOWNLOAD SAMPLE TEMPLATE ZIP (images/1/C1, C2 + images/2/C1, C2)
  // ---------------------------------------------------------------------------
  const handleDownloadSampleTemplate = async () => {
    try {
      showToast(isRtl ? 'جاري تجهيز القالب القياسي المرقّم (images/1/C1, C2)...' : 'Generating numbered sample ZIP...');
      const blob = await generateStandardSampleZip(categories);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'trendline_numbered_import_template.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(isRtl ? 'تم تحميل القالب التجريبي بنجاح!' : 'Sample template downloaded!');
    } catch (err) {
      console.error('Sample ZIP error:', err);
      showToast(isRtl ? 'حدث خطأ أثناء تجهيز القالب' : 'Failed to generate sample');
    }
  };

  // ---------------------------------------------------------------------------
  // 2. PARSE ZIP + NUMBERED FOLDERS (images/1/C1, C2...) + RUN formatFactory
  // ---------------------------------------------------------------------------
  const handleZipFile = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.zip')) {
      showToast(isRtl ? 'يرجى اختيار ملف بصيغة .zip فقط' : 'Please upload a .zip file');
      return;
    }

    setParsingZip(true);
    setParsingStep(isRtl ? 'جاري فك ضغط أرشيف الـ ZIP وقراءة الهيكلة...' : 'Extracting ZIP archive...');
    setZipFileName(file.name);
    setZipFileSize((file.size / (1024 * 1024)).toFixed(2) + ' MB');

    try {
      const zip = await JSZip.loadAsync(file);

      // Locate CSV
      const csvEntry = Object.values(zip.files).find(
        (f) => !f.dir && f.name.toLowerCase().endsWith('.csv') && !f.name.includes('__MACOSX')
      );

      if (!csvEntry) {
        showToast(isRtl ? 'خطأ: لم يتم العثور على ملف .csv داخل الأرشيف' : 'Error: No .csv file found in ZIP');
        setParsingZip(false);
        return;
      }

      // Index numbered folders inside images/ (e.g., images/1/C1.jpg, images/2/C1.png, C2.mp4)
      // Also keep flat fallback lookup for legacy exports
      const numberedFoldersMap = {}; // { "1": [entry, ...], "2": [entry, ...] }
      const flatFilesMap = {};

      for (const entry of Object.values(zip.files)) {
        if (entry.dir || entry.name.includes('__MACOSX')) continue;
        const normalizedPath = entry.name.replace(/\\/g, '/').replace(/^\/+/, '');
        const extMatch = normalizedPath.match(/\.([a-zA-Z0-9]+)$/);
        if (!extMatch) continue;
        const ext = extMatch[1].toLowerCase();
        if (!MIME_BY_EXT[ext]) continue;

        flatFilesMap[normalizedPath.toLowerCase()] = entry;
        flatFilesMap[normalizedPath.split('/').pop().toLowerCase()] = entry;

        // Match (optional root)/images/<folderNumber>/<fileName>
        const numberedMatch = normalizedPath.match(/(?:^|\/)images\/(\d+)\/([^/]+)$/i);
        if (numberedMatch) {
          const folderNum = String(parseInt(numberedMatch[1], 10)); // normalize "01" -> "1"
          const fileNameOnly = numberedMatch[2];
          if (!numberedFoldersMap[folderNum]) numberedFoldersMap[folderNum] = [];
          numberedFoldersMap[folderNum].push({ entry, fileName: fileNameOnly, ext });
        }
      }

      // Sort each numbered folder so C1, C2, C3... come in exact numerical order (C1 = Cover!)
      Object.keys(numberedFoldersMap).forEach((fNum) => {
        numberedFoldersMap[fNum].sort((a, b) => {
          const baseA = a.fileName.replace(/\.[^/.]+$/, '');
          const baseB = b.fileName.replace(/\.[^/.]+$/, '');
          const cMatchA = baseA.match(/^c(\d+)$/i);
          const cMatchB = baseB.match(/^c(\d+)$/i);
          if (cMatchA && cMatchB) {
            return parseInt(cMatchA[1], 10) - parseInt(cMatchB[1], 10);
          }
          if (cMatchA) return -1;
          if (cMatchB) return 1;
          return a.fileName.localeCompare(b.fileName, undefined, { numeric: true, sensitivity: 'base' });
        });
      });

      // Parse optional full-fidelity backup JSON if exported from TrendLine
      let fullBackupByFolder = {};
      let fullBackupById = {};
      const fullJsonEntry = Object.values(zip.files).find(
        (f) => !f.dir && f.name.toLowerCase().endsWith('products_full.json') && !f.name.includes('__MACOSX')
      );
      if (fullJsonEntry) {
        try {
          const rawJsonText = await fullJsonEntry.async('string');
          const parsedBackup = JSON.parse(rawJsonText);
          if (Array.isArray(parsedBackup)) {
            parsedBackup.forEach((entry) => {
              if (entry?.folder_number) fullBackupByFolder[String(entry.folder_number)] = entry;
              if (entry?.id) fullBackupById[String(entry.id)] = entry;
            });
          }
        } catch (e) {
          console.warn('Could not parse products_full.json:', e);
        }
      }

      // Parse CSV
      const csvText = await csvEntry.async('string');
      const rows = parseCSV(csvText);

      if (rows.length < 2) {
        showToast(isRtl ? 'ملف الـ CSV فارغ أو لا يحتوي على صفوف منتجات' : 'CSV file has no product rows');
        setParsingZip(false);
        return;
      }

      const rawHeaders = rows[0].map((h) => h.trim().toLowerCase());
      const getColIndex = (...keys) => {
        for (const k of keys) {
          const idx = rawHeaders.indexOf(k.toLowerCase());
          if (idx !== -1) return idx;
        }
        return -1;
      };

      const folderIdx = getColIndex('folder_number', 'folder', 'رقم المجلد', 'مجلد الصور');
      const idIdx = getColIndex('id', 'معرف المنتج');
      const nameArIdx = getColIndex('name_ar', 'الاسم بالعربية', 'اسم المنتج بالعربي', 'اسم المنتج', 'name');
      const nameEnIdx = getColIndex('name_en', 'الاسم بالإنجليزية', 'اسم المنتج بالإنجليزي', 'english_name');
      const parentCatIdx = getColIndex(
        'parent_category',
        'القسم الرئيسي',
        'اختر القسم الرئيسي',
        'category',
        'القسم'
      );
      const parentCatEnIdx = getColIndex('parent_category_en', 'القسم الرئيسي بالإنجليزي');
      const subCatsIdx = getColIndex(
        'subcategories',
        'الأقسام الفرعية',
        'الاقسام الفرعية',
        'subcategory',
        'القسم الفرعي'
      );
      const brandIdx = getColIndex('brand', 'البراند', 'العلامة التجارية', 'brand_name');
      const origPriceIdx = getColIndex('original_price', 'السعر', 'السعر الأصلي', 'السعر الأساسي', 'price');
      const salePriceIdx = getColIndex('sale_price', 'سعر الخصم', 'سعر العرض', 'discount_price');
      const costPriceIdx = getColIndex('cost_price', 'سعر التكلفة', 'التكلفة');
      const stockIdx = getColIndex('stock_quantity', 'المخزون', 'الكمية', 'stock', 'qty');
      const skuIdx = getColIndex('sku', 'رمز sku التعريفي', 'كود المنتج');
      const barcodeIdx = getColIndex('barcode', 'ean13', 'الباركود', 'الباركود الدولي');
      const specsArIdx = getColIndex('specs_ar', 'المواصفات الفنية', 'المواصفات بالعربي', 'specifications', 'specs');
      const specsEnIdx = getColIndex('specs_en', 'المواصفات بالإنجليزي', 'specifications_en');
      const shortDescArIdx = getColIndex('short_desc_ar', 'الوصف المختصر بالعربي', 'الوصف المختصر');
      const shortDescEnIdx = getColIndex('short_desc_en', 'الوصف المختصر بالإنجليزي');
      const descArIdx = getColIndex('description_ar', 'الوصف بالعربي', 'الوصف الكامل', 'الوصف');
      const descEnIdx = getColIndex('description_en', 'الوصف بالإنجليزي');
      const slugIdx = getColIndex('slug', 'الرابط');
      const brandEnIdx = getColIndex('brand_en');
      const subCatsEnIdx = getColIndex('subcategories_en');
      const saleEndsIdx = getColIndex('sale_ends_at');
      const lowStockIdx = getColIndex('low_stock_threshold');
      const isActiveIdx = getColIndex('is_active');
      const isFeaturedIdx = getColIndex('is_featured');
      const tagsIdx = getColIndex('tags', 'الوسوم');
      const ratingAvgIdx = getColIndex('rating_avg');
      const reviewsCountIdx = getColIndex('reviews_count');
      const legacyImgIdx = getColIndex('image', 'الصورة', 'image_url');

      // Detect dynamic extra spec columns (spec_1_ar, spec_1_en, spec_1, ...)
      const dynamicSpecCols = [];
      rawHeaders.forEach((h, colIdx) => {
        const mAr = h.match(/^spec_(\d+)(?:_ar)?$/);
        if (mAr) {
          const num = mAr[1];
          const enColIdx = rawHeaders.indexOf(`spec_${num}_en`);
          dynamicSpecCols.push({ arIdx: colIdx, enIdx: enColIdx });
        }
      });

      const items = [];
      let productSeq = 0;

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0 || row.every((c) => !String(c || '').trim())) continue;

        productSeq += 1;
        const folderNum =
          folderIdx !== -1 && row[folderIdx]?.trim()
            ? String(parseInt(row[folderIdx].trim(), 10) || productSeq)
            : String(productSeq);

        setParsingStep(
          isRtl
            ? `معالجة المنتج (${productSeq}) ومجلد images/${folderNum} عبر محرك formatFactory...`
            : `Processing product #${productSeq} (images/${folderNum}) via formatFactory...`
        );

        const customId = idIdx !== -1 ? row[idIdx]?.trim() : '';
        const name_ar = nameArIdx !== -1 ? row[nameArIdx]?.trim() : '';
        const name_en = nameEnIdx !== -1 ? row[nameEnIdx]?.trim() : '';
        const parent_category_name = parentCatIdx !== -1 ? row[parentCatIdx]?.trim() : '';
        const parent_category_en = parentCatEnIdx !== -1 ? row[parentCatEnIdx]?.trim() : '';
        const subcategoriesRaw = subCatsIdx !== -1 ? row[subCatsIdx]?.trim() : '';
        const subcategory_names = subcategoriesRaw
          ? subcategoriesRaw
              .split(/[|،;,]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : [];

        const brand_name = brandIdx !== -1 ? row[brandIdx]?.trim() : '';
        const original_price = origPriceIdx !== -1 ? row[origPriceIdx]?.trim() : '';
        const sale_price = salePriceIdx !== -1 ? row[salePriceIdx]?.trim() : '';
        const cost_price = costPriceIdx !== -1 ? row[costPriceIdx]?.trim() : '0';
        const stock_quantity = stockIdx !== -1 ? row[stockIdx]?.trim() : '10';
        const sku = skuIdx !== -1 ? row[skuIdx]?.trim() : ''; // Optional!
        const barcode = barcodeIdx !== -1 ? row[barcodeIdx]?.trim() : ''; // Optional!
        const short_desc_ar = shortDescArIdx !== -1 ? row[shortDescArIdx]?.trim() : '';
        const short_desc_en = shortDescEnIdx !== -1 ? row[shortDescEnIdx]?.trim() : '';
        const description_ar = descArIdx !== -1 ? row[descArIdx]?.trim() : '';
        const description_en = descEnIdx !== -1 ? row[descEnIdx]?.trim() : '';

        const specsArRaw = specsArIdx !== -1 ? row[specsArIdx]?.trim() : '';
        const specsEnRaw = specsEnIdx !== -1 ? row[specsEnIdx]?.trim() : '';
        const dynPairs = dynamicSpecCols.map((dc) => ({
          ar: row[dc.arIdx]?.trim() || '',
          en: dc.enIdx !== -1 ? row[dc.enIdx]?.trim() || '' : '',
        }));

        const fullBackup =
          fullBackupByFolder[folderNum] || (customId ? fullBackupById[customId] : null) || null;

        let specifications = parseSimplifiedSpecs(specsArRaw, specsEnRaw, dynPairs);
        if (specifications.length === 0 && fullBackup?.specifications) {
          specifications = normalizeSpecsToArray(fullBackup.specifications);
        }

        const slug = (slugIdx !== -1 ? row[slugIdx]?.trim() : '') || fullBackup?.slug || '';
        const brand_name_en =
          (brandEnIdx !== -1 ? row[brandEnIdx]?.trim() : '') || fullBackup?.brand?.name_en || '';
        const subCatsEnRaw = subCatsEnIdx !== -1 ? row[subCatsEnIdx]?.trim() : '';
        const subcategory_names_en = subCatsEnRaw
          ? subCatsEnRaw.split(/[|،;,]+/).map((s) => s.trim()).filter(Boolean)
          : Array.isArray(fullBackup?.subcategory_names_en)
          ? fullBackup.subcategory_names_en
          : [];
        const sale_ends_at =
          (saleEndsIdx !== -1 ? row[saleEndsIdx]?.trim() : '') || fullBackup?.sale_ends_at || null;
        const low_stock_threshold =
          lowStockIdx !== -1 && row[lowStockIdx]?.trim()
            ? parseInt(row[lowStockIdx].trim(), 10)
            : fullBackup?.low_stock_threshold ?? 5;
        const is_active =
          isActiveIdx !== -1 && row[isActiveIdx]?.trim()
            ? row[isActiveIdx].trim().toLowerCase() !== 'false'
            : fullBackup?.is_active !== undefined
            ? !!fullBackup.is_active
            : true;
        const is_featured =
          isFeaturedIdx !== -1 && row[isFeaturedIdx]?.trim()
            ? row[isFeaturedIdx].trim().toLowerCase() === 'true'
            : !!fullBackup?.is_featured;
        const tagsRaw = tagsIdx !== -1 ? row[tagsIdx]?.trim() : '';
        const tags = Array.isArray(fullBackup?.tags) && fullBackup.tags.length > 0
          ? fullBackup.tags
          : tagsRaw
          ? tagsRaw.split(/[|،;,]+/).map((t) => t.trim()).filter(Boolean)
          : [];
        const rating_avg =
          ratingAvgIdx !== -1 && row[ratingAvgIdx]?.trim()
            ? row[ratingAvgIdx].trim()
            : fullBackup?.rating_avg;
        const reviews_count =
          reviewsCountIdx !== -1 && row[reviewsCountIdx]?.trim()
            ? row[reviewsCountIdx].trim()
            : fullBackup?.reviews_count;
        const showcase_tabs = fullBackup?.showcase_tabs || null;
        const reviews = Array.isArray(fullBackup?.reviews) ? fullBackup.reviews : [];

        // Gather media files from images/<folderNum>/ (C1, C2, C3...)
        let folderMediaEntries = numberedFoldersMap[folderNum] || [];

        // Fallback if legacy CSV has direct image column and numbered folder wasn't used
        if (folderMediaEntries.length === 0 && legacyImgIdx !== -1 && row[legacyImgIdx]?.trim()) {
          const cleanRef = row[legacyImgIdx].trim().replace(/\\/g, '/').toLowerCase();
          const baseClean = cleanRef.split('/').pop();
          const matched = flatFilesMap[cleanRef] || flatFilesMap[baseClean];
          if (matched) {
            const ext = baseClean.split('.').pop() || 'png';
            folderMediaEntries = [{ entry: matched, fileName: `C1.${ext}`, ext }];
          }
        }

        const processedImages = [];
        const processedVideos = [];
        const mediaErrors = [];
        let totalOriginalBytes = 0;
        let totalFormattedBytes = 0;

        for (const mediaObj of folderMediaEntries) {
          const mime = MIME_BY_EXT[mediaObj.ext] || 'image/png';
          const arrayBuf = await mediaObj.entry.async('arraybuffer');
          const rawFile = new File([arrayBuf], mediaObj.fileName, { type: mime });
          totalOriginalBytes += rawFile.size;

          try {
            // MANDATORY: Pass EVERY image and video through formatFactory!
            const formatted = await formatFactory(rawFile);
            totalFormattedBytes += formatted.formattedSize || rawFile.size;

            if (formatted.mediaType === 'video') {
              processedVideos.push({
                file: formatted.file,
                originalName: mediaObj.fileName,
                previewUrl: formatted.previewUrl,
                posterUrl: formatted.posterUrl,
                durationFormatted: formatted.durationFormatted,
                resolutionBadge: formatted.resolutionBadge,
              });
            } else {
              const safeDataUrl = (await fileToDataUrl(formatted.file)) || formatted.previewUrl;
              processedImages.push({
                file: formatted.file,
                originalName: mediaObj.fileName,
                formattedName: formatted.formattedName,
                previewUrl: safeDataUrl,
                savingsPercent: formatted.savingsPercent,
                formattedSize: formatted.formattedSize,
              });
            }
          } catch (ffErr) {
            mediaErrors.push(`${mediaObj.fileName}: ${ffErr.message}`);
          }
        }

        // If a folder only had video(s) and no image, generate cover image from C1 video's WebP poster frame
        if (processedImages.length === 0 && processedVideos.length > 0 && processedVideos[0].posterUrl) {
          try {
            const posterRes = await fetch(processedVideos[0].posterUrl);
            const posterBlob = await posterRes.blob();
            const posterFile = new File([posterBlob], 'C1_poster.webp', { type: 'image/webp' });
            processedImages.push({
              file: posterFile,
              originalName: 'C1 (غلاف الفيديو)',
              formattedName: 'C1_poster.webp',
              previewUrl: URL.createObjectURL(posterBlob),
              savingsPercent: 0,
              formattedSize: posterBlob.size,
            });
          } catch (e) {}
        }

        const numPrice = parseFloat(original_price);
        const hasValidPrice = !isNaN(numPrice) && numPrice > 0;
        const hasNameAr = Boolean(name_ar);
        const hasNameEn = Boolean(name_en);
        const hasParentCategory = Boolean(parent_category_name);
        const hasSubcategories = subcategory_names.length > 0;
        const hasCoverMedia = processedImages.length > 0;

        const rowValidationErrors = [
          !hasNameAr ? (isRtl ? 'الاسم بالعربي مطلوب' : 'Arabic name required') : null,
          !hasNameEn ? (isRtl ? 'الاسم بالإنجليزي مطلوب' : 'English name required') : null,
          !hasValidPrice ? (isRtl ? 'السعر الأساسي مطلوب' : 'Valid price required') : null,
          !hasParentCategory ? (isRtl ? 'القسم الرئيسي مطلوب' : 'Parent category required') : null,
          ...mediaErrors,
        ].filter(Boolean);

        const isValid =
          hasNameAr && hasNameEn && hasValidPrice && hasParentCategory && mediaErrors.length === 0;

        const savingsPct =
          totalOriginalBytes > 0 && totalOriginalBytes > totalFormattedBytes
            ? Math.round(((totalOriginalBytes - totalFormattedBytes) / totalOriginalBytes) * 100)
            : 0;

        items.push({
          rowId: productSeq,
          folderNum,
          selected: isValid,
          id: customId,
          name_ar: name_ar || (isRtl ? 'بدون اسم عربي' : 'Missing AR'),
          name_en: name_en || '',
          parent_category_name,
          parent_category_en,
          subcategory_names,
          brand_name,
          original_price: hasValidPrice ? numPrice : 0,
          sale_price: sale_price && !isNaN(parseFloat(sale_price)) ? parseFloat(sale_price) : null,
          cost_price: parseFloat(cost_price) || 0,
          stock_quantity: parseInt(stock_quantity, 10) || 0,
          sku,
          barcode,
          short_desc_ar,
          short_desc_en,
          description_ar,
          description_en,
          slug,
          brand_name_en,
          subcategory_names_en,
          sale_ends_at,
          low_stock_threshold,
          is_active,
          is_featured,
          tags,
          rating_avg,
          reviews_count,
          showcase_tabs,
          reviews,
          specifications:
            specifications.length > 0
              ? specifications
              : fullBackup?.specifications || [],
          processedImages,
          processedVideos,
          imageFound: hasCoverMedia,
          previewUrl: processedImages[0]?.previewUrl || null,
          savingsPct,
          totalFormattedBytes,
          isValid,
          errors: rowValidationErrors,
        });
      }

      setParsedProducts(items);
      setParsingZip(false);
      showToast(
        isRtl
          ? `تم تحليل وضغط ${items.length} منتج عبر formatFactory بنجاح!`
          : `Parsed & optimized ${items.length} products via formatFactory!`
      );
    } catch (err) {
      console.error('ZIP parsing error:', err);
      showToast(isRtl ? 'فشل فك ضغط وتحليل ملف الـ ZIP' : 'Failed to parse ZIP');
      setParsingZip(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) {
      handleZipFile(e.dataTransfer.files[0]);
    }
  };

  const toggleSelectAll = (checked) => {
    if (!parsedProducts) return;
    setParsedProducts((prev) => prev.map((p) => (p.isValid ? { ...p, selected: checked } : p)));
  };

  const toggleSelectRow = (rowId) => {
    setParsedProducts((prev) =>
      prev.map((p) => (p.rowId === rowId ? { ...p, selected: !p.selected } : p))
    );
  };

  // ---------------------------------------------------------------------------
  // 3. UPLOAD OPTIMIZED MEDIA + COMMIT BULK IMPORT
  // ---------------------------------------------------------------------------
  const uploadSingleMediaFile = async (fileObj, mediaType = 'image') => {
    const fd = new FormData();
    fd.append('file', fileObj);
    fd.append('mediaType', mediaType);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'فشل رفع ملف الوسائط');
    }
    return data.url;
  };

  const handleCommitImport = async () => {
    const selected = (parsedProducts || []).filter((p) => p.selected && p.isValid);
    if (selected.length === 0) {
      showToast(isRtl ? 'يرجى تحديد منتج واحد صالح على الأقل للاستيراد' : 'Select at least one valid product');
      return;
    }

    setSavingProgress({
      current: 0,
      total: selected.length,
      message: isRtl ? 'جاري رفع الوسائط المضغوطة (WebP / 720p)...' : 'Uploading optimized media...',
    });

    try {
      const token = await ensureValidToken();
      const payloadProducts = [];

      for (let i = 0; i < selected.length; i++) {
        const p = selected[i];
        setSavingProgress({
          current: i + 1,
          total: selected.length,
          message: isRtl
            ? `جاري رفع صور وفيديوهات المنتج (${i + 1}/${selected.length}): ${p.name_ar}...`
            : `Uploading media (${i + 1}/${selected.length}): ${p.name_en}...`,
        });

        const uploadedImageUrls = [];
        for (const img of p.processedImages.slice(0, 10)) {
          const url = await uploadSingleMediaFile(img.file, 'image');
          uploadedImageUrls.push(url);
        }

        const uploadedVideoUrls = [];
        for (const vid of p.processedVideos.slice(0, 2)) {
          const url = await uploadSingleMediaFile(vid.file, 'video');
          uploadedVideoUrls.push(url);
        }

        payloadProducts.push({
          id: p.id || undefined,
          slug: p.slug || undefined,
          name_ar: p.name_ar,
          name_en: p.name_en,
          parent_category_name: p.parent_category_name,
          parent_category_en: p.parent_category_en || undefined,
          subcategory_names: p.subcategory_names,
          subcategory_names_en: p.subcategory_names_en,
          brand_name: p.brand_name,
          brand_name_en: p.brand_name_en || undefined,
          original_price: p.original_price,
          sale_price: p.sale_price,
          sale_ends_at: p.sale_ends_at || undefined,
          cost_price: p.cost_price,
          stock_quantity: p.stock_quantity,
          low_stock_threshold: p.low_stock_threshold,
          is_active: p.is_active,
          is_featured: p.is_featured,
          sku: p.sku || undefined,
          barcode: p.barcode || undefined,
          short_desc_ar: p.short_desc_ar,
          short_desc_en: p.short_desc_en,
          description_ar: p.description_ar,
          description_en: p.description_en,
          specifications: p.specifications,
          showcase_tabs: p.showcase_tabs || undefined,
          tags: p.tags || [],
          rating_avg: p.rating_avg,
          reviews_count: p.reviews_count,
          reviews: p.reviews || [],
          image_urls: uploadedImageUrls,
          video_urls: uploadedVideoUrls,
        });
      }

      setSavingProgress({
        current: selected.length,
        total: selected.length,
        message: isRtl ? 'جاري تسجيل المنتجات والأقسام والمواصفات في قاعدة البيانات...' : 'Committing products to database...',
      });

      const res = await fetch('/api/v1/catalog/products/bulk-import-zip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ products: payloadProducts }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        showToast(json.message || (isRtl ? 'تم استيراد المنتجات بنجاح!' : 'Import completed!'));
        if (onSuccess) onSuccess();
        handleCloseImportModal();
      } else {
        showToast(json.message || (isRtl ? 'فشل استيراد المنتجات' : 'Import failed'));
      }
    } catch (err) {
      console.error('Import commit error:', err);
      showToast(err.message || (isRtl ? 'تعذر إتمام الاستيراد' : 'Server error'));
    } finally {
      setSavingProgress(null);
    }
  };

  const handleCloseImportModal = () => {
    setParsedProducts(null);
    setZipFileName('');
    setZipFileSize('');
    setSavingProgress(null);
    onClose();
  };

  // ---------------------------------------------------------------------------
  // 4. BULK EXPORT ZIP (Exports exact numbered images/1/C1, C2... structure!)
  // ---------------------------------------------------------------------------
  const handleExportZip = async () => {
    setExporting(true);
    setExportProgress({
      message: isRtl ? 'جاري جلب بيانات المنتجات من قاعدة البيانات...' : 'Fetching product data...',
      percentage: 10,
    });

    try {
      const token = await ensureValidToken();
      let queryParams = `scope=${exportScope}`;
      if (exportScope === 'selected') {
        if (!selectedProductIds.length) {
          showToast(isRtl ? 'لم يتم تحديد أي منتجات من الجدول لتصديرها' : 'No products selected');
          setExporting(false);
          return;
        }
        queryParams += `&ids=${selectedProductIds.join(',')}`;
      } else if (exportScope === 'category') {
        if (!exportCategoryId || exportCategoryId === 'all') {
          showToast(isRtl ? 'يرجى اختيار فئة محددة للتصدير' : 'Please select a category');
          setExporting(false);
          return;
        }
        queryParams += `&category_id=${exportCategoryId}`;
      }

      const res = await fetch(`/api/v1/catalog/products/export-all?${queryParams}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });

      const json = await res.json();
      if (!res.ok || !json.success || !json.data || json.data.length === 0) {
        showToast(isRtl ? 'لا توجد منتجات مطابقة لخيارات التصدير المحددة' : 'No matching products found');
        setExporting(false);
        return;
      }

      const exportList = json.data;
      const zip = new JSZip();
      const imagesRoot = zip.folder('images');

      const csvHeaders = [
        'folder_number',
        'name_ar',
        'name_en',
        'parent_category',
        'parent_category_en',
        'subcategories',
        'subcategories_en',
        'brand',
        'brand_en',
        'original_price',
        'sale_price',
        'sale_ends_at',
        'cost_price',
        'stock_quantity',
        'low_stock_threshold',
        'is_active',
        'is_featured',
        'tags',
        'specs_ar',
        'specs_en',
        'short_desc_ar',
        'short_desc_en',
        'description_ar',
        'description_en',
        'slug',
        'sku',
        'barcode',
        'rating_avg',
        'reviews_count',
        'id',
      ];

      const csvRows = [];
      const fullBackupList = [];

      for (let i = 0; i < exportList.length; i++) {
        const prod = exportList[i];
        const folderNum = String(i + 1);
        const prodFolder = imagesRoot.folder(folderNum);
        const pct = Math.round(25 + ((i + 1) / exportList.length) * 60);
        setExportProgress({
          message: isRtl
            ? `تجهيز مجلد الصور والبيانات images/${folderNum} (${i + 1}/${exportList.length})...`
            : `Packaging images/${folderNum} (${i + 1}/${exportList.length})...`,
          percentage: pct,
        });

        const sortedImgs = [...(prod.images || [])].sort((a, b) => {
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          return (a.sort_order || 0) - (b.sort_order || 0);
        });

        let cCounter = 1;
        for (const img of sortedImgs) {
          if (!img.image_url) continue;
          try {
            const imgRes = await fetch(img.image_url);
            if (imgRes.ok) {
              const blob = await imgRes.blob();
              const ext = img.image_url.split('.').pop().split('?')[0] || 'webp';
              prodFolder.file(`C${cCounter}.${ext}`, blob);
              cCounter += 1;
            }
          } catch (e) {}
        }

        // Also export product videos into the same numbered folder
        const prodVideos = Array.isArray(prod.video_urls) ? prod.video_urls : [];
        for (const vidUrl of prodVideos) {
          const urlStr = typeof vidUrl === 'string' ? vidUrl : vidUrl?.url || '';
          if (!urlStr) continue;
          try {
            const vidRes = await fetch(urlStr);
            if (vidRes.ok) {
              const vBlob = await vidRes.blob();
              const vExt = urlStr.split('.').pop().split('?')[0] || 'mp4';
              prodFolder.file(`C${cCounter}.${vExt}`, vBlob);
              cCounter += 1;
            }
          } catch (e) {}
        }

        const prodCats = prod.categories || [];
        const rootCat = prodCats.find((c) => !c.parent_id) || prodCats[0];
        const subCats = prodCats.filter((c) => c.parent_id);
        const subCatsText =
          subCats.length > 0
            ? subCats.map((c) => c.name_ar).join(' | ')
            : '';
        const subCatsEnText =
          subCats.length > 0
            ? subCats.map((c) => c.name_en || c.name_ar).join(' | ')
            : '';

        const specsArr = normalizeSpecsToArray(prod.specifications);
        const specsArStr = specsArr
          .map((s) => `${s.key_ar || s.key || ''}: ${s.value_ar || s.value || ''}`)
          .filter((s) => s !== ': ')
          .join(' | ');
        const specsEnStr = specsArr
          .map((s) => `${s.key_en || s.key_ar || s.key || ''}: ${s.value_en || s.value_ar || s.value || ''}`)
          .filter((s) => s !== ': ')
          .join(' | ');

        const tagsArr = Array.isArray(prod.tags) ? prod.tags : [];
        const tagsStr = tagsArr.map((t) => t.name_ar || t.name_en).filter(Boolean).join(' | ');

        fullBackupList.push({
          folder_number: folderNum,
          id: prod.id,
          slug: prod.slug,
          sku: prod.sku,
          barcode: prod.barcode,
          name_ar: prod.name_ar,
          name_en: prod.name_en,
          short_desc_ar: prod.short_desc_ar,
          short_desc_en: prod.short_desc_en,
          description_ar: prod.description_ar,
          description_en: prod.description_en,
          original_price: prod.original_price,
          sale_price: prod.sale_price,
          sale_ends_at: prod.sale_ends_at,
          cost_price: prod.cost_price,
          stock_quantity: prod.stock_quantity,
          low_stock_threshold: prod.low_stock_threshold,
          is_active: prod.is_active,
          is_featured: prod.is_featured,
          rating_avg: prod.rating_avg,
          reviews_count: prod.reviews_count,
          specifications: prod.specifications,
          showcase_tabs: prod.showcase_tabs,
          brand: prod.brand,
          parent_category: rootCat?.name_ar || '',
          parent_category_en: rootCat?.name_en || '',
          subcategory_names: subCats.map((c) => c.name_ar),
          subcategory_names_en: subCats.map((c) => c.name_en || c.name_ar),
          tags: tagsArr,
          reviews: Array.isArray(prod.reviews) ? prod.reviews : [],
        });

        csvRows.push([
          folderNum,
          prod.name_ar || '',
          prod.name_en || '',
          rootCat?.name_ar || '',
          rootCat?.name_en || '',
          subCatsText,
          subCatsEnText,
          prod.brand?.name_ar || prod.brand?.name_en || '',
          prod.brand?.name_en || prod.brand?.name_ar || '',
          prod.original_price,
          prod.sale_price || '',
          prod.sale_ends_at || '',
          prod.cost_price || '0',
          prod.stock_quantity,
          prod.low_stock_threshold ?? '5',
          prod.is_active !== false ? 'true' : 'false',
          prod.is_featured ? 'true' : 'false',
          tagsStr,
          specsArStr,
          specsEnStr,
          prod.short_desc_ar || '',
          prod.short_desc_en || '',
          prod.description_ar || '',
          prod.description_en || '',
          prod.slug || '',
          prod.sku || '',
          prod.barcode || '',
          prod.rating_avg ?? '5.00',
          prod.reviews_count ?? '0',
          prod.id || '',
        ]);
      }

      const csvContent = '\uFEFF' + [toCSVRow(csvHeaders), ...csvRows.map(toCSVRow)].join('\r\n');
      zip.file('products.csv', csvContent);
      zip.file('products_full.json', JSON.stringify(fullBackupList, null, 2));

      setExportProgress({
        message: isRtl ? 'جاري ضغط ملف الـ ZIP النهائي...' : 'Compressing final ZIP archive...',
        percentage: 92,
      });
      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });

      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trendline_products_export_${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showToast(
        isRtl
          ? `تم تصدير ${exportList.length} منتج بهيكلة المجلدات المرقمة بنجاح!`
          : `Exported ${exportList.length} products successfully!`
      );
      onCloseExport();
    } catch (err) {
      console.error('Export error:', err);
      showToast(isRtl ? 'فشل تصدير ملف الـ ZIP' : 'Failed to export ZIP');
    } finally {
      setExporting(false);
      setExportProgress(null);
    }
  };

  const filteredPreview = useMemo(() => {
    if (!parsedProducts) return [];
    return parsedProducts.filter((p) => {
      if (filterTab === 'ready' && !p.isValid) return false;
      if (filterTab === 'issues' && p.isValid && p.imageFound) return false;
      if (searchPreview.trim()) {
        const q = searchPreview.trim().toLowerCase();
        return (
          p.name_ar.toLowerCase().includes(q) ||
          p.name_en.toLowerCase().includes(q) ||
          p.parent_category_name.toLowerCase().includes(q) ||
          p.subcategory_names.join(' ').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [parsedProducts, filterTab, searchPreview]);

  const stats = useMemo(() => {
    if (!parsedProducts)
      return { total: 0, valid: 0, invalid: 0, imagesFound: 0, videosCount: 0, selectedCount: 0 };
    const total = parsedProducts.length;
    const valid = parsedProducts.filter((p) => p.isValid).length;
    const invalid = total - valid;
    const imagesFound = parsedProducts.filter((p) => p.imageFound).length;
    const videosCount = parsedProducts.reduce((s, p) => s + p.processedVideos.length, 0);
    const selectedCount = parsedProducts.filter((p) => p.selected && p.isValid).length;
    return { total, valid, invalid, imagesFound, videosCount, selectedCount };
  }, [parsedProducts]);

  return (
    <>
      {/* =========================================================================
          1. IMPORT ZIP MODAL (NUMBERED FOLDERS + formatFactory + VISUAL GUIDE BTN)
          ========================================================================= */}
      {isOpen && (
        <div className="zip-modal-backdrop" dir={isRtl ? 'rtl' : 'ltr'}>
          <div className="zip-modal-window">
            {/* Modal Header */}
            <div className="zip-modal-header">
              <div className="modal-title-cluster">
                <div className="modal-icon-bubble">
                  <FaFileZipper size={22} />
                </div>
                <div>
                  <h3 className="modal-title">
                    {isRtl ? 'استيراد وإضافة المنتجات عبر أرشيف ZIP الذكي' : 'Smart Bulk Import via Numbered ZIP'}
                  </h3>
                  <p className="modal-subtitle">
                    {isRtl
                      ? 'يدعم مجلدات images/1, 2, 3... مع تسمية الغلاف C1, C2... وضغط تلقائي عبر formatFactory'
                      : 'Supports numbered images/1, 2... folders (C1 cover, C2...) with automatic formatFactory WebP/720p optimization'}
                  </p>
                </div>
              </div>

              <div className="header-right-actions">
                <Link
                  href="/admin/products/import-guide"
                  target="_blank"
                  className="btn-open-guide-page"
                >
                  <FaBookOpen size={13} />
                  <span>{isRtl ? 'دليل وشرح الاستيراد المصور' : 'Visual Import Guide'}</span>
                  <FaArrowUpRightFromSquare size={10} />
                </Link>

                <button
                  type="button"
                  className="btn-modal-close"
                  onClick={handleCloseImportModal}
                  disabled={Boolean(savingProgress)}
                >
                  <FaXmark size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="zip-modal-body">
              {/* STAGE A: Dropzone */}
              {!parsedProducts && (
                <div className="dropzone-stage">
                  <div
                    className={`zip-drop-area ${isDragging ? 'dragging' : ''} ${parsingZip ? 'parsing' : ''}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => !parsingZip && fileInputRef.current?.click()}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".zip"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        if (e.target.files?.[0]) handleZipFile(e.target.files[0]);
                      }}
                    />

                    {parsingZip ? (
                      <div className="parsing-feedback">
                        <FaSpinner className="spinner-icon" size={42} />
                        <h4>{isRtl ? 'جاري فك الضغط وتشغيل محرك formatFactory...' : 'Processing ZIP & formatFactory...'}</h4>
                        <p className="parsing-step-text">{parsingStep}</p>
                      </div>
                    ) : (
                      <div className="drop-content-idle">
                        <div className="drop-icon-pod">
                          <FaUpload size={32} />
                        </div>
                        <h4 className="drop-main-text">
                          {isRtl ? 'اسحب وأفلت ملف الـ ZIP هنا' : 'Drag & Drop your ZIP file here'}
                        </h4>
                        <p className="drop-subtext">
                          {isRtl
                            ? 'أو اضغط لتصفح الملفات من جهازك — يتم تحويل الصور إلى WebP وفحص الفيديوهات تلقائياً'
                            : 'Or click to browse (.zip) — Images & videos are auto-optimized via formatFactory'}
                        </p>
                        <div className="spec-pills-cluster">
                          <span className="file-specs-badge">
                            <FaFileCsv size={13} />
                            <span>{isRtl ? 'ملف products.csv (عربي + إنجليزي مبسط)' : 'Bilingual products.csv'}</span>
                          </span>
                          <span className="file-specs-badge">
                            <FaFolderTree size={13} />
                            <span>{isRtl ? 'مجلدات images/1 , images/2 (بداخلها C1, C2...)' : 'images/1/C1, C2...'}</span>
                          </span>
                          <span className="file-specs-badge emerald">
                            <FaCompress size={12} />
                            <span>formatFactory WebP & 720p</span>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Guide & Sample Template Action Bar */}
                  <div className="sample-template-bar">
                    <div className="sample-info-side">
                      <FaFileArrowDown size={20} className="template-icon" />
                      <div>
                        <strong>
                          {isRtl
                            ? 'كيف تجهز ملف الـ ZIP والـ CSV والأقسام والمواصفات بسهولة؟'
                            : 'How to structure your numbered folders, categories & specs?'}
                        </strong>
                        <p>
                          {isRtl
                            ? 'افتح صفحة الشرح الجرافيكي التفصيلي أو حمّل القالب القياسي الجاهز (شامل مجلدات images/1 و images/2).'
                            : 'Open the full visual guide or download the ready-made numbered ZIP template.'}
                        </p>
                      </div>
                    </div>

                    <div className="sample-btns-cluster">
                      <Link
                        href="/admin/products/import-guide"
                        target="_blank"
                        className="btn-guide-highlight"
                      >
                        <FaBookOpen size={13} />
                        <span>{isRtl ? 'فتح صفحة شرح الاستيراد' : 'Open Import Guide'}</span>
                      </Link>

                      <button
                        type="button"
                        className="btn-download-sample"
                        onClick={handleDownloadSampleTemplate}
                      >
                        <FaDownload size={13} />
                        <span>{isRtl ? 'تحميل قالب ZIP تجريبي' : 'Download Sample ZIP'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* STAGE B: Review & Approve Table */}
              {parsedProducts && (
                <div className="preview-stage">
                  <div className="preview-summary-bar">
                    <div className="file-meta-tag">
                      <FaFileZipper size={14} />
                      <span className="file-name">{zipFileName}</span>
                      <span className="file-size">({zipFileSize})</span>
                    </div>

                    <div className="stats-badges-cluster">
                      <span className="stat-pill total">
                        {isRtl ? 'الإجمالي:' : 'Total:'} <strong>{stats.total}</strong>
                      </span>
                      <span className="stat-pill matched">
                        <FaCircleCheck size={11} />
                        {isRtl ? 'جاهز للاستيراد:' : 'Valid:'} <strong>{stats.valid}</strong>
                      </span>
                      <span className="stat-pill matched">
                        <FaImage size={11} />
                        {isRtl ? 'مزود بصورة غلاف C1:' : 'With C1 Cover:'} <strong>{stats.imagesFound}</strong>
                      </span>
                      {stats.videosCount > 0 && (
                        <span className="stat-pill total">
                          <FaVideo size={11} />
                          {isRtl ? 'فيديوهات:' : 'Videos:'} <strong>{stats.videosCount}</strong>
                        </span>
                      )}
                      {stats.invalid > 0 && (
                        <span className="stat-pill missing">
                          <FaTriangleExclamation size={11} />
                          {isRtl ? 'حقول إجبارية ناقصة:' : 'Issues:'} <strong>{stats.invalid}</strong>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Filters & Search */}
                  <div className="preview-filters-row">
                    <div className="filter-tabs">
                      <button
                        type="button"
                        className={`tab-btn ${filterTab === 'all' ? 'active' : ''}`}
                        onClick={() => setFilterTab('all')}
                      >
                        {isRtl ? 'كل المنتجات' : 'All'} ({stats.total})
                      </button>
                      <button
                        type="button"
                        className={`tab-btn ${filterTab === 'ready' ? 'active' : ''}`}
                        onClick={() => setFilterTab('ready')}
                      >
                        {isRtl ? 'مكتمل وجاهز' : 'Ready'} ({stats.valid})
                      </button>
                      {stats.invalid > 0 && (
                        <button
                          type="button"
                          className={`tab-btn ${filterTab === 'issues' ? 'active' : ''}`}
                          onClick={() => setFilterTab('issues')}
                        >
                          {isRtl ? 'تنبيهات وملاحظات' : 'Needs Attention'} ({stats.invalid})
                        </button>
                      )}
                    </div>

                    <div className="preview-search-box">
                      <FaMagnifyingGlass size={13} />
                      <input
                        type="text"
                        placeholder={isRtl ? 'ابحث بالاسم أو القسم...' : 'Search parsed items...'}
                        value={searchPreview}
                        onChange={(e) => setSearchPreview(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Preview Table */}
                  <div className="preview-table-container">
                    <table className="preview-data-table">
                      <thead>
                        <tr>
                          <th className="th-check">
                            <input
                              type="checkbox"
                              checked={stats.selectedCount === stats.valid && stats.valid > 0}
                              onChange={(e) => toggleSelectAll(e.target.checked)}
                            />
                          </th>
                          <th>{isRtl ? 'المجلد والغلاف (C1)' : 'Folder & Cover'}</th>
                          <th>{isRtl ? 'المنتج (عربي / EN)' : 'Product (AR / EN)'}</th>
                          <th>{isRtl ? 'القسم الرئيسي والفرعي' : 'Categories'}</th>
                          <th>{isRtl ? 'المواصفات الفنية' : 'Tech Specs'}</th>
                          <th>{isRtl ? 'السعر والمخزون' : 'Price & Stock'}</th>
                          <th>{isRtl ? 'ضغط formatFactory' : 'Media Optimization'}</th>
                          <th>{isRtl ? 'الحالة' : 'Status'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPreview.map((item) => (
                          <tr
                            key={item.rowId}
                            className={`${!item.isValid ? 'row-invalid' : ''} ${item.selected ? 'row-selected' : ''}`}
                          >
                            <td className="td-check">
                              <input
                                type="checkbox"
                                checked={item.selected}
                                disabled={!item.isValid}
                                onChange={() => toggleSelectRow(item.rowId)}
                              />
                            </td>

                            <td className="td-image">
                              <div className="folder-thumb-cell">
                                {item.previewUrl ? (
                                  <div
                                    className="thumb-zoom-wrap"
                                    onClick={() => setZoomImage(item.previewUrl)}
                                    title={isRtl ? 'معاينة صورة الغلاف C1 (WebP)' : 'Preview C1 Cover'}
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={item.previewUrl} alt={item.name_ar} className="table-thumb-img" />
                                  </div>
                                ) : (
                                  <div className="no-image-pod">
                                    <FaImage size={14} />
                                  </div>
                                )}
                                <span className="folder-num-tag" dir="ltr">
                                  images/{item.folderNum}
                                </span>
                              </div>
                            </td>

                            <td className="td-name">
                              <div className="name-cluster">
                                <span className="name-ar-text">{item.name_ar}</span>
                                <span className="name-en-text" dir="ltr">
                                  {item.name_en || (isRtl ? '— اسم إنجليزي مفقود —' : 'Missing EN')}
                                </span>
                                <span className="auto-codes-hint">
                                  SKU: <code>{item.sku || 'تلقائي'}</code> • EAN:{' '}
                                  <code>{item.barcode || 'تلقائي'}</code>
                                </span>
                              </div>
                            </td>

                            <td>
                              <div className="cat-hierarchy-cell">
                                <span className="category-pill-tag">
                                  {item.parent_category_name || (isRtl ? 'غير محدد' : 'Missing')}
                                </span>
                                {item.subcategory_names.length > 0 && (
                                  <div className="subcats-mini-list">
                                    {item.subcategory_names.map((sc, idx) => (
                                      <span key={idx} className="subcat-chip">
                                        {sc}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </td>

                            <td>
                              <span className="specs-count-badge">
                                <FaListCheck size={11} />
                                <span>
                                  {item.specifications.length}{' '}
                                  {isRtl ? 'خاصية ثنائية اللغة' : 'specs'}
                                </span>
                              </span>
                            </td>

                            <td className="td-price">
                              <span className="price-val">
                                {item.original_price?.toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                              </span>
                              {item.sale_price && (
                                <span className="sale-val">
                                  {item.sale_price?.toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                                </span>
                              )}
                              <span className={`stock-badge ${item.stock_quantity > 0 ? 'in' : 'zero'}`} style={{ marginInlineStart: 6 }}>
                                {item.stock_quantity}
                              </span>
                            </td>

                            <td>
                              {item.processedImages.length > 0 || item.processedVideos.length > 0 ? (
                                <div className="ff-summary-cell">
                                  <span className="image-status-pill found">
                                    <FaCircleCheck size={11} />
                                    <span>
                                      {item.processedImages.length} WebP
                                      {item.processedVideos.length > 0 ? ` + ${item.processedVideos.length} Video` : ''}
                                    </span>
                                  </span>
                                  {item.totalFormattedBytes > 0 && (
                                    <small className="ff-savings-txt">
                                      {formatBytes(item.totalFormattedBytes)}
                                      {item.savingsPct > 0 ? ` (-${item.savingsPct}%)` : ''}
                                    </small>
                                  )}
                                </div>
                              ) : (
                                <span className="image-status-pill missing">
                                  <FaTriangleExclamation size={11} />
                                  <span>{isRtl ? `لا توجد صور في images/${item.folderNum}` : 'No media'}</span>
                                </span>
                              )}
                            </td>

                            <td>
                              {item.isValid ? (
                                <span className="status-badge valid">
                                  <FaCheck size={11} />
                                  <span>{isRtl ? 'جاهز' : 'Ready'}</span>
                                </span>
                              ) : (
                                <div className="invalid-reasons-stack">
                                  <span className="status-badge invalid">
                                    <FaCircleExclamation size={11} />
                                    <span>{isRtl ? 'ناقص' : 'Incomplete'}</span>
                                  </span>
                                  <small className="err-inline-list">{item.errors.join('، ')}</small>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {savingProgress && (
                    <div className="saving-progress-banner">
                      <FaSpinner className="spinner-icon" size={18} />
                      <div className="progress-details">
                        <span>{savingProgress.message}</span>
                      </div>
                    </div>
                  )}

                  <div className="preview-action-footer">
                    <div className="footer-stats-note">
                      <span>{isRtl ? 'تم تحديد' : 'Selected'}: </span>
                      <strong>{stats.selectedCount}</strong> {isRtl ? 'منتج من أصل' : 'of'}{' '}
                      <strong>{stats.valid}</strong> {isRtl ? 'منتج صالح' : 'valid items'}
                    </div>

                    <div className="footer-btns-group">
                      <button
                        type="button"
                        className="btn-action-cancel"
                        onClick={handleCloseImportModal}
                        disabled={Boolean(savingProgress)}
                      >
                        {isRtl ? 'إلغاء العملية' : 'Cancel'}
                      </button>

                      <button
                        type="button"
                        className="btn-action-reupload"
                        onClick={() => setParsedProducts(null)}
                        disabled={Boolean(savingProgress)}
                      >
                        {isRtl ? 'اختيار ملف ZIP آخر' : 'Upload Another ZIP'}
                      </button>

                      <button
                        type="button"
                        className="btn-action-commit"
                        onClick={handleCommitImport}
                        disabled={stats.selectedCount === 0 || Boolean(savingProgress)}
                      >
                        <FaUpload size={13} />
                        <span>
                          {isRtl
                            ? `حفظ واعتماد (${stats.selectedCount}) منتج`
                            : `Import (${stats.selectedCount}) Products`}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          2. EXPORT ZIP MODAL
          ========================================================================= */}
      {exportOpen && (
        <div className="zip-modal-backdrop" dir={isRtl ? 'rtl' : 'ltr'}>
          <div className="zip-modal-window export-window">
            <div className="zip-modal-header">
              <div className="modal-title-cluster">
                <div className="modal-icon-bubble export-bubble">
                  <FaDownload size={22} />
                </div>
                <div>
                  <h3 className="modal-title">
                    {isRtl ? 'تصدير وتحميل المنتجات (أرشيف ZIP مرقّم)' : 'Export Products to Numbered ZIP'}
                  </h3>
                  <p className="modal-subtitle">
                    {isRtl
                      ? 'يُصدّر ملف products.csv مع مجلدات images/1, 2... وصور C1, C2 جاهزة للتعديل وإعادة الاستيراد'
                      : 'Downloads products.csv + numbered images/1/C1, C2... folders'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-modal-close"
                onClick={onCloseExport}
                disabled={exporting}
              >
                <FaXmark size={18} />
              </button>
            </div>

            <div className="zip-modal-body export-body">
              <div className="export-options-list">
                <label className={`export-radio-card ${exportScope === 'all' ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="exportScope"
                    value="all"
                    checked={exportScope === 'all'}
                    onChange={() => setExportScope('all')}
                  />
                  <div className="radio-content">
                    <span className="radio-title">{isRtl ? 'كل المنتجات بالمتجر' : 'All Store Products'}</span>
                    <span className="radio-desc">
                      {isRtl
                        ? `تصدير كافة المنتجات الموجودة (${totalCount || products.length} منتج) مع جميع صورها ومواصفاتها.`
                        : `Export entire catalog (${totalCount || products.length} items).`}
                    </span>
                  </div>
                </label>

                <label
                  className={`export-radio-card ${exportScope === 'selected' ? 'active' : ''} ${selectedProductIds.length === 0 ? 'disabled' : ''}`}
                >
                  <input
                    type="radio"
                    name="exportScope"
                    value="selected"
                    disabled={selectedProductIds.length === 0}
                    checked={exportScope === 'selected'}
                    onChange={() => setExportScope('selected')}
                  />
                  <div className="radio-content">
                    <span className="radio-title">
                      {isRtl ? 'المنتجات المحددة حالياً' : 'Selected Products'} ({selectedProductIds.length})
                    </span>
                    <span className="radio-desc">
                      {selectedProductIds.length > 0
                        ? isRtl
                          ? `تصدير الـ (${selectedProductIds.length}) منتج المحددة من الجدول.`
                          : `Export only the ${selectedProductIds.length} checked items.`
                        : isRtl
                        ? 'يرجى تحديد بعض المنتجات من الجدول أولاً لاستخدام هذا الخيار.'
                        : 'Check products in the table to enable this.'}
                    </span>
                  </div>
                </label>

                <label className={`export-radio-card ${exportScope === 'category' ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="exportScope"
                    value="category"
                    checked={exportScope === 'category'}
                    onChange={() => setExportScope('category')}
                  />
                  <div className="radio-content">
                    <span className="radio-title">{isRtl ? 'منتجات قسم وفئة محددة' : 'Specific Category'}</span>
                    <span className="radio-desc">
                      {isRtl ? 'اختر قسماً معيناً لتصدير كافة المنتجات التابعة له فقط.' : 'Export items belonging to a single category.'}
                    </span>

                    {exportScope === 'category' && (
                      <div className="category-select-wrap" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={exportCategoryId}
                          onChange={(e) => setExportCategoryId(e.target.value)}
                        >
                          <option value="">{isRtl ? '-- اختر القسم المطلوب --' : '-- Choose Category --'}</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name_ar} ({c.name_en || ''})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </label>
              </div>

              {exporting && exportProgress && (
                <div className="export-progress-panel">
                  <div className="progress-top-info">
                    <FaSpinner className="spinner-icon" size={16} />
                    <span>{exportProgress.message}</span>
                    <span className="pct">{exportProgress.percentage}%</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-bar" style={{ width: `${exportProgress.percentage}%` }} />
                  </div>
                </div>
              )}

              <div className="export-modal-footer">
                <button
                  type="button"
                  className="btn-action-cancel"
                  onClick={onCloseExport}
                  disabled={exporting}
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  className="btn-action-commit export-commit"
                  onClick={handleExportZip}
                  disabled={exporting}
                >
                  <FaDownload size={13} />
                  <span>
                    {exporting
                      ? isRtl
                        ? 'جاري التحضير...'
                        : 'Processing...'
                      : isRtl
                      ? 'بدء التصدير وتحميل ZIP'
                      : 'Download ZIP Archive'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          3. IMAGE LIGHTBOX ZOOM PREVIEW
          ========================================================================= */}
      {zoomImage && (
        <div className="image-zoom-overlay" onClick={() => setZoomImage(null)}>
          <div className="zoom-content" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoomImage} alt="Enlarged preview" className="enlarged-img" />
            <button type="button" className="btn-close-zoom" onClick={() => setZoomImage(null)}>
              <FaXmark size={18} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
