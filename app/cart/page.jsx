'use client';

import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import Navbar from '@/src/components/common/Navbar/Navbar';
import Footer from '@/src/components/common/Footer/Footer';
import { useCart } from '@/src/context/CartContext';
import { useToast } from '@/src/context/ToastContext';
import useTrendlineLang, { formatLangHref } from '@/src/hooks/useTrendlineLang';
import { getApiHost } from '@/src/utils/apiConfig';
import { translateSystemMessage } from '@/src/utils/messageTranslator';
import {
  FaHouse,
  FaChevronLeft,
  FaChevronRight,
  FaChevronDown,
  FaCartShopping,
  FaTrashCan,
  FaPlus,
  FaMinus,
  FaTruckFast,
  FaShieldHalved,
  FaCircleCheck,
  FaBagShopping,
  FaArrowLeft,
  FaArrowRight,
  FaPhone,
  FaEnvelope,
  FaTicket,
  FaTag,
  FaCheck,
  FaUser,
  FaLocationDot,
  FaCity,
  FaNoteSticky,
  FaClock,
  FaMagnifyingGlass,
  FaLandmark,
  FaCreditCard,
  FaMoneyBillWave,
  FaWallet,
  FaBolt,
  FaCircleDot,
  FaCircle,
  FaXmark,
  FaBoxesStacked,
  FaLock,
} from 'react-icons/fa6';
import './CartPage.scss';

const EGYPT_GOVERNORATES = [
  { ar: 'القاهرة', en: 'Cairo' },
  { ar: 'الجيزة', en: 'Giza' },
  { ar: 'الإسكندرية', en: 'Alexandria' },
  { ar: 'الدقهلية', en: 'Dakahlia' },
  { ar: 'الشرقية', en: 'Sharkia' },
  { ar: 'القليوبية', en: 'Qalyubia' },
  { ar: 'كفر الشيخ', en: 'Kafr El Sheikh' },
  { ar: 'الغربية', en: 'Gharbia' },
  { ar: 'المنوفية', en: 'Monufia' },
  { ar: 'البحيرة', en: 'Beheira' },
  { ar: 'دمياط', en: 'Damietta' },
  { ar: 'بورسعيد', en: 'Port Said' },
  { ar: 'الإسماعيلية', en: 'Ismailia' },
  { ar: 'السويس', en: 'Suez' },
  { ar: 'الفيوم', en: 'Fayoum' },
  { ar: 'بني سويف', en: 'Beni Suef' },
  { ar: 'المنيا', en: 'Minya' },
  { ar: 'أسيوط', en: 'Asyut' },
  { ar: 'سوهاج', en: 'Sohag' },
  { ar: 'قنا', en: 'Qena' },
  { ar: 'الأقصر', en: 'Luxor' },
  { ar: 'أسوان', en: 'Aswan' },
  { ar: 'البحر الأحمر', en: 'Red Sea' },
  { ar: 'الوادي الجديد', en: 'New Valley' },
  { ar: 'مطروح', en: 'Matrouh' },
  { ar: 'شمال سيناء', en: 'North Sinai' },
  { ar: 'جنوب سيناء', en: 'South Sinai' },
];

function CartPageContent() {
  const router = useRouter();
  const { lang, isRtl, setLang } = useTrendlineLang('ar');
  const searchParams = useSearchParams();
  const toast = useToast();
  const {
    cart,
    loading,
    mutatingItemId,
    updateQuantity,
    updateBundleQuantity,
    removeFromCart,
    removeBundleFromCart,
    clearCart,
  } = useCart();

  // 2-Step Flow: Step 1 = Cart Items, Step 2 = Shipping & Payment
  const [currentStep, setCurrentStep] = useState(1);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    customer_name: '',
    customer_phone: '',
    customer_phone_2: '',
    customer_email: '',
    governorate: 'القاهرة',
    city: '',
    street_address: '',
    landmark: '', // علامة مميزة
    order_notes: '',
    payment_method: 'cod', // 'cod' | 'credit_card' | 'wallet' | 'instapay'
  });
  const [invalidField, setInvalidField] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Coupon State
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');

  // Advanced Searchable Governorate Dropdown State
  const [govDropdownOpen, setGovDropdownOpen] = useState(false);
  const [govSearch, setGovSearch] = useState('');
  const govDropdownRef = useRef(null);

  // Restore applied coupon from sessionStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedCoupon = sessionStorage.getItem('trendline_applied_coupon');
        if (savedCoupon) {
          const parsed = JSON.parse(savedCoupon);
          if (parsed && parsed.code) {
            setAppliedCoupon(parsed);
            setCouponInput(parsed.code);
          }
        }
      } catch (e) {
        // ignore storage parse error
      }
    }
  }, []);

  // Check URL hash or query to jump directly to Step 2 if user clicked Checkout in drawer
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (window.location.hash === '#checkout-section' || searchParams?.get('step') === '2') {
        setCurrentStep(2);
      }
    }
  }, [searchParams]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (govDropdownRef.current && !govDropdownRef.current.contains(e.target)) {
        setGovDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currencyLabel = isRtl ? 'ج.م' : 'EGP';
  const items = cart?.items || [];
  const bundleGroups = Array.isArray(cart?.bundle_groups) ? cart.bundle_groups : [];
  const standaloneItems = Array.isArray(cart?.standalone_items)
    ? cart.standalone_items
    : items.filter((it) => !it.bundle_id);
  const totalBundleSavings = bundleGroups.reduce(
    (acc, g) => acc + Number(g.savings_amount || 0),
    0
  );
  const itemsCount = cart?.items_count || 0;
  const subtotal = Number(cart?.subtotal || 0);

  // Dynamically compute coupon discount whenever cart subtotal changes
  const { discountAmount, couponMinNotMet } = useMemo(() => {
    if (!appliedCoupon || subtotal <= 0) {
      return { discountAmount: 0, couponMinNotMet: false };
    }
    const minOrder = Number(appliedCoupon.min_order_value || 0);
    if (minOrder > 0 && subtotal < minOrder) {
      return { discountAmount: 0, couponMinNotMet: true };
    }

    let rawDiscount = 0;
    if (appliedCoupon.discount_type === 'percentage') {
      rawDiscount = (subtotal * Number(appliedCoupon.discount_value || 0)) / 100;
      if (appliedCoupon.max_discount && Number(appliedCoupon.max_discount) > 0) {
        rawDiscount = Math.min(rawDiscount, Number(appliedCoupon.max_discount));
      }
    } else {
      rawDiscount = Number(appliedCoupon.discount_value || 0);
    }

    const finalDisc = Number(Math.min(rawDiscount, subtotal).toFixed(2));
    return { discountAmount: finalDisc, couponMinNotMet: false };
  }, [appliedCoupon, subtotal]);

  const finalTotal = useMemo(
    () => Math.max(0, Number((subtotal - discountAmount).toFixed(2))),
    [subtotal, discountAmount]
  );

  // Apply Coupon Handler
  const handleApplyCoupon = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const cleanCode = couponInput.trim().toUpperCase();
    if (!cleanCode) {
      const msg = isRtl ? 'يرجى كتابة كود الخصم أولاً' : 'Please enter a coupon code';
      setCouponError(msg);
      toast?.error?.(msg);
      return;
    }

    setCouponLoading(true);
    setCouponError('');
    try {
      const apiHost = getApiHost();
      const res = await fetch(`${apiHost}/api/v1/cms/coupons/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          customer_phone: formData.customer_phone?.trim() || '',
          customer_email: formData.customer_email?.trim() || '',
          subtotal,
          locale: lang,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json?.data) {
        setAppliedCoupon(json.data);
        setCouponInput(json.data.code);
        setCouponError('');
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('trendline_applied_coupon', JSON.stringify(json.data));
        }
        toast?.success?.(
          isRtl
            ? `تم تطبيق كود الخصم (${json.data.code}) بنجاح! وفرت ${Number(json.data.discount_amount || 0).toLocaleString()} ج.م`
            : `Coupon (${json.data.code}) applied! You saved ${Number(json.data.discount_amount || 0).toLocaleString()} EGP`
        );
      } else {
        const rawErr =
          json?.message ||
          (isRtl ? 'كود الخصم غير صالح أو انتهت صلاحيته' : 'Invalid or expired coupon code');
        const errMsg = translateSystemMessage(rawErr, lang);
        setAppliedCoupon(null);
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('trendline_applied_coupon');
        }
        setCouponError(errMsg);
        toast?.error?.(errMsg);
      }
    } catch (err) {
      const errMsg = isRtl ? 'تعذر التحقق من كود الخصم، حاول مرة أخرى' : 'Failed to validate coupon';
      setCouponError(errMsg);
      toast?.error?.(errMsg);
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('trendline_applied_coupon');
    }
    toast?.info?.(isRtl ? 'تم إزالة كود الخصم' : 'Coupon removed');
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (invalidField === name) {
      setInvalidField('');
    }
  };

  const handleSelectGovernorate = (govName) => {
    setFormData((prev) => ({ ...prev, governorate: govName }));
    if (invalidField === 'governorate') {
      setInvalidField('');
    }
    setGovDropdownOpen(false);
    setGovSearch('');
  };

  // Filter Governorates
  const filteredGovs = EGYPT_GOVERNORATES.filter((gov) => {
    if (!govSearch.trim()) return true;
    const q = govSearch.toLowerCase().trim();
    return gov.ar.includes(q) || gov.en.toLowerCase().includes(q);
  });

  // Proceed to Step 2
  const handleProceedToStep2 = () => {
    if (items.length === 0) {
      toast?.error?.(isRtl ? 'سلة المشتريات فارغة' : 'Cart is empty');
      return;
    }
    setCurrentStep(2);
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  // Normalize Arabic/Hindi digits & separators for accurate phone validation
  const normalizePhoneDigits = (raw = '') => {
    const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
    const easternArabic = '۰۱۲۳۴۵۶۷۸۹';
    return String(raw)
      .replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String(easternArabic.indexOf(d)))
      .replace(/[\s\-().]/g, '')
      .trim();
  };

  const isValidEgyptPhone = (raw = '') => {
    const cleaned = normalizePhoneDigits(raw);
    // Egyptian mobile (010/011/012/015 with optional +20 or 0020) or Egyptian landline (02/03/04x..09x)
    return /^(?:(?:\+|00)?20|0)?1[0125]\d{8}$/.test(cleaned) || /^(?:(?:\+|00)?20|0)[2-9]\d{7,8}$/.test(cleaned);
  };

  const focusField = (fieldId, fieldName) => {
    setInvalidField(fieldName);
    if (typeof document !== 'undefined') {
      const el = document.getElementById(fieldId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => el.focus?.(), 180);
      }
    }
  };

  // Submit Order in Step 2 (Comprehensive Toast Validations)
  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    setInvalidField('');

    if (items.length === 0) {
      toast?.error?.(
        isRtl ? 'سلة المشتريات فارغة، يرجى إضافة منتجات أولاً' : 'Your cart is empty, please add items first',
        isRtl ? 'سلة التسوق' : 'Cart Empty'
      );
      return;
    }

    // 1. Full Name (Required)
    const cleanName = formData.customer_name.trim();
    if (!cleanName) {
      toast?.error?.(
        isRtl ? 'يرجى إدخال الاسم بالكامل للمستلم' : 'Please enter the recipient full name',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusField('customer_name', 'customer_name');
      return;
    }
    if (cleanName.length < 3 || !/^[\p{L}\s.'-]+$/u.test(cleanName)) {
      toast?.warning?.(
        isRtl
          ? 'يرجى كتابة الاسم بالكامل بشكل صحيح (أحرف حقيقية، 3 أحرف على الأقل)'
          : 'Please enter a valid full name (letters only, at least 3 characters)',
        isRtl ? 'تحقق من الاسم' : 'Invalid Name'
      );
      focusField('customer_name', 'customer_name');
      return;
    }

    // 2. Primary Phone (Required)
    const cleanPhone1 = normalizePhoneDigits(formData.customer_phone);
    if (!cleanPhone1) {
      toast?.error?.(
        isRtl ? 'يرجى إدخال رقم الهاتف الأساسي للتواصل' : 'Please enter your primary contact phone number',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusField('customer_phone', 'customer_phone');
      return;
    }
    if (!isValidEgyptPhone(cleanPhone1)) {
      toast?.error?.(
        isRtl
          ? 'يرجى إدخال رقم هاتف مصري صحيح للتواصل (مثال: 01012345678)'
          : 'Please enter a valid Egyptian phone number (e.g. 01012345678)',
        isRtl ? 'رقم الهاتف غير صحيح' : 'Invalid Phone'
      );
      focusField('customer_phone', 'customer_phone');
      return;
    }

    // 3. Secondary Phone (Required)
    const cleanPhone2 = normalizePhoneDigits(formData.customer_phone_2);
    if (!cleanPhone2) {
      toast?.error?.(
        isRtl
          ? 'يرجى إدخال رقم هاتف بديل للتواصل في حال انشغال الرقم الأساسي'
          : 'Please enter a secondary contact phone number',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusField('customer_phone_2', 'customer_phone_2');
      return;
    }
    if (!isValidEgyptPhone(cleanPhone2)) {
      toast?.error?.(
        isRtl
          ? 'يرجى إدخال رقم هاتف بديل صحيح (مثال: 01112345678)'
          : 'Please enter a valid secondary phone number (e.g. 01112345678)',
        isRtl ? 'رقم الهاتف البديل غير صحيح' : 'Invalid Secondary Phone'
      );
      focusField('customer_phone_2', 'customer_phone_2');
      return;
    }
    const coreDigits1 = cleanPhone1.slice(-10);
    const coreDigits2 = cleanPhone2.slice(-10);
    if (coreDigits1 && coreDigits1 === coreDigits2) {
      toast?.warning?.(
        isRtl
          ? 'يرجى إدخال رقم هاتف بديل مختلف عن رقم الهاتف الأساسي'
          : 'Secondary phone number must be different from your primary phone number',
        isRtl ? 'تنبيه رقم الهاتف' : 'Duplicate Phone'
      );
      focusField('customer_phone_2', 'customer_phone_2');
      return;
    }

    // 4. Email Address (OPTIONAL — only validate format if entered)
    const cleanEmail = formData.customer_email.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      toast?.error?.(
        isRtl
          ? 'صيغة البريد الإلكتروني غير صحيحة (مثال: name@example.com)، يرجى تصحيحه أو تركه فارغاً'
          : 'Invalid email format (e.g. name@example.com). Please fix it or leave it empty',
        isRtl ? 'البريد الإلكتروني غير صحيح' : 'Invalid Email'
      );
      focusField('customer_email', 'customer_email');
      return;
    }

    // 5. Governorate (Required)
    const isValidGov = EGYPT_GOVERNORATES.some((g) => g.ar === formData.governorate);
    if (!formData.governorate || !isValidGov) {
      toast?.error?.(
        isRtl ? 'يرجى اختيار المحافظة من القائمة المنسدلة' : 'Please select your governorate from the list',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusField('gov-selector-btn', 'governorate');
      return;
    }

    // 6. City / Area (Required)
    const cleanCity = formData.city.trim();
    if (!cleanCity) {
      toast?.error?.(
        isRtl ? 'يرجى إدخال المدينة أو المنطقة السكنية' : 'Please enter your city or area',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusField('city', 'city');
      return;
    }
    if (cleanCity.length < 2) {
      toast?.warning?.(
        isRtl ? 'يرجى كتابة اسم المدينة أو المنطقة بشكل واضح' : 'Please enter a valid city or area name',
        isRtl ? 'تحقق من المدينة' : 'Invalid City'
      );
      focusField('city', 'city');
      return;
    }

    // 7. Detailed Street Address (Required)
    const cleanStreet = formData.street_address.trim();
    if (!cleanStreet) {
      toast?.error?.(
        isRtl
          ? 'يرجى إدخال العنوان التفصيلي (اسم الشارع، رقم العمارة، الدور والشقة)'
          : 'Please enter your detailed street address (street, building, floor, apartment)',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusField('street_address', 'street_address');
      return;
    }
    if (cleanStreet.length < 5) {
      toast?.warning?.(
        isRtl
          ? 'يرجى كتابة العنوان التفصيلي بوضوح (5 أحرف على الأقل) لضمان سرعة التوصيل'
          : 'Please provide a more detailed street address (at least 5 characters)',
        isRtl ? 'تفاصيل العنوان غير كافية' : 'Incomplete Address'
      );
      focusField('street_address', 'street_address');
      return;
    }

    // 8. Nearby Landmark (Required)
    const cleanLandmark = formData.landmark.trim();
    if (!cleanLandmark) {
      toast?.error?.(
        isRtl
          ? 'يرجى إدخال علامة مميزة قريبة من العنوان (مثل اسم صيدلية، مسجد، أو محل معروف)'
          : 'Please enter a nearby landmark (e.g. pharmacy, mosque, or well-known shop)',
        isRtl ? 'حقل مطلوب' : 'Required Field'
      );
      focusField('landmark', 'landmark');
      return;
    }
    if (cleanLandmark.length < 2) {
      toast?.warning?.(
        isRtl ? 'يرجى كتابة العلامة المميزة بشكل واضح' : 'Please enter a clear nearby landmark',
        isRtl ? 'تحقق من العلامة المميزة' : 'Invalid Landmark'
      );
      focusField('landmark', 'landmark');
      return;
    }

    // 9. Order Notes (OPTIONAL — only guard max length)
    const cleanNotes = (formData.order_notes || '').trim();
    if (cleanNotes.length > 1000) {
      toast?.warning?.(
        isRtl
          ? 'الملاحظات الإضافية تتجاوز الحد المسموح (1000 حرف كحد أقصى)'
          : 'Order notes cannot exceed 1000 characters',
        isRtl ? 'تنبيه الملاحظات' : 'Notes Too Long'
      );
      focusField('order_notes', 'order_notes');
      return;
    }

    // 10. Payment Method (Required)
    const allowedMethods = ['cod', 'credit_card', 'wallet', 'instapay'];
    if (!formData.payment_method || !allowedMethods.includes(formData.payment_method)) {
      toast?.error?.(
        isRtl ? 'يرجى اختيار طريقة الدفع المناسبة لإتمام الطلب' : 'Please select a payment method',
        isRtl ? 'طريقة الدفع مطلوبة' : 'Payment Method Required'
      );
      return;
    }

    // 11. Terms & Conditions Agreement (Required)
    if (!acceptedTerms) {
      toast?.warning?.(
        isRtl
          ? 'يرجى الموافقة على الشروط والأحكام قبل تأكيد وإرسال الطلب'
          : 'Please accept the Terms & Conditions before placing your order',
        isRtl ? 'الموافقة على الشروط مطلوبة' : 'Terms Acceptance Required'
      );
      setInvalidField('accepted_terms');
      const termsEl = document.getElementById('accepted_terms');
      if (termsEl) {
        termsEl.focus();
        termsEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setCheckoutSubmitting(true);
    try {
      const apiHost = getApiHost();
      const checkoutItems = items.map((it) => ({
        item_type: it.item_type || 'product',
        product_id: it.product_id || null,
        bundle_id: it.bundle_id || null,
        quantity: it.quantity,
      }));

      // Combine address and landmark
      const finalStreetAddress = formData.landmark.trim()
        ? `${formData.street_address.trim()} (علامة مميزة: ${formData.landmark.trim()})`
        : formData.street_address.trim();

      const finalNotes = formData.landmark.trim()
        ? `[علامة مميزة: ${formData.landmark.trim()}] ${formData.order_notes || ''}`.trim()
        : formData.order_notes;

      const res = await fetch(`${apiHost}/api/v1/orders/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: cleanName,
          customer_phone: cleanPhone1,
          customer_phone_2: cleanPhone2,
          customer_email: cleanEmail || undefined,
          governorate: formData.governorate,
          city: cleanCity,
          street_address: cleanStreet,
          landmark: cleanLandmark,
          order_notes: cleanNotes,
          locale: lang,
          payment_method: formData.payment_method || 'cod',
          coupon_code: appliedCoupon && !couponMinNotMet ? appliedCoupon.code : undefined,
          cart_items: checkoutItems,
        }),
      });

      const resJson = await res.json();
      if (res.ok && resJson.success && resJson.data) {
        const orderData = resJson.data;
        const orderNum = orderData.order_number || orderData.id;
        setAppliedCoupon(null);
        setCouponInput('');
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('trendline_applied_coupon');
        }
        await clearCart();
        toast?.success?.(
          isRtl
            ? 'تم تأكيد طلبك بنجاح! جاري تحويلك لصفحة تفاصيل الطلب...'
            : 'Order placed successfully! Redirecting...'
        );
        router.push(formatLangHref(`/order-status?order_number=${encodeURIComponent(orderNum)}&status=success`, lang));
      } else {
        const rawErrMessage =
          resJson.message || (isRtl ? 'تعذر إتمام الطلب، يرجى مراجعة البيانات' : 'Checkout failed');
        const errMessage = translateSystemMessage(rawErrMessage, lang);
        if (appliedCoupon && /كوبون|خصم|coupon/i.test(errMessage)) {
          setCouponError(errMessage);
        }
        toast?.error?.(errMessage);
      }
    } catch (err) {
      console.error('Checkout error:', err);
      toast?.error?.(isRtl ? 'حدث خطأ أثناء إتمام الطلب. يرجى المحاولة لاحقاً' : 'Checkout connection error');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  return (
    <div className="cart-page-wrapper" dir={isRtl ? 'rtl' : 'ltr'}>
      <Navbar lang={lang} onToggleLang={setLang} />

      <main className="cart-main-container">
        {/* ================= Breadcrumb ================= */}
        <nav className="cart-breadcrumbs" aria-label="Breadcrumb">
          <Link href={formatLangHref('/', lang)} className="crumb-link">
            <FaHouse className="crumb-icon" />
            <span>{isRtl ? 'الرئيسية' : 'Home'}</span>
          </Link>
          {isRtl ? <FaChevronLeft className="crumb-sep" /> : <FaChevronRight className="crumb-sep" />}
          <span className="crumb-active">
            {currentStep === 1
              ? (isRtl ? 'سلة المشتريات (الخطوة 1)' : 'Shopping Cart (Step 1)')
              : (isRtl ? 'بيانات الشحن والتوصيل (الخطوة 2)' : 'Shipping & Payment (Step 2)')}
          </span>
        </nav>

        {/* ================= SUCCESS STATE ================= */}
        {completedOrder ? (
          <div className="order-success-stage">
            <div className="success-icon-badge">
              <FaCircleCheck />
            </div>
            <h2>{isRtl ? 'تم تسجيل وتأكيد طلبكم بنجاح!' : 'Order Placed Successfully!'}</h2>
            <div className="order-number-pill">
              <span>{isRtl ? 'رقم الطلب:' : 'Order Number:'}</span>
              <strong>#{completedOrder.order_number || completedOrder.id}</strong>
            </div>

            <div className="order-payment-method-pill">
              <span>{isRtl ? 'طريقة الدفع المختارة:' : 'Payment Method:'}</span>
              <strong>
                {formData.payment_method === 'cod'
                  ? (isRtl ? 'الدفع عند الاستلام' : 'Cash on Delivery')
                  : formData.payment_method === 'credit_card'
                    ? (isRtl ? 'فيزا / بطاقة بنكية' : 'Credit / Debit Card')
                    : formData.payment_method === 'wallet'
                      ? (isRtl ? 'محفظة إلكترونية' : 'E-Wallet')
                      : (isRtl ? 'إنستاباي (InstaPay)' : 'InstaPay')}
              </strong>
            </div>

            <p className="success-note">
              {isRtl
                ? 'شكراً لتسوقكم من ترندلاين (TrendLine eg). تم حفظ طلبكم بنجاح وجاري مراجعته من قبل مسؤولي العمليات.'
                : 'Thank you for shopping with TrendLine eg. Your order has been placed and is being processed.'}
            </p>

            {/* Prominent Shipping Notice Reminder */}
            <div className="success-shipping-card">
              <div className="card-head">
                <FaTruckFast className="truck-icon" />
                <strong>{isRtl ? 'ملاحظة هامة بخصوص مصاريف الشحن' : 'Important Shipping Fee Notice'}</strong>
              </div>
              <p className="card-main">
                {isRtl
                  ? 'تكلفة الشحن تُحدد بناءً على المنطقة وحجم الطرد أو الطلب.'
                  : 'Shipping cost is determined based on the destination area and parcel size/weight.'}
              </p>
              <p className="card-sub">
                {isRtl
                  ? '(سيتم التواصل معكم هاتفياً على الرقم المسجل لإبلاغكم بقيمة الشحن بعد تحديد وزن الطلب وعنوان التوصيل)'
                  : '(We will contact you via phone to inform you of the exact shipping fee after determining parcel weight and delivery address)'}
              </p>
            </div>

            <div className="success-actions">
              <Link href={formatLangHref('/categories', lang)} className="btn-continue-shopping">
                <span>{isRtl ? 'متابعة التسوق واستعراض الأجهزة' : 'Continue Shopping'}</span>
                {isRtl ? <FaArrowLeft size={13} /> : <FaArrowRight size={13} />}
              </Link>
            </div>
          </div>
        ) : items.length === 0 ? (
          /* ================= EMPTY CART SCREEN ================= */
          <div className="cart-page-empty">
            <div className="empty-cart-graphic">
              <FaBagShopping />
            </div>
            <h2>{isRtl ? 'سلة المشتريات فارغة حالياً' : 'Your Shopping Cart is Empty'}</h2>
            <p>
              {isRtl
                ? 'لم تقم بإضافة أي منتجات إلى سلة المشتريات حتى الآن. استكشف أقسام المتجر من أحدث أجهزة الشبكات، الخوادم، وأنظمة الأمان الذكية.'
                : 'You have not added any items to your cart yet. Explore our network gear, servers, and smart security products.'}
            </p>
            <Link href={formatLangHref('/categories', lang)} className="btn-explore-catalog">
              <span>{isRtl ? 'استعراض أقسام المنتجات' : 'Browse Categories'}</span>
              {isRtl ? <FaArrowLeft size={13} /> : <FaArrowRight size={13} />}
            </Link>
          </div>
        ) : (
          /* ================= ACTIVE CHECKOUT FLOW ================= */
          <div className="checkout-stepper-wrapper">
            {/* 2-Step Modern Flow Indicator */}
            <div className="checkout-steps-bar">
              <div
                className={`step-bubble ${currentStep === 1 ? 'active' : 'completed'}`}
                onClick={() => setCurrentStep(1)}
                role="button"
                tabIndex={0}
              >
                <div className="bubble-circle">
                  {currentStep > 1 ? <FaCircleCheck /> : <span>1</span>}
                </div>
                <div className="bubble-text">
                  <strong>{isRtl ? 'الخطوة الأولى' : 'Step 1'}</strong>
                  <span>{isRtl ? 'سلة المشتريات والمنتجات' : 'Cart Review'}</span>
                </div>
              </div>

              <div className={`step-connector ${currentStep >= 2 ? 'active' : ''}`} />

              <div
                className={`step-bubble ${currentStep === 2 ? 'active' : ''}`}
                onClick={handleProceedToStep2}
                role="button"
                tabIndex={0}
              >
                <div className="bubble-circle">
                  <span>2</span>
                </div>
                <div className="bubble-text">
                  <strong>{isRtl ? 'الخطوة الثانية' : 'Step 2'}</strong>
                  <span>{isRtl ? 'بيانات الشحن وطريقة الدفع' : 'Shipping & Payment'}</span>
                </div>
              </div>
            </div>

            <div className="cart-content-grid">
              {/* ================= STEP 1: CART ITEMS ================= */}
              {currentStep === 1 && (
                <div className="cart-table-column">
                  <div className="cart-box-header">
                    <div className="title-row">
                      <FaCartShopping className="cart-header-icon" />
                      <h2>{isRtl ? 'مراجعة منتجات السلة' : 'Review Cart Items'}</h2>
                      <span className="count-pill">
                        {itemsCount} {isRtl ? 'منتجات' : 'items'}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="btn-clear-cart"
                      onClick={clearCart}
                      title={isRtl ? 'إفراغ السلة بالكامل' : 'Clear entire cart'}
                    >
                      <FaTrashCan size={12} />
                      <span>{isRtl ? 'إفراغ السلة' : 'Clear Cart'}</span>
                    </button>
                  </div>

                  {/* Items List: Bundle Product Groups + Standalone Items */}
                  <div className="cart-items-wrapper">
                    {/* 1. Bundle Product Groups (Locked quantities, Group-only delete) */}
                    {bundleGroups.map((group) => {
                      const groupTitle = isRtl
                        ? group.name_ar || group.name_en || 'باقة ترندلاين'
                        : group.name_en || group.name_ar || 'Trendline Bundle';
                      const bundleHref = formatLangHref(
                        `/bundles/${encodeURIComponent(group.slug || group.bundle_id)}`,
                        lang
                      );
                      const isGroupLoading = mutatingItemId === `bundle_${group.bundle_id}`;

                      return (
                        <section
                          key={`cart_bundle_grp_${group.bundle_id}`}
                          className={`cart-bundle-group-card ${isGroupLoading ? 'is-loading' : ''}`}
                        >
                          {/* Bundle Group Header */}
                          <div className="cbg-header">
                            <div className="cbg-header-main">
                              <div className="cbg-pills-row">
                                <span className="cbg-badge-bundle">
                                  <FaBoxesStacked size={12} />
                                  <span>
                                    {isRtl ? 'باقة منتجات متكاملة (Bundle)' : 'Bundle Package'}
                                    {group.bundle_runs > 1 ? ` × ${group.bundle_runs}` : ''}
                                  </span>
                                </span>
                                <br />

                                {group.savings_amount > 0 && (
                                  <span className="cbg-badge-discount">
                                    {isRtl
                                      ? `يطبق الخصم علي منتجات الباقة: وفرت ${Number(group.savings_amount).toLocaleString()} ${currencyLabel}${group.discount_percent > 0 ? ` (${group.discount_percent}%)` : ''}`
                                      : `Bundle-only discount: Save ${Number(group.savings_amount).toLocaleString()} ${currencyLabel}${group.discount_percent > 0 ? ` (${group.discount_percent}%)` : ''}`}
                                  </span>
                                )}
                              </div>

                              <Link href={bundleHref} className="cbg-bundle-title">
                                {groupTitle}
                              </Link>
                              <p className="cbg-lock-hint">
                                <FaLock size={10} />
                                <span>
                                  {isRtl
                                    ? 'منتجات الباقة مجمّعة بكمياتها المحددة (يمكنك زيادة عدد الباقة بالكامل ولا يمكن تعديل أو حذف منتج منفرد)'
                                    : 'Bundle items are grouped (you can adjust full bundle count, not individual items)'}
                                </span>
                              </p>
                            </div>

                            {/* Group-Level Bundle Stepper & Delete Button */}
                            <div className="cbg-header-actions">
                              <div className="cbg-bundle-stepper">
                                <span className="cbg-stepper-lbl">
                                  {isRtl ? 'عدد الباقة:' : 'Bundles:'}
                                </span>
                                <div className="cbg-stepper-controls">
                                  <button
                                    type="button"
                                    disabled={isGroupLoading || (group.bundle_runs || 1) <= 1}
                                    onClick={() =>
                                      updateBundleQuantity(group.bundle_id, (group.bundle_runs || 1) - 1, lang)
                                    }
                                    aria-label={isRtl ? 'تقليل عدد الباقة' : 'Decrease bundle quantity'}
                                  >
                                    <FaMinus size={10} />
                                  </button>
                                  <span className="cbg-stepper-val">{group.bundle_runs || 1}</span>
                                  <button
                                    type="button"
                                    disabled={
                                      isGroupLoading ||
                                      (group.max_bundle_runs !== undefined &&
                                        (group.bundle_runs || 1) >= group.max_bundle_runs)
                                    }
                                    onClick={() =>
                                      updateBundleQuantity(group.bundle_id, (group.bundle_runs || 1) + 1, lang)
                                    }
                                    aria-label={isRtl ? 'زيادة عدد الباقة' : 'Increase bundle quantity'}
                                  >
                                    <FaPlus size={10} />
                                  </button>
                                </div>
                              </div>

                              <button
                                type="button"
                                className="btn-delete-bundle-group"
                                disabled={isGroupLoading}
                                onClick={() => removeBundleFromCart(group.bundle_id, lang)}
                                title={isRtl ? 'حذف الباقة بالكامل من السلة' : 'Remove entire bundle from cart'}
                              >
                                <FaTrashCan size={13} />
                                <span>{isRtl ? 'حذف الباقة' : 'Remove Bundle'}</span>
                              </button>
                            </div>
                          </div>

                          {/* Bundle Products Rows */}
                          <div className="cbg-items-list">
                            {(group.items || []).map((bItem) => {
                              const bTitle = isRtl
                                ? bItem.name_ar || bItem.name_en || 'منتج الباقة'
                                : bItem.name_en || bItem.name_ar || 'Bundle Product';
                              const bItemUrl = formatLangHref(
                                `/pd/${encodeURIComponent(bItem.product_id)}/${encodeURIComponent(bItem.slug || '')}`,
                                lang
                              );

                              return (
                                <article key={bItem.id} className="cbg-product-row">
                                  <Link href={bItemUrl} className="cbg-thumb-link">
                                    <img
                                      src={bItem.image || '/assets/placeholder-tech.png'}
                                      alt={bTitle}
                                      onError={(e) => {
                                        e.currentTarget.onerror = null;
                                        e.currentTarget.src = '/assets/placeholder-tech.png';
                                      }}
                                    />
                                  </Link>

                                  <div className="cbg-prod-info">
                                    <div className="cbg-prod-meta">
                                      {bItem.brand && <span className="meta-brand">{bItem.brand}</span>}
                                      {bItem.sku && <span className="meta-sku">{bItem.sku}</span>}
                                    </div>

                                    <Link href={bItemUrl} className="cbg-prod-title" title={bTitle}>
                                      {bTitle}
                                    </Link>

                                    <div className="cbg-unit-price">
                                      <span>{isRtl ? 'سعر القطعة بالباقة:' : 'Bundle unit price:'}</span>
                                      <strong>
                                        {Number(bItem.unit_price).toLocaleString()} {currencyLabel}
                                      </strong>
                                      {bItem.original_price > bItem.unit_price && (
                                        <span className="cbg-orig-unit">
                                          {Number(bItem.original_price).toLocaleString()} {currencyLabel}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Locked Quantity Badge (No + / - controls) */}
                                  <div className="cbg-locked-qty-box">
                                    <FaLock size={10} />
                                    <span>
                                      {isRtl ? `الكمية: ${bItem.quantity}` : `Qty: ${bItem.quantity}`}
                                    </span>
                                  </div>

                                  {/* Discounted Component Total (No individual delete button) */}
                                  <div className="cbg-line-total">
                                    {bItem.regular_line_total > bItem.line_total && (
                                      <span className="cbg-line-orig">
                                        {Number(bItem.regular_line_total).toLocaleString()} {currencyLabel}
                                      </span>
                                    )}
                                    <strong>
                                      {Number(bItem.line_total).toLocaleString()} <span>{currencyLabel}</span>
                                    </strong>
                                  </div>
                                </article>
                              );
                            })}
                          </div>

                          {/* Bundle Group Footer */}
                          <div className="cbg-footer">
                            <span className="cbg-footer-label">
                              {isRtl
                                ? `إجمالي منتجات الباقة (${(group.items || []).length} أصناف) بعد خصم الباقة:`
                                : `Bundle items total (${(group.items || []).length} products) after bundle discount:`}
                            </span>
                            <div className="cbg-footer-totals">
                              {group.original_total > group.bundle_total && (
                                <span className="cbg-footer-orig">
                                  {Number(group.original_total).toLocaleString()} {currencyLabel}
                                </span>
                              )}
                              <strong className="cbg-footer-final">
                                {Number(group.bundle_total).toLocaleString()} {currencyLabel}
                              </strong>
                            </div>
                          </div>
                        </section>
                      );
                    })}

                    {/* Optional Separator when Cart has BOTH Bundles and Standalone Products */}
                    {bundleGroups.length > 0 && standaloneItems.length > 0 && (
                      <div className="cart-standalone-divider">
                        <span>
                          {isRtl
                            ? 'منتجات منفردة إضافية (بالسعر العادي — قابلة للتعديل والحذف)'
                            : 'Individual Products (Regular Price — Editable & Removable)'}
                        </span>
                      </div>
                    )}

                    {/* 2. Standalone Normal Products */}
                    {standaloneItems.map((item) => {
                      const title = isRtl
                        ? item.name_ar || item.name_en || 'منتج ترندلاين'
                        : item.name_en || item.name_ar || 'Trendline Product';
                      const isMutating = mutatingItemId === item.id;
                      const itemUrl = formatLangHref(
                        `/pd/${encodeURIComponent(item.product_id || '')}/${encodeURIComponent(item.slug || '')}`,
                        lang
                      );

                      return (
                        <article
                          key={item.id}
                          className={`cart-row-item ${isMutating ? 'is-loading' : ''}`}
                        >
                          <Link href={itemUrl} className="row-thumb-link">
                            <img
                              src={item.image || '/assets/placeholder-tech.png'}
                              alt={title}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = '/assets/placeholder-tech.png';
                              }}
                            />
                          </Link>

                          <div className="row-info-col">
                            <div className="row-meta">
                              {item.brand && <span className="meta-brand">{item.brand}</span>}
                              {item.sku && <span className="meta-sku">{item.sku}</span>}
                            </div>

                            <Link href={itemUrl} className="row-title" title={title}>
                              {title}
                            </Link>

                            <div className="row-unit-price">
                              <span className="unit-label">{isRtl ? 'سعر الوحدة:' : 'Unit price:'}</span>
                              <strong>
                                {Number(item.unit_price).toLocaleString()} {currencyLabel}
                              </strong>
                              {item.original_price > item.unit_price && (
                                <span className="unit-orig-price">
                                  {Number(item.original_price).toLocaleString()} {currencyLabel}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Stepper */}
                          <div className="row-stepper-col">
                            <div className="stepper-box">
                              <button
                                type="button"
                                disabled={isMutating}
                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                aria-label="Decrease quantity"
                              >
                                {item.quantity === 1 ? <FaTrashCan size={11} /> : <FaMinus size={10} />}
                              </button>
                              <span className="stepper-val">{item.quantity}</span>
                              <button
                                type="button"
                                disabled={isMutating || (item.max_stock !== undefined && item.quantity >= item.max_stock)}
                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                aria-label="Increase quantity"
                              >
                                <FaPlus size={10} />
                              </button>
                            </div>
                          </div>

                          {/* Line Total & Remove */}
                          <div className="row-total-col">
                            <div className="line-total-price">
                              {Number(item.line_total).toLocaleString()} <span>{currencyLabel}</span>
                            </div>

                            <button
                              type="button"
                              className="btn-delete-row"
                              disabled={isMutating}
                              onClick={() => removeFromCart(item.id)}
                              title={isRtl ? 'حذف من السلة' : 'Remove item'}
                            >
                              <FaTrashCan size={13} />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Button to proceed to Step 2 */}
                  <div className="step1-cta-box">
                    <button
                      type="button"
                      className="btn-proceed-step2"
                      onClick={handleProceedToStep2}
                    >
                      <span>{isRtl ? 'المتابعة لبيانات الشحن والتوصيل (الخطوة 2)' : 'Proceed to Shipping & Delivery (Step 2)'}</span>
                      {isRtl ? <FaArrowLeft size={14} /> : <FaArrowRight size={14} />}
                    </button>
                  </div>
                </div>
              )}

              {/* ================= STEP 2: SHIPPING DETAILS & PAYMENT ================= */}
              {currentStep === 2 && (
                <div className="cart-table-column">
                  <div className="cart-checkout-form-box">
                    {/* Header */}
                    <div className="form-head">
                      <div className="head-icon">
                        <FaLocationDot />
                      </div>
                      <div>
                        <h3>{isRtl ? 'بيانات الشحن والتوصيل' : 'Delivery & Shipping Details'}</h3>
                        <p>
                          {isRtl
                            ? 'يرجى ملء البيانات بدقة لسرعة التوصيل والتواصل لتأكيد مصاريف الشحن'
                            : 'Please provide accurate details for fast delivery and shipping coordination'}
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleCheckoutSubmit} noValidate className="checkout-inputs-grid">
                      {/* Full Name */}
                      <div className={`field-group full-width ${invalidField === 'customer_name' ? 'has-field-error' : ''}`}>
                        <label htmlFor="customer_name">
                          {isRtl ? 'الاسم بالكامل *' : 'Full Name *'}
                        </label>
                        <div className="input-wrap">
                          <FaUser className="f-icon" />
                          <input
                            id="customer_name"
                            name="customer_name"
                            type="text"
                            placeholder={isRtl ? 'مثال: محمد أحمد علي' : 'e.g. John Doe'}
                            value={formData.customer_name}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>

                      {/* Primary Phone */}
                      <div className={`field-group ${invalidField === 'customer_phone' ? 'has-field-error' : ''}`}>
                        <label htmlFor="customer_phone">
                          {isRtl ? 'رقم الهاتف للتواصل *' : 'Contact Phone Number *'}
                        </label>
                        <div className="input-wrap">
                          <FaPhone className="f-icon" />
                          <input
                            id="customer_phone"
                            name="customer_phone"
                            type="tel"
                            placeholder={isRtl ? '010XXXXXXXX' : '+20 10...'}
                            value={formData.customer_phone}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>

                      {/* Secondary Phone (Now Required) */}
                      <div className={`field-group ${invalidField === 'customer_phone_2' ? 'has-field-error' : ''}`}>
                        <label htmlFor="customer_phone_2">
                          {isRtl ? 'رقم هاتف بديل *' : 'Secondary Phone Number *'}
                        </label>
                        <div className="input-wrap">
                          <FaPhone className="f-icon" />
                          <input
                            id="customer_phone_2"
                            name="customer_phone_2"
                            type="tel"
                            placeholder={isRtl ? '01XXXXXXXXX' : '+20 11...'}
                            value={formData.customer_phone_2}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>

                      {/* Customer Email (Optional) */}
                      <div className={`field-group full-width ${invalidField === 'customer_email' ? 'has-field-error' : ''}`}>
                        <label htmlFor="customer_email">
                          {isRtl
                            ? 'البريد الإلكتروني (اختياري — لإرسال فاتورة الطلب ومتابعة الشحن)'
                            : 'Email Address (Optional — For Receipt & Order Updates)'}
                        </label>
                        <div className="input-wrap email-input-wrap">
                          <FaEnvelope className="f-icon email-icon" />
                          <input
                            id="customer_email"
                            name="customer_email"
                            type="email"
                            dir="ltr"
                            className="email-ltr-field"
                            placeholder={isRtl ? 'example@email.com (اختياري)' : 'example@email.com (Optional)'}
                            value={formData.customer_email}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>

                      {/* ================= ADVANCED SEARCHABLE GOVERNORATE SELECTOR ================= */}
                      <div className={`field-group ${invalidField === 'governorate' ? 'has-field-error' : ''}`} ref={govDropdownRef}>
                        <label htmlFor="gov-selector-btn">
                          {isRtl ? 'المحافظة *' : 'Governorate *'}
                        </label>
                        <div className="gov-custom-dropdown">
                          <button
                            id="gov-selector-btn"
                            type="button"
                            className={`gov-selected-display ${govDropdownOpen ? 'is-active' : ''}`}
                            onClick={() => setGovDropdownOpen(!govDropdownOpen)}
                          >
                            <div className="gov-text-left">
                              <FaCity className="f-icon-gov" />
                              <span className="gov-current-val">{formData.governorate}</span>
                            </div>
                            <FaChevronDown className={`arrow-indicator ${govDropdownOpen ? 'open' : ''}`} size={12} />
                          </button>

                          {govDropdownOpen && (
                            <div className="gov-dropdown-popover">
                              {/* Search Input inside Dropdown */}
                              <div className="gov-search-wrap">
                                <FaMagnifyingGlass className="search-ico" size={12} />
                                <input
                                  type="text"
                                  autoFocus
                                  placeholder={isRtl ? 'ابحث عن المحافظة...' : 'Search governorate...'}
                                  value={govSearch}
                                  onChange={(e) => setGovSearch(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                />
                                {govSearch && (
                                  <button
                                    type="button"
                                    className="clear-gov-btn"
                                    onClick={() => setGovSearch('')}
                                  >
                                    <FaXmark size={11} />
                                  </button>
                                )}
                              </div>

                              {/* Options List */}
                              <div className="gov-options-scroll">
                                {filteredGovs.length === 0 ? (
                                  <div className="gov-no-results">
                                    {isRtl ? 'لا توجد محافظة مطابقة' : 'No matching governorate'}
                                  </div>
                                ) : (
                                  filteredGovs.map((gov) => {
                                    const isSelected = formData.governorate === gov.ar;
                                    return (
                                      <div
                                        key={gov.en}
                                        className={`gov-option-row ${isSelected ? 'selected' : ''}`}
                                        onClick={() => handleSelectGovernorate(gov.ar)}
                                      >
                                        <span>{isRtl ? gov.ar : gov.en}</span>
                                        {isSelected && <FaCircleCheck className="check-ico" size={13} />}
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* City / Area */}
                      <div className={`field-group ${invalidField === 'city' ? 'has-field-error' : ''}`}>
                        <label htmlFor="city">
                          {isRtl ? 'المدينة / المنطقة *' : 'City / Area *'}
                        </label>
                        <div className="input-wrap">
                          <FaCity className="f-icon" />
                          <input
                            id="city"
                            name="city"
                            type="text"
                            placeholder={isRtl ? 'مثال: مدينة نصر / سموحة' : 'e.g. Nasr City'}
                            value={formData.city}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>

                      {/* Street Address */}
                      <div className={`field-group full-width ${invalidField === 'street_address' ? 'has-field-error' : ''}`}>
                        <label htmlFor="street_address">
                          {isRtl ? 'العنوان التفصيلي (الشارع، رقم العمارة، الشقة) *' : 'Detailed Street Address *'}
                        </label>
                        <div className="input-wrap">
                          <FaLocationDot className="f-icon" />
                          <input
                            id="street_address"
                            name="street_address"
                            type="text"
                            placeholder={isRtl ? 'مثال: 15 شارع عباس العقاد، الدور الرابع، شقة 8' : 'Street name, building number, floor'}
                            value={formData.street_address}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>

                      {/* ================= USER REQUESTED FIELD: علامة مميزة ================= */}
                      <div className={`field-group full-width ${invalidField === 'landmark' ? 'has-field-error' : ''}`}>
                        <label htmlFor="landmark">
                          {isRtl ? 'علامة مميزة (أسم أقرب معلم: اسم محل, صيدلية..) *' : 'Nearby Landmark (Shop, Pharmacy, Mosque..) *'}
                        </label>
                        <div className="input-wrap">
                          <FaLandmark className="f-icon landmark-icon" />
                          <input
                            id="landmark"
                            name="landmark"
                            type="text"
                            placeholder={isRtl ? 'مثال: بجوار صيدلية العزبي، أمام مسجد النور، بجانب سوبرماركت سعودي' : 'e.g. Next to El-Ezaby Pharmacy, opposite Central Bank'}
                            value={formData.landmark}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>

                      {/* Order Notes (Optional) */}
                      <div className={`field-group full-width ${invalidField === 'order_notes' ? 'has-field-error' : ''}`}>
                        <label htmlFor="order_notes">
                          {isRtl ? 'ملاحظات إضافية للطلب (اختياري)' : 'Order Notes (Optional)'}
                        </label>
                        <div className="input-wrap textarea-wrap">
                          <FaNoteSticky className="f-icon top" />
                          <textarea
                            id="order_notes"
                            name="order_notes"
                            rows={2}
                            placeholder={isRtl ? 'أي تعليمات إضافية بخصوص مواعيد الاستلام أو تفاصيل خاصة...' : 'Special delivery instructions...'}
                            value={formData.order_notes}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>

                      {/* ================= ADVANCED PAYMENT METHOD SELECTOR ================= */}
                      <div className="field-group full-width payment-methods-container">
                        <label className="payment-section-title">
                          {isRtl ? 'طريقة الدفع *' : 'Payment Method *'}
                        </label>

                        <div className="payment-options-grid">
                          {/* Option 1: الدفع عند الاستلام (الأساسي) */}
                          <div
                            className={`payment-method-card ${formData.payment_method === 'cod' ? 'selected' : ''}`}
                            onClick={() => setFormData((prev) => ({ ...prev, payment_method: 'cod' }))}
                          >
                            <div className="pmc-radio">
                              {formData.payment_method === 'cod' ? <FaCircleDot className="radio-active" /> : <FaCircle className="radio-inactive" />}
                            </div>
                            <div className="pmc-icon-badge cod-badge">
                              <FaMoneyBillWave />
                            </div>
                            <div className="pmc-content">
                              <div className="pmc-title-row">
                                <strong>{isRtl ? 'الدفع عند الاستلام' : 'Cash on Delivery (COD)'}</strong>
                                <span className="primary-pill">{isRtl ? 'الأساسي والأكثر أماناً' : 'Primary & Most Popular'}</span>
                              </div>
                              <p>
                                {isRtl
                                  ? 'عاين طلبك وافحصه أولاً عند باب بيتك، ثم ادفع نقداً أو بالفيزا لمندوب الشحن.'
                                  : 'Inspect your order upon delivery, then pay cash or card to the courier.'}
                              </p>
                            </div>
                          </div>

                          {/* Option 2: فيزا / ماستركارد */}
                          <div
                            className={`payment-method-card ${formData.payment_method === 'credit_card' ? 'selected' : ''}`}
                            onClick={() => setFormData((prev) => ({ ...prev, payment_method: 'credit_card' }))}
                          >
                            <div className="pmc-radio">
                              {formData.payment_method === 'credit_card' ? <FaCircleDot className="radio-active" /> : <FaCircle className="radio-inactive" />}
                            </div>
                            <div className="pmc-icon-badge card-badge">
                              <FaCreditCard />
                            </div>
                            <div className="pmc-content">
                              <div className="pmc-title-row">
                                <strong>{isRtl ? 'بطاقة بنكية (فيزا / ماستركارد)' : 'Credit / Debit Card (Visa / Mastercard)'}</strong>
                              </div>
                              <p>
                                {isRtl
                                  ? 'دفع إلكتروني آمن ومشفر 100%، أو الدفع ببطاقتك الائتمانية مع مندوب التوصيل.'
                                  : 'Secure encrypted card payment online or via POS device with the courier.'}
                              </p>
                            </div>
                          </div>

                          {/* Option 3: محفظة إلكترونية */}
                          <div
                            className={`payment-method-card ${formData.payment_method === 'wallet' ? 'selected' : ''}`}
                            onClick={() => setFormData((prev) => ({ ...prev, payment_method: 'wallet' }))}
                          >
                            <div className="pmc-radio">
                              {formData.payment_method === 'wallet' ? <FaCircleDot className="radio-active" /> : <FaCircle className="radio-inactive" />}
                            </div>
                            <div className="pmc-icon-badge wallet-badge">
                              <FaWallet />
                            </div>
                            <div className="pmc-content">
                              <div className="pmc-title-row">
                                <strong>{isRtl ? 'محفظة إلكترونية' : 'E-Wallet'}</strong>
                                <span className="wallets-logos-text">{isRtl ? 'فودافون كاش، أورنج، اتصالات، وي' : 'Vodafone, Orange, Etisalat, WE'}</span>
                              </div>
                              <p>
                                {isRtl
                                  ? 'تحويل مباشر من محفظتك الذكية مع تأكيد فوري للطلب فور إتمام العملية.'
                                  : 'Instant transfer from your smart mobile wallet with instant receipt.'}
                              </p>
                            </div>
                          </div>

                          {/* Option 4: إنستاباي */}
                          <div
                            className={`payment-method-card ${formData.payment_method === 'instapay' ? 'selected' : ''}`}
                            onClick={() => setFormData((prev) => ({ ...prev, payment_method: 'instapay' }))}
                          >
                            <div className="pmc-radio">
                              {formData.payment_method === 'instapay' ? <FaCircleDot className="radio-active" /> : <FaCircle className="radio-inactive" />}
                            </div>
                            <div className="pmc-icon-badge instapay-badge">
                              <FaBolt />
                            </div>
                            <div className="pmc-content">
                              <div className="pmc-title-row">
                                <strong>{isRtl ? 'إنستاباي (InstaPay)' : 'InstaPay'}</strong>
                                <span className="instant-pill">{isRtl ? 'تحويل لحظي فوري' : 'Instant Transfer'}</span>
                              </div>
                              <p>
                                {isRtl
                                  ? 'الدفع المباشر عبر تطبيق إنستاباي للشبكة القومية للتحويلات اللحظية.'
                                  : 'Instant direct payment via InstaPay national payments network.'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Terms & Conditions Consent Checkbox (Required) */}
                      <div
                        className={`terms-consent-box ${acceptedTerms ? 'is-checked' : ''} ${invalidField === 'accepted_terms' ? 'has-field-error' : ''
                          }`}
                      >
                        <label htmlFor="accepted_terms" className="terms-consent-label">
                          <input
                            id="accepted_terms"
                            type="checkbox"
                            checked={acceptedTerms}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setAcceptedTerms(checked);
                              if (checked && invalidField === 'accepted_terms') {
                                setInvalidField('');
                              }
                            }}
                          />
                          <span className="terms-consent-text">
                            {isRtl ? 'أوافق على ' : 'I agree to the '}
                            <Link
                              href={formatLangHref('/terms', lang)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {isRtl ? 'الشروط والأحكام وسياسة الاسترجاع' : 'Terms & Conditions and Return Policy'}
                            </Link>
                            {isRtl ? ' الخاصة بمتجر ترندلاين *' : ' of TrendLine *'}
                          </span>
                        </label>
                      </div>

                      {/* Submit & Back Controls */}
                      <div className="form-submit-row step2-actions-row">
                        <button
                          type="button"
                          className="btn-back-to-step1"
                          onClick={() => {
                            setCurrentStep(1);
                            window.scrollTo({ top: 120, behavior: 'smooth' });
                          }}
                        >
                          {isRtl ? <FaArrowRight size={13} /> : <FaArrowLeft size={13} />}
                          <span>{isRtl ? 'الرجوع لتعديل المنتجات' : 'Back to Cart'}</span>
                        </button>

                        <button
                          type="submit"
                          disabled={checkoutSubmitting}
                          className="btn-confirm-order-main"
                        >
                          <FaCircleCheck />
                          <span>
                            {checkoutSubmitting
                              ? (isRtl ? 'جاري تسجيل الطلب...' : 'Placing Order...')
                              : (isRtl ? 'تأكيد وإرسال الطلب الآن' : 'Confirm & Place Order')}
                          </span>
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* ================= Right Column: Sticky Summary & Shipping Notice ================= */}
              <aside className="cart-summary-sidebar">
                <div className="summary-sticky-card">
                  <h3 className="summary-title">{isRtl ? 'تفاصيل وملخص الطلب' : 'Order Summary'}</h3>

                  {/* Subtotal */}
                  <div className="summary-row">
                    <span>{isRtl ? 'المجموع الفرعي للمنتجات' : 'Products Subtotal'}</span>
                    <strong>
                      {subtotal.toLocaleString()} {currencyLabel}
                    </strong>
                  </div>

                  <div className="summary-row">
                    <span>{isRtl ? 'عدد القطع الإجمالي' : 'Total Items Count'}</span>
                    <span>{itemsCount}</span>
                  </div>

                  {totalBundleSavings > 0 && (
                    <div className="summary-row summary-bundle-savings-row">
                      <span>
                        {isRtl
                          ? 'خصم الباقات (على منتجات الباقة فقط)'
                          : 'Bundle Savings (bundle items only)'}
                      </span>
                      <strong style={{ color: '#15803d' }}>
                        {isRtl
                          ? `وفرت ${totalBundleSavings.toLocaleString()} ${currencyLabel}`
                          : `Saved ${totalBundleSavings.toLocaleString()} ${currencyLabel}`}
                      </strong>
                    </div>
                  )}

                  {/* =========================================================
                      PROMO / COUPON CODE BOX (SYNCED WITH /admin/coupons)
                      ========================================================= */}
                  <div className="summary-coupon-box">
                    <div className="coupon-box-label">
                      <FaTicket className="coupon-ico" />
                      <span>{isRtl ? 'كود الخصم / الكوبون' : 'Discount / Promo Code'}</span>
                    </div>

                    {!appliedCoupon ? (
                      <div className="coupon-input-group">
                        <input
                          type="text"
                          dir="ltr"
                          className={`coupon-code-input ${couponError ? 'has-error' : ''}`}
                          placeholder={isRtl ? 'أدخل كود الخصم (مثال: TRD20)' : 'Enter promo code'}
                          value={couponInput}
                          onChange={(e) => {
                            setCouponInput(e.target.value.toUpperCase());
                            if (couponError) setCouponError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleApplyCoupon(e);
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="btn-apply-coupon"
                          disabled={couponLoading || !couponInput.trim()}
                          onClick={handleApplyCoupon}
                        >
                          {couponLoading
                            ? (isRtl ? 'جاري التحقق...' : 'Checking...')
                            : (isRtl ? 'تطبيق' : 'Apply')}
                        </button>
                      </div>
                    ) : (
                      <div className={`applied-coupon-banner ${couponMinNotMet ? 'is-warning' : ''}`}>
                        <div className="ac-main">
                          <div className="ac-badge-icon">
                            <FaCheck size={11} />
                          </div>
                          <div className="ac-details">
                            <div className="ac-code-line">
                              <strong className="ac-code" dir="ltr">{appliedCoupon.code}</strong>
                              <span className="ac-rate-tag">
                                {appliedCoupon.discount_type === 'percentage'
                                  ? `${appliedCoupon.discount_value}% ${isRtl ? 'خصم' : 'OFF'}`
                                  : `${Number(appliedCoupon.discount_value).toLocaleString()} ${currencyLabel}`}
                              </span>
                            </div>
                            {appliedCoupon.name_ar && appliedCoupon.name_ar !== appliedCoupon.code && (
                              <span className="ac-title">
                                {isRtl ? appliedCoupon.name_ar : appliedCoupon.name_en || appliedCoupon.name_ar}
                              </span>
                            )}
                            {couponMinNotMet ? (
                              <span className="ac-min-warn">
                                {isRtl
                                  ? `الحد الأدنى لتفعيل الكوبون ${Number(appliedCoupon.min_order_value).toLocaleString()} ${currencyLabel}`
                                  : `Min order ${Number(appliedCoupon.min_order_value).toLocaleString()} ${currencyLabel}`}
                              </span>
                            ) : appliedCoupon.pending_first_order_check ? (
                              <span className="ac-note">
                                {isRtl ? 'مخصص للطلب الأول — يُتحقق من الرقم عند الإتمام' : 'First-order promo — verified at submit'}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="btn-remove-coupon"
                          onClick={handleRemoveCoupon}
                          title={isRtl ? 'إلغاء كود الخصم' : 'Remove coupon'}
                        >
                          <FaXmark size={13} />
                        </button>
                      </div>
                    )}

                    {couponError && (
                      <p className="coupon-feedback-error">{couponError}</p>
                    )}
                  </div>

                  {/* Applied Discount Summary Line */}
                  {discountAmount > 0 && appliedCoupon && (
                    <div className="summary-row summary-discount-row">
                      <span className="disc-label">
                        <FaTag size={12} />
                        <span>
                          {isRtl
                            ? `قيمة الخصم (${appliedCoupon.code})`
                            : `Discount (${appliedCoupon.code})`}
                        </span>
                      </span>
                      <strong className="disc-value" dir="ltr">
                        - {discountAmount.toLocaleString()} {currencyLabel}
                      </strong>
                    </div>
                  )}

                  {/* =========================================================
                      USER SPECIFIED SHIPPING NOTICE (EXACT REQUIREMENT)
                      ========================================================= */}
                  <div className="shipping-notice-banner">
                    <div className="notice-badge">
                      <FaTruckFast className="truck-icon" />
                      <h4>{isRtl ? 'مصاريف الشحن' : 'Shipping Cost'}</h4>
                    </div>
                    <p className="notice-lead">
                      {isRtl
                        ? 'تكلفة الشحن تُحدد بناءً على المنطقة وحجم الطرد أو الطلب.'
                        : 'Shipping cost is determined based on the destination area and parcel size/weight.'}
                    </p>
                    <p className="notice-detail">
                      {isRtl
                        ? '(سيتم التواصل معكم لإبلاغكم بقيمة الشحن بعد تحديد وزن الطلب وعنوان التوصيل)'
                        : '(We will contact you to inform you of the exact shipping fee after determining the parcel weight and delivery address)'}
                    </p>
                  </div>

                  {/* Total Line */}
                  <div className={`summary-total-box ${discountAmount > 0 ? 'has-discount' : ''}`}>
                    <div className="total-title">
                      <span>{isRtl ? 'إجمالي المنتجات' : 'Products Total'}</span>
                      <small>{isRtl ? '(غير شامل مصاريف الشحن)' : '(Excludes Shipping Fee)'}</small>
                      {discountAmount > 0 && (
                        <span className="saved-pill">
                          {isRtl
                            ? `وفرت ${discountAmount.toLocaleString()} ${currencyLabel}`
                            : `Saved ${discountAmount.toLocaleString()} ${currencyLabel}`}
                        </span>
                      )}
                    </div>
                    <div className="total-price-stack">
                      {discountAmount > 0 && (
                        <span className="old-subtotal-strike">
                          {subtotal.toLocaleString()} {currencyLabel}
                        </span>
                      )}
                      <div className="total-number">
                        {finalTotal.toLocaleString()} <span>{currencyLabel}</span>
                      </div>
                    </div>
                  </div>

                  {/* Trust Points */}
                  <div className="summary-trust-points">
                    <div className="trust-item">
                      <FaShieldHalved className="t-icon" />
                      <span>{isRtl ? 'ضمان رسمي معتمد على جميع المنتجات' : 'Official Warranty on all devices'}</span>
                    </div>
                    <div className="trust-item">
                      <FaCircleCheck className="t-icon" />
                      <span>{isRtl ? 'معاينة وفحص الطلب قبل الاستلام' : 'Inspect upon receipt'}</span>
                    </div>
                    <div className="trust-item">
                      <FaClock className="t-icon" />
                      <span>{isRtl ? 'تأكيد فوري للشحن والتوصيل' : 'Prompt delivery coordination'}</span>
                    </div>
                    <div className="trust-item">
                      <FaShieldHalved className="t-icon" />
                      <Link
                        href={formatLangHref('/terms', lang)}
                        target="_blank"
                        style={{ color: '#0057C2', fontWeight: 800, textDecoration: 'underline' }}
                      >
                        {isRtl ? 'الاطلاع على الشروط والأحكام وسياسة الضمان' : 'View Terms & Warranty Policy'}
                      </Link>
                    </div>
                  </div>

                  {/* Action in Step 1 vs Step 2 */}
                  {currentStep === 1 ? (
                    <button
                      type="button"
                      onClick={handleProceedToStep2}
                      className="btn-jump-checkout"
                    >
                      <FaCircleCheck />
                      <span>{isRtl ? 'المتابعة لبيانات الشحن والدفع (الخطوة 2)' : 'Proceed to Checkout (Step 2)'}</span>
                    </button>
                  ) : (
                    <div className="summary-step2-status-pill">
                      <FaCircleCheck />
                      <span>{isRtl ? 'أنت في خطوة تأكيد الشحن والدفع' : 'Shipping & Payment Step'}</span>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </div>
        )}
      </main>

      <Footer lang={lang} />
    </div>
  );
}

export default function CartPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#f8fafc',
            fontFamily: 'Cairo, sans-serif',
            fontWeight: 800,
            color: '#1d4ed8',
          }}
        >
          جاري تحميل سلة المشتريات...
        </div>
      }
    >
      <CartPageContent />
    </Suspense>
  );
}
