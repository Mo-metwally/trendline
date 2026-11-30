const nodemailer = require('nodemailer');

function createSmtpTransporter(overridePass = null) {
  const port = parseInt(process.env.EMAIL_PORT, 10) || 465;
  const host = process.env.EMAIL_HOST || 'smtp.zoho.com';
  const user = process.env.USER_EMAIL || 'trendLine@trenline.com';
  const pass = overridePass !== null ? overridePass : (process.env.USER_PASSWORD || '');

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  });
}

async function sendMailWithFallback(mailOptions) {
  const rawPass = process.env.USER_PASSWORD || '';
  try {
    const transporter = createSmtpTransporter(rawPass);
    const info = await transporter.sendMail(mailOptions);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    // Retry once without spaces if Zoho App Password was pasted with visual grouping spaces
    if (rawPass.includes(' ')) {
      try {
        const compactPass = rawPass.replace(/\s+/g, '');
        const fallbackTransporter = createSmtpTransporter(compactPass);
        const info = await fallbackTransporter.sendMail(mailOptions);
        return { success: true, messageId: info.messageId };
      } catch (err2) {
        console.error('[EmailService] SMTP retry failed:', err2.message);
        return { success: false, error: err2.message };
      }
    }
    console.error('[EmailService] SMTP send failed:', err.message);
    return { success: false, error: err.message };
  }
}

function escapeHtml(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMoney(num) {
  return Number(num || 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function getPaymentMethodLabelAr(method) {
  switch (method) {
    case 'credit_card':
      return 'بطاقة بنكية (فيزا / ماستركارد)';
    case 'wallet':
      return 'محفظة إلكترونية';
    case 'instapay':
      return 'إنستاباي (InstaPay)';
    case 'bank_installment':
      return 'تقسيط بنكي';
    default:
      return 'الدفع عند الاستلام (COD)';
  }
}

const STATUS_EMAIL_THEMES = {
  new: {
    badgeText: 'تم استلام طلبك بنجاح',
    badgeBg: '#dbeafe',
    badgeColor: '#0057C2',
    accentColor: '#0057C2',
    subjectPrefix: 'تم استلام طلبك بنجاح',
    headline: 'شكراً لثقتك بترندلاين — تم تسجيل طلبك بنجاح!',
    intro:
      'تلقينا طلبك بنجاح وجارٍ مراجعته الآن من قِبل فريق المبيعات والعمليات للتواصل معك وتأكيد مصاريف الشحن وموعد التوصيل.',
    stepIndex: 1,
  },
  confirmed: {
    badgeText: 'معلق / قيد التأكيد والمراجعة',
    badgeBg: '#fef3c7',
    badgeColor: '#b45309',
    accentColor: '#d97706',
    subjectPrefix: 'تحديث حالة طلبك (معلق / مؤكد)',
    headline: 'تحديث بخصوص طلبك ومصاريف الشحن المعتمدة',
    intro:
      'تم تحديث حالة طلبك وتحديد مصاريف الشحن الخاصة بمنطقتك. يرجى مراجعة تفاصيل الفاتورة المحدثة أدناه.',
    stepIndex: 2,
  },
  processing: {
    badgeText: 'قيد التنفيذ والتجهيز',
    badgeBg: '#e0e7ff',
    badgeColor: '#4338ca',
    accentColor: '#0057C2',
    subjectPrefix: 'طلبك الآن قيد التنفيذ والتجهيز',
    headline: 'فريقنا يقوم الآن بتجهيز وتغليف طلبك!',
    intro:
      'تم اعتماد طلبك ومصاريف الشحن بنجاح، وبدأ فريق المستودع في فحص وتغليف أجهزتك تمهيداً لتسليمها لشركة الشحن.',
    stepIndex: 2,
  },
  shipped: {
    badgeText: 'تم الشحن — في الطريق إليك',
    badgeBg: '#cffafe',
    badgeColor: '#0e7490',
    accentColor: '#0284c7',
    subjectPrefix: 'تم شحن طلبك وهو في الطريق إليك',
    headline: 'شحنتك خرجت للتوصيل مع المندوب!',
    intro:
      'تم تسليم طلبك لشركة التوصيل وهو الآن في طريقه إلى عنوانك المسجل. يرجى إبقاء هاتفك متاحاً لتنسيق الاستلام.',
    stepIndex: 3,
  },
  delivered: {
    badgeText: 'تم التسليم بنجاح',
    badgeBg: '#d1fae5',
    badgeColor: '#047857',
    accentColor: '#059669',
    subjectPrefix: 'تم تسليم طلبك بنجاح — فاتورتك النهائية',
    headline: 'تم توصيل وتسليم طلبك بنجاح!',
    intro:
      'سعداء بخدمتك في ترندلاين (TrendLine eg)! مرفق أدناه إيصال الاستلام النهائي بتفاصيل المنتجات ومصاريف الشحن للاحتفاظ به كمرجع للضمان.',
    stepIndex: 4,
  },
  cancelled: {
    badgeText: 'تم إلغاء الطلب',
    badgeBg: '#fee2e2',
    badgeColor: '#b91c1c',
    accentColor: '#dc2626',
    subjectPrefix: 'إشعار بإلغاء الطلب',
    headline: 'تم إلغاء طلبك',
    intro: 'نحيطكم علماً بأنه قد تم إلغاء الطلب الموضح تفاصيله أدناه. يسعدنا دائماً خدمتكم في أي وقت.',
    stepIndex: 0,
  },
  returned_to_warehouse: {
    badgeText: 'مرتجع للمستودع',
    badgeBg: '#f3e8ff',
    badgeColor: '#6d28d9',
    accentColor: '#7c3aed',
    subjectPrefix: 'تحديث حالة الشحنة (مرتجع)',
    headline: 'عادت الشحنة إلى مستودعات ترندلاين',
    intro: 'تم تسجيل إرجاع الشحنة الخاصة بطلبك إلى المستودع. للاستفسار يرجى التواصل مع خدمة العملاء.',
    stepIndex: 0,
  },
  return_requested: {
    badgeText: 'طلب مرتجع (قيد المراجعة)',
    badgeBg: '#fef3c7',
    badgeColor: '#b45309',
    accentColor: '#d97706',
    subjectPrefix: 'تم تسجيل طلب مرتجع لطلبك',
    headline: 'تم تحويل الطلب إلى طلب مرتجع (RMA)',
    intro: 'تم تسجيل طلب المرتجع الخاص بك بنجاح وجارٍ مراجعته من فريق خدمة العملاء والمستودع. سنوافيك بالتحديثات عبر البريد الإلكتروني.',
    stepIndex: 0,
  },
};

function buildOrderReceiptEmailHtml(order, items = [], statusKey = 'new', extraInfo = {}) {
  const theme = STATUS_EMAIL_THEMES[statusKey] || STATUS_EMAIL_THEMES.new;
  const orderCode = escapeHtml(order.order_number || order.id);
  const customerName = escapeHtml(order.customer_name || 'عميلنا العزيز');
  const siteBase = (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const trackUrl = `${siteBase}/track-order?query=${encodeURIComponent(order.order_number || order.id)}`;

  const subtotal = Number(order.subtotal || 0);
  const discount = Number(order.discount_amount || 0);
  const shippingFee = Number(order.shipping_fee || 0);
  const isNewPendingShipping = statusKey === 'new' && shippingFee <= 0;
  const totalAmount = isNewPendingShipping
    ? Math.max(0, subtotal - discount)
    : Number(order.total_amount || Math.max(0, subtotal - discount + shippingFee));

  const itemsRowsHtml = (items || [])
    .map((it) => {
      const name = escapeHtml(
        it.item_name_snapshot_ar || it.product?.name_ar || it.item_name_snapshot_en || 'منتج ترندلاين'
      );
      const sku = escapeHtml(it.sku_snapshot || it.product?.sku || '');
      const qty = Number(it.quantity || 1);
      const unitPrice = Number(it.unit_price || 0);
      const lineTotal = Number(it.total_price || unitPrice * qty);

      return `
        <tr>
          <td style="padding: 13px 12px; border-bottom: 1px solid #edf2f7; text-align: right;">
            <div style="font-weight: 700; color: #0f172a; font-size: 14px;">${name}</div>
            ${sku ? `<div style="font-size: 11px; color: #64748b; margin-top: 2px; font-family: monospace;">SKU: ${sku}</div>` : ''}
          </td>
          <td style="padding: 13px 8px; border-bottom: 1px solid #edf2f7; text-align: center; font-weight: 700; color: #334155; font-size: 13px;">
            ${qty}
          </td>
          <td style="padding: 13px 8px; border-bottom: 1px solid #edf2f7; text-align: center; color: #475569; font-size: 13px; white-space: nowrap;">
            ${formatMoney(unitPrice)} ج.م
          </td>
          <td style="padding: 13px 12px; border-bottom: 1px solid #edf2f7; text-align: left; font-weight: 800; color: #0057C2; font-size: 14px; white-space: nowrap;">
            ${formatMoney(lineTotal)} ج.م
          </td>
        </tr>
      `;
    })
    .join('');

  const stepLabels = ['استلام الطلب', 'التأكيد والتجهيز', 'الشحن والتوصيل', 'تم التسليم'];
  const stepperHtml =
    theme.stepIndex > 0
      ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 20px 0 24px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 10px;">
        <tr>
          ${stepLabels
            .map((lbl, idx) => {
              const stepNum = idx + 1;
              const done = stepNum <= theme.stepIndex;
              const circleBg = done ? theme.accentColor : '#e2e8f0';
              const circleColor = done ? '#ffffff' : '#64748b';
              const textColor = done ? '#0f172a' : '#94a3b8';
              return `
                <td width="25%" align="center" style="vertical-align: top;">
                  <div style="width: 28px; height: 28px; line-height: 28px; border-radius: 50%; background: ${circleBg}; color: ${circleColor}; font-weight: bold; font-size: 13px; margin: 0 auto 6px;">
                    ${done && stepNum < theme.stepIndex ? '✓' : stepNum}
                  </div>
                  <div style="font-size: 11px; font-weight: 700; color: ${textColor};">${lbl}</div>
                </td>
              `;
            })
            .join('')}
        </tr>
      </table>
    `
      : '';

  const adminNoteHtml = extraInfo.customer_note
    ? `
      <div style="margin: 18px 0; padding: 14px 16px; background: #eff6ff; border-right: 4px solid #0057C2; border-radius: 8px;">
        <div style="font-size: 12px; font-weight: 800; color: #0057C2; margin-bottom: 4px;">ملاحظة من إدارة العمليات:</div>
        <div style="font-size: 13.5px; color: #1e293b; line-height: 1.6;">${escapeHtml(extraInfo.customer_note)}</div>
      </div>
    `
    : '';

  const courierHtml =
    order.courier_name || order.tracking_waybill
      ? `
      <div style="margin: 18px 0; padding: 14px 16px; background: #ecfeff; border: 1px solid #a5f3fc; border-radius: 10px;">
        <div style="font-size: 12.5px; font-weight: 800; color: #0e7490; margin-bottom: 4px;">بيانات شركة الشحن والتتبع:</div>
        <div style="font-size: 13.5px; color: #155e75;">
          ${order.courier_name ? `<strong>شركة الشحن:</strong> ${escapeHtml(order.courier_name)}` : ''}
          ${order.courier_name && order.tracking_waybill ? ' &nbsp;|&nbsp; ' : ''}
          ${order.tracking_waybill ? `<strong>رقم البوليصة:</strong> <span dir="ltr" style="font-family: monospace;">${escapeHtml(order.tracking_waybill)}</span>` : ''}
        </div>
      </div>
    `
      : '';

  return `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>TrendLine eg - #${orderCode}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; direction: rtl; color: #0f172a;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; padding: 28px 12px;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 640px; background-color: #ffffff; border-radius: 18px; overflow: hidden; box-shadow: 0 12px 36px rgba(6, 18, 40, 0.08); border: 1px solid #e2e8f0;">
              
              <!-- Brand Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #061228 0%, #0b224c 55%, #0057C2 100%); padding: 28px 30px; text-align: right;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td>
                        <div style="font-size: 22px; font-weight: 900; color: #ffffff; letter-spacing: 0.3px;">TrendLine eg</div>
                        <div style="font-size: 12px; color: #93c5fd; margin-top: 3px;">ترندلاين لتكامل الأنظمة وحلول التيار المنخفض</div>
                      </td>
                      <td align="left" style="vertical-align: middle;">
                        <span style="display: inline-block; background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.28); color: #ffffff; padding: 6px 14px; border-radius: 999px; font-size: 13px; font-weight: 800; font-family: monospace;">
                          #${orderCode}
                        </span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>

              <!-- Body Content -->
              <tr>
                <td style="padding: 28px 30px;">
                  <!-- Status Pill -->
                  <div style="margin-bottom: 14px;">
                    <span style="display: inline-block; background-color: ${theme.badgeBg}; color: ${theme.badgeColor}; font-size: 12.5px; font-weight: 800; padding: 6px 14px; border-radius: 999px;">
                      ${theme.badgeText}
                    </span>
                  </div>

                  <h1 style="margin: 0 0 10px; font-size: 20px; font-weight: 900; color: #0f172a; line-height: 1.4;">
                    ${theme.headline}
                  </h1>
                  <p style="margin: 0 0 18px; font-size: 14.5px; color: #475569; line-height: 1.7;">
                    مرحباً <strong>${customerName}</strong>،<br />
                    ${theme.intro}
                  </p>

                  ${stepperHtml}
                  ${adminNoteHtml}
                  ${courierHtml}

                  <!-- Itemized Receipt Card -->
                  <div style="margin-top: 22px; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
                    <div style="background-color: #f8fafc; padding: 12px 16px; border-bottom: 1px solid #e2e8f0;">
                      <strong style="font-size: 14.5px; color: #0f172a;">إيصال وتفاصيل المنتجات المطلوبة (Receipt)</strong>
                    </div>

                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
                      <thead>
                        <tr style="background-color: #f8fafc;">
                          <th style="padding: 10px 12px; text-align: right; font-size: 12px; color: #64748b; border-bottom: 1px solid #e2e8f0;">المنتج</th>
                          <th style="padding: 10px 8px; text-align: center; font-size: 12px; color: #64748b; border-bottom: 1px solid #e2e8f0;">الكمية</th>
                          <th style="padding: 10px 8px; text-align: center; font-size: 12px; color: #64748b; border-bottom: 1px solid #e2e8f0;">سعر الوحدة</th>
                          <th style="padding: 10px 12px; text-align: left; font-size: 12px; color: #64748b; border-bottom: 1px solid #e2e8f0;">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${
                          itemsRowsHtml ||
                          `<tr><td colspan="4" style="padding: 16px; text-align: center; color: #64748b; font-size: 13px;">تفاصيل الطلب مسجلة برقم #${orderCode}</td></tr>`
                        }
                      </tbody>
                    </table>

                    <!-- Financial Totals -->
                    <div style="background-color: #f8fafc; padding: 16px 18px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="padding: 5px 0; font-size: 13.5px; color: #475569;">المجموع الفرعي للمنتجات:</td>
                          <td align="left" style="padding: 5px 0; font-size: 13.5px; font-weight: 700; color: #0f172a;">${formatMoney(subtotal)} ج.م</td>
                        </tr>
                        ${
                          discount > 0
                            ? `
                        <tr>
                          <td style="padding: 5px 0; font-size: 13.5px; color: #059669; font-weight: 700;">
                            قيمة الخصم ${order.coupon_code ? `(كوبون ${escapeHtml(order.coupon_code)})` : ''}:
                          </td>
                          <td align="left" style="padding: 5px 0; font-size: 13.5px; font-weight: 800; color: #059669;">
                            - ${formatMoney(discount)} ج.م
                          </td>
                        </tr>
                        `
                            : ''
                        }
                        <tr>
                          <td style="padding: 5px 0; font-size: 13.5px; color: #475569;">مصاريف الشحن والتوصيل:</td>
                          <td align="left" style="padding: 5px 0; font-size: 13.5px; font-weight: 800; color: ${isNewPendingShipping ? '#b45309' : '#0f172a'};">
                            ${
                              isNewPendingShipping
                                ? 'تُحدد عند تأكيد الطلب حسب المنطقة والوزن'
                                : shippingFee === 0
                                ? 'شحن مجاني (0 ج.م)'
                                : `${formatMoney(shippingFee)} ج.م`
                            }
                          </td>
                        </tr>
                        <tr>
                          <td colspan="2" style="padding-top: 10px; border-top: 1px dashed #cbd5e1;"></td>
                        </tr>
                        <tr>
                          <td style="padding: 4px 0; font-size: 15.5px; font-weight: 900; color: #0f172a;">
                            ${isNewPendingShipping ? 'إجمالي المنتجات (قبل الشحن):' : 'الإجمالي النهائي شامل الشحن:'}
                          </td>
                          <td align="left" style="padding: 4px 0; font-size: 18px; font-weight: 900; color: #0057C2;">
                            ${formatMoney(totalAmount)} ج.م
                          </td>
                        </tr>
                      </table>
                    </div>
                  </div>

                  <!-- Delivery & Payment Info Box -->
                  <div style="margin-top: 20px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px 18px;">
                    <div style="font-size: 14px; font-weight: 800; color: #0f172a; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #f1f5f9;">
                      بيانات التوصيل والدفع
                    </div>
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size: 13px; color: #334155;">
                      <tr>
                        <td style="padding: 4px 0; color: #64748b; width: 130px;">الاسم المستلم:</td>
                        <td style="padding: 4px 0; font-weight: 700;">${customerName}</td>
                      </tr>
                      <tr>
                        <td style="padding: 4px 0; color: #64748b;">رقم الهاتف:</td>
                        <td style="padding: 4px 0; font-weight: 700;" dir="ltr">${escapeHtml(order.customer_phone || '-')}</td>
                      </tr>
                      <tr>
                        <td style="padding: 4px 0; color: #64748b;">العنوان:</td>
                        <td style="padding: 4px 0; font-weight: 700;">
                          ${escapeHtml(order.governorate || '')}${order.city ? ` - ${escapeHtml(order.city)}` : ''} — ${escapeHtml(order.street_address || '')}
                        </td>
                      </tr>
                      ${
                        order.landmark
                          ? `
                      <tr>
                        <td style="padding: 4px 0; color: #64748b;">علامة مميزة:</td>
                        <td style="padding: 4px 0; font-weight: 700; color: #0057C2;">${escapeHtml(order.landmark)}</td>
                      </tr>
                      `
                          : ''
                      }
                      <tr>
                        <td style="padding: 4px 0; color: #64748b;">طريقة الدفع:</td>
                        <td style="padding: 4px 0; font-weight: 700;">${getPaymentMethodLabelAr(order.payment_method)}</td>
                      </tr>
                    </table>
                  </div>

                  <!-- CTA Track Button -->
                  <div style="text-align: center; margin: 26px 0 8px;">
                    <a href="${trackUrl}" target="_blank" style="display: inline-block; background: linear-gradient(135deg, #0057C2 0%, #0284c7 100%); color: #ffffff; text-decoration: none; font-size: 14.5px; font-weight: 800; padding: 13px 32px; border-radius: 12px; box-shadow: 0 6px 18px rgba(0, 87, 194, 0.25);">
                      متابعة حالة الطلب مباشرة
                    </a>
                  </div>
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="background-color: #061228; padding: 20px 28px; text-align: center; color: #94a3b8; font-size: 12px; line-height: 1.6;">
                  <div style="color: #ffffff; font-weight: 700; margin-bottom: 4px;">TrendLine eg — ترندلاين</div>
                  <div>كود الطلب المرجعي: <strong style="color: #93c5fd;">#${orderCode}</strong></div>
                  <div style="margin-top: 6px; color: #64748b;">&copy; ${new Date().getFullYear()} TrendLine eg. جميع الحقوق محفوظة.</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

class EmailService {
  /**
   * Send an OTP email to an admin user for password recovery.
   */
  static async sendOtpEmail(toEmail, otpCode, adminName = 'Admin') {
    const senderEmail = process.env.USER_EMAIL || 'trendLine@trenline.com';
    const mailOptions = {
      from: `"TrendLine eg Security" <${senderEmail}>`,
      to: toEmail,
      subject: 'رمز التحقق لاستعادة كلمة المرور - ترندلاين | TrendLine eg OTP',
      html: `
        <div dir="rtl" style="font-family: Arial, sans-serif; background-color: #f7f9fc; padding: 30px; color: #222;">
          <div style="max-width: 550px; margin: auto; background: #ffffff; border-radius: 12px; padding: 25px; box-shadow: 0 4px 15px rgba(0,0,0,0.06); border-top: 5px solid #0057C2;">
            <h2 style="color: #0057C2; margin-top: 0;">مرحباً ${escapeHtml(adminName)}،</h2>
            <p style="font-size: 15px; line-height: 1.6;">تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك في لوحة تحكم <strong>TrendLine eg</strong>.</p>
            <p style="font-size: 14px; color: #555;">استخدم الرمز التالي لإتمام عملية التعيين (صالح لمدة 10 دقائق):</p>
            <div style="text-align: center; margin: 30px 0;">
              <span style="display: inline-block; font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #0057C2; background-color: #DFE3EE; padding: 12px 28px; border-radius: 8px;">
                ${escapeHtml(otpCode)}
              </span>
            </div>
            <p style="font-size: 13px; color: #777;">إذا لم تقم بطلب إعادة التعيين، يُرجى تجاهل هذا البريد الإلكتروني أو إبلاغ مسؤول الأمان فوراً.</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 25px 0;" />
            <p style="font-size: 12px; color: #999; text-align: center;">TrendLine eg &copy; 2026. All rights reserved.</p>
          </div>
        </div>
      `,
    };

    const res = await sendMailWithFallback(mailOptions);
    if (!res.success && process.env.NODE_ENV === 'development') {
      console.log(`[DEV OTP FALLBACK] OTP Code for ${toEmail} is: ${otpCode}`);
    }
    return res;
  }

  /**
   * Send Immediate Order Confirmation & Receipt Email upon Checkout
   */
  static async sendOrderConfirmationEmail(order, items = []) {
    const toEmail = order?.customer_email ? String(order.customer_email).trim() : '';
    if (!toEmail) return { success: false, skipped: true };

    const senderEmail = process.env.USER_EMAIL || 'trendLine@trenline.com';
    const orderCode = order.order_number || order.id;
    const html = buildOrderReceiptEmailHtml(order, items, 'new');

    return sendMailWithFallback({
      from: `"TrendLine eg | ترندلاين" <${senderEmail}>`,
      to: toEmail,
      subject: `تم استلام طلبك بنجاح #${orderCode} — فاتورة الطلب | TrendLine eg`,
      html,
    });
  }

  /**
   * Send Order Status Update + Itemized Receipt & Confirmed Shipping Fee Email
   */
  static async sendOrderStatusUpdateEmail(order, items = [], newStatus = 'processing', extraInfo = {}) {
    const toEmail = order?.customer_email ? String(order.customer_email).trim() : '';
    if (!toEmail) return { success: false, skipped: true };

    const senderEmail = process.env.USER_EMAIL || 'trendLine@trenline.com';
    const orderCode = order.order_number || order.id;
    const theme = STATUS_EMAIL_THEMES[newStatus] || STATUS_EMAIL_THEMES.processing;
    const html = buildOrderReceiptEmailHtml(order, items, newStatus, extraInfo);

    return sendMailWithFallback({
      from: `"TrendLine eg | ترندلاين" <${senderEmail}>`,
      to: toEmail,
      subject: `${theme.subjectPrefix} #${orderCode} | TrendLine eg`,
      html,
    });
  }

  /**
   * Send RMA Return Status Update Email to Customer
   */
  static async sendRmaStatusEmail(rma, order, newRmaStatus = 'requested', extraNotes = '') {
    const toEmail = order?.customer_email ? String(order.customer_email).trim() : '';
    if (!toEmail) return { success: false, skipped: true };

    const RMA_EMAIL_MAP = {
      requested: {
        badge: 'طلب مرتجع جديد',
        bg: '#fef3c7',
        color: '#b45309',
        subject: 'تم استلام طلب المرتجع الخاص بك',
        headline: 'طلب المرتجع الخاص بك قيد المراجعة',
        body: 'تم تسجيل طلب المرتجع في نظامنا بنجاح، وسيقوم فريقنا بمراجعته والتواصل معك في أقرب وقت.',
      },
      approved: {
        badge: 'تمت الموافقة على المرتجع',
        bg: '#dbeafe',
        color: '#1d4ed8',
        subject: 'تمت الموافقة على طلب المرتجع',
        headline: 'تمت الموافقة على طلب الاسترجاع!',
        body: 'تم اعتماد طلب الاسترجاع الخاص بك، وجارٍ التنسيق لاستلام الشحنة وإعادتها إلى مستودعات ترندلاين.',
      },
      rejected: {
        badge: 'طلب المرتجع مرفوض',
        bg: '#fee2e2',
        color: '#b91c1c',
        subject: 'تحديث بخصوص طلب المرتجع',
        headline: 'نعتذر، لم يتم قبول طلب المرتجع',
        body: 'بعد مراجعة طلب الاسترجاع، تعذر قبول الطلب وفقاً لسياسة الاسترجاع. يمكنك التواصل مع خدمة العملاء لمزيد من التفاصيل.',
      },
      received_in_warehouse: {
        badge: 'تم الاستلام بالمستودع',
        bg: '#e0f2fe',
        color: '#0369a1',
        subject: 'وصلت شحنة المرتجع إلى مستودعاتنا',
        headline: 'تم استلام المرتجع في مستودع ترندلاين',
        body: 'وصلت الشحنة المرتجعة إلى مستودعاتنا وجارٍ حالياً تحويلها لفريق فحص الجودة (QC).',
      },
      inspected: {
        badge: 'تم فحص الجودة (QC)',
        bg: '#ede9fe',
        color: '#6d28d9',
        subject: 'تم الانتهاء من فحص المرتجع',
        headline: 'تم فحص المنتجات المرتجعة بنجاح',
        body: 'أتم فريق الجودة فحص المنتجات المرتجعة، وجارٍ الآن استكمال إجراءات التسوية المالية ورد المبلغ.',
      },
      refunded: {
        badge: 'تم رد المبلغ بنجاح',
        bg: '#dcfce7',
        color: '#15803d',
        subject: 'تم تحويل المبلغ المسترد لحسابك',
        headline: 'تم رد مبلغ المرتجع بنجاح!',
        body: 'تمت تسوية المرتجع وتحويل المبلغ المستحق عبر وسيلة الاسترداد المختارة.',
      },
    };

    const meta = RMA_EMAIL_MAP[newRmaStatus] || RMA_EMAIL_MAP.requested;
    const senderEmail = process.env.USER_EMAIL || 'trendLine@trenline.com';
    const orderCode = escapeHtml(order.order_number || order.id);
    const rmaCode = escapeHtml(rma.rma_number || rma.id);
    const customerName = escapeHtml(order.customer_name || 'عميلنا العزيز');
    const refundAmount = Number(rma.refund_amount || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const notesText = extraNotes || rma.admin_inspection_notes || '';

    const html = `
      <div dir="rtl" style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #f4f7fb; padding: 28px 14px; color: #0f172a;">
        <div style="max-width: 600px; margin: auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.05);">
          <div style="background: linear-gradient(135deg, #0057C2 0%, #00367a 100%); padding: 22px 26px; color: #ffffff;">
            <div style="font-size: 20px; font-weight: 900;">TrendLine eg | ترندلاين</div>
            <div style="font-size: 12px; color: #dbeafe; margin-top: 4px;">تحديث حالة طلب الاسترجاع (${rmaCode})</div>
          </div>
          <div style="padding: 24px 26px;">
            <span style="display: inline-block; background: ${meta.bg}; color: ${meta.color}; font-size: 12px; font-weight: 800; padding: 5px 14px; border-radius: 999px; margin-bottom: 12px;">
              ${meta.badge}
            </span>
            <h2 style="margin: 0 0 8px; font-size: 19px; color: #0f172a;">أهلاً ${customerName}،</h2>
            <h3 style="margin: 0 0 10px; font-size: 16px; color: #1e3a8a;">${meta.headline}</h3>
            <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.7; color: #334155;">${meta.body}</p>

            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; font-size: 13px; line-height: 1.8;">
              <div><strong>رقم المرتجع (RMA):</strong> ${rmaCode}</div>
              <div><strong>رقم الطلب الأصلي:</strong> #${orderCode}</div>
              <div><strong>قيمة الاسترداد المقدرة:</strong> ${refundAmount} ج.م</div>
              ${notesText ? `<div><strong>ملاحظات الفريق:</strong> ${escapeHtml(notesText)}</div>` : ''}
            </div>

            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 22px 0;" />
            <p style="margin: 0; font-size: 12px; color: #64748b; text-align: center;">
              TrendLine eg &copy; 2026 — لأي استفسار تواصل معنا على واتساب: 201281717577+
            </p>
          </div>
        </div>
      </div>
    `;

    return sendMailWithFallback({
      from: `"TrendLine eg | ترندلاين" <${senderEmail}>`,
      to: toEmail,
      subject: `${meta.subject} (${rmaCode}) — طلب #${orderCode} | TrendLine eg`,
      html,
    });
  }

  /**
   * Verify SMTP connection status.
   */
  static async verifyConnection() {
    try {
      const transporter = createSmtpTransporter();
      await transporter.verify();
      return true;
    } catch (error) {
      console.warn('Zoho SMTP connection warning:', error.message);
      return false;
    }
  }
}

module.exports = EmailService;
