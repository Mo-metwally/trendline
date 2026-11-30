'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  AdminSidebar,
  AdminHeader,
  AdminStatsCard,
  AdminDataTable,
  AdminStatusBadge,
  AdminModal,
  useToast,
} from '@/src/components/adminComponents';
import { forceAdminLogout } from '@/src/utils/adminAuth';
import { FaHand } from 'react-icons/fa6';
import './Admin.scss';

export default function AdminDashboardPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const toast = useToast();
  const [adminUser, setAdminUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [lang, setLang] = useState('ar');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [ordersPayload, setOrdersPayload] = useState({ data: [], statusCounts: {} });
  const [financialsPayload, setFinancialsPayload] = useState(null);
  const [returnsPayload, setReturnsPayload] = useState({ counts: {} });
  const [dataLoading, setDataLoading] = useState(true);
  const authRedirectedRef = useRef(false);

  const isRtl = lang === 'ar';

  const getAuthToken = useCallback(async () => {
    let token = typeof window !== 'undefined' ? localStorage.getItem('trendline_admin_token') : null;
    if (!token && session) {
      try {
        const res = await fetch('/api/auth/token', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (data?.token) {
            token = data.token;
            localStorage.setItem('trendline_admin_token', token);
          }
        }
      } catch (e) {
        console.error('Failed to sync auth token:', e);
      }
    }
    return token;
  }, [session]);

  const fetchDashboardData = useCallback(async () => {
    setDataLoading(true);
    try {
      const token = await getAuthToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const opts = { headers, credentials: 'include' };

      const [ordersRes, financialsRes, returnsRes] = await Promise.all([
        fetch('/api/v1/orders?limit=15', opts),
        fetch('/api/v1/erp/financials/analytics?time_filter=all', opts),
        fetch('/api/v1/erp/returns', opts),
      ]);

      if ([ordersRes.status, financialsRes.status, returnsRes.status].some((s) => s === 401 || s === 403)) {
        if (!authRedirectedRef.current) {
          authRedirectedRef.current = true;
          toast.error(isRtl ? 'انتهت صلاحية الجلسة أو لا توجد صلاحية، جارٍ تسجيل الخروج...' : 'Session expired or unauthorized. Logging out...');
          await forceAdminLogout('/admin/login');
        }
        return;
      }

      const [ordersJson, financialsJson, returnsJson] = await Promise.all([
        ordersRes.ok ? ordersRes.json() : Promise.resolve(null),
        financialsRes.ok ? financialsRes.json() : Promise.resolve(null),
        returnsRes.ok ? returnsRes.json() : Promise.resolve(null),
      ]);

      if (ordersJson?.success) {
        setOrdersPayload({
          data: Array.isArray(ordersJson.data) ? ordersJson.data : [],
          statusCounts: ordersJson.status_counts || {},
        });
      }

      if (financialsJson?.success) {
        setFinancialsPayload(financialsJson);
      }

      if (returnsJson?.success) {
        setReturnsPayload({
          counts: returnsJson.counts || {},
          summary: returnsJson.summary || {},
        });
      }
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setDataLoading(false);
    }
  }, [getAuthToken, isRtl, toast]);

  useEffect(() => {
    const hasTokenCookie = document.cookie
      .split('; ')
      .some((row) => row.startsWith('trendline_token=') || row.startsWith('token=') || row.startsWith('next-auth.session-token='));

    const localUser = localStorage.getItem('trendline_admin_user');
    const localToken = localStorage.getItem('trendline_admin_token');

    if (!hasTokenCookie && !localToken && status === 'unauthenticated' && !localUser) {
      router.replace('/admin/login');
      return;
    }

    if (localUser) {
      try {
        setAdminUser(JSON.parse(localUser));
      } catch (e) {
        console.error(e);
      }
    } else if (session?.user) {
      setAdminUser(session.user);
    }

    setLoading(false);
  }, [session, status, router]);

  useEffect(() => {
    if (!loading) {
      fetchDashboardData();
    }
  }, [loading, fetchDashboardData]);

  const metrics = useMemo(() => {
    const salesAndDelivered = financialsPayload?.sales_and_delivered || {};
    const allOrders = Array.isArray(salesAndDelivered.orders) ? salesAndDelivered.orders : [];
    const deliveredSummary = salesAndDelivered.delivered || {};
    const pipelineSummary = salesAndDelivered.pipeline || {};
    const inventoryTotals = financialsPayload?.inventory_analytics?.totals || {};
    const statusCounts = ordersPayload.statusCounts || {};
    const returnCounts = returnsPayload.counts || {};

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();

    const isActiveOrder = (o) => !['cancelled', 'returned'].includes(String(o.order_status || '').toLowerCase());

    const activeOrders = allOrders.filter(isActiveOrder);
    const getOrderTime = (o) => new Date(o.created_at || o.createdAt || 0).getTime();
    const getOrderTotal = (o) => Number(o.total_amount || 0);

    const todayOrders = activeOrders.filter((o) => getOrderTime(o) >= startOfToday);
    const yesterdayOrders = activeOrders.filter((o) => {
      const t = getOrderTime(o);
      return t >= startOfYesterday && t < startOfToday;
    });

    const todayConfirmedCount = todayOrders.filter(
      (o) => String(o.order_status || '').toLowerCase() !== 'new'
    ).length;

    const todayRevenue = todayOrders.reduce((acc, o) => acc + getOrderTotal(o), 0);
    const yesterdayRevenue = yesterdayOrders.reduce((acc, o) => acc + getOrderTotal(o), 0);

    let todayRevenueDelta = '0%';
    if (yesterdayRevenue > 0) {
      const pct = ((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100;
      todayRevenueDelta = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
    } else if (todayRevenue > 0) {
      todayRevenueDelta = '+100%';
    }

    const ordersDiff = todayOrders.length - yesterdayOrders.length;
    const todayOrdersDeltaLabel = isRtl
      ? `${ordersDiff >= 0 ? '+' : ''}${ordersDiff} ${Math.abs(ordersDiff) === 1 ? 'طلب' : 'طلبات'}`
      : `${ordersDiff >= 0 ? '+' : ''}${ordersDiff} vs yesterday`;

    const pendingFulfillment =
      Number(pipelineSummary.processing_count ?? statusCounts.processing ?? 0) +
      Number(pipelineSummary.shipped_count ?? statusCounts.shipped ?? 0);

    const deliveredAov = Number(deliveredSummary.average_order_value || 0);
    const activeAov = activeOrders.length > 0
      ? activeOrders.reduce((acc, o) => acc + getOrderTotal(o), 0) / activeOrders.length
      : 0;
    const avgOrderValue = deliveredAov > 0 ? deliveredAov : activeAov;

    const todayAov = todayOrders.length > 0 ? todayRevenue / todayOrders.length : 0;
    let aovDelta = '0%';
    if (avgOrderValue > 0 && todayAov > 0) {
      const pct = ((todayAov - avgOrderValue) / avgOrderValue) * 100;
      aovDelta = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
    }

    const thisMonthOrders = activeOrders.filter((o) => getOrderTime(o) >= startOfThisMonth);
    const lastMonthOrders = activeOrders.filter((o) => {
      const t = getOrderTime(o);
      return t >= startOfLastMonth && t < startOfThisMonth;
    });

    const thisMonthRevenue = thisMonthOrders.reduce((acc, o) => acc + getOrderTotal(o), 0);
    const lastMonthRevenue = lastMonthOrders.reduce((acc, o) => acc + getOrderTotal(o), 0);

    let monthSalesDelta = '0%';
    let monthSalesDirection = 'neutral';
    if (lastMonthRevenue > 0) {
      const pct = ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100;
      monthSalesDelta = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
      monthSalesDirection = pct > 0 ? 'up' : pct < 0 ? 'down' : 'neutral';
    } else if (thisMonthRevenue > 0) {
      monthSalesDelta = '+100%';
      monthSalesDirection = 'up';
    }

    const totalSalesValue = Number(deliveredSummary.gross_collected || 0) > 0
      ? Number(deliveredSummary.gross_collected)
      : activeOrders.reduce((acc, o) => acc + getOrderTotal(o), 0);

    const totalOrdersCount = Number(statusCounts.all ?? allOrders.length ?? 0);

    let monthOrdersDelta = '0%';
    let monthOrdersDirection = 'neutral';
    if (lastMonthOrders.length > 0) {
      const pct = ((thisMonthOrders.length - lastMonthOrders.length) / lastMonthOrders.length) * 100;
      monthOrdersDelta = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
      monthOrdersDirection = pct > 0 ? 'up' : pct < 0 ? 'down' : 'neutral';
    } else if (thisMonthOrders.length > 0) {
      monthOrdersDelta = `+${thisMonthOrders.length}`;
      monthOrdersDirection = 'up';
    }

    const lowStockCount = Number(inventoryTotals.low_stock_count || 0);
    const outOfStockCount = Number(inventoryTotals.out_of_stock_count || 0);
    const stockAlertTotal = lowStockCount + outOfStockCount;

    const totalRmaCount = Number(returnCounts.all || 0);
    const pendingRmaCount =
      Number(returnCounts.requested || 0) +
      Number(returnCounts.approved || 0) +
      Number(returnCounts.received_in_warehouse || 0);

    return {
      todayRevenue,
      todayRevenueDelta,
      todayOrdersCount: todayOrders.length,
      todayOrdersDeltaLabel,
      todayConfirmedCount,
      pendingFulfillment,
      avgOrderValue,
      aovDelta,
      totalSalesValue,
      monthSalesDelta,
      monthSalesDirection,
      totalOrdersCount,
      monthOrdersDelta,
      monthOrdersDirection,
      stockAlertTotal,
      outOfStockCount,
      totalRmaCount,
      pendingRmaCount,
      newOrdersCount: Number(statusCounts.new || 0),
    };
  }, [financialsPayload, ordersPayload, returnsPayload, isRtl]);

  const recentOrders = useMemo(() => {
    const formatPaymentMethod = (method) => {
      const m = String(method || '').toUpperCase();
      if (m === 'COD') return isRtl ? 'الدفع عند الاستلام (COD)' : 'Cash on Delivery (COD)';
      if (m === 'INSTAPAY') return isRtl ? 'إنستاباي (InstaPay)' : 'InstaPay';
      if (m === 'VODAFONE_CASH') return isRtl ? 'فودافون كاش' : 'Vodafone Cash';
      if (m === 'CARD' || m === 'PAYMOB') return isRtl ? 'بطاقة بنكية' : 'Credit / Debit Card';
      return method || (isRtl ? 'غير محدد' : 'N/A');
    };

    const formatOrderDate = (rawDate) => {
      if (!rawDate) return '—';
      const d = new Date(rawDate);
      if (Number.isNaN(d.getTime())) return '—';
      return new Intl.DateTimeFormat(isRtl ? 'ar-EG' : 'en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(d);
    };

    return (ordersPayload.data || []).map((order) => ({
      rawId: order.id,
      id: order.order_number || `#${order.id}`,
      customerName: order.customer_name || (isRtl ? 'عميل' : 'Customer'),
      governorate: [order.governorate, order.city].filter(Boolean).join(' - ') || (isRtl ? 'غير محدد' : 'N/A'),
      totalAmount: `${Number(order.total_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`,
      paymentMethod: formatPaymentMethod(order.payment_method),
      status: order.order_status || 'new',
      date: formatOrderDate(order.created_at || order.createdAt),
    }));
  }, [ordersPayload.data, isRtl]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#f8fafc' }}>
        <p style={{ color: 'var(--main-color)', fontWeight: 800, fontSize: 18 }}>
          {isRtl ? 'جارٍ التحقق من الجلسة وتحميل لوحة الإدارة...' : 'Verifying session & loading dashboard...'}
        </p>
      </div>
    );
  }

  const orderColumns = [
    {
      key: 'id',
      label: isRtl ? 'رقم الطلب' : 'Order ID',
      render: (val) => <strong style={{ color: 'var(--main-color)', fontWeight: 800 }}>{val}</strong>
    },
    {
      key: 'customerName',
      label: isRtl ? 'اسم العميل' : 'Customer',
      render: (val) => <span>{val}</span>
    },
    {
      key: 'governorate',
      label: isRtl ? 'المحافظة / العنوان' : 'Location'
    },
    {
      key: 'totalAmount',
      label: isRtl ? 'القيمة الإجمالية' : 'Total',
      render: (val) => <span style={{ fontWeight: 800 }}>{val}</span>
    },
    {
      key: 'status',
      label: isRtl ? 'حالة الطلب' : 'Status',
      render: (status) => <AdminStatusBadge status={status} lang={lang} />
    },
    {
      key: 'date',
      label: isRtl ? 'تاريخ الإنشاء' : 'Date'
    },
    {
      key: 'actions',
      label: isRtl ? 'الإجراءات' : 'Actions',
      render: (_, row) => (
        <button
          type="button"
          onClick={() => setSelectedOrder(row)}
          style={{
            background: 'rgba(0, 87, 194, 0.08)',
            border: '1px solid rgba(0, 87, 194, 0.2)',
            color: 'var(--main-color)',
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: 800,
            cursor: 'pointer'
          }}
        >
          {isRtl ? 'عرض التفاصيل' : 'View Details'}
        </button>
      )
    }
  ];

  const todayFormatted = isRtl
    ? new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
    : new Intl.DateTimeFormat('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

  return (
    <div className="admin-portal-container" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* 1. Modular Admin Sidebar */}
      <AdminSidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        lang={lang}
      />

      {/* Main Column */}
      <div className="admin-main-wrapper">
        {/* 2. Modular Admin Header */}
        <AdminHeader
          adminUser={adminUser}
          lang={lang}
          onToggleLanguage={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          isSidebarCollapsed={sidebarCollapsed}
          notificationCount={metrics.newOrdersCount + metrics.pendingRmaCount + metrics.stockAlertTotal}
        />

        {/* Dashboard Body */}
        <main className="admin-dashboard-body">
          {/* Welcome Banner with Today's Live Pulse */}
          <div className="admin-welcome-banner">
            <div className="banner-top-row">
              <div className="banner-greeting-box">
                <div className="greeting-header-line">
                  <h1>
                    {isRtl
                      ? `أهلاً بك، ${adminUser?.name || 'Ahmed Sayed'}`
                      : `Welcome back, ${adminUser?.name || 'Ahmed Sayed'}`}{' '}
                    <FaHand style={{ color: '#f59e0b', fontSize: '20px', display: 'inline-block', transform: 'rotate(15deg)' }} />
                  </h1>
                  <span className="today-date-badge">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                      <line x1="16" y1="2" x2="16" y2="6"></line>
                      <line x1="8" y1="2" x2="8" y2="6"></line>
                      <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                    <span>{todayFormatted}</span>
                  </span>
                </div>
                <p>
                  {isRtl
                    ? 'نظرة لحظية على أداء المتجر والمستودع اليوم — تدفق الطلبات، المعاملات المالية، والمخزون المباشر.'
                    : 'Realtime snapshot of today’s store & warehouse performance — orders flow, revenue, and WMS fulfillment.'}
                </p>
              </div>

              <div className="banner-status-tag">
                <span className="pulse-dot"></span>
                <span>{isRtl ? 'الـ ERP متصل ونشط لحظياً' : 'ERP Realtime Sync Active'}</span>
              </div>
            </div>

            {/* Today's Data Metrics Grid */}
            <div className="banner-today-metrics-grid">
              <div className="today-metric-tile">
                <div className="tile-head">
                  <span className="tile-title">{isRtl ? 'مبيعات اليوم' : "Today's Revenue"}</span>
                  <div className="tile-icon-box">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <line x1="12" y1="1" x2="12" y2="23"></line>
                      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                    </svg>
                  </div>
                </div>
                <div className="tile-main-value">
                  {dataLoading ? '...' : `${Math.round(metrics.todayRevenue).toLocaleString('en-US')} EGP`}
                </div>
                <div className="tile-sub-note">
                  <span className="trend-indicator">{metrics.todayRevenueDelta}</span>
                  <span>{isRtl ? 'مقارنة بأمس' : 'vs yesterday'}</span>
                </div>
              </div>

              <div className="today-metric-tile">
                <div className="tile-head">
                  <span className="tile-title">{isRtl ? 'طلبات اليوم' : "Today's Orders"}</span>
                  <div className="tile-icon-box">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <circle cx="9" cy="21" r="1"></circle>
                      <circle cx="20" cy="21" r="1"></circle>
                      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                    </svg>
                  </div>
                </div>
                <div className="tile-main-value">
                  {dataLoading
                    ? '...'
                    : isRtl
                    ? `${metrics.todayOrdersCount.toLocaleString('en-US')} طلب`
                    : `${metrics.todayOrdersCount.toLocaleString('en-US')} Orders`}
                </div>
                <div className="tile-sub-note">
                  <span className="trend-indicator">{metrics.todayOrdersDeltaLabel}</span>
                  <span>
                    {isRtl
                      ? `منها ${metrics.todayConfirmedCount} مؤكد`
                      : `${metrics.todayConfirmedCount} confirmed`}
                  </span>
                </div>
              </div>

              <div className="today-metric-tile">
                <div className="tile-head">
                  <span className="tile-title">{isRtl ? 'قيد التجهيز والشحن' : 'Pending Fulfillment'}</span>
                  <div className="tile-icon-box">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                      <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                      <line x1="12" y1="22.08" x2="12" y2="12"></line>
                    </svg>
                  </div>
                </div>
                <div className="tile-main-value">
                  {dataLoading
                    ? '...'
                    : isRtl
                    ? `${metrics.pendingFulfillment.toLocaleString('en-US')} شحنة`
                    : `${metrics.pendingFulfillment.toLocaleString('en-US')} Shipments`}
                </div>
                <div className="tile-sub-note">
                  <span>{isRtl ? 'جاهزة للتسليم للمناديب' : 'Ready for courier dispatch'}</span>
                </div>
              </div>

              <div className="today-metric-tile">
                <div className="tile-head">
                  <span className="tile-title">{isRtl ? 'متوسط قيمة الطلب' : 'Avg Order Value'}</span>
                  <div className="tile-icon-box">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                    </svg>
                  </div>
                </div>
                <div className="tile-main-value">
                  {dataLoading ? '...' : `${Math.round(metrics.avgOrderValue).toLocaleString('en-US')} EGP`}
                </div>
                <div className="tile-sub-note">
                  <span className="trend-indicator">{metrics.aovDelta}</span>
                  <span>{isRtl ? 'مقارنة بالمتوسط العام' : 'vs overall average'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Modular KPI Stats Cards */}
          <div className="admin-kpi-grid">
            <AdminStatsCard
              title={isRtl ? 'إجمالي المبيعات' : 'Total Sales'}
              value={dataLoading ? '...' : `${Math.round(metrics.totalSalesValue).toLocaleString('en-US')} EGP`}
              trend={metrics.monthSalesDelta}
              trendDirection={metrics.monthSalesDirection}
              trendLabel={isRtl ? 'مقارنة بالشهر الماضي' : 'vs last month'}
              colorScheme="primary"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="1" x2="12" y2="23"></line>
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                </svg>
              }
            />

            <AdminStatsCard
              title={isRtl ? 'الطلبات المسجلة' : 'Total Orders'}
              value={dataLoading ? '...' : metrics.totalOrdersCount.toLocaleString('en-US')}
              trend={metrics.monthOrdersDelta}
              trendDirection={metrics.monthOrdersDirection}
              trendLabel={isRtl ? `${metrics.todayOrdersCount} طلب اليوم` : `${metrics.todayOrdersCount} orders today`}
              colorScheme="success"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <path d="M16 10a4 4 0 0 1-8 0"></path>
                </svg>
              }
            />

            <AdminStatsCard
              title={isRtl ? 'منتجات أوشكت على النفاد' : 'Low Stock Items'}
              value={
                dataLoading
                  ? '...'
                  : isRtl
                  ? `${metrics.stockAlertTotal.toLocaleString('en-US')} منتج`
                  : `${metrics.stockAlertTotal.toLocaleString('en-US')} Items`
              }
              trend={isRtl ? `${metrics.outOfStockCount} نفذ` : `${metrics.outOfStockCount} out`}
              trendDirection={metrics.stockAlertTotal > 0 ? 'down' : 'neutral'}
              trendLabel={isRtl ? 'تنبيه مخزون WMS' : 'WMS low stock alert'}
              colorScheme="warning"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
              }
            />

            <AdminStatsCard
              title={isRtl ? 'طلبات الاسترجاع (RMA)' : 'Return Requests'}
              value={
                dataLoading
                  ? '...'
                  : isRtl
                  ? `${metrics.totalRmaCount.toLocaleString('en-US')} طلب`
                  : `${metrics.totalRmaCount.toLocaleString('en-US')} Requests`
              }
              trend={isRtl ? `${metrics.pendingRmaCount} نشط` : `${metrics.pendingRmaCount} active`}
              trendDirection={metrics.pendingRmaCount > 0 ? 'up' : 'neutral'}
              trendLabel={isRtl ? 'تحت الفحص والمراجعة' : 'Under inspection'}
              colorScheme="purple"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="1 4 1 10 7 10"></polyline>
                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                </svg>
              }
            />
          </div>

          {/* Quick ERP Actions */}
          <section>
            <div className="admin-section-heading">
              <h3>{isRtl ? 'الإجراءات السريعة في النظام' : 'Quick Actions'}</h3>
              <span>{isRtl ? 'وصول مباشر لعمليات ERP' : 'Direct access to ERP functions'}</span>
            </div>

            <div className="admin-actions-grid">
              <Link href="/admin/products/add" className="action-tile-btn">
                <div className="tile-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                  </svg>
                </div>
                <span>{isRtl ? 'إضافة منتج جديد' : 'Add Product'}</span>
              </Link>

              <Link href="/admin/categories/add" className="action-tile-btn">
                <div className="tile-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <line x1="8" y1="6" x2="21" y2="6"></line>
                    <line x1="8" y1="12" x2="21" y2="12"></line>
                    <line x1="8" y1="18" x2="21" y2="18"></line>
                    <line x1="3" y1="6" x2="3.01" y2="6"></line>
                    <line x1="3" y1="12" x2="3.01" y2="12"></line>
                    <line x1="3" y1="18" x2="3.01" y2="18"></line>
                  </svg>
                </div>
                <span>{isRtl ? 'إضافة قسم جديد' : 'Add Category'}</span>
              </Link>

              <Link href="/admin/bundles/add" className="action-tile-btn">
                <div className="tile-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polyline points="21 8 21 21 3 21 3 8"></polyline>
                    <rect x="1" y="3" width="22" height="5"></rect>
                    <line x1="10" y1="12" x2="14" y2="12"></line>
                  </svg>
                </div>
                <span>{isRtl ? 'إنشاء باقة توفير' : 'New Bundle'}</span>
              </Link>

              <Link href="/admin/orders" className="action-tile-btn">
                <div className="tile-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                    <line x1="16" y1="13" x2="8" y2="13"></line>
                    <line x1="16" y1="17" x2="8" y2="17"></line>
                  </svg>
                </div>
                <span>{isRtl ? 'متابعة وإدارة الطلبات' : 'Manage Orders'}</span>
              </Link>

              <Link href="/admin/coupons" className="action-tile-btn">
                <div className="tile-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
                    <line x1="7" y1="7" x2="7.01" y2="7"></line>
                  </svg>
                </div>
                <span>{isRtl ? 'كوبونات الخصم' : 'Discount Coupons'}</span>
              </Link>

              <Link href="/admin/finance" className="action-tile-btn">
                <div className="tile-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <line x1="12" y1="1" x2="12" y2="23"></line>
                    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                  </svg>
                </div>
                <span>{isRtl ? 'الدفتر والتقارير المالية' : 'Financial Ledger'}</span>
              </Link>

              <Link href="/admin/guide" className="action-tile-btn">
                <div className="tile-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
                    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
                  </svg>
                </div>
                <span>{isRtl ? 'كتيّب تعليمات الاستخدام' : 'Admin Usage Guide'}</span>
              </Link>
            </div>
          </section>

          {/* 4. Modular Admin Data Table */}
          <section>
            <AdminDataTable
              title={isRtl ? 'أحدث طلبات المتجر والمستودع' : 'Recent Store & Warehouse Orders'}
              columns={orderColumns}
              data={recentOrders}
              searchPlaceholder={isRtl ? 'بحث برقم الطلب، اسم العميل أو المحافظة...' : 'Search by ID, customer or city...'}
              searchKeys={['id', 'customerName', 'governorate', 'status']}
              lang={lang}
              itemsPerPage={5}
              primaryAction={{
                label: isRtl ? 'تصدير الطلبات (Excel)' : 'Export Orders',
                icon: (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="7 10 12 15 17 10"></polyline>
                    <line x1="12" y1="15" x2="12" y2="3"></line>
                  </svg>
                ),
                onClick: () => {
                  toast.info(
                    isRtl
                      ? 'جارٍ توجيهك إلى صفحة إدارة الطلبات الكاملة...'
                      : 'Redirecting to full Orders management...'
                  );
                  router.push('/admin/orders');
                }
              }}
            />
          </section>
        </main>
      </div>

      {/* 5. Modular Admin Modal for Order Details */}
      <AdminModal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={isRtl ? `تفاصيل الطلب: ${selectedOrder?.id}` : `Order Details: ${selectedOrder?.id}`}
        footer={
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {selectedOrder?.rawId && (
              <Link
                href={`/admin/orders/${selectedOrder.rawId}`}
                style={{
                  padding: '8px 18px',
                  borderRadius: '8px',
                  background: 'var(--bg-main, #f1f5f9)',
                  color: 'var(--main-color)',
                  border: '1px solid var(--main-color)',
                  fontWeight: 800,
                  textDecoration: 'none',
                  fontSize: '14px',
                }}
              >
                {isRtl ? 'إدارة الطلب الكاملة' : 'Open Full Order'}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              style={{
                padding: '8px 20px',
                borderRadius: '8px',
                background: 'var(--main-color)',
                color: '#fff',
                border: 'none',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {isRtl ? 'إغلاق' : 'Close'}
            </button>
          </div>
        }
      >
        {selectedOrder && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--sec-color)', paddingBottom: '10px' }}>
              <span>{isRtl ? 'اسم العميل:' : 'Customer Name:'}</span>
              <strong>{selectedOrder.customerName}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--sec-color)', paddingBottom: '10px' }}>
              <span>{isRtl ? 'العنوان / المحافظة:' : 'Location:'}</span>
              <strong>{selectedOrder.governorate}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--sec-color)', paddingBottom: '10px' }}>
              <span>{isRtl ? 'طريقة الدفع:' : 'Payment Method:'}</span>
              <strong>{selectedOrder.paymentMethod}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--sec-color)', paddingBottom: '10px' }}>
              <span>{isRtl ? 'حالة الطلب:' : 'Order Status:'}</span>
              <AdminStatusBadge status={selectedOrder.status} lang={lang} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '4px' }}>
              <span>{isRtl ? 'المبلغ الإجمالي:' : 'Total Amount:'}</span>
              <strong style={{ fontSize: '18px', color: 'var(--main-color)' }}>{selectedOrder.totalAmount}</strong>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
