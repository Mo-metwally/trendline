const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Op, QueryTypes } = require('sequelize');
const {
  Product,
  Category,
  Brand,
  Tag,
  CategoryTag,
  ProductCategory,
  ProductTag,
  ProductImage,
  ProductReview,
  Bundle,
  BundleItem,
  sequelize,
} = require('../models');
const AutoCategorizationService = require('../services/autoCategorizationService');
const BundleService = require('../services/bundleService');
const {
  deleteLocalMediaFile,
  syncSingleEntityMedia,
  syncProductImagesMedia,
} = require('../utils/mediaStorage');
const {
  generateCategoryId,
  generateProductId,
  generateBundleId,
  generateProductSku,
  generateProductBarcodeEAN13,
  calculateEAN13CheckDigit,
} = require('../utils/idGenerator');

class CatalogController {
  // =================== PRODUCTS ===================

  /**
   * Auto-generate unique Product SKU & EAN-13 Barcode
   * GET /api/v1/catalog/products/generate-codes
   */
  static async generateProductCodes(req, res, next) {
    try {
      const { category_id, category_code } = req.query;
      let catCode = category_code || 'GEN';
      if (category_id && !category_code) {
        const cat = await Category.findByPk(category_id, { attributes: ['slug', 'id'] });
        if (cat?.slug) {
          catCode = cat.slug.slice(0, 4).toUpperCase();
        }
      }

      const sku = await generateProductSku({ Product }, catCode);
      const barcode = await generateProductBarcodeEAN13({ Product });

      return res.json({
        success: true,
        data: {
          sku,
          barcode,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Live uniqueness validator for SKU, Barcode, Slug, Name AR, Name EN
   * GET /api/v1/catalog/products/check-unique
   */
  static async checkProductUnique(req, res, next) {
    try {
      const { sku, barcode, slug, name_ar, name_en, exclude_id } = req.query;
      const conflicts = {};
      const baseWhere = exclude_id ? { id: { [Op.ne]: exclude_id } } : {};

      if (sku && sku.trim()) {
        const existsSku = await Product.findOne({
          where: { ...baseWhere, sku: sku.trim() },
          attributes: ['id', 'name_ar', 'name_en'],
        });
        if (existsSku) conflicts.sku = 'رمز SKU التعريفي مسجل مسبقاً لمنتج آخر';
      }

      if (barcode && barcode.trim()) {
        const existsBarcode = await Product.findOne({
          where: { ...baseWhere, barcode: barcode.trim() },
          attributes: ['id', 'name_ar', 'name_en'],
        });
        if (existsBarcode) conflicts.barcode = 'الباركود الدولي (EAN-13) مسجل مسبقاً لمنتج آخر';
      }

      if (slug && slug.trim()) {
        const existsSlug = await Product.findOne({
          where: { ...baseWhere, slug: slug.trim() },
          attributes: ['id'],
        });
        if (existsSlug) conflicts.slug = 'الرابط الدائم (Slug) مستخدم بالفعل لمنتج آخر';
      }

      if (name_ar && name_ar.trim()) {
        const existsNameAr = await Product.findOne({
          where: { ...baseWhere, name_ar: name_ar.trim() },
          attributes: ['id'],
        });
        if (existsNameAr) conflicts.name_ar = 'اسم المنتج بالعربية مسجل بالفعل لمنتج آخر';
      }

      if (name_en && name_en.trim()) {
        const existsNameEn = await Product.findOne({
          where: { ...baseWhere, name_en: name_en.trim() },
          attributes: ['id'],
        });
        if (existsNameEn) conflicts.name_en = 'اسم المنتج بالإنجليزية مسجل بالفعل لمنتج آخر';
      }

      const isUnique = Object.keys(conflicts).length === 0;
      return res.json({
        success: true,
        isUnique,
        conflicts,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * List Products with Filtering, Search & Pagination
   * GET /api/v1/catalog/products
   */
  static async getProducts(req, res, next) {
    try {
      const {
        search,
        category_id,
        brand_id,
        is_featured,
        is_active,
        stock_status,
        min_price,
        max_price,
        in_stock_only,
        on_sale_only,
        page = 1,
        limit = 12,
        sort = 'created_at_desc',
      } = req.query;

      const whereClause = {};
      const andConditions = [];

      // Filter by is_active status: 'true', 'false', or 'all'
      if (is_active !== undefined && is_active !== 'all') {
        whereClause.is_active = is_active === 'true' || is_active === true;
      } else if (is_active === undefined) {
        // Default to active only for storefront public view
        whereClause.is_active = true;
      }

      // Search across bilingual name, short desc, sku, barcode, custom ID, plus Brand, Category & Tag names
      if (search && search.trim()) {
        const trimmed = search.trim();
        const query = `%${trimmed}%`;

        const [matchedBrands, matchedCats, matchedTags] = await Promise.all([
          Brand.findAll({
            where: {
              [Op.or]: [
                { name_ar: { [Op.iLike]: query } },
                { name_en: { [Op.iLike]: query } },
              ],
            },
            attributes: ['id'],
            raw: true,
          }),
          Category.findAll({
            where: {
              [Op.or]: [
                { name_ar: { [Op.iLike]: query } },
                { name_en: { [Op.iLike]: query } },
              ],
            },
            attributes: ['id'],
            raw: true,
          }),
          Tag.findAll({
            where: {
              [Op.or]: [
                { name_ar: { [Op.iLike]: query } },
                { name_en: { [Op.iLike]: query } },
              ],
            },
            attributes: ['id'],
            raw: true,
          }),
        ]);

        const matchedBrandIds = matchedBrands.map((b) => b.id);
        const matchedCatIds = matchedCats.map((c) => c.id);
        const matchedTagIds = matchedTags.map((t) => t.id);

        const [catLinks, tagLinks] = await Promise.all([
          matchedCatIds.length > 0
            ? ProductCategory.findAll({
                where: { category_id: { [Op.in]: matchedCatIds } },
                attributes: ['product_id'],
                raw: true,
              })
            : [],
          matchedTagIds.length > 0
            ? ProductTag.findAll({
                where: { tag_id: { [Op.in]: matchedTagIds } },
                attributes: ['product_id'],
                raw: true,
              })
            : [],
        ]);

        const assocProdIds = [
          ...new Set([
            ...catLinks.map((r) => r.product_id),
            ...tagLinks.map((r) => r.product_id),
          ]),
        ];

        const orSearchClauses = [
          { id: trimmed },
          { name_ar: { [Op.iLike]: query } },
          { name_en: { [Op.iLike]: query } },
          { short_desc_ar: { [Op.iLike]: query } },
          { short_desc_en: { [Op.iLike]: query } },
          { sku: { [Op.iLike]: query } },
          { barcode: { [Op.iLike]: query } },
        ];

        if (matchedBrandIds.length > 0) {
          orSearchClauses.push({ brand_id: { [Op.in]: matchedBrandIds } });
        }
        if (assocProdIds.length > 0) {
          orSearchClauses.push({ id: { [Op.in]: assocProdIds } });
        }

        whereClause[Op.or] = orSearchClauses;
      }

      if (brand_id && brand_id !== 'all') whereClause.brand_id = brand_id;
      if (is_featured !== undefined && is_featured !== 'all') whereClause.is_featured = is_featured === 'true';

      // Effective Price filter (COALESCE(sale_price, original_price))
      if (min_price !== undefined && min_price !== '' && !Number.isNaN(Number(min_price))) {
        andConditions.push(
          sequelize.literal(`COALESCE("Product"."sale_price", "Product"."original_price") >= ${Number(min_price)}`)
        );
      }
      if (max_price !== undefined && max_price !== '' && !Number.isNaN(Number(max_price))) {
        andConditions.push(
          sequelize.literal(`COALESCE("Product"."sale_price", "Product"."original_price") <= ${Number(max_price)}`)
        );
      }

      // Stock status filter
      if (stock_status === 'in_stock') {
        andConditions.push(sequelize.literal('"Product"."stock_quantity" > "Product"."low_stock_threshold"'));
      } else if (stock_status === 'low_stock') {
        andConditions.push(
          sequelize.literal('"Product"."stock_quantity" > 0 AND "Product"."stock_quantity" <= "Product"."low_stock_threshold"')
        );
      } else if (stock_status === 'out_of_stock') {
        whereClause.stock_quantity = 0;
      } else if (in_stock_only === 'true') {
        andConditions.push(sequelize.literal('("Product"."stock_quantity" - "Product"."reserved_stock") > 0'));
      }

      // On sale / discounted filter
      if (on_sale_only === 'true') {
        andConditions.push(
          sequelize.literal(
            '(("Product"."sale_price" IS NOT NULL AND "Product"."sale_price" > 0 AND "Product"."sale_price" < "Product"."original_price") OR "Product"."discount_percent" > 0)'
          )
        );
      }

      // Category filter (supports root category + its subcategories safely with pagination)
      if (category_id && category_id !== 'all') {
        const targetCat = await Category.findOne({
          where: {
            [Op.or]: [
              { id: String(category_id) },
              { slug: String(category_id) },
            ],
          },
          include: [{ model: Category, as: 'subcategories', attributes: ['id'] }],
        });

        const matchingCatIds = targetCat
          ? [targetCat.id, ...(targetCat.subcategories || []).map((s) => s.id)]
          : [String(category_id)];

        const prodCatLinks = await ProductCategory.findAll({
          where: { category_id: { [Op.in]: matchingCatIds } },
          attributes: ['product_id'],
          raw: true,
        });

        const matchingProductIds = [...new Set(prodCatLinks.map((row) => row.product_id))];
        whereClause.id = { [Op.in]: matchingProductIds.length > 0 ? matchingProductIds : ['__NONE__'] };
      }

      if (andConditions.length > 0) {
        whereClause[Op.and] = andConditions;
      }

      // Comprehensive Sorting
      let order = [['created_at', 'DESC']];
      if (sort === 'created_at_desc') order = [['created_at', 'DESC']];
      if (sort === 'created_at_asc') order = [['created_at', 'ASC']];
      if (sort === 'price_asc') order = [[sequelize.literal('COALESCE("Product"."sale_price", "Product"."original_price")'), 'ASC']];
      if (sort === 'price_desc') order = [[sequelize.literal('COALESCE("Product"."sale_price", "Product"."original_price")'), 'DESC']];
      if (sort === 'discount_desc') order = [['discount_percent', 'DESC']];
      if (sort === 'stock_desc') order = [['stock_quantity', 'DESC']];
      if (sort === 'stock_asc') order = [['stock_quantity', 'ASC']];
      if (sort === 'rating') order = [['rating_avg', 'DESC']];
      if (sort === 'name_asc') order = [['name_ar', 'ASC']];
      if (sort === 'name_desc') order = [['name_ar', 'DESC']];

      const include = [
        { model: Brand, as: 'brand', attributes: ['id', 'name_ar', 'name_en', 'slug', 'logo_url'] },
        { model: ProductImage, as: 'images', attributes: ['id', 'image_url', 'alt_text_ar', 'alt_text_en', 'is_primary', 'sort_order'] },
        { model: Tag, as: 'tags', attributes: ['id', 'name_ar', 'name_en', 'slug'], through: { attributes: [] } },
        {
          model: Category,
          as: 'categories',
          attributes: ['id', 'name_ar', 'name_en', 'slug', 'parent_id'],
          through: { attributes: ['is_primary', 'is_auto_assigned'] },
        },
      ];

      const safePage = Math.max(1, Number(page) || 1);
      const safeLimit = Math.max(1, Math.min(200, Number(limit) || 12));
      const offset = (safePage - 1) * safeLimit;

      const { count, rows } = await Product.findAndCountAll({
        where: whereClause,
        include,
        order,
        limit: safeLimit,
        offset,
        distinct: true,
      });

      const localizedRows = rows.map((p) => res.localize(p));

      return res.status(200).json({
        success: true,
        count,
        page: safePage,
        limit: safeLimit,
        total_pages: Math.max(1, Math.ceil(count / safeLimit)),
        data: localizedRows,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get Single Product by Slug or ID
   * GET /api/v1/catalog/products/:identifier
   */
  static async getProductByIdentifier(req, res, next) {
    try {
      const { identifier } = req.params;

      const product = await Product.findOne({
        where: {
          [Op.or]: [
            { id: identifier },
            { slug: identifier },
          ],
        },
        include: [
          { model: Brand, as: 'brand' },
          {
            model: Category,
            as: 'categories',
            through: { attributes: ['is_primary', 'is_auto_assigned'] },
            include: [
              { model: Category, as: 'parent', attributes: ['id', 'name_ar', 'name_en', 'slug'] },
            ],
          },
          { model: Tag, as: 'tags', through: { attributes: [] } },
          { model: ProductImage, as: 'images' },
          {
            model: ProductReview,
            as: 'reviews',
            where: { is_approved: true },
            required: false,
            attributes: { exclude: ['client_token'] },
          },
        ],
      });

      if (!product) {
        return res.status(404).json({ success: false, message: 'Product not found' });
      }

      const localized = res.localize(product);
      if (Array.isArray(localized.images)) {
        localized.images.sort((a, b) => {
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          return (a.sort_order || 0) - (b.sort_order || 0);
        });
      }
      if (Array.isArray(localized.reviews)) {
        localized.reviews.sort(
          (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
        );
      }

      return res.status(200).json({
        success: true,
        data: localized,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create Product (Admin & ERP)
   * Automatically executes Hybrid Tag-to-Category synchronization
   * POST /api/v1/catalog/products
   */
  static async createProduct(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const {
        brand_id,
        name_ar,
        name_en,
        slug,
        sku,
        barcode,
        short_desc_ar,
        short_desc_en,
        description_ar,
        description_en,
        specifications,
        showcase_tabs,
        cost_price,
        original_price,
        sale_price,
        sale_ends_at,
        stock_quantity,
        low_stock_threshold = 5,
        is_featured,
        is_active,
        category_ids = [],
        primary_category_id,
        tag_ids = [],
        image_urls = [],
        video_urls = [],
      } = req.body;

      // Validate category requirement: at least one category is mandatory
      const allCategoryIds = Array.isArray(category_ids) && category_ids.length > 0
        ? category_ids
        : (primary_category_id ? [primary_category_id] : []);

      if (allCategoryIds.length === 0) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'يجب اختيار قسم واحد على الأقل للمنتج (Category is required)',
        });
      }

      const activePrimaryId = primary_category_id || allCategoryIds[0];

      let discount_percent = 0;
      if (sale_price && original_price && Number(original_price) > Number(sale_price)) {
        discount_percent = Math.round(((original_price - sale_price) / original_price) * 100);
      }

      // ================= UNICITY VALIDATION & AUTO-GENERATION =================
      // 1. Validate name_ar uniqueness
      if (name_ar && name_ar.trim()) {
        const dupNameAr = await Product.findOne({
          where: { name_ar: name_ar.trim() },
          attributes: ['id'],
          transaction: t,
        });
        if (dupNameAr) {
          await t.rollback();
          return res.status(409).json({
            success: false,
            field: 'name_ar',
            message: `اسم المنتج بالعربية "${name_ar.trim()}" مسجل مسبقاً لمنتج آخر! يرجى اختيار اسم غير مكرر.`,
          });
        }
      }

      // 2. Validate name_en uniqueness
      if (name_en && name_en.trim()) {
        const dupNameEn = await Product.findOne({
          where: { name_en: name_en.trim() },
          attributes: ['id'],
          transaction: t,
        });
        if (dupNameEn) {
          await t.rollback();
          return res.status(409).json({
            success: false,
            field: 'name_en',
            message: `اسم المنتج بالإنجليزية "${name_en.trim()}" مسجل مسبقاً لمنتج آخر (English name already exists)!`,
          });
        }
      }

      // 3. Validate slug uniqueness
      if (slug && slug.trim()) {
        const dupSlug = await Product.findOne({
          where: { slug: slug.trim() },
          attributes: ['id'],
          transaction: t,
        });
        if (dupSlug) {
          await t.rollback();
          return res.status(409).json({
            success: false,
            field: 'slug',
            message: `الرابط الدائم (Slug) "${slug.trim()}" مستخدم بالفعل لمنتج آخر!`,
          });
        }
      }

      // 4. SKU: Auto-generate if empty, otherwise validate uniqueness
      let finalSku = sku && sku.trim() ? sku.trim() : '';
      if (!finalSku) {
        let catCode = 'GEN';
        if (activePrimaryId) {
          const primCat = await Category.findByPk(activePrimaryId, { attributes: ['slug'], transaction: t });
          if (primCat?.slug) catCode = primCat.slug.slice(0, 4).toUpperCase();
        }
        finalSku = await generateProductSku({ Product }, catCode, t);
      } else {
        const dupSku = await Product.findOne({
          where: { sku: finalSku },
          attributes: ['id'],
          transaction: t,
        });
        if (dupSku) {
          await t.rollback();
          return res.status(409).json({
            success: false,
            field: 'sku',
            message: `رمز SKU التعريفي "${finalSku}" مسجل مسبقاً لمنتج آخر! يجب أن يكون كود SKU فريداً تماماً.`,
          });
        }
      }

      // 5. Barcode (EAN-13): Auto-generate if empty, otherwise validate uniqueness
      let finalBarcode = barcode && barcode.trim() ? barcode.trim() : '';
      if (!finalBarcode) {
        finalBarcode = await generateProductBarcodeEAN13({ Product }, t);
      } else {
        const dupBarcode = await Product.findOne({
          where: { barcode: finalBarcode },
          attributes: ['id'],
          transaction: t,
        });
        if (dupBarcode) {
          await t.rollback();
          return res.status(409).json({
            success: false,
            field: 'barcode',
            message: `الباركود الدولي (EAN-13) "${finalBarcode}" مسجل مسبقاً لمنتج آخر! يجب أن يكون الباركود فريداً تماماً.`,
          });
        }
      }

      const generatedId = await generateProductId({ Product }, t);

      const product = await Product.create({
        id: generatedId,
        brand_id: brand_id || null,
        name_ar,
        name_en,
        slug,
        sku: finalSku,
        barcode: finalBarcode,
        short_desc_ar: short_desc_ar || null,
        short_desc_en: short_desc_en || null,
        description_ar: description_ar || null,
        description_en: description_en || null,
        specifications: specifications || null,
        showcase_tabs: showcase_tabs || null,
        video_urls: Array.isArray(video_urls) ? video_urls : [],
        cost_price: cost_price || 0.00,
        original_price,
        sale_price: sale_price || null,
        sale_ends_at: sale_ends_at ? new Date(sale_ends_at) : null,
        discount_percent,
        stock_quantity: stock_quantity || 0,
        low_stock_threshold: low_stock_threshold || 5,
        is_featured: !!is_featured,
        is_active: is_active !== undefined ? !!is_active : true,
      }, { transaction: t });

      // Link All Assigned Categories (with primary designation)
      for (const catId of allCategoryIds) {
        await ProductCategory.findOrCreate({
          where: { product_id: product.id, category_id: catId },
          defaults: {
            product_id: product.id,
            category_id: catId,
            is_primary: String(catId) === String(activePrimaryId),
            is_auto_assigned: false,
          },
          transaction: t,
        });
      }

      // Link Explicit Tags
      for (const tagId of tag_ids) {
        await ProductTag.create({
          product_id: product.id,
          tag_id: tagId,
        }, { transaction: t });
      }

      // Save Images (renamed to prod-cover-ID / prod-[number]-ID)
      const canonicalUrls = await syncProductImagesMedia(product.id, [], image_urls);
      for (let i = 0; i < canonicalUrls.length; i++) {
        const img = image_urls[i];
        await ProductImage.create({
          product_id: product.id,
          image_url: canonicalUrls[i],
          alt_text_ar: (typeof img === 'object' && img?.alt_text_ar) || name_ar,
          alt_text_en: (typeof img === 'object' && img?.alt_text_en) || name_en,
          is_primary: i === 0,
          sort_order: i,
        }, { transaction: t });
      }

      // Execute Hybrid Tag-to-Category auto-linking
      if (activePrimaryId) {
        await AutoCategorizationService.copyCategoryTagsToProduct(product.id, activePrimaryId, t);
      } else if (tag_ids.length > 0) {
        await AutoCategorizationService.syncCategoriesFromTags(product.id, t);
      }

      await t.commit();

      const created = await Product.findByPk(product.id, {
        include: [
          { model: Category, as: 'categories' },
          { model: Tag, as: 'tags' },
          { model: ProductImage, as: 'images' },
        ],
      });

      return res.status(201).json({
        success: true,
        message: 'Product created and auto-categorized successfully',
        data: created,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Update Existing Product (Admin & ERP Full Edit)
   * PUT /api/v1/catalog/products/:id
   */
  static async updateProduct(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { id } = req.params;
      const product = await Product.findByPk(id, { transaction: t });

      if (!product) {
        await t.rollback();
        return res.status(404).json({
          success: false,
          message: 'المنتج غير موجود (Product not found)',
        });
      }

      const {
        brand_id,
        name_ar,
        name_en,
        slug,
        sku,
        barcode,
        short_desc_ar,
        short_desc_en,
        description_ar,
        description_en,
        specifications,
        showcase_tabs,
        cost_price,
        original_price,
        sale_price,
        sale_ends_at,
        stock_quantity,
        low_stock_threshold = 5,
        is_featured,
        is_active,
        category_ids = [],
        primary_category_id,
        tag_ids = [],
        image_urls,
        video_urls,
      } = req.body;

      const allCategoryIds =
        Array.isArray(category_ids) && category_ids.length > 0
          ? [...new Set(category_ids.map(String))]
          : primary_category_id
            ? [String(primary_category_id)]
            : [];

      if (allCategoryIds.length === 0) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'يجب اختيار قسم واحد على الأقل للمنتج (Category is required)',
        });
      }

      const activePrimaryId = String(primary_category_id || allCategoryIds[0]);

      let discount_percent = 0;
      const effectiveOriginal =
        original_price !== undefined ? Number(original_price) : Number(product.original_price);
      const effectiveSale =
        sale_price !== undefined ? (sale_price ? Number(sale_price) : null) : product.sale_price;

      if (effectiveSale && effectiveOriginal && effectiveOriginal > effectiveSale) {
        discount_percent = Math.round(((effectiveOriginal - effectiveSale) / effectiveOriginal) * 100);
      }

      // ================= UNICITY VALIDATION FOR UPDATE =================
      if (name_ar && name_ar.trim() && name_ar.trim() !== product.name_ar) {
        const dupNameAr = await Product.findOne({
          where: { id: { [Op.ne]: id }, name_ar: name_ar.trim() },
          attributes: ['id'],
          transaction: t,
        });
        if (dupNameAr) {
          await t.rollback();
          return res.status(409).json({
            success: false,
            field: 'name_ar',
            message: `اسم المنتج بالعربية "${name_ar.trim()}" مسجل مسبقاً لمنتج آخر!`,
          });
        }
      }

      if (name_en && name_en.trim() && name_en.trim() !== product.name_en) {
        const dupNameEn = await Product.findOne({
          where: { id: { [Op.ne]: id }, name_en: name_en.trim() },
          attributes: ['id'],
          transaction: t,
        });
        if (dupNameEn) {
          await t.rollback();
          return res.status(409).json({
            success: false,
            field: 'name_en',
            message: `اسم المنتج بالإنجليزية "${name_en.trim()}" مسجل مسبقاً لمنتج آخر!`,
          });
        }
      }

      if (slug && slug.trim() && slug.trim() !== product.slug) {
        const dupSlug = await Product.findOne({
          where: { id: { [Op.ne]: id }, slug: slug.trim() },
          attributes: ['id'],
          transaction: t,
        });
        if (dupSlug) {
          await t.rollback();
          return res.status(409).json({
            success: false,
            field: 'slug',
            message: `الرابط الدائم (Slug) "${slug.trim()}" مستخدم بالفعل لمنتج آخر!`,
          });
        }
      }

      let updatedSku = product.sku;
      if (sku !== undefined) {
        const cleanSku = sku ? sku.trim() : '';
        if (cleanSku && cleanSku !== product.sku) {
          const dupSku = await Product.findOne({
            where: { id: { [Op.ne]: id }, sku: cleanSku },
            attributes: ['id'],
            transaction: t,
          });
          if (dupSku) {
            await t.rollback();
            return res.status(409).json({
              success: false,
              field: 'sku',
              message: `رمز SKU التعريفي "${cleanSku}" مسجل مسبقاً لمنتج آخر!`,
            });
          }
          updatedSku = cleanSku;
        } else if (!cleanSku) {
          updatedSku = await generateProductSku({ Product }, 'GEN', t);
        }
      }

      let updatedBarcode = product.barcode;
      if (barcode !== undefined) {
        const cleanBarcode = barcode ? barcode.trim() : '';
        if (cleanBarcode && cleanBarcode !== product.barcode) {
          const dupBarcode = await Product.findOne({
            where: { id: { [Op.ne]: id }, barcode: cleanBarcode },
            attributes: ['id'],
            transaction: t,
          });
          if (dupBarcode) {
            await t.rollback();
            return res.status(409).json({
              success: false,
              field: 'barcode',
              message: `الباركود الدولي "${cleanBarcode}" مسجل مسبقاً لمنتج آخر!`,
            });
          }
          updatedBarcode = cleanBarcode;
        } else if (!cleanBarcode) {
          updatedBarcode = await generateProductBarcodeEAN13({ Product }, t);
        }
      }

      await product.update(
        {
          brand_id: brand_id !== undefined ? brand_id || null : product.brand_id,
          name_ar: name_ar !== undefined ? name_ar : product.name_ar,
          name_en: name_en !== undefined ? name_en : product.name_en,
          slug: slug !== undefined ? slug : product.slug,
          sku: updatedSku,
          barcode: updatedBarcode,
          short_desc_ar: short_desc_ar !== undefined ? short_desc_ar || null : product.short_desc_ar,
          short_desc_en: short_desc_en !== undefined ? short_desc_en || null : product.short_desc_en,
          description_ar:
            description_ar !== undefined ? description_ar || null : product.description_ar,
          description_en:
            description_en !== undefined ? description_en || null : product.description_en,
          specifications:
            specifications !== undefined ? specifications || null : product.specifications,
          showcase_tabs:
            showcase_tabs !== undefined ? showcase_tabs || null : product.showcase_tabs,
          video_urls: Array.isArray(video_urls) ? video_urls : product.video_urls || [],
          cost_price: cost_price !== undefined ? Number(cost_price) || 0 : product.cost_price,
          original_price: effectiveOriginal,
          sale_price: effectiveSale,
          sale_ends_at:
            sale_ends_at !== undefined
              ? sale_ends_at
                ? new Date(sale_ends_at)
                : null
              : product.sale_ends_at,
          discount_percent,
          stock_quantity:
            stock_quantity !== undefined ? Number(stock_quantity) || 0 : product.stock_quantity,
          low_stock_threshold:
            low_stock_threshold !== undefined
              ? Number(low_stock_threshold) || 5
              : product.low_stock_threshold,
          is_featured: is_featured !== undefined ? !!is_featured : product.is_featured,
          is_active: is_active !== undefined ? !!is_active : product.is_active,
        },
        { transaction: t }
      );

      // Sync Assigned Categories
      await ProductCategory.destroy({
        where: { product_id: product.id },
        transaction: t,
      });

      for (const catId of allCategoryIds) {
        await ProductCategory.findOrCreate({
          where: { product_id: product.id, category_id: catId },
          defaults: {
            product_id: product.id,
            category_id: catId,
            is_primary: String(catId) === activePrimaryId,
            is_auto_assigned: false,
          },
          transaction: t,
        });
      }

      // Sync Explicit Tags
      await ProductTag.destroy({
        where: { product_id: product.id },
        transaction: t,
      });

      const uniqueTagIds = [...new Set((Array.isArray(tag_ids) ? tag_ids : []).filter(Boolean))];
      for (const tagId of uniqueTagIds) {
        await ProductTag.findOrCreate({
          where: { product_id: product.id, tag_id: tagId },
          defaults: {
            product_id: product.id,
            tag_id: tagId,
          },
          transaction: t,
        });
      }

      // Sync Images if provided (replace removed files & normalize to prod-cover-ID / prod-[number]-ID)
      if (Array.isArray(image_urls)) {
        const existingImgs = await ProductImage.findAll({
          where: { product_id: product.id },
          attributes: ['image_url'],
          transaction: t,
        });
        const oldUrls = existingImgs.map((row) => row.image_url).filter(Boolean);
        const canonicalUrls = await syncProductImagesMedia(product.id, oldUrls, image_urls);

        await ProductImage.destroy({
          where: { product_id: product.id },
          transaction: t,
        });

        for (let i = 0; i < canonicalUrls.length; i++) {
          const img = image_urls[i];
          const urlStr = canonicalUrls[i];
          if (!urlStr) continue;
          await ProductImage.create(
            {
              product_id: product.id,
              image_url: urlStr,
              alt_text_ar: (typeof img === 'object' && img?.alt_text_ar) || product.name_ar,
              alt_text_en: (typeof img === 'object' && img?.alt_text_en) || product.name_en,
              is_primary: i === 0,
              sort_order: i,
            },
            { transaction: t }
          );
        }
      }

      // Execute Hybrid Tag-to-Category auto-linking
      if (activePrimaryId) {
        await AutoCategorizationService.copyCategoryTagsToProduct(product.id, activePrimaryId, t);
      }

      await t.commit();

      const updated = await Product.findByPk(product.id, {
        include: [
          { model: Brand, as: 'brand' },
          { model: Category, as: 'categories' },
          { model: Tag, as: 'tags' },
          { model: ProductImage, as: 'images' },
        ],
      });

      return res.status(200).json({
        success: true,
        message: 'Product updated successfully',
        data: updated,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Get Product Analytics / KPI counts for Admin
   * GET /api/v1/catalog/products/analytics
   */
  static async getProductAnalytics(req, res, next) {
    try {
      const totalCount = await Product.count();
      const activeCount = await Product.count({ where: { is_active: true } });
      const inactiveCount = await Product.count({ where: { is_active: false } });
      const featuredCount = await Product.count({ where: { is_featured: true } });

      const lowStockCount = await Product.count({
        where: sequelize.literal('stock_quantity > 0 AND stock_quantity <= low_stock_threshold'),
      });
      const outOfStockCount = await Product.count({
        where: { stock_quantity: 0 },
      });

      const [financials] = await sequelize.query(`
        SELECT 
          COALESCE(SUM(cost_price * stock_quantity), 0) AS total_cost_value,
          COALESCE(SUM(original_price * stock_quantity), 0) AS total_retail_value,
          COALESCE(SUM(stock_quantity), 0) AS total_inventory_units
        FROM products
      `);

      return res.status(200).json({
        success: true,
        data: {
          total: totalCount,
          active: activeCount,
          inactive: inactiveCount,
          featured: featuredCount,
          low_stock: lowStockCount,
          out_of_stock: outOfStockCount,
          inventory_units: Number(financials[0]?.total_inventory_units || 0),
          inventory_cost_value: Number(financials[0]?.total_cost_value || 0),
          inventory_retail_value: Number(financials[0]?.total_retail_value || 0),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Toggle Product Active/Inactive Status
   * PATCH /api/v1/catalog/products/:id/toggle
   */
  static async toggleProductStatus(req, res, next) {
    try {
      const { id } = req.params;
      const product = await Product.findByPk(id);
      if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
      await product.update({ is_active: !product.is_active });
      return res.status(200).json({ success: true, message: 'Status updated', data: product });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Toggle Product Featured Status
   * PATCH /api/v1/catalog/products/:id/featured
   */
  static async toggleProductFeatured(req, res, next) {
    try {
      const { id } = req.params;
      const product = await Product.findByPk(id);
      if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
      await product.update({ is_featured: !product.is_featured });
      return res.status(200).json({ success: true, message: 'Featured status updated', data: product });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Quick Update Product (Price, Sale Price, Stock, Flags)
   * PATCH /api/v1/catalog/products/:id/quick-update
   */
  static async quickUpdateProduct(req, res, next) {
    try {
      const { id } = req.params;
      const { stock_quantity, original_price, sale_price, is_active, is_featured } = req.body;
      const product = await Product.findByPk(id);
      if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

      const updates = {};
      if (stock_quantity !== undefined) updates.stock_quantity = Number(stock_quantity);
      if (original_price !== undefined) updates.original_price = Number(original_price);
      if (sale_price !== undefined) {
        updates.sale_price = sale_price ? Number(sale_price) : null;
        if (updates.sale_price && (updates.original_price || product.original_price)) {
          const orig = updates.original_price || product.original_price;
          updates.discount_percent = Math.round(((orig - updates.sale_price) / orig) * 100);
        } else {
          updates.discount_percent = 0;
        }
      }
      if (is_active !== undefined) updates.is_active = !!is_active;
      if (is_featured !== undefined) updates.is_featured = !!is_featured;

      await product.update(updates);
      return res.status(200).json({ success: true, message: 'Product updated successfully', data: product });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete Product
   * DELETE /api/v1/catalog/products/:id
   */
  static async deleteProduct(req, res, next) {
    try {
      const { id } = req.params;
      const product = await Product.findByPk(id, {
        include: [{ model: ProductImage, as: 'images', attributes: ['image_url'] }],
      });
      if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

      const urlsToDelete = [
        ...(Array.isArray(product.images) ? product.images.map((img) => img.image_url) : []),
        ...(Array.isArray(product.video_urls) ? product.video_urls : []),
      ];

      await product.destroy();

      for (const u of urlsToDelete) {
        await deleteLocalMediaFile(u);
      }

      return res.status(200).json({ success: true, message: 'Product deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Bulk Actions on Products (activate, deactivate, feature, unfeature, delete)
   * POST /api/v1/catalog/products/bulk-action
   */
  static async bulkProductAction(req, res, next) {
    try {
      const { action, product_ids = [] } = req.body;
      if (!Array.isArray(product_ids) || product_ids.length === 0) {
        return res.status(400).json({ success: false, message: 'No product IDs provided' });
      }

      if (action === 'activate') {
        await Product.update({ is_active: true }, { where: { id: product_ids } });
      } else if (action === 'deactivate') {
        await Product.update({ is_active: false }, { where: { id: product_ids } });
      } else if (action === 'feature') {
        await Product.update({ is_featured: true }, { where: { id: product_ids } });
      } else if (action === 'unfeature') {
        await Product.update({ is_featured: false }, { where: { id: product_ids } });
      } else if (action === 'delete') {
        const productsToDelete = await Product.findAll({
          where: { id: product_ids },
          include: [{ model: ProductImage, as: 'images', attributes: ['image_url'] }],
        });
        const urlsToDelete = [];
        for (const p of productsToDelete) {
          if (Array.isArray(p.images)) {
            p.images.forEach((img) => urlsToDelete.push(img.image_url));
          }
          if (Array.isArray(p.video_urls)) {
            p.video_urls.forEach((v) => urlsToDelete.push(v));
          }
        }
        await Product.destroy({ where: { id: product_ids } });
        for (const u of urlsToDelete) {
          await deleteLocalMediaFile(u);
        }
      } else {
        return res.status(400).json({ success: false, message: 'Invalid action' });
      }

      return res.status(200).json({ success: true, message: `Bulk action '${action}' applied successfully` });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Bulk Import Products, Numbered Media Folders (C1, C2..), Categories Hierarchy & Dynamic Specs
   * POST /api/v1/catalog/products/bulk-import-zip
   */
  static async bulkImportFromZip(req, res, next) {
    try {
      const { products = [] } = req.body;
      if (!Array.isArray(products) || products.length === 0) {
        return res.status(400).json({ success: false, message: 'لم يتم توفير أي منتجات للاستيراد' });
      }

      const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'products');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      const imported = [];
      const errors = [];

      const makeSafeSlug = (str, prefix = 'cat') => {
        const base = String(str || '')
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
          .replace(/^-+|-+$/g, '');
        const rand = Math.random().toString(36).substring(2, 6);
        return `${base || prefix}-${rand}`;
      };

      for (let idx = 0; idx < products.length; idx++) {
        const item = products[idx];
        const t = await sequelize.transaction();
        try {
          // 1. Validate Mandatory Bilingual Names & Price
          const nameAr = (item.name_ar || '').trim();
          const nameEn = (item.name_en || '').trim() || nameAr;
          if (!nameAr) {
            await t.rollback();
            errors.push({ index: idx, name: nameEn || `صف ${idx + 1}`, error: 'اسم المنتج بالعربية مطلوب' });
            continue;
          }

          const originalPrice = parseFloat(item.original_price);
          if (isNaN(originalPrice) || originalPrice <= 0) {
            await t.rollback();
            errors.push({ index: idx, name: nameAr, error: 'السعر الأساسي غير صالح' });
            continue;
          }

          // 2. Parent Category + Subcategories Hierarchy Resolution
          const assignedCategoryIds = [];
          const rawParentName = (item.parent_category || item.parent_category_name || item.category_name || '').trim();
          const rawParentNameEn = (item.parent_category_en || rawParentName).trim();
          let parentCat = null;

          if (item.parent_category_id) {
            parentCat = await Category.findByPk(item.parent_category_id, { transaction: t });
          }

          if (!parentCat && rawParentName) {
            parentCat = await Category.findOne({
              where: {
                parent_id: null,
                [Op.or]: [
                  { id: rawParentName },
                  { name_ar: rawParentName },
                  { name_en: { [Op.iLike]: rawParentName } },
                  { slug: { [Op.iLike]: rawParentName } },
                ],
              },
              transaction: t,
            });

            if (!parentCat) {
              let rootSlug = makeSafeSlug(rawParentNameEn || rawParentName, 'root');
              const existingRootSlug = await Category.findOne({ where: { slug: rootSlug }, transaction: t });
              if (existingRootSlug) {
                rootSlug = `${rootSlug}-${Date.now().toString(36).slice(-4)}`;
              }
              parentCat = await Category.create(
                {
                  id: 'cat_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
                  parent_id: null,
                  name_ar: rawParentName,
                  name_en: rawParentNameEn || rawParentName,
                  slug: rootSlug,
                  is_active: true,
                },
                { transaction: t }
              );
            }
          }

          if (parentCat) {
            assignedCategoryIds.push(String(parentCat.id));
          }

          // Resolve Subcategories under Parent Category (create if missing)
          const rawSubInput =
            item.subcategories ??
            item.subcategory_names ??
            item.subcategory_name ??
            item.sub_category ??
            null;

          const subNamesList = Array.isArray(rawSubInput)
            ? rawSubInput
            : typeof rawSubInput === 'string' && rawSubInput.trim()
            ? rawSubInput
                .split(/[|،;,]+/)
                .map((s) => s.trim())
                .filter(Boolean)
            : [];

          const subNamesEnList = Array.isArray(item.subcategory_names_en) ? item.subcategory_names_en : [];

          for (let sIdx = 0; sIdx < subNamesList.length; sIdx++) {
            const subAr = String(subNamesList[sIdx] || '').trim();
            if (!subAr) continue;
            const subEn = String(subNamesEnList[sIdx] || subAr).trim();

            let subCat = await Category.findOne({
              where: {
                ...(parentCat ? { parent_id: parentCat.id } : {}),
                [Op.or]: [
                  { id: subAr },
                  { name_ar: subAr },
                  { name_en: { [Op.iLike]: subAr } },
                  { slug: { [Op.iLike]: subAr } },
                ],
              },
              transaction: t,
            });

            if (!subCat) {
              let subSlug = makeSafeSlug(subEn || subAr, 'sub');
              const existingSubSlug = await Category.findOne({ where: { slug: subSlug }, transaction: t });
              if (existingSubSlug) {
                subSlug = `${subSlug}-${Date.now().toString(36).slice(-4)}-${Math.random().toString(36).substring(2, 4)}`;
              }
              subCat = await Category.create(
                {
                  id: 'sub_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
                  parent_id: parentCat ? parentCat.id : null,
                  name_ar: subAr,
                  name_en: subEn || subAr,
                  slug: subSlug,
                  is_active: true,
                },
                { transaction: t }
              );
            }

            if (subCat && !assignedCategoryIds.includes(String(subCat.id))) {
              assignedCategoryIds.push(String(subCat.id));
            }
          }

          // 3. Brand handling (verify brand_id exists in current DB; otherwise find or auto-create by name)
          let brandId = null;
          if (item.brand_id) {
            const existingBrandById = await Brand.findByPk(item.brand_id, { transaction: t });
            if (existingBrandById) {
              brandId = existingBrandById.id;
            }
          }

          const rawBrandName = item.brand_name || item.brand || '';
          if (!brandId && rawBrandName && String(rawBrandName).trim()) {
            const bName = String(rawBrandName).trim();
            const bNameEn = String(item.brand_name_en || bName).trim();
            let brand = await Brand.findOne({
              where: {
                [Op.or]: [
                  { name_ar: bName },
                  { name_en: { [Op.iLike]: bName } },
                  { name_en: { [Op.iLike]: bNameEn } },
                ],
              },
              transaction: t,
            });
            if (!brand) {
              let brandSlug = makeSafeSlug(bNameEn, 'brand');
              const existingBrandSlug = await Brand.findOne({ where: { slug: brandSlug }, transaction: t });
              if (existingBrandSlug) {
                brandSlug = `${brandSlug}-${Date.now().toString(36).slice(-4)}-${Math.random().toString(36).substring(2, 4)}`;
              }
              brand = await Brand.create(
                {
                  name_ar: bName,
                  name_en: bNameEn,
                  slug: brandSlug,
                  logo_url: item.brand_logo_url || '/assets/placeholder-tech.png',
                  is_active: true,
                },
                { transaction: t }
              );
            }
            brandId = brand.id;
          }

          // 4. Slug uniqueness
          let slug = (item.slug || '').trim();
          if (!slug) {
            slug = nameEn
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '');
            if (!slug) slug = 'prod-' + Date.now().toString(36);
          }
          const existingSlug = await Product.findOne({ where: { slug }, transaction: t });
          if (existingSlug) {
            slug = `${slug}-${Date.now().toString(36).slice(-4)}-${Math.random().toString(36).substring(2, 5)}`;
          }

          // 5. Optional SKU (Auto-generated if omitted or duplicate)
          let sku = (item.sku || '').trim();
          if (sku) {
            const existingSku = await Product.findOne({ where: { sku }, transaction: t });
            if (existingSku) {
              sku = await generateProductSku({ Product }, 'ZIP', t);
            }
          } else {
            sku = await generateProductSku({ Product }, 'ZIP', t);
          }

          // 6. Optional EAN-13 Barcode (Auto-generated if omitted or duplicate)
          let barcode = (item.barcode || '').trim();
          if (barcode) {
            const existingBarcode = await Product.findOne({ where: { barcode }, transaction: t });
            if (existingBarcode) {
              barcode = await generateProductBarcodeEAN13({ Product }, t);
            }
          } else {
            barcode = await generateProductBarcodeEAN13({ Product }, t);
          }

          // 7. Optional Product ID (Auto-generated if omitted or duplicate)
          let productId = (item.id || '').trim();
          if (productId) {
            const existingId = await Product.findByPk(productId, { transaction: t });
            if (existingId) {
              productId = await generateProductId({ Product }, t);
            }
          } else {
            productId = await generateProductId({ Product }, t);
          }

          const salePrice =
            item.sale_price !== undefined && item.sale_price !== null && item.sale_price !== '' && !isNaN(parseFloat(item.sale_price))
              ? parseFloat(item.sale_price)
              : null;
          let discountPercent = 0;
          if (salePrice && originalPrice > salePrice) {
            discountPercent = Math.round(((originalPrice - salePrice) / originalPrice) * 100);
          }

          // 8. Dynamic Bilingual Technical Specifications (supports array, { items: [] }, or key-value object)
          let normalizedSpecs = null;
          if (Array.isArray(item.specifications) && item.specifications.length > 0) {
            normalizedSpecs = item.specifications
              .map((sp) => ({
                key_ar: String(sp.key_ar || sp.key || '').trim(),
                key_en: String(sp.key_en || sp.key_ar || sp.key || '').trim(),
                value_ar: String(sp.value_ar || sp.value || '').trim(),
                value_en: String(sp.value_en || sp.value_ar || sp.value || '').trim(),
                key: String(sp.key_ar || sp.key || '').trim(),
                value: String(sp.value_ar || sp.value || '').trim(),
              }))
              .filter((sp) => sp.key_ar || sp.value_ar);
          } else if (item.specifications && typeof item.specifications === 'object') {
            if (Array.isArray(item.specifications.items) && item.specifications.items.length > 0) {
              normalizedSpecs = item.specifications;
            } else if (Object.keys(item.specifications).length > 0) {
              normalizedSpecs = item.specifications;
            }
          }

          // 9. Video URLs (uploaded via formatFactory + /api/upload)
          const cleanVideoUrls = Array.isArray(item.video_urls)
            ? item.video_urls.filter((u) => typeof u === 'string' && u.trim())
            : [];

          // 10. Create Product (with full metadata fidelity)
          const parsedRatingAvg =
            item.rating_avg !== undefined && item.rating_avg !== null && !isNaN(Number(item.rating_avg))
              ? Math.min(5, Math.max(1, Number(item.rating_avg))).toFixed(2)
              : '5.00';
          const parsedReviewsCount =
            item.reviews_count !== undefined && item.reviews_count !== null && !isNaN(parseInt(item.reviews_count, 10))
              ? Math.max(0, parseInt(item.reviews_count, 10))
              : 0;

          const product = await Product.create(
            {
              id: productId,
              brand_id: brandId,
              name_ar: nameAr,
              name_en: nameEn,
              slug,
              sku,
              barcode,
              cost_price: item.cost_price ? parseFloat(item.cost_price) || 0 : 0,
              original_price: originalPrice,
              sale_price: salePrice,
              sale_ends_at: item.sale_ends_at ? new Date(item.sale_ends_at) : null,
              discount_percent: discountPercent,
              stock_quantity: item.stock_quantity !== undefined ? parseInt(item.stock_quantity, 10) || 0 : 0,
              low_stock_threshold: item.low_stock_threshold ? parseInt(item.low_stock_threshold, 10) : 5,
              short_desc_ar: item.short_desc_ar || null,
              short_desc_en: item.short_desc_en || item.short_desc_ar || null,
              description_ar: item.description_ar || null,
              description_en: item.description_en || item.description_ar || null,
              specifications: normalizedSpecs,
              showcase_tabs: item.showcase_tabs && typeof item.showcase_tabs === 'object' ? item.showcase_tabs : null,
              video_urls: cleanVideoUrls,
              rating_avg: parsedRatingAvg,
              reviews_count: parsedReviewsCount,
              is_active: item.is_active !== undefined ? !!item.is_active : true,
              is_featured: !!item.is_featured,
            },
            { transaction: t }
          );

          // 11. Link Assigned Categories (Parent + Subcategories)
          const primaryCatId =
            assignedCategoryIds.length > 1
              ? assignedCategoryIds[1] // First subcategory as primary leaf
              : assignedCategoryIds[0] || null;

          for (const catId of assignedCategoryIds) {
            await ProductCategory.findOrCreate({
              where: { product_id: product.id, category_id: catId },
              defaults: {
                product_id: product.id,
                category_id: catId,
                is_primary: String(catId) === String(primaryCatId),
                is_auto_assigned: false,
              },
              transaction: t,
            });
          }

          if (primaryCatId) {
            await AutoCategorizationService.copyCategoryTagsToProduct(product.id, primaryCatId, t);
          }

          // 11b. Restore explicit tags if exported
          const rawTags = Array.isArray(item.tags) ? item.tags : [];
          for (const tagEntry of rawTags) {
            const tagAr = String(typeof tagEntry === 'string' ? tagEntry : tagEntry?.name_ar || tagEntry?.name_en || '').trim();
            const tagEn = String(typeof tagEntry === 'string' ? tagEntry : tagEntry?.name_en || tagAr).trim();
            if (!tagAr) continue;
            let tagRow = await Tag.findOne({
              where: { [Op.or]: [{ name_ar: tagAr }, { name_en: { [Op.iLike]: tagEn } }] },
              transaction: t,
            });
            if (!tagRow) {
              tagRow = await Tag.create(
                { name_ar: tagAr, name_en: tagEn || tagAr, slug: makeSafeSlug(tagEn || tagAr, 'tag') },
                { transaction: t }
              );
            }
            await ProductTag.findOrCreate({
              where: { product_id: product.id, tag_id: tagRow.id },
              defaults: { product_id: product.id, tag_id: tagRow.id },
              transaction: t,
            });
          }

          // 11c. Restore reviews if exported
          if (Array.isArray(item.reviews) && item.reviews.length > 0) {
            for (const rev of item.reviews) {
              if (!rev?.guest_name || !rev?.rating) continue;
              await ProductReview.create(
                {
                  product_id: product.id,
                  guest_name: String(rev.guest_name).slice(0, 100),
                  rating: Math.min(5, Math.max(1, Math.round(Number(rev.rating)))),
                  comment: rev.comment || null,
                  language: rev.language === 'en' ? 'en' : 'ar',
                  is_approved: rev.is_approved !== false,
                },
                { transaction: t }
              );
            }
          }

          // 12. Save Product Images (C1 = index 0 = Cover Image is_primary: true)
          const directUrls = Array.isArray(item.image_urls) ? item.image_urls : [];
          const legacyImages = Array.isArray(item.images) ? item.images : [];
          const combinedImages = [
            ...directUrls.map((u) => (typeof u === 'string' ? { image_url: u } : u)),
            ...legacyImages,
          ];

          for (let imgIdx = 0; imgIdx < combinedImages.length; imgIdx++) {
            const imgItem = combinedImages[imgIdx];
            let imageUrl = '';

            if (imgItem?.image_url) {
              imageUrl = imgItem.image_url;
            } else if (imgItem?.dataBase64) {
              const cleanBase64 = imgItem.dataBase64.replace(/^data:image\/[\w+.-]+;base64,/, '');
              const buffer = Buffer.from(cleanBase64, 'base64');
              const ext = imgItem.extension || path.extname(imgItem.filename || '') || '.webp';
              const filename =
                imgIdx === 0
                  ? `prod-cover-${product.id}${ext}`
                  : `prod-${imgIdx}-${product.id}${ext}`;
              const filePath = path.join(uploadsDir, filename);
              fs.writeFileSync(filePath, buffer);
              imageUrl = `/uploads/products/${filename}`;
            }

            if (imageUrl) {
              await ProductImage.create(
                {
                  product_id: product.id,
                  image_url: imageUrl,
                  alt_text_ar: nameAr,
                  alt_text_en: nameEn,
                  is_primary: imgIdx === 0,
                  sort_order: imgIdx,
                },
                { transaction: t }
              );
            }
          }

          await t.commit();
          imported.push({ id: product.id, sku: product.sku, name_ar: product.name_ar });
        } catch (itemErr) {
          await t.rollback();
          console.error(`Error importing product at index ${idx}:`, itemErr);
          errors.push({ index: idx, name: item.name_ar || `صف ${idx + 1}`, error: itemErr.message });
        }
      }

      return res.status(200).json({
        success: true,
        message: `تم استيراد ${imported.length} منتج بنجاح${errors.length > 0 ? ` مع ${errors.length} خطأ` : ''}`,
        count: imported.length,
        imported,
        errors,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Fetch products for bulk export (All, Selected, or Category)
   * GET /api/v1/catalog/products/export-all
   */
  static async getProductsForExport(req, res, next) {
    try {
      const { scope = 'all', ids, category_id } = req.query;
      const whereClause = {};

      if (scope === 'selected' && ids) {
        const idList = ids.split(',').map((id) => id.trim()).filter(Boolean);
        whereClause.id = { [Op.in]: idList };
      }

      const include = [
        {
          model: Category,
          as: 'categories',
          through: { attributes: ['is_primary', 'is_auto_assigned'] },
          attributes: ['id', 'parent_id', 'name_ar', 'name_en', 'slug'],
        },
        {
          model: Brand,
          as: 'brand',
          attributes: ['id', 'name_ar', 'name_en', 'slug', 'logo_url'],
        },
        {
          model: ProductImage,
          as: 'images',
          attributes: ['id', 'image_url', 'alt_text_ar', 'alt_text_en', 'is_primary', 'sort_order'],
        },
        {
          model: Tag,
          as: 'tags',
          through: { attributes: [] },
          attributes: ['id', 'name_ar', 'name_en', 'slug'],
        },
        {
          model: ProductReview,
          as: 'reviews',
          required: false,
          attributes: ['guest_name', 'rating', 'comment', 'language', 'is_approved', 'created_at'],
        },
      ];

      if (scope === 'category' && category_id && category_id !== 'all') {
        include[0].where = { id: category_id };
      }

      const products = await Product.findAll({
        where: whereClause,
        include,
        order: [['created_at', 'DESC']],
      });

      return res.status(200).json({
        success: true,
        count: products.length,
        data: products,
      });
    } catch (err) {
      next(err);
    }
  }

  // =================== CATEGORIES ===================

  /**
   * Get Hierarchical Category Tree
   * GET /api/v1/catalog/categories/tree
   */
  static async getCategoryTree(req, res, next) {
    try {
      const tree = await Category.findAll({
        where: { parent_id: null, is_active: true },
        include: [
          {
            model: Category,
            as: 'subcategories',
            where: { is_active: true },
            required: false,
            include: [{ model: Tag, as: 'tags', through: { attributes: [] } }],
          },
          { model: Tag, as: 'tags', through: { attributes: [] } },
        ],
        order: [
          ['sort_order', 'ASC'],
          [{ model: Category, as: 'subcategories' }, 'sort_order', 'ASC'],
        ],
      });

      return res.status(200).json({
        success: true,
        data: res.localize(tree),
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get Categories with their Latest 4 Products for Home Screen Grid
   * GET /api/v1/catalog/home-categories
   */
  static async getHomeCategories(req, res, next) {
    try {
      const catInclude = [
        {
          model: Product,
          as: 'products',
          where: { is_active: true },
          required: false,
          include: [{ model: ProductImage, as: 'images', required: false }],
        },
        {
          model: Category,
          as: 'subcategories',
          where: { is_active: true },
          required: false,
          include: [
            {
              model: Product,
              as: 'products',
              where: { is_active: true },
              required: false,
              include: [{ model: ProductImage, as: 'images', required: false }],
            },
          ],
        },
      ];

      let categories = await Category.findAll({
        where: { is_active: true, show_in_home_grid: true },
        order: [['sort_order', 'ASC'], ['id', 'ASC']],
        include: catInclude,
      });

      if (!categories || categories.length === 0) {
        categories = await Category.findAll({
          where: { is_active: true, parent_id: null },
          order: [['sort_order', 'ASC'], ['id', 'ASC']],
          limit: 6,
          include: catInclude,
        });
      }

      const data = categories.map((cat) => {
        const directProducts = cat.products || [];
        const subProducts = (cat.subcategories || []).flatMap((sub) => sub.products || []);
        const uniqueMap = new Map();
        [...directProducts, ...subProducts].forEach((p) => {
          if (p && p.id && !uniqueMap.has(p.id)) {
            uniqueMap.set(p.id, p);
          }
        });
        const sortedProducts = Array.from(uniqueMap.values()).sort(
          (a, b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0)
        );
        return {
          id: cat.id,
          name_ar: cat.name_ar,
          name_en: cat.name_en,
          slug: cat.slug,
          icon_url: cat.icon_url,
          image_url: cat.image_url,
          starting_price: cat.starting_price,
          sort_order: cat.sort_order,
          products: sortedProducts.slice(0, 4).map((p) => ({
            id: p.id,
            name_ar: p.name_ar,
            name_en: p.name_en,
            slug: p.slug,
            sale_price: p.sale_price,
            original_price: p.original_price,
            image: p.images?.find((img) => img.is_primary)?.image_url || p.images?.[0]?.image_url || '/assets/placeholder-tech.png',
          })),
        };
      });

      return res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create Category with Rule Tags
   * POST /api/v1/catalog/categories
   */
  static async createCategory(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const {
        parent_id,
        name_ar,
        name_en,
        slug,
        description_ar,
        description_en,
        icon_url,
        image_url,
        starting_price,
        show_in_home_grid,
        sort_order,
        tag_ids = [],
      } = req.body;

      const isSub = !!parent_id;
      const categoryId = await generateCategoryId(isSub, { Category }, t);
      const catPrefix = isSub ? 'supCat' : 'cat';

      const finalImageUrl = await syncSingleEntityMedia(null, image_url, 'categories', `${catPrefix}-${categoryId}`);
      const finalIconUrl = await syncSingleEntityMedia(null, icon_url, 'categories', `${catPrefix}-icon-${categoryId}`);

      const category = await Category.create({
        id: categoryId,
        parent_id: parent_id || null,
        name_ar,
        name_en,
        slug,
        description_ar,
        description_en,
        icon_url: finalIconUrl,
        image_url: finalImageUrl,
        starting_price,
        show_in_home_grid: !!show_in_home_grid,
        sort_order: sort_order || 0,
        is_active: true,
      }, { transaction: t });

      for (const tagId of tag_ids) {
        await CategoryTag.create({
          category_id: category.id,
          tag_id: tagId,
        }, { transaction: t });
      }

      // Support inline subcategories creation
      const { subcategories = [] } = req.body;
      if (Array.isArray(subcategories) && subcategories.length > 0) {
        for (const sub of subcategories) {
          if (sub.name_ar && sub.name_en) {
            const subSlug = sub.slug || sub.name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
            const subId = await generateCategoryId(true, { Category }, t);
            const createdSub = await Category.create({
              id: subId,
              parent_id: category.id,
              name_ar: sub.name_ar,
              name_en: sub.name_en,
              slug: subSlug,
              description_ar: sub.description_ar || null,
              description_en: sub.description_en || null,
              icon_url: sub.icon_url || null,
              starting_price: sub.starting_price || null,
              sort_order: sub.sort_order || 0,
              show_in_home_grid: !!sub.show_in_home_grid,
              is_active: true,
            }, { transaction: t });

            if (Array.isArray(sub.tag_ids)) {
              for (const tid of sub.tag_ids) {
                await CategoryTag.create({ category_id: createdSub.id, tag_id: tid }, { transaction: t });
              }
            }
          }
        }
      }

      await t.commit();

      const created = await Category.findByPk(category.id, {
        include: [
          { model: Category, as: 'parent' },
          { model: Tag, as: 'tags', through: { attributes: [] } },
        ],
      });

      return res.status(201).json({
        success: true,
        message: 'Category created successfully with tag mapping rules',
        data: created,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Get All Categories with full admin & storefront details (flat & hierarchical)
   * GET /api/v1/catalog/categories
   */
  static async getAllCategories(req, res, next) {
    try {
      const categories = await Category.findAll({
        include: [
          { model: Category, as: 'parent', attributes: ['id', 'name_ar', 'name_en', 'slug'] },
          {
            model: Category,
            as: 'subcategories',
            attributes: ['id', 'name_ar', 'name_en', 'slug', 'is_active', 'starting_price', 'icon_url', 'image_url', 'description_ar', 'description_en', 'sort_order'],
          },
          { model: Tag, as: 'tags', through: { attributes: [] } },
          { model: Product, as: 'products', attributes: ['id'] },
        ],
        order: [
          ['parent_id', 'ASC NULLS FIRST'],
          ['sort_order', 'ASC'],
          ['name_ar', 'ASC'],
        ],
      });

      // Map category ID -> Set of product IDs for accurate rollup on root categories
      const catProductIdsMap = new Map();
      categories.forEach((cat) => {
        const set = new Set((cat.products || []).map((p) => p.id));
        catProductIdsMap.set(cat.id, set);
      });

      const formatted = categories.map((cat) => {
        const json = cat.toJSON();
        const directSet = new Set(catProductIdsMap.get(cat.id) || []);
        const directCount = directSet.size;

        if (Array.isArray(json.subcategories) && json.subcategories.length > 0) {
          json.subcategories = json.subcategories.map((sub) => {
            const subSet = catProductIdsMap.get(sub.id) || new Set();
            subSet.forEach((pid) => directSet.add(pid));
            return {
              ...sub,
              products_count: subSet.size,
            };
          });
        }

        json.direct_products_count = directCount;
        json.products_count = directSet.size;
        delete json.products;
        return json;
      });

      return res.status(200).json({
        success: true,
        count: formatted.length,
        data: formatted,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get Single Category by ID or Slug
   * GET /api/v1/catalog/categories/:id
   */
  static async getCategoryById(req, res, next) {
    try {
      const { id } = req.params;
      const category = await Category.findOne({
        where: {
          [Op.or]: [
            { id: String(id) },
            { slug: String(id) },
          ],
        },
        include: [
          {
            model: Category,
            as: 'parent',
            attributes: ['id', 'name_ar', 'name_en', 'slug', 'icon_url', 'image_url'],
            include: [
              {
                model: Category,
                as: 'subcategories',
                attributes: ['id', 'name_ar', 'name_en', 'slug', 'is_active', 'starting_price', 'icon_url', 'image_url', 'sort_order'],
              },
            ],
          },
          {
            model: Category,
            as: 'subcategories',
            attributes: ['id', 'name_ar', 'name_en', 'slug', 'is_active', 'starting_price', 'icon_url', 'image_url', 'description_ar', 'description_en', 'sort_order'],
            include: [
              { model: Product, as: 'products', attributes: ['id'] },
            ],
          },
          { model: Tag, as: 'tags', through: { attributes: [] } },
          { model: Product, as: 'products', attributes: ['id'] },
        ],
      });
      if (!category) {
        return res.status(404).json({ success: false, message: 'Category not found' });
      }

      const json = category.toJSON();
      const allProductIds = new Set((json.products || []).map((p) => p.id));
      if (Array.isArray(json.subcategories)) {
        json.subcategories = json.subcategories.map((sub) => {
          const subIds = (sub.products || []).map((p) => p.id);
          subIds.forEach((pid) => allProductIds.add(pid));
          const { products, ...restSub } = sub;
          return {
            ...restSub,
            products_count: subIds.length,
          };
        });
      }
      json.products_count = allProductIds.size;
      delete json.products;

      return res.status(200).json({ success: true, data: json });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update Category
   * PUT /api/v1/catalog/categories/:id
   */
  static async updateCategory(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { id } = req.params;
      const {
        parent_id,
        name_ar,
        name_en,
        slug,
        description_ar,
        description_en,
        icon_url,
        image_url,
        starting_price,
        show_in_home_grid,
        sort_order,
        is_active,
        tag_ids,
      } = req.body;

      const category = await Category.findByPk(id, { transaction: t });
      if (!category) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'Category not found' });
      }

      // Prevent category from being its own parent
      if (parent_id && String(parent_id) === String(id)) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'Category cannot be its own parent' });
      }

      const nextParentId = parent_id !== undefined ? (parent_id ? parent_id : null) : category.parent_id;
      const catPrefix = nextParentId ? 'supCat' : 'cat';

      const nextImageUrl =
        image_url !== undefined
          ? await syncSingleEntityMedia(category.image_url, image_url, 'categories', `${catPrefix}-${category.id}`)
          : category.image_url;
      const nextIconUrl =
        icon_url !== undefined
          ? await syncSingleEntityMedia(category.icon_url, icon_url, 'categories', `${catPrefix}-icon-${category.id}`)
          : category.icon_url;

      await category.update({
        parent_id: nextParentId,
        name_ar: name_ar || category.name_ar,
        name_en: name_en || category.name_en,
        slug: slug || category.slug,
        description_ar: description_ar !== undefined ? description_ar : category.description_ar,
        description_en: description_en !== undefined ? description_en : category.description_en,
        icon_url: nextIconUrl,
        image_url: nextImageUrl,
        starting_price: starting_price !== undefined ? starting_price : category.starting_price,
        show_in_home_grid: show_in_home_grid !== undefined ? !!show_in_home_grid : category.show_in_home_grid,
        sort_order: sort_order !== undefined ? Number(sort_order) : category.sort_order,
        is_active: is_active !== undefined ? !!is_active : category.is_active,
      }, { transaction: t });

      // Update Tag mappings if provided
      if (Array.isArray(tag_ids)) {
        await CategoryTag.destroy({ where: { category_id: id }, transaction: t });
        for (const tagId of tag_ids) {
          await CategoryTag.create({
            category_id: id,
            tag_id: tagId,
          }, { transaction: t });
        }
      }

      // Handle subcategories creation/updating if provided
      const { subcategories } = req.body;
      if (Array.isArray(subcategories)) {
        for (const sub of subcategories) {
          if (sub.name_ar && sub.name_en) {
            const subSlug = sub.slug || sub.name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
            if (sub.id) {
              await Category.update({
                name_ar: sub.name_ar,
                name_en: sub.name_en,
                slug: subSlug,
                starting_price: sub.starting_price || null,
              }, { where: { id: sub.id, parent_id: id }, transaction: t });
            } else {
              const subId = await generateCategoryId(true, { Category }, t);
              await Category.create({
                id: subId,
                parent_id: id,
                name_ar: sub.name_ar,
                name_en: sub.name_en,
                slug: subSlug,
                starting_price: sub.starting_price || null,
                is_active: true,
              }, { transaction: t });
            }
          }
        }
      }

      await t.commit();

      const updated = await Category.findByPk(id, {
        include: [
          { model: Category, as: 'parent' },
          { model: Tag, as: 'tags', through: { attributes: [] } },
        ],
      });

      return res.status(200).json({
        success: true,
        message: 'Category updated successfully',
        data: updated,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Delete Category
   * DELETE /api/v1/catalog/categories/:id
   */
  static async deleteCategory(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { id } = req.params;
      const category = await Category.findByPk(id, { transaction: t });
      if (!category) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'Category not found' });
      }

      // Check if subcategories exist, reassign them to parent or null
      await Category.update(
        { parent_id: category.parent_id || null },
        { where: { parent_id: id }, transaction: t }
      );

      const oldCategoryImage = category.image_url;
      const oldCategoryIcon = category.icon_url;

      // Remove tag mappings
      await CategoryTag.destroy({ where: { category_id: id }, transaction: t });

      // Delete the category
      await category.destroy({ transaction: t });

      await t.commit();

      await deleteLocalMediaFile(oldCategoryImage);
      await deleteLocalMediaFile(oldCategoryIcon);

      return res.status(200).json({
        success: true,
        message: 'Category deleted successfully',
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Toggle Category Status
   * PATCH /api/v1/catalog/categories/:id/toggle
   */
  static async toggleCategoryStatus(req, res, next) {
    try {
      const { id } = req.params;
      const category = await Category.findByPk(id);
      if (!category) {
        return res.status(404).json({ success: false, message: 'Category not found' });
      }

      const newState = !category.is_active;
      await category.update({ is_active: newState });

      return res.status(200).json({
        success: true,
        message: `Category ${newState ? 'activated' : 'deactivated'} successfully`,
        data: { id: category.id, is_active: newState },
      });
    } catch (error) {
      next(error);
    }
  }

  // =================== BRANDS & TAGS ===================

  static async getBrands(req, res, next) {
    try {
      const { all } = req.query;
      const where = {};
      if (all !== 'true') {
        where.is_active = true;
      }
      const brands = await Brand.findAll({
        where,
        include: [
          {
            model: Product,
            as: 'products',
            attributes: ['id'],
          },
        ],
        order: [['sort_order', 'ASC'], ['name_en', 'ASC'], ['id', 'DESC']],
      });

      const formatted = brands.map((b) => {
        const json = b.toJSON();
        json.products_count = json.products ? json.products.length : 0;
        delete json.products;
        return json;
      });

      return res.status(200).json({ success: true, count: formatted.length, data: formatted });
    } catch (error) {
      next(error);
    }
  }

  static async createBrand(req, res, next) {
    try {
      const { name_ar, name_en, slug, logo_url, description_ar, description_en, website_url, is_featured, is_active, sort_order } = req.body;
      if (!name_ar || !name_en) {
        return res.status(400).json({ success: false, message: 'Both Arabic and English brand names are required' });
      }
      const finalLogo = logo_url || '/icons/category-default.svg';
      const brandSlug = slug || name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
      const brand = await Brand.create({
        name_ar: name_ar.trim(),
        name_en: name_en.trim(),
        slug: brandSlug,
        logo_url: finalLogo,
        description_ar: description_ar || null,
        description_en: description_en || null,
        website_url: website_url || null,
        is_featured: !!is_featured,
        is_active: is_active !== undefined ? !!is_active : true,
        sort_order: Number(sort_order) || 0,
      });

      const canonicalLogo = await syncSingleEntityMedia(null, brand.logo_url, 'brands', `brand-${brand.id}`);
      if (canonicalLogo && canonicalLogo !== brand.logo_url) {
        await brand.update({ logo_url: canonicalLogo });
      }

      return res.status(201).json({ success: true, data: brand });
    } catch (error) {
      next(error);
    }
  }

  static async updateBrand(req, res, next) {
    try {
      const { id } = req.params;
      const brand = await Brand.findByPk(id);
      if (!brand) {
        return res.status(404).json({ success: false, message: 'Brand not found' });
      }
      const { name_ar, name_en, slug, logo_url, description_ar, description_en, website_url, is_featured, is_active, sort_order } = req.body;
      const updateData = {};
      if (name_ar !== undefined) updateData.name_ar = name_ar.trim();
      if (name_en !== undefined) updateData.name_en = name_en.trim();
      if (slug !== undefined) updateData.slug = slug.trim();
      if (logo_url !== undefined) {
        updateData.logo_url = await syncSingleEntityMedia(brand.logo_url, logo_url, 'brands', `brand-${brand.id}`);
      }
      if (description_ar !== undefined) updateData.description_ar = description_ar;
      if (description_en !== undefined) updateData.description_en = description_en;
      if (website_url !== undefined) updateData.website_url = website_url;
      if (is_featured !== undefined) updateData.is_featured = !!is_featured;
      if (is_active !== undefined) updateData.is_active = !!is_active;
      if (sort_order !== undefined) updateData.sort_order = Number(sort_order);

      await brand.update(updateData);
      return res.status(200).json({ success: true, message: 'Brand updated successfully', data: brand });
    } catch (error) {
      next(error);
    }
  }

  static async deleteBrand(req, res, next) {
    try {
      const { id } = req.params;
      const brand = await Brand.findByPk(id);
      if (!brand) {
        return res.status(404).json({ success: false, message: 'Brand not found' });
      }
      // Check if products are tied to this brand
      const productsCount = await Product.count({ where: { brand_id: id } });
      if (productsCount > 0) {
        // Disassociate products from this brand
        await Product.update({ brand_id: null }, { where: { brand_id: id } });
      }
      const oldBrandLogo = brand.logo_url;
      await brand.destroy();
      await deleteLocalMediaFile(oldBrandLogo);
      return res.status(200).json({ success: true, message: 'Brand deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  static async getTags(req, res, next) {
    try {
      const include = [
        { model: Category, as: 'categories', attributes: ['id', 'name_ar', 'name_en', 'slug'], through: { attributes: [] } },
        { model: Product, as: 'products', attributes: ['id'], through: { attributes: [] } },
      ];

      const tags = await Tag.findAll({
        include,
        order: [['id', 'DESC']],
      });

      const formatted = tags.map((t) => {
        const json = t.toJSON();
        json.categories_count = json.categories ? json.categories.length : 0;
        json.products_count = json.products ? json.products.length : 0;
        delete json.products;
        return json;
      });

      return res.status(200).json({ success: true, count: formatted.length, data: formatted });
    } catch (error) {
      next(error);
    }
  }

  static async createTag(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { name_ar, name_en, slug, category_ids = [] } = req.body;
      if (!name_ar || !name_en) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'Both Arabic and English tag names are required' });
      }
      const tagSlug = slug || name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
      const [tag, created] = await Tag.findOrCreate({
        where: { slug: tagSlug },
        defaults: { name_ar: name_ar.trim(), name_en: name_en.trim(), slug: tagSlug },
        transaction: t,
      });

      // Link categories if provided
      if (Array.isArray(category_ids) && category_ids.length > 0) {
        for (const catId of category_ids) {
          await CategoryTag.findOrCreate({
            where: { category_id: catId, tag_id: tag.id },
            transaction: t,
          });
        }
      }

      await t.commit();
      return res.status(201).json({ success: true, data: tag, isNew: created });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  static async updateTag(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { id } = req.params;
      const { name_ar, name_en, slug, category_ids } = req.body;

      const tag = await Tag.findByPk(id, { transaction: t });
      if (!tag) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'Tag not found' });
      }

      const updateData = {};
      if (name_ar) updateData.name_ar = name_ar.trim();
      if (name_en) updateData.name_en = name_en.trim();
      if (slug) updateData.slug = slug.trim();

      await tag.update(updateData, { transaction: t });

      if (Array.isArray(category_ids)) {
        await CategoryTag.destroy({ where: { tag_id: id }, transaction: t });
        for (const catId of category_ids) {
          await CategoryTag.create({ category_id: catId, tag_id: id }, { transaction: t });
        }
      }

      await t.commit();

      const updated = await Tag.findByPk(id, {
        include: [
          { model: Category, as: 'categories', attributes: ['id', 'name_ar', 'name_en', 'slug'], through: { attributes: [] } },
          { model: Product, as: 'products', attributes: ['id'], through: { attributes: [] } },
        ],
      });

      const json = updated.toJSON();
      json.categories_count = json.categories ? json.categories.length : 0;
      json.products_count = json.products ? json.products.length : 0;
      delete json.products;

      return res.status(200).json({ success: true, message: 'Tag updated successfully', data: json });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  static async deleteTag(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { id } = req.params;
      const tag = await Tag.findByPk(id, { transaction: t });
      if (!tag) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'Tag not found' });
      }

      await CategoryTag.destroy({ where: { tag_id: id }, transaction: t });
      await ProductTag.destroy({ where: { tag_id: id }, transaction: t });
      await tag.destroy({ transaction: t });

      await t.commit();
      return res.status(200).json({ success: true, message: 'Tag deleted successfully' });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  static async bulkCreateTags(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { tags = [] } = req.body;
      const createdTags = [];

      for (const item of tags) {
        if (item.name_ar && item.name_en) {
          const tagSlug = item.slug || item.name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
          const [tag] = await Tag.findOrCreate({
            where: { slug: tagSlug },
            defaults: { name_ar: item.name_ar.trim(), name_en: item.name_en.trim(), slug: tagSlug },
            transaction: t,
          });
          createdTags.push(tag);
        }
      }

      await t.commit();
      return res.status(201).json({ success: true, count: createdTags.length, data: createdTags });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  // =================== BUNDLES ===================

  /**
   * Helper to format and enrich a Bundle instance with real-time pricing, discount validity, and stock
   */
  static async formatBundleResponse(bundleInstance) {
    const plain = typeof bundleInstance.toJSON === 'function' ? bundleInstance.toJSON() : bundleInstance;
    const items = Array.isArray(plain.items) ? plain.items : [];

    let computedOriginalTotal = 0;
    let minAvailable = items.length > 0 ? Infinity : 0;

    const enrichedItems = items
      .filter((it) => it && it.product)
      .map((it) => {
        const prod = it.product;
        const unitSellingPrice = Number(prod.sale_price || prod.original_price || 0);
        const qty = Math.max(1, Number(it.quantity || 1));
        const lineTotal = unitSellingPrice * qty;
        computedOriginalTotal += lineTotal;

        const ats = Math.max(0, Number(prod.stock_quantity || 0) - Number(prod.reserved_stock || 0));
        const possible = Math.floor(ats / qty);
        if (possible < minAvailable) minAvailable = possible;

        const primaryImage =
          prod.images?.find((img) => img.is_primary)?.image_url ||
          prod.images?.[0]?.image_url ||
          '/assets/placeholder-tech.png';

        return {
          id: it.id,
          product_id: prod.id,
          quantity: qty,
          unit_price: unitSellingPrice,
          line_total: lineTotal,
          product: {
            ...prod,
            unit_selling_price: unitSellingPrice,
            primary_image: primaryImage,
          },
        };
      });

    const originalTotal = computedOriginalTotal > 0 ? computedOriginalTotal : Number(plain.original_total_price || 0);
    const savedBundlePrice = Number(plain.bundle_price || originalTotal);
    const savedDiscountPercent = Number(plain.discount_percent || 0);

    const now = new Date();
    const isDiscountExpired = plain.expires_at ? new Date(plain.expires_at) < now : false;
    const hasConfiguredDiscount = savedDiscountPercent > 0 || (savedBundlePrice > 0 && savedBundlePrice < originalTotal);
    const isDiscountActive = hasConfiguredDiscount && !isDiscountExpired;

    let effectiveBundlePrice = originalTotal;
    if (isDiscountActive) {
      if (savedBundlePrice > 0 && savedBundlePrice < originalTotal) {
        effectiveBundlePrice = savedBundlePrice;
      } else if (savedDiscountPercent > 0) {
        effectiveBundlePrice = Math.round(originalTotal * (1 - savedDiscountPercent / 100));
      }
    }

    const savingsAmount = Math.max(0, originalTotal - effectiveBundlePrice);
    const effectiveDiscountPercent =
      originalTotal > 0 && savingsAmount > 0
        ? Math.round((savingsAmount / originalTotal) * 100)
        : 0;

    return {
      ...plain,
      items: enrichedItems,
      products_count: enrichedItems.length,
      computed_original_total: originalTotal,
      effective_bundle_price: effectiveBundlePrice,
      savings_amount: savingsAmount,
      effective_discount_percent: effectiveDiscountPercent,
      has_discount: hasConfiguredDiscount,
      is_discount_expired: isDiscountExpired,
      is_discount_active: isDiscountActive,
      dynamic_available_stock: minAvailable === Infinity ? 0 : minAvailable,
    };
  }

  /**
   * Get Bundles with dynamically computed component stocks & prices
   * Supports ?all=true (admin) and ?product_id=XXX (storefront product page)
   * GET /api/v1/catalog/bundles
   */
  static async getBundles(req, res, next) {
    try {
      const { all, product_id, search } = req.query;
      const whereClause = {};

      if (all !== 'true') {
        whereClause.is_active = true;
      }

      if (search && search.trim()) {
        const q = `%${search.trim()}%`;
        whereClause[Op.or] = [
          { id: { [Op.iLike]: q } },
          { name_ar: { [Op.iLike]: q } },
          { name_en: { [Op.iLike]: q } },
          { sku: { [Op.iLike]: q } },
        ];
      }

      const bundles = await Bundle.findAll({
        where: whereClause,
        include: [
          {
            model: BundleItem,
            as: 'items',
            include: [
              {
                model: Product,
                as: 'product',
                attributes: [
                  'id',
                  'name_ar',
                  'name_en',
                  'slug',
                  'sku',
                  'original_price',
                  'sale_price',
                  'discount_percent',
                  'stock_quantity',
                  'reserved_stock',
                  'is_active',
                ],
                include: [
                  { model: ProductImage, as: 'images' },
                  { model: Brand, as: 'brand', attributes: ['id', 'name_ar', 'name_en', 'slug'] },
                ],
              },
            ],
          },
          { model: Category, as: 'categories', through: { attributes: [] } },
        ],
        order: [['createdAt', 'DESC']],
      });

      let formattedBundles = await Promise.all(
        bundles.map((b) => CatalogController.formatBundleResponse(b))
      );

      // Filter by product_id if requested (returns all bundles containing this product)
      if (product_id) {
        formattedBundles = formattedBundles.filter(
          (b) =>
            b.items &&
            b.items.length > 0 &&
            b.items.some((it) => String(it.product_id) === String(product_id))
        );
      }

      return res.status(200).json({
        success: true,
        count: formattedBundles.length,
        data: formattedBundles,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get Single Bundle by ID or Slug
   * GET /api/v1/catalog/bundles/:id
   */
  static async getBundleById(req, res, next) {
    try {
      const { id } = req.params;
      const bundle = await Bundle.findOne({
        where: {
          [Op.or]: [{ id: String(id) }, { slug: String(id) }],
        },
        include: [
          {
            model: BundleItem,
            as: 'items',
            include: [
              {
                model: Product,
                as: 'product',
                include: [
                  { model: ProductImage, as: 'images' },
                  { model: Brand, as: 'brand' },
                ],
              },
            ],
          },
          { model: Category, as: 'categories', through: { attributes: [] } },
        ],
      });

      if (!bundle) {
        return res.status(404).json({ success: false, message: 'Bundle not found' });
      }

      const formatted = await CatalogController.formatBundleResponse(bundle);
      return res.status(200).json({ success: true, data: formatted });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create Bundle
   * Mandatory: name_ar (or name). Auto-generates unique Bundle ID.
   * Optional: discount (percentage, fixed amount, or bundle_price) & expires_at.
   * POST /api/v1/catalog/bundles
   */
  static async createBundle(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const {
        name,
        name_ar,
        name_en,
        slug,
        sku,
        description_ar,
        description_en,
        image_url,
        discount_type = 'percentage', // 'percentage' | 'fixed' | 'custom_price' | 'none'
        discount_value,
        discount_percent,
        bundle_price,
        is_featured,
        is_active = true,
        starts_at,
        expires_at,
        category_ids = [],
        items = [], // [{ product_id, quantity }]
      } = req.body;

      const finalNameAr = (name_ar || name || '').trim();
      if (!finalNameAr) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'اسم الباندل إجباري (Bundle name is required)',
        });
      }
      const finalNameEn = (name_en || finalNameAr).trim();

      if (!Array.isArray(items) || items.length === 0) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'يجب اختيار منتج واحد على الأقل داخل الباندل',
        });
      }

      // Deduplicate products inside the same bundle
      const uniqueItemsMap = new Map();
      for (const it of items) {
        if (it && it.product_id) {
          const pid = String(it.product_id);
          const qty = Math.max(1, Number(it.quantity || 1));
          uniqueItemsMap.set(pid, { product_id: pid, quantity: qty });
        }
      }
      const cleanItems = Array.from(uniqueItemsMap.values());

      // Compute original total price from component products' active store prices
      let originalTotal = 0;
      let firstProductImage = null;

      for (const it of cleanItems) {
        const prod = await Product.findByPk(it.product_id, {
          include: [{ model: ProductImage, as: 'images' }],
          transaction: t,
        });
        if (!prod) {
          await t.rollback();
          return res.status(404).json({
            success: false,
            message: `المنتج ذو المعرف (${it.product_id}) غير موجود`,
          });
        }
        const unitPrice = Number(prod.sale_price || prod.original_price || 0);
        originalTotal += unitPrice * it.quantity;

        if (!firstProductImage && prod.images?.length > 0) {
          firstProductImage =
            prod.images.find((img) => img.is_primary)?.image_url || prod.images[0]?.image_url;
        }
      }

      // Calculate Optional Discount
      let finalBundlePrice = originalTotal;
      let finalDiscountPercent = 0;

      if (discount_type === 'percentage' && Number(discount_value) > 0) {
        finalDiscountPercent = Math.min(99, Math.max(0, Math.round(Number(discount_value))));
        finalBundlePrice = Math.round(originalTotal * (1 - finalDiscountPercent / 100));
      } else if (discount_type === 'fixed' && Number(discount_value) > 0) {
        const fixedOff = Math.min(originalTotal, Math.max(0, Number(discount_value)));
        finalBundlePrice = Math.max(0, originalTotal - fixedOff);
        finalDiscountPercent =
          originalTotal > 0 ? Math.round(((originalTotal - finalBundlePrice) / originalTotal) * 100) : 0;
      } else if (
        (discount_type === 'custom_price' || bundle_price !== undefined) &&
        bundle_price !== '' &&
        bundle_price !== null &&
        Number(bundle_price) > 0 &&
        Number(bundle_price) < originalTotal
      ) {
        finalBundlePrice = Number(bundle_price);
        finalDiscountPercent =
          originalTotal > 0 ? Math.round(((originalTotal - finalBundlePrice) / originalTotal) * 100) : 0;
      } else if (discount_percent !== undefined && Number(discount_percent) > 0) {
        finalDiscountPercent = Math.min(99, Math.max(0, Math.round(Number(discount_percent))));
        finalBundlePrice = Math.round(originalTotal * (1 - finalDiscountPercent / 100));
      }

      // Generate Unique Bundle ID
      const generatedId = await generateBundleId({ Bundle }, t);
      const generatedSlug =
        slug && slug.trim()
          ? `${slug.trim()}-${generatedId.toLowerCase()}`
          : `bundle-${generatedId.toLowerCase()}`;
      const generatedSku = sku && sku.trim() ? sku.trim() : generatedId;

      const bundle = await Bundle.create(
        {
          id: generatedId,
          name_ar: finalNameAr,
          name_en: finalNameEn,
          slug: generatedSlug,
          sku: generatedSku,
          description_ar: description_ar || null,
          description_en: description_en || null,
          image_url: image_url || firstProductImage || '/assets/placeholder-tech.png',
          original_total_price: originalTotal,
          bundle_price: finalBundlePrice,
          discount_percent: finalDiscountPercent,
          is_featured: !!is_featured,
          starts_at: starts_at ? new Date(starts_at) : null,
          expires_at: expires_at ? new Date(expires_at) : null,
          is_active: is_active !== undefined ? !!is_active : true,
        },
        { transaction: t }
      );

      for (const it of cleanItems) {
        await BundleItem.create(
          {
            bundle_id: bundle.id,
            product_id: it.product_id,
            quantity: it.quantity,
          },
          { transaction: t }
        );
      }

      if (Array.isArray(category_ids) && category_ids.length > 0) {
        for (const catId of category_ids) {
          await bundle.addCategory(catId, { transaction: t });
        }
      }

      await t.commit();

      const createdBundle = await Bundle.findByPk(bundle.id, {
        include: [
          {
            model: BundleItem,
            as: 'items',
            include: [
              {
                model: Product,
                as: 'product',
                include: [{ model: ProductImage, as: 'images' }, { model: Brand, as: 'brand' }],
              },
            ],
          },
        ],
      });

      const formatted = await CatalogController.formatBundleResponse(createdBundle);

      return res.status(201).json({
        success: true,
        message: 'تم إنشاء الباندل بنجاح',
        data: formatted,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Update Bundle
   * PUT /api/v1/catalog/bundles/:id
   */
  static async updateBundle(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { id } = req.params;
      const bundle = await Bundle.findByPk(id, { transaction: t });
      if (!bundle) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'Bundle not found' });
      }

      const {
        name,
        name_ar,
        name_en,
        description_ar,
        description_en,
        image_url,
        discount_type,
        discount_value,
        discount_percent,
        bundle_price,
        is_featured,
        is_active,
        starts_at,
        expires_at,
        items,
      } = req.body;

      const finalNameAr = (name_ar || name || bundle.name_ar || '').trim();
      const finalNameEn = (name_en || finalNameAr || bundle.name_en || '').trim();

      let cleanItems = [];
      if (Array.isArray(items) && items.length > 0) {
        const uniqueItemsMap = new Map();
        for (const it of items) {
          if (it && it.product_id) {
            const pid = String(it.product_id);
            const qty = Math.max(1, Number(it.quantity || 1));
            uniqueItemsMap.set(pid, { product_id: pid, quantity: qty });
          }
        }
        cleanItems = Array.from(uniqueItemsMap.values());

        await BundleItem.destroy({ where: { bundle_id: bundle.id }, transaction: t });
        for (const it of cleanItems) {
          await BundleItem.create(
            {
              bundle_id: bundle.id,
              product_id: it.product_id,
              quantity: it.quantity,
            },
            { transaction: t }
          );
        }
      } else {
        const existingItems = await BundleItem.findAll({
          where: { bundle_id: bundle.id },
          transaction: t,
        });
        cleanItems = existingItems.map((it) => ({
          product_id: it.product_id,
          quantity: it.quantity,
        }));
      }

      // Recompute original total
      let originalTotal = 0;
      let firstProductImage = null;

      for (const it of cleanItems) {
        const prod = await Product.findByPk(it.product_id, {
          include: [{ model: ProductImage, as: 'images' }],
          transaction: t,
        });
        if (prod) {
          const unitPrice = Number(prod.sale_price || prod.original_price || 0);
          originalTotal += unitPrice * it.quantity;
          if (!firstProductImage && prod.images?.length > 0) {
            firstProductImage =
              prod.images.find((img) => img.is_primary)?.image_url || prod.images[0]?.image_url;
          }
        }
      }

      let finalBundlePrice = originalTotal;
      let finalDiscountPercent = 0;

      if (discount_type === 'none') {
        finalBundlePrice = originalTotal;
        finalDiscountPercent = 0;
      } else if (discount_type === 'percentage' && Number(discount_value) > 0) {
        finalDiscountPercent = Math.min(99, Math.max(0, Math.round(Number(discount_value))));
        finalBundlePrice = Math.round(originalTotal * (1 - finalDiscountPercent / 100));
      } else if (discount_type === 'fixed' && Number(discount_value) > 0) {
        const fixedOff = Math.min(originalTotal, Math.max(0, Number(discount_value)));
        finalBundlePrice = Math.max(0, originalTotal - fixedOff);
        finalDiscountPercent =
          originalTotal > 0 ? Math.round(((originalTotal - finalBundlePrice) / originalTotal) * 100) : 0;
      } else if (
        (discount_type === 'custom_price' || bundle_price !== undefined) &&
        bundle_price !== '' &&
        bundle_price !== null &&
        Number(bundle_price) > 0 &&
        Number(bundle_price) < originalTotal
      ) {
        finalBundlePrice = Number(bundle_price);
        finalDiscountPercent =
          originalTotal > 0 ? Math.round(((originalTotal - finalBundlePrice) / originalTotal) * 100) : 0;
      } else if (discount_percent !== undefined) {
        finalDiscountPercent = Math.min(99, Math.max(0, Math.round(Number(discount_percent))));
        finalBundlePrice = Math.round(originalTotal * (1 - finalDiscountPercent / 100));
      }

      await bundle.update(
        {
          name_ar: finalNameAr,
          name_en: finalNameEn,
          description_ar: description_ar !== undefined ? description_ar : bundle.description_ar,
          description_en: description_en !== undefined ? description_en : bundle.description_en,
          image_url: image_url || firstProductImage || bundle.image_url,
          original_total_price: originalTotal,
          bundle_price: finalBundlePrice,
          discount_percent: finalDiscountPercent,
          is_featured: is_featured !== undefined ? !!is_featured : bundle.is_featured,
          is_active: is_active !== undefined ? !!is_active : bundle.is_active,
          starts_at: starts_at !== undefined ? (starts_at ? new Date(starts_at) : null) : bundle.starts_at,
          expires_at: expires_at !== undefined ? (expires_at ? new Date(expires_at) : null) : bundle.expires_at,
        },
        { transaction: t }
      );

      await t.commit();

      const updatedBundle = await Bundle.findByPk(bundle.id, {
        include: [
          {
            model: BundleItem,
            as: 'items',
            include: [
              {
                model: Product,
                as: 'product',
                include: [{ model: ProductImage, as: 'images' }, { model: Brand, as: 'brand' }],
              },
            ],
          },
        ],
      });

      const formatted = await CatalogController.formatBundleResponse(updatedBundle);

      return res.status(200).json({
        success: true,
        message: 'تم تحديث الباندل بنجاح',
        data: formatted,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Toggle Bundle Active Status
   * PATCH /api/v1/catalog/bundles/:id/toggle
   */
  static async toggleBundleStatus(req, res, next) {
    try {
      const { id } = req.params;
      const bundle = await Bundle.findByPk(id);
      if (!bundle) {
        return res.status(404).json({ success: false, message: 'Bundle not found' });
      }
      await bundle.update({ is_active: !bundle.is_active });
      return res.status(200).json({
        success: true,
        message: 'تم تحديث حالة الباندل',
        data: { id: bundle.id, is_active: bundle.is_active },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete Bundle
   * DELETE /api/v1/catalog/bundles/:id
   */
  static async deleteBundle(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { id } = req.params;
      const bundle = await Bundle.findByPk(id, { transaction: t });
      if (!bundle) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'Bundle not found' });
      }

      await BundleItem.destroy({ where: { bundle_id: id }, transaction: t });
      await bundle.destroy({ transaction: t });

      await t.commit();
      return res.status(200).json({
        success: true,
        message: 'تم حذف الباندل بنجاح',
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  // =================== REVIEWS & RATINGS ===================

  static hashReviewToken(rawToken) {
    if (!rawToken || typeof rawToken !== 'string' || !rawToken.trim()) return null;
    return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
  }

  static sanitizeReview(reviewInstance) {
    if (!reviewInstance) return null;
    const plain = typeof reviewInstance.toJSON === 'function' ? reviewInstance.toJSON() : { ...reviewInstance };
    delete plain.client_token;
    return plain;
  }

  static async recalculateProductRating(productId, transaction = null) {
    const rows = await sequelize.query(
      `SELECT COUNT(*)::int AS cnt, COALESCE(ROUND(AVG(rating)::numeric, 2), 0) AS avg_rating
       FROM product_reviews
       WHERE product_id = :productId AND is_approved = true`,
      {
        replacements: { productId: String(productId) },
        type: QueryTypes.SELECT,
        transaction,
      }
    );

    const cnt = Number(rows?.[0]?.cnt || 0);
    const avg = cnt > 0 ? Number(Number(rows?.[0]?.avg_rating || 0).toFixed(2)) : 0;

    await Product.update(
      {
        reviews_count: cnt,
        rating_avg: cnt > 0 ? avg.toFixed(2) : '5.00',
      },
      {
        where: { id: String(productId) },
        transaction,
      }
    );

    return {
      reviews_count: cnt,
      rating_avg: cnt > 0 ? avg : 0,
    };
  }

  /**
   * Submit or Update Customer Review (Public Storefront)
   * POST /api/v1/catalog/reviews
   */
  static async submitReview(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const {
        product_id,
        guest_name,
        guest_phone,
        rating,
        comment,
        language,
        client_token,
      } = req.body || {};

      if (!product_id || !String(product_id).trim()) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'معرّف المنتج مطلوب لإضافة التقييم',
        });
      }

      const cleanName = String(guest_name || '').trim();
      if (cleanName.length < 2) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'يرجى إدخال اسمك بشكل صحيح (حرفين على الأقل)',
        });
      }

      const parsedRating = Math.round(Number(rating));
      if (!Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'يرجى اختيار التقييم من 1 إلى 5 نجوم',
        });
      }

      const cleanComment = String(comment || '').trim();
      if (cleanComment.length < 3) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'يرجى كتابة تعليقك أو رأيك في المنتج',
        });
      }

      const product = await Product.findByPk(String(product_id).trim(), {
        attributes: ['id'],
        transaction: t,
      });

      if (!product) {
        await t.rollback();
        return res.status(404).json({
          success: false,
          message: 'المنتج غير موجود',
        });
      }

      const tokenHash = CatalogController.hashReviewToken(client_token);
      const safeLang = language === 'en' ? 'en' : 'ar';
      const cleanPhone = guest_phone ? String(guest_phone).trim().slice(0, 30) : null;

      let review = null;
      let isUpdated = false;

      if (tokenHash) {
        review = await ProductReview.findOne({
          where: {
            product_id: product.id,
            client_token: tokenHash,
          },
          transaction: t,
        });
      }

      if (review) {
        isUpdated = true;
        await review.update(
          {
            guest_name: cleanName.slice(0, 100),
            guest_phone: cleanPhone || review.guest_phone,
            rating: parsedRating,
            comment: cleanComment.slice(0, 2000),
            language: safeLang,
            is_approved: true,
          },
          { transaction: t }
        );
      } else {
        review = await ProductReview.create(
          {
            product_id: product.id,
            guest_name: cleanName.slice(0, 100),
            guest_phone: cleanPhone,
            rating: parsedRating,
            comment: cleanComment.slice(0, 2000),
            language: safeLang,
            is_approved: true,
            client_token: tokenHash,
          },
          { transaction: t }
        );
      }

      const stats = await CatalogController.recalculateProductRating(product.id, t);
      await t.commit();

      return res.status(isUpdated ? 200 : 201).json({
        success: true,
        is_updated: isUpdated,
        message: isUpdated ? 'تم تحديث تقييمك ومراجعتك بنجاح' : 'تم تسجيل تقييمك ومراجعتك بنجاح',
        data: CatalogController.sanitizeReview(review),
        product_stats: stats,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Update Customer's Own Review (Verified via localStorage client_token)
   * PUT /api/v1/catalog/reviews/:reviewId
   */
  static async updateUserReview(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { reviewId } = req.params;
      const { guest_name, guest_phone, rating, comment, language, client_token } = req.body || {};

      const tokenHash = CatalogController.hashReviewToken(
        client_token || req.headers['x-review-token']
      );
      if (!tokenHash) {
        await t.rollback();
        return res.status(403).json({
          success: false,
          message: 'غير مصرح بتعديل هذا التقييم من هذا المتصفح',
        });
      }

      const review = await ProductReview.findByPk(reviewId, { transaction: t });
      if (!review) {
        await t.rollback();
        return res.status(404).json({
          success: false,
          message: 'التقييم غير موجود أو تم حذفه',
        });
      }

      if (!review.client_token || review.client_token !== tokenHash) {
        await t.rollback();
        return res.status(403).json({
          success: false,
          message: 'يمكنك فقط تعديل التقييم المسجل من نفس المتصفح أو الجهاز',
        });
      }

      const cleanName = String(guest_name ?? review.guest_name ?? '').trim();
      if (cleanName.length < 2) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'يرجى إدخال اسمك بشكل صحيح (حرفين على الأقل)',
        });
      }

      const parsedRating = Math.round(Number(rating ?? review.rating));
      if (!Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'يرجى اختيار التقييم من 1 إلى 5 نجوم',
        });
      }

      const cleanComment = String(comment ?? review.comment ?? '').trim();
      if (cleanComment.length < 3) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'يرجى كتابة تعليقك أو رأيك في المنتج',
        });
      }

      await review.update(
        {
          guest_name: cleanName.slice(0, 100),
          guest_phone:
            guest_phone !== undefined
              ? guest_phone
                ? String(guest_phone).trim().slice(0, 30)
                : null
              : review.guest_phone,
          rating: parsedRating,
          comment: cleanComment.slice(0, 2000),
          language: language === 'en' ? 'en' : language === 'ar' ? 'ar' : review.language,
          is_approved: true,
        },
        { transaction: t }
      );

      const stats = await CatalogController.recalculateProductRating(review.product_id, t);
      await t.commit();

      return res.status(200).json({
        success: true,
        message: 'تم تعديل تقييمك بنجاح',
        data: CatalogController.sanitizeReview(review),
        product_stats: stats,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Delete Customer's Own Review (Verified via localStorage client_token)
   * DELETE /api/v1/catalog/reviews/:reviewId
   */
  static async deleteUserReview(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { reviewId } = req.params;
      const rawToken =
        req.body?.client_token || req.headers['x-review-token'] || req.query?.client_token;
      const tokenHash = CatalogController.hashReviewToken(rawToken);

      if (!tokenHash) {
        await t.rollback();
        return res.status(403).json({
          success: false,
          message: 'غير مصرح بحذف هذا التقييم من هذا المتصفح',
        });
      }

      const review = await ProductReview.findByPk(reviewId, { transaction: t });
      if (!review) {
        await t.rollback();
        return res.status(404).json({
          success: false,
          message: 'التقييم غير موجود أو تم حذفه مسبقاً',
        });
      }

      if (!review.client_token || review.client_token !== tokenHash) {
        await t.rollback();
        return res.status(403).json({
          success: false,
          message: 'يمكنك فقط حذف التقييم المسجل من نفس المتصفح أو الجهاز',
        });
      }

      const productId = review.product_id;
      await review.destroy({ transaction: t });

      const stats = await CatalogController.recalculateProductRating(productId, t);
      await t.commit();

      return res.status(200).json({
        success: true,
        message: 'تم حذف تقييمك بنجاح',
        deleted_id: Number(reviewId),
        product_stats: stats,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Admin: Get All Reviews for a Product (Approved + Hidden)
   * GET /api/v1/catalog/products/:id/reviews
   */
  static async getAdminProductReviews(req, res, next) {
    try {
      const { id } = req.params;
      const product = await Product.findByPk(id, {
        attributes: ['id', 'name_ar', 'name_en', 'rating_avg', 'reviews_count'],
      });

      if (!product) {
        return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
      }

      const reviews = await ProductReview.findAll({
        where: { product_id: product.id },
        attributes: { exclude: ['client_token'] },
        order: [['created_at', 'DESC']],
      });

      return res.status(200).json({
        success: true,
        data: reviews.map((r) => CatalogController.sanitizeReview(r)),
        product_stats: {
          rating_avg: Number(product.rating_avg || 0),
          reviews_count: Number(product.reviews_count || 0),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: Create a Review Directly for a Product
   * POST /api/v1/catalog/admin/reviews
   */
  static async adminCreateReview(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { product_id, guest_name, rating, comment, language, is_approved = true } = req.body || {};

      if (!product_id) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'معرّف المنتج مطلوب' });
      }

      const product = await Product.findByPk(String(product_id).trim(), {
        attributes: ['id'],
        transaction: t,
      });
      if (!product) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
      }

      const cleanName = String(guest_name || '').trim();
      if (cleanName.length < 2) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'يرجى إدخال اسم صاحب التقييم' });
      }

      const parsedRating = Math.round(Number(rating));
      if (!Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'يرجى تحديد التقييم من 1 إلى 5 نجوم' });
      }

      const cleanComment = String(comment || '').trim();
      if (cleanComment.length < 2) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'يرجى إدخال نص المراجعة' });
      }

      const review = await ProductReview.create(
        {
          product_id: product.id,
          guest_name: cleanName.slice(0, 100),
          rating: parsedRating,
          comment: cleanComment.slice(0, 2000),
          language: language === 'en' ? 'en' : 'ar',
          is_approved: Boolean(is_approved),
        },
        { transaction: t }
      );

      const stats = await CatalogController.recalculateProductRating(product.id, t);
      await t.commit();

      return res.status(201).json({
        success: true,
        message: 'تمت إضافة المراجعة وتحديث تقييم المنتج بنجاح',
        data: CatalogController.sanitizeReview(review),
        product_stats: stats,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Admin: Edit Any Review (Rating, Reviewer Name, Comment, Visibility)
   * PUT /api/v1/catalog/admin/reviews/:reviewId
   */
  static async adminUpdateReview(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { reviewId } = req.params;
      const { guest_name, rating, comment, is_approved } = req.body || {};

      const review = await ProductReview.findByPk(reviewId, { transaction: t });
      if (!review) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'المراجعة غير موجودة' });
      }

      const nextName =
        guest_name !== undefined ? String(guest_name).trim() : review.guest_name;
      if (nextName.length < 2) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'اسم صاحب التقييم يجب ألا يقل عن حرفين' });
      }

      const nextRating =
        rating !== undefined ? Math.round(Number(rating)) : Number(review.rating);
      if (!Number.isFinite(nextRating) || nextRating < 1 || nextRating > 5) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'التقييم يجب أن يكون بين 1 و 5 نجوم' });
      }

      const nextComment =
        comment !== undefined ? String(comment).trim() : String(review.comment || '');
      if (nextComment.length < 2) {
        await t.rollback();
        return res.status(400).json({ success: false, message: 'يرجى كتابة نص المراجعة' });
      }

      await review.update(
        {
          guest_name: nextName.slice(0, 100),
          rating: nextRating,
          comment: nextComment.slice(0, 2000),
          is_approved: is_approved !== undefined ? Boolean(is_approved) : review.is_approved,
        },
        { transaction: t }
      );

      const stats = await CatalogController.recalculateProductRating(review.product_id, t);
      await t.commit();

      return res.status(200).json({
        success: true,
        message: 'تم حفظ تعديلات المراجعة وتحديث تقييم المنتج',
        data: CatalogController.sanitizeReview(review),
        product_stats: stats,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Admin: Delete Any Review
   * DELETE /api/v1/catalog/admin/reviews/:reviewId
   */
  static async adminDeleteReview(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { reviewId } = req.params;
      const review = await ProductReview.findByPk(reviewId, { transaction: t });
      if (!review) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'المراجعة غير موجودة' });
      }

      const productId = review.product_id;
      await review.destroy({ transaction: t });

      const stats = await CatalogController.recalculateProductRating(productId, t);
      await t.commit();

      return res.status(200).json({
        success: true,
        message: 'تم حذف المراجعة وتحديث تقييم المنتج بنجاح',
        deleted_id: Number(reviewId),
        product_stats: stats,
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  /**
   * Admin: Manually Update or Recalculate Product Rating Average
   * PATCH /api/v1/catalog/products/:id/rating
   */
  static async adminUpdateProductRating(req, res, next) {
    const t = await sequelize.transaction();
    try {
      const { id } = req.params;
      const { rating_avg, recalculate } = req.body || {};

      const product = await Product.findByPk(id, { transaction: t });
      if (!product) {
        await t.rollback();
        return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
      }

      if (recalculate) {
        const stats = await CatalogController.recalculateProductRating(product.id, t);
        await t.commit();
        return res.status(200).json({
          success: true,
          message: 'تمت إعادة حساب التقييم تلقائياً من مراجعات العملاء',
          product_stats: stats,
        });
      }

      const parsedAvg = Number(rating_avg);
      if (!Number.isFinite(parsedAvg) || parsedAvg < 1 || parsedAvg > 5) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: 'يجب أن يكون التقييم العام للمنتج بين 1.0 و 5.0',
        });
      }

      await product.update(
        { rating_avg: parsedAvg.toFixed(2) },
        { transaction: t }
      );
      await t.commit();

      return res.status(200).json({
        success: true,
        message: 'تم تحديث التقييم العام للمنتج بنجاح',
        product_stats: {
          rating_avg: Number(parsedAvg.toFixed(2)),
          reviews_count: Number(product.reviews_count || 0),
        },
      });
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  // =================== LIVE STOREFRONT SEARCH SUGGESTIONS ===================

  /**
   * Instant Search Autocomplete Suggestions & Preliminary Results
   * GET /api/v1/catalog/search-suggestions?q=...&limit=6
   */
  static async getSearchSuggestions(req, res, next) {
    try {
      const rawQ = String(req.query.q || req.query.search || '').trim();
      const safeLimit = Math.max(1, Math.min(12, Number(req.query.limit) || 6));

      const productInclude = [
        { model: Brand, as: 'brand', attributes: ['id', 'name_ar', 'name_en', 'slug', 'logo_url'] },
        {
          model: ProductImage,
          as: 'images',
          attributes: ['id', 'image_url', 'alt_text_ar', 'alt_text_en', 'is_primary', 'sort_order'],
        },
        {
          model: Category,
          as: 'categories',
          attributes: ['id', 'name_ar', 'name_en', 'slug', 'parent_id'],
          through: { attributes: ['is_primary'] },
        },
      ];

      const formatProductItem = (prodInstance) => {
        const localized = res.localize ? res.localize(prodInstance) : prodInstance.toJSON();
        if (Array.isArray(localized.images)) {
          localized.images.sort((a, b) => {
            if (a.is_primary && !b.is_primary) return -1;
            if (!a.is_primary && b.is_primary) return 1;
            return (a.sort_order || 0) - (b.sort_order || 0);
          });
        }
        return localized;
      };

      // 1) Empty query -> Return curated quick suggestions, top categories, brands, and featured products
      if (!rawQ) {
        const [topCategories, topBrands, topTags, featuredProducts, totalActive] = await Promise.all([
          Category.findAll({
            where: { is_active: true, parent_id: null },
            attributes: ['id', 'name_ar', 'name_en', 'slug'],
            order: [['sort_order', 'ASC'], ['created_at', 'ASC']],
            limit: 6,
          }),
          Brand.findAll({
            where: { is_active: true },
            attributes: ['id', 'name_ar', 'name_en', 'slug', 'logo_url'],
            limit: 6,
          }),
          Tag.findAll({
            attributes: ['id', 'name_ar', 'name_en', 'slug'],
            limit: 8,
          }),
          Product.findAll({
            where: { is_active: true },
            include: productInclude,
            order: [
              ['is_featured', 'DESC'],
              ['created_at', 'DESC'],
            ],
            limit: 4,
          }),
          Product.count({ where: { is_active: true } }),
        ]);

        const quickKeywords = [];
        const seenKw = new Set();
        const pushKw = (ar, en, type = 'keyword') => {
          const key = (ar || en || '').toLowerCase().trim();
          if (!key || seenKw.has(key) || quickKeywords.length >= 6) return;
          seenKw.add(key);
          quickKeywords.push({ text_ar: ar || en, text_en: en || ar, type });
        };

        topTags.forEach((t) => pushKw(t.name_ar, t.name_en, 'tag'));
        topCategories.forEach((c) => pushKw(c.name_ar, c.name_en, 'category'));
        topBrands.forEach((b) => pushKw(b.name_ar, b.name_en, 'brand'));

        return res.status(200).json({
          success: true,
          query: '',
          total_products: totalActive,
          suggestions: quickKeywords,
          categories: topCategories.map((c) => (res.localize ? res.localize(c) : c)),
          brands: topBrands.map((b) => (res.localize ? res.localize(b) : b)),
          products: featuredProducts.map(formatProductItem),
        });
      }

      // 2) Live Search Query -> Match categories, brands, tags, and preliminary products
      const likePattern = `%${rawQ}%`;

      const [matchedCategories, matchedBrands, matchedTags] = await Promise.all([
        Category.findAll({
          where: {
            is_active: true,
            [Op.or]: [
              { name_ar: { [Op.iLike]: likePattern } },
              { name_en: { [Op.iLike]: likePattern } },
              { slug: { [Op.iLike]: likePattern } },
            ],
          },
          include: [{ model: Category, as: 'subcategories', attributes: ['id'] }],
          attributes: ['id', 'name_ar', 'name_en', 'slug', 'parent_id'],
          limit: 4,
        }),
        Brand.findAll({
          where: {
            is_active: true,
            [Op.or]: [
              { name_ar: { [Op.iLike]: likePattern } },
              { name_en: { [Op.iLike]: likePattern } },
            ],
          },
          attributes: ['id', 'name_ar', 'name_en', 'slug', 'logo_url'],
          limit: 4,
        }),
        Tag.findAll({
          where: {
            [Op.or]: [
              { name_ar: { [Op.iLike]: likePattern } },
              { name_en: { [Op.iLike]: likePattern } },
            ],
          },
          attributes: ['id', 'name_ar', 'name_en', 'slug'],
          limit: 5,
        }),
      ]);

      const expandedCatIds = [];
      matchedCategories.forEach((cat) => {
        expandedCatIds.push(cat.id);
        if (Array.isArray(cat.subcategories)) {
          cat.subcategories.forEach((sub) => expandedCatIds.push(sub.id));
        }
      });
      const matchedBrandIds = matchedBrands.map((b) => b.id);
      const matchedTagIds = matchedTags.map((t) => t.id);

      const [catProdLinks, tagProdLinks] = await Promise.all([
        expandedCatIds.length > 0
          ? ProductCategory.findAll({
              where: { category_id: { [Op.in]: expandedCatIds } },
              attributes: ['product_id'],
              raw: true,
            })
          : [],
        matchedTagIds.length > 0
          ? ProductTag.findAll({
              where: { tag_id: { [Op.in]: matchedTagIds } },
              attributes: ['product_id'],
              raw: true,
            })
          : [],
      ]);

      const assocProdIds = [
        ...new Set([
          ...catProdLinks.map((r) => r.product_id),
          ...tagProdLinks.map((r) => r.product_id),
        ]),
      ];

      const orClauses = [
        { id: rawQ },
        { name_ar: { [Op.iLike]: likePattern } },
        { name_en: { [Op.iLike]: likePattern } },
        { short_desc_ar: { [Op.iLike]: likePattern } },
        { short_desc_en: { [Op.iLike]: likePattern } },
        { sku: { [Op.iLike]: likePattern } },
        { barcode: { [Op.iLike]: likePattern } },
      ];

      if (matchedBrandIds.length > 0) {
        orClauses.push({ brand_id: { [Op.in]: matchedBrandIds } });
      }
      if (assocProdIds.length > 0) {
        orClauses.push({ id: { [Op.in]: assocProdIds } });
      }

      const { count, rows } = await Product.findAndCountAll({
        where: {
          is_active: true,
          [Op.or]: orClauses,
        },
        include: productInclude,
        order: [
          ['is_featured', 'DESC'],
          ['created_at', 'DESC'],
        ],
        limit: safeLimit,
        distinct: true,
      });

      const formattedProducts = rows.map(formatProductItem);

      // Build smart autocomplete keyword phrases from tags, categories, brands & product titles
      const suggestions = [];
      const seen = new Set();
      const addSuggestion = (textAr, textEn, type, meta = {}) => {
        const key = String(textAr || textEn || '').toLowerCase().trim();
        if (!key || seen.has(key) || suggestions.length >= 6) return;
        seen.add(key);
        suggestions.push({
          text_ar: textAr || textEn,
          text_en: textEn || textAr,
          type,
          ...meta,
        });
      };

      matchedTags.forEach((t) => addSuggestion(t.name_ar, t.name_en, 'tag'));
      matchedCategories.forEach((c) =>
        addSuggestion(c.name_ar, c.name_en, 'category', { id: c.id, slug: c.slug })
      );
      matchedBrands.forEach((b) =>
        addSuggestion(b.name_ar, b.name_en, 'brand', { id: b.id, slug: b.slug })
      );
      formattedProducts.slice(0, 4).forEach((p) =>
        addSuggestion(p.name_ar, p.name_en, 'product_term', { id: p.id, slug: p.slug })
      );

      return res.status(200).json({
        success: true,
        query: rawQ,
        total_products: count,
        suggestions,
        categories: matchedCategories.map((c) => ({
          id: c.id,
          name_ar: c.name_ar,
          name_en: c.name_en,
          slug: c.slug,
        })),
        brands: matchedBrands.map((b) => ({
          id: b.id,
          name_ar: b.name_ar,
          name_en: b.name_en,
          slug: b.slug,
          logo_url: b.logo_url,
        })),
        products: formattedProducts,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = CatalogController;
