const { Op } = require('sequelize');
const { Order, Coupon } = require('../models');

/**
 * Storefront & Guest Coupon + First-Order Verification Service
 * Validates coupons created in /admin/coupons against subtotal, expiry, global usage,
 * per-customer phone limit, and first-order eligibility.
 */
class FirstOrderDiscountService {
  /**
   * Check if a given phone number has any prior non-cancelled orders.
   * @param {string} phone
   * @returns {Promise<boolean>} true if first order eligible
   */
  static async isEligibleForFirstOrderDiscount(phone) {
    if (!phone || !String(phone).trim()) return false;

    const formattedPhone = String(phone).trim();

    const previousOrdersCount = await Order.count({
      where: {
        customer_phone: formattedPhone,
        order_status: {
          [Op.ne]: 'cancelled',
        },
      },
    });

    return previousOrdersCount === 0;
  }

  /**
   * Validate a coupon against customer phone and cart subtotal.
   * @param {string} couponCode
   * @param {string} phone
   * @param {number} subtotal
   * @param {{ locale?: string, previewOnly?: boolean }} options
   */
  static async validateAndApplyCoupon(couponCode, phone, subtotal, options = {}) {
    const isEn = options.locale === 'en';
    const previewOnly = Boolean(options.previewOnly);
    const numSubtotal = Math.max(0, Number(subtotal) || 0);

    if (!couponCode || !String(couponCode).trim()) {
      return {
        valid: false,
        discount_amount: 0,
        message: isEn ? 'Please enter a coupon code' : 'يرجى إدخال كود الخصم أولاً',
      };
    }

    const cleanCode = String(couponCode).trim().toUpperCase();

    const coupon = await Coupon.findOne({
      where: {
        code: { [Op.iLike]: cleanCode },
      },
    });

    if (!coupon || !coupon.is_active) {
      return {
        valid: false,
        discount_amount: 0,
        message: isEn
          ? 'Invalid or inactive coupon code'
          : 'كود الخصم غير صحيح أو غير مفعل حالياً',
      };
    }

    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
      return {
        valid: false,
        discount_amount: 0,
        message: isEn
          ? 'This coupon code has expired'
          : 'عفواً، انتهت صلاحية كود الخصم هذا',
      };
    }

    // Check global usage limit (synced with non-cancelled orders + used_count)
    if (coupon.usage_limit && Number(coupon.usage_limit) > 0) {
      const nonCancelledCount = await Order.count({
        where: {
          coupon_code: { [Op.iLike]: coupon.code },
          order_status: { [Op.ne]: 'cancelled' },
        },
      });
      const effectiveUsed = Math.max(Number(coupon.used_count || 0), nonCancelledCount);
      if (effectiveUsed >= Number(coupon.usage_limit)) {
        return {
          valid: false,
          discount_amount: 0,
          message: isEn
            ? 'Coupon usage limit has been reached'
            : 'عفواً، تم استنفاد الحد الأقصى المسموح لاستخدام هذا الكوبون',
        };
      }
    }

    // Minimum order value check
    const minOrderVal = Number(coupon.min_order_value || 0);
    if (minOrderVal > 0 && numSubtotal < minOrderVal) {
      return {
        valid: false,
        discount_amount: 0,
        message: isEn
          ? `Minimum order subtotal for this coupon is ${minOrderVal.toLocaleString()} EGP`
          : `الحد الأدنى لقيمة المنتجات لتفعيل هذا الكوبون هو ${minOrderVal.toLocaleString()} ج.م`,
      };
    }

    const trimmedPhone = phone ? String(phone).trim() : '';

    // Check per_user_limit based on customer_phone in previous non-cancelled orders
    if (coupon.per_user_limit && Number(coupon.per_user_limit) > 0 && trimmedPhone) {
      const customerCouponOrdersCount = await Order.count({
        where: {
          customer_phone: trimmedPhone,
          coupon_code: { [Op.iLike]: coupon.code },
          order_status: { [Op.ne]: 'cancelled' },
        },
      });
      if (customerCouponOrdersCount >= Number(coupon.per_user_limit)) {
        return {
          valid: false,
          discount_amount: 0,
          message: isEn
            ? `You have reached the maximum usage limit for this coupon (${coupon.per_user_limit} time(s))`
            : `لقد وصلت للحد الأقصى المسموح به لاستخدام هذا الكوبون (${coupon.per_user_limit} مرة لهذا الرقم)`,
        };
      }
    }

    // First-order-only check
    let requiresPhoneVerification = false;
    if (coupon.first_order_only) {
      if (trimmedPhone) {
        const isFirst = await this.isEligibleForFirstOrderDiscount(trimmedPhone);
        if (!isFirst) {
          return {
            valid: false,
            discount_amount: 0,
            message: isEn
              ? 'This coupon is exclusively valid for your first order'
              : 'عفواً، هذا الكوبون مخصص للطلب الأول فقط لهذا الرقم',
          };
        }
      } else if (!previewOnly) {
        return {
          valid: false,
          discount_amount: 0,
          message: isEn
            ? 'Phone number is required to verify first-order coupon eligibility'
            : 'يرجى إدخال رقم الهاتف للتحقق من أهلية كوبون الطلب الأول',
        };
      } else {
        requiresPhoneVerification = true;
      }
    }

    let discount = 0;
    if (coupon.discount_type === 'percentage') {
      discount = (numSubtotal * Number(coupon.discount_value || 0)) / 100;
      if (coupon.max_discount && Number(coupon.max_discount) > 0 && discount > Number(coupon.max_discount)) {
        discount = Number(coupon.max_discount);
      }
    } else {
      discount = Number(coupon.discount_value || 0);
    }

    const finalDiscount = Number(Math.min(discount, numSubtotal).toFixed(2));

    return {
      valid: true,
      discount_amount: finalDiscount,
      coupon,
      requires_phone_verification: requiresPhoneVerification,
      message: isEn
        ? `Coupon ${coupon.code} applied successfully!`
        : `تم تطبيق كود الخصم (${coupon.code}) بنجاح!`,
    };
  }
}

module.exports = FirstOrderDiscountService;
