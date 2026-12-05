const { Bundle, BundleItem, Product } = require('../models');

/**
 * Dynamic Bundle Stock & Availability Service
 * Prevents overselling by computing real-time component-level availability.
 */
class BundleService {
  /**
   * Calculate real-time available stock for a bundle.
   * Formula: MIN(FLOOR((stock_quantity - reserved_stock) / bundle_item.quantity))
   * @param {number|string} bundleId 
   * @param {object} transaction 
   * @returns {Promise<{available_stock: number, items_breakdown: Array}>}
   */
  static async calculateBundleStock(bundleId, transaction = null) {
    const bundle = await Bundle.findByPk(bundleId, {
      include: [
        {
          model: BundleItem,
          as: 'items',
          include: [
            {
              model: Product,
              as: 'product',
              attributes: ['id', 'name_ar', 'name_en', 'sku', 'stock_quantity', 'reserved_stock'],
            },
          ],
        },
      ],
      transaction,
    });

    if (!bundle || !bundle.items || bundle.items.length === 0) {
      return { available_stock: 0, items_breakdown: [] };
    }

    let minAvailable = Infinity;
    const itemsBreakdown = [];

    for (const item of bundle.items) {
      const product = item.product;
      const ats = Math.max(0, (product.stock_quantity || 0) - (product.reserved_stock || 0));
      const possibleBundles = Math.floor(ats / item.quantity);

      if (possibleBundles < minAvailable) {
        minAvailable = possibleBundles;
      }

      itemsBreakdown.push({
        product_id: product.id,
        name_ar: product.name_ar,
        name_en: product.name_en,
        sku: product.sku,
        required_per_bundle: item.quantity,
        product_ats: ats,
        possible_bundles: possibleBundles,
      });
    }

    const availableStock = minAvailable === Infinity ? 0 : minAvailable;

    return {
      bundle_id: bundle.id,
      available_stock: availableStock,
      items_breakdown: itemsBreakdown,
    };
  }

  /**
   * Verify whether the bundle has sufficient stock for a requested quantity.
   * @param {number|string} bundleId 
   * @param {number} requestedQuantity 
   * @param {object} transaction 
   * @returns {Promise<boolean>}
   */
  static async hasSufficientStock(bundleId, requestedQuantity, transaction = null) {
    const { available_stock } = await this.calculateBundleStock(bundleId, transaction);
    return available_stock >= requestedQuantity;
  }

  /**
   * Compute per-product discounted pricing for a bundle (for `bundleRuns` sets of the bundle).
   * Applies bundle discount ONLY to the bundle's component products and reconciles rounding
   * on the last component so the sum of component line totals equals effective_bundle_price * runs.
   */
  static computeBundleComponentPricing(bundleInstance, bundleRuns = 1) {
    const plain = typeof bundleInstance?.toJSON === 'function' ? bundleInstance.toJSON() : (bundleInstance || {});
    const rawItems = Array.isArray(plain.items) ? plain.items.filter((it) => it && it.product) : [];
    const runs = Math.max(1, parseInt(bundleRuns, 10) || 1);

    let computedSingleOriginalTotal = 0;
    let minAvailable = rawItems.length > 0 ? Infinity : 0;

    const baseComponents = rawItems.map((it) => {
      const prod = it.product;
      const saleP = Number(prod.sale_price || 0);
      const origP = Number(prod.original_price || 0);
      const regUnit = saleP > 0 ? saleP : origP;
      const catalogOrigUnit = origP > 0 ? origP : regUnit;
      const qtyPerBundle = Math.max(1, parseInt(it.quantity, 10) || 1);
      const totalQty = qtyPerBundle * runs;

      computedSingleOriginalTotal += regUnit * qtyPerBundle;

      const ats = Math.max(0, (Number(prod.stock_quantity) || 0) - (Number(prod.reserved_stock) || 0));
      const possible = Math.floor(ats / qtyPerBundle);
      if (possible < minAvailable) minAvailable = possible;

      return {
        product_id: prod.id,
        product: prod,
        qty_per_bundle: qtyPerBundle,
        quantity: totalQty,
        regular_unit_price: regUnit,
        catalog_original_price: catalogOrigUnit,
        regular_line_total: Math.round(regUnit * totalQty * 100) / 100,
      };
    });

    const originalSingleTotal =
      computedSingleOriginalTotal > 0
        ? computedSingleOriginalTotal
        : Number(plain.original_total_price || 0);
    const savedBundlePrice = Number(plain.bundle_price || originalSingleTotal);
    const savedDiscountPercent = Number(plain.discount_percent || 0);

    const now = new Date();
    const isDiscountExpired = plain.expires_at ? new Date(plain.expires_at) < now : false;
    const hasConfiguredDiscount =
      savedDiscountPercent > 0 || (savedBundlePrice > 0 && savedBundlePrice < originalSingleTotal);
    const isDiscountActive = hasConfiguredDiscount && !isDiscountExpired;

    let effectiveSingleBundlePrice = originalSingleTotal;
    if (isDiscountActive) {
      if (savedBundlePrice > 0 && savedBundlePrice < originalSingleTotal) {
        effectiveSingleBundlePrice = savedBundlePrice;
      } else if (savedDiscountPercent > 0) {
        effectiveSingleBundlePrice = Math.round(originalSingleTotal * (1 - savedDiscountPercent / 100));
      }
    }

    const regularTotal = Math.round(originalSingleTotal * runs * 100) / 100;
    const targetTotal = Math.round(effectiveSingleBundlePrice * runs * 100) / 100;
    const ratio = originalSingleTotal > 0 ? effectiveSingleBundlePrice / originalSingleTotal : 1;

    let allocatedSum = 0;
    const components = baseComponents.map((comp, idx) => {
      const isLast = idx === baseComponents.length - 1;
      let discUnit = Math.round(comp.regular_unit_price * ratio * 100) / 100;
      let discLine = Math.round(discUnit * comp.quantity * 100) / 100;

      if (isLast) {
        discLine = Math.max(0, Math.round((targetTotal - allocatedSum) * 100) / 100);
        discUnit = comp.quantity > 0 ? Math.round((discLine / comp.quantity) * 100) / 100 : 0;
      } else {
        allocatedSum = Math.round((allocatedSum + discLine) * 100) / 100;
      }

      return {
        ...comp,
        discounted_unit_price: discUnit,
        discounted_line_total: discLine,
      };
    });

    const savingsAmount = Math.max(0, Math.round((regularTotal - targetTotal) * 100) / 100);
    const effectiveDiscountPercent =
      regularTotal > 0 && savingsAmount > 0
        ? Math.round((savingsAmount / regularTotal) * 100)
        : 0;

    return {
      bundle_id: plain.id,
      name_ar: plain.name_ar || '',
      name_en: plain.name_en || plain.name_ar || '',
      slug: plain.slug || plain.id,
      sku: plain.sku || '',
      image_url: plain.image_url || null,
      bundle_runs: runs,
      original_single_total: originalSingleTotal,
      effective_single_total: effectiveSingleBundlePrice,
      original_total: regularTotal,
      bundle_total: targetTotal,
      savings_amount: savingsAmount,
      effective_discount_percent: effectiveDiscountPercent,
      is_discount_active: isDiscountActive,
      available_bundle_stock: minAvailable === Infinity ? 0 : minAvailable,
      components,
    };
  }
}

module.exports = BundleService;
