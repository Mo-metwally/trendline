'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import {
  AdminSidebar,
  AdminHeader,
  useToast,
} from '@/src/components/adminComponents';
import {
  FaMagnifyingGlass,
  FaEllipsis,
  FaCommentDots,
  FaBolt,
  FaTruckFast,
  FaCircleCheck,
  FaRotateLeft,
  FaBan,
  FaCalendarDays,
  FaArrowUpRightFromSquare,
  FaWhatsapp,
  FaLandmark,
  FaCreditCard,
  FaXmark,
  FaBoxOpen,
  FaClockRotateLeft,
  FaUser,
  FaEnvelope,
  FaPause,
  FaPaperPlane,
} from 'react-icons/fa6';
import { getApiHost } from '@/src/utils/apiConfig';
import './Orders.scss';

const STATUS_TRANSITION_LABELS = {
  confirmed: { ar: 'معلق / قيد المراجعة والتأكيد', en: 'On Hold / Confirmed', color: '#d97706' },
  processing: { ar: 'قيد التنفيذ والتجهيز', en: 'Processing & Packing', color: '#4f46e5' },
  shipped: { ar: 'تم الشحن مع المندوب', en: 'Shipped with Courier', color: '#0284c7' },
  delivered: { ar: 'تم التسليم بنجاح', en: 'Delivered Successfully', color: '#059669' },
};

function OrdersPageContent() {
  const toast = useToast();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [lang, setLang] = useState('ar');
  const isRtl = lang === 'ar';

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState('all');
  const [customDateFrom, setCustomDateFrom] = useState('');
  const [customDateTo, setCustomDateTo] = useState('');

  // Status Counts Badges
  const [statusCounts, setStatusCounts] = useState({
    all: 0,
    new: 0,
    pending: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    returned: 0,
    cancelled: 0,
  });

  // Action Menu State
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const dropdownRef = useRef(null);

  // Selected Order for Details Drawer
  const [drawerOrder, setDrawerOrder] = useState(null);

  // Comment Modal State
  const [commentModalOrder, setCommentModalOrder] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  // Shipping & Status Transition Popup Modal State
  const [transitionModal, setTransitionModal] = useState(null); // { order, targetStatus }
  const [shippingFeeInput, setShippingFeeInput] = useState('');
  const [customerEmailInput, setCustomerEmailInput] = useState('');
  const [courierNameInput, setCourierNameInput] = useState('');
  const [waybillInput, setWaybillInput] = useState('');
  const [customerNoteInput, setCustomerNoteInput] = useState('');

  // Quick Action Submitting
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (!event.target.closest('.options-dropdown-container')) {
        setOpenDropdownId(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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

  // Fetch Orders from API
  const fetchOrders = async () => {
    setLoading(true);
    try {
      const apiHost = getApiHost();
      const params = new URLSearchParams();

      if (statusFilter && statusFilter !== 'all') {
        params.append('status', statusFilter);
      }
      if (timeFilter && timeFilter !== 'all') {
        params.append('time_filter', timeFilter);
      }
      if (timeFilter === 'custom') {
        if (customDateFrom) params.append('date_from', customDateFrom);
        if (customDateTo) params.append('date_to', customDateTo);
      }
      if (searchQuery.trim()) {
        params.append('search', searchQuery.trim());
      }
      params.append('limit', '50');

      const headers = await getAuthHeaders(false);
      const res = await fetch(`${apiHost}/api/v1/orders?${params.toString()}`, {
        headers,
        cache: 'no-store',
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setOrders(json.data || []);
          setTotalCount(json.count || 0);
          if (json.status_counts) {
            setStatusCounts(json.status_counts);
          }
        }
      } else {
        toast?.error?.(isRtl ? 'تعذر جلب قائمة الطلبات' : 'Failed to fetch orders');
      }
    } catch (err) {
      console.error('Fetch orders error:', err);
      toast?.error?.(isRtl ? 'خطأ في الاتصال بالخادم' : 'Connection error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter, timeFilter, customDateFrom, customDateTo]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchOrders();
  };

  // Open Shipping Fee Popup when moving to confirmed, processing, shipped, or delivered
  const initiateStatusTransition = (ord, targetStatus) => {
    setOpenDropdownId(null);
    if (['confirmed', 'processing', 'shipped', 'delivered'].includes(targetStatus)) {
      const existingFee =
        ord.order_status !== 'new' && Number(ord.shipping_fee || 0) > 0
          ? String(Number(ord.shipping_fee))
          : '';
      setShippingFeeInput(existingFee);
      setCustomerEmailInput(ord.customer_email || '');
      setCourierNameInput(ord.courier_name || '');
      setWaybillInput(ord.tracking_waybill || '');
      setCustomerNoteInput('');
      setTransitionModal({ order: ord, targetStatus });
      return;
    }

    if (targetStatus === 'cancelled') {
      if (
        !window.confirm(
          isRtl
            ? 'هل أنت متأكد من إلغاء هذا الطلب وتحرير المنتجات المحجوزة للمخزون؟'
            : 'Are you sure you want to cancel this order?'
        )
      ) {
        return;
      }
    }

    executeStatusTransition(ord.id, targetStatus, {});
  };

  const executeStatusTransition = async (orderId, targetStatus, extraBody = {}) => {
    setStatusUpdatingId(orderId);
    try {
      const apiHost = getApiHost();
      const headers = await getAuthHeaders(true);

      const res = await fetch(`${apiHost}/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: targetStatus, ...extraBody }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        toast?.success?.(json.message || (isRtl ? 'تم تحديث حالة الطلب بنجاح' : 'Order status updated'));
        setTransitionModal(null);
        if (drawerOrder && drawerOrder.id === orderId && json.data) {
          setDrawerOrder(json.data);
        }
        fetchOrders();
      } else {
        toast?.error?.(json.message || (isRtl ? 'فشل تحديث الحالة' : 'Failed to update'));
      }
    } catch (err) {
      console.error('Update status error:', err);
      toast?.error?.(isRtl ? 'حدث خطأ أثناء تحديث الحالة' : 'Error updating status');
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleConfirmTransitionModal = (e) => {
    e.preventDefault();
    if (!transitionModal) return;

    if (shippingFeeInput === '' || isNaN(Number(shippingFeeInput)) || Number(shippingFeeInput) < 0) {
      toast?.error?.(
        isRtl
          ? 'يرجى إدخال قيمة مصاريف الشحن (يمكنك إدخال 0 في حال الشحن المجاني)'
          : 'Please enter a valid shipping fee'
      );
      return;
    }

    if (
      customerEmailInput.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmailInput.trim())
    ) {
      toast?.error?.(isRtl ? 'يرجى إدخال بريد إلكتروني صحيح للعميل' : 'Invalid customer email');
      return;
    }

    executeStatusTransition(transitionModal.order.id, transitionModal.targetStatus, {
      shipping_fee: Number(shippingFeeInput),
      customer_email: customerEmailInput.trim() || undefined,
      courier_name: courierNameInput.trim() || undefined,
      tracking_waybill: waybillInput.trim() || undefined,
      customer_note: customerNoteInput.trim() || undefined,
    });
  };

  // Add Comment Handler
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentModalOrder || !commentText.trim()) return;

    setCommentSubmitting(true);
    try {
      const apiHost = getApiHost();
      const headers = await getAuthHeaders(true);

      const res = await fetch(`${apiHost}/api/v1/orders/${encodeURIComponent(commentModalOrder.id)}/comment`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ comment: commentText.trim() }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        toast?.success?.(isRtl ? 'تمت إضافة التعليق الإداري بنجاح' : 'Comment added successfully');
        setCommentModalOrder(null);
        setCommentText('');
        fetchOrders();
      } else {
        toast?.error?.(json.message || 'فشل حفظ التعليق');
      }
    } catch (err) {
      console.error('Add comment error:', err);
      toast?.error?.('حدث خطأ أثناء حفظ التعليق');
    } finally {
      setCommentSubmitting(false);
    }
  };

  const getStatusBadgeInfo = (status) => {
    switch (status) {
      case 'new':
        return { label: isRtl ? 'طلب جديد' : 'New Order', class: 'badge-new' };
      case 'confirmed':
        return { label: isRtl ? 'معلق / مؤكد' : 'On Hold', class: 'badge-pending' };
      case 'processing':
        return { label: isRtl ? 'قيد التنفيذ' : 'Processing', class: 'badge-processing' };
      case 'shipped':
        return { label: isRtl ? 'تم الشحن' : 'Shipped', class: 'badge-shipped' };
      case 'delivered':
        return { label: isRtl ? 'تم التسليم' : 'Delivered', class: 'badge-delivered' };
      case 'cancelled':
        return { label: isRtl ? 'تم الإلغاء' : 'Cancelled', class: 'badge-cancelled' };
      case 'return_requested':
        return { label: isRtl ? 'طلب مرتجع' : 'Return Requested', class: 'badge-returned' };
      case 'return_approved':
        return { label: isRtl ? 'مرتجع معتمد' : 'Return Approved', class: 'badge-returned' };
      case 'return_received':
      case 'returned_to_warehouse':
        return { label: isRtl ? 'وصل المرتجع للمستودع' : 'Return Received', class: 'badge-returned' };
      case 'refunded':
        return { label: isRtl ? 'تم رد المبلغ' : 'Refunded', class: 'badge-returned' };
      default:
        return { label: status, class: 'badge-default' };
    }
  };

  const modalSubtotal = Number(transitionModal?.order?.subtotal || 0);
  const modalDiscount = Number(transitionModal?.order?.discount_amount || 0);
  const modalShipParsed = shippingFeeInput !== '' && !isNaN(Number(shippingFeeInput)) ? Math.max(0, Number(shippingFeeInput)) : 0;
  const modalFinalTotal = Math.max(0, modalSubtotal - modalDiscount + modalShipParsed);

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
          title={isRtl ? 'إدارة الطلبات والعمليات' : 'Orders & Operations'}
        />

        <main className="admin-orders-content">
          {/* ================= Top Search Bar ================= */}
          <div className="orders-top-search-card">
            <div className="search-title-row">
              <span className="search-title-label">
                {isRtl ? 'ابحث برقم الهاتف أو الاسم أو كود الطلب' : 'Search by phone, customer name, or order code'}
              </span>
              <span className="count-label">
                {isRtl ? 'عدد الطلبات:' : 'Orders Count:'} <strong>{totalCount}</strong>
              </span>
            </div>

            <form onSubmit={handleSearchSubmit} className="search-input-form">
              <div className="input-group">
                <input
                  type="text"
                  placeholder={isRtl ? 'ابحث...' : 'Search...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button type="submit" className="search-btn">
                  <FaMagnifyingGlass />
                </button>
              </div>
            </form>
          </div>

          {/* ================= Time Filter Row ================= */}
          <div className="orders-time-filter-strip">
            <div className="filter-lead">
              <FaCalendarDays className="calendar-icon" />
              <span>{isRtl ? 'الفترة الزمنية:' : 'Time Range:'}</span>
            </div>

            <div className="time-pills-list">
              {[
                { id: 'all', ar: 'كل الأوقات', en: 'All Time' },
                { id: 'today', ar: 'اليوم', en: 'Today' },
                { id: '7days', ar: 'آخر 7 أيام', en: 'Last 7 Days' },
                { id: 'month', ar: 'هذا الشهر', en: 'This Month' },
                { id: 'custom', ar: 'مخصص من - إلى', en: 'Custom Range' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`time-pill ${timeFilter === t.id ? 'active' : ''}`}
                  onClick={() => setTimeFilter(t.id)}
                >
                  {isRtl ? t.ar : t.en}
                </button>
              ))}
            </div>

            {timeFilter === 'custom' && (
              <div className="custom-dates-inputs">
                <input
                  type="date"
                  value={customDateFrom}
                  onChange={(e) => setCustomDateFrom(e.target.value)}
                />
                <span>-</span>
                <input
                  type="date"
                  value={customDateTo}
                  onChange={(e) => setCustomDateTo(e.target.value)}
                />
              </div>
            )}
          </div>

          {/* ================= Status Tabs ================= */}
          <div className="orders-status-tabs-row">
            {[
              { id: 'all', count: statusCounts.all, ar: 'الكل', en: 'All' },
              { id: 'new', count: statusCounts.new, ar: 'طلب جديد', en: 'New Order' },
              { id: 'pending', count: statusCounts.pending, ar: 'معلق', en: 'On Hold' },
              { id: 'processing', count: statusCounts.processing, ar: 'قيد التنفيذ', en: 'Processing' },
              { id: 'shipped', count: statusCounts.shipped, ar: 'تم الشحن', en: 'Shipped' },
              { id: 'delivered', count: statusCounts.delivered, ar: 'تم التسليم', en: 'Delivered' },
              { id: 'returned', count: statusCounts.returned, ar: 'طلب مرتجع', en: 'Return Requested' },
              { id: 'cancelled', count: statusCounts.cancelled, ar: 'تم الإلغاء', en: 'Cancelled' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`status-tab-btn ${statusFilter === tab.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                <span className="tab-count-pill">{tab.count}</span>
                <span className="tab-name">{isRtl ? tab.ar : tab.en}</span>
              </button>
            ))}
          </div>

          {/* ================= Orders Table ================= */}
          <div className="orders-table-wrapper-card">
            {loading ? (
              <div className="table-loading-stage">
                <div className="table-spinner" />
                <p>{isRtl ? 'جاري تحميل الطلبات وتحديث الحالات...' : 'Loading orders...'}</p>
              </div>
            ) : orders.length === 0 ? (
              <div className="table-empty-stage">
                <FaBoxOpen size={42} />
                <h3>{isRtl ? 'لا توجد طلبات مطابقة للبحث أو الفلتر' : 'No matching orders found'}</h3>
                <p>{isRtl ? 'جرب تغيير شروط البحث أو التصفية الزمنية.' : 'Try adjusting search or time filters.'}</p>
              </div>
            ) : (
              <div className="table-scroll-stage">
                <table className="orders-data-table">
                  <thead>
                    <tr>
                      <th className="th-code">{isRtl ? 'كود الطلب' : 'Order Code'}</th>
                      <th className="th-customer">{isRtl ? 'العميل' : 'Customer'}</th>
                      <th className="th-phone">{isRtl ? 'الموبايل' : 'Mobile'}</th>
                      <th className="th-address">{isRtl ? 'العنوان' : 'Address'}</th>
                      <th className="th-date">{isRtl ? 'اخر تعديل' : 'Last Updated'}</th>
                      <th className="th-shipping">{isRtl ? 'الشحن' : 'Shipping'}</th>
                      <th className="th-total">{isRtl ? 'الإجمالي' : 'Total'}</th>
                      <th className="th-status">{isRtl ? 'الحالة' : 'Status'}</th>
                      <th className="th-actions">{isRtl ? 'خيارات' : 'Options'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((ord, idx) => {
                      const badge = getStatusBadgeInfo(ord.order_status);
                      const rawDate = ord.updated_at || ord.updatedAt || ord.created_at || ord.createdAt;
                      const updatedDate = rawDate ? new Date(rawDate) : null;
                      const dateFormatted =
                        updatedDate && !isNaN(updatedDate.getTime())
                          ? `${updatedDate.getFullYear()}/${String(updatedDate.getMonth() + 1).padStart(2, '0')}/${String(updatedDate.getDate()).padStart(2, '0')}`
                          : '-';

                      const isNewNoShipping = ord.order_status === 'new' || Number(ord.shipping_fee || 0) <= 0;
                      const effectiveRowTotal =
                        ord.order_status === 'new'
                          ? Math.max(0, Number(ord.subtotal || ord.total_amount || 0) - Number(ord.discount_amount || 0))
                          : Number(ord.total_amount || 0);

                      return (
                        <tr key={ord.id} className={`order-row ${drawerOrder?.id === ord.id ? 'row-active' : ''}`}>
                          <td className="cell-code">
                            <Link
                              href={`/admin/orders/${ord.id}`}
                              className="code-link-btn"
                              title={isRtl ? 'فتح صفحة تفاصيل الطلب والمنتجات' : 'Open order details page'}
                            >
                              <span>{ord.order_number}</span>
                              <FaArrowUpRightFromSquare size={11} />
                            </Link>
                          </td>

                          <td className="cell-customer">
                            <span className="customer-name" title={ord.customer_name}>
                              {ord.customer_name || 'عميل المتجر'}
                            </span>
                            {ord.customer_email && (
                              <span className="customer-email" title={ord.customer_email}>
                                {ord.customer_email}
                              </span>
                            )}
                          </td>

                          <td className="cell-phone">
                            <div className="phone-wrapper">
                              <span className="phone-text" dir="ltr">{ord.customer_phone}</span>
                              <a
                                href={`https://wa.me/2${String(ord.customer_phone || '').replace(/^0+/, '')}?text=${encodeURIComponent(`مرحباً ${ord.customer_name}، بخصوص طلبك رقم #${ord.order_number} من ترندلاين (TrendLine eg)`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="whatsapp-quick-icon"
                                title="WhatsApp"
                              >
                                <FaWhatsapp size={13} />
                              </a>
                            </div>
                          </td>

                          <td className="cell-address">
                            <span className="address-area">
                              {ord.governorate} {ord.city ? `- ${ord.city}` : ''}
                            </span>
                            <span className="address-details" title={ord.street_address}>
                              {ord.street_address}
                            </span>
                            {ord.landmark && (
                              <span className="address-landmark" title={ord.landmark}>
                                <FaLandmark size={10} /> {ord.landmark}
                              </span>
                            )}
                          </td>

                          <td className="cell-date">
                            <span className="date-text" dir="ltr">{dateFormatted}</span>
                          </td>

                          <td className="cell-shipping">
                            {ord.order_status === 'new' ? (
                              <span className="shipping-unset-chip">
                                {isRtl ? 'بدون شحن بعد' : 'Not set'}
                              </span>
                            ) : !isNewNoShipping ? (
                              <span className="shipping-text">
                                {Number(ord.shipping_fee).toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                              </span>
                            ) : (
                              <span className="shipping-text">
                                {isRtl ? '0 ج.م (مجاني)' : '0 EGP'}
                              </span>
                            )}
                          </td>

                          <td className="cell-total">
                            <strong className="total-text">
                              {effectiveRowTotal.toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                            </strong>
                          </td>

                          <td className="cell-status">
                            <span className={`status-badge-tag ${badge.class}`}>
                              {badge.label}
                            </span>
                          </td>

                          <td className="cell-actions">
                            <div className="options-dropdown-container" ref={dropdownRef}>
                              <button
                                type="button"
                                className="btn-options-dots"
                                disabled={statusUpdatingId === ord.id}
                                onClick={() => setOpenDropdownId(openDropdownId === ord.id ? null : ord.id)}
                                aria-label="Options"
                              >
                                <FaEllipsis />
                              </button>

                              {openDropdownId === ord.id && (
                                <div className={`options-dropdown-menu ${idx >= orders.length - 2 && orders.length > 2 ? 'dropup' : ''}`}>
                                  <button
                                    type="button"
                                    className="menu-item item-comment"
                                    onClick={() => initiateStatusTransition(ord, 'confirmed')}
                                  >
                                    <FaPause />
                                    <span>{isRtl ? 'نقل الي معلق / تأكيد' : 'Move to Hold / Confirm'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    className="menu-item item-processing"
                                    onClick={() => initiateStatusTransition(ord, 'processing')}
                                  >
                                    <FaBolt />
                                    <span>{isRtl ? 'نقل الي التنفيذ' : 'Move to Processing'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    className="menu-item item-shipped"
                                    onClick={() => initiateStatusTransition(ord, 'shipped')}
                                  >
                                    <FaTruckFast />
                                    <span>{isRtl ? 'نقل الي الشحن' : 'Move to Shipped'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    className="menu-item item-delivered"
                                    onClick={() => initiateStatusTransition(ord, 'delivered')}
                                  >
                                    <FaCircleCheck />
                                    <span>{isRtl ? 'نقل الي التسليم' : 'Move to Delivered'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    className="menu-item item-comment"
                                    onClick={() => {
                                      setOpenDropdownId(null);
                                      setCommentModalOrder(ord);
                                    }}
                                  >
                                    <FaCommentDots />
                                    <span>{isRtl ? 'إضافة ملاحظة إدارية' : 'Add Note'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    className="menu-item item-returned"
                                    onClick={() => initiateStatusTransition(ord, 'return_requested')}
                                  >
                                    <FaRotateLeft />
                                    <span>{isRtl ? 'نقل إلى طلب مرتجع' : 'Move to Return Requested'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    className="menu-item item-cancel"
                                    onClick={() => initiateStatusTransition(ord, 'cancelled')}
                                  >
                                    <FaBan />
                                    <span>{isRtl ? 'تم الإلغاء' : 'Cancel Order'}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ================= SHIPPING FEE & EMAIL NOTIFICATION POPUP MODAL ================= */}
          {transitionModal && (
            <div className="modal-backdrop" onClick={() => !statusUpdatingId && setTransitionModal(null)}>
              <div className="modal-box shipping-transition-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>
                    <FaTruckFast />
                    <span>
                      {isRtl
                        ? `نقل الطلب #${transitionModal.order.order_number} وتحديد الشحن`
                        : `Update Order #${transitionModal.order.order_number} & Shipping`}
                    </span>
                  </h3>
                  <button
                    type="button"
                    className="btn-close-modal"
                    disabled={Boolean(statusUpdatingId)}
                    onClick={() => setTransitionModal(null)}
                  >
                    <FaXmark />
                  </button>
                </div>

                <form onSubmit={handleConfirmTransitionModal} className="modal-body-form">
                  <div className="target-status-banner">
                    <span>{isRtl ? 'الحالة الجديدة للطلب:' : 'Target Status:'}</span>
                    <strong style={{ color: STATUS_TRANSITION_LABELS[transitionModal.targetStatus]?.color || '#0057C2' }}>
                      {isRtl
                        ? STATUS_TRANSITION_LABELS[transitionModal.targetStatus]?.ar
                        : STATUS_TRANSITION_LABELS[transitionModal.targetStatus]?.en}
                    </strong>
                  </div>

                  {/* Live Receipt Preview Strip */}
                  <div className="shipping-calc-preview">
                    <div className="calc-row">
                      <span>{isRtl ? 'قيمة المنتجات:' : 'Products Subtotal:'}</span>
                      <strong>{modalSubtotal.toLocaleString()} ج.م</strong>
                    </div>
                    {modalDiscount > 0 && (
                      <div className="calc-row disc">
                        <span>{isRtl ? 'الخصم المطبق:' : 'Discount:'}</span>
                        <strong>- {modalDiscount.toLocaleString()} ج.م</strong>
                      </div>
                    )}
                    <div className="calc-row">
                      <span>{isRtl ? 'مصاريف الشحن:' : 'Shipping Fee:'}</span>
                      <strong>{modalShipParsed.toLocaleString()} ج.م</strong>
                    </div>
                    <div className="calc-row total">
                      <span>{isRtl ? 'الإجمالي النهائي في الإيصال:' : 'Final Receipt Total:'}</span>
                      <strong>{modalFinalTotal.toLocaleString()} ج.م</strong>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>
                      {isRtl ? 'قيمة مصاريف الشحن (ج.م) *' : 'Shipping Fee (EGP) *'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      autoFocus
                      placeholder={isRtl ? 'أدخل مصاريف الشحن (مثال: 65 أو 0 للشحن المجاني)' : 'Enter shipping fee'}
                      value={shippingFeeInput}
                      onChange={(e) => setShippingFeeInput(e.target.value)}
                    />
                  </div>

                  {transitionModal.targetStatus === 'shipped' && (
                    <div className="two-col-modal-inputs">
                      <div className="form-group">
                        <label>{isRtl ? 'شركة الشحن / المندوب (اختياري)' : 'Courier Name'}</label>
                        <input
                          type="text"
                          placeholder={isRtl ? 'مثال: بوسطة، أرامكس' : 'e.g. Bosta, Aramex'}
                          value={courierNameInput}
                          onChange={(e) => setCourierNameInput(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>{isRtl ? 'رقم البوليصة (اختياري)' : 'Waybill #'}</label>
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="BST-88412"
                          value={waybillInput}
                          onChange={(e) => setWaybillInput(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  <div className="form-group">
                    <label>
                      <FaEnvelope style={{ marginInlineEnd: 6, color: '#0057C2' }} />
                      {isRtl
                        ? 'البريد الإلكتروني للعميل (لإرسال فاتورة الطلب وحالة الشحن)'
                        : 'Customer Email (For Order Receipt & Status Email)'}
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      placeholder="customer@example.com"
                      value={customerEmailInput}
                      onChange={(e) => setCustomerEmailInput(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label>{isRtl ? 'ملاحظة للعميل داخل الإيميل (اختياري)' : 'Optional Note for Customer'}</label>
                    <textarea
                      rows={2}
                      placeholder={isRtl ? 'أي رسالة إضافية ترغب في ظهورها داخل إيميل حالة الطلب...' : 'Optional message included in email...'}
                      value={customerNoteInput}
                      onChange={(e) => setCustomerNoteInput(e.target.value)}
                    />
                  </div>

                  {customerEmailInput.trim() && (
                    <div className="email-auto-notice">
                      <FaPaperPlane size={12} />
                      <span>
                        {isRtl
                          ? `سيتم إرسال إيميل رسمي بتصميم الموقع يحتوي على حالة الطلب الجديدة وفاتورة المنتجات ومصاريف الشحن إلى (${customerEmailInput.trim()}).`
                          : `An official branded receipt email will be sent to (${customerEmailInput.trim()}).`}
                      </span>
                    </div>
                  )}

                  <div className="modal-actions-bar">
                    <button
                      type="button"
                      className="btn-cancel"
                      disabled={Boolean(statusUpdatingId)}
                      onClick={() => setTransitionModal(null)}
                    >
                      {isRtl ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="btn-save"
                      disabled={Boolean(statusUpdatingId)}
                    >
                      {statusUpdatingId
                        ? (isRtl ? 'جاري التحديث وإرسال الإيميل...' : 'Updating & Sending Email...')
                        : (isRtl ? 'تأكيد النقل وإرسال الإيميل' : 'Confirm & Send Receipt Email')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* ================= ORDER DETAILS DRAWER ================= */}
          {drawerOrder && (
            <div className="drawer-backdrop" onClick={() => setDrawerOrder(null)}>
              <div className="order-details-drawer" onClick={(e) => e.stopPropagation()}>
                <div className="drawer-header">
                  <div className="drawer-title-group">
                    <span className="drawer-caption">{isRtl ? 'تفاصيل الطلب' : 'Order Details'}</span>
                    <h3>#{drawerOrder.order_number}</h3>
                    <span className={`status-badge-tag ${getStatusBadgeInfo(drawerOrder.order_status).class}`}>
                      {getStatusBadgeInfo(drawerOrder.order_status).label}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-close-drawer"
                    onClick={() => setDrawerOrder(null)}
                  >
                    <FaXmark />
                  </button>
                </div>

                <div className="drawer-body">
                  <div className="drawer-section">
                    <h4 className="sec-heading">
                      <FaUser />
                      <span>{isRtl ? 'بيانات العميل والتوصيل' : 'Customer Info'}</span>
                    </h4>
                    <div className="drawer-key-val-grid">
                      <div className="kv">
                        <span className="k">{isRtl ? 'اسم العميل:' : 'Name:'}</span>
                        <strong className="v">{drawerOrder.customer_name}</strong>
                      </div>
                      <div className="kv">
                        <span className="k">{isRtl ? 'رقم الهاتف:' : 'Phone:'}</span>
                        <strong className="v" dir="ltr">{drawerOrder.customer_phone}</strong>
                      </div>
                      {drawerOrder.customer_email && (
                        <div className="kv span-2">
                          <span className="k">{isRtl ? 'البريد الإلكتروني:' : 'Email:'}</span>
                          <strong className="v" dir="ltr">{drawerOrder.customer_email}</strong>
                        </div>
                      )}
                      <div className="kv">
                        <span className="k">{isRtl ? 'المحافظة:' : 'Governorate:'}</span>
                        <strong className="v">{drawerOrder.governorate}</strong>
                      </div>
                      <div className="kv">
                        <span className="k">{isRtl ? 'المدينة:' : 'City:'}</span>
                        <strong className="v">{drawerOrder.city || '-'}</strong>
                      </div>
                      <div className="kv span-2">
                        <span className="k">{isRtl ? 'العنوان بالتفصيل:' : 'Address:'}</span>
                        <strong className="v">{drawerOrder.street_address}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="drawer-footer">
                  <button
                    type="button"
                    className="btn-drawer-comment"
                    onClick={() => setCommentModalOrder(drawerOrder)}
                  >
                    <FaCommentDots />
                    <span>{isRtl ? 'إضافة تعليق إداري' : 'Add Note'}</span>
                  </button>

                  <div className="drawer-quick-status-group">
                    {drawerOrder.order_status === 'new' && (
                      <button
                        type="button"
                        className="btn-status-act btn-act-processing"
                        onClick={() => initiateStatusTransition(drawerOrder, 'processing')}
                      >
                        <FaBolt />
                        <span>{isRtl ? 'تأكيد ونقل للتنفيذ' : 'Start Processing'}</span>
                      </button>
                    )}
                    {['new', 'confirmed', 'processing'].includes(drawerOrder.order_status) && (
                      <button
                        type="button"
                        className="btn-status-act btn-act-shipped"
                        onClick={() => initiateStatusTransition(drawerOrder, 'shipped')}
                      >
                        <FaTruckFast />
                        <span>{isRtl ? 'تسليم للشحن' : 'Ship Order'}</span>
                      </button>
                    )}
                    {drawerOrder.order_status === 'shipped' && (
                      <button
                        type="button"
                        className="btn-status-act btn-act-delivered"
                        onClick={() => initiateStatusTransition(drawerOrder, 'delivered')}
                      >
                        <FaCircleCheck />
                        <span>{isRtl ? 'تأكيد التسليم' : 'Mark Delivered'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= COMMENT MODAL ================= */}
          {commentModalOrder && (
            <div className="modal-backdrop">
              <div className="modal-box comment-modal">
                <div className="modal-header">
                  <h3>
                    <FaCommentDots />
                    <span>{isRtl ? `إضافة تعليق للطلب #${commentModalOrder.order_number}` : 'Add Order Comment'}</span>
                  </h3>
                  <button
                    type="button"
                    className="btn-close-modal"
                    onClick={() => setCommentModalOrder(null)}
                  >
                    <FaXmark />
                  </button>
                </div>

                <form onSubmit={handleAddComment} className="modal-body-form">
                  <div className="form-group">
                    <label>{isRtl ? 'نص التعليق أو الملاحظة الإدارية:' : 'Comment text:'}</label>
                    <textarea
                      rows={4}
                      placeholder={isRtl ? 'اكتب ملاحظتك حول هذا الطلب...' : 'Type admin comment...'}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      required
                    />
                  </div>

                  <div className="modal-actions-bar">
                    <button
                      type="button"
                      className="btn-cancel"
                      onClick={() => setCommentModalOrder(null)}
                    >
                      {isRtl ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="btn-save"
                      disabled={commentSubmitting}
                    >
                      {commentSubmitting ? (isRtl ? 'جاري الحفظ...' : 'Saving...') : (isRtl ? 'حفظ التعليق' : 'Save Comment')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function OrdersPage() {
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
          جاري تحميل لوحة إدارة الطلبات...
        </div>
      }
    >
      <OrdersPageContent />
    </Suspense>
  );
}
