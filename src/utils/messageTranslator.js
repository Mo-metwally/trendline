/**
 * Universal Bilingual System Message Translator (AR <-> EN)
 * Shared by Express Backend (CommonJS) and Next.js Frontend (ESM / Client Components).
 * Ensures every error, warning, validation, and status message matches the active website language.
 */

const EXACT_PAIRS = [
  // ================= ORDERS & TRACKING =================
  [
    'No orders found matching the provided reference',
    'لم يتم العثور على أي طلبات مطابقة لكود الطلب أو رقم الهاتف المدخل',
  ],
  ['No orders found', 'لم يتم العثور على أي طلبات مطابقة'],
  ['Order number or phone number is required', 'يرجى إدخال كود الطلب أو رقم الهاتف للبحث'],
  ['Order ID or number is required', 'معرّف الطلب أو رقم الطلب مطلوب'],
  ['Order not found', 'الطلب غير موجود'],
  ['Cart cannot be empty', 'سلة المشتريات لا يمكن أن تكون فارغة'],
  ['Your cart is empty', 'سلة المشتريات فارغة'],
  ['Cart is empty', 'سلة المشتريات فارغة'],
  ['Order placed successfully!', 'تم تقديم طلبك بنجاح!'],
  [
    'Customer name, phone, governorate, city, and street address are strictly required',
    'يرجى إدخال الاسم ورقم الهاتف والمحافظة والمدينة والعنوان التفصيلي بالكامل',
  ],
  [
    'Please enter a valid email address (e.g. name@example.com)',
    'يرجى إدخال بريد إلكتروني صحيح (مثال: name@example.com)',
  ],
  ['Invalid email address', 'يرجى إدخال بريد إلكتروني صحيح'],
  [
    'Sorry, order details cannot be modified because the shipment is already out for delivery or delivered.',
    'عفواً، لا يمكن تعديل بيانات الطلب لأنه قيد الشحن أو تم تسليمه بالفعل.',
  ],
  [
    'Sorry, this order cannot be cancelled because it is already shipped or delivered.',
    'عفواً، لا يمكن إلغاء الطلب لأنه قيد الشحن أو تم تسليمه بالفعل.',
  ],
  ['Order details updated successfully', 'تم تحديث بيانات الطلب بنجاح'],
  ['Order updated successfully', 'تم تحديث تفاصيل الطلب بنجاح'],
  ['Order cancelled successfully', 'تم إلغاء الطلب بنجاح'],
  [
    'Please enter the shipping fee before transitioning the order status',
    'يرجى إدخال قيمة مصاريف الشحن أولاً قبل نقل حالة الطلب',
  ],
  ['Comment text is required', 'نص التعليق مطلوب'],
  ['Comment and report saved successfully', 'تم حفظ التعليق والتقرير بنجاح'],
  ['Failed to save comment', 'فشل حفظ التعليق'],
  ['Error while saving comment', 'حدث خطأ أثناء حفظ التعليق'],
  ['Failed to save report', 'تعذر حفظ التقرير'],
  ['Product to add was not found', 'المنتج المطلوب إضافته غير موجود'],
  ['Order line item not found', 'بند المنتج غير موجود في الطلب'],
  [
    'Cannot remove the only item in the order; cancel the order instead or add another item first.',
    'لا يمكن إزالة المنتج الوحيد في الطلب؛ يمكنك إلغاء الطلب بدلاً من ذلك أو إضافة منتج آخر أولاً.',
  ],
  [
    'Returns can only be requested for delivered orders',
    'يمكن طلب الاسترجاع فقط للطلبات التي تم تسليمها بالفعل',
  ],
  [
    'Return window (14 days) has expired',
    'عفواً، انتهت مهلة الاسترجاع المسموحة (14 يوماً من الاستلام)',
  ],
  ['RMA Return request submitted successfully', 'تم إرسال طلب الاسترجاع بنجاح وجارٍ مراجعته'],
  ['Failed to update', 'فشل التحديث'],
  ['Error saving data', 'حدث خطأ أثناء حفظ البيانات'],
  ['Failed to modify items', 'فشل تعديل المنتجات'],
  ['Error modifying items', 'حدث خطأ أثناء تعديل المنتجات'],
  ['Failed to cancel order', 'فشل إلغاء الطلب'],
  ['Error cancelling order', 'حدث خطأ أثناء إلغاء الطلب'],
  ['Connection error', 'تعذر الاتصال بالخادم، يرجى المحاولة لاحقاً'],
  ['Server connection error', 'تعذر الاتصال بالخادم، يرجى المحاولة لاحقاً'],
  ['Error communicating with server', 'حدث خطأ أثناء التواصل مع السيرفر'],
  ['Internal Server Error', 'حدث خطأ داخلي في الخادم، يرجى المحاولة لاحقاً'],

  // ================= CART =================
  ['Failed to retrieve cart', 'تعذر استرجاع بيانات سلة المشتريات'],
  ['product_id is required', 'معرّف المنتج مطلوب'],
  ['Product not found or unavailable', 'المنتج غير موجود أو غير متاح حالياً'],
  ['This product is currently out of stock', 'المنتج غير متوفر حالياً في المخزن'],
  ['bundle_id is required', 'معرّف الباقة (الباندل) مطلوب'],
  ['Bundle not found or unavailable', 'الباقة غير موجودة أو غير متاحة حالياً'],
  ['Item added to cart successfully', 'تمت إضافة المنتج إلى سلة المشتريات بنجاح!'],
  ['Item added to your cart successfully!', 'تمت إضافة المنتج إلى سلة المشتريات بنجاح!'],
  ['Failed to add item to cart', 'عذراً، تعذر إضافة المنتج إلى السلة'],
  ['Item not found in cart', 'العنصر غير موجود في سلة المشتريات'],
  ['Cart item updated', 'تم تحديث الكمية في السلة'],
  ['Failed to update cart item', 'تعذر تعديل الكمية'],
  ['Item removed from cart', 'تم حذف المنتج من السلة'],
  ['Failed to remove item', 'تعذر حذف المنتج'],
  ['Cart cleared successfully', 'تم إفراغ سلة المشتريات'],
  ['Failed to clear cart', 'تعذر إفراغ سلة المشتريات'],

  // ================= COUPONS & DISCOUNTS =================
  ['Please enter a coupon code', 'يرجى إدخال كود الخصم أولاً'],
  ['Invalid or inactive coupon code', 'كود الخصم غير صحيح أو غير مفعل حالياً'],
  ['This coupon code has expired', 'عفواً، انتهت صلاحية كود الخصم هذا'],
  [
    'Coupon usage limit has been reached',
    'عفواً، تم استنفاد الحد الأقصى المسموح لاستخدام هذا الكوبون',
  ],
  [
    'This coupon is exclusively valid for your first order',
    'عفواً، هذا الكوبون مخصص للطلب الأول فقط لهذا الرقم',
  ],
  [
    'Phone number is required to verify first-order coupon eligibility',
    'يرجى إدخال رقم الهاتف للتحقق من أهلية كوبون الطلب الأول',
  ],
  ['Coupon not found', 'الكوبون غير موجود'],
  ['Coupon created successfully', 'تم إنشاء الكوبون بنجاح'],
  ['Coupon updated successfully', 'تم تحديث بيانات الكوبون بنجاح'],
  ['Coupon deleted successfully', 'تم حذف الكوبون بنجاح'],
  ['Coupon name is required', 'اسم الكوبون إجباري، يرجى إدخال اسم واضح للكوبون'],
  [
    'Coupon code must be at least 3 alphanumeric characters without spaces or symbols',
    'كود الكوبون يجب أن يتكون من 3 أحرف إنجليزية وأرقام على الأقل بدون رموز أو مسافات',
  ],
  [
    'Discount type must be percentage or fixed amount',
    'نوع الخصم يجب أن يكون نسبة مئوية أو مبلغ ثابت',
  ],
  ['Discount value must be greater than zero', 'قيمة الخصم يجب أن تكون رقماً أكبر من صفر'],
  ['Percentage discount cannot exceed 100%', 'نسبة الخصم المئوية لا يمكن أن تتجاوز 100%'],
  ['Failed to load coupons', 'تعذر تحميل بيانات الكوبونات'],
  ['Error saving coupon', 'حدث خطأ أثناء حفظ الكوبون'],
  ['Failed to toggle coupon status', 'فشل تغيير حالة الكوبون'],
  ['Failed to delete coupon', 'تعذر حذف الكوبون'],

  // ================= AUTH, SESSION, OTP & RBAC =================
  ['Email and password are required', 'يرجى إدخال البريد الإلكتروني وكلمة المرور'],
  ['Invalid credentials or inactive account', 'بيانات الدخول غير صحيحة أو الحساب غير مفعل'],
  ['Invalid credentials', 'البريد الإلكتروني أو كلمة المرور غير صحيحة'],
  ['Missing credentials', 'يرجى إدخال بيانات تسجيل الدخول كاملة'],
  ['Login successful', 'تم تسجيل الدخول بنجاح'],
  ['Language must be "ar" or "en"', 'يجب أن تكون اللغة المختارة العربية أو الإنجليزية'],
  ['Preferences updated successfully', 'تم تحديث التفضيلات بنجاح'],
  ['All fields are required', 'يرجى ملء جميع الحقول المطلوبة'],
  ['Email already registered', 'البريد الإلكتروني مسجل بالفعل لحساب آخر'],
  ['Admin account created successfully', 'تم إنشاء حساب المشرف بنجاح'],
  [
    'Authentication token is missing. Please log in.',
    'يرجى تسجيل الدخول للمتابعة (رمز الجلسة مفقود)',
  ],
  ['Invalid or expired session token.', 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً'],
  ['Session expired, please log in again', 'انتهت صلاحية جلسة الإدارة، يرجى تسجيل الدخول مجدداً'],
  ['Unauthorized access.', 'غير مصرح لك بالوصول إلى هذه الصفحة أو الإجراء'],
  ['Email is required', 'البريد الإلكتروني مطلوب'],
  [
    'If this email is registered, an OTP code has been dispatched.',
    'إذا كان البريد الإلكتروني مسجلاً، فقد تم إرسال رمز التحقق (OTP) إليه.',
  ],
  [
    'Email, OTP code, and new password are required',
    'البريد الإلكتروني ورمز التحقق وكلمة المرور الجديدة مطلوبة',
  ],
  [
    'Password must be at least 8 characters long',
    'يجب ألا تقل كلمة المرور عن 8 أحرف',
  ],
  ['Invalid request or expired OTP', 'طلب غير صالح أو انتهت صلاحية رمز التحقق'],
  [
    'No active OTP found or code has expired. Please request a new code.',
    'لا يوجد رمز تحقق نشط أو انتهت صلاحيته، يرجى طلب رمز جديد.',
  ],
  [
    'Maximum verification attempts exceeded. Please request a new OTP code.',
    'تم تجاوز الحد الأقصى لمحاولات التحقق، يرجى طلب رمز جديد.',
  ],
  [
    'Password has been reset successfully. You may now log in with your new password.',
    'تمت إعادة تعيين كلمة المرور بنجاح، يمكنك الآن تسجيل الدخول.',
  ],

  // ================= CATALOG, BUNDLES, SERVICES, CMS & ERP =================
  ['Product not found', 'المنتج غير موجود'],
  ['المنتج غير موجود (Product not found)', 'المنتج غير موجود'],
  ['At least one category is required for the product', 'يجب اختيار قسم واحد على الأقل للمنتج'],
  [
    'Product created and auto-categorized successfully',
    'تم إضافة المنتج وتصنيفه بنجاح',
  ],
  ['No products provided for import', 'لم يتم توفير أي منتجات للاستيراد'],
  ['Category not found', 'القسم غير موجود'],
  ['Category cannot be its own parent', 'لا يمكن أن يكون القسم قسماً رئيسياً لنفسه'],
  ['Category created successfully with tag mapping rules', 'تم إنشاء القسم بنجاح'],
  ['Category updated successfully', 'تم تحديث بيانات القسم بنجاح'],
  ['Category deleted successfully', 'تم حذف القسم بنجاح'],
  ['Both Arabic and English brand names are required', 'اسم العلامة التجارية بالعربية والإنجليزية مطلوب'],
  ['Brand not found', 'العلامة التجارية غير موجودة'],
  ['Brand updated successfully', 'تم تحديث العلامة التجارية بنجاح'],
  ['Brand deleted successfully', 'تم حذف العلامة التجارية بنجاح'],
  ['Both Arabic and English tag names are required', 'اسم الوسم بالعربية والإنجليزية مطلوب'],
  ['Tag not found', 'الوسم غير موجود'],
  ['Tag updated successfully', 'تم تحديث الوسم بنجاح'],
  ['Tag deleted successfully', 'تم حذف الوسم بنجاح'],
  ['Bundle not found', 'الباقة (الباندل) غير موجودة'],
  ['Bundle name is required', 'اسم الباندل إجباري، يرجى إدخال اسم الباندل'],
  ['At least one product is required inside the bundle', 'يجب اختيار منتج واحد على الأقل داخل الباندل'],
  ['Bundle created successfully', 'تم إنشاء الباندل بنجاح'],
  ['Bundle updated successfully', 'تم تحديث الباندل بنجاح'],
  ['Bundle status updated', 'تم تحديث حالة الباندل'],
  ['Bundle deleted successfully', 'تم حذف الباندل بنجاح'],
  ['Failed to load bundles', 'تعذر تحميل بيانات الباندلز'],
  ['Failed to toggle bundle status', 'فشل تغيير حالة الباندل'],
  ['Failed to delete bundle', 'فشل حذف الباندل'],
  [
    'Review submitted and waiting for moderation approval',
    'تم إرسال تقييمك بنجاح وبانتظار المراجعة والاعتماد',
  ],
  ['Service not found', 'الخدمة غير موجودة'],
  ['Both Arabic and English service names are required', 'اسم الخدمة بالعربية والإنجليزية مطلوب'],
  ['Service created successfully', 'تم إضافة الخدمة بنجاح'],
  ['Service updated successfully', 'تم تحديث بيانات الخدمة بنجاح'],
  ['Service deleted successfully', 'تم حذف الخدمة بنجاح'],
  ['Banner not found', 'البانر غير موجود'],
  ['Items array is required', 'مصفوفة العناصر مطلوبة'],
  ['Banners reordered successfully', 'تم حفظ ترتيب البانرات بنجاح'],
  ['Banner deleted successfully', 'تم حذف البانر بنجاح'],
  ['Shipping zone not found', 'منطقة الشحن غير موجودة'],
  ['Page not found', 'الصفحة غير موجودة'],
  ['Settings batch updated successfully', 'تم تحديث إعدادات النظام بنجاح'],
  ['Settings updated successfully', 'تم تحديث الإعدادات بنجاح'],
  ['Failed to update card', 'فشل تحديث الكارت'],
  ['Failed to create card', 'فشل إنشاء الكارت'],
  ['Failed to update slide', 'فشل تحديث الشريحة'],
  ['Failed to create slide', 'فشل إنشاء الشريحة'],
  [
    'Product ID, quantity_change (positive/negative), and audit notes are required',
    'معرّف المنتج وقيمة تعديل الكمية وملاحظة الجرد مطلوبة',
  ],
  ['Adjustment would result in negative stock', 'لا يمكن أن يؤدي التعديل إلى رصيد مخزون سالب'],
  ['Stock adjusted successfully and logged in ledger', 'تم تعديل المخزون وتسجيل الحركة بنجاح'],
  ['Supplier and items are required', 'يرجى تحديد المورد والأصناف المطلوبة'],
  ['Purchase Order created', 'تم إنشاء أمر الشراء بنجاح'],
  ['Purchase Order not found', 'أمر الشراء غير موجود'],
  ['PO already received', 'تم استلام أمر الشراء هذا مسبقاً'],
  [
    'PO received, stock updated, and weighted average cost adjusted',
    'تم استلام أمر الشراء وتحديث المخزون ومتوسط التكلفة بنجاح',
  ],
  ['RMA QC Inspection processed successfully', 'تمت معالجة فحص المرتجع بنجاح'],
  [
    'Product cost and price updated and expected profits recalculated',
    'تم تحديث تكلفة وسعر المنتج وإعادة حساب الأرباح المتوقعة بنجاح',
  ],
];

// Build fast case-insensitive lookup maps
const EN_TO_AR = new Map();
const AR_TO_EN = new Map();

for (const [en, ar] of EXACT_PAIRS) {
  EN_TO_AR.set(en.toLowerCase().trim(), ar);
  AR_TO_EN.set(ar.toLowerCase().trim(), en);
}

// Additional aliases
EN_TO_AR.set('يجب اختيار قسم واحد على الأقل للمنتج (category is required)', 'يجب اختيار قسم واحد على الأقل للمنتج');
AR_TO_EN.set('يجب اختيار قسم واحد على الأقل للمنتج (category is required)', 'At least one category is required for the product');
EN_TO_AR.set('اسم الباندل إجباري (bundle name is required)', 'اسم الباندل إجباري، يرجى إدخال اسم الباندل');
AR_TO_EN.set('اسم الباندل إجباري (bundle name is required)', 'Bundle name is required');
AR_TO_EN.set('حدث خطأ في الاتصال بالخادم', 'Server connection error');
AR_TO_EN.set('تعذر الاتصال بالخادم', 'Failed to connect to the server');
AR_TO_EN.set('فشل إرسال الرسالة، يرجى المحاولة لاحقاً', 'Failed to send message, please try again later');

// Dynamic Regex Rules for Parameterized Messages
const DYNAMIC_PATTERNS = [
  // Product / Bundle / Order not found or unavailable
  {
    enRegex: /^Product #(.+) is unavailable$/i,
    toAr: (m) => `المنتج رقم (#${m[1]}) غير متاح حالياً`,
  },
  {
    enRegex: /^Product #(.+) not found$/i,
    toAr: (m) => `المنتج رقم (#${m[1]}) غير موجود`,
  },
  {
    enRegex: /^Bundle #(.+) is unavailable$/i,
    toAr: (m) => `الباقة رقم (#${m[1]}) غير متاحة حالياً`,
  },
  {
    enRegex: /^Bundle #(.+) not found$/i,
    toAr: (m) => `الباقة رقم (#${m[1]}) غير موجودة`,
  },
  {
    enRegex: /^Order #(.+) not found$/i,
    toAr: (m) => `الطلب رقم (#${m[1]}) غير موجود`,
  },
  {
    enRegex: /^RMA #(.+) not found$/i,
    toAr: (m) => `طلب المرتجع رقم (#${m[1]}) غير موجود`,
  },

  // Insufficient stock (OrderLifecycleService & OrderController)
  {
    enRegex: /^Insufficient stock for (.+?) \((.+?)\)\. Available:\s*(\d+),\s*Requested:\s*(\d+)$/i,
    toAr: (m) => `المخزون المتاح للمنتج (${m[1]}) غير كافٍ. المتاح حالياً: ${m[3]}، والمطلوب: ${m[4]}`,
  },
  {
    enRegex: /^Insufficient bundle component stock for (.+?)\. Available:\s*(\d+),\s*Required:\s*(\d+)$/i,
    toAr: (m) => `المخزون المتاح لمكوّن الباقة (${m[1]}) غير كافٍ. المتاح: ${m[2]}، والمطلوب: ${m[3]}`,
  },
  {
    arRegex: /^المخزون المتاح للمنتج \((.+?)\) غير كافٍ\. المتاح:\s*(\d+)$/,
    toEn: (m) => `Insufficient stock for (${m[1]}). Available: ${m[2]}`,
  },
  {
    arRegex: /^المخزون المتاح غير كافٍ لزيادة الكمية\. المتاح الإضافي:\s*(\d+)$/,
    toEn: (m) => `Insufficient stock to increase quantity. Additional available: ${m[1]}`,
  },

  // Order lifecycle status transitions
  {
    enRegex: /^Order must be 'new', 'confirmed' or 'processing' before dispatching as 'shipped'\. Current:\s*(.+)$/i,
    toAr: () => 'يجب أن يكون الطلب في حالة (جديد أو مؤكد أو قيد التنفيذ) قبل نقله إلى حالة الشحن.',
  },
  {
    enRegex: /^Cannot cancel order in status '(.+?)'\. Must be before shipping\.$/i,
    toAr: () => 'لا يمكن إلغاء الطلب في حالته الحالية (الإلغاء متاح قبل خروج الشحنة فقط).',
  },

  // RBAC & OTP dynamic messages
  {
    enRegex: /^Access denied\. Requires one of the following roles:\s*\[(.+)\]$/i,
    toAr: (m) => `غير مصرح لك بهذا الإجراء. يتطلب إحدى الصلاحيات التالية: [${m[1]}]`,
  },
  {
    enRegex: /^Invalid OTP code\.\s*(\d+) attempt\(s\) remaining\.$/i,
    toAr: (m) => `رمز التحقق غير صحيح. متبقي ${m[1]} محاولة.`,
  },
  {
    enRegex: /^Invalid OTP code\.\s*Code locked\.$/i,
    toAr: () => 'رمز التحقق غير صحيح. تم إيقاف الرمز، يرجى طلب رمز جديد.',
  },

  // Coupon dynamic messages
  {
    enRegex: /^Minimum order subtotal for this coupon is (.+) EGP$/i,
    toAr: (m) => `الحد الأدنى لقيمة المنتجات لتفعيل هذا الكوبون هو ${m[1]} ج.م`,
  },
  {
    arRegex: /^الحد الأدنى لقيمة المنتجات لتفعيل هذا الكوبون هو (.+) ج\.م$/,
    toEn: (m) => `Minimum order subtotal for this coupon is ${m[1]} EGP`,
  },
  {
    enRegex: /^You have reached the maximum usage limit for this coupon \((\d+) time\(s\)\)$/i,
    toAr: (m) => `لقد وصلت للحد الأقصى المسموح به لاستخدام هذا الكوبون (${m[1]} مرة)`,
  },
  {
    arRegex: /^لقد وصلت للحد الأقصى المسموح به لاستخدام هذا الكوبون \((\d+) مرة لهذا الرقم\)$/,
    toEn: (m) => `You have reached the maximum usage limit for this coupon (${m[1]} time(s))`,
  },
  {
    enRegex: /^Coupon (.+) applied successfully!$/i,
    toAr: (m) => `تم تطبيق كود الخصم (${m[1]}) بنجاح!`,
  },
  {
    arRegex: /^تم تطبيق كود الخصم \((.+)\) بنجاح!$/,
    toEn: (m) => `Coupon ${m[1]} applied successfully!`,
  },
  {
    arRegex: /^كود الكوبون \((.+)\) مستخدم بالفعل في كوبون آخر$/,
    toEn: (m) => `Coupon code (${m[1]}) is already in use by another coupon`,
  },

  // Catalog uniqueness & short links
  {
    enRegex: /^Category (activated|deactivated) successfully$/i,
    toAr: (m) =>
      m[1].toLowerCase() === 'activated' ? 'تم تفعيل القسم بنجاح' : 'تم تعطيل القسم بنجاح',
  },
  {
    arRegex: /^تم (تفعيل|تعطيل) الخدمة بنجاح$/,
    toEn: (m) => (m[1] === 'تفعيل' ? 'Service activated successfully' : 'Service deactivated successfully'),
  },
  {
    arRegex: /^تم نسخ (?:الرابط القصير(?: للمنتج)?|رابط المنتج القصير):\s*(.+)$/,
    toEn: (m) => `Short link copied: ${m[1]}`,
  },
  {
    arRegex: /^اسم المنتج بالعربية "(.+)" مسجل مسبقاً لمنتج آخر.*$/,
    toEn: (m) => `Arabic product name "${m[1]}" is already registered for another product.`,
  },
  {
    arRegex: /^اسم المنتج بالإنجليزية "(.+)" مسجل مسبقاً لمنتج آخر.*$/,
    toEn: (m) => `English product name "${m[1]}" is already registered for another product.`,
  },
  {
    arRegex: /^الرابط الدائم \(Slug\) "(.+)" مستخدم بالفعل لمنتج آخر!$/,
    toEn: (m) => `Slug "${m[1]}" is already used by another product.`,
  },
  {
    arRegex: /^رمز SKU التعريفي "(.+)" مسجل مسبقاً لمنتج آخر.*$/,
    toEn: (m) => `SKU code "${m[1]}" is already registered for another product.`,
  },
  {
    arRegex: /^الباركود الدولي \(EAN-13\) "(.+)" مسجل مسبقاً لمنتج آخر.*$/,
    toEn: (m) => `Barcode (EAN-13) "${m[1]}" is already registered for another product.`,
  },
];

/**
 * Translates any error, warning, or status message to match targetLang ('ar' | 'en').
 * Safe no-op if message is already in targetLang or non-string.
 */
function translateSystemMessage(rawMessage, targetLang = 'ar') {
  if (!rawMessage || typeof rawMessage !== 'string') return rawMessage;
  const trimmed = rawMessage.trim();
  if (!trimmed) return rawMessage;

  const lang = targetLang === 'en' ? 'en' : 'ar';
  const lower = trimmed.toLowerCase();

  if (lang === 'ar') {
    if (EN_TO_AR.has(lower)) {
      return EN_TO_AR.get(lower);
    }
    for (const rule of DYNAMIC_PATTERNS) {
      if (rule.enRegex) {
        const match = trimmed.match(rule.enRegex);
        if (match) return rule.toAr(match);
      }
    }
  } else {
    if (AR_TO_EN.has(lower)) {
      return AR_TO_EN.get(lower);
    }
    for (const rule of DYNAMIC_PATTERNS) {
      if (rule.arRegex) {
        const match = trimmed.match(rule.arRegex);
        if (match) return rule.toEn(match);
      }
    }
  }

  return rawMessage;
}

module.exports = {
  translateSystemMessage,
};
