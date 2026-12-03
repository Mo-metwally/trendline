'use client';

import React from 'react';
import { CONTACT_EMAIL } from '@/src/utils/siteConfig';
import './AccountingInvoicePrint.scss';

/**
 * Accurate Egyptian Accounting Arabic Number-to-Words (التفقيط المحاسبي)
 */
export function numberToArabicTafqeet(amount) {
  const num = Math.max(0, Number(amount || 0));
  const intPart = Math.floor(num);
  const piasters = Math.round((num - intPart) * 100);

  if (intPart === 0 && piasters === 0) {
    return 'فقط صفر جنيهاً مصرياً لا غير.';
  }

  const ones = [
    '',
    'واحد',
    'اثنان',
    'ثلاثة',
    'أربعة',
    'خمسة',
    'ستة',
    'سبعة',
    'ثمانية',
    'تسعة',
    'عشرة',
    'أحد عشر',
    'اثنا عشر',
    'ثلاثة عشر',
    'أربعة عشر',
    'خمسة عشر',
    'ستة عشر',
    'سبعة عشر',
    'ثمانية عشر',
    'تسعة عشر',
  ];

  const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];

  const hundreds = [
    '',
    'مائة',
    'مائتان',
    'ثلاثمائة',
    'أربعمائة',
    'خمسمائة',
    'ستمائة',
    'سبعمائة',
    'ثمانمائة',
    'تسعمائة',
  ];

  function convertBelowThousand(n) {
    if (n === 0) return '';
    const parts = [];
    const h = Math.floor(n / 100);
    const rem = n % 100;

    if (h > 0) parts.push(hundreds[h]);

    if (rem > 0) {
      if (rem < 20) {
        parts.push(ones[rem]);
      } else {
        const o = rem % 10;
        const t = Math.floor(rem / 10);
        if (o > 0) {
          parts.push(`${ones[o]} و${tens[t]}`);
        } else {
          parts.push(tens[t]);
        }
      }
    }
    return parts.join(' و');
  }

  const millions = Math.floor(intPart / 1000000);
  const thousands = Math.floor((intPart % 1000000) / 1000);
  const rest = intPart % 1000;

  const segments = [];

  if (millions > 0) {
    if (millions === 1) segments.push('مليون');
    else if (millions === 2) segments.push('مليونان');
    else if (millions >= 3 && millions <= 10) segments.push(`${convertBelowThousand(millions)} ملايين`);
    else segments.push(`${convertBelowThousand(millions)} مليوناً`);
  }

  if (thousands > 0) {
    if (thousands === 1) segments.push('ألف');
    else if (thousands === 2) segments.push('ألفان');
    else if (thousands >= 3 && thousands <= 10) segments.push(`${convertBelowThousand(thousands)} آلاف`);
    else segments.push(`${convertBelowThousand(thousands)} ألفاً`);
  }

  if (rest > 0) {
    segments.push(convertBelowThousand(rest));
  }

  let text = `فقط ${segments.join(' و')} جنيهاً مصرياً`;
  if (piasters > 0) {
    text += ` و${piasters} قرشاً`;
  }
  return `${text} لا غير.`;
}

function formatMoney2(val) {
  return Number(val || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getPaymentMethodTitle(method, isRtl) {
  switch (method) {
    case 'credit_card':
      return isRtl ? 'بطاقة بنكية (Visa / Mastercard)' : 'Credit / Debit Card';
    case 'wallet':
      return isRtl ? 'محفظة إلكترونية' : 'Mobile E-Wallet';
    case 'instapay':
      return isRtl ? 'تحويل لحظي (InstaPay)' : 'InstaPay Transfer';
    case 'bank_installment':
      return isRtl ? 'تقسيط بنكي معتمد' : 'Bank Installment';
    case 'cod':
    default:
      return isRtl ? 'الدفع نقداً عند الاستلام (COD)' : 'Cash on Delivery (COD)';
  }
}

function getPaymentStatusTitle(order, isRtl) {
  switch (order?.payment_status) {
    case 'paid':
      return isRtl ? 'خالص السداد (مدفوعة)' : 'PAID IN FULL';
    case 'partially_refunded':
      return isRtl ? 'مسترد جزئياً' : 'PARTIALLY REFUNDED';
    case 'refunded':
      return isRtl ? 'مسترد بالكامل' : 'REFUNDED';
    case 'failed':
      return isRtl ? 'فشل السداد' : 'PAYMENT FAILED';
    default:
      return order?.payment_method === 'cod'
        ? isRtl
          ? 'تحصيل عند التسليم (آجل شحن)'
          : 'DUE ON DELIVERY (COD)'
        : isRtl
          ? 'غير مدفوعة'
          : 'UNPAID';
  }
}

function getOrderStatusTitle(status, isRtl) {
  switch (status) {
    case 'new':
      return isRtl ? 'طلب جديد (قيد المراجعة)' : 'New Order';
    case 'confirmed':
      return isRtl ? 'مؤكد / قيد المراجعة' : 'Confirmed';
    case 'processing':
      return isRtl ? 'قيد التنفيذ والتجهيز' : 'Processing';
    case 'shipped':
      return isRtl ? 'تم الشحن للتوصيل' : 'Shipped';
    case 'delivered':
      return isRtl ? 'تم التسليم' : 'Delivered';
    case 'cancelled':
      return isRtl ? 'ملغاة' : 'Cancelled';
    default:
      return status || '-';
  }
}

/**
 * Generates deterministic SVG barcode bars from invoice string
 */
function renderBarcodeBars(codeStr) {
  const str = `INV-${codeStr || 'TRD'}`;
  const bars = [];
  let x = 4;
  // Start guard
  bars.push({ x, w: 2.2 }, { x: x + 4, w: 1.2 }, { x: x + 7, w: 2.2 });
  x += 12;

  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    const w1 = (c % 3) + 1;
    const g1 = ((c >> 2) % 2) + 1.4;
    const w2 = ((c >> 3) % 3) + 1;
    const g2 = ((c >> 5) % 2) + 1.4;
    bars.push({ x, w: w1 });
    x += w1 + g1;
    bars.push({ x, w: w2 });
    x += w2 + g2;
  }

  // End guard
  bars.push({ x, w: 2.2 }, { x: x + 3.8, w: 1.2 }, { x: x + 6.8, w: 2.4 });
  const totalWidth = x + 12;

  return (
    <svg
      viewBox={`0 0 ${totalWidth} 34`}
      className="inv-barcode-svg"
      preserveAspectRatio="none"
      aria-label={`Barcode ${str}`}
    >
      {bars.map((b, idx) => (
        <rect key={idx} x={b.x} y="2" width={b.w} height="30" fill="#0f172a" />
      ))}
    </svg>
  );
}

/**
 * Dedicated Accounting Invoice Component rendered exclusively for Print / PDF output
 */
export default function AccountingInvoicePrint({ order, lang = 'ar' }) {
  if (!order) return null;

  const isRtl = lang !== 'en';
  const orderCode = order.order_number || order.id || '000000';
  const invoiceNo = `INV-${orderCode}`;
  const rawCreated = order.created_at || order.createdAt || new Date().toISOString();
  const createdDate = new Date(rawCreated);
  const formattedIssueDate = !isNaN(createdDate.getTime())
    ? `${createdDate.getFullYear()}/${String(createdDate.getMonth() + 1).padStart(2, '0')}/${String(
      createdDate.getDate()
    ).padStart(2, '0')}`
    : '-';
  const formattedPrintNow = new Date().toLocaleString(isRtl ? 'ar-EG' : 'en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const items = Array.isArray(order.items) ? order.items : [];
  const totalUnits = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);

  const isNewOrder = order.order_status === 'new';
  const subtotal = Number(order.subtotal || order.total_amount || 0);
  const discount = Number(order.discount_amount || 0);
  const shippingFee = isNewOrder ? 0 : Number(order.shipping_fee || 0);
  const grandTotal = isNewOrder
    ? Math.max(0, subtotal - discount)
    : Number(order.total_amount || Math.max(0, subtotal - discount + shippingFee));

  const currency = isRtl ? 'ج.م' : 'EGP';

  return (
    <div className="erp-accounting-invoice-only" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="acc-invoice-sheet">
        {/* =================================================================
            1. CORPORATE ACCOUNTING LETTERHEAD
           ================================================================= */}
        <div className="acc-header">
          <div className="acc-company-block">
            <div className="acc-brand-row">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/logo.png" alt="TRENDLINE" className="acc-logo" />
              <div className="acc-company-titles">
                <h1>TRENDLINE</h1>
                <p>
                  {isRtl
                    ? 'ترندلاين للأنظمة التكنولوجية والشبكات والهاردوير'
                    : 'Enterprise Hardware, Networking & Smart Tech Solutions'}
                </p>
              </div>
            </div>

            <div className="acc-company-meta">
              <div>
                <strong>{isRtl ? 'الفروع الرسمية:' : 'Branches:'}</strong>{' '}
                {isRtl
                  ? 'مول البستان التجاري (الطابق السفلي - 5 ش يوسف الجندي) | ١٦٧ شارع التحرير - باب اللوق - وسط البلد، القاهرة'
                  : 'El-Bostan Mall (Lower Ground, 5 Youssef El-Guindy St) | 167 El-Tahrir St, Bab El-Louk, Downtown, Cairo'}
              </div>
              <div className="acc-contact-inline">
                <span>
                  <strong>{isRtl ? 'هاتف المبيعات:' : 'Tel:'}</strong>{' '}
                  <bdo dir="ltr">+20 128 171 7577</bdo>
                </span>
                <span className="sep">|</span>
                <span>
                  <strong>{isRtl ? 'البريد:' : 'Email:'}</strong>{' '}
                  <bdo dir="ltr">{CONTACT_EMAIL}</bdo>
                </span>
              </div>
            </div>
          </div>

          <div className="acc-doc-stamp-box">
            <div className="doc-type-banner">
              <span className="ar-doc-title">فاتورة مبيعات وإذن تسليم</span>
              <span className="en-doc-title">OFFICIAL SALES INVOICE</span>
            </div>

            <table className="acc-meta-mini-table">
              <tbody>
                <tr>
                  <th>{isRtl ? 'رقم الفاتورة:' : 'Invoice No:'}</th>
                  <td dir="ltr">
                    <strong>{invoiceNo}</strong>
                  </td>
                </tr>
                <tr>
                  <th>{isRtl ? 'مرجع الطلب:' : 'Order Ref:'}</th>
                  <td dir="ltr">#{orderCode}</td>
                </tr>
                <tr>
                  <th>{isRtl ? 'تاريخ الطلب:' : 'Invoice Date:'}</th>
                  <td dir="ltr">{formattedIssueDate}</td>
                </tr>
                <tr>
                  <th>{isRtl ? 'حالة الطلب:' : 'Order Status:'}</th>
                  <td>{getOrderStatusTitle(order.order_status, isRtl)}</td>
                </tr>
              </tbody>
            </table>

            <div className="acc-barcode-wrap" dir="ltr">
              {renderBarcodeBars(orderCode)}
              <span>{invoiceNo}</span>
            </div>
          </div>
        </div>

        {/* =================================================================
            2. CUSTOMER BILL-TO & DELIVERY SHIP-TO PARTIES TABLE
           ================================================================= */}
        <section className="acc-parties-grid">
          {/* Bill To */}
          <div className="acc-party-box">
            <div className="party-box-head">
              {isRtl ? 'بيانات العميل والفوترة (Billed To)' : 'Customer & Billing Details (Billed To)'}
            </div>
            <table className="party-kv-table">
              <tbody>
                <tr>
                  <th>{isRtl ? 'اسم العميل:' : 'Customer Name:'}</th>
                  <td>
                    <strong>{order.customer_name || '-'}</strong>
                  </td>
                </tr>
                <tr>
                  <th>{isRtl ? 'رقم الهاتف:' : 'Primary Phone:'}</th>
                  <td dir="ltr">
                    <strong>{order.customer_phone || '-'}</strong>
                    {order.customer_phone_2 ? ` / ${order.customer_phone_2}` : ''}
                  </td>
                </tr>
                {order.customer_email && (
                  <tr>
                    <th>{isRtl ? 'البريد الإلكتروني:' : 'Email:'}</th>
                    <td dir="ltr">{order.customer_email}</td>
                  </tr>
                )}
                <tr>
                  <th>{isRtl ? 'طريقة السداد:' : 'Payment Method:'}</th>
                  <td>{getPaymentMethodTitle(order.payment_method, isRtl)}</td>
                </tr>
                <tr>
                  <th>{isRtl ? 'موقف التحصيل:' : 'Payment Status:'}</th>
                  <td>
                    <strong>{getPaymentStatusTitle(order, isRtl)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Ship To */}
          <div className="acc-party-box">
            <div className="party-box-head">
              {isRtl ? 'عنوان التسليم وبيانات الشحن (Ship To)' : 'Shipping & Delivery Destination (Ship To)'}
            </div>
            <table className="party-kv-table">
              <tbody>
                <tr>
                  <th>{isRtl ? 'المحافظة / المدينة:' : 'Area / City:'}</th>
                  <td>
                    <strong>
                      {order.governorate || '-'}
                      {order.city ? ` — ${order.city}` : ''}
                    </strong>
                  </td>
                </tr>
                <tr>
                  <th>{isRtl ? 'العنوان التفصيلي:' : 'Street Address:'}</th>
                  <td>{order.street_address || '-'}</td>
                </tr>
                {order.landmark && (
                  <tr>
                    <th>{isRtl ? 'علامة مميزة:' : 'Landmark:'}</th>
                    <td>{order.landmark}</td>
                  </tr>
                )}
                {(order.courier_name || order.tracking_waybill) && (
                  <tr>
                    <th>{isRtl ? 'شركة الشحن / البوليصة:' : 'Courier / Waybill:'}</th>
                    <td>
                      {order.courier_name || '-'}
                      {order.tracking_waybill ? ` (${order.tracking_waybill})` : ''}
                    </td>
                  </tr>
                )}
                {order.order_notes && (
                  <tr>
                    <th>{isRtl ? 'ملاحظات التسليم:' : 'Delivery Notes:'}</th>
                    <td>{order.order_notes}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* =================================================================
            3. ACCOUNTING LINE-ITEMS LEDGER TABLE
           ================================================================= */}
        <section className="acc-items-section">
          <table className="acc-ledger-table">
            <thead>
              <tr>
                <th className="col-idx">{isRtl ? 'م' : '#'}</th>
                <th className="col-sku">{isRtl ? 'كود الصنف (SKU)' : 'SKU Code'}</th>
                <th className="col-desc">{isRtl ? 'البيان / توصيف الصنف' : 'Item Description'}</th>
                <th className="col-unit">{isRtl ? 'الوحدة' : 'Unit'}</th>
                <th className="col-qty">{isRtl ? 'الكمية' : 'Qty'}</th>
                <th className="col-price">
                  {isRtl ? `سعر الوحدة (${currency})` : `Unit Price (${currency})`}
                </th>
                <th className="col-total">
                  {isRtl ? `الإجمالي (${currency})` : `Line Total (${currency})`}
                </th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '14px' }}>
                    {isRtl ? 'إجمالي طلب مبيعات' : 'Order Sales Summary'}
                  </td>
                </tr>
              ) : (
                items.map((item, index) => {
                  const prod = item.product;
                  const title = isRtl
                    ? item.item_name_snapshot_ar || prod?.name_ar || 'صنف مبيعات'
                    : item.item_name_snapshot_en || prod?.name_en || item.item_name_snapshot_ar;
                  const sku = item.sku_snapshot || prod?.sku || '-';
                  const catOrBrand = isRtl
                    ? prod?.brand?.name_ar || prod?.categories?.[0]?.name_ar || ''
                    : prod?.brand?.name_en || prod?.categories?.[0]?.name_en || '';
                  const qty = Number(item.quantity || 1);
                  const unitPrice = Number(item.unit_price || 0);
                  const lineTotal = Number(item.total_price || unitPrice * qty);

                  return (
                    <tr key={item.id || index}>
                      <td className="col-idx">{index + 1}</td>
                      <td className="col-sku" dir="ltr">
                        {sku}
                      </td>
                      <td className="col-desc">
                        <div className="desc-main">{title}</div>
                        {catOrBrand && <div className="desc-sub">{catOrBrand}</div>}
                      </td>
                      <td className="col-unit">{isRtl ? 'قطعة' : 'Unit'}</td>
                      <td className="col-qty">
                        <strong>{qty}</strong>
                      </td>
                      <td className="col-price" dir="ltr">
                        {formatMoney2(unitPrice)}
                      </td>
                      <td className="col-total" dir="ltr">
                        <strong>{formatMoney2(lineTotal)}</strong>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="ledger-subfooter-row">
                <td colSpan={4} className="subfooter-label">
                  {isRtl
                    ? `إجمالي عدد البنود: (${items.length}) صنف`
                    : `Total Line Items: (${items.length}) SKUs`}
                </td>
                <td className="col-qty">
                  <strong>{totalUnits}</strong>
                </td>
                <td colSpan={2} className="subfooter-units-note">
                  {isRtl ? `إجمالي عدد القطع المسلمة: ${totalUnits} قطعة` : `Total Units: ${totalUnits} pcs`}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        {/* =================================================================
            4. TOTALS SUMMARY + ARABIC TAFQEET + OFFICIAL WARRANTY CLAUSES
           ================================================================= */}
        <section className="acc-summary-and-terms">
          {/* Right Side: Tafqeet & Terms */}
          <div className="acc-notes-and-tafqeet">
            {isRtl && (
              <div className="acc-tafqeet-box">
                <span className="tafqeet-kicker">المبلغ الإجمالي بالحروف (التفقيط):</span>
                <strong className="tafqeet-words">{numberToArabicTafqeet(grandTotal)}</strong>
              </div>
            )}

            <div className="acc-legal-clauses">
              <strong>
                {isRtl
                  ? 'الشروط والأحكام المعتمدة للفاتورة والاستلام:'
                  : 'Official Warranty & Handover Terms:'}
              </strong>
              <ul>
                <li>
                  {isRtl
                    ? 'يسري الضمان ضد عيوب الصناعة فقط من تاريخ الفاتورة، ولا يشمل سوء الاستخدام أو الكسر أو تقلبات التيار الكهربائي.'
                    : 'Warranty covers manufacturing defects only from invoice date and excludes misuse, physical damage, or power surges.'}
                </li>
                <li>
                  {isRtl
                    ? 'يُسمح بالاستبدال أو الاسترجاع خلال 14 يوماً في حال وجود عيب صناعة بشرط سلامة الحالة الأصلية وكامل الملحقات والتغليف الأصلي.'
                    : '14-day replacement/return applies to verified manufacturing defects in original condition with complete packaging.'}
                </li>
                <li>
                  {isRtl
                    ? 'يقر العميل باستلام الأصناف الموضحة أعلاه بحالة ظاهرية سليمة وبكامل ملحقاتها بعد المعاينة والفحص عند الاستلام.'
                    : 'The recipient acknowledges inspecting and receiving all listed items in sound external condition with full accessories.'}
                </li>
              </ul>
            </div>
          </div>

          {/* Left Side: Accounting Totals Table */}
          <div className="acc-totals-ledger-wrap">
            <table className="acc-totals-table">
              <tbody>
                <tr>
                  <th>{isRtl ? 'إجمالي الأصناف (Subtotal):' : 'Items Subtotal:'}</th>
                  <td dir="ltr">
                    {formatMoney2(subtotal)} {currency}
                  </td>
                </tr>

                <tr>
                  <th>
                    {isRtl ? 'الخصم التجاري / الكوبون:' : 'Commercial Discount:'}
                    {order.coupon_code ? ` (${order.coupon_code})` : ''}
                  </th>
                  <td dir="ltr" className={discount > 0 ? 'disc-val' : ''}>
                    {discount > 0 ? `- ${formatMoney2(discount)} ${currency}` : `0.00 ${currency}`}
                  </td>
                </tr>

                <tr>
                  <th>{isRtl ? 'مصاريف الشحن والتوصيل:' : 'Shipping & Delivery:'}</th>
                  <td dir="ltr">
                    {isNewOrder
                      ? isRtl
                        ? 'تُحدد عند التأكيد'
                        : 'TBD'
                      : `${formatMoney2(shippingFee)} ${currency}`}
                  </td>
                </tr>

                <tr className="net-payable-row">
                  <th>
                    {isNewOrder
                      ? isRtl
                        ? 'صافي قيمة الأصناف:'
                        : 'Net Subtotal:'
                      : isRtl
                        ? 'صافي المبلغ المستحق للدفع:'
                        : 'NET TOTAL DUE:'}
                  </th>
                  <td dir="ltr">
                    <strong>
                      {formatMoney2(grandTotal)} {currency}
                    </strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* =================================================================
            5. SIGNATURES, STAMP & SYSTEM AUDIT FOOTER
           ================================================================= */}
        <div className="acc-signatures-footer">
          <div className="sig-grid">
            <div className="sig-col">
              <span className="sig-title">{isRtl ? 'إعداد الحسابات والمبيعات' : 'Prepared By (Sales / ERP)'}</span>
              <div className="sig-line" />
              <small>TRENDLINE</small>
            </div>

            {/* <div className="sig-col stamp-col">
              <div className="official-stamp-frame">
                <span>TRENDLINE</span>
                <small>{isRtl ? 'ختم المبيعات المعتمد' : 'Authorized Stamp'}</small>
              </div>
            </div> */}

            <div className="sig-col">
              <span className="sig-title">{isRtl ? 'توقيع المستلم بالاستلام السليم' : 'Recipient Signature'}</span>
              <div className="sig-line" />
              <small>{isRtl ? 'الاسم / التوقيع / التاريخ' : 'Name / Signature / Date'}</small>
            </div>
          </div>

          <div className="acc-bottom-bar">
            <span>TRENDLINE — Empowering Connectivity, Securing Growth.</span>
            <span>
              {isRtl
                ? `تاريخ استخراج المستند: ${formattedPrintNow} | فاتورة إلكترونية معتمدة من نظام ERP`
                : `Printed: ${formattedPrintNow} | Official ERP Accounting Document`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
