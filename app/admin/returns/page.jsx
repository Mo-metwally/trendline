'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  AdminSidebar,
  AdminHeader,
  AdminModal,
  CustomSelect,
  useToast,
} from '@/src/components/adminComponents';
import { forceAdminLogout } from '@/src/utils/adminAuth';
import { CONTACT_EMAIL } from '@/src/utils/siteConfig';
import {
  FaRotateLeft,
  FaMagnifyingGlass,
  FaPlus,
  FaArrowsRotate,
  FaCircleCheck,
  FaBoxOpen,
  FaWarehouse,
  FaMagnifyingGlassChart,
  FaMoneyBillWave,
  FaBan,
  FaClock,
  FaShieldHalved,
  FaTriangleExclamation,
  FaLandmark,
  FaWallet,
  FaCreditCard,
  FaBolt,
} from 'react-icons/fa6';
import './Returns.scss';

const RMA_STATUS_META = {
  requested: { ar: 'طلب جديد (قيد المراجعة)', en: 'Requested' },
  approved: { ar: 'معتمد للاستلام', en: 'Approved' },
  received_in_warehouse: { ar: 'وصل للمستودع', en: 'Received in Warehouse' },
  inspected: { ar: 'تم الفحص (QC)', en: 'Inspected (QC)' },
  refunded: { ar: 'تم رد المبلغ', en: 'Refunded' },
  rejected: { ar: 'مرفوض', en: 'Rejected' },
};

const REFUND_METHOD_LABELS = {
  instapay: { ar: 'إنستاباي (InstaPay)', en: 'InstaPay' },
  wallet: { ar: 'محفظة إلكترونية', en: 'E-Wallet' },
  bank_transfer: { ar: 'تحويل بنكي', en: 'Bank Transfer' },
  card_reversal: { ar: 'استرداد للبطاقة', en: 'Card Reversal' },
};

function ReturnsContent() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const authRedirectedRef = useRef(false);

  const [adminUser, setAdminUser] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [lang, setLang] = useState('ar');
  const isRtl = lang === 'ar';

  const [returnsList, setReturnsList] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    requested: 0,
    approved: 0,
    rejected: 0,
    received_in_warehouse: 0,
    inspected: 0,
    refunded: 0,
  });
  const [summary, setSummary] = useState({
    total_refunded_amount: 0,
    pending_refund_amount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionBusyId, setActionBusyId] = useState(null);

  // Create New RMA Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [orderLookupInput, setOrderLookupInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookedUpOrder, setLookedUpOrder] = useState(null);
  const [selectedOrderItems, setSelectedOrderItems] = useState({});
  const [createReason, setCreateReason] = useState('');
  const [createRefundMethod, setCreateRefundMethod] = useState('instapay');
  const [createNotes, setCreateNotes] = useState('');
  const [creatingRma, setCreatingRma] = useState(false);

  // QC Inspection Modal State
  const [inspectRma, setInspectRma] = useState(null);
  const [qcItemsState, setQcItemsState] = useState([]);
  const [qcNotes, setQcNotes] = useState('');
  const [inspectSaving, setInspectSaving] = useState(false);

  // Auth Check
  useEffect(() => {
    const hasTokenCookie = document.cookie
      .split('; ')
      .some(
        (row) =>
          row.startsWith('trendline_token=') ||
          row.startsWith('token=') ||
          row.startsWith('next-auth.session-token=')
      );
    const localUser = localStorage.getItem('trendline_admin_user');
    if (!hasTokenCookie && status === 'unauthenticated' && !localUser) {
      router.replace('/admin/login');
      return;
    }
    if (localUser) {
      try {
        setAdminUser(JSON.parse(localUser));
      } catch {}
    } else if (session?.user) {
      setAdminUser(session.user);
    } else {
      setAdminUser({ name: 'مدير المتجر', email: CONTACT_EMAIL, role: 'SUPER_ADMIN' });
    }
  }, [session, status, router]);

  const getAuthHeaders = async (withJson = false) => {
    const headers = withJson ? { 'Content-Type': 'application/json' } : {};
    let token = typeof window !== 'undefined' ? localStorage.getItem('trendline_admin_token') : '';
    if (!token || token === 'undefined' || token === 'null') {
      try {
        const res = await fetch('/api/auth/token');
        if (res.ok) {
          const data = await res.json();
          token = data.token || '';
          if (token) localStorage.setItem('trendline_admin_token', token);
        }
      } catch {}
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  };

  const fetchReturns = useCallback(async () => {
    if (authRedirectedRef.current) return;
    setLoading(true);
    try {
      const headers = await getAuthHeaders(false);
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());

      const res = await fetch(`/api/v1/erp/returns?${params.toString()}`, {
        headers,
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.status === 401 || res.status === 403) {
        if (!authRedirectedRef.current) {
          authRedirectedRef.current = true;
          toastRef.current?.error?.(
            json?.message ||
              (isRtl ? 'انتهت صلاحية الجلسة أو لا توجد صلاحية، جاري تسجيل الخروج...' : 'Session expired or unauthorized, logging out...')
          );
          await forceAdminLogout('/admin/login');
        }
        return;
      }

      if (res.ok && json?.success) {
        setReturnsList(Array.isArray(json.data) ? json.data : []);
        if (json.counts) setCounts(json.counts);
        if (json.summary) setSummary(json.summary);
      } else {
        toastRef.current?.error?.(
          json?.message || (isRtl ? 'تعذر تحميل المرتجعات' : 'Failed to load returns')
        );
      }
    } catch {
      toastRef.current?.error?.(isRtl ? 'تعذر الاتصال بالخادم' : 'Network error loading returns');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery, isRtl, router]);

  useEffect(() => {
    fetchReturns();
  }, [fetchReturns]);

  const handleLookupOrder = async () => {
    const clean = orderLookupInput.trim();
    if (!clean) {
      toast?.warning?.(
        isRtl ? 'يرجى إدخال رقم الطلب أولاً للبحث عنه' : 'Please enter an Order Number first'
      );
      return;
    }
    setLookupLoading(true);
    try {
      const headers = await getAuthHeaders(false);
      const res = await fetch(`/api/v1/orders/by-number/${encodeURIComponent(clean)}`, {
        headers,
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.data) {
        setLookedUpOrder(null);
        toast?.error?.(
          isRtl ? `لم يتم العثور على طلب برقم "${clean}"` : `Order "${clean}" not found`
        );
        return;
      }
      const ord = json.data;
      setLookedUpOrder(ord);
      const initialSel = {};
      (ord.items || []).forEach((it) => {
        if (it.product_id) {
          initialSel[it.id] = { checked: true, qty: Number(it.quantity || 1), max: Number(it.quantity || 1) };
        }
      });
      setSelectedOrderItems(initialSel);
      toast?.success?.(
        isRtl ? `تم العثور على الطلب #${ord.order_number}` : `Loaded Order #${ord.order_number}`
      );
    } catch {
      toast?.error?.(isRtl ? 'خطأ أثناء البحث عن الطلب' : 'Error looking up order');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleCreateRmaSubmit = async (e) => {
    e.preventDefault();
    if (!orderLookupInput.trim()) {
      toast?.warning?.(isRtl ? 'رقم الطلب مطلوب' : 'Order number is required');
      return;
    }
    if (createReason.trim().length < 3) {
      toast?.warning?.(isRtl ? 'يرجى كتابة سبب الاسترجاع' : 'Return reason is required');
      return;
    }

    const pickedItems = Object.entries(selectedOrderItems)
      .filter(([, cfg]) => cfg.checked && cfg.qty > 0)
      .map(([orderItemId, cfg]) => ({
        order_item_id: Number(orderItemId),
        quantity: Number(cfg.qty),
      }));

    if (lookedUpOrder && pickedItems.length === 0) {
      toast?.warning?.(
        isRtl ? 'يرجى تحديد منتج واحد على الأقل للاسترجاع' : 'Select at least one item to return'
      );
      return;
    }

    setCreatingRma(true);
    try {
      const headers = await getAuthHeaders(true);
      const res = await fetch('/api/v1/erp/returns', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          order_identifier: lookedUpOrder?.order_number || orderLookupInput.trim(),
          return_reason: createReason.trim(),
          refund_method: createRefundMethod,
          admin_inspection_notes: createNotes.trim(),
          items: pickedItems,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast?.error?.(json?.message || (isRtl ? 'تعذر إنشاء طلب الاسترجاع' : 'Failed to create RMA'));
        return;
      }
      toast?.success?.(json.message || (isRtl ? 'تم إنشاء طلب الاسترجاع بنجاح' : 'RMA created'));
      setCreateOpen(false);
      setOrderLookupInput('');
      setLookedUpOrder(null);
      setSelectedOrderItems({});
      setCreateReason('');
      setCreateNotes('');
      fetchReturns();
    } catch {
      toast?.error?.(isRtl ? 'تعذر الاتصال بالخادم' : 'Server error');
    } finally {
      setCreatingRma(false);
    }
  };

  const handleStatusChange = async (rma, nextStatus) => {
    setActionBusyId(rma.id);
    try {
      const headers = await getAuthHeaders(true);
      const res = await fetch(`/api/v1/erp/returns/${encodeURIComponent(rma.id)}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast?.error?.(json?.message || (isRtl ? 'تعذر تحديث الحالة' : 'Status update failed'));
        return;
      }
      toast?.success?.(
        json.message ||
          (json.email_sent
            ? isRtl
              ? 'تم تحديث حالة المرتجع وإرسال إشعار بالبريد للعميل'
              : 'RMA status updated & customer notified via email'
            : isRtl
              ? 'تم تحديث حالة المرتجع بنجاح'
              : 'RMA status updated')
      );
      fetchReturns();
    } catch {
      toast?.error?.(isRtl ? 'تعذر الاتصال بالخادم' : 'Network error');
    } finally {
      setActionBusyId(null);
    }
  };

  const openInspectModal = (rma) => {
    setInspectRma(rma);
    setQcNotes(rma.admin_inspection_notes || '');
    setQcItemsState(
      (rma.items || []).map((it) => {
        const coverUrl =
          it.product?.images?.find((img) => img.is_primary)?.image_url ||
          it.product?.images?.[0]?.image_url ||
          '/assets/placeholder-tech.png';
        return {
          return_item_id: it.id,
          name:
            (isRtl
              ? it.product?.name_ar || it.order_item?.item_name_snapshot_ar
              : it.product?.name_en || it.order_item?.item_name_snapshot_en) ||
            it.product_id,
          coverUrl,
          qty: it.quantity_returned,
          item_condition: it.item_condition || 'sealed',
          restock_action: it.restock_action || 'restock_available',
        };
      })
    );
  };

  const handleConfirmInspection = async () => {
    if (!inspectRma || inspectSaving) return;
    setInspectSaving(true);
    try {
      const headers = await getAuthHeaders(true);
      const res = await fetch(`/api/v1/erp/rma/${encodeURIComponent(inspectRma.id)}/inspect`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          items: qcItemsState.map((it) => ({
            return_item_id: it.return_item_id,
            item_condition: it.item_condition,
            restock_action: it.restock_action,
          })),
          inspection_notes: qcNotes.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast?.error?.(json?.message || (isRtl ? 'فشل حفظ الفحص الفني' : 'QC inspection failed'));
        return;
      }
      toast?.success?.(
        isRtl ? 'تم اعتماد فحص الجودة وتحديث المخزون بنجاح' : 'QC Inspection completed and stock updated'
      );
      setInspectRma(null);
      fetchReturns();
    } catch {
      toast?.error?.(isRtl ? 'تعذر الاتصال بالخادم' : 'Server error');
    } finally {
      setInspectSaving(false);
    }
  };

  const formatDate = (iso) => {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleDateString(isRtl ? 'ar-EG' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '-';
    }
  };

  return (
    <div className="admin-portal-container" dir={isRtl ? 'rtl' : 'ltr'}>
      <AdminSidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
        lang={lang}
      />

      <div className="admin-main-wrapper">
        <AdminHeader
          adminUser={adminUser}
          lang={lang}
          onToggleLanguage={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          onToggleSidebar={() => setSidebarCollapsed((p) => !p)}
          isSidebarCollapsed={sidebarCollapsed}
        />

        <main className="admin-returns-content">
          {/* Header */}
          <section className="returns-page-header">
            <div className="rph-title">
              <div className="rph-icon">
                <FaRotateLeft />
              </div>
              <div>
                <h1>{isRtl ? 'إدارة المرتجعات وفحص الجودة (RMA)' : 'Returns & RMA Management'}</h1>
                <p>
                  {isRtl
                    ? 'متابعة طلبات الاسترجاع، فحص حالة المنتجات المرتجعة للمخزون أو التالف، وتسوية المبالغ المستردة.'
                    : 'Manage return authorizations, warehouse QC inspection, restocking, and customer refunds.'}
                </p>
              </div>
            </div>

            <div className="rph-actions">
              <button type="button" className="btn-refresh-rma" onClick={fetchReturns}>
                <FaArrowsRotate size={13} />
                <span>{isRtl ? 'تحديث' : 'Refresh'}</span>
              </button>
              <button type="button" className="btn-create-rma" onClick={() => setCreateOpen(true)}>
                <FaPlus size={13} />
                <span>{isRtl ? 'تسجيل مرتجع جديد' : 'New Return (RMA)'}</span>
              </button>
            </div>
          </section>

          {/* KPI Cards */}
          <section className="returns-kpi-grid">
            <div className="kpi-card">
              <div className="kpi-meta">
                <span>{isRtl ? 'إجمالي طلبات الاسترجاع' : 'Total RMA Requests'}</span>
                <strong>{counts.all}</strong>
              </div>
              <div className="kpi-ico" style={{ background: '#eff6ff', color: '#0057c2' }}>
                <FaRotateLeft />
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-meta">
                <span>{isRtl ? 'قيد المراجعة والاستلام' : 'Pending Review / Pickup'}</span>
                <strong>{counts.requested + counts.approved + counts.received_in_warehouse}</strong>
              </div>
              <div className="kpi-ico" style={{ background: '#fef3c7', color: '#b45309' }}>
                <FaClock />
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-meta">
                <span>{isRtl ? 'تم الفحص والتسوية' : 'Inspected & Refunded'}</span>
                <strong>{counts.inspected + counts.refunded}</strong>
              </div>
              <div className="kpi-ico" style={{ background: '#ede9fe', color: '#6d28d9' }}>
                <FaMagnifyingGlassChart />
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-meta">
                <span>{isRtl ? 'إجمالي المبالغ المستردة' : 'Total Refunded'}</span>
                <strong>
                  {Number(summary.total_refunded_amount || 0).toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                </strong>
              </div>
              <div className="kpi-ico" style={{ background: '#dcfce7', color: '#15803d' }}>
                <FaMoneyBillWave />
              </div>
            </div>
          </section>

          {/* Search & Status Filter Toolbar */}
          <section className="returns-toolbar-card">
            <div className="search-box-wrap">
              <FaMagnifyingGlass className="search-ico" />
              <input
                type="text"
                placeholder={
                  isRtl
                    ? 'ابحث برقم المرتجع (RMA) أو رقم الطلب أو اسم العميل أو رقم الهاتف...'
                    : 'Search by RMA #, Order #, customer name, or phone...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="status-pills-row">
              {[
                { key: 'all', labelAr: 'الكل', labelEn: 'All' },
                { key: 'requested', labelAr: 'طلبات جديدة', labelEn: 'Requested' },
                { key: 'approved', labelAr: 'معتمد', labelEn: 'Approved' },
                { key: 'received_in_warehouse', labelAr: 'بالمستودع', labelEn: 'In Warehouse' },
                { key: 'inspected', labelAr: 'تم الفحص', labelEn: 'Inspected' },
                { key: 'refunded', labelAr: 'تم الاسترداد', labelEn: 'Refunded' },
                { key: 'rejected', labelAr: 'مرفوض', labelEn: 'Rejected' },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  className={`status-pill-btn ${statusFilter === st.key ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st.key)}
                >
                  <span>{isRtl ? st.labelAr : st.labelEn}</span>
                  <span className="pill-cnt">{counts[st.key] ?? 0}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Returns Table */}
          <section className="returns-table-card">
            {loading ? (
              <div className="returns-empty-box">
                <p>{isRtl ? 'جاري تحميل طلبات الاسترجاع...' : 'Loading RMA requests...'}</p>
              </div>
            ) : returnsList.length === 0 ? (
              <div className="returns-empty-box">
                <FaBoxOpen className="empty-ico" />
                <h3>{isRtl ? 'لا توجد طلبات استرجاع مطابقة حالياً' : 'No Return Requests Found'}</h3>
                <p>
                  {isRtl
                    ? 'عند تسجيل أي طلب استرجاع من العملاء أو من زر "تسجيل مرتجع جديد" سيظهر هنا مع أدوات الفحص والتسوية.'
                    : 'Customer return requests or admin-created RMAs will appear here.'}
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table>
                  <thead>
                    <tr>
                      <th>{isRtl ? 'رقم المرتجع' : 'RMA #'}</th>
                      <th>{isRtl ? 'الطلب والعميل' : 'Order & Customer'}</th>
                      <th>{isRtl ? 'المنتجات وسبب الإرجاع' : 'Items & Reason'}</th>
                      <th>{isRtl ? 'قيمة وطريقة الاسترداد' : 'Refund'}</th>
                      <th>{isRtl ? 'الحالة' : 'Status'}</th>
                      <th>{isRtl ? 'الإجراءات' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {returnsList.map((rma) => {
                      const statusInfo = RMA_STATUS_META[rma.status] || { ar: rma.status, en: rma.status };
                      const methodInfo = REFUND_METHOD_LABELS[rma.refund_method] || {
                        ar: rma.refund_method,
                        en: rma.refund_method,
                      };
                      const busy = actionBusyId === rma.id;

                      return (
                        <tr key={rma.id}>
                          <td>
                            <div className="rma-id-cell">
                              <strong>{rma.rma_number}</strong>
                              <span>{formatDate(rma.created_at)}</span>
                            </div>
                          </td>

                          <td>
                            <div className="order-customer-cell">
                              {rma.order?.id && (
                                <Link href={`/admin/orders/${encodeURIComponent(rma.order.id)}`} className="order-link">
                                  #{rma.order.order_number || rma.order_id}
                                </Link>
                              )}
                              <span className="cust-name">{rma.order?.customer_name || '-'}</span>
                              <span className="cust-phone">{rma.order?.customer_phone || ''}</span>
                            </div>
                          </td>

                          <td>
                            <div className="rma-items-cell">
                              {(rma.items || []).map((it) => (
                                <span key={it.id} className="item-line">
                                  • {(isRtl
                                    ? it.product?.name_ar || it.order_item?.item_name_snapshot_ar
                                    : it.product?.name_en || it.order_item?.item_name_snapshot_en) ||
                                    it.product_id}{' '}
                                  (×{it.quantity_returned})
                                </span>
                              ))}
                              <span className="reason-text">
                                {isRtl ? 'السبب:' : 'Reason:'} {rma.return_reason}
                              </span>
                            </div>
                          </td>

                          <td>
                            <div className="refund-cell">
                              <strong>
                                {Number(rma.refund_amount || 0).toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                              </strong>
                              <span>{isRtl ? methodInfo.ar : methodInfo.en}</span>
                            </div>
                          </td>

                          <td>
                            <span className={`rma-status-badge ${rma.status}`}>
                              {isRtl ? statusInfo.ar : statusInfo.en}
                            </span>
                          </td>

                          <td>
                            <div className="rma-actions-cell">
                              {rma.status === 'requested' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn-approve"
                                    disabled={busy}
                                    onClick={() => handleStatusChange(rma, 'approved')}
                                  >
                                    <FaCircleCheck size={12} />
                                    <span>{isRtl ? 'اعتماد' : 'Approve'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-reject"
                                    disabled={busy}
                                    onClick={() => handleStatusChange(rma, 'rejected')}
                                  >
                                    <FaBan size={12} />
                                    <span>{isRtl ? 'رفض' : 'Reject'}</span>
                                  </button>
                                </>
                              )}

                              {rma.status === 'approved' && (
                                <button
                                  type="button"
                                  className="btn-receive"
                                  disabled={busy}
                                  onClick={() => handleStatusChange(rma, 'received_in_warehouse')}
                                >
                                  <FaWarehouse size={12} />
                                  <span>{isRtl ? 'استلام بالمستودع' : 'Mark Received'}</span>
                                </button>
                              )}

                              {(rma.status === 'received_in_warehouse' || rma.status === 'approved') && (
                                <button
                                  type="button"
                                  className="btn-inspect"
                                  disabled={busy}
                                  onClick={() => openInspectModal(rma)}
                                >
                                  <FaMagnifyingGlassChart size={12} />
                                  <span>{isRtl ? 'فحص الجودة (QC)' : 'QC Inspect'}</span>
                                </button>
                              )}

                              {(rma.status === 'inspected' || rma.status === 'received_in_warehouse') && (
                                <button
                                  type="button"
                                  className="btn-refund"
                                  disabled={busy}
                                  onClick={() => handleStatusChange(rma, 'refunded')}
                                >
                                  <FaMoneyBillWave size={12} />
                                  <span>{isRtl ? 'تسوية ورد المبلغ' : 'Settle Refund'}</span>
                                </button>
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
          </section>
        </main>
      </div>

      {/* Create RMA Modal */}
      <AdminModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title={isRtl ? 'تسجيل طلب استرجاع جديد (RMA)' : 'Create New Return Request (RMA)'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#fff',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              form="create-rma-form"
              disabled={creatingRma}
              style={{
                padding: '8px 18px',
                borderRadius: '8px',
                border: 'none',
                background: '#0057c2',
                color: '#fff',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {creatingRma
                ? isRtl
                  ? 'جاري التسجيل...'
                  : 'Creating...'
                : isRtl
                  ? 'حفظ طلب الاسترجاع'
                  : 'Create RMA'}
            </button>
          </>
        }
      >
        <form id="create-rma-form" className="rma-modal-form" noValidate onSubmit={handleCreateRmaSubmit}>
          <div className="rm-field">
            <label>{isRtl ? 'رقم الطلب (Order Number) *' : 'Order Number *'}</label>
            <div className="order-lookup-row">
              <input
                type="text"
                placeholder={isRtl ? 'مثال: TRD-2026-0001' : 'e.g. TRD-2026-0001'}
                value={orderLookupInput}
                onChange={(e) => setOrderLookupInput(e.target.value)}
              />
              <button type="button" onClick={handleLookupOrder} disabled={lookupLoading}>
                {lookupLoading ? '...' : isRtl ? 'جلب الطلب' : 'Lookup'}
              </button>
            </div>
          </div>

          {lookedUpOrder && Array.isArray(lookedUpOrder.items) && (
            <div className="lookup-items-box">
              <strong style={{ fontSize: '12.5px', color: '#1e3a8a' }}>
                {isRtl
                  ? `المنتجات في الطلب (${lookedUpOrder.customer_name}):`
                  : `Order Items (${lookedUpOrder.customer_name}):`}
              </strong>
              {lookedUpOrder.items
                .filter((it) => it.product_id)
                .map((it) => {
                  const sel = selectedOrderItems[it.id] || { checked: false, qty: 1, max: it.quantity };
                  const coverUrl =
                    it.product?.images?.find((img) => img.is_primary)?.image_url ||
                    it.product?.images?.[0]?.image_url ||
                    '/assets/placeholder-tech.png';
                  const itemTitle = isRtl
                    ? it.item_name_snapshot_ar || it.item_name_snapshot_en
                    : it.item_name_snapshot_en || it.item_name_snapshot_ar;

                  return (
                    <div key={it.id} className="li-row">
                      <label className="li-main">
                        <input
                          type="checkbox"
                          checked={!!sel.checked}
                          onChange={(e) =>
                            setSelectedOrderItems((prev) => ({
                              ...prev,
                              [it.id]: { ...sel, checked: e.target.checked },
                            }))
                          }
                        />
                        <img
                          src={coverUrl}
                          alt={itemTitle || 'Product'}
                          className="li-thumb"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/assets/placeholder-tech.png';
                          }}
                        />
                        <div className="li-info">
                          <span className="li-name">{itemTitle}</span>
                          <small className="li-sub">
                            {Number(it.unit_price || 0).toLocaleString()} {isRtl ? 'ج.م' : 'EGP'}
                            {it.product?.sku ? ` • ${it.product.sku}` : ''}
                          </small>
                        </div>
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={sel.max}
                        value={sel.qty}
                        disabled={!sel.checked}
                        onChange={(e) =>
                          setSelectedOrderItems((prev) => ({
                            ...prev,
                            [it.id]: { ...sel, qty: Math.max(1, Math.min(sel.max, Number(e.target.value) || 1)) },
                          }))
                        }
                      />
                    </div>
                  );
                })}
            </div>
          )}

          <div className="rm-field">
            <label>{isRtl ? 'وسيلة رد المبلغ *' : 'Refund Method *'}</label>
            <CustomSelect
              value={createRefundMethod}
              onChange={(val) => setCreateRefundMethod(val)}
              searchable={false}
              isRtl={isRtl}
              options={[
                {
                  value: 'instapay',
                  label: isRtl ? 'إنستاباي (InstaPay)' : 'InstaPay',
                  icon: <FaBolt style={{ color: '#7c3aed' }} />,
                },
                {
                  value: 'wallet',
                  label: isRtl ? 'محفظة إلكترونية' : 'E-Wallet',
                  icon: <FaWallet style={{ color: '#0284c7' }} />,
                },
                {
                  value: 'bank_transfer',
                  label: isRtl ? 'تحويل بنكي' : 'Bank Transfer',
                  icon: <FaLandmark style={{ color: '#059669' }} />,
                },
                {
                  value: 'card_reversal',
                  label: isRtl ? 'استرداد للبطاقة' : 'Card Reversal',
                  icon: <FaCreditCard style={{ color: '#d97706' }} />,
                },
              ]}
            />
          </div>

          <div className="rm-field">
            <label>{isRtl ? 'سبب الاسترجاع *' : 'Return Reason *'}</label>
            <textarea
              rows={2}
              placeholder={isRtl ? 'اكتب سبب طلب الاسترجاع...' : 'Enter return reason...'}
              value={createReason}
              onChange={(e) => setCreateReason(e.target.value)}
            />
          </div>

          <div className="rm-field">
            <label>{isRtl ? 'ملاحظات إضافية (اختياري)' : 'Admin Notes (Optional)'}</label>
            <input
              type="text"
              value={createNotes}
              onChange={(e) => setCreateNotes(e.target.value)}
              placeholder={isRtl ? 'ملاحظات المستودع أو خدمة العملاء...' : 'Internal notes...'}
            />
          </div>
        </form>
      </AdminModal>

      {/* QC Inspection Modal */}
      <AdminModal
        isOpen={Boolean(inspectRma)}
        onClose={() => setInspectRma(null)}
        title={
          inspectRma
            ? isRtl
              ? `فحص الجودة للمرتجع #${inspectRma.rma_number}`
              : `QC Inspection for #${inspectRma.rma_number}`
            : ''
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setInspectRma(null)}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#fff',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleConfirmInspection}
              disabled={inspectSaving}
              style={{
                padding: '8px 18px',
                borderRadius: '8px',
                border: 'none',
                background: '#6d28d9',
                color: '#fff',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {inspectSaving
                ? isRtl
                  ? 'جاري الاعتماد...'
                  : 'Saving...'
                : isRtl
                  ? 'اعتماد الفحص وتحديث المخزون'
                  : 'Complete QC & Update Stock'}
            </button>
          </>
        }
      >
        <div className="rma-modal-form">
          {qcItemsState.map((item, idx) => (
            <div key={item.return_item_id} className="qc-item-card">
              <div className="qc-item-title">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <img
                    src={item.coverUrl || '/assets/placeholder-tech.png'}
                    alt={item.name}
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '8px',
                      objectFit: 'cover',
                      border: '1px solid #e2e8f0',
                      background: '#fff',
                      flexShrink: 0,
                    }}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/assets/placeholder-tech.png';
                    }}
                  />
                  <span>{item.name}</span>
                </div>
                <span>×{item.qty}</span>
              </div>

              <div className="qc-selects-grid">
                <div className="rm-field">
                  <label>{isRtl ? 'حالة القطعة' : 'Condition'}</label>
                  <CustomSelect
                    value={item.item_condition}
                    onChange={(val) =>
                      setQcItemsState((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, item_condition: val } : row))
                      )
                    }
                    searchable={false}
                    isRtl={isRtl}
                    options={[
                      {
                        value: 'sealed',
                        label: isRtl ? 'مغلف / بحالة المصنع' : 'Sealed / New',
                        icon: <FaShieldHalved style={{ color: '#059669' }} />,
                        badge: isRtl ? 'ممتاز' : 'New',
                      },
                      {
                        value: 'open_box_good',
                        label: isRtl ? 'مفتوح وبحالة ممتازة' : 'Open Box (Good)',
                        icon: <FaBoxOpen style={{ color: '#0284c7' }} />,
                        badge: isRtl ? 'سليم' : 'Good',
                      },
                      {
                        value: 'defective_damaged',
                        label: isRtl ? 'تالف / به عيب' : 'Defective / Damaged',
                        icon: <FaTriangleExclamation style={{ color: '#dc2626' }} />,
                        badge: isRtl ? 'تالف' : 'Damaged',
                      },
                    ]}
                  />
                </div>

                <div className="rm-field">
                  <label>{isRtl ? 'الإجراء المخزني' : 'Inventory Action'}</label>
                  <CustomSelect
                    value={item.restock_action}
                    onChange={(val) =>
                      setQcItemsState((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, restock_action: val } : row))
                      )
                    }
                    searchable={false}
                    isRtl={isRtl}
                    options={[
                      {
                        value: 'restock_available',
                        label: isRtl ? 'إرجاع للمخزون المتاح للبيع' : 'Restock Available',
                        icon: <FaWarehouse style={{ color: '#059669' }} />,
                        badge: isRtl ? '+متاح' : '+Stock',
                      },
                      {
                        value: 'move_to_damaged',
                        label: isRtl ? 'تحويل لمخزون التوالف' : 'Move to Damaged Stock',
                        icon: <FaTriangleExclamation style={{ color: '#d97706' }} />,
                        badge: isRtl ? 'توالف' : 'Damaged',
                      },
                    ]}
                  />
                </div>
              </div>
            </div>
          ))}

          <div className="rm-field">
            <label>{isRtl ? 'ملاحظات الفحص الفني (QC Notes)' : 'QC Inspection Notes'}</label>
            <textarea
              rows={2}
              value={qcNotes}
              onChange={(e) => setQcNotes(e.target.value)}
              placeholder={isRtl ? 'نتيجة فحص المنتج والملحقات...' : 'Inspection summary...'}
            />
          </div>
        </div>
      </AdminModal>
    </div>
  );
}

export default function AdminReturnsPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: '60px', textAlign: 'center', color: '#64748b', fontSize: '1.1rem' }}>
          جاري تحميل صفحة المرتجعات...
        </div>
      }
    >
      <ReturnsContent />
    </Suspense>
  );
}
