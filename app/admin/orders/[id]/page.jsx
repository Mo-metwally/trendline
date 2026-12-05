'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AdminSidebar,
  AdminHeader,
  useToast,
} from '@/src/components/adminComponents';
import {
  FaArrowRight,
  FaArrowLeft,
  FaPrint,
  FaCopy,
  FaCheck,
  FaCreditCard,
  FaCommentDots,
  FaBolt,
  FaTruckFast,
  FaCircleCheck,
  FaRotateLeft,
  FaBan,
  FaEllipsis,
  FaPenToSquare,
  FaTrashCan,
  FaPlus,
  FaBoxesStacked,
  FaFileInvoiceDollar,
  FaUser,
  FaLocationDot,
  FaPhone,
  FaWhatsapp,
  FaEnvelope,
  FaLandmark,
  FaClockRotateLeft,
  FaMagnifyingGlass,
  FaXmark,
  FaSpinner,
  FaCircleExclamation,
  FaTag,
  FaPause,
  FaPaperPlane,
  FaReceipt,
} from 'react-icons/fa6';
import { getApiHost } from '@/src/utils/apiConfig';
import AccountingInvoicePrint from '@/src/components/common/AccountingInvoicePrint/AccountingInvoicePrint';
import './OrderDetails.scss';

const STATUS_TRANSITION_META = {
  confirmed: { ar: 'معلق / قيد المراجعة والتأكيد', en: 'On Hold / Confirmed', color: '#d97706' },
  processing: { ar: 'قيد التنفيذ والتجهيز', en: 'Processing & Packing', color: '#4f46e5' },
  shipped: { ar: 'تم الشحن مع المندوب', en: 'Shipped with Courier', color: '#0284c7' },
  delivered: { ar: 'تم التسليم بنجاح', en: 'Delivered Successfully', color: '#059669' },
};

function OrderDetailsContent() {
  const params = useParams();
  const toast = useToast();
  const id = params?.id;

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [lang, setLang] = useState('ar');
  const isRtl = lang === 'ar';

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Header 3-dots menu
  const [menuOpen, setMenuOpen] = useState(false);
  const [updatingAction, setUpdatingAction] = useState(false);

  // Modals
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    payment_status: 'unpaid',
    payment_method: 'cod',
    shipping_fee: 0,
    server_message: '',
  });

  // Unified Status Transition + Shipping Fee + Customer Email Popup
  const [transitionModal, setTransitionModal] = useState(null); // targetStatus string
  const [transitionShippingFee, setTransitionShippingFee] = useState('');
  const [transitionCustomerEmail, setTransitionCustomerEmail] = useState('');
  const [courierName, setCourierName] = useState('');
  const [trackingWaybill, setTrackingWaybill] = useState('');
  const [customerEmailNote, setCustomerEmailNote] = useState('');

  // Standalone Admin Report / Note Modal
  const [holdReportModalOpen, setHoldReportModalOpen] = useState(false);
  const [reportText, setReportText] = useState('');

  const [editItemModal, setEditItemModal] = useState(null);
  const [editItemQty, setEditItemQty] = useState(1);
  const [editItemPrice, setEditItemPrice] = useState(0);

  const [addProductModalOpen, setAddProductModalOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogResults, setCatalogResults] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [addingProductId, setAddingProductId] = useState(null);
  const [addQtyMap, setAddQtyMap] = useState({});

  const [editAddressModalOpen, setEditAddressModalOpen] = useState(false);
  const [addressForm, setAddressForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_phone_2: '',
    customer_email: '',
    governorate: '',
    city: '',
    street_address: '',
    landmark: '',
    order_notes: '',
  });

  useEffect(() => {
    const handleOutside = (e) => {
      if (!e.target.closest('.header-options-wrap')) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const getAuthHeaders = async (withJson = false) => {
    const headers = withJson ? { 'Content-Type': 'application/json' } : {};
    try {
      const tokenRes = await fetch('/api/auth/token');
      if (tokenRes.ok) {
        const { token } = await tokenRes.json();
        if (token) headers['Authorization'] = `Bearer ${token}`;
      }
    } catch (e) {}
    return headers;
  };

  const fetchOrderDetails = async (silent = false) => {
    if (!id) return;
    if (!silent) setLoading(true);
    try {
      const apiHost = getApiHost();
      const headers = await getAuthHeaders(false);
      const res = await fetch(`${apiHost}/api/v1/orders/${encodeURIComponent(id)}`, {
        headers,
        cache: 'no-store',
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const ord = json.data;
          setOrder(ord);
          setPaymentForm({
            payment_status: ord.payment_status || 'unpaid',
            payment_method: ord.payment_method || 'cod',
            shipping_fee: ord.order_status === 'new' ? 0 : Number(ord.shipping_fee || 0),
            server_message: ord.server_message || '',
          });
          setReportText(ord.order_report || '');
          setCourierName(ord.courier_name || '');
          setTrackingWaybill(ord.tracking_waybill || '');
          setAddressForm({
            customer_name: ord.customer_name || '',
            customer_phone: ord.customer_phone || '',
            customer_phone_2: ord.customer_phone_2 || '',
            customer_email: ord.customer_email || '',
            governorate: ord.governorate || '',
            city: ord.city || '',
            street_address: ord.street_address || '',
            landmark: ord.landmark || '',
            order_notes: ord.order_notes || '',
          });
        } else {
          setOrder(null);
        }
      } else {
        setOrder(null);
        toast?.error?.(isRtl ? 'تعذر جلب تفاصيل الطلب' : 'Failed to fetch order details');
      }
    } catch (err) {
      console.error('Fetch order error:', err);
      toast?.error?.(isRtl ? 'خطأ في الاتصال بالخادم' : 'Connection error');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderDetails();
  }, [id]);

  // Search Catalog Products for Adding to Order
  useEffect(() => {
    if (!addProductModalOpen) return;
    const timer = setTimeout(async () => {
      setCatalogLoading(true);
      try {
        const apiHost = getApiHost();
        const q = catalogSearch.trim() ? `&search=${encodeURIComponent(catalogSearch.trim())}` : '';
        const res = await fetch(`${apiHost}/api/v1/catalog/products?limit=12${q}`, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          setCatalogResults(json.data || []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setCatalogLoading(false);
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [addProductModalOpen, catalogSearch]);

  // Open Shipping Popup when transitioning to confirmed, processing, shipped, or delivered
  const initiateTransition = (targetStatus) => {
    if (!order) return;
    setMenuOpen(false);
    if (['confirmed', 'processing', 'shipped', 'delivered'].includes(targetStatus)) {
      const existingShip =
        order.order_status !== 'new' && Number(order.shipping_fee || 0) > 0
          ? String(Number(order.shipping_fee))
          : '';
      setTransitionShippingFee(existingShip);
      setTransitionCustomerEmail(order.customer_email || '');
      setCourierName(order.courier_name || '');
      setTrackingWaybill(order.tracking_waybill || '');
      setCustomerEmailNote('');
      setTransitionModal(targetStatus);
      return;
    }

    if (targetStatus === 'cancelled') {
      if (
        !window.confirm(
          isRtl
            ? 'هل أنت متأكد من إلغاء الطلب وإعادة الكميات المحجوزة للمخزون؟'
            : 'Confirm cancelling this order?'
        )
      ) {
        return;
      }
    }

    executeStatusTransition(targetStatus, {});
  };

  const executeStatusTransition = async (targetStatus, extraPayload = {}) => {
    if (!order) return;
    setMenuOpen(false);
    setUpdatingAction(true);
    try {
      const apiHost = getApiHost();
      const headers = await getAuthHeaders(true);
      const res = await fetch(`${apiHost}/api/v1/orders/${encodeURIComponent(order.id)}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: targetStatus, ...extraPayload }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast?.success?.(json.message || (isRtl ? 'تم تحديث حالة الطلب بنجاح' : 'Order status updated'));
        setTransitionModal(null);
        await fetchOrderDetails(true);
      } else {
        toast?.error?.(json.message || (isRtl ? 'تعذر تحديث الحالة' : 'Failed to update status'));
      }
    } catch (err) {
      toast?.error?.(isRtl ? 'حدث خطأ أثناء تحديث الحالة' : 'Error updating status');
    } finally {
      setUpdatingAction(false);
    }
  };

  const handleConfirmTransitionSubmit = (e) => {
    e.preventDefault();
    if (!transitionModal) return;

    if (
      transitionShippingFee === '' ||
      isNaN(Number(transitionShippingFee)) ||
      Number(transitionShippingFee) < 0
    ) {
      toast?.error?.(
        isRtl
          ? 'يرجى إدخال قيمة مصاريف الشحن أولاً (أو 0 للشحن المجاني)'
          : 'Please enter a valid shipping fee'
      );
      return;
    }

    if (
      transitionCustomerEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(transitionCustomerEmail.trim())
    ) {
      toast?.error?.(isRtl ? 'يرجى إدخال بريد إلكتروني صحيح للعميل' : 'Invalid customer email');
      return;
    }

    executeStatusTransition(transitionModal, {
      shipping_fee: Number(transitionShippingFee),
      customer_email: transitionCustomerEmail.trim() || undefined,
      courier_name: courierName.trim() || undefined,
      tracking_waybill: trackingWaybill.trim() || undefined,
      customer_note: customerEmailNote.trim() || undefined,
      order_report: customerEmailNote.trim() || undefined,
    });
  };

  const submitAdminUpdate = async (payload, onSuccessClose) => {
    if (!order) return;
    setUpdatingAction(true);
    try {
      const apiHost = getApiHost();
      const headers = await getAuthHeaders(true);
      const res = await fetch(`${apiHost}/api/v1/orders/${encodeURIComponent(order.id)}/admin-update`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast?.success?.(json.message || (isRtl ? 'تم حفظ التعديلات بنجاح' : 'Saved successfully'));
        if (onSuccessClose) onSuccessClose();
        await fetchOrderDetails(true);
      } else {
        toast?.error?.(json.message || (isRtl ? 'تعذر حفظ التعديلات' : 'Update failed'));
      }
    } catch (err) {
      toast?.error?.(isRtl ? 'حدث خطأ في الخادم' : 'Server error');
    } finally {
      setUpdatingAction(false);
    }
  };

  const handleSaveReportOnly = async (e) => {
    e.preventDefault();
    if (!order || !reportText.trim()) return;
    setUpdatingAction(true);
    try {
      const apiHost = getApiHost();
      const headers = await getAuthHeaders(true);
      const res = await fetch(`${apiHost}/api/v1/orders/${encodeURIComponent(order.id)}/comment`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ comment: reportText.trim(), save_as_report: true }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast?.success?.(isRtl ? 'تم حفظ تقرير الطلب والملاحظة بنجاح' : 'Order report saved');
        setHoldReportModalOpen(false);
        await fetchOrderDetails(true);
      } else {
        toast?.error?.(json.message || 'تعذر حفظ التقرير');
      }
    } catch (err) {
      toast?.error?.(isRtl ? 'تعذر حفظ التقرير' : 'Failed to save report');
    } finally {
      setUpdatingAction(false);
    }
  };

  const handleCopyFullData = () => {
    if (!order) return;
    const displayId = order.order_number || order.id;
    const itemsLines = (order.items || [])
      .map(
        (it, i) =>
          `${i + 1}. ${it.item_name_snapshot_ar || it.product?.name_ar} (${it.quantity} × ${Number(
            it.unit_price
          ).toLocaleString()} ج.م)`
      )
      .join('\n');

    const effectiveShip = order.order_status === 'new' ? 0 : Number(order.shipping_fee || 0);
    const effectiveTotal =
      order.order_status === 'new'
        ? Math.max(0, Number(order.subtotal || 0) - Number(order.discount_amount || 0))
        : Number(order.total_amount || 0);

    const summary = [
      `طلب رقم: #${displayId}`,
      `العميل: ${order.customer_name}`,
      `الهاتف: ${order.customer_phone}${order.customer_phone_2 ? ` / ${order.customer_phone_2}` : ''}`,
      order.customer_email ? `الإيميل: ${order.customer_email}` : null,
      `المحافظة/المدينة: ${order.governorate} - ${order.city}`,
      `العنوان: ${order.street_address}`,
      order.landmark ? `علامة مميزة: ${order.landmark}` : null,
      order.order_notes ? `ملاحظة العميل: ${order.order_notes}` : null,
      `--- المنتجات ---`,
      itemsLines,
      `----------------`,
      `سعر المنتجات: ${Number(order.subtotal || 0).toLocaleString()} ج.م`,
      Number(order.discount_amount || 0) > 0
        ? `الخصم${order.coupon_code ? ` (${order.coupon_code})` : ''}: -${Number(order.discount_amount).toLocaleString()} ج.م`
        : null,
      `مصاريف الشحن: ${order.order_status === 'new' ? 'لم تحدد بعد' : `${effectiveShip.toLocaleString()} ج.م`}`,
      `الإجمالي: ${effectiveTotal.toLocaleString()} ج.م`,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(summary);
    setCopiedSummary(true);
    toast?.success?.(isRtl ? 'تم نسخ كافة بيانات الطلب والعميل للحافظة' : 'Order summary copied to clipboard');
    setTimeout(() => setCopiedSummary(false), 2200);
  };

  const handleCopyOrderId = () => {
    if (!order) return;
    const code = order.order_number || order.id;
    navigator.clipboard.writeText(code);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const formatDateOnly = (raw) => {
    if (!raw) return '-';
    const d = new Date(raw);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString(isRtl ? 'ar-EG' : 'en-GB', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
  };

  const formatDateTime = (raw) => {
    if (!raw) return '-';
    const d = new Date(raw);
    if (isNaN(d.getTime())) return '-';
    return `${d.toLocaleDateString(isRtl ? 'ar-EG' : 'en-GB')} - ${d.toLocaleTimeString(isRtl ? 'ar-EG' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'new':
        return { label: isRtl ? 'طلب جديد' : 'New Order', cls: 'st-new', stage: 1 };
      case 'confirmed':
        return { label: isRtl ? 'معلق / مؤكد' : 'On Hold', cls: 'st-pending', stage: 2 };
      case 'processing':
        return { label: isRtl ? 'قيد التنفيذ' : 'Processing', cls: 'st-processing', stage: 2 };
      case 'shipped':
        return { label: isRtl ? 'تم الشحن' : 'Shipped', cls: 'st-shipped', stage: 3 };
      case 'delivered':
        return { label: isRtl ? 'تم التسليم' : 'Delivered', cls: 'st-delivered', stage: 4 };
      case 'cancelled':
        return { label: isRtl ? 'تم الإلغاء' : 'Cancelled', cls: 'st-cancelled', stage: 0 };
      case 'returned_to_warehouse':
      case 'return_received':
      case 'refunded':
        return { label: isRtl ? 'تم الإرجاع' : 'Returned', cls: 'st-returned', stage: 0 };
      default:
        return { label: status, cls: 'st-default', stage: 1 };
    }
  };

  const getPaymentMethodLabel = (method) => {
    switch (method) {
      case 'credit_card':
        return isRtl ? 'فيزا / بطاقة بنكية' : 'Credit Card';
      case 'wallet':
        return isRtl ? 'محفظة إلكترونية' : 'E-Wallet';
      case 'instapay':
        return isRtl ? 'إنستاباي (InstaPay)' : 'InstaPay';
      case 'bank_installment':
        return isRtl ? 'تقسيط بنكي' : 'Bank Installment';
      default:
        return isRtl ? 'الدفع عند الاستلام (COD)' : 'Cash on Delivery';
    }
  };

  const getPaymentStatusInfo = (ord) => {
    if (!ord) return { label: '-', cls: 'pay-pending' };
    switch (ord.payment_status) {
      case 'paid':
        return { label: isRtl ? `مدفوع (${getPaymentMethodLabel(ord.payment_method)})` : 'Paid', cls: 'pay-paid' };
      case 'partially_refunded':
        return { label: isRtl ? 'مسترد جزئياً' : 'Partially Refunded', cls: 'pay-warn' };
      case 'refunded':
        return { label: isRtl ? 'تم رد المبلغ' : 'Refunded', cls: 'pay-returned' };
      case 'failed':
        return { label: isRtl ? 'فشل الدفع' : 'Failed', cls: 'pay-failed' };
      default:
        return {
          label:
            ord.payment_method === 'cod'
              ? isRtl
                ? 'عند الاستلام (لم يُحصّل بعد)'
                : 'COD - Unpaid'
              : isRtl
              ? 'غير مدفوع'
              : 'Unpaid',
          cls: 'pay-unpaid',
        };
    }
  };

  const getNextStepAction = (status) => {
    if (status === 'new' || status === 'confirmed') {
      return {
        label: isRtl ? 'نقل إلى التنفيذ' : 'Start Processing',
        action: () => initiateTransition('processing'),
      };
    }
    if (status === 'processing') {
      return {
        label: isRtl ? 'نقل إلى الشحن' : 'Ship Order',
        action: () => initiateTransition('shipped'),
      };
    }
    if (status === 'shipped') {
      return {
        label: isRtl ? 'تأكيد التسليم' : 'Mark Delivered',
        action: () => initiateTransition('delivered'),
      };
    }
    return null;
  };

  if (loading) {
    return (
      <div className={`admin-page-container ${isRtl ? 'dir-rtl' : 'dir-ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
        <AdminSidebar
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          lang={lang}
        />
        <div className={`admin-main-wrapper ${sidebarCollapsed ? 'sidebar-collapsed collapsed' : ''}`}>
          <AdminHeader
            lang={lang}
            onToggleLanguage={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
            isSidebarCollapsed={sidebarCollapsed}
            title={isRtl ? 'تفاصيل الطلب' : 'Order Details'}
          />
          <div className="tl-order-state-box">
            <FaSpinner className="spin-icon" size={38} />
            <p>{isRtl ? 'جاري تحميل بيانات الطلب والمنتجات...' : 'Loading order details...'}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className={`admin-page-container ${isRtl ? 'dir-rtl' : 'dir-ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
        <AdminSidebar
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          lang={lang}
        />
        <div className={`admin-main-wrapper ${sidebarCollapsed ? 'sidebar-collapsed collapsed' : ''}`}>
          <AdminHeader
            lang={lang}
            onToggleLanguage={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
            isSidebarCollapsed={sidebarCollapsed}
            title={isRtl ? 'تفاصيل الطلب' : 'Order Details'}
          />
          <div className="tl-order-state-box">
            <FaCircleExclamation size={46} className="err-icon" />
            <h2>{isRtl ? 'لم يتم العثور على الطلب المطلوب' : 'Order Not Found'}</h2>
            <p>{isRtl ? 'تأكد من صحة كود الطلب أو عد إلى قائمة الطلبات.' : 'Check the order ID or return to the orders list.'}</p>
            <Link href="/admin/orders" className="btn-return-orders">
              {isRtl ? <FaArrowRight size={13} /> : <FaArrowLeft size={13} />}
              <span>{isRtl ? 'العودة لقائمة الطلبات' : 'Back to Orders'}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const displayOrderCode = order.order_number || order.id;
  const statusBadge = getStatusBadge(order.order_status);
  const paymentInfo = getPaymentStatusInfo(order);
  const nextStep = getNextStepAction(order.order_status);
  const rawCreated = order.created_at || order.createdAt;
  const rawUpdated = order.updated_at || order.updatedAt || rawCreated;
  const totalPieces = (order.items || []).reduce((acc, it) => acc + Number(it.quantity || 0), 0);

  const isNewOrder = order.order_status === 'new';
  const subtotalNum = Number(order.subtotal || order.total_amount || 0);
  const discountNum = Number(order.discount_amount || 0);
  const effectiveShipping = isNewOrder ? 0 : Number(order.shipping_fee || 0);
  const effectiveGrandTotal = isNewOrder
    ? Math.max(0, subtotalNum - discountNum)
    : Number(order.total_amount || Math.max(0, subtotalNum - discountNum + effectiveShipping));

  const serverStatusText =
    order.server_message ||
    (order.courier_name || order.tracking_waybill
      ? `${order.courier_name || 'شركة الشحن'}${order.tracking_waybill ? ` - بوليصة: ${order.tracking_waybill}` : ''}`
      : null);

  const customerInitials = (order.customer_name || 'ع')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  // Modal live total preview
  const modalShipNum =
    transitionShippingFee !== '' && !isNaN(Number(transitionShippingFee))
      ? Math.max(0, Number(transitionShippingFee))
      : 0;
  const modalPreviewTotal = Math.max(0, subtotalNum - discountNum + modalShipNum);

  const journeySteps = [
    { step: 1, ar: 'استلام الطلب', en: 'Order Placed', subAr: formatDateOnly(rawCreated), subEn: formatDateOnly(rawCreated) },
    { step: 2, ar: 'التأكيد والتنفيذ', en: 'Processing', subAr: 'مراجعة وتجهيز المستودع', subEn: 'Verification & Packing' },
    { step: 3, ar: 'الشحن والتوصيل', en: 'Out for Delivery', subAr: order.courier_name || 'مع مندوب التوصيل', subEn: 'With Courier' },
    { step: 4, ar: 'تم التسليم', en: 'Delivered', subAr: order.delivered_at ? formatDateOnly(order.delivered_at) : 'تحصيل وتسليم', subEn: 'Completed' },
  ];

  return (
    <div className={`admin-page-container ${isRtl ? 'dir-rtl' : 'dir-ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      <AdminSidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        lang={lang}
      />

      <div className={`admin-main-wrapper ${sidebarCollapsed ? 'sidebar-collapsed collapsed' : ''}`}>
        <AdminHeader
          lang={lang}
          onToggleLanguage={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          isSidebarCollapsed={sidebarCollapsed}
          title={isRtl ? `طلب رقم: ${displayOrderCode}` : `Order: ${displayOrderCode}`}
        />

        <main className="tl-order-details-page screen-only-order-view">
          {/* Breadcrumb Row */}
          <div className="tl-breadcrumb-row no-print">
            <Link href="/admin/orders" className="back-orders-pill">
              {isRtl ? <FaArrowRight size={12} /> : <FaArrowLeft size={12} />}
              <span>{isRtl ? 'جميع الطلبات' : 'All Orders'}</span>
            </Link>
            <span className="bc-sep">/</span>
            <span className="bc-current">
              {isRtl ? 'إدارة وتفاصيل الطلب' : 'Order Workspace'} <strong>#{displayOrderCode}</strong>
            </span>
          </div>

          {/* ===================================================================
              1. UNIFIED EXECUTIVE COMMAND HEADER + LIFECYCLE PROGRESS STEPPER
             =================================================================== */}
          <section className="tl-order-command-hero">
            <div className="command-top-row">
              <div className="command-identity">
                <div className="code-badge-row">
                  <span className="hero-icon-box">
                    <FaReceipt size={18} />
                  </span>
                  <div>
                    <div className="heading-with-copy">
                      <h1 className="order-main-heading">
                        {isRtl ? 'طلب رقم:' : 'Order #'} <span className="code-accent">{displayOrderCode}</span>
                      </h1>
                      <button
                        type="button"
                        className="btn-copy-id no-print"
                        onClick={handleCopyOrderId}
                        title={isRtl ? 'نسخ كود الطلب' : 'Copy Order ID'}
                      >
                        {copiedId ? <FaCheck size={12} /> : <FaCopy size={12} />}
                      </button>
                      <span className={`tl-status-pill ${statusBadge.cls}`}>{statusBadge.label}</span>
                    </div>
                    <div className="order-timestamps-row">
                      <span>
                        {isRtl ? 'تاريخ الإنشاء:' : 'Created:'} <strong>{formatDateOnly(rawCreated)}</strong>
                      </span>
                      <span className="sep">•</span>
                      <span>
                        {isRtl ? 'آخر تحديث:' : 'Updated:'} <strong>{formatDateOnly(rawUpdated)}</strong>
                      </span>
                      <span className="sep">•</span>
                      <span>
                        {isRtl ? 'الدفع:' : 'Payment:'} <strong>{getPaymentMethodLabel(order.payment_method)}</strong>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Integrated Action Toolbar */}
              <div className="command-actions-cluster no-print">
                {nextStep && (
                  <button
                    type="button"
                    className="toolbar-btn btn-next-stage"
                    onClick={nextStep.action}
                    disabled={updatingAction}
                  >
                    <span>{nextStep.label}</span>
                    {isRtl ? <FaArrowLeft size={11} /> : <FaArrowRight size={11} />}
                  </button>
                )}

                <button
                  type="button"
                  className="toolbar-btn btn-hold-order"
                  onClick={() => initiateTransition('confirmed')}
                >
                  <FaPause size={12} />
                  <span>{isRtl ? 'تعليق / تأكيد الشحن' : 'Hold / Confirm'}</span>
                </button>

                <button
                  type="button"
                  className="toolbar-btn btn-payment-state"
                  onClick={() => setPaymentModalOpen(true)}
                >
                  <FaCreditCard size={13} />
                  <span>{isRtl ? 'الدفع والشحن' : 'Payment & Fee'}</span>
                </button>

                <button type="button" className="toolbar-btn btn-copy-data" onClick={handleCopyFullData}>
                  {copiedSummary ? <FaCheck size={13} /> : <FaCopy size={13} />}
                  <span>{copiedSummary ? (isRtl ? 'تم النسخ!' : 'Copied!') : isRtl ? 'نسخ البيانات' : 'Copy'}</span>
                </button>

                <button type="button" className="toolbar-btn btn-print" onClick={() => window.print()}>
                  <FaPrint size={13} />
                  <span>{isRtl ? 'طباعة' : 'Print'}</span>
                </button>

                {/* 3-Dots Options Menu */}
                <div className="header-options-wrap">
                  <button
                    type="button"
                    className="btn-three-dots"
                    onClick={() => setMenuOpen(!menuOpen)}
                    aria-label="Order Options"
                  >
                    <FaEllipsis size={16} />
                  </button>

                  {menuOpen && (
                    <div className="header-dropdown-menu">
                      <button
                        type="button"
                        className="dd-item item-hold"
                        onClick={() => initiateTransition('confirmed')}
                      >
                        <FaPause />
                        <span>{isRtl ? 'نقل الي معلق / مؤكد' : 'Move to Hold'}</span>
                      </button>
                      <button
                        type="button"
                        className="dd-item item-proc"
                        onClick={() => initiateTransition('processing')}
                      >
                        <FaBolt />
                        <span>{isRtl ? 'نقل الي التنفيذ' : 'Move to Processing'}</span>
                      </button>
                      <button
                        type="button"
                        className="dd-item item-ship"
                        onClick={() => initiateTransition('shipped')}
                      >
                        <FaTruckFast />
                        <span>{isRtl ? 'نقل الي الشحن' : 'Move to Shipped'}</span>
                      </button>
                      <button
                        type="button"
                        className="dd-item item-deliv"
                        onClick={() => initiateTransition('delivered')}
                      >
                        <FaCircleCheck />
                        <span>{isRtl ? 'نقل الي التسليم' : 'Move to Delivered'}</span>
                      </button>
                      <button
                        type="button"
                        className="dd-item item-hold"
                        onClick={() => {
                          setMenuOpen(false);
                          setHoldReportModalOpen(true);
                        }}
                      >
                        <FaCommentDots />
                        <span>{isRtl ? 'كتابة تقرير إداري' : 'Admin Report'}</span>
                      </button>
                      <button
                        type="button"
                        className="dd-item item-ret"
                        onClick={() => initiateTransition('returned_to_warehouse')}
                      >
                        <FaRotateLeft />
                        <span>{isRtl ? 'نقل الي الإرجاع' : 'Move to Returned'}</span>
                      </button>
                      <button
                        type="button"
                        className="dd-item item-cancel"
                        onClick={() => initiateTransition('cancelled')}
                      >
                        <FaBan />
                        <span>{isRtl ? 'إلغاء الطلب' : 'Cancel Order'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Lifecycle Progress Track */}
            {statusBadge.stage > 0 && (
              <div className="hero-lifecycle-stepper no-print">
                {journeySteps.map((st, idx) => {
                  const isCompleted = statusBadge.stage > st.step || order.order_status === 'delivered';
                  const isCurrent = statusBadge.stage === st.step && order.order_status !== 'delivered';
                  return (
                    <React.Fragment key={st.step}>
                      <div className={`lc-node ${isCompleted ? 'done' : isCurrent ? 'current' : 'upcoming'}`}>
                        <div className="lc-circle">
                          {isCompleted ? <FaCheck size={11} /> : st.step}
                        </div>
                        <div className="lc-meta">
                          <strong>{isRtl ? st.ar : st.en}</strong>
                          <span>{isRtl ? st.subAr : st.subEn}</span>
                        </div>
                      </div>
                      {idx < journeySteps.length - 1 && (
                        <div className={`lc-connector ${statusBadge.stage > st.step ? 'filled' : ''}`} />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </section>

          {/* ===================================================================
              2. 4-CARD EXECUTIVE KPI SUMMARY STRIP
             =================================================================== */}
          <section className="tl-order-kpi-grid">
            <div className="kpi-tile primary-tile">
              <span className="kpi-caption">
                {isNewOrder
                  ? isRtl
                    ? 'إجمالي المنتجات (قبل تحديد الشحن)'
                    : 'Products Net Total'
                  : isRtl
                  ? 'الإجمالي النهائي المستحق'
                  : 'Grand Total'}
              </span>
              <strong className="kpi-value">
                {effectiveGrandTotal.toLocaleString()} <small>{isRtl ? 'ج.م' : 'EGP'}</small>
              </strong>
              <span className="kpi-sub">{paymentInfo.label}</span>
            </div>

            <div className="kpi-tile">
              <span className="kpi-caption">{isRtl ? 'قيمة المنتجات والكمية' : 'Subtotal & Units'}</span>
              <strong className="kpi-value">
                {subtotalNum.toLocaleString()} <small>{isRtl ? 'ج.م' : 'EGP'}</small>
              </strong>
              <span className="kpi-sub">
                {isRtl
                  ? `${order.items?.length || 0} أصناف • إجمالي ${totalPieces} قطعة`
                  : `${order.items?.length || 0} SKUs • ${totalPieces} units`}
              </span>
            </div>

            <div className="kpi-tile">
              <span className="kpi-caption">{isRtl ? 'مصاريف الشحن والخصم' : 'Shipping & Promo'}</span>
              <strong className={`kpi-value ${isNewOrder ? 'amber-text' : ''}`}>
                {isNewOrder
                  ? isRtl
                    ? 'لم تُحدد بعد'
                    : 'Pending'
                  : `${effectiveShipping.toLocaleString()} ${isRtl ? 'ج.م' : 'EGP'}`}
              </strong>
              <span className="kpi-sub">
                {discountNum > 0
                  ? isRtl
                    ? `خصم ${order.coupon_code ? `(${order.coupon_code})` : ''}: -${discountNum.toLocaleString()} ج.م`
                    : `Promo: -${discountNum.toLocaleString()} EGP`
                  : isRtl
                  ? 'لا يوجد كوبون خصم مطبق'
                  : 'No discount applied'}
              </span>
            </div>

            <div className="kpi-tile">
              <span className="kpi-caption">{isRtl ? 'العميل ووجهة التوصيل' : 'Customer & Destination'}</span>
              <strong className="kpi-value text-truncate">{order.customer_name || '-'}</strong>
              <span className="kpi-sub">
                {order.governorate}
                {order.city ? ` — ${order.city}` : ''}
              </span>
            </div>
          </section>

          {/* ===================================================================
              3. BALANCED 2-COLUMN WORKSPACE (NO EMPTY GAPS!)
                 Right Column: Products + Delivery Address + Audit Timeline
                 Left Column: Financial Invoice Details + Customer Contact Card
             =================================================================== */}
          <div className="tl-order-workspace-grid">
            {/* ================= RIGHT PRIMARY OPERATIONS COLUMN ================= */}
            <div className="tl-workspace-main-col">
              {/* CARD 1: المنتجات المطلوبة */}
              <section className="tl-section-card products-section-card">
                <div className="tl-card-header">
                  <div className="header-title-wrap">
                    <span className="header-icon-squircle">
                      <FaBoxesStacked size={15} />
                    </span>
                    <div>
                      <h2>{isRtl ? 'المنتجات المطلوبة بالطلب' : 'Ordered Products'}</h2>
                      <span className="header-sub-caption">
                        {isRtl
                          ? `عدد الأصناف: ${order.items?.length || 0} • إجمالي القطع: ${totalPieces}`
                          : `${order.items?.length || 0} items • ${totalPieces} units`}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn-header-add-prod no-print"
                    onClick={() => setAddProductModalOpen(true)}
                  >
                    <FaPlus size={11} />
                    <span>{isRtl ? 'إضافة منتج للطلب' : 'Add Product'}</span>
                  </button>
                </div>

                <div className="tl-card-body">
                  <div className="ordered-products-list">
                    {(order.items || []).map((item) => {
                      const prod = item.product;
                      const primaryImg =
                        prod?.images?.find((im) => im.is_primary)?.image_url ||
                        prod?.images?.[0]?.image_url ||
                        item.bundle?.image_url ||
                        '/assets/logo.png';
                      const itemTitle = isRtl
                        ? item.item_name_snapshot_ar || prod?.name_ar || 'منتج'
                        : item.item_name_snapshot_en || prod?.name_en || item.item_name_snapshot_ar;
                      const brandName = isRtl
                        ? prod?.brand?.name_ar || prod?.brand?.name_en
                        : prod?.brand?.name_en || prod?.brand?.name_ar;
                      const categoryName = isRtl
                        ? prod?.categories?.[0]?.name_ar
                        : prod?.categories?.[0]?.name_en || prod?.categories?.[0]?.name_ar;
                      const skuCode = item.sku_snapshot || prod?.sku || '-';
                      const lineTotal = Number(item.total_price || Number(item.unit_price) * Number(item.quantity));

                      return (
                        <div key={item.id} className="ordered-product-item">
                          <div className="prod-right-info">
                            <div className="prod-thumb-frame">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={primaryImg} alt={itemTitle} />
                            </div>

                            <div className="prod-text-details">
                              {prod?.id && prod?.slug ? (
                                <Link
                                  href={`/pd/${prod.id}/${prod.slug}`}
                                  target="_blank"
                                  className="prod-title-link"
                                >
                                  {itemTitle}
                                </Link>
                              ) : (
                                <h4 className="prod-title-static">{itemTitle}</h4>
                              )}

                              <div className="prod-tags-row">
                                {(brandName || categoryName) && (
                                  <span className="meta-chip brand-chip">
                                    {brandName || categoryName}
                                  </span>
                                )}
                                {item.bundle_id && (
                                  <span
                                    className="meta-chip"
                                    style={{
                                      background: '#eff6ff',
                                      color: '#0057c2',
                                      border: '1px solid #bfdbfe',
                                      fontWeight: 800,
                                    }}
                                  >
                                    {isRtl
                                      ? `ضمن باقة: ${item.bundle?.name_ar || item.bundle_breakdown_json?.bundle_name_ar || item.bundle_id}`
                                      : `Bundle: ${item.bundle?.name_en || item.bundle_breakdown_json?.bundle_name_en || item.bundle_id}`}
                                  </span>
                                )}
                                <span className="meta-chip sku-chip" dir="ltr">
                                  SKU: {skuCode}
                                </span>
                                <span className="meta-chip qty-chip">
                                  {isRtl ? 'الكمية:' : 'Qty:'}{' '}
                                  <strong dir="ltr">
                                    {item.quantity} × {Number(item.unit_price).toLocaleString()}
                                  </strong>{' '}
                                  {isRtl ? 'ج.م' : 'EGP'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="prod-left-actions">
                            <strong className="prod-line-total">
                              {lineTotal.toLocaleString()} <span>{isRtl ? 'ج.م' : 'EGP'}</span>
                            </strong>

                            <div className="item-ctrl-btns no-print">
                              <button
                                type="button"
                                className="btn-item-edit"
                                onClick={() => {
                                  setEditItemModal(item);
                                  setEditItemQty(Number(item.quantity));
                                  setEditItemPrice(Number(item.unit_price));
                                }}
                                disabled={updatingAction}
                              >
                                <FaPenToSquare size={11} />
                                <span>{isRtl ? 'تعديل' : 'Edit'}</span>
                              </button>

                              <button
                                type="button"
                                className="btn-item-remove"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      isRtl
                                        ? `هل تريد إزالة (${itemTitle}) من هذا الطلب؟`
                                        : `Remove (${itemTitle}) from order?`
                                    )
                                  ) {
                                    submitAdminUpdate({
                                      item_action: 'remove',
                                      order_item_id: item.id,
                                    });
                                  }
                                }}
                                disabled={updatingAction}
                              >
                                <FaTrashCan size={11} />
                                <span>{isRtl ? 'إزالة' : 'Remove'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* CARD 2: عنوان التوصيل وبيانات الشحن */}
              <section className="tl-section-card address-section-card">
                <div className="tl-card-header">
                  <div className="header-title-wrap">
                    <span className="header-icon-squircle">
                      <FaLocationDot size={15} />
                    </span>
                    <h2>{isRtl ? 'عنوان التوصيل وملاحظات الاستلام' : 'Delivery Destination'}</h2>
                  </div>

                  <button
                    type="button"
                    className="btn-edit-address-inline no-print"
                    onClick={() => setEditAddressModalOpen(true)}
                  >
                    <FaPenToSquare size={12} />
                    <span>{isRtl ? 'تعديل البيانات والعنوان' : 'Edit Address'}</span>
                  </button>
                </div>

                <div className="tl-card-body">
                  <div className="address-structured-grid">
                    <div className="addr-box">
                      <span className="addr-label">{isRtl ? 'المحافظة والمدينة' : 'Governorate & City'}</span>
                      <strong className="addr-value">
                        {order.governorate}
                        {order.city ? ` — ${order.city}` : ''}
                      </strong>
                    </div>

                    <div className="addr-box landmark-box">
                      <span className="addr-label">
                        <FaLandmark size={11} />
                        <span>{isRtl ? 'أقرب علامة مميزة' : 'Nearby Landmark'}</span>
                      </span>
                      <strong className="addr-value">
                        {order.landmark || (isRtl ? 'غير محددة' : 'Not specified')}
                      </strong>
                    </div>

                    <div className="addr-box span-full">
                      <span className="addr-label">{isRtl ? 'العنوان التفصيلي (الشارع، العقار، الدور)' : 'Street Address'}</span>
                      <strong className="addr-value">{order.street_address}</strong>
                    </div>

                    {order.order_notes && (
                      <div className="addr-box span-full note-callout">
                        <span className="addr-label">{isRtl ? 'ملاحظات العميل عند الطلب' : 'Customer Delivery Note'}</span>
                        <p className="addr-note-text">{order.order_notes}</p>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* CARD 3: سجل حركات وتتبع الطلب */}
              {order.tracking_logs && order.tracking_logs.length > 0 && (
                <section className="tl-section-card timeline-audit-card no-print">
                  <div className="tl-card-header">
                    <div className="header-title-wrap">
                      <span className="header-icon-squircle">
                        <FaClockRotateLeft size={14} />
                      </span>
                      <h2>{isRtl ? 'سجل حركات وتتبع الطلب' : 'Order Activity Log'}</h2>
                    </div>
                  </div>

                  <div className="tl-card-body">
                    <div className="audit-timeline-list">
                      {order.tracking_logs.map((log, i) => (
                        <div key={log.id || i} className="audit-item">
                          <div className="audit-dot-col">
                            <span className="audit-dot" />
                            {i < order.tracking_logs.length - 1 && <span className="audit-line" />}
                          </div>
                          <div className="audit-content">
                            <div className="audit-head">
                              <strong>{isRtl ? log.title_ar || log.to_status : log.title_en || log.title_ar}</strong>
                              <span>{formatDateTime(log.created_at || log.createdAt)}</span>
                            </div>
                            {(log.notes_ar || log.internal_erp_note) && (
                              <p>{log.notes_ar || log.internal_erp_note}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}
            </div>

            {/* ================= LEFT SIDEBAR COLUMN (INVOICE & CUSTOMER) ================= */}
            <aside className="tl-workspace-side-col">
              {/* SIDE CARD A: الملخص المالي وتفاصيل الفاتورة */}
              <section className="tl-section-card summary-details-card">
                <div className="tl-card-header">
                  <div className="header-title-wrap">
                    <span className="header-icon-squircle">
                      <FaFileInvoiceDollar size={15} />
                    </span>
                    <h2>{isRtl ? 'الملخص المالي وتفاصيل الطلب' : 'Financial Breakdown'}</h2>
                  </div>
                </div>

                <div className="tl-card-body">
                  <div className="kv-details-list">
                    <div className="kv-row">
                      <span className="kv-label">{isRtl ? 'المجموع الفرعي للمنتجات:' : 'Subtotal:'}</span>
                      <strong className="kv-value price-accent">
                        {subtotalNum.toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                      </strong>
                    </div>

                    {discountNum > 0 && (
                      <div className="kv-row coupon-discount-row">
                        <span className="kv-label">
                          <FaTag size={11} style={{ marginInlineEnd: 5, color: '#059669' }} />
                          {isRtl ? 'قيمة الخصم' : 'Discount'}
                          {order.coupon_code && (
                            <code className="coupon-mini-tag" dir="ltr">{order.coupon_code}</code>
                          )}
                        </span>
                        <strong className="kv-value text-emerald" dir="ltr">
                          - {discountNum.toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                        </strong>
                      </div>
                    )}

                    <div className="kv-row">
                      <span className="kv-label">{isRtl ? 'مصاريف الشحن:' : 'Shipping Fee:'}</span>
                      {isNewOrder ? (
                        <button
                          type="button"
                          className="kv-unset-btn no-print"
                          onClick={() => initiateTransition('processing')}
                          title={isRtl ? 'تُحدد مصاريف الشحن عند نقل الطلب للتنفيذ أو التأكيد' : 'Set shipping on status transition'}
                        >
                          {isRtl ? 'لم تُحدد بعد (طلب جديد)' : 'Not set yet'}
                        </button>
                      ) : effectiveShipping > 0 ? (
                        <strong className="kv-value">
                          {effectiveShipping.toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                        </strong>
                      ) : (
                        <strong className="kv-value text-emerald">
                          {isRtl ? '0 ج.م (شحن مجاني)' : '0 EGP (Free)'}
                        </strong>
                      )}
                    </div>

                    <div className="kv-row total-highlight-row">
                      <div>
                        <span className="kv-label">{isRtl ? 'الإجمالي المستحق:' : 'Grand Total:'}</span>
                        {isNewOrder && (
                          <small className="sub-hint">{isRtl ? '(قبل إضافة الشحن)' : '(Excludes shipping)'}</small>
                        )}
                      </div>
                      <strong className="kv-value grand-blue">
                        {effectiveGrandTotal.toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                      </strong>
                    </div>

                    <div className="kv-row">
                      <span className="kv-label">{isRtl ? 'حالة الطلب:' : 'Order Status:'}</span>
                      <span className={`tl-status-pill sm ${statusBadge.cls}`}>{statusBadge.label}</span>
                    </div>

                    <div className="kv-row">
                      <span className="kv-label">{isRtl ? 'حالة الدفع:' : 'Payment Status:'}</span>
                      <span className={`pay-state-tag ${paymentInfo.cls}`}>{paymentInfo.label}</span>
                    </div>

                    <div className="kv-row">
                      <span className="kv-label">{isRtl ? 'تقرير الطلب:' : 'Admin Report:'}</span>
                      <span className={`kv-value ${order.order_report ? 'report-filled' : 'empty-tag'}`}>
                        {order.order_report || (isRtl ? 'لا يوجد' : 'None')}
                      </span>
                    </div>

                    <div className="kv-row">
                      <span className="kv-label">{isRtl ? 'رسالة الشحن / البوليصة:' : 'Courier Info:'}</span>
                      <span className={`kv-value ${serverStatusText ? 'report-filled' : 'empty-tag'}`}>
                        {serverStatusText || (isRtl ? 'لا يوجد' : 'None')}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* SIDE CARD B: بيانات العميل والتواصل السريع */}
              <section className="tl-section-card customer-info-card">
                <div className="tl-card-header">
                  <div className="header-title-wrap">
                    <span className="header-icon-squircle">
                      <FaUser size={14} />
                    </span>
                    <h2>{isRtl ? 'بيانات العميل والتواصل' : 'Customer Profile'}</h2>
                  </div>
                  <button
                    type="button"
                    className="btn-mini-edit no-print"
                    onClick={() => setEditAddressModalOpen(true)}
                  >
                    <FaPenToSquare size={11} />
                  </button>
                </div>

                <div className="tl-card-body">
                  <div className="customer-profile-banner">
                    <div className="customer-avatar">{customerInitials}</div>
                    <div className="customer-name-meta">
                      <strong>{order.customer_name || '-'}</strong>
                      <span>
                        {order.governorate}
                        {order.city ? ` • ${order.city}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="kv-details-list">
                    <div className="kv-row">
                      <span className="kv-label">{isRtl ? 'الهاتف الأساسي:' : 'Primary Phone:'}</span>
                      <div className="phone-inline-actions">
                        <a href={`tel:${order.customer_phone}`} className="phone-num" dir="ltr">
                          {order.customer_phone}
                        </a>
                        <a
                          href={`https://wa.me/2${String(order.customer_phone || '').replace(/^0+/, '')}?text=${encodeURIComponent(
                            `مرحباً ${order.customer_name}، بخصوص طلبك رقم #${displayOrderCode} من ترندلاين (TrendLine eg)`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="wa-mini-btn no-print"
                          title="WhatsApp"
                        >
                          <FaWhatsapp size={14} />
                        </a>
                        <a
                          href={`tel:${order.customer_phone}`}
                          className="call-mini-btn no-print"
                          title={isRtl ? 'اتصال' : 'Call'}
                        >
                          <FaPhone size={11} />
                        </a>
                      </div>
                    </div>

                    {order.customer_phone_2 && (
                      <div className="kv-row">
                        <span className="kv-label">{isRtl ? 'هاتف بديل:' : 'Alt Phone:'}</span>
                        <a href={`tel:${order.customer_phone_2}`} className="phone-num" dir="ltr">
                          {order.customer_phone_2}
                        </a>
                      </div>
                    )}

                    <div className="kv-row">
                      <span className="kv-label">
                        <FaEnvelope size={11} style={{ marginInlineEnd: 5, color: '#0057C2' }} />
                        {isRtl ? 'البريد الإلكتروني:' : 'Email:'}
                      </span>
                      {order.customer_email ? (
                        <a href={`mailto:${order.customer_email}`} className="email-val" dir="ltr">
                          {order.customer_email}
                        </a>
                      ) : (
                        <span className="kv-value empty-tag">{isRtl ? 'غير مسجل' : 'Not provided'}</span>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            </aside>
          </div>
        </main>

        {/* Official ERP Accounting Sales Invoice (Rendered exclusively on Print / Save as PDF) */}
        <AccountingInvoicePrint order={order} lang={lang} />
      </div>

      {/* ===================================================================
          UNIFIED MODAL: STATUS TRANSITION + SHIPPING FEE + ZOHO RECEIPT EMAIL
         =================================================================== */}
      {transitionModal && (
        <div className="tl-modal-backdrop" onClick={() => !updatingAction && setTransitionModal(null)}>
          <div className="tl-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="tl-modal-header dark-brand">
              <h3>
                <FaTruckFast size={16} />
                <span>
                  {isRtl
                    ? `نقل الطلب #${displayOrderCode} وتحديد مصاريف الشحن`
                    : `Update Status & Shipping Fee`}
                </span>
              </h3>
              <button type="button" onClick={() => setTransitionModal(null)} disabled={updatingAction}>
                <FaXmark />
              </button>
            </div>

            <form onSubmit={handleConfirmTransitionSubmit}>
              <div className="tl-modal-body">
                <div className="transition-target-pill">
                  <span>{isRtl ? 'الحالة المستهدفة:' : 'New Status:'}</span>
                  <strong style={{ color: STATUS_TRANSITION_META[transitionModal]?.color || '#0057C2' }}>
                    {isRtl
                      ? STATUS_TRANSITION_META[transitionModal]?.ar
                      : STATUS_TRANSITION_META[transitionModal]?.en}
                  </strong>
                </div>

                <div className="receipt-live-preview-box">
                  <div className="rp-row">
                    <span>{isRtl ? 'قيمة المنتجات:' : 'Products Subtotal:'}</span>
                    <strong>{subtotalNum.toLocaleString()} ج.م</strong>
                  </div>
                  {discountNum > 0 && (
                    <div className="rp-row disc">
                      <span>{isRtl ? 'الخصم:' : 'Discount:'}</span>
                      <strong>- {discountNum.toLocaleString()} ج.م</strong>
                    </div>
                  )}
                  <div className="rp-row">
                    <span>{isRtl ? 'مصاريف الشحن:' : 'Shipping Fee:'}</span>
                    <strong>{modalShipNum.toLocaleString()} ج.م</strong>
                  </div>
                  <div className="rp-row grand">
                    <span>{isRtl ? 'الإجمالي النهائي في الإيصال:' : 'Total in Receipt:'}</span>
                    <strong>{modalPreviewTotal.toLocaleString()} ج.م</strong>
                  </div>
                </div>

                <div className="tl-form-field">
                  <label>{isRtl ? 'قيمة مصاريف الشحن (ج.م) *' : 'Shipping Fee (EGP) *'}</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    autoFocus
                    placeholder={isRtl ? 'أدخل مصاريف الشحن (مثال: 65 أو 0 للشحن المجاني)' : 'Enter shipping fee'}
                    value={transitionShippingFee}
                    onChange={(e) => setTransitionShippingFee(e.target.value)}
                  />
                </div>

                {transitionModal === 'shipped' && (
                  <div className="two-col-inline">
                    <div className="tl-form-field">
                      <label>{isRtl ? 'شركة الشحن / المندوب:' : 'Courier Name:'}</label>
                      <input
                        type="text"
                        placeholder={isRtl ? 'مثال: بوسطة، أرامكس' : 'e.g. Bosta'}
                        value={courierName}
                        onChange={(e) => setCourierName(e.target.value)}
                      />
                    </div>
                    <div className="tl-form-field">
                      <label>{isRtl ? 'رقم البوليصة (Waybill):' : 'Waybill #:'}</label>
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="BST-994821"
                        value={trackingWaybill}
                        onChange={(e) => setTrackingWaybill(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="tl-form-field">
                  <label>
                    {isRtl
                      ? 'البريد الإلكتروني للعميل (لإرسال إيميل الفاتورة وتفاصيل الشحن):'
                      : 'Customer Email (For Order Receipt):'}
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    placeholder="customer@example.com"
                    value={transitionCustomerEmail}
                    onChange={(e) => setTransitionCustomerEmail(e.target.value)}
                  />
                </div>

                <div className="tl-form-field">
                  <label>{isRtl ? 'ملاحظة للعميل / تقرير الطلب (اختياري):' : 'Customer Note (Optional):'}</label>
                  <textarea
                    rows={2}
                    placeholder={isRtl ? 'تظهر للعميل داخل البريد الإلكتروني المرسل...' : 'Included in customer email...'}
                    value={customerEmailNote}
                    onChange={(e) => setCustomerEmailNote(e.target.value)}
                  />
                </div>

                {transitionCustomerEmail.trim() && (
                  <div className="zoho-email-hint">
                    <FaPaperPlane size={12} />
                    <span>
                      {isRtl
                        ? `سيتم إرسال إيميل رسمي بتصميم الموقع يحتوي على حالة الطلب وإيصال المنتجات ومصاريف الشحن إلى (${transitionCustomerEmail.trim()}).`
                        : `Branded order status & receipt email will be sent to (${transitionCustomerEmail.trim()}).`}
                    </span>
                  </div>
                )}
              </div>

              <div className="tl-modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={updatingAction}
                  onClick={() => setTransitionModal(null)}
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" className="btn-primary" disabled={updatingAction}>
                  {updatingAction
                    ? isRtl
                      ? 'جاري التحديث وإرسال الإيميل...'
                      : 'Updating & Sending...'
                    : isRtl
                    ? 'تأكيد النقل وإرسال الإيميل'
                    : 'Confirm & Send Email'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================
          MODAL: PAYMENT STATUS & SHIPPING FEE DIRECT UPDATE
         =================================================================== */}
      {paymentModalOpen && (
        <div className="tl-modal-backdrop" onClick={() => setPaymentModalOpen(false)}>
          <div className="tl-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="tl-modal-header">
              <h3>{isRtl ? 'تحديث حالة الدفع ومصاريف الشحن' : 'Payment & Shipping Settings'}</h3>
              <button type="button" onClick={() => setPaymentModalOpen(false)}>
                <FaXmark />
              </button>
            </div>
            <div className="tl-modal-body">
              <div className="tl-form-field">
                <label>{isRtl ? 'حالة الدفع:' : 'Payment Status:'}</label>
                <select
                  value={paymentForm.payment_status}
                  onChange={(e) => setPaymentForm({ ...paymentForm, payment_status: e.target.value })}
                >
                  <option value="unpaid">{isRtl ? 'غير مدفوع / عند الاستلام' : 'Unpaid / COD'}</option>
                  <option value="paid">{isRtl ? 'تم الدفع بنجاح' : 'Paid'}</option>
                  <option value="partially_refunded">{isRtl ? 'مسترد جزئياً' : 'Partially Refunded'}</option>
                  <option value="refunded">{isRtl ? 'مسترد بالكامل' : 'Refunded'}</option>
                  <option value="failed">{isRtl ? 'فشل الدفع' : 'Failed'}</option>
                </select>
              </div>

              <div className="tl-form-field">
                <label>{isRtl ? 'طريقة الدفع:' : 'Payment Method:'}</label>
                <select
                  value={paymentForm.payment_method}
                  onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}
                >
                  <option value="cod">{isRtl ? 'الدفع عند الاستلام' : 'Cash on Delivery'}</option>
                  <option value="instapay">{isRtl ? 'إنستاباي (InstaPay)' : 'InstaPay'}</option>
                  <option value="wallet">{isRtl ? 'محفظة إلكترونية' : 'E-Wallet'}</option>
                  <option value="credit_card">{isRtl ? 'بطاقة بنكية / فيزا' : 'Credit Card / Visa'}</option>
                </select>
              </div>

              <div className="tl-form-field">
                <label>{isRtl ? 'مصاريف الشحن المعتمدة (ج.م):' : 'Confirmed Shipping Fee (EGP):'}</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={paymentForm.shipping_fee}
                  onChange={(e) => setPaymentForm({ ...paymentForm, shipping_fee: e.target.value })}
                />
              </div>

              <div className="tl-form-field">
                <label>{isRtl ? 'رسالة السيرفر / ملاحظة الشحن (اختياري):' : 'Server / Shipping Message:'}</label>
                <input
                  type="text"
                  placeholder={isRtl ? 'مثال: تم تأكيد الشحن مع العميل بـ 75 ج.م' : 'Optional status note'}
                  value={paymentForm.server_message}
                  onChange={(e) => setPaymentForm({ ...paymentForm, server_message: e.target.value })}
                />
              </div>
            </div>
            <div className="tl-modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setPaymentModalOpen(false)}>
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={updatingAction}
                onClick={() => submitAdminUpdate(paymentForm, () => setPaymentModalOpen(false))}
              >
                {updatingAction ? (isRtl ? 'جاري الحفظ...' : 'Saving...') : isRtl ? 'حفظ التغييرات' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          MODAL: ADMIN REPORT / COMMENT
         =================================================================== */}
      {holdReportModalOpen && (
        <div className="tl-modal-backdrop" onClick={() => setHoldReportModalOpen(false)}>
          <div className="tl-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="tl-modal-header">
              <h3>{isRtl ? 'كتابة تقرير إداري للطلب' : 'Admin Order Report'}</h3>
              <button type="button" onClick={() => setHoldReportModalOpen(false)}>
                <FaXmark />
              </button>
            </div>
            <form onSubmit={handleSaveReportOnly}>
              <div className="tl-modal-body">
                <div className="tl-form-field">
                  <label>{isRtl ? 'تقرير الطلب / الملاحظة الإدارية:' : 'Order Report / Note:'}</label>
                  <textarea
                    rows={4}
                    placeholder={isRtl ? 'اكتب تقرير المتابعة مع العميل...' : 'Enter order report...'}
                    value={reportText}
                    onChange={(e) => setReportText(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="tl-modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setHoldReportModalOpen(false)}>
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" className="btn-primary" disabled={updatingAction}>
                  {updatingAction ? (isRtl ? 'جاري الحفظ...' : 'Saving...') : isRtl ? 'حفظ التقرير' : 'Save Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================
          MODAL: EDIT ORDER ITEM QUANTITY & UNIT PRICE
         =================================================================== */}
      {editItemModal && (
        <div className="tl-modal-backdrop" onClick={() => setEditItemModal(null)}>
          <div className="tl-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="tl-modal-header">
              <h3>{isRtl ? 'تعديل المنتج داخل الطلب' : 'Edit Order Item'}</h3>
              <button type="button" onClick={() => setEditItemModal(null)}>
                <FaXmark />
              </button>
            </div>
            <div className="tl-modal-body">
              <p className="modal-item-caption">{editItemModal.item_name_snapshot_ar}</p>
              <div className="tl-form-field">
                <label>{isRtl ? 'الكمية المطلوبة:' : 'Quantity:'}</label>
                <input
                  type="number"
                  min="1"
                  value={editItemQty}
                  onChange={(e) => setEditItemQty(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
              <div className="tl-form-field">
                <label>{isRtl ? 'سعر القطعة الواحدة (ج.م):' : 'Unit Price (EGP):'}</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editItemPrice}
                  onChange={(e) => setEditItemPrice(e.target.value)}
                />
              </div>
            </div>
            <div className="tl-modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setEditItemModal(null)}>
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={updatingAction}
                onClick={() =>
                  submitAdminUpdate(
                    {
                      item_action: 'update',
                      order_item_id: editItemModal.id,
                      quantity: editItemQty,
                      unit_price: editItemPrice,
                    },
                    () => setEditItemModal(null)
                  )
                }
              >
                {updatingAction ? (isRtl ? 'جاري التحديث...' : 'Saving...') : isRtl ? 'حفظ التعديل' : 'Save Item'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          MODAL: ADD PRODUCT FROM STORE CATALOG TO ORDER
         =================================================================== */}
      {addProductModalOpen && (
        <div className="tl-modal-backdrop" onClick={() => setAddProductModalOpen(false)}>
          <div className="tl-modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="tl-modal-header">
              <h3>{isRtl ? 'إضافة منتج للطلب من المتجر' : 'Add Store Product to Order'}</h3>
              <button type="button" onClick={() => setAddProductModalOpen(false)}>
                <FaXmark />
              </button>
            </div>
            <div className="tl-modal-body">
              <div className="catalog-picker-search">
                <FaMagnifyingGlass size={14} />
                <input
                  type="text"
                  placeholder={isRtl ? 'ابحث باسم المنتج أو كود SKU...' : 'Search product by name or SKU...'}
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="catalog-picker-list">
                {catalogLoading ? (
                  <div className="picker-state">
                    <FaSpinner className="spin-icon" size={22} />
                    <span>{isRtl ? 'جاري البحث في منتجات المتجر...' : 'Searching catalog...'}</span>
                  </div>
                ) : catalogResults.length === 0 ? (
                  <div className="picker-state">
                    <span>{isRtl ? 'لا توجد منتجات مطابقة' : 'No matching products'}</span>
                  </div>
                ) : (
                  catalogResults.map((p) => {
                    const price = p.sale_price ? Number(p.sale_price) : Number(p.original_price);
                    const img =
                      p.images?.find((im) => im.is_primary)?.image_url ||
                      p.images?.[0]?.image_url ||
                      '/assets/logo.png';
                    const available = Math.max(0, Number(p.stock_quantity || 0) - Number(p.reserved_stock || 0));
                    const qtyVal = addQtyMap[p.id] || 1;

                    return (
                      <div key={p.id} className="picker-prod-row">
                        <div className="picker-prod-info">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={img} alt={p.name_ar} />
                          <div>
                            <h5>{isRtl ? p.name_ar : p.name_en || p.name_ar}</h5>
                            <span>
                              {price.toLocaleString()} {isRtl ? 'ج.م' : 'EGP'} •{' '}
                              {isRtl ? `المتاح: ${available}` : `In Stock: ${available}`}
                            </span>
                          </div>
                        </div>

                        <div className="picker-prod-ctrl">
                          <input
                            type="number"
                            min="1"
                            max={Math.max(1, available)}
                            value={qtyVal}
                            onChange={(e) =>
                              setAddQtyMap({
                                ...addQtyMap,
                                [p.id]: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                          />
                          <button
                            type="button"
                            className="btn-pick-add"
                            disabled={updatingAction || addingProductId === p.id || available <= 0}
                            onClick={async () => {
                              setAddingProductId(p.id);
                              await submitAdminUpdate(
                                {
                                  item_action: 'add',
                                  product_id: p.id,
                                  quantity: qtyVal,
                                },
                                () => setAddProductModalOpen(false)
                              );
                              setAddingProductId(null);
                            }}
                          >
                            <FaPlus size={11} />
                            <span>{available <= 0 ? (isRtl ? 'نفد' : 'Out') : isRtl ? 'إضافة' : 'Add'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          MODAL: EDIT CUSTOMER & DELIVERY ADDRESS (WITH EMAIL & ALT PHONE)
         =================================================================== */}
      {editAddressModalOpen && (
        <div className="tl-modal-backdrop" onClick={() => setEditAddressModalOpen(false)}>
          <div className="tl-modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="tl-modal-header">
              <h3>{isRtl ? 'تعديل بيانات العميل وعنوان التوصيل' : 'Edit Customer & Address'}</h3>
              <button type="button" onClick={() => setEditAddressModalOpen(false)}>
                <FaXmark />
              </button>
            </div>
            <div className="tl-modal-body grid-2-fields">
              <div className="tl-form-field">
                <label>{isRtl ? 'اسم العميل:' : 'Customer Name:'}</label>
                <input
                  type="text"
                  value={addressForm.customer_name}
                  onChange={(e) => setAddressForm({ ...addressForm, customer_name: e.target.value })}
                />
              </div>
              <div className="tl-form-field">
                <label>{isRtl ? 'رقم الهاتف الأساسي:' : 'Primary Phone:'}</label>
                <input
                  type="text"
                  dir="ltr"
                  value={addressForm.customer_phone}
                  onChange={(e) => setAddressForm({ ...addressForm, customer_phone: e.target.value })}
                />
              </div>
              <div className="tl-form-field">
                <label>{isRtl ? 'رقم هاتف بديل:' : 'Secondary Phone:'}</label>
                <input
                  type="text"
                  dir="ltr"
                  value={addressForm.customer_phone_2}
                  onChange={(e) => setAddressForm({ ...addressForm, customer_phone_2: e.target.value })}
                />
              </div>
              <div className="tl-form-field">
                <label>{isRtl ? 'البريد الإلكتروني (E-mail):' : 'Email:'}</label>
                <input
                  type="email"
                  dir="ltr"
                  placeholder="example@email.com"
                  value={addressForm.customer_email}
                  onChange={(e) => setAddressForm({ ...addressForm, customer_email: e.target.value })}
                />
              </div>
              <div className="tl-form-field">
                <label>{isRtl ? 'المحافظة:' : 'Governorate:'}</label>
                <input
                  type="text"
                  value={addressForm.governorate}
                  onChange={(e) => setAddressForm({ ...addressForm, governorate: e.target.value })}
                />
              </div>
              <div className="tl-form-field">
                <label>{isRtl ? 'المدينة / المنطقة:' : 'City / Area:'}</label>
                <input
                  type="text"
                  value={addressForm.city}
                  onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                />
              </div>
              <div className="tl-form-field span-2">
                <label>{isRtl ? 'العنوان مفصل:' : 'Detailed Street Address:'}</label>
                <input
                  type="text"
                  value={addressForm.street_address}
                  onChange={(e) => setAddressForm({ ...addressForm, street_address: e.target.value })}
                />
              </div>
              <div className="tl-form-field span-2">
                <label>{isRtl ? 'علامة مميزة:' : 'Landmark:'}</label>
                <input
                  type="text"
                  value={addressForm.landmark}
                  onChange={(e) => setAddressForm({ ...addressForm, landmark: e.target.value })}
                />
              </div>
              <div className="tl-form-field span-2">
                <label>{isRtl ? 'ملاحظة العميل:' : 'Customer Note:'}</label>
                <textarea
                  rows={2}
                  value={addressForm.order_notes}
                  onChange={(e) => setAddressForm({ ...addressForm, order_notes: e.target.value })}
                />
              </div>
            </div>
            <div className="tl-modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setEditAddressModalOpen(false)}>
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={updatingAction}
                onClick={() => submitAdminUpdate(addressForm, () => setEditAddressModalOpen(false))}
              >
                {updatingAction ? (isRtl ? 'جاري الحفظ...' : 'Saving...') : isRtl ? 'حفظ البيانات والعنوان' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OrderDetailsPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#f4f7fb',
            color: '#0057C2',
            fontFamily: 'Cairo, sans-serif',
            fontWeight: 800,
          }}
        >
          جاري تحميل تفاصيل الطلب...
        </div>
      }
    >
      <OrderDetailsContent />
    </Suspense>
  );
}
