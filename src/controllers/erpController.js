const { Op } = require('sequelize');
const {
  sequelize,
  InventoryTransaction,
  Supplier,
  PurchaseOrder,
  PurchaseOrderItem,
  Product,
  ProductImage,
  Category,
  Brand,
  Bundle,
  Service,
  Order,
  OrderItem,
  OrderReturn,
  Coupon,
  ProductReview,
  ContactMessage,
  NewsletterSubscriber,
  FinancialTransaction,
  AdminUser,
} = require('../models');
const OrderLifecycleService = require('../services/orderLifecycleService');

class ErpController {
  // =================== INVENTORY & WMS ===================

  /**
   * Get Inventory Transactions Ledger (Audit Log)
   * GET /api/v1/erp/inventory/ledger
   */
  static async getInventoryLedger(req, res, next) {
    try {
      const { product_id, transaction_type, page = 1, limit = 50 } = req.query;
      const whereClause = {};

      if (product_id) whereClause.product_id = product_id;
      if (transaction_type) whereClause.transaction_type = transaction_type;

      const offset = (Number(page) - 1) * Number(limit);
      const { count, rows } = await InventoryTransaction.findAndCountAll({
        where: whereClause,
        include: [
          { model: Product, as: 'product', attributes: ['id', 'name_ar', 'name_en', 'sku'] },
          { model: AdminUser, as: 'performed_by_admin', attributes: ['id', 'full_name', 'email'] },
        ],
        order: [['created_at', 'DESC']],
        limit: Number(limit),
        offset,
      });

      return res.status(200).json({
        success: true,
        count,
        total_pages: Math.ceil(count / limit),
        data: rows,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Manual Stock Adjustment (WMS)
   * POST /api/v1/erp/inventory/adjust
   */
  static async adjustStock(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { product_id, quantity_change, target_bucket = 'on_hand', notes } = req.body;

      if (!product_id || quantity_change === undefined || !notes) {
        return res.status(400).json({
          success: false,
          message: 'Product ID, quantity_change (positive/negative), and audit notes are required',
        });
      }

      const product = await Product.findByPk(product_id, { transaction: t, lock: t.LOCK.UPDATE });
      if (!product) {
        return res.status(404).json({ success: false, message: 'Product not found' });
      }

      const change = Number(quantity_change);
      const beforeStock = product.stock_quantity;

      if (target_bucket === 'on_hand') {
        const afterStock = beforeStock + change;
        if (afterStock < 0) {
          return res.status(400).json({ success: false, message: 'Adjustment would result in negative stock' });
        }
        await product.update({ stock_quantity: afterStock }, { transaction: t });

        await InventoryTransaction.create({
          product_id: product.id,
          transaction_type: 'MANUAL_ADJUSTMENT',
          quantity_change: change,
          stock_before: beforeStock,
          stock_after: afterStock,
          reference_type: 'manual',
          notes: notes.trim(),
          performed_by: req.user.id,
        }, { transaction: t });
      } else if (target_bucket === 'damaged') {
        await product.increment('damaged_stock', { by: change, transaction: t });
      }

      await t.commit();
      return res.status(200).json({
        success: true,
        message: 'Stock adjusted successfully and logged in ledger',
        data: {
          product_id: product.id,
          sku: product.sku,
          stock_quantity: product.stock_quantity,
          damaged_stock: product.damaged_stock,
        },
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  // =================== SUPPLIERS & PURCHASE ORDERS ===================

  static async getSuppliers(req, res, next) {
    try {
      const suppliers = await Supplier.findAll({ order: [['company_name', 'ASC']] });
      return res.status(200).json({ success: true, count: suppliers.length, data: suppliers });
    } catch (error) {
      next(error);
    }
  }

  static async createSupplier(req, res, next) {
    try {
      const supplier = await Supplier.create(req.body);
      return res.status(201).json({ success: true, data: supplier });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create Purchase Order (PO)
   * POST /api/v1/erp/purchase-orders
   */
  static async createPurchaseOrder(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { supplier_id, notes, items = [] } = req.body;

      if (!supplier_id || items.length === 0) {
        return res.status(400).json({ success: false, message: 'Supplier and items are required' });
      }

      const poNumber = `PO-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
      let totalCost = 0;

      for (const it of items) {
        totalCost += Number(it.unit_cost) * Number(it.quantity_ordered);
      }

      const po = await PurchaseOrder.create({
        po_number: poNumber,
        supplier_id,
        status: 'draft',
        total_cost: totalCost,
        notes,
        created_by: req.user.id,
      }, { transaction: t });

      for (const it of items) {
        await PurchaseOrderItem.create({
          po_id: po.id,
          product_id: it.product_id,
          quantity_ordered: it.quantity_ordered,
          quantity_received: 0,
          unit_cost: it.unit_cost,
          total_cost: Number(it.unit_cost) * Number(it.quantity_ordered),
        }, { transaction: t });
      }

      await t.commit();
      return res.status(201).json({ success: true, message: 'Purchase Order created', data: po });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Receive Purchase Order (Restock & Update Weighted Average Cost)
   * POST /api/v1/erp/purchase-orders/:id/receive
   */
  static async receivePurchaseOrder(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { id } = req.params;
      const { received_items = [] } = req.body; // [{ item_id, quantity_received }]

      const po = await PurchaseOrder.findByPk(id, {
        include: [{ model: PurchaseOrderItem, as: 'items' }],
        transaction: t,
      });

      if (!po) return res.status(404).json({ success: false, message: 'Purchase Order not found' });
      if (po.status === 'received') {
        return res.status(400).json({ success: false, message: 'PO already received' });
      }

      for (const it of po.items) {
        const receivedData = received_items.find((r) => r.item_id === it.id);
        const qtyReceived = receivedData ? Number(receivedData.quantity_received) : it.quantity_ordered;

        const product = await Product.findByPk(it.product_id, { transaction: t, lock: t.LOCK.UPDATE });
        const oldQty = product.stock_quantity;
        const oldCost = Number(product.cost_price);
        const newCostUnit = Number(it.unit_cost);

        // Weighted Average Cost (COGS) formula:
        // ((oldQty * oldCost) + (qtyReceived * newCostUnit)) / (oldQty + qtyReceived)
        let updatedCost = newCostUnit;
        if (oldQty + qtyReceived > 0) {
          updatedCost = ((oldQty * oldCost) + (qtyReceived * newCostUnit)) / (oldQty + qtyReceived);
        }

        const newStock = oldQty + qtyReceived;
        await product.update({
          stock_quantity: newStock,
          cost_price: updatedCost.toFixed(2),
        }, { transaction: t });

        await it.update({ quantity_received: qtyReceived }, { transaction: t });

        // Log PO_RECEIVE in immutable ledger
        await InventoryTransaction.create({
          product_id: product.id,
          transaction_type: 'PO_RECEIVE',
          quantity_change: qtyReceived,
          stock_before: oldQty,
          stock_after: newStock,
          reference_type: 'purchase_order',
          reference_id: po.id,
          performed_by: req.user.id,
          notes: `Received via PO #${po.po_number}`,
        }, { transaction: t });
      }

      await po.update({
        status: 'received',
        received_at: new Date(),
      }, { transaction: t });

      // Update supplier balance due
      const supplier = await Supplier.findByPk(po.supplier_id, { transaction: t });
      if (supplier) {
        await supplier.increment('balance_due', { by: po.total_cost, transaction: t });
      }

      await t.commit();
      return res.status(200).json({
        success: true,
        message: 'PO received, stock updated, and weighted average cost adjusted',
        data: po,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  // =================== RMA & QC INSPECTION ===================

  static async inspectRMA(req, res, next) {
    try {
      const { id } = req.params;
      const { items, inspection_notes: _inspection_notes } = req.body; // items: [{ return_item_id, restock_action: 'restock_available'|'move_to_damaged', item_condition }]

      const rma = await OrderLifecycleService.processReturnInspection(id, items, req.user);
      return res.status(200).json({
        success: true,
        message: 'RMA QC Inspection processed successfully',
        data: rma,
      });
    } catch (error) {
      next(error);
    }
  }

  // =================== FINANCIAL LEDGER & COGS ===================

  /**
   * Get Accounting Ledger & Financial Overview
   * GET /api/v1/erp/financials
   */
  static async getFinancialOverview(req, res, next) {
    try {
      const { start_date, end_date } = req.query;
      const whereClause = {};

      if (start_date || end_date) {
        whereClause.created_at = {};
        if (start_date) whereClause.created_at[Op.gte] = new Date(start_date);
        if (end_date) whereClause.created_at[Op.lte] = new Date(end_date);
      }

      const transactions = await FinancialTransaction.findAll({
        where: whereClause,
        order: [['created_at', 'DESC']],
        limit: 100,
      });

      // Sum inflows & outflows
      const totals = await FinancialTransaction.findAll({
        where: whereClause,
        attributes: [
          'direction',
          [sequelize.fn('SUM', sequelize.col('amount')), 'total_amount'],
        ],
        group: ['direction'],
      });

      let totalInflow = 0;
      let totalOutflow = 0;

      for (const t of totals) {
        if (t.direction === 'INFLOW') totalInflow = Number(t.getDataValue('total_amount')) || 0;
        if (t.direction === 'OUTFLOW') totalOutflow = Number(t.getDataValue('total_amount')) || 0;
      }

      const netCashflow = totalInflow - totalOutflow;

      return res.status(200).json({
        success: true,
        summary: {
          total_inflow: totalInflow,
          total_outflow: totalOutflow,
          net_cashflow: netCashflow,
        },
        transactions,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Comprehensive Financial Intelligence, Inventory Expected Profit & Store Statistics
   * GET /api/v1/erp/financials/analytics
   */
  static async getFinancialAnalytics(req, res, next) {
    try {
      const { time_filter = 'all', start_date, end_date } = req.query;

      // 1. Build Date Filter for Orders
      const orderWhere = {};
      const now = new Date();
      if (time_filter === 'today') {
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        orderWhere.created_at = { [Op.gte]: startOfToday };
      } else if (time_filter === '7days') {
        const d = new Date(now);
        d.setDate(d.getDate() - 7);
        orderWhere.created_at = { [Op.gte]: d };
      } else if (time_filter === '30days') {
        const d = new Date(now);
        d.setDate(d.getDate() - 30);
        orderWhere.created_at = { [Op.gte]: d };
      } else if (time_filter === 'month') {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        orderWhere.created_at = { [Op.gte]: startOfMonth };
      } else if (time_filter === 'year') {
        const startOfYear = new Date(now.getFullYear(), 0, 1);
        orderWhere.created_at = { [Op.gte]: startOfYear };
      } else if (time_filter === 'custom' && (start_date || end_date)) {
        orderWhere.created_at = {};
        if (start_date) orderWhere.created_at[Op.gte] = new Date(`${start_date}T00:00:00`);
        if (end_date) orderWhere.created_at[Op.lte] = new Date(`${end_date}T23:59:59.999`);
      }

      // 2. Fetch All Products for Live Inventory Valuation & Expected Profit
      const products = await Product.findAll({
        include: [
          {
            model: ProductImage,
            as: 'images',
            attributes: ['image_url', 'is_primary'],
          },
          {
            model: Brand,
            as: 'brand',
            attributes: ['id', 'name_ar', 'name_en'],
          },
          {
            model: Category,
            as: 'categories',
            attributes: ['id', 'name_ar', 'name_en'],
            through: { attributes: ['is_primary'] },
          },
        ],
        order: [['stock_quantity', 'DESC']],
      });

      // 3. Fetch Orders with Line Items in Selected Period
      const orders = await Order.findAll({
        where: orderWhere,
        include: [
          {
            model: OrderItem,
            as: 'items',
            include: [
              {
                model: Product,
                as: 'product',
                attributes: ['id', 'name_ar', 'name_en', 'sku', 'cost_price'],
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
        ],
        order: [['created_at', 'DESC']],
      });

      // Map product-level sales stats across orders
      const productSalesMap = {};
      const ensureProdStat = (pid, fallbackMeta = {}) => {
        if (!productSalesMap[pid]) {
          productSalesMap[pid] = {
            product_id: pid,
            name_ar: fallbackMeta.name_ar || 'منتج',
            sku: fallbackMeta.sku || '-',
            image_url: fallbackMeta.image_url || null,
            delivered_qty: 0,
            delivered_revenue: 0,
            delivered_cost: 0,
            delivered_profit: 0,
            pipeline_qty: 0,
            pipeline_revenue: 0,
            total_ordered_qty: 0,
          };
        }
        return productSalesMap[pid];
      };

      const productCostLookup = {};
      products.forEach((p) => {
        productCostLookup[String(p.id)] = Number(p.cost_price || 0);
      });

      // 4. Process Orders & Delivered Sales Analytics
      const deliveredSummary = {
        orders_count: 0,
        units_sold: 0,
        product_subtotal: 0,
        discounts_granted: 0,
        net_product_sales: 0,
        shipping_collected: 0,
        gross_collected: 0,
        total_cogs: 0,
        realized_net_profit: 0,
        profit_margin_pct: 0,
        average_order_value: 0,
        average_profit_per_order: 0,
      };

      const pipelineSummary = {
        orders_count: 0,
        new_count: 0,
        confirmed_count: 0,
        processing_count: 0,
        shipped_count: 0,
        units_count: 0,
        expected_net_sales: 0,
        expected_gross_total: 0,
        expected_cogs: 0,
        expected_profit: 0,
      };

      const exceptionsSummary = {
        returned_count: 0,
        returned_amount: 0,
        cancelled_count: 0,
        cancelled_amount: 0,
      };

      const statusBreakdownMap = {
        new: { key: 'new', label_ar: 'طلب جديد', count: 0, amount: 0, profit: 0 },
        confirmed: { key: 'confirmed', label_ar: 'معلق / مؤكد', count: 0, amount: 0, profit: 0 },
        processing: { key: 'processing', label_ar: 'قيد التنفيذ', count: 0, amount: 0, profit: 0 },
        shipped: { key: 'shipped', label_ar: 'تم الشحن', count: 0, amount: 0, profit: 0 },
        delivered: { key: 'delivered', label_ar: 'تم التسليم', count: 0, amount: 0, profit: 0 },
        returned: { key: 'returned', label_ar: 'مرتجع', count: 0, amount: 0, profit: 0 },
        cancelled: { key: 'cancelled', label_ar: 'ملغي', count: 0, amount: 0, profit: 0 },
      };

      const paymentMethodsMap = {
        cod: { key: 'cod', label_ar: 'الدفع عند الاستلام (COD)', orders_count: 0, delivered_count: 0, total_amount: 0, delivered_amount: 0 },
        instapay: { key: 'instapay', label_ar: 'إنستاباي (InstaPay)', orders_count: 0, delivered_count: 0, total_amount: 0, delivered_amount: 0 },
        wallet: { key: 'wallet', label_ar: 'محفظة إلكترونية', orders_count: 0, delivered_count: 0, total_amount: 0, delivered_amount: 0 },
        credit_card: { key: 'credit_card', label_ar: 'بطاقة بنكية / فيزا', orders_count: 0, delivered_count: 0, total_amount: 0, delivered_amount: 0 },
        bank_installment: { key: 'bank_installment', label_ar: 'تقسيط بنكي', orders_count: 0, delivered_count: 0, total_amount: 0, delivered_amount: 0 },
      };

      const governoratesMap = {};
      const timelineMap = {};
      const customerPhonesCount = {};

      const enrichedOrders = orders.map((ord) => {
        const st = ord.order_status;
        const isDelivered = st === 'delivered';
        const isPipeline = ['new', 'confirmed', 'processing', 'shipped'].includes(st);
        const isReturned = ['returned_to_warehouse', 'return_requested', 'return_approved', 'return_received', 'refunded', 'delivery_failed'].includes(st);
        const isCancelled = st === 'cancelled';

        const subtotal = Number(ord.subtotal || 0);
        const discount = Number(ord.discount_amount || 0);
        const shippingFee = Number(ord.shipping_fee || 0);
        const grossTotal = Number(ord.total_amount || 0);
        const netProductSales = Math.max(0, subtotal - discount);

        let orderCogs = 0;
        let orderUnits = 0;

        (ord.items || []).forEach((it) => {
          const activeQty = Math.max(0, Number(it.quantity || 0) - Number(it.refunded_quantity || 0));
          const fallbackCost = it.product_id ? productCostLookup[String(it.product_id)] || 0 : 0;
          const unitCost = Number(it.unit_cost_snapshot) > 0 ? Number(it.unit_cost_snapshot) : fallbackCost;
          const unitPrice = Number(it.unit_price || 0);
          const lineRev = unitPrice * activeQty;
          const lineCost = unitCost * activeQty;

          orderCogs += lineCost;
          orderUnits += activeQty;

          if (it.product_id) {
            const primImg =
              it.product?.images?.find((im) => im.is_primary)?.image_url ||
              it.product?.images?.[0]?.image_url ||
              null;
            const pStat = ensureProdStat(String(it.product_id), {
              name_ar: it.item_name_snapshot_ar || it.product?.name_ar,
              sku: it.sku_snapshot || it.product?.sku,
              image_url: primImg,
            });
            if (!isCancelled && !isReturned) {
              pStat.total_ordered_qty += activeQty;
            }
            if (isDelivered) {
              pStat.delivered_qty += activeQty;
              pStat.delivered_revenue += lineRev;
              pStat.delivered_cost += lineCost;
              pStat.delivered_profit += lineRev - lineCost;
            } else if (isPipeline) {
              pStat.pipeline_qty += activeQty;
              pStat.pipeline_revenue += lineRev;
            }
          }
        });

        if (orderCogs === 0 && Number(ord.total_cost || 0) > 0) {
          orderCogs = Number(ord.total_cost);
        }

        // Discount is borne on revenue, so realized product profit = netProductSales - orderCogs
        const orderNetProfit = netProductSales - orderCogs;
        const orderMarginPct = netProductSales > 0 ? Number(((orderNetProfit / netProductSales) * 100).toFixed(1)) : 0;

        // Customer repeat tracking
        const phoneKey = String(ord.customer_phone || '').trim();
        if (phoneKey) {
          customerPhonesCount[phoneKey] = (customerPhonesCount[phoneKey] || 0) + 1;
        }

        // Governorate aggregation (exclude cancelled)
        if (!isCancelled) {
          const govName = (ord.governorate || 'غير محدد').trim();
          if (!governoratesMap[govName]) {
            governoratesMap[govName] = {
              governorate: govName,
              orders_count: 0,
              delivered_count: 0,
              total_sales: 0,
              delivered_sales: 0,
              delivered_profit: 0,
            };
          }
          governoratesMap[govName].orders_count += 1;
          governoratesMap[govName].total_sales += grossTotal;
          if (isDelivered) {
            governoratesMap[govName].delivered_count += 1;
            governoratesMap[govName].delivered_sales += netProductSales;
            governoratesMap[govName].delivered_profit += orderNetProfit;
          }
        }

        // Payment method aggregation (exclude cancelled)
        const pmKey = paymentMethodsMap[ord.payment_method] ? ord.payment_method : 'cod';
        if (!isCancelled) {
          paymentMethodsMap[pmKey].orders_count += 1;
          paymentMethodsMap[pmKey].total_amount += grossTotal;
          if (isDelivered) {
            paymentMethodsMap[pmKey].delivered_count += 1;
            paymentMethodsMap[pmKey].delivered_amount += grossTotal;
          }
        }

        // Status funnel bucket
        const bucketKey = isReturned ? 'returned' : statusBreakdownMap[st] ? st : 'new';
        statusBreakdownMap[bucketKey].count += 1;
        statusBreakdownMap[bucketKey].amount += grossTotal;
        statusBreakdownMap[bucketKey].profit += isCancelled || isReturned ? 0 : orderNetProfit;

        // Daily timeline series
        const rawDate = ord.delivered_at || ord.created_at || ord.createdAt;
        const dObj = rawDate ? new Date(rawDate) : new Date();
        const dayKey = !isNaN(dObj.getTime()) ? dObj.toISOString().slice(0, 10) : 'unknown';
        if (dayKey !== 'unknown') {
          if (!timelineMap[dayKey]) {
            timelineMap[dayKey] = {
              date: dayKey,
              orders_count: 0,
              delivered_count: 0,
              delivered_sales: 0,
              delivered_cogs: 0,
              delivered_profit: 0,
              pipeline_sales: 0,
            };
          }
          timelineMap[dayKey].orders_count += 1;
          if (isDelivered) {
            timelineMap[dayKey].delivered_count += 1;
            timelineMap[dayKey].delivered_sales += netProductSales;
            timelineMap[dayKey].delivered_cogs += orderCogs;
            timelineMap[dayKey].delivered_profit += orderNetProfit;
          } else if (isPipeline) {
            timelineMap[dayKey].pipeline_sales += netProductSales;
          }
        }

        if (isDelivered) {
          deliveredSummary.orders_count += 1;
          deliveredSummary.units_sold += orderUnits;
          deliveredSummary.product_subtotal += subtotal;
          deliveredSummary.discounts_granted += discount;
          deliveredSummary.net_product_sales += netProductSales;
          deliveredSummary.shipping_collected += shippingFee;
          deliveredSummary.gross_collected += grossTotal;
          deliveredSummary.total_cogs += orderCogs;
          deliveredSummary.realized_net_profit += orderNetProfit;
        } else if (isPipeline) {
          pipelineSummary.orders_count += 1;
          if (st === 'new') pipelineSummary.new_count += 1;
          if (st === 'confirmed') pipelineSummary.confirmed_count += 1;
          if (st === 'processing') pipelineSummary.processing_count += 1;
          if (st === 'shipped') pipelineSummary.shipped_count += 1;
          pipelineSummary.units_count += orderUnits;
          pipelineSummary.expected_net_sales += netProductSales;
          pipelineSummary.expected_gross_total += grossTotal;
          pipelineSummary.expected_cogs += orderCogs;
          pipelineSummary.expected_profit += orderNetProfit;
        } else if (isReturned) {
          exceptionsSummary.returned_count += 1;
          exceptionsSummary.returned_amount += grossTotal;
        } else if (isCancelled) {
          exceptionsSummary.cancelled_count += 1;
          exceptionsSummary.cancelled_amount += grossTotal;
        }

        return {
          id: ord.id,
          order_number: ord.order_number || ord.id,
          customer_name: ord.customer_name,
          customer_phone: ord.customer_phone,
          governorate: ord.governorate,
          city: ord.city,
          order_status: ord.order_status,
          payment_method: ord.payment_method,
          payment_status: ord.payment_status,
          coupon_code: ord.coupon_code,
          units_count: orderUnits,
          items_count: (ord.items || []).length,
          subtotal,
          discount_amount: discount,
          net_product_sales: netProductSales,
          shipping_fee: shippingFee,
          total_amount: grossTotal,
          computed_cogs: orderCogs,
          net_profit: orderNetProfit,
          profit_margin_pct: orderMarginPct,
          created_at: ord.created_at || ord.createdAt,
          delivered_at: ord.delivered_at,
        };
      });

      if (deliveredSummary.net_product_sales > 0) {
        deliveredSummary.profit_margin_pct = Number(
          ((deliveredSummary.realized_net_profit / deliveredSummary.net_product_sales) * 100).toFixed(1)
        );
      }
      if (deliveredSummary.orders_count > 0) {
        deliveredSummary.average_order_value = Number(
          (deliveredSummary.net_product_sales / deliveredSummary.orders_count).toFixed(2)
        );
        deliveredSummary.average_profit_per_order = Number(
          (deliveredSummary.realized_net_profit / deliveredSummary.orders_count).toFixed(2)
        );
      }

      // 5. Process Inventory Financial Valuation & Expected Profit Per Product
      const inventoryTotals = {
        total_products_count: products.length,
        active_products_count: 0,
        featured_products_count: 0,
        on_sale_products_count: 0,
        low_stock_count: 0,
        out_of_stock_count: 0,
        missing_cost_count: 0,
        total_units_in_stock: 0,
        available_units: 0,
        reserved_units: 0,
        damaged_units: 0,
        total_inventory_cost: 0,
        available_inventory_cost: 0,
        reserved_inventory_cost: 0,
        damaged_inventory_cost: 0,
        total_expected_revenue: 0,
        total_expected_profit: 0,
        expected_margin_pct: 0,
        expected_roi_pct: 0,
      };

      const categoryInventoryMap = {};

      const productFinancialRows = products.map((p) => {
        const stockQty = Math.max(0, Number(p.stock_quantity || 0));
        const reservedQty = Math.max(0, Number(p.reserved_stock || 0));
        const availableQty = Math.max(0, stockQty - reservedQty);
        const damagedQty = Math.max(0, Number(p.damaged_stock || 0));
        const lowThreshold = Number(p.low_stock_threshold || 5);

        const unitCost = Number(p.cost_price || 0);
        const origPrice = Number(p.original_price || 0);
        const salePrice = p.sale_price && Number(p.sale_price) > 0 ? Number(p.sale_price) : null;
        const effectiveSellingPrice = salePrice !== null ? salePrice : origPrice;
        const isOnSale = salePrice !== null && salePrice < origPrice;

        const unitProfit = effectiveSellingPrice - unitCost;
        const unitMarginPct =
          effectiveSellingPrice > 0 ? Number(((unitProfit / effectiveSellingPrice) * 100).toFixed(1)) : 0;
        const unitRoiPct = unitCost > 0 ? Number(((unitProfit / unitCost) * 100).toFixed(1)) : 0;

        const stockTotalCost = stockQty * unitCost;
        const stockExpectedRevenue = stockQty * effectiveSellingPrice;
        const stockExpectedProfit = stockQty * unitProfit;

        if (p.is_active) inventoryTotals.active_products_count += 1;
        if (p.is_featured) inventoryTotals.featured_products_count += 1;
        if (isOnSale) inventoryTotals.on_sale_products_count += 1;
        if (stockQty === 0) inventoryTotals.out_of_stock_count += 1;
        else if (stockQty <= lowThreshold) inventoryTotals.low_stock_count += 1;
        if (unitCost <= 0) inventoryTotals.missing_cost_count += 1;

        inventoryTotals.total_units_in_stock += stockQty;
        inventoryTotals.available_units += availableQty;
        inventoryTotals.reserved_units += reservedQty;
        inventoryTotals.damaged_units += damagedQty;

        inventoryTotals.total_inventory_cost += stockTotalCost;
        inventoryTotals.available_inventory_cost += availableQty * unitCost;
        inventoryTotals.reserved_inventory_cost += reservedQty * unitCost;
        inventoryTotals.damaged_inventory_cost += damagedQty * unitCost;
        inventoryTotals.total_expected_revenue += stockExpectedRevenue;
        inventoryTotals.total_expected_profit += stockExpectedProfit;

        const primaryCategory =
          p.categories?.find((c) => c.ProductCategory?.is_primary) || p.categories?.[0] || null;
        const catKey = primaryCategory ? String(primaryCategory.id) : 'uncategorized';
        const catName = primaryCategory ? primaryCategory.name_ar : 'بدون قسم';

        if (!categoryInventoryMap[catKey]) {
          categoryInventoryMap[catKey] = {
            category_id: catKey,
            category_name: catName,
            products_count: 0,
            stock_units: 0,
            inventory_cost: 0,
            expected_revenue: 0,
            expected_profit: 0,
          };
        }
        categoryInventoryMap[catKey].products_count += 1;
        categoryInventoryMap[catKey].stock_units += stockQty;
        categoryInventoryMap[catKey].inventory_cost += stockTotalCost;
        categoryInventoryMap[catKey].expected_revenue += stockExpectedRevenue;
        categoryInventoryMap[catKey].expected_profit += stockExpectedProfit;

        const primaryImg =
          p.images?.find((im) => im.is_primary)?.image_url || p.images?.[0]?.image_url || null;
        const soldStats = productSalesMap[String(p.id)] || {
          delivered_qty: 0,
          delivered_revenue: 0,
          delivered_cost: 0,
          delivered_profit: 0,
          pipeline_qty: 0,
          pipeline_revenue: 0,
          total_ordered_qty: 0,
        };

        return {
          id: p.id,
          sku: p.sku,
          name_ar: p.name_ar,
          name_en: p.name_en,
          image_url: primaryImg,
          category_id: primaryCategory?.id || null,
          category_name: catName,
          brand_name: p.brand?.name_ar || p.brand?.name_en || '-',
          is_active: p.is_active,
          is_on_sale: isOnSale,
          stock_quantity: stockQty,
          available_quantity: availableQty,
          reserved_quantity: reservedQty,
          damaged_quantity: damagedQty,
          low_stock_threshold: lowThreshold,
          cost_price: unitCost,
          original_price: origPrice,
          sale_price: salePrice,
          selling_price: effectiveSellingPrice,
          unit_profit: unitProfit,
          unit_margin_pct: unitMarginPct,
          unit_roi_pct: unitRoiPct,
          total_stock_cost: stockTotalCost,
          total_expected_revenue: stockExpectedRevenue,
          total_expected_profit: stockExpectedProfit,
          delivered_qty_sold: soldStats.delivered_qty,
          delivered_revenue: soldStats.delivered_revenue,
          delivered_profit: soldStats.delivered_profit,
          pipeline_qty: soldStats.pipeline_qty,
        };
      });

      if (inventoryTotals.total_expected_revenue > 0) {
        inventoryTotals.expected_margin_pct = Number(
          ((inventoryTotals.total_expected_profit / inventoryTotals.total_expected_revenue) * 100).toFixed(1)
        );
      }
      if (inventoryTotals.total_inventory_cost > 0) {
        inventoryTotals.expected_roi_pct = Number(
          ((inventoryTotals.total_expected_profit / inventoryTotals.total_inventory_cost) * 100).toFixed(1)
        );
      }

      const categoryBreakdown = Object.values(categoryInventoryMap)
        .map((c) => ({
          ...c,
          margin_pct:
            c.expected_revenue > 0 ? Number(((c.expected_profit / c.expected_revenue) * 100).toFixed(1)) : 0,
          share_of_cost_pct:
            inventoryTotals.total_inventory_cost > 0
              ? Number(((c.inventory_cost / inventoryTotals.total_inventory_cost) * 100).toFixed(1))
              : 0,
        }))
        .sort((a, b) => b.expected_profit - a.expected_profit);

      // 6. Store-Wide Ecosystem Counts & Platform Statistics
      const [
        categoriesCount,
        brandsCount,
        bundlesCount,
        servicesCount,
        couponsAll,
        reviewsStats,
        contactCount,
        newsletterCount,
        ledgerTransactions,
      ] = await Promise.all([
        Category.count(),
        Brand.count(),
        Bundle.count(),
        Service ? Service.count() : Promise.resolve(0),
        Coupon.findAll({ attributes: ['id', 'code', 'is_active', 'used_count'] }),
        ProductReview.findAll({
          attributes: [
            [sequelize.fn('COUNT', sequelize.col('id')), 'cnt'],
            [sequelize.fn('AVG', sequelize.col('rating')), 'avg_rating'],
          ],
          raw: true,
        }),
        ContactMessage.count(),
        NewsletterSubscriber.count(),
        FinancialTransaction.findAll({ order: [['created_at', 'DESC']], limit: 30 }),
      ]);

      const totalOrdersCount = orders.length;
      const nonCancelledCount = Math.max(0, totalOrdersCount - exceptionsSummary.cancelled_count);
      const uniqueCustomersCount = Object.keys(customerPhonesCount).length;
      const repeatCustomersCount = Object.values(customerPhonesCount).filter((c) => c > 1).length;

      const totalDiscountGrantedAllOrders = orders
        .filter((o) => o.order_status !== 'cancelled')
        .reduce((acc, o) => acc + Number(o.discount_amount || 0), 0);

      const statusFunnel = Object.values(statusBreakdownMap).map((st) => ({
        ...st,
        share_pct: totalOrdersCount > 0 ? Number(((st.count / totalOrdersCount) * 100).toFixed(1)) : 0,
      }));

      const paymentBreakdown = Object.values(paymentMethodsMap)
        .filter((pm) => pm.orders_count > 0 || pm.key === 'cod' || pm.key === 'instapay')
        .map((pm) => ({
          ...pm,
          share_pct: nonCancelledCount > 0 ? Number(((pm.orders_count / nonCancelledCount) * 100).toFixed(1)) : 0,
        }))
        .sort((a, b) => b.total_amount - a.total_amount);

      const topGovernorates = Object.values(governoratesMap)
        .map((g) => ({
          ...g,
          share_pct: nonCancelledCount > 0 ? Number(((g.orders_count / nonCancelledCount) * 100).toFixed(1)) : 0,
        }))
        .sort((a, b) => b.total_sales - a.total_sales)
        .slice(0, 10);

      const timelineSeries = Object.values(timelineMap).sort((a, b) => a.date.localeCompare(b.date));

      const topSoldProducts = Object.values(productSalesMap)
        .filter((p) => p.delivered_qty > 0 || p.pipeline_qty > 0)
        .sort((a, b) => b.delivered_profit - a.delivered_profit || b.total_ordered_qty - a.total_ordered_qty)
        .slice(0, 10);

      return res.status(200).json({
        success: true,
        generated_at: new Date().toISOString(),
        time_filter,
        inventory_analytics: {
          totals: inventoryTotals,
          by_category: categoryBreakdown,
          products: productFinancialRows,
        },
        sales_and_delivered: {
          delivered: deliveredSummary,
          pipeline: pipelineSummary,
          exceptions: exceptionsSummary,
          timeline_series: timelineSeries,
          top_products: topSoldProducts,
          orders: enrichedOrders,
        },
        site_statistics: {
          orders_overview: {
            total_orders: totalOrdersCount,
            delivered_orders: deliveredSummary.orders_count,
            pipeline_orders: pipelineSummary.orders_count,
            returned_orders: exceptionsSummary.returned_count,
            cancelled_orders: exceptionsSummary.cancelled_count,
            delivery_completion_rate_pct:
              nonCancelledCount > 0
                ? Number(((deliveredSummary.orders_count / nonCancelledCount) * 100).toFixed(1))
                : 0,
            return_rate_pct:
              totalOrdersCount > 0
                ? Number(((exceptionsSummary.returned_count / totalOrdersCount) * 100).toFixed(1))
                : 0,
            cancellation_rate_pct:
              totalOrdersCount > 0
                ? Number(((exceptionsSummary.cancelled_count / totalOrdersCount) * 100).toFixed(1))
                : 0,
            unique_customers: uniqueCustomersCount,
            repeat_customers: repeatCustomersCount,
            repeat_rate_pct:
              uniqueCustomersCount > 0
                ? Number(((repeatCustomersCount / uniqueCustomersCount) * 100).toFixed(1))
                : 0,
          },
          status_funnel: statusFunnel,
          payment_methods: paymentBreakdown,
          top_governorates: topGovernorates,
          catalog_pulse: {
            products_total: inventoryTotals.total_products_count,
            products_active: inventoryTotals.active_products_count,
            products_featured: inventoryTotals.featured_products_count,
            products_on_sale: inventoryTotals.on_sale_products_count,
            categories_total: categoriesCount,
            brands_total: brandsCount,
            bundles_total: bundlesCount,
            services_total: servicesCount,
            coupons_total: couponsAll.length,
            coupons_active: couponsAll.filter((c) => c.is_active).length,
            coupons_total_uses: couponsAll.reduce((acc, c) => acc + Number(c.used_count || 0), 0),
            total_discounts_granted: totalDiscountGrantedAllOrders,
            reviews_count: Number(reviewsStats?.[0]?.cnt || 0),
            avg_rating: Number(Number(reviewsStats?.[0]?.avg_rating || 5).toFixed(2)),
            contact_messages_count: contactCount,
            newsletter_subscribers_count: newsletterCount,
          },
          ledger_transactions: ledgerTransactions,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Quick Update Product Cost & Selling Price from Financial Ledger
   * PATCH /api/v1/erp/financials/product-cost/:id
   */
  static async updateProductCostQuick(req, res, next) {
    try {
      const { id } = req.params;
      const { cost_price, original_price, sale_price } = req.body;

      const product = await Product.findByPk(id);
      if (!product) {
        return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
      }

      if (cost_price !== undefined && cost_price !== '') {
        product.cost_price = Math.max(0, Number(cost_price) || 0);
      }
      if (original_price !== undefined && original_price !== '' && Number(original_price) > 0) {
        product.original_price = Number(original_price);
      }
      if (sale_price !== undefined) {
        product.sale_price = sale_price === '' || sale_price === null ? null : Number(sale_price);
      }

      await product.save();

      return res.status(200).json({
        success: true,
        message: 'تم تحديث تكلفة وسعر المنتج وإعادة حساب الأرباح المتوقعة بنجاح',
        data: product,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = ErpController;
