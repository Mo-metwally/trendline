export const GUIDE_SECTIONS = [
  {
    slug: 'products',
    iconKey: 'box',
    color: '#0057C2',
    bgSoft: '#eff6ff',
    borderSoft: '#bfdbfe',
    badgeAr: 'الفصل الأول • الكتالوج',
    badgeEn: 'Chapter 1 • Catalog',
    titleAr: 'إدارة ورفع المنتجات والتقييمات',
    titleEn: 'Products, Bulk ZIP & Reviews',
    summaryAr:
      'شرح مصور لإضافة منتج فردي أو رفع عشرات المنتجات دفعة واحدة بملف ZIP، وضغط الصور، وتوليد SKU/EAN-13، وإدارة تقييمات الـ 5 نجوم.',
    summaryEn:
      'Visual guide for adding single products or bulk-uploading via ZIP, image compression, SKU/EAN-13 generation, and managing 5-star reviews.',
    diagramType: 'products_pipeline',
    quickLinks: [
      { labelAr: 'كل المنتجات', labelEn: 'All Products', href: '/admin/products', primary: false },
      { labelAr: 'إضافة منتج جديد', labelEn: 'Add Product', href: '/admin/products/add', primary: true },
      { labelAr: 'دليل الرفع الجماعي ZIP', labelEn: 'Bulk ZIP Guide', href: '/admin/products/import-guide', primary: false },
    ],
    steps: [
      {
        num: '01',
        titleAr: 'البيانات الأساسية والرابط الدائم (Slug)',
        titleEn: 'Basic Info & SEO Slug',
        descAr:
          'أدخل اسم المنتج بالعربية والإنجليزية. يقوم النظام تلقائياً بتوليد رابط SEO نظيف (Slug) والتحقق الفوري من عدم تكرار الاسم أو الكود في قاعدة البيانات.',
        descEn:
          'Enter Arabic and English product names. The system auto-generates a clean SEO slug and runs live uniqueness checks.',
        tipAr: 'استخدم الوصف المختصر لإبراز أهم ميزتين تظهر تحت العنوان في صفحة المتجر.',
        tipEn: 'Use the short description to highlight the top 2 selling points on the product card.',
        actionHref: '/admin/products/add',
        actionLabelAr: 'افتح نموذج إضافة منتج',
        actionLabelEn: 'Open Add Product',
      },
      {
        num: '02',
        titleAr: 'التسعير، هامش الربح، والمخزون',
        titleEn: 'Pricing, Profit Margin & Stock',
        descAr:
          'حدد سعر التكلفة (لحساب صافي الربح في الدفتر المالي)، السعر الأصلي، وسعر الخصم الاختياري مع تاريخ انتهاء العرض. أضف كود SKU وباركود EAN-13 بضغطة زر.',
        descEn:
          'Set cost price (for ERP P&L), original price, optional sale price with expiration timer, plus one-click SKU and EAN-13 barcode generation.',
        tipAr: 'عند تحديد سعر خصم، يظهر شريط نسبة التوفير تلقائياً على كارت المنتج في المتجر.',
        tipEn: 'Setting a sale price automatically displays the discount percentage badge on storefront cards.',
        actionHref: '/admin/products',
        actionLabelAr: 'إدارة الأسعار والمخزون',
        actionLabelEn: 'Manage Pricing & Stock',
      },
      {
        num: '03',
        titleAr: 'الصور، الفيديو، واستوديو العرض والمواصفات',
        titleEn: 'Media, Video & Showcase Studio',
        descAr:
          'ارفع صورة الغلاف (Cover) وحتى 9 صور للمعرض وفيديوهين — يتم ضغط الصور تلقائياً إلى WebP للحفاظ على سرعة الموقع. أضف جدول المواصفات المزدوج اللغة وتبويبات العرض.',
        descEn:
          'Upload cover + up to 9 gallery images and 2 videos (auto-compressed to WebP). Add bilingual technical specs and showcase tabs.',
        tipAr: 'يمكنك سحب وترتيب الصور لتحديد الصورة الرئيسية التي تظهر للعملاء أولاً.',
        tipEn: 'Order your gallery images so the primary hero shot appears first.',
        actionHref: '/admin/products/add',
        actionLabelAr: 'تجربة رفع الوسائط',
        actionLabelEn: 'Try Media Upload',
      },
      {
        num: '04',
        titleAr: 'الرفع الجماعي عبر ملف ZIP (Bulk Import)',
        titleEn: 'Bulk Upload via ZIP Archive',
        descAr:
          'جهّز ملف products.csv وبجانبه مجلدات مرقمة (1, 2, 3...) تحتوي على صور كل منتج، ثم اضغط "استيراد ZIP" من صفحة كل المنتجات لرفع الكتالوج بالكامل في ثوانٍ.',
        descEn:
          'Prepare products.csv alongside numbered image folders (1, 2, 3...), then click Bulk Import ZIP in All Products.',
        tipAr: 'يوجد نموذج جاهز قابل للتحميل والتجربة داخل صفحة دليل الرفع الجماعي.',
        tipEn: 'A downloadable sample ZIP template is ready inside the Bulk Import Guide.',
        actionHref: '/admin/products/import-guide',
        actionLabelAr: 'افتح دليل الرفع الجماعي',
        actionLabelEn: 'Open Bulk ZIP Guide',
      },
      {
        num: '05',
        titleAr: 'إدارة التقييمات (5 نجوم) والمراجعات',
        titleEn: '5-Star Ratings & Reviews Control',
        descAr:
          'من صفحة تعديل أي منتج (#reviews)، يمكنك تعديل التقييم العام للمنتج، مراجعة تعليقات العملاء، تعديلها، إخفاؤها أو إضافة تقييمات جديدة، مع تحديث متوسط النجوم فوراً.',
        descEn:
          'Inside Edit Product (#reviews), adjust the overall product rating, edit/hide/delete customer reviews, or add new reviews with instant average recalculation.',
        tipAr: 'اضغط على شارة النجوم الصفراء في بطاقة المنتج بجدول الإدارة للانتقال مباشرةً لقسم المراجعات.',
        tipEn: 'Click the star badge on any product card in Admin Products to jump directly to its reviews.',
        actionHref: '/admin/products',
        actionLabelAr: 'استعراض تقييمات المنتجات',
        actionLabelEn: 'View Product Ratings',
      },
    ],
  },
  {
    slug: 'categories',
    iconKey: 'tree',
    color: '#0891b2',
    bgSoft: '#ecfeff',
    borderSoft: '#a5f3fc',
    badgeAr: 'الفصل الثاني • الهيكلة',
    badgeEn: 'Chapter 2 • Taxonomy',
    titleAr: 'الأقسام، البراندات، ووسوم الربط الذكي',
    titleEn: 'Categories, Brands & Smart Tags',
    summaryAr:
      'كيفية بناء شجرة الأقسام الرئيسية والفرعية، ربط العلامات التجارية، واستخدام وسوم الربط التلقائي لتصنيف المنتجات بذكاء.',
    summaryEn:
      'How to structure parent & subcategories, manage brand logos, and configure smart tags for automatic product categorization.',
    diagramType: 'categories_tree',
    quickLinks: [
      { labelAr: 'كل الأقسام', labelEn: 'All Categories', href: '/admin/categories', primary: false },
      { labelAr: 'إضافة قسم جديد', labelEn: 'Add Category', href: '/admin/categories/add', primary: true },
      { labelAr: 'إدارة البراندات', labelEn: 'Manage Brands', href: '/admin/brands', primary: false },
      { labelAr: 'وسوم الربط (Tags)', labelEn: 'Rule Tags', href: '/admin/tags', primary: false },
    ],
    steps: [
      {
        num: '01',
        titleAr: 'إنشاء الأقسام الرئيسية والفرعية',
        titleEn: 'Parent & Subcategory Hierarchy',
        descAr:
          'أنشئ القسم الرئيسي أولاً (مثل: الشبكات، أنظمة المراقبة)، ثم أنشئ الأقسام الفرعية وحدد القسم الأب لها ليظهر الهيكل الشجري في شريط التنقل بالمتجر.',
        descEn:
          'Create root categories first (e.g. Networking, CCTV), then create subcategories linked to their parent so the store navigation builds cleanly.',
        tipAr: 'ارفع أيقونة وصورة واضحة للقسم الرئيسي لتظهر بشكل جذاب في الصفحة الرئيسية.',
        tipEn: 'Upload a clean icon and banner image for root categories featured on the homepage.',
        actionHref: '/admin/categories/add',
        actionLabelAr: 'إضافة قسم جديد',
        actionLabelEn: 'Add New Category',
      },
      {
        num: '02',
        titleAr: 'وسوم الربط الذكي (Hybrid Tag Rules)',
        titleEn: 'Smart Tag-to-Category Rules',
        descAr:
          'عند ربط وسم معين بقسم، يقوم النظام تلقائياً بنسخ الوسوم للمنتجات المضافة في ذلك القسم وربطها بالأقسام المتطابقة لتقليل العمل اليدوي.',
        descEn:
          'Linking tags to categories lets the engine auto-sync tags and cross-link matching products automatically.',
        tipAr: 'يمكنك إضافة وسوم متعددة دفعة واحدة من صفحة الوسوم.',
        tipEn: 'You can bulk-create multiple tags at once from the Tags page.',
        actionHref: '/admin/tags/add',
        actionLabelAr: 'إضافة وسوم جديدة',
        actionLabelEn: 'Add Rule Tags',
      },
      {
        num: '03',
        titleAr: 'إدارة العلامات التجارية (Brands)',
        titleEn: 'Brand Directory & Logos',
        descAr:
          'أضف الشركات المصنعة (مثل Cisco, Hikvision, HP, Dell) مع الشعار الرسمي لظهورها في فلاتر البحث وصفحة تفاصيل المنتج.',
        descEn:
          'Register manufacturers (Cisco, Hikvision, HP, Dell) with official logos for search filters and product detail headers.',
        tipAr: 'يمكنك أيضاً إضافة براند سريع مباشرة أثناء إضافة أو تعديل المنتج.',
        tipEn: 'You can also quick-add a brand inline while creating or editing any product.',
        actionHref: '/admin/brands/add',
        actionLabelAr: 'إضافة براند جديد',
        actionLabelEn: 'Add New Brand',
      },
    ],
  },
  {
    slug: 'bundles',
    iconKey: 'cubes',
    color: '#7c3aed',
    bgSoft: '#f5f3ff',
    borderSoft: '#ddd6fe',
    badgeAr: 'الفصل الثالث • الباقات',
    badgeEn: 'Chapter 3 • Bundles',
    titleAr: 'باقات التوفير الذكية (Bundles)',
    titleEn: 'Smart Value Bundles',
    summaryAr:
      'تجميع عدة منتجات في باقة واحدة بسعر مخفض، مع تطبيق الخصم تلقائياً فقط عند اختيار العميل لكافة عناصر الباقة.',
    summaryEn:
      'Combine multiple products into one discounted package where the bundle discount unlocks only when all items are selected.',
    diagramType: 'bundle_logic',
    quickLinks: [
      { labelAr: 'كل الباقات', labelEn: 'All Bundles', href: '/admin/bundles', primary: false },
      { labelAr: 'إنشاء باقة جديدة', labelEn: 'Create Bundle', href: '/admin/bundles/add', primary: true },
    ],
    steps: [
      {
        num: '01',
        titleAr: 'اختيار منتجات الباقة والكميات',
        titleEn: 'Select Bundle Products & Quantities',
        descAr:
          'في استوديو الباقات، اختر المنتجات المتكاملة (مثلاً: راوتر + كابل شبكة + سويتش) وحدد الكمية المطلوبة من كل منتج.',
        descEn:
          'In Bundle Studio, pick complementary products (e.g. Router + Patch Cord + Switch) and set quantities for each.',
        tipAr: 'تظهر الباقة تلقائياً داخل صفحة تفاصيل كل منتج مشمول بها لزيادة متوسط قيمة الطلب.',
        tipEn: 'Each bundle automatically appears on the product details page of every included item.',
        actionHref: '/admin/bundles/add',
        actionLabelAr: 'افتح استوديو الباقات',
        actionLabelEn: 'Open Bundle Studio',
      },
      {
        num: '02',
        titleAr: 'تسعير الباقة ومدة الصلاحية',
        titleEn: 'Bundle Pricing & Expiry Window',
        descAr:
          'أدخل نسبة الخصم أو السعر النهائي للباقة، وحدد تاريخ انتهاء العرض إن وجد. يحسب النظام مبلغ التوفير تلقائياً.',
        descEn:
          'Enter either discount percentage or final bundle price, plus an optional expiration date. Savings are calculated live.',
        tipAr: 'الخصم يُفعّل للعميل فقط عند تحديد جميع منتجات الباقة، وإلا تُحسب بالأسعار الفردية.',
        tipEn: 'The discount unlocks only when all bundle items remain checked by the shopper.',
        actionHref: '/admin/bundles',
        actionLabelAr: 'إدارة الباقات الحالية',
        actionLabelEn: 'Manage Existing Bundles',
      },
    ],
  },
  {
    slug: 'orders',
    iconKey: 'orders',
    color: '#059669',
    bgSoft: '#ecfdf5',
    borderSoft: '#a7f3d0',
    badgeAr: 'الفصل الرابع • المبيعات',
    badgeEn: 'Chapter 4 • Fulfillment',
    titleAr: 'متابعة الطلبات، الشحن، والمرتجعات (RMA)',
    titleEn: 'Orders Lifecycle & Returns (RMA)',
    summaryAr:
      'إدارة دورة حياة الطلب من لحظة إنشائه وحتى التسليم والتحصيل، مع تتبع حجز المخزون ومعالجة طلبات الاسترجاع.',
    summaryEn:
      'Manage every order from placement to delivery, track reserved warehouse stock, and process RMA return requests.',
    diagramType: 'orders_lifecycle',
    quickLinks: [
      { labelAr: 'إدارة الطلبات', labelEn: 'Manage Orders', href: '/admin/orders', primary: true },
      { labelAr: 'المرتجعات (RMA)', labelEn: 'Returns & RMA', href: '/admin/returns', primary: false },
    ],
    steps: [
      {
        num: '01',
        titleAr: 'مراجعة الطلب وتأكيده (NEW → CONFIRMED)',
        titleEn: 'Review & Confirm Order',
        descAr:
          'عند إتمام العميل للطلب، يدخل بحالة NEW ويتم حجز الكمية تلقائياً في المخزون (Reserved Stock). راجع بيانات العميل والعنوان ثم أكد الطلب مع تحديد مصاريف الشحن.',
        descEn:
          'New orders enter as NEW and reserve inventory automatically. Verify customer contact & governorate, then confirm with shipping fee.',
        tipAr: 'اضغط على أي طلب لعرض تفاصيل المنتجات، طريقة الدفع، وسجل التتبع الزمني.',
        tipEn: 'Click any order to inspect line items, payment method, and the full tracking timeline.',
        actionHref: '/admin/orders',
        actionLabelAr: 'فتح جدول الطلبات',
        actionLabelEn: 'Open Orders Table',
      },
      {
        num: '02',
        titleAr: 'التجهيز والشحن والتسليم (PROCESSING → SHIPPED → DELIVERED)',
        titleEn: 'Processing, Shipping & Delivery',
        descAr:
          'حدّث حالة الطلب مع كل مرحلة: التجهيز بالمستودع، التسليم لشركة الشحن، ثم التسليم النهائي للعميل — ليظهر التحديث لحظياً في صفحة تتبع الطلب ويصل إيميل تلقائي للعميل.',
        descEn:
          'Advance status through Processing, Shipped, and Delivered — customers see every update live on Track Order and receive automated email receipts.',
        tipAr: 'عند تحول الحالة إلى DELIVERED يتم خصم الكمية نهائياً من المخزون الفعلي وتسجيل الإيراد والربح في الدفتر المالي.',
        tipEn: 'Marking DELIVERED finalizes stock deduction and posts revenue & profit to the financial ledger.',
        actionHref: '/admin/orders',
        actionLabelAr: 'تحديث حالات الطلبات',
        actionLabelEn: 'Update Order Statuses',
      },
      {
        num: '03',
        titleAr: 'تحويل الطلب إلى "طلب مرتجع" أو تسجيل RMA جديد',
        titleEn: 'Move Order to Return Requested or Create RMA',
        descAr:
          'من قائمة إجراءات الطلب في /admin/orders اختر "نقل إلى طلب مرتجع"، أو افتح /admin/returns واضغط "تسجيل مرتجع جديد" واجلب الطلب برقم الطلب لتظهر المنتجات وصورها تلقائياً.',
        descEn:
          'Choose "Move to Return Requested" in /admin/orders, or create an RMA directly in /admin/returns by looking up the order number.',
        tipAr: 'أي طلب يتم تحويله إلى "طلب مرتجع" يظهر فوراً في صفحة إدارة المرتجعات (/admin/returns).',
        tipEn: 'Any order moved to Return Requested appears immediately in /admin/returns.',
        actionHref: '/admin/returns',
        actionLabelAr: 'فتح إدارة المرتجعات',
        actionLabelEn: 'Open Returns (RMA)',
      },
      {
        num: '04',
        titleAr: 'اعتماد المرتجع واستلامه وفحص الجودة (QC Inspection)',
        titleEn: 'Approve, Receive & QC Inspect Returned Items',
        descAr:
          'اعتمد طلب المرتجع ثم سجل استلامه بالمستودع، وبعدها افتح نافذة "فحص الجودة (QC)" لتحديد حالة كل قطعة (مغلف / مفتوح سليم / تالف) وتوجيهها: إما إرجاعها للمخزون المتاح للبيع أو نقلها لمخزون التوالف.',
        descEn:
          'Approve and mark the return received, then run QC Inspection to set item condition and route units either back to sellable stock or to damaged stock.',
        tipAr: 'لا يتم تكرار زيادة المخزون أبداً؛ النظام يتحقق تلقائياً مما إذا كان الطلب قد شُحن فعلياً أم ما زال محجوزاً.',
        tipEn: 'Inventory integrity is guarded automatically based on whether the order was physically dispatched or only reserved.',
        actionHref: '/admin/returns',
        actionLabelAr: 'فحص جودة المرتجعات',
        actionLabelEn: 'Run RMA QC Inspection',
      },
      {
        num: '05',
        titleAr: 'التسوية المالية ورد المبلغ وإشعار العميل بالبريد',
        titleEn: 'Refund Settlement, P&L Deduction & Customer Email',
        descAr:
          'عند الضغط على "تسوية ورد المبلغ" (Refunded)، يتم تسجيل قيد استرداد مالي (OUTFLOW) وخصم قيمة المرتجع من صافي المبيعات والأرباح في الدفتر المالي، كما يُرسل بريد إلكتروني تلقائي للعميل مع كل تغيير في حالة المرتجع.',
        descEn:
          'Settling a refund posts an OUTFLOW financial transaction, deducts the return from realized sales & net profit, and emails the customer automatically at each RMA stage.',
        tipAr: 'تأكد من مراجعة الدفتر المالي (/admin/finance) لمتابعة صافي المبيعات بعد خصم المرتجعات.',
        tipEn: 'Check the Financial Ledger (/admin/finance) to monitor net revenue & profit after refunds.',
        actionHref: '/admin/finance',
        actionLabelAr: 'مراجعة الدفتر المالي',
        actionLabelEn: 'View Financial Ledger',
      },
    ],
  },
  {
    slug: 'operations',
    iconKey: 'finance',
    color: '#d97706',
    bgSoft: '#fffbeb',
    borderSoft: '#fde68a',
    badgeAr: 'الفصل الخامس • المالية والتسويق',
    badgeEn: 'Chapter 5 • Finance & Marketing',
    titleAr: 'الحسابات المالية، الكوبونات، السلايدر والخدمات',
    titleEn: 'Finance, Coupons, Hero Slider & Services',
    summaryAr:
      'متابعة الدفتر المالي وصافي الأرباح، إنشاء أكواد الخصم الترويجية، تحديث بانرات الصفحة الرئيسية، وإدارة الخدمات الفنية.',
    summaryEn:
      'Track P&L in the financial ledger, create promo coupons, update homepage hero banners, and manage technical services.',
    diagramType: 'operations_grid',
    quickLinks: [
      { labelAr: 'الدفتر المالي', labelEn: 'Financial Ledger', href: '/admin/finance', primary: true },
      { labelAr: 'كوبونات الخصم', labelEn: 'Coupons', href: '/admin/coupons', primary: false },
      { labelAr: 'سلايدر الرئيسية', labelEn: 'Hero Slider', href: '/admin/slider', primary: false },
      { labelAr: 'إدارة الخدمات', labelEn: 'Services', href: '/admin/services', primary: false },
    ],
    steps: [
      {
        num: '01',
        titleAr: 'الدفتر المالي وتحليل الأرباح (Financials)',
        titleEn: 'Financial Ledger & Profit Analytics',
        descAr:
          'تابع إجمالي الإيرادات، تكلفة البضاعة المباعة (COGS)، صافي الربح، والمرتجعات مع إمكانية تسجيل المعاملات المالية ومراجعتها.',
        descEn:
          'Monitor total revenue, COGS, net profit, and refunds in real time across store operations.',
        tipAr: 'دقة سعر التكلفة في المنتجات تضمن دقة تقارير صافي الربح هنا.',
        tipEn: 'Accurate product cost prices ensure exact net profit reporting in the ledger.',
        actionHref: '/admin/finance',
        actionLabelAr: 'عرض الدفتر المالي',
        actionLabelEn: 'Open Financial Ledger',
      },
      {
        num: '02',
        titleAr: 'كوبونات الخصم والعروض الترويجية',
        titleEn: 'Promo Coupons & Discounts',
        descAr:
          'أنشئ كوبونات بنسبة مئوية أو مبلغ ثابت، مع حد أدنى للطلب، حد أقصى للاستخدام، وتاريخ انتهاء.',
        descEn:
          'Create percentage or fixed-amount promo codes with minimum order totals, usage limits, and expiry dates.',
        tipAr: 'يمكن للعميل تطبيق الكوبون مباشرة في صفحة عربة التسوق وإتمام الطلب.',
        tipEn: 'Customers can apply active promo codes directly inside the Checkout page.',
        actionHref: '/admin/coupons',
        actionLabelAr: 'إدارة الكوبونات',
        actionLabelEn: 'Manage Coupons',
      },
      {
        num: '03',
        titleAr: 'سلايدر الرئيسية والخدمات الفنية',
        titleEn: 'Homepage Slider & Services',
        descAr:
          'حدّث صور وعناوين وروابط البانرات الرئيسية في صفحة السلايدر، وأضف خدمات التركيب والصيانة والأنظمة في قسم الخدمات.',
        descEn:
          'Update homepage hero slides (image, bilingual copy, CTA link) and manage installation/support services.',
        tipAr: 'تأكد من كتابة النصوص بالعربية والإنجليزية لضمان تجربة متكاملة عند تبديل اللغة.',
        tipEn: 'Fill both Arabic and English fields so language switching remains seamless.',
        actionHref: '/admin/slider',
        actionLabelAr: 'تعديل سلايدر الرئيسية',
        actionLabelEn: 'Edit Hero Slider',
      },
    ],
  },
];

export const SETUP_CHECKLIST = [
  {
    step: 1,
    titleAr: 'إضافة البراندات',
    titleEn: 'Add Brands',
    descAr: 'سجّل العلامات التجارية وشعاراتها أولاً.',
    descEn: 'Register manufacturers & logos first.',
    href: '/admin/brands/add',
  },
  {
    step: 2,
    titleAr: 'بناء الأقسام والوسوم',
    titleEn: 'Build Categories & Tags',
    descAr: 'أنشئ الأقسام الرئيسية ثم الفرعية واربطها بالوسوم.',
    descEn: 'Create parent & subcategories with smart tags.',
    href: '/admin/categories/add',
  },
  {
    step: 3,
    titleAr: 'رفع المنتجات',
    titleEn: 'Upload Products',
    descAr: 'أضف المنتجات فردياً أو عبر ملف ZIP.',
    descEn: 'Add single items or bulk import via ZIP.',
    href: '/admin/products/add',
  },
  {
    step: 4,
    titleAr: 'تجهيز الباقات والعروض',
    titleEn: 'Configure Bundles & Promos',
    descAr: 'أنشئ باقات التوفير وكوبونات الخصم والسلايدر.',
    descEn: 'Set up value bundles, coupons & hero slides.',
    href: '/admin/bundles/add',
  },
  {
    step: 5,
    titleAr: 'متابعة الطلبات والمالية',
    titleEn: 'Fulfill Orders & Track P&L',
    descAr: 'أكد الطلبات وحدث حالات الشحن وراقب الأرباح.',
    descEn: 'Confirm orders, ship, and track net profit.',
    href: '/admin/orders',
  },
];
