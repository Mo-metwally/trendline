const crypto = require('crypto');
const { Op } = require('sequelize');
const { sequelize, Order, OrderItem, OrderTrackingLog, Product, Bundle, BundleItem, InventoryTransaction, FinancialTransaction, OrderReturn, OrderReturnItem, Coupon } = require('../models');
const { generateOrderId } = require('../utils/idGenerator');

/**
 * End-to-End ERP Order Lifecycle & Inventory State Machine
 * Executes all state transitions inside ACID database transactions with immutable audit logs.
 */
class OrderLifecycleService {
  /**
   * Status transitions dictionary with bilingual titles and descriptions
   */
  static STATUS_DEFINITIONS = {
    new: {
      title_ar: 'تم استلام الطلب',
      title_en: 'Order Received',
      desc_ar: 'تم استلام طلبكم بنجاح وجارٍ مراجعته وتأكيده مع العميل.',
      desc_en: 'Your order has been received and is pending sales verification.',
    },
    confirmed: {
      title_ar: 'تم تأكيد الطلب',
      title_en: 'Order Confirmed',
      desc_ar: 'تم تأكيد الطلب مع العميل هاتفياً وهو جاهز للتجهيز في المستودع.',
      desc_en: 'Order has been verified via phone and forwarded to the warehouse.',
    },
    processing: {
      title_ar: 'جارٍ التجهيز والتغليف',
      title_en: 'Processing & Packing',
      desc_ar: 'فريق المستودع يقوم بتجهيز وتغليف المنتجات للشحن.',
      desc_en: 'Warehouse team is picking and securely packing your items.',
    },
    shipped: {
      title_ar: 'تم تسليم الشحنة لشركة التوصيل',
      title_en: 'Shipped with Courier',
      desc_ar: 'تم شحن طلبكم بنجاح ومع المندوب للتوصيل.',
      desc_en: 'Your package is on its way with the courier.',
    },
    delivered: {
      title_ar: 'تم التوصيل بنجاح',
      title_en: 'Delivered',
      desc_ar: 'تم تسليم الطلب للعميل واستلام القيمة بنجاح.',
      desc_en: 'Order has been successfully delivered.',
    },
    delivery_failed: {
      title_ar: 'تعذر التوصيل',
      title_en: 'Delivery Failed',
      desc_ar: 'تعذر على شركة الشحن الوصول للعميل.',
      desc_en: 'Courier was unable to reach the recipient.',
    },
    returned_to_warehouse: {
      title_ar: 'عادت الشحنة للمستودع',
      title_en: 'Returned to Warehouse',
      desc_ar: 'تم استلام الشحنة المرتجعة وإعادة المنتجات للمخزون المتاح.',
      desc_en: 'Failed shipment returned to warehouse and physical stock restored.',
    },
    cancelled: {
      title_ar: 'تم إلغاء الطلب',
      title_en: 'Order Cancelled',
      desc_ar: 'تم إلغاء الطلب وتحرير المخزون المحجوز.',
      desc_en: 'Order cancelled and reserved stock released.',
    },
    return_requested: {
      title_ar: 'طلب إرجاع (RMA)',
      title_en: 'Return Requested',
      desc_ar: 'طلب العميل إرجاع منتج ضمن فترة الإرجاع المسموحة.',
      desc_en: 'Customer requested a product return within the return window.',
    },
    return_approved: {
      title_ar: 'تمت الموافقة على الإرجاع',
      title_en: 'Return Approved',
      desc_ar: 'تمت الموافقة على طلب الإرجاع وجارٍ انتظار استلام الشحنة.',
      desc_en: 'Return authorized; waiting for package to arrive at warehouse.',
    },
    return_received: {
      title_ar: 'تم استلام المرتجع وفحصه',
      title_en: 'Return Inspected in Warehouse',
      desc_ar: 'تم فحص القطع المرتجعة وتوجيه المخزون حسب الفحص الفني.',
      desc_en: 'Items received and inspected by QC team.',
    },
    refunded: {
      title_ar: 'تم رد المبلغ',
      title_en: 'Refunded',
      desc_ar: 'تم تحويل المبلغ للعميل وتسجيل حركة الاسترداد المالي.',
      desc_en: 'Financial refund completed and recorded in accounting ledger.',
    },
  };

  /**
   * Place a New Guest Order (ACID Transaction)
   * 1. Checks and locks product rows.
   * 2. Reserves stock.
   * 3. Creates order, line items, initial tracking log, and inventory transaction.
   */
  static async createOrder(orderData, itemsData) {
    const t = await sequelize.transaction();
    try {
      // 1. Validate stock and lock rows for update
      for (const item of itemsData) {
        if (item.item_type === 'product') {
          const product = await Product.findByPk(item.product_id, {
            transaction: t,
            lock: t.LOCK.UPDATE,
          });

          if (!product) {
            throw new Error(`Product #${item.product_id} not found`);
          }

          const ats = (product.stock_quantity || 0) - (product.reserved_stock || 0);
          if (ats < item.quantity) {
            throw new Error(`Insufficient stock for ${product.name_ar} (${product.name_en}). Available: ${ats}, Requested: ${item.quantity}`);
          }

          // Reserve stock
          await product.increment('reserved_stock', { by: item.quantity, transaction: t });

          // Log reservation
          await InventoryTransaction.create({
            product_id: product.id,
            transaction_type: 'RESERVE',
            quantity_change: item.quantity,
            stock_before: product.stock_quantity,
            stock_after: product.stock_quantity,
            reference_type: 'order',
            notes: `Reserved for new order`,
          }, { transaction: t });

        } else if (item.item_type === 'bundle') {
          const bundle = await Bundle.findByPk(item.bundle_id, {
            include: [{ model: BundleItem, as: 'items', include: [{ model: Product, as: 'product' }] }],
            transaction: t,
          });

          if (!bundle) {
            throw new Error(`Bundle #${item.bundle_id} not found`);
          }

          for (const bItem of bundle.items) {
            const product = await Product.findByPk(bItem.product_id, {
              transaction: t,
              lock: t.LOCK.UPDATE,
            });

            const totalNeeded = bItem.quantity * item.quantity;
            const ats = (product.stock_quantity || 0) - (product.reserved_stock || 0);

            if (ats < totalNeeded) {
              throw new Error(`Insufficient bundle component stock for ${product.name_ar}. Available: ${ats}, Required: ${totalNeeded}`);
            }

            await product.increment('reserved_stock', { by: totalNeeded, transaction: t });

            await InventoryTransaction.create({
              product_id: product.id,
              transaction_type: 'RESERVE',
              quantity_change: totalNeeded,
              stock_before: product.stock_quantity,
              stock_after: product.stock_quantity,
              reference_type: 'order',
              notes: `Reserved component for bundle #${bundle.id}`,
            }, { transaction: t });
          }
        }
      }

      // 2. Insert Order with 6-character JWT-derived ID
      const generatedOrderId = orderData.id || await generateOrderId({ Order }, t);
      const newOrder = await Order.create({
        ...orderData,
        id: generatedOrderId,
        order_number: orderData.order_number || generatedOrderId,
      }, { transaction: t });

      // 3. Insert Order Items
      const createdItems = [];
      for (const item of itemsData) {
        const orderItem = await OrderItem.create({
          ...item,
          order_id: newOrder.id,
        }, { transaction: t });
        createdItems.push(orderItem);
      }

      // Update reference_id on transactions created above
      await InventoryTransaction.update(
        { reference_id: newOrder.id },
        {
          where: {
            reference_type: 'order',
            reference_id: null,
          },
          transaction: t,
        }
      );

      // 4. Initial Tracking Log
      const initialStatus = this.STATUS_DEFINITIONS.new;
      await OrderTrackingLog.create({
        order_id: newOrder.id,
        from_status: null,
        to_status: 'new',
        title_ar: initialStatus.title_ar,
        title_en: initialStatus.title_en,
        notes_ar: initialStatus.desc_ar,
        notes_en: initialStatus.desc_en,
        internal_erp_note: 'Order created via storefront guest checkout.',
      }, { transaction: t });

      await t.commit();
      return { order: newOrder, items: createdItems };
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  /**
   * Transition Order Status with ERP Ledger & Stock Updates
   */
  static async transitionStatus(orderId, newStatus, adminUser = null, extraData = {}) {
    const t = await sequelize.transaction();
    try {
      const cleanOrderId = String(orderId || '').trim();
      const order = await Order.findOne({
        where: {
          [Op.or]: [
            { id: { [Op.iLike]: cleanOrderId } },
            { order_number: { [Op.iLike]: cleanOrderId } },
          ],
        },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!order) {
        throw new Error(`Order #${orderId} not found`);
      }

      const items = await OrderItem.findAll({
        where: { order_id: order.id },
        transaction: t,
      });
      order.items = items;

      const currentStatus = order.order_status;

      // Apply shipping_fee & customer_email updates if supplied during status transition
      let shippingWasUpdated = false;
      if (extraData.shipping_fee !== undefined && extraData.shipping_fee !== null && extraData.shipping_fee !== '') {
        const parsedShip = Math.max(0, Number(extraData.shipping_fee) || 0);
        order.shipping_fee = parsedShip;
        order.total_amount = Math.max(
          0,
          Number(order.subtotal || 0) - Number(order.discount_amount || 0) + parsedShip
        );
        shippingWasUpdated = true;
      }

      if (extraData.customer_email && String(extraData.customer_email).trim()) {
        order.customer_email = String(extraData.customer_email).trim().toLowerCase();
      }

      if (extraData.order_report && String(extraData.order_report).trim()) {
        order.order_report = String(extraData.order_report).trim();
      }

      if (currentStatus === newStatus) {
        if (shippingWasUpdated || extraData.customer_email || extraData.order_report) {
          await order.save({ transaction: t });
        }
        await t.commit();
        return order;
      }

      // --- LOGIC RULES FOR TRANSITIONS ---

      // A. SHIPPED: Physical deduction from warehouse
      if (newStatus === 'shipped') {
        if (!['new', 'confirmed', 'processing'].includes(currentStatus)) {
          throw new Error(`Order must be 'new', 'confirmed' or 'processing' before dispatching as 'shipped'. Current: ${currentStatus}`);
        }

        for (const item of order.items) {
          if (item.item_type === 'product' && item.product_id) {
            const product = await Product.findByPk(item.product_id, { transaction: t, lock: t.LOCK.UPDATE });
            const beforeStock = product.stock_quantity;
            const qty = item.quantity;

            // Deduct both physical and reserved
            await product.decrement('stock_quantity', { by: qty, transaction: t });
            await product.decrement('reserved_stock', { by: qty, transaction: t });

            await InventoryTransaction.create({
              product_id: product.id,
              transaction_type: 'SALE_DEDUCTION',
              quantity_change: -qty,
              stock_before: beforeStock,
              stock_after: beforeStock - qty,
              reference_type: 'order',
              reference_id: order.id,
              performed_by: adminUser ? adminUser.id : null,
              notes: `Order #${order.order_number} dispatched to courier`,
            }, { transaction: t });

          } else if (item.item_type === 'bundle' && item.bundle_id) {
            const bundle = await Bundle.findByPk(item.bundle_id, {
              include: [{ model: BundleItem, as: 'items' }],
              transaction: t,
            });

            for (const bItem of bundle.items) {
              const product = await Product.findByPk(bItem.product_id, { transaction: t, lock: t.LOCK.UPDATE });
              const beforeStock = product.stock_quantity;
              const totalQty = bItem.quantity * item.quantity;

              await product.decrement('stock_quantity', { by: totalQty, transaction: t });
              await product.decrement('reserved_stock', { by: totalQty, transaction: t });

              await InventoryTransaction.create({
                product_id: product.id,
                transaction_type: 'SALE_DEDUCTION',
                quantity_change: -totalQty,
                stock_before: beforeStock,
                stock_after: beforeStock - totalQty,
                reference_type: 'order',
                reference_id: order.id,
                performed_by: adminUser ? adminUser.id : null,
                notes: `Bundle item dispatched in order #${order.order_number}`,
              }, { transaction: t });
            }
          }
        }

        order.shipped_at = new Date();
        if (extraData.courier_name) order.courier_name = extraData.courier_name;
        if (extraData.tracking_waybill) order.tracking_waybill = extraData.tracking_waybill;
      }

      // B. DELIVERED: Financial recognition
      if (newStatus === 'delivered') {
        order.delivered_at = new Date();
        order.payment_status = 'paid';

        // Record Inflow in ERP Financial Ledger
        const existingFin = await FinancialTransaction.findOne({
          where: { order_id: order.id, type: 'order_revenue' },
          transaction: t,
        });

        if (!existingFin) {
          const transNum = `REV-${Date.now()}-${order.id}`;
          await FinancialTransaction.create({
            transaction_number: transNum,
            order_id: order.id,
            type: 'order_revenue',
            direction: 'INFLOW',
            amount: order.total_amount,
            payment_channel: order.payment_method === 'cod' ? 'cod_cash' : 'online_gateway',
            gateway_reference: order.tracking_waybill || null,
            recorded_by: adminUser ? adminUser.id : null,
          }, { transaction: t });
        }
      }

      // C. CANCELLED: Release reservations or refund
      if (newStatus === 'cancelled') {
        if (!['new', 'confirmed', 'processing'].includes(currentStatus)) {
          throw new Error(`Cannot cancel order in status '${currentStatus}'. Must be before shipping.`);
        }

        for (const item of order.items) {
          if (item.item_type === 'product' && item.product_id) {
            const product = await Product.findByPk(item.product_id, { transaction: t, lock: t.LOCK.UPDATE });
            await product.decrement('reserved_stock', { by: item.quantity, transaction: t });

            await InventoryTransaction.create({
              product_id: product.id,
              transaction_type: 'RELEASE_RESERVATION',
              quantity_change: -item.quantity,
              stock_before: product.stock_quantity,
              stock_after: product.stock_quantity,
              reference_type: 'order',
              reference_id: order.id,
              performed_by: adminUser ? adminUser.id : null,
              notes: `Order #${order.order_number} cancelled`,
            }, { transaction: t });
          } else if (item.item_type === 'bundle' && item.bundle_id) {
            const bundle = await Bundle.findByPk(item.bundle_id, {
              include: [{ model: BundleItem, as: 'items' }],
              transaction: t,
            });

            for (const bItem of bundle.items) {
              const product = await Product.findByPk(bItem.product_id, { transaction: t, lock: t.LOCK.UPDATE });
              const totalQty = bItem.quantity * item.quantity;
              await product.decrement('reserved_stock', { by: totalQty, transaction: t });

              await InventoryTransaction.create({
                product_id: product.id,
                transaction_type: 'RELEASE_RESERVATION',
                quantity_change: -totalQty,
                stock_before: product.stock_quantity,
                stock_after: product.stock_quantity,
                reference_type: 'order',
                reference_id: order.id,
                performed_by: adminUser ? adminUser.id : null,
                notes: `Bundle reservation released on cancellation`,
              }, { transaction: t });
            }
          }
        }

        order.cancelled_at = new Date();
        if (extraData.cancellation_reason) {
          order.cancellation_reason = extraData.cancellation_reason;
        }

        // Restore coupon usage slot if order used a coupon
        if (order.coupon_code && Coupon) {
          const usedCoupon = await Coupon.findOne({
            where: { code: { [Op.iLike]: String(order.coupon_code).trim() } },
            transaction: t,
          });
          if (usedCoupon && Number(usedCoupon.used_count || 0) > 0) {
            await usedCoupon.decrement('used_count', { by: 1, transaction: t });
          }
        }

        // If online payment was already captured, log refund
        if (order.payment_status === 'paid') {
          order.payment_status = 'refunded';
          await FinancialTransaction.create({
            transaction_number: `REF-${Date.now()}-${order.id}`,
            order_id: order.id,
            type: 'customer_refund',
            direction: 'OUTFLOW',
            amount: order.total_amount,
            payment_channel: order.payment_method,
            notes: 'Cancellation refund',
            recorded_by: adminUser ? adminUser.id : null,
          }, { transaction: t });
        }
      }

      // D. RETURNED_TO_WAREHOUSE: Restock physical stock (if shipped) or release reservation (if unshipped)
      if (newStatus === 'returned_to_warehouse') {
        const wasDispatched = Boolean(order.shipped_at || ['shipped', 'delivered', 'delivery_failed'].includes(currentStatus));
        for (const item of order.items) {
          if (item.item_type === 'product' && item.product_id) {
            const product = await Product.findByPk(item.product_id, { transaction: t, lock: t.LOCK.UPDATE });
            const beforeStock = product.stock_quantity;
            if (wasDispatched) {
              await product.increment('stock_quantity', { by: item.quantity, transaction: t });
              await InventoryTransaction.create({
                product_id: product.id,
                transaction_type: 'FAILED_DELIVERY_RESTOCK',
                quantity_change: item.quantity,
                stock_before: beforeStock,
                stock_after: beforeStock + item.quantity,
                reference_type: 'order',
                reference_id: order.id,
                performed_by: adminUser ? adminUser.id : null,
                notes: `Package returned to warehouse; restocked`,
              }, { transaction: t });
            } else if ((product.reserved_stock || 0) > 0) {
              const releaseQty = Math.min(product.reserved_stock || 0, item.quantity);
              if (releaseQty > 0) {
                await product.decrement('reserved_stock', { by: releaseQty, transaction: t });
                await InventoryTransaction.create({
                  product_id: product.id,
                  transaction_type: 'RELEASE_RESERVATION',
                  quantity_change: -releaseQty,
                  stock_before: beforeStock,
                  stock_after: beforeStock,
                  reference_type: 'order',
                  reference_id: order.id,
                  performed_by: adminUser ? adminUser.id : null,
                  notes: `Unshipped order moved to returned; reservation released`,
                }, { transaction: t });
              }
            }
          }
        }
      }

      // D2. RETURN_REQUESTED / RETURNED_TO_WAREHOUSE: Auto-create OrderReturn (RMA) if not exists
      if (newStatus === 'return_requested' || newStatus === 'returned_to_warehouse') {
        const existingRma = await OrderReturn.findOne({
          where: { order_id: order.id },
          transaction: t,
        });

        if (!existingRma) {
          const returnableItems = [];
          let estimatedRefund = 0;

          for (const item of order.items || []) {
            if (item.item_type === 'product' && item.product_id) {
              const qty = Math.max(1, Number(item.quantity || 1));
              estimatedRefund += Number(item.unit_price || 0) * qty;
              returnableItems.push({
                order_item_id: item.id,
                product_id: item.product_id,
                quantity_returned: qty,
                item_condition: 'sealed',
                restock_action: 'restock_available',
              });
            }
          }

          if (estimatedRefund <= 0) {
            estimatedRefund = Number(order.total_amount || 0);
          }

          const rmaNum = `RMA-${Date.now().toString().slice(-4)}${crypto.randomInt(10, 99)}`;
          const newRma = await OrderReturn.create(
            {
              rma_number: rmaNum,
              order_id: order.id,
              status: newStatus === 'returned_to_warehouse' ? 'received_in_warehouse' : 'requested',
              return_reason:
                extraData.notes_ar ||
                extraData.internal_erp_note ||
                'تم تحويل الطلب إلى طلب مرتجع من لوحة التحكم',
              refund_method: order.payment_method === 'online_card' ? 'card_reversal' : 'instapay',
              refund_amount: Number(estimatedRefund.toFixed(2)),
              processed_by: adminUser ? adminUser.id : null,
            },
            { transaction: t }
          );

          for (const rItem of returnableItems) {
            await OrderReturnItem.create(
              {
                rma_id: newRma.id,
                ...rItem,
              },
              { transaction: t }
            );
          }
        }
      }

      // E. CONFIRMED
      if (newStatus === 'confirmed') {
        order.confirmed_at = new Date();
      }

      order.order_status = newStatus;
      await order.save({ transaction: t });

      // Create tracking log
      const statusDef = this.STATUS_DEFINITIONS[newStatus] || {
        title_ar: newStatus,
        title_en: newStatus,
        desc_ar: extraData.notes_ar || '',
        desc_en: extraData.notes_en || '',
      };

      await OrderTrackingLog.create({
        order_id: order.id,
        from_status: currentStatus,
        to_status: newStatus,
        title_ar: statusDef.title_ar,
        title_en: statusDef.title_en,
        notes_ar: extraData.notes_ar || statusDef.desc_ar,
        notes_en: extraData.notes_en || statusDef.desc_en,
        internal_erp_note: extraData.internal_erp_note || null,
        updated_by: adminUser ? adminUser.id : null,
      }, { transaction: t });

      await t.commit();
      order.items = items;
      return order;
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  /**
   * Process RMA Return Inspection & Restock (QC step)
   */
  static async processReturnInspection(rmaId, restockItems = [], adminUser = null, inspectionNotes = '') {
    const t = await sequelize.transaction();
    try {
      const rma = await OrderReturn.findByPk(rmaId, {
        include: [{ model: OrderReturnItem, as: 'items' }, { model: Order, as: 'order' }],
        transaction: t,
      });

      if (!rma) throw new Error(`RMA #${rmaId} not found`);

      // Prevent duplicate stock adjustments if RMA was already inspected or refunded
      const alreadyStockAdjusted = ['inspected', 'refunded'].includes(rma.status);
      const orderWasShipped = Boolean(
        rma.order?.shipped_at ||
          rma.order?.delivered_at ||
          ['shipped', 'delivered', 'return_received', 'returned_to_warehouse', 'refunded'].includes(
            rma.order?.order_status
          )
      );

      const itemsArray = Array.isArray(restockItems) ? restockItems : [];
      for (const itemConfig of itemsArray) {
        const rmaItem = rma.items.find((i) => String(i.id) === String(itemConfig.return_item_id));
        if (!rmaItem) continue;

        const product = await Product.findByPk(rmaItem.product_id, { transaction: t, lock: t.LOCK.UPDATE });
        const beforeStock = product ? product.stock_quantity : 0;

        if (!alreadyStockAdjusted && product) {
          if (!orderWasShipped && (product.reserved_stock || 0) > 0) {
            // Order was never shipped: release reserved_stock instead of inflating physical stock_quantity
            const releaseQty = Math.min(product.reserved_stock || 0, rmaItem.quantity_returned);
            if (releaseQty > 0) {
              await product.decrement('reserved_stock', { by: releaseQty, transaction: t });
            }
            if (itemConfig.restock_action === 'move_to_damaged') {
              await product.decrement('stock_quantity', { by: Math.min(beforeStock, rmaItem.quantity_returned), transaction: t });
              await product.increment('damaged_stock', { by: rmaItem.quantity_returned, transaction: t });
            }
            await InventoryTransaction.create({
              product_id: product.id,
              transaction_type: itemConfig.restock_action === 'move_to_damaged' ? 'RMA_DAMAGED' : 'RELEASE_RESERVATION',
              quantity_change: itemConfig.restock_action === 'move_to_damaged' ? -rmaItem.quantity_returned : 0,
              stock_before: beforeStock,
              stock_after: itemConfig.restock_action === 'move_to_damaged' ? Math.max(0, beforeStock - rmaItem.quantity_returned) : beforeStock,
              reference_type: 'rma',
              reference_id: rma.id,
              performed_by: adminUser ? adminUser.id : null,
              notes: `RMA inspection (unshipped order): ${itemConfig.restock_action}`,
            }, { transaction: t });
          } else if (itemConfig.restock_action === 'restock_available') {
            await product.increment('stock_quantity', { by: rmaItem.quantity_returned, transaction: t });
            await InventoryTransaction.create({
              product_id: product.id,
              transaction_type: 'RMA_RESTOCK',
              quantity_change: rmaItem.quantity_returned,
              stock_before: beforeStock,
              stock_after: beforeStock + rmaItem.quantity_returned,
              reference_type: 'rma',
              reference_id: rma.id,
              performed_by: adminUser ? adminUser.id : null,
              notes: `RMA inspection passed: Restocked to available`,
            }, { transaction: t });
          } else if (itemConfig.restock_action === 'move_to_damaged') {
            await product.increment('damaged_stock', { by: rmaItem.quantity_returned, transaction: t });
            await InventoryTransaction.create({
              product_id: product.id,
              transaction_type: 'RMA_DAMAGED',
              quantity_change: rmaItem.quantity_returned,
              stock_before: beforeStock,
              stock_after: beforeStock,
              reference_type: 'rma',
              reference_id: rma.id,
              performed_by: adminUser ? adminUser.id : null,
              notes: `RMA inspection defective: Moved to damaged stock`,
            }, { transaction: t });
          }
        }

        await rmaItem.update({
          item_condition: itemConfig.item_condition || rmaItem.item_condition,
          restock_action: itemConfig.restock_action,
        }, { transaction: t });

        if (rmaItem.order_item_id) {
          await OrderItem.update(
            { refunded_quantity: rmaItem.quantity_returned },
            { where: { id: rmaItem.order_item_id }, transaction: t }
          );
        }
      }

      await rma.update({
        status: 'inspected',
        processed_by: adminUser ? adminUser.id : null,
        admin_inspection_notes: inspectionNotes || rma.admin_inspection_notes || 'QC inspection completed.',
      }, { transaction: t });

      await t.commit();
      return rma;
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }
}

module.exports = OrderLifecycleService;
