const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  Cart,
  CartItem,
  Product,
  ProductImage,
  Brand,
  Bundle,
  BundleItem,
} = require('../models');
const BundleService = require('../services/bundleService');

// Ensure tables exist on first usage
let syncedTables = false;
async function ensureTables() {
  if (!syncedTables) {
    try {
      await Cart.sync({ alter: false });
      await CartItem.sync({ alter: false });
      syncedTables = true;
    } catch (err) {
      console.warn('Cart tables sync warning:', err.message);
    }
  }
}

// Helper to extract or generate cart token
function resolveCartToken(req) {
  let token =
    req.headers['x-cart-token'] ||
    req.query.cart_token ||
    (req.body && req.body.cart_token);

  if (!token && req.headers.cookie) {
    const cookies = req.headers.cookie.split(';');
    for (const cookie of cookies) {
      const [k, v] = cookie.trim().split('=');
      if (k === 'trendline_cart_token' && v) {
        token = decodeURIComponent(v);
        break;
      }
    }
  }

  if (!token || typeof token !== 'string' || token.trim().length === 0) {
    token = 'crt_' + crypto.randomUUID().replace(/-/g, '');
  }

  return token.trim();
}

// Helper to fetch or create an active Cart
async function getOrCreateCart(req) {
  await ensureTables();
  const token = resolveCartToken(req);

  let [cart] = await Cart.findOrCreate({
    where: { cart_token: token, status: 'active' },
    defaults: { cart_token: token, status: 'active' },
  });

  return { cart, token };
}

// Helper to format product image & brand
function extractProductMeta(prod) {
  let primaryImage = '/assets/placeholder-tech.png';
  let brandName = '';

  if (prod) {
    if (Array.isArray(prod.images) && prod.images.length > 0) {
      const primary = prod.images.find((i) => i.is_primary) || prod.images[0];
      primaryImage = primary?.image_url || primaryImage;
    } else if (prod.primary_image) {
      primaryImage = prod.primary_image;
    }

    if (prod.brand) {
      brandName = prod.brand.name_ar || prod.brand.name_en || '';
    }
  }

  return { primaryImage, brandName };
}

// Helper to load fully-populated cart with bundle product groups & standalone items
async function loadFullCart(cartId, _didMigrate = false) {
  const cart = await Cart.findByPk(cartId, {
    include: [
      {
        model: CartItem,
        as: 'items',
        include: [
          {
            model: Product,
            as: 'product',
            include: [
              {
                model: ProductImage,
                as: 'images',
                attributes: ['id', 'image_url', 'is_primary', 'sort_order'],
              },
              {
                model: Brand,
                as: 'brand',
                attributes: ['id', 'name_ar', 'name_en', 'slug'],
              },
            ],
          },
          {
            model: Bundle,
            as: 'bundle',
            include: [
              {
                model: BundleItem,
                as: 'items',
                include: [
                  {
                    model: Product,
                    as: 'product',
                    include: [
                      {
                        model: ProductImage,
                        as: 'images',
                        attributes: ['id', 'image_url', 'is_primary', 'sort_order'],
                      },
                      {
                        model: Brand,
                        as: 'brand',
                        attributes: ['id', 'name_ar', 'name_en', 'slug'],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
    order: [[{ model: CartItem, as: 'items' }, 'created_at', 'ASC']],
  });

  if (!cart) return null;

  const rawCartItems = cart.items || [];

  // Auto-migrate any legacy whole-bundle rows (`item_type === 'bundle'` without `product_id`) into component product rows
  if (!_didMigrate) {
    const legacyBundleRows = rawCartItems.filter(
      (it) => it.item_type === 'bundle' && !it.product_id && it.bundle_id
    );
    if (legacyBundleRows.length > 0) {
      for (const leg of legacyBundleRows) {
        if (leg.bundle && Array.isArray(leg.bundle.items) && leg.bundle.items.length > 0) {
          const runs = Math.max(1, parseInt(leg.quantity, 10) || 1);
          const pricing = BundleService.computeBundleComponentPricing(leg.bundle, runs);
          for (const comp of pricing.components) {
            await CartItem.create({
              cart_id: cart.id,
              product_id: comp.product_id,
              bundle_id: leg.bundle_id,
              item_type: 'product',
              quantity: comp.quantity,
              unit_price: comp.discounted_unit_price,
            });
          }
        }
        await leg.destroy();
      }
      return loadFullCart(cartId, true);
    }
  }

  // Compute total reserved-in-cart per product across ALL rows so standalone max_stock respects bundle allocations
  const totalCartQtyByProduct = {};
  for (const row of rawCartItems) {
    if (row.product_id) {
      const pid = String(row.product_id);
      totalCartQtyByProduct[pid] = (totalCartQtyByProduct[pid] || 0) + (Number(row.quantity) || 0);
    }
  }

  let itemsCount = 0;
  let subtotal = 0;
  const formattedItems = [];
  const standaloneItems = [];
  const bundleRowsMap = new Map();

  for (const item of rawCartItems) {
    if (item.bundle_id && item.bundle) {
      const bid = String(item.bundle_id);
      if (!bundleRowsMap.has(bid)) {
        bundleRowsMap.set(bid, { bundle: item.bundle, rows: [] });
      }
      bundleRowsMap.get(bid).rows.push(item);
    } else if (item.product) {
      const prod = item.product;
      const qty = Math.max(1, Number(item.quantity) || 1);
      const saleP = Number(prod.sale_price || 0);
      const origP = Number(prod.original_price || 0);
      const price = saleP > 0 ? saleP : origP;
      const originalPrice = origP > 0 ? origP : price;

      const avail = Math.max(0, (Number(prod.stock_quantity) || 0) - (Number(prod.reserved_stock) || 0));
      const pid = String(prod.id);
      const otherInCart = Math.max(0, (totalCartQtyByProduct[pid] || 0) - qty);
      const maxStandaloneStock = Math.max(0, avail - otherInCart);

      const { primaryImage, brandName } = extractProductMeta(prod);
      const lineTotal = Math.round(price * qty * 100) / 100;

      itemsCount += qty;
      subtotal += lineTotal;

      const formatted = {
        id: item.id,
        cart_id: item.cart_id,
        item_type: 'product',
        is_bundle_item: false,
        product_id: item.product_id,
        bundle_id: null,
        quantity: qty,
        unit_price: price,
        original_price: originalPrice,
        line_total: lineTotal,
        name_ar: prod.name_ar || prod.name || '',
        name_en: prod.name_en || prod.name_ar || '',
        slug: prod.slug || prod.id,
        sku: prod.sku || '',
        image: primaryImage,
        brand: brandName,
        max_stock: maxStandaloneStock,
        in_stock: avail > 0,
        created_at: item.createdAt || item.created_at,
      };

      formattedItems.push(formatted);
      standaloneItems.push(formatted);
    }
  }

  // Process bundle groups — apply bundle discount ONLY to each bundle's own products
  const bundleGroups = [];
  for (const [bid, groupEntry] of bundleRowsMap.entries()) {
    const { bundle, rows } = groupEntry;
    const bundleDefItems = Array.isArray(bundle.items) ? bundle.items : [];

    // Determine how many sets (`runs`) of this bundle are in the cart
    let runs = 1;
    if (bundleDefItems.length > 0 && rows.length > 0) {
      const firstDef = bundleDefItems.find((bi) =>
        rows.some((r) => String(r.product_id) === String(bi.product_id))
      );
      const matchingRow = firstDef
        ? rows.find((r) => String(r.product_id) === String(firstDef.product_id))
        : null;
      if (firstDef && matchingRow) {
        runs = Math.max(1, Math.round((Number(matchingRow.quantity) || 1) / Math.max(1, Number(firstDef.quantity) || 1)));
      }
    }

    const pricing = BundleService.computeBundleComponentPricing(bundle, runs);
    const groupFormattedItems = [];
    let maxBundleRuns = Infinity;

    for (const comp of pricing.components) {
      const prod = comp.product;
      const matchingRow = rows.find((r) => String(r.product_id) === String(comp.product_id));
      const { primaryImage, brandName } = extractProductMeta(prod);
      const avail = Math.max(0, (Number(prod.stock_quantity) || 0) - (Number(prod.reserved_stock) || 0));
      const pid = String(prod.id);
      const otherInCart = Math.max(0, (totalCartQtyByProduct[pid] || 0) - comp.quantity);
      const remainingForBundle = Math.max(0, avail - otherInCart);
      const possibleRuns = Math.floor(remainingForBundle / Math.max(1, comp.qty_per_bundle));
      if (possibleRuns < maxBundleRuns) maxBundleRuns = possibleRuns;

      itemsCount += comp.quantity;

      const formattedComp = {
        id: matchingRow ? matchingRow.id : `bnd_${bid}_${comp.product_id}`,
        cart_id: cart.id,
        item_type: 'product',
        is_bundle_item: true,
        product_id: comp.product_id,
        bundle_id: bid,
        bundle_name_ar: pricing.name_ar,
        bundle_name_en: pricing.name_en,
        bundle_slug: pricing.slug,
        quantity: comp.quantity,
        qty_per_bundle: comp.qty_per_bundle,
        unit_price: comp.discounted_unit_price,
        original_price: comp.regular_unit_price,
        catalog_original_price: comp.catalog_original_price,
        regular_line_total: comp.regular_line_total,
        line_total: comp.discounted_line_total,
        name_ar: prod.name_ar || prod.name || '',
        name_en: prod.name_en || prod.name_ar || '',
        slug: prod.slug || prod.id,
        sku: prod.sku || '',
        image: primaryImage,
        brand: brandName,
        max_stock: avail,
        in_stock: avail >= comp.quantity,
        created_at: matchingRow ? matchingRow.createdAt || matchingRow.created_at : null,
      };

      formattedItems.push(formattedComp);
      groupFormattedItems.push(formattedComp);
    }

    subtotal += pricing.bundle_total;

    bundleGroups.push({
      bundle_id: bid,
      name_ar: pricing.name_ar,
      name_en: pricing.name_en,
      slug: pricing.slug,
      sku: pricing.sku,
      image: pricing.image_url,
      bundle_runs: runs,
      max_bundle_runs: maxBundleRuns === Infinity ? 0 : Math.max(runs, maxBundleRuns),
      original_total: pricing.original_total,
      bundle_total: pricing.bundle_total,
      savings_amount: pricing.savings_amount,
      discount_percent: pricing.effective_discount_percent,
      is_discount_active: pricing.is_discount_active,
      items: groupFormattedItems,
    });
  }

  return {
    id: cart.id,
    cart_token: cart.cart_token,
    status: cart.status,
    items: formattedItems,
    standalone_items: standaloneItems,
    bundle_groups: bundleGroups,
    items_count: itemsCount,
    subtotal: Math.round(subtotal * 100) / 100,
  };
}

class CartController {
  /**
   * GET /api/v1/cart
   * Returns current active cart with all item details and calculations
   */
  async getCart(req, res) {
    try {
      const { cart, token } = await getOrCreateCart(req);
      const fullCart = await loadFullCart(cart.id);

      return res.status(200).json({
        success: true,
        cart_token: token,
        cart: fullCart || { id: cart.id, cart_token: token, items: [], items_count: 0, subtotal: 0 },
        items_count: fullCart?.items_count || 0,
        subtotal: fullCart?.subtotal || 0,
      });
    } catch (error) {
      console.error('CartController.getCart error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve cart',
        error: error.message,
      });
    }
  }

  /**
   * POST /api/v1/cart/items
   * Add a product or bundle to the cart
   */
  async addItem(req, res) {
    try {
      const { cart, token } = await getOrCreateCart(req);
      const {
        product_id,
        bundle_id,
        quantity = 1,
        item_type = 'product',
      } = req.body;

      const qtyToAdd = Math.max(1, parseInt(quantity, 10) || 1);

      if (item_type === 'product') {
        if (!product_id) {
          return res.status(400).json({ success: false, message: 'product_id is required' });
        }

        const product = await Product.findByPk(product_id);
        if (!product || !product.is_active) {
          return res.status(404).json({ success: false, message: 'Product not found or unavailable' });
        }

        const availStock = Math.max(0, (Number(product.stock_quantity) || 0) - (Number(product.reserved_stock) || 0));
        if (availStock < 1) {
          return res.status(400).json({
            success: false,
            message: 'المنتج غير متوفر حالياً في المخزن',
            message_en: 'Product is currently out of stock',
          });
        }

        const unitPrice = product.sale_price ? Number(product.sale_price) : Number(product.original_price || 0);

        // Count units already in cart inside bundle groups so we don't exceed physical stock
        const bundleAllocRows = await CartItem.findAll({
          where: { cart_id: cart.id, product_id, bundle_id: { [Op.ne]: null } },
        });
        const bundleAllocatedQty = bundleAllocRows.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
        const remainingStandaloneStock = Math.max(0, availStock - bundleAllocatedQty);

        if (remainingStandaloneStock < 1) {
          return res.status(400).json({
            success: false,
            message: 'الكمية المتاحة من هذا المنتج محجوزة بالفعل داخل السلة',
            message_en: 'Available stock for this product is already in your cart',
          });
        }

        // Check if standalone product (bundle_id: null) is already in cart
        let existingItem = await CartItem.findOne({
          where: { cart_id: cart.id, product_id, item_type: 'product', bundle_id: null },
        });

        if (existingItem) {
          const newQty = existingItem.quantity + qtyToAdd;
          existingItem.quantity = Math.min(newQty, remainingStandaloneStock);
          existingItem.unit_price = unitPrice;
          await existingItem.save();
        } else {
          const finalQty = Math.min(qtyToAdd, remainingStandaloneStock);
          await CartItem.create({
            cart_id: cart.id,
            product_id,
            bundle_id: null,
            item_type: 'product',
            quantity: finalQty,
            unit_price: unitPrice,
          });
        }
      } else if (item_type === 'bundle') {
        if (!bundle_id) {
          return res.status(400).json({ success: false, message: 'bundle_id is required' });
        }

        const bundle = await Bundle.findByPk(bundle_id, {
          include: [
            {
              model: BundleItem,
              as: 'items',
              include: [{ model: Product, as: 'product' }],
            },
          ],
        });

        if (!bundle || !bundle.is_active || !Array.isArray(bundle.items) || bundle.items.length === 0) {
          return res.status(404).json({
            success: false,
            message: 'الباقة غير متوفرة حالياً',
            message_en: 'Bundle not found or unavailable',
          });
        }

        for (const bItem of bundle.items) {
          if (!bItem.product || !bItem.product.is_active) {
            return res.status(400).json({
              success: false,
              message: `أحد منتجات الباقة غير متاح حالياً`,
              message_en: 'One of the bundle products is currently unavailable',
            });
          }
        }

        // Existing rows for THIS bundle in cart vs OTHER rows in cart
        const allCartRows = await CartItem.findAll({ where: { cart_id: cart.id } });
        const thisBundleRows = allCartRows.filter((r) => String(r.bundle_id || '') === String(bundle.id));
        const otherCartRows = allCartRows.filter((r) => String(r.bundle_id || '') !== String(bundle.id));

        const otherQtyByProd = {};
        for (const r of otherCartRows) {
          if (r.product_id) {
            const pid = String(r.product_id);
            otherQtyByProd[pid] = (otherQtyByProd[pid] || 0) + (Number(r.quantity) || 0);
          }
        }

        let maxPossibleTotalRuns = Infinity;
        for (const bItem of bundle.items) {
          const prod = bItem.product;
          const avail = Math.max(0, (Number(prod.stock_quantity) || 0) - (Number(prod.reserved_stock) || 0));
          const remainingForThisBundle = Math.max(0, avail - (otherQtyByProd[String(prod.id)] || 0));
          const reqPerRun = Math.max(1, Number(bItem.quantity) || 1);
          const possible = Math.floor(remainingForThisBundle / reqPerRun);
          if (possible < maxPossibleTotalRuns) maxPossibleTotalRuns = possible;
        }
        if (maxPossibleTotalRuns === Infinity) maxPossibleTotalRuns = 0;

        let existingRuns = 0;
        if (thisBundleRows.length > 0) {
          const firstDef = bundle.items[0];
          const matchRow = thisBundleRows.find((r) => String(r.product_id) === String(firstDef.product_id));
          if (matchRow) {
            existingRuns = Math.max(
              1,
              Math.round((Number(matchRow.quantity) || 1) / Math.max(1, Number(firstDef.quantity) || 1))
            );
          } else {
            existingRuns = 1;
          }
        }

        if (maxPossibleTotalRuns < 1 || existingRuns >= maxPossibleTotalRuns) {
          return res.status(400).json({
            success: false,
            message: 'الكمية المتاحة من منتجات الباقة غير كافية في المخزون',
            message_en: 'Insufficient stock for bundle products',
          });
        }

        const targetRuns = Math.min(maxPossibleTotalRuns, existingRuns + qtyToAdd);
        const pricing = BundleService.computeBundleComponentPricing(bundle, targetRuns);

        // Remove any old/partial rows for this bundle and insert clean product rows linked by bundle_id
        if (thisBundleRows.length > 0) {
          await CartItem.destroy({ where: { cart_id: cart.id, bundle_id: bundle.id } });
        }

        for (const comp of pricing.components) {
          await CartItem.create({
            cart_id: cart.id,
            product_id: comp.product_id,
            bundle_id: bundle.id,
            item_type: 'product',
            quantity: comp.quantity,
            unit_price: comp.discounted_unit_price,
          });
        }
      }

      const fullCart = await loadFullCart(cart.id);

      return res.status(200).json({
        success: true,
        message: 'Item added to cart successfully',
        cart_token: token,
        cart: fullCart,
        items_count: fullCart?.items_count || 0,
        subtotal: fullCart?.subtotal || 0,
      });
    } catch (error) {
      console.error('CartController.addItem error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to add item to cart',
        error: error.message,
      });
    }
  }

  /**
   * PATCH /api/v1/cart/items/:id
   * Update quantity of an item
   */
  async updateItem(req, res) {
    try {
      const { cart, token } = await getOrCreateCart(req);
      const itemId = req.params.id;
      const { quantity } = req.body;

      const newQty = parseInt(quantity, 10);

      const cartItem = await CartItem.findOne({
        where: { id: itemId, cart_id: cart.id },
      });

      if (!cartItem) {
        return res.status(404).json({ success: false, message: 'Item not found in cart' });
      }

      if (cartItem.bundle_id) {
        return res.status(400).json({
          success: false,
          message: 'لا يمكن تعديل كمية منتجات الباقة من السلة',
          message_en: 'Bundle product quantities cannot be changed individually in cart',
        });
      }

      if (isNaN(newQty) || newQty <= 0) {
        await cartItem.destroy();
      } else {
        // Check stock if standalone product
        if (cartItem.item_type === 'product' && cartItem.product_id) {
          const product = await Product.findByPk(cartItem.product_id);
          if (product) {
            const availStock = Math.max(0, (Number(product.stock_quantity) || 0) - (Number(product.reserved_stock) || 0));
            const bundleAllocRows = await CartItem.findAll({
              where: { cart_id: cart.id, product_id: cartItem.product_id, bundle_id: { [Op.ne]: null } },
            });
            const bundleAllocatedQty = bundleAllocRows.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
            const maxAllowed = Math.max(1, availStock - bundleAllocatedQty);
            cartItem.quantity = Math.min(newQty, maxAllowed);
            if (product.sale_price) {
              cartItem.unit_price = Number(product.sale_price);
            }
          } else {
            cartItem.quantity = newQty;
          }
        } else {
          cartItem.quantity = newQty;
        }

        await cartItem.save();
      }

      const fullCart = await loadFullCart(cart.id);

      return res.status(200).json({
        success: true,
        message: 'Cart item updated',
        cart_token: token,
        cart: fullCart,
        items_count: fullCart?.items_count || 0,
        subtotal: fullCart?.subtotal || 0,
      });
    } catch (error) {
      console.error('CartController.updateItem error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update cart item',
        error: error.message,
      });
    }
  }

  /**
   * DELETE /api/v1/cart/items/:id
   * Remove a single item from the cart
   */
  async removeItem(req, res) {
    try {
      const { cart, token } = await getOrCreateCart(req);
      const itemId = req.params.id;

      const cartItem = await CartItem.findOne({
        where: { id: itemId, cart_id: cart.id },
      });

      if (cartItem && cartItem.bundle_id) {
        return res.status(400).json({
          success: false,
          message: 'لا يمكن حذف منتج منفرد من الباقة — يمكنك حذف الباقة بالكامل',
          message_en: 'Cannot remove a single product from a bundle; remove the bundle group instead',
        });
      }

      if (cartItem) {
        await cartItem.destroy();
      }

      const fullCart = await loadFullCart(cart.id);

      return res.status(200).json({
        success: true,
        message: 'Item removed from cart',
        cart_token: token,
        cart: fullCart,
        items_count: fullCart?.items_count || 0,
        subtotal: fullCart?.subtotal || 0,
      });
    } catch (error) {
      console.error('CartController.removeItem error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to remove item',
        error: error.message,
      });
    }
  }

  /**
   * PATCH /api/v1/cart/bundles/:bundleId
   * Update the number of sets (`bundle_runs`) of an entire bundle group in the cart
   */
  async updateBundleGroup(req, res) {
    try {
      const { cart, token } = await getOrCreateCart(req);
      const bundleId = req.params.bundleId;
      const newRuns = parseInt(req.body?.quantity, 10);

      if (!bundleId) {
        return res.status(400).json({ success: false, message: 'bundleId is required' });
      }

      if (isNaN(newRuns) || newRuns <= 0) {
        await CartItem.destroy({
          where: { cart_id: cart.id, bundle_id: bundleId },
        });
      } else {
        const bundle = await Bundle.findByPk(bundleId, {
          include: [
            {
              model: BundleItem,
              as: 'items',
              include: [{ model: Product, as: 'product' }],
            },
          ],
        });

        if (!bundle || !bundle.is_active || !Array.isArray(bundle.items) || bundle.items.length === 0) {
          return res.status(404).json({
            success: false,
            message: 'الباقة غير متوفرة حالياً',
            message_en: 'Bundle not found or unavailable',
          });
        }

        const otherRows = await CartItem.findAll({
          where: {
            cart_id: cart.id,
            [Op.or]: [{ bundle_id: null }, { bundle_id: { [Op.ne]: bundle.id } }],
          },
        });

        const otherQtyByProd = {};
        for (const r of otherRows) {
          if (r.product_id) {
            const pid = String(r.product_id);
            otherQtyByProd[pid] = (otherQtyByProd[pid] || 0) + (Number(r.quantity) || 0);
          }
        }

        let maxPossibleRuns = Infinity;
        for (const bItem of bundle.items) {
          const prod = bItem.product;
          if (!prod || !prod.is_active) {
            maxPossibleRuns = 0;
            break;
          }
          const avail = Math.max(0, (Number(prod.stock_quantity) || 0) - (Number(prod.reserved_stock) || 0));
          const remaining = Math.max(0, avail - (otherQtyByProd[String(prod.id)] || 0));
          const reqPerRun = Math.max(1, Number(bItem.quantity) || 1);
          const possible = Math.floor(remaining / reqPerRun);
          if (possible < maxPossibleRuns) maxPossibleRuns = possible;
        }
        if (maxPossibleRuns === Infinity) maxPossibleRuns = 0;

        if (maxPossibleRuns < 1) {
          return res.status(400).json({
            success: false,
            message: 'الكمية المتاحة من منتجات الباقة غير كافية في المخزون',
            message_en: 'Insufficient stock for bundle products',
          });
        }

        if (newRuns > maxPossibleRuns) {
          return res.status(400).json({
            success: false,
            message: `الحد الأقصى المتاح من هذه الباقة في المخزون هو ${maxPossibleRuns}`,
            message_en: `Maximum available stock for this bundle is ${maxPossibleRuns}`,
          });
        }

        const pricing = BundleService.computeBundleComponentPricing(bundle, newRuns);

        await CartItem.destroy({
          where: { cart_id: cart.id, bundle_id: bundle.id },
        });

        for (const comp of pricing.components) {
          await CartItem.create({
            cart_id: cart.id,
            product_id: comp.product_id,
            bundle_id: bundle.id,
            item_type: 'product',
            quantity: comp.quantity,
            unit_price: comp.discounted_unit_price,
          });
        }
      }

      const fullCart = await loadFullCart(cart.id);

      return res.status(200).json({
        success: true,
        message: 'Bundle quantity updated',
        cart_token: token,
        cart: fullCart,
        items_count: fullCart?.items_count || 0,
        subtotal: fullCart?.subtotal || 0,
      });
    } catch (error) {
      console.error('CartController.updateBundleGroup error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update bundle quantity',
        error: error.message,
      });
    }
  }

  /**
   * DELETE /api/v1/cart/bundles/:bundleId
   * Remove an entire bundle group (all its component products) from the cart
   */
  async removeBundleGroup(req, res) {
    try {
      const { cart, token } = await getOrCreateCart(req);
      const bundleId = req.params.bundleId;

      if (!bundleId) {
        return res.status(400).json({ success: false, message: 'bundleId is required' });
      }

      await CartItem.destroy({
        where: { cart_id: cart.id, bundle_id: bundleId },
      });

      const fullCart = await loadFullCart(cart.id);

      return res.status(200).json({
        success: true,
        message: 'Bundle removed from cart',
        cart_token: token,
        cart: fullCart,
        items_count: fullCart?.items_count || 0,
        subtotal: fullCart?.subtotal || 0,
      });
    } catch (error) {
      console.error('CartController.removeBundleGroup error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to remove bundle from cart',
        error: error.message,
      });
    }
  }

  /**
   * DELETE /api/v1/cart
   * Clear all items in active cart
   */
  async clearCart(req, res) {
    try {
      const { cart, token } = await getOrCreateCart(req);

      await CartItem.destroy({
        where: { cart_id: cart.id },
      });

      const fullCart = await loadFullCart(cart.id);

      return res.status(200).json({
        success: true,
        message: 'Cart cleared successfully',
        cart_token: token,
        cart: fullCart,
        items_count: 0,
        subtotal: 0,
      });
    } catch (error) {
      console.error('CartController.clearCart error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to clear cart',
        error: error.message,
      });
    }
  }
}

module.exports = new CartController();
