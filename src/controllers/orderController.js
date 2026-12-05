const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  sequelize,
  Order,
  OrderItem,
  OrderTrackingLog,
  Product,
  ProductImage,
  Brand,
  Category,
  Bundle,
  BundleItem,
  ShippingZone,
  InventoryTransaction,
  OrderReturn,
  OrderReturnItem,
} = require('../models');
const OrderLifecycleService = require('../services/orderLifecycleService');
const FirstOrderDiscountService = require('../services/firstOrderDiscountService');
const BundleService = require('../services/bundleService');
const EmailService = require('../services/emailService');
const { generateOrderId } = require('../utils/idGenerator');

class OrderController {
  /**
   * Helper to generate unique 6-character JWT-derived Order ID
   */
  static async generateOrderNumber(transaction = null) {
    return generateOrderId({ Order }, transaction);
  }

  /**
   * Guest Checkout
   * POST /api/v1/orders/checkout
   */
  static async checkout(req, res, next) {
    try {
      const {
        customer_name,
        customer_phone,
        customer_phone_2,
        customer_email,
        governorate,
        city,
        street_address,
        landmark,
        order_notes,
        locale = 'ar',
        payment_method = 'cod',
        coupon_code,
        cart_items = [], // [{ item_type: 'product'|'bundle', product_id, bundle_id, quantity }]
      } = req.body;

      if (
        !customer_name ||
        !customer_phone ||
        !customer_phone_2 ||
        !governorate ||
        !city ||
        !street_address ||
        !landmark
      ) {
        return res.status(400).json({
          success: false,
          message:
            locale === 'en'
              ? 'Full name, primary phone, secondary phone, governorate, city, street address, and nearby landmark are required'
              : 'يرجى إدخال الاسم ورقم الهاتف الأساسي والبديل والمحافظة والمدينة والعنوان التفصيلي والعلامة المميزة بالكامل',
        });
      }

      const normalizedEmail =
        customer_email && String(customer_email).trim() !== ''
          ? String(customer_email).trim().toLowerCase()
          : null;

      if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message:
            locale === 'en'
              ? 'Please enter a valid email address (e.g. name@example.com)'
              : 'يرجى إدخال بريد إلكتروني صحيح (مثال: name@example.com)',
        });
      }

      if (!cart_items || cart_items.length === 0) {
        return res.status(400).json({ success: false, message: 'Cart cannot be empty' });
      }

      // 1. New orders ALWAYS start with 0 shipping fee ("لم تحدد") until admin confirms it on status transition
      const shippingFee = 0.00;

      // 2. Prepare order line items and compute subtotal & COGS
      // Bundle items are stored as individual product OrderItems with bundle_id set and bundle discount
      // applied ONLY to those bundle products (never to standalone products in the cart/order).
      let subtotal = 0;
      let totalCost = 0;
      const preparedItems = [];

      const standaloneCartItems = [];
      const bundleSubmissionsMap = new Map();

      for (const item of cart_items) {
        if (item.bundle_id) {
          const bid = String(item.bundle_id);
          if (!bundleSubmissionsMap.has(bid)) {
            bundleSubmissionsMap.set(bid, []);
          }
          bundleSubmissionsMap.get(bid).push(item);
        } else if (item.item_type === 'product' || item.product_id) {
          standaloneCartItems.push(item);
        }
      }

      // 2a. Process standalone products at regular product prices
      for (const item of standaloneCartItems) {
        const product = await Product.findByPk(item.product_id);
        if (!product || !product.is_active) {
          return res.status(400).json({ success: false, message: `Product #${item.product_id} is unavailable` });
        }

        const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
        const unitPrice = product.sale_price ? Number(product.sale_price) : Number(product.original_price);
        const lineTotal = Math.round(unitPrice * qty * 100) / 100;
        const unitCost = Number(product.cost_price) || 0;

        subtotal = Math.round((subtotal + lineTotal) * 100) / 100;
        totalCost = Math.round((totalCost + unitCost * qty) * 100) / 100;

        preparedItems.push({
          item_type: 'product',
          product_id: product.id,
          bundle_id: null,
          item_name_snapshot_ar: product.name_ar,
          item_name_snapshot_en: product.name_en,
          sku_snapshot: product.sku,
          unit_cost_snapshot: unitCost,
          unit_price: unitPrice,
          quantity: qty,
          total_price: lineTotal,
          bundle_breakdown_json: null,
        });
      }

      // 2b. Process bundle groups — verify full bundle integrity & expand into discounted product OrderItems
      for (const [bid, submittedRows] of bundleSubmissionsMap.entries()) {
        const bundle = await Bundle.findByPk(bid, {
          include: [{ model: BundleItem, as: 'items', include: [{ model: Product, as: 'product' }] }],
        });

        if (!bundle || !bundle.is_active || !Array.isArray(bundle.items) || bundle.items.length === 0) {
          return res.status(400).json({
            success: false,
            message: locale === 'en' ? `Bundle #${bid} is unavailable` : `الباقة #${bid} غير متوفرة حالياً`,
          });
        }

        for (const bItem of bundle.items) {
          if (!bItem.product || !bItem.product.is_active) {
            return res.status(400).json({
              success: false,
              message:
                locale === 'en'
                  ? `A product inside bundle "${bundle.name_en || bundle.name_ar}" is unavailable`
                  : `أحد منتجات الباقة "${bundle.name_ar}" غير متوفر حالياً`,
            });
          }
        }

        let bundleRuns = 1;
        const legacyBundleSubmit = submittedRows.find((r) => r.item_type === 'bundle' && !r.product_id);

        if (legacyBundleSubmit) {
          bundleRuns = Math.max(1, parseInt(legacyBundleSubmit.quantity, 10) || 1);
        } else {
          // Verify every component of the bundle is submitted in exact bundle proportion
          let inferredRuns = null;
          for (const bItem of bundle.items) {
            const sub = submittedRows.find((r) => String(r.product_id) === String(bItem.product_id));
            if (!sub) {
              return res.status(400).json({
                success: false,
                message:
                  locale === 'en'
                    ? 'Cannot remove individual items from a bundle'
                    : 'لا يمكن حذف منتج منفرد من الباقة',
              });
            }
            const reqPerRun = Math.max(1, parseInt(bItem.quantity, 10) || 1);
            const subQty = Math.max(1, parseInt(sub.quantity, 10) || 0);
            if (subQty % reqPerRun !== 0) {
              return res.status(400).json({
                success: false,
                message:
                  locale === 'en'
                    ? 'Invalid bundle product quantities'
                    : 'لا يمكن تغيير كميات منتجات الباقة بشكل منفرد',
              });
            }
            const itemRuns = subQty / reqPerRun;
            if (inferredRuns === null) {
              inferredRuns = itemRuns;
            } else if (inferredRuns !== itemRuns) {
              return res.status(400).json({
                success: false,
                message:
                  locale === 'en'
                    ? 'Bundle product quantities must match bundle proportions'
                    : 'كميات منتجات الباقة غير متطابقة',
              });
            }
          }
          bundleRuns = Math.max(1, inferredRuns || 1);
        }

        const pricing = BundleService.computeBundleComponentPricing(bundle, bundleRuns);

        for (const comp of pricing.components) {
          const prod = comp.product;
          const unitCost = Number(prod.cost_price) || 0;

          subtotal = Math.round((subtotal + comp.discounted_line_total) * 100) / 100;
          totalCost = Math.round((totalCost + unitCost * comp.quantity) * 100) / 100;

          preparedItems.push({
            item_type: 'product',
            product_id: prod.id,
            bundle_id: bundle.id,
            item_name_snapshot_ar: prod.name_ar,
            item_name_snapshot_en: prod.name_en,
            sku_snapshot: prod.sku,
            unit_cost_snapshot: unitCost,
            unit_price: comp.discounted_unit_price,
            quantity: comp.quantity,
            total_price: comp.discounted_line_total,
            bundle_breakdown_json: {
              bundle_id: bundle.id,
              bundle_name_ar: bundle.name_ar,
              bundle_name_en: bundle.name_en,
              bundle_sku: bundle.sku,
              regular_unit_price: comp.regular_unit_price,
              regular_line_total: comp.regular_line_total,
              bundle_discount_percent: pricing.effective_discount_percent,
            },
          });
        }
      }

      // 3. Coupon Verification & First-Order Eligibility
      let discountAmount = 0;
      let appliedCouponCode = null;
      if (coupon_code && String(coupon_code).trim() !== '') {
        const couponCheck = await FirstOrderDiscountService.validateAndApplyCoupon(
          coupon_code,
          customer_phone,
          subtotal,
          {
            locale,
            previewOnly: false,
            email: normalizedEmail,
          }
        );
        if (couponCheck.valid) {
          discountAmount = couponCheck.discount_amount;
          appliedCouponCode = couponCheck.coupon.code;
          // Increment used count
          await couponCheck.coupon.increment('used_count', { by: 1 });
        } else {
          return res.status(400).json({ success: false, message: couponCheck.message });
        }
      }

      const totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);
      const orderJwtId = await OrderController.generateOrderNumber();

      const orderPayload = {
        id: orderJwtId,
        order_number: orderJwtId,
        customer_name: customer_name.trim(),
        customer_phone: customer_phone.trim(),
        customer_phone_2: customer_phone_2 ? customer_phone_2.trim() : null,
        customer_email: normalizedEmail,
        governorate,
        city,
        street_address,
        landmark: landmark ? landmark.trim() : null,
        order_notes,
        locale: locale === 'en' ? 'en' : 'ar',
        subtotal,
        discount_amount: discountAmount,
        shipping_fee: shippingFee,
        total_amount: totalAmount,
        total_cost: totalCost,
        coupon_code: appliedCouponCode,
        payment_method,
        payment_status: payment_method === 'cod' ? 'unpaid' : 'paid',
        order_status: 'new',
      };

      // 4. Create Order inside ACID transaction
      const { order, items } = await OrderLifecycleService.createOrder(orderPayload, preparedItems);

      // 5. Send Immediate Order Confirmation & Itemized Receipt Email (non-blocking if SMTP slow)
      let emailDispatched = false;
      if (order.customer_email) {
        emailDispatched = true;
        EmailService.sendOrderConfirmationEmail(order, items).catch((mailErr) => {
          console.error('[OrderController.checkout] Confirmation email error:', mailErr?.message || mailErr);
        });
      }

      return res.status(201).json({
        success: true,
        message: locale === 'en' ? 'Order placed successfully!' : 'تم تقديم طلبك بنجاح!',
        data: {
          id: order.id,
          order_number: order.order_number,
          total_amount: order.total_amount,
          subtotal: order.subtotal,
          discount_amount: order.discount_amount,
          coupon_code: order.coupon_code,
          shipping_fee: order.shipping_fee,
          payment_method: order.payment_method,
          payment_status: order.payment_status,
          order_status: order.order_status,
          customer_name: order.customer_name,
          customer_phone: order.customer_phone,
          customer_phone_2: order.customer_phone_2,
          customer_email: order.customer_email,
          governorate: order.governorate,
          city: order.city,
          street_address: order.street_address,
          landmark: order.landmark,
          order_notes: order.order_notes,
          created_at: order.created_at,
          items: items,
          items_count: items.length,
          email_dispatched: emailDispatched,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Track Order by Order Number or Customer Phone
   * GET /api/v1/orders/track
   */
  static async trackOrder(req, res, next) {
    try {
      const { query } = req.query; // can be TRD-XXXX or phone number
      if (!query) {
        return res.status(400).json({ success: false, message: 'Order number or phone number is required' });
      }

      const trimmed = query.trim();
      const whereClause = {
        [Op.or]: [
          { id: { [Op.iLike]: trimmed } },
          { order_number: { [Op.iLike]: trimmed } },
          { customer_phone: { [Op.iLike]: `%${trimmed}%` } },
          { customer_phone_2: { [Op.iLike]: `%${trimmed}%` } },
          { customer_email: { [Op.iLike]: trimmed } },
        ],
      };

      const orders = await Order.findAll({
        where: whereClause,
        include: [
          {
            model: OrderItem,
            as: 'items',
            include: [
              {
                model: Product,
                as: 'product',
                attributes: ['id', 'name_ar', 'name_en', 'slug', 'sku', 'stock_quantity'],
                include: [
                  {
                    model: ProductImage,
                    as: 'images',
                    attributes: ['image_url', 'is_primary'],
                  },
                ],
              },
            ],
          },
          { model: OrderTrackingLog, as: 'tracking_logs', order: [['created_at', 'ASC']] },
        ],
        order: [['created_at', 'DESC']],
      });

      if (!orders || orders.length === 0) {
        return res.status(404).json({
          success: false,
          message: req.locale === 'en' ? 'No orders found matching the provided reference' : 'لم يتم العثور على أي طلبات مطابقة لبيانات البحث',
        });
      }

      return res.status(200).json({
        success: true,
        count: orders.length,
        data: typeof res.localize === 'function' ? orders.map((o) => res.localize(o)) : orders,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get Single Order by ID or Order Number
   * GET /api/v1/orders/:id
   * GET /api/v1/orders/by-number/:orderNumber
   */
  static async getOrderByNumber(req, res, next) {
    try {
      const rawParam = req.params.id || req.params.orderNumber;
      if (!rawParam) {
        return res.status(400).json({ success: false, message: 'Order ID or number is required' });
      }

      const trimmed = String(rawParam).trim();
      const whereClause = {
        [Op.or]: [
          { id: { [Op.iLike]: trimmed } },
          { order_number: { [Op.iLike]: trimmed } },
        ],
      };

      const order = await Order.findOne({
        where: whereClause,
        include: [
          {
            model: OrderItem,
            as: 'items',
            include: [
              {
                model: Product,
                as: 'product',
                attributes: ['id', 'name_ar', 'name_en', 'slug', 'sku', 'stock_quantity', 'reserved_stock', 'original_price', 'sale_price'],
                include: [
                  {
                    model: ProductImage,
                    as: 'images',
                    attributes: ['image_url', 'is_primary'],
                  },
                  {
                    model: Brand,
                    as: 'brand',
                    attributes: ['id', 'name_ar', 'name_en', 'slug'],
                  },
                  {
                    model: Category,
                    as: 'categories',
                    attributes: ['id', 'name_ar', 'name_en', 'slug'],
                    through: { attributes: [] },
                  },
                ],
              },
              {
                model: Bundle,
                as: 'bundle',
                attributes: ['id', 'name_ar', 'name_en', 'slug', 'sku', 'image_url'],
              },
            ],
          },
          { model: OrderTrackingLog, as: 'tracking_logs' },
        ],
        order: [
          [{ model: OrderItem, as: 'items' }, 'id', 'ASC'],
          [{ model: OrderTrackingLog, as: 'tracking_logs' }, 'created_at', 'ASC'],
        ],
      });

      if (!order) {
        return res.status(404).json({ success: false, message: 'الطلب غير موجود' });
      }

      return res.status(200).json({
        success: true,
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Customer Self-Service Update (Allowed only if NOT shipped yet)
   * PATCH /api/v1/orders/:orderNumber/customer-update
   */
  static async customerUpdateOrder(req, res, next) {
    try {
      const { orderNumber } = req.params;
      const {
        customer_name,
        customer_phone,
        customer_phone_2,
        customer_email,
        governorate,
        city,
        street_address,
        landmark,
        order_notes,
        items,
      } = req.body;

      const order = await Order.findOne({
        where: {
          [Op.or]: [
            { id: { [Op.iLike]: orderNumber.trim() } },
            { order_number: { [Op.iLike]: orderNumber.trim() } },
          ],
        },
        include: [{ model: OrderItem, as: 'items' }],
      });

      if (!order) {
        return res.status(404).json({ success: false, message: 'الطلب غير موجود' });
      }

      // Customer can ONLY edit if status is new, confirmed, or processing
      if (!['new', 'confirmed', 'processing'].includes(order.order_status)) {
        return res.status(400).json({
          success: false,
          message: 'عفواً، لا يمكن تعديل بيانات الطلب لأنه قيد الشحن أو تم تسليمه بالفعل.',
        });
      }

      if (customer_name && customer_name.trim()) order.customer_name = customer_name.trim();
      if (customer_phone && customer_phone.trim()) order.customer_phone = customer_phone.trim();
      if (customer_phone_2 !== undefined) order.customer_phone_2 = customer_phone_2 ? customer_phone_2.trim() : null;
      if (customer_email !== undefined) {
        const cleanMail = customer_email ? String(customer_email).trim().toLowerCase() : null;
        if (cleanMail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanMail)) {
          return res.status(400).json({
            success: false,
            message: 'يرجى إدخال بريد إلكتروني صحيح',
          });
        }
        order.customer_email = cleanMail;
      }
      if (governorate && governorate.trim()) order.governorate = governorate.trim();
      if (city && city.trim()) order.city = city.trim();
      if (street_address && street_address.trim()) order.street_address = street_address.trim();
      if (landmark !== undefined) order.landmark = landmark ? landmark.trim() : null;
      if (order_notes !== undefined) order.order_notes = order_notes;

      // Handle item quantity modification or deletion
      if (Array.isArray(items) && items.length > 0) {
        let newSubtotal = 0;
        for (const itemMod of items) {
          const oi = order.items.find((i) => i.id == itemMod.id);
          if (oi) {
            const newQty = Number(itemMod.quantity);
            if (newQty <= 0) {
              await oi.destroy();
            } else {
              oi.quantity = newQty;
              oi.total_price = Number(oi.unit_price) * newQty;
              await oi.save();
              newSubtotal += Number(oi.total_price);
            }
          }
        }
        if (newSubtotal > 0) {
          order.subtotal = newSubtotal;
          order.total_amount = Math.max(0, newSubtotal - Number(order.discount_amount) + Number(order.shipping_fee));
        }
      }

      await order.save();

      await OrderTrackingLog.create({
        order_id: order.id,
        from_status: order.order_status,
        to_status: order.order_status,
        title_ar: 'تعديل بيانات الطلب',
        title_en: 'Order Details Updated',
        notes_ar: 'قام العميل بتحديث بيانات الشحن والتوصيل للطلب.',
        notes_en: 'Customer updated delivery information for this order.',
        internal_erp_note: 'Updated by customer via tracking self-service.',
      });

      return res.status(200).json({
        success: true,
        message: 'تم تحديث بيانات الطلب بنجاح',
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Customer Self-Service Cancel (Allowed only if NOT shipped yet)
   * POST /api/v1/orders/:orderNumber/customer-cancel
   */
  static async customerCancelOrder(req, res, next) {
    try {
      const { orderNumber } = req.params;
      const { cancellation_reason } = req.body;

      const order = await Order.findOne({
        where: {
          [Op.or]: [
            { id: { [Op.iLike]: orderNumber.trim() } },
            { order_number: { [Op.iLike]: orderNumber.trim() } },
          ],
        },
      });
      if (!order) {
        return res.status(404).json({ success: false, message: 'الطلب غير موجود' });
      }

      if (!['new', 'confirmed', 'processing'].includes(order.order_status)) {
        return res.status(400).json({
          success: false,
          message: 'عفواً، لا يمكن إلغاء الطلب لأنه قيد الشحن أو تم تسليمه بالفعل.',
        });
      }

      const updated = await OrderLifecycleService.transitionStatus(order.id, 'cancelled', null, {
        cancellation_reason: cancellation_reason || 'تم الإلغاء بناءً على رغبة العميل من صفحة التتبع',
        internal_note: 'Customer cancelled order via tracking self-service',
      });

      return res.status(200).json({
        success: true,
        message: 'تم إلغاء الطلب بنجاح',
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: List & Search Orders with Time Filters and Status Counts
   * GET /api/v1/orders
   */
  static async listOrders(req, res, next) {
    try {
      const {
        status,
        payment_status,
        search,
        time_filter,
        date_from,
        date_to,
        page = 1,
        limit = 30,
      } = req.query;

      const whereClause = {};

      // Status Filter
      if (status && status !== 'all') {
        if (status === 'new') whereClause.order_status = 'new';
        else if (status === 'pending') whereClause.order_status = { [Op.in]: ['confirmed', 'processing'] };
        else if (status === 'processing') whereClause.order_status = 'processing';
        else if (status === 'shipped') whereClause.order_status = 'shipped';
        else if (status === 'delivered') whereClause.order_status = 'delivered';
        else if (status === 'returned') {
          whereClause.order_status = {
            [Op.in]: [
              'return_requested',
              'return_approved',
              'return_received',
              'returned_to_warehouse',
              'refunded',
            ],
          };
        }
        else if (status === 'cancelled') whereClause.order_status = 'cancelled';
        else whereClause.order_status = status;
      }

      if (payment_status && payment_status !== 'all') {
        whereClause.payment_status = payment_status;
      }

      // Time Filter (فيلتر زمني)
      const now = new Date();
      if (time_filter === 'today') {
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        whereClause.created_at = { [Op.gte]: startOfDay };
      } else if (time_filter === '7days') {
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        whereClause.created_at = { [Op.gte]: sevenDaysAgo };
      } else if (time_filter === '30days') {
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        whereClause.created_at = { [Op.gte]: thirtyDaysAgo };
      } else if (time_filter === 'month') {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
        whereClause.created_at = { [Op.gte]: startOfMonth };
      } else if (date_from || date_to) {
        whereClause.created_at = {};
        if (date_from) whereClause.created_at[Op.gte] = new Date(date_from);
        if (date_to) {
          const end = new Date(date_to);
          end.setHours(23, 59, 59, 999);
          whereClause.created_at[Op.lte] = end;
        }
      }

      // Search Query
      if (search && search.trim()) {
        const q = `%${search.trim()}%`;
        whereClause[Op.or] = [
          { id: { [Op.iLike]: q } },
          { order_number: { [Op.iLike]: q } },
          { customer_name: { [Op.iLike]: q } },
          { customer_phone: { [Op.iLike]: q } },
          { customer_email: { [Op.iLike]: q } },
          { city: { [Op.iLike]: q } },
          { governorate: { [Op.iLike]: q } },
        ];
      }

      const offset = (Number(page) - 1) * Number(limit);
      const { count, rows } = await Order.findAndCountAll({
        where: whereClause,
        include: [
          {
            model: OrderItem,
            as: 'items',
            include: [
              {
                model: Product,
                as: 'product',
                attributes: ['id', 'name_ar', 'name_en', 'slug', 'sku'],
              },
            ],
          },
          { model: OrderTrackingLog, as: 'tracking_logs', order: [['created_at', 'DESC']] },
        ],
        order: [['created_at', 'DESC']],
        limit: Number(limit),
        offset,
        distinct: true,
      });

      // Compute Status Counter Badges across all orders
      const allOrders = await Order.findAll({
        attributes: ['order_status', 'created_at'],
      });

      const statusCounts = {
        all: allOrders.length,
        new: 0,
        pending: 0,
        processing: 0,
        shipped: 0,
        delivered: 0,
        returned: 0,
        cancelled: 0,
      };

      allOrders.forEach((o) => {
        const st = o.order_status;
        if (st === 'new') statusCounts.new++;
        else if (st === 'confirmed') statusCounts.pending++;
        else if (st === 'processing') statusCounts.processing++;
        else if (st === 'shipped') statusCounts.shipped++;
        else if (st === 'delivered') statusCounts.delivered++;
        else if (
          st === 'return_requested' ||
          st === 'return_approved' ||
          st === 'return_received' ||
          st === 'returned_to_warehouse' ||
          st === 'refunded'
        ) {
          statusCounts.returned++;
        }
        else if (st === 'cancelled') statusCounts.cancelled++;
      });

      return res.status(200).json({
        success: true,
        count,
        total_pages: Math.ceil(count / limit),
        status_counts: statusCounts,
        data: rows,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: Transition Order Status (with Shipping Fee confirmation & Customer Email Receipt)
   * PATCH /api/v1/orders/:id/status
   */
  static async updateOrderStatus(req, res, next) {
    try {
      const { id } = req.params;
      const {
        status,
        shipping_fee,
        courier_name,
        tracking_waybill,
        cancellation_reason,
        internal_note,
        customer_note,
        customer_email,
        order_report,
      } = req.body;

      // Require shipping_fee when moving to confirmed (hold), processing, shipped, or delivered
      const statusesRequiringShipping = ['confirmed', 'processing', 'shipped', 'delivered'];
      if (statusesRequiringShipping.includes(status)) {
        if (shipping_fee === undefined || shipping_fee === null || String(shipping_fee).trim() === '' || isNaN(Number(shipping_fee)) || Number(shipping_fee) < 0) {
          return res.status(400).json({
            success: false,
            message: 'يرجى إدخال قيمة مصاريف الشحن أولاً قبل نقل حالة الطلب',
          });
        }
      }

      const shipNoteText =
        shipping_fee !== undefined && shipping_fee !== null && String(shipping_fee).trim() !== ''
          ? `مصاريف الشحن المعتمدة: ${Number(shipping_fee).toLocaleString()} ج.م`
          : '';
      const combinedNoteAr = [customer_note || internal_note || '', shipNoteText]
        .filter(Boolean)
        .join(' — ');

      const updated = await OrderLifecycleService.transitionStatus(id, status, req.user || null, {
        shipping_fee,
        courier_name,
        tracking_waybill,
        cancellation_reason,
        customer_email,
        order_report,
        notes_ar: combinedNoteAr || undefined,
        internal_erp_note: internal_note || customer_note || shipNoteText || null,
      });

      // Fetch full order with items to send complete itemized receipt email
      const fullOrder = await Order.findByPk(updated.id, {
        include: [
          {
            model: OrderItem,
            as: 'items',
            include: [{ model: Product, as: 'product', attributes: ['id', 'name_ar', 'name_en', 'sku'] }],
          },
        ],
      });

      let emailResult = { success: false, skipped: true };
      if (fullOrder && fullOrder.customer_email) {
        emailResult = await EmailService.sendOrderStatusUpdateEmail(
          fullOrder,
          fullOrder.items || [],
          status,
          { customer_note: customer_note || order_report || '' }
        );
      }

      return res.status(200).json({
        success: true,
        email_sent: Boolean(emailResult?.success),
        message: emailResult?.success
          ? 'تم تحديث حالة الطلب ومصاريف الشحن وإرسال إيصال البريد الإلكتروني للعميل بنجاح'
          : 'تم تحديث حالة الطلب ومصاريف الشحن بنجاح',
        data: fullOrder || updated,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: Add Internal Comment / Note / Report
   * POST /api/v1/orders/:id/comment
   */
  static async addComment(req, res, next) {
    try {
      const { id } = req.params;
      const { comment, save_as_report } = req.body;

      if (!comment || !comment.trim()) {
        return res.status(400).json({ success: false, message: 'نص التعليق مطلوب' });
      }

      const trimmedId = String(id || '').trim();
      const order = await Order.findOne({
        where: {
          [Op.or]: [
            { id: { [Op.iLike]: trimmedId } },
            { order_number: { [Op.iLike]: trimmedId } },
          ],
        },
      });
      if (!order) {
        return res.status(404).json({ success: false, message: 'الطلب غير موجود' });
      }

      if (save_as_report !== false) {
        order.order_report = comment.trim();
        await order.save();
      }

      const log = await OrderTrackingLog.create({
        order_id: order.id,
        from_status: order.order_status,
        to_status: order.order_status,
        title_ar: 'ملاحظة / تقرير إداري',
        title_en: 'Internal Admin Note',
        notes_ar: comment.trim(),
        notes_en: comment.trim(),
        internal_erp_note: comment.trim(),
        updated_by: req.user ? req.user.id : null,
      });

      return res.status(201).json({
        success: true,
        message: 'تم حفظ التعليق والتقرير بنجاح',
        data: log,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: Full Order Update (Payment, Shipping Fee, Address, Items Add/Edit/Remove)
   * PATCH /api/v1/orders/:id/admin-update
   */
  static async adminUpdateOrder(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { id } = req.params;
      const trimmedId = String(id || '').trim();

      const order = await Order.findOne({
        where: {
          [Op.or]: [
            { id: { [Op.iLike]: trimmedId } },
            { order_number: { [Op.iLike]: trimmedId } },
          ],
        },
        include: [{ model: OrderItem, as: 'items' }],
        transaction: t,
      });

      if (!order) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'الطلب غير موجود' });
      }

      const {
        payment_status,
        payment_method,
        shipping_fee,
        discount_amount,
        order_report,
        server_message,
        courier_name,
        tracking_waybill,
        customer_name,
        customer_phone,
        customer_phone_2,
        customer_email,
        governorate,
        city,
        street_address,
        landmark,
        order_notes,
        item_action, // 'add' | 'update' | 'remove'
        order_item_id,
        product_id,
        quantity,
        unit_price,
      } = req.body;

      const isPreShip = ['new', 'confirmed', 'processing'].includes(order.order_status);
      let logNoteAr = null;

      // 1. Handle Item Mutations (Add / Update / Remove)
      if (item_action === 'add' && product_id) {
        const addQty = Math.max(1, Number(quantity) || 1);
        const product = await Product.findByPk(product_id, { transaction: t, lock: t.LOCK.UPDATE });
        if (!product) {
          await t.rollback();
          return res.status(404).json({ success: false, message: 'المنتج المطلوب إضافته غير موجود' });
        }

        if (isPreShip) {
          const ats = (product.stock_quantity || 0) - (product.reserved_stock || 0);
          if (ats < addQty) {
            await t.rollback();
            return res.status(400).json({
              success: false,
              message: `المخزون المتاح للمنتج (${product.name_ar}) غير كافٍ. المتاح: ${ats}`,
            });
          }
          await product.increment('reserved_stock', { by: addQty, transaction: t });
        }

        const effectivePrice =
          unit_price !== undefined && unit_price !== ''
            ? Number(unit_price)
            : product.sale_price
            ? Number(product.sale_price)
            : Number(product.original_price);

        const existingLine = order.items.find(
          (it) => it.item_type === 'product' && !it.bundle_id && String(it.product_id) === String(product.id)
        );

        if (existingLine) {
          existingLine.quantity = Number(existingLine.quantity) + addQty;
          existingLine.unit_price = effectivePrice;
          existingLine.total_price = Number(existingLine.quantity) * effectivePrice;
          await existingLine.save({ transaction: t });
        } else {
          await OrderItem.create(
            {
              order_id: order.id,
              item_type: 'product',
              product_id: product.id,
              bundle_id: null,
              item_name_snapshot_ar: product.name_ar,
              item_name_snapshot_en: product.name_en,
              sku_snapshot: product.sku,
              unit_cost_snapshot: Number(product.cost_price) || 0,
              unit_price: effectivePrice,
              quantity: addQty,
              total_price: effectivePrice * addQty,
            },
            { transaction: t }
          );
        }
        logNoteAr = `تمت إضافة المنتج (${product.name_ar}) بعدد ${addQty} للطلب.`;
      } else if (item_action === 'update' && order_item_id) {
        const targetItem = order.items.find((it) => String(it.id) === String(order_item_id));
        if (!targetItem) {
          await t.rollback();
          return res.status(404).json({ success: false, message: 'بند المنتج غير موجود في الطلب' });
        }

        const newQty = Math.max(1, Number(quantity) || targetItem.quantity);
        const newPrice =
          unit_price !== undefined && unit_price !== '' ? Number(unit_price) : Number(targetItem.unit_price);
        const qtyDiff = newQty - Number(targetItem.quantity);

        if (qtyDiff !== 0 && isPreShip && targetItem.product_id) {
          const product = await Product.findByPk(targetItem.product_id, { transaction: t, lock: t.LOCK.UPDATE });
          if (product) {
            if (qtyDiff > 0) {
              const ats = (product.stock_quantity || 0) - (product.reserved_stock || 0);
              if (ats < qtyDiff) {
                await t.rollback();
                return res.status(400).json({
                  success: false,
                  message: `المخزون المتاح غير كافٍ لزيادة الكمية. المتاح الإضافي: ${ats}`,
                });
              }
              await product.increment('reserved_stock', { by: qtyDiff, transaction: t });
            } else {
              await product.decrement('reserved_stock', { by: Math.min(product.reserved_stock || 0, Math.abs(qtyDiff)), transaction: t });
            }
          }
        }

        targetItem.quantity = newQty;
        targetItem.unit_price = newPrice;
        targetItem.total_price = newQty * newPrice;
        await targetItem.save({ transaction: t });
        logNoteAr = `تم تعديل بند (${targetItem.item_name_snapshot_ar}) إلى الكمية ${newQty} بسعر ${newPrice} ج.م.`;
      } else if (item_action === 'remove' && order_item_id) {
        if (order.items.length <= 1) {
          await t.rollback();
          return res.status(400).json({
            success: false,
            message: 'لا يمكن إزالة المنتج الوحيد في الطلب؛ يمكنك إلغاء الطلب بدلاً من ذلك أو إضافة منتج آخر أولاً.',
          });
        }
        const targetItem = order.items.find((it) => String(it.id) === String(order_item_id));
        if (!targetItem) {
          await t.rollback();
          return res.status(404).json({ success: false, message: 'بند المنتج غير موجود في الطلب' });
        }

        if (isPreShip && targetItem.product_id) {
          const product = await Product.findByPk(targetItem.product_id, { transaction: t, lock: t.LOCK.UPDATE });
          if (product) {
            await product.decrement('reserved_stock', {
              by: Math.min(product.reserved_stock || 0, Number(targetItem.quantity)),
              transaction: t,
            });
          }
        }

        const removedName = targetItem.item_name_snapshot_ar;
        await targetItem.destroy({ transaction: t });
        logNoteAr = `تمت إزالة المنتج (${removedName}) من الطلب.`;
      }

      // 2. Update Direct Order Fields
      if (payment_status) order.payment_status = payment_status;
      if (payment_method) order.payment_method = payment_method;
      if (shipping_fee !== undefined && shipping_fee !== '') order.shipping_fee = Math.max(0, Number(shipping_fee) || 0);
      if (discount_amount !== undefined && discount_amount !== '') order.discount_amount = Math.max(0, Number(discount_amount) || 0);
      if (order_report !== undefined) order.order_report = order_report ? String(order_report).trim() : null;
      if (server_message !== undefined) order.server_message = server_message ? String(server_message).trim() : null;
      if (courier_name !== undefined) order.courier_name = courier_name ? String(courier_name).trim() : null;
      if (tracking_waybill !== undefined) order.tracking_waybill = tracking_waybill ? String(tracking_waybill).trim() : null;
      if (customer_name && customer_name.trim()) order.customer_name = customer_name.trim();
      if (customer_phone && customer_phone.trim()) order.customer_phone = customer_phone.trim();
      if (customer_phone_2 !== undefined) order.customer_phone_2 = customer_phone_2 ? customer_phone_2.trim() : null;
      if (customer_email !== undefined) order.customer_email = customer_email ? customer_email.trim() : null;
      if (governorate && governorate.trim()) order.governorate = governorate.trim();
      if (city && city.trim()) order.city = city.trim();
      if (street_address && street_address.trim()) order.street_address = street_address.trim();
      if (landmark !== undefined) order.landmark = landmark ? landmark.trim() : null;
      if (order_notes !== undefined) order.order_notes = order_notes;

      // 3. Recompute Totals from Fresh Items
      const refreshedItems = await OrderItem.findAll({ where: { order_id: order.id }, transaction: t });
      let recomputedSubtotal = 0;
      let recomputedCost = 0;
      for (const it of refreshedItems) {
        recomputedSubtotal += Number(it.total_price || Number(it.unit_price) * Number(it.quantity));
        recomputedCost += Number(it.unit_cost_snapshot || 0) * Number(it.quantity);
      }

      order.subtotal = recomputedSubtotal;
      order.total_cost = recomputedCost;
      order.total_amount = Math.max(
        0,
        recomputedSubtotal - Number(order.discount_amount || 0) + Number(order.shipping_fee || 0)
      );

      await order.save({ transaction: t });

      await OrderTrackingLog.create(
        {
          order_id: order.id,
          from_status: order.order_status,
          to_status: order.order_status,
          title_ar: item_action ? 'تعديل منتجات الطلب' : 'تحديث بيانات الدفع والشحن',
          title_en: 'Admin Order Update',
          notes_ar:
            logNoteAr ||
            `تم تحديث بيانات الطلب (الشحن: ${Number(order.shipping_fee).toLocaleString()} ج.م | حالة الدفع: ${order.payment_status}).`,
          notes_en: 'Order updated by admin.',
          internal_erp_note: 'Admin order update',
          updated_by: req.user ? req.user.id : null,
        },
        { transaction: t }
      );

      await t.commit();

      return res.status(200).json({
        success: true,
        message: 'تم تحديث تفاصيل الطلب بنجاح',
        data: order,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Initiate RMA Return
   * POST /api/v1/orders/:id/rma
   */
  static async createRMA(req, res, next) {
    try {
      const { id } = req.params;
      const { return_reason, refund_method, items } = req.body; // items: [{ order_item_id, product_id, quantity }]

      const order = await Order.findByPk(id, { include: [{ model: OrderItem, as: 'items' }] });
      if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

      if (order.order_status !== 'delivered') {
        return res.status(400).json({ success: false, message: 'Returns can only be requested for delivered orders' });
      }

      // Check 14-day return window
      const deliveredAt = new Date(order.delivered_at || order.updated_at);
      const diffDays = (new Date() - deliveredAt) / (1000 * 60 * 60 * 24);
      if (diffDays > 14) {
        return res.status(400).json({ success: false, message: 'Return window (14 days) has expired' });
      }

      let totalRefund = 0;
      for (const it of items) {
        const orderItem = order.items.find((oi) => oi.id === it.order_item_id);
        if (orderItem) {
          totalRefund += Number(orderItem.unit_price) * Number(it.quantity);
        }
      }

      const rmaNumber = `RMA-${Date.now().toString().slice(-4)}${crypto.randomInt(10, 99)}`;

      const rma = await OrderReturn.create({
        rma_number: rmaNumber,
        order_id: order.id,
        status: 'requested',
        return_reason,
        refund_method: refund_method || 'instapay',
        refund_amount: totalRefund,
      });

      for (const it of items) {
        await OrderReturnItem.create({
          rma_id: rma.id,
          order_item_id: it.order_item_id,
          product_id: it.product_id,
          quantity_returned: it.quantity,
          item_condition: 'sealed',
          restock_action: 'restock_available',
        });
      }

      await OrderLifecycleService.transitionStatus(order.id, 'return_requested', req.user || null);

      return res.status(201).json({
        success: true,
        message: 'RMA Return request submitted successfully',
        data: rma,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = OrderController;
