'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  AdminSidebar,
  AdminHeader,
  useToast,
} from '@/src/components/adminComponents';
import {
  FaChartLine,
  FaChartPie,
  FaSackDollar,
  FaCoins,
  FaBoxesStacked,
  FaTruckFast,
  FaCircleCheck,
  FaArrowTrendUp,
  FaArrowTrendDown,
  FaPercent,
  FaDownload,
  FaArrowsRotate,
  FaMagnifyingGlass,
  FaPenToSquare,
  FaXmark,
  FaCheck,
  FaCalendarDays,
  FaLayerGroup,
  FaCrown,
  FaLocationDot,
  FaCreditCard,
  FaTicket,
  FaStar,
  FaEnvelopeOpenText,
  FaWrench,
  FaCube,
  FaTriangleExclamation,
  FaArrowUpRightFromSquare,
} from 'react-icons/fa6';
import { getApiHost } from '@/src/utils/apiConfig';
import './Finance.scss';

function FinanceLedgerContent() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const toast = useToast();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [lang, setLang] = useState('ar');
  const isRtl = lang === 'ar';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [analytics, setAnalytics] = useState(null);

  // Global Time Filter & Section Focus
  const [timeFilter, setTimeFilter] = useState('all'); // 'all' | 'today' | '7days' | '30days' | 'month' | 'year' | 'custom'
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [activeSectionTab, setActiveSectionTab] = useState('overview'); // 'overview' | 'inventory' | 'sales' | 'site_stats'

  // Section 1: Product Inventory Financial Table Controls
  const [prodSearch, setProdSearch] = useState('');
  const [prodCategoryFilter, setProdCategoryFilter] = useState('all');
  const [prodStockFilter, setProdStockFilter] = useState('all'); // 'all' | 'in_stock' | 'low' | 'out' | 'missing_cost'
  const [prodSortBy, setProdSortBy] = useState('expected_profit_desc');
  const [prodPage, setProdPage] = useState(1);
  const PROD_PAGE_SIZE = 12;

  // Quick Cost/Price Edit Modal
  const [editingProduct, setEditingProduct] = useState(null);
  const [costForm, setCostForm] = useState({
    cost_price: '',
    original_price: '',
    sale_price: '',
  });
  const [savingCost, setSavingCost] = useState(false);

  // Section 2: Orders Sales Table Filter
  const [ordersTabFilter, setOrdersTabFilter] = useState('delivered'); // 'delivered' | 'pipeline' | 'exceptions' | 'all'
  const [orderSearch, setOrderSearch] = useState('');

  // Auth Token Helper with expiry validation & automatic refresh
  const getValidToken = async (forceRefresh = false) => {
    if (typeof window === 'undefined') return '';

    const isJwtValid = (tokenStr) => {
      if (!tokenStr || tokenStr === 'undefined' || tokenStr === 'null') return false;
      const parts = String(tokenStr).split('.');
      if (parts.length !== 3) return false;
      try {
        const payload = JSON.parse(window.atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
        return !payload.exp || payload.exp * 1000 > Date.now() + 10000;
      } catch {
        return false;
      }
    };

    if (!forceRefresh) {
      const stored =
        localStorage.getItem('trendline_admin_token') ||
        localStorage.getItem('admin_token') ||
        '';
      if (isJwtValid(stored)) return stored;
      if (stored) {
        localStorage.removeItem('trendline_admin_token');
        localStorage.removeItem('admin_token');
      }
    } else {
      localStorage.removeItem('trendline_admin_token');
      localStorage.removeItem('admin_token');
    }

    try {
      const res = await fetch('/api/auth/token', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data?.token && isJwtValid(data.token)) {
          localStorage.setItem('trendline_admin_token', data.token);
          return data.token;
        }
      }
    } catch (e) {}

    return '';
  };

  const authedFetch = async (url, options = {}) => {
    let token = await getValidToken(false);
    let res = await fetch(url, {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (res.status === 401) {
      token = await getValidToken(true);
      res = await fetch(url, {
        ...options,
        credentials: 'include',
        headers: {
          ...(options.headers || {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    }

    if (res.status === 401) {
      toast?.error?.(isRtl ? 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً' : 'Session expired, please log in');
      router.push('/admin/login');
    }

    return res;
  };

  // Fetch Financial Analytics
  const fetchAnalytics = async (isSilent = false) => {
    if (isSilent) setRefreshing(true);
    else setLoading(true);

    try {
      const apiHost = getApiHost();
      const params = new URLSearchParams();
      params.set('time_filter', timeFilter);
      if (timeFilter === 'custom') {
        if (customStart) params.set('start_date', customStart);
        if (customEnd) params.set('end_date', customEnd);
      }

      const res = await authedFetch(`${apiHost}/api/v1/erp/financials/analytics?${params.toString()}`, {
        cache: 'no-store',
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setAnalytics(json);
          // If there are 0 delivered orders right now, auto-select 'all' on initial load so table shows active orders cleanly while keeping delivered tabs explicit
          if (!isSilent && (json.sales_and_delivered?.delivered?.orders_count || 0) === 0 && (json.sales_and_delivered?.orders?.length || 0) > 0) {
            setOrdersTabFilter('all');
          }
        }
      } else if (res.status !== 401) {
        toast?.error?.(isRtl ? 'تعذر تحميل بيانات الدفتر المالي' : 'Failed to load financial analytics');
      }
    } catch (err) {
      console.error('Financial fetch error:', err);
      toast?.error?.(isRtl ? 'حدث خطأ في الاتصال بالخادم' : 'Connection error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (status === 'loading') return;
    fetchAnalytics();
  }, [status, timeFilter, customStart, customEnd]);

  // Save Quick Product Cost Update
  const handleSaveProductCost = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingCost(true);
    try {
      const apiHost = getApiHost();
      const res = await authedFetch(
        `${apiHost}/api/v1/erp/financials/product-cost/${encodeURIComponent(editingProduct.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cost_price: Number(costForm.cost_price || 0),
            original_price: Number(costForm.original_price || editingProduct.original_price),
            sale_price: costForm.sale_price === '' ? null : Number(costForm.sale_price),
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        toast?.success?.(json.message || (isRtl ? 'تم تحديث التكلفة وإعادة حساب الأرباح' : 'Cost updated'));
        setEditingProduct(null);
        fetchAnalytics(true);
      } else {
        toast?.error?.(json.message || (isRtl ? 'تعذر حفظ التكلفة' : 'Failed to update cost'));
      }
    } catch (err) {
      toast?.error?.(isRtl ? 'خطأ أثناء حفظ التكلفة' : 'Error updating cost');
    } finally {
      setSavingCost(false);
    }
  };

  // Format Currency Helper
  const fmtMoney = (val) => {
    const num = Number(val || 0);
    return `${num.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${isRtl ? 'ج.م' : 'EGP'}`;
  };

  const fmtNum = (val) => Number(val || 0).toLocaleString('en-US');

  // Filtered & Sorted Products for Section 1
  const filteredProducts = useMemo(() => {
    const list = analytics?.inventory_analytics?.products || [];
    const q = prodSearch.trim().toLowerCase();

    const filtered = list.filter((p) => {
      if (q) {
        const matchName =
          (p.name_ar || '').toLowerCase().includes(q) ||
          (p.name_en || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q);
        if (!matchName) return false;
      }
      if (prodCategoryFilter !== 'all' && String(p.category_id) !== String(prodCategoryFilter)) {
        return false;
      }
      if (prodStockFilter === 'in_stock' && p.stock_quantity <= 0) return false;
      if (prodStockFilter === 'low' && (p.stock_quantity <= 0 || p.stock_quantity > p.low_stock_threshold)) {
        return false;
      }
      if (prodStockFilter === 'out' && p.stock_quantity > 0) return false;
      if (prodStockFilter === 'missing_cost' && p.cost_price > 0) return false;
      return true;
    });

    filtered.sort((a, b) => {
      switch (prodSortBy) {
        case 'expected_profit_desc':
          return b.total_expected_profit - a.total_expected_profit;
        case 'stock_cost_desc':
          return b.total_stock_cost - a.total_stock_cost;
        case 'expected_rev_desc':
          return b.total_expected_revenue - a.total_expected_revenue;
        case 'margin_desc':
          return b.unit_margin_pct - a.unit_margin_pct;
        case 'stock_qty_desc':
          return b.stock_quantity - a.stock_quantity;
        case 'sold_desc':
          return b.delivered_qty_sold - a.delivered_qty_sold || b.pipeline_qty - a.pipeline_qty;
        default:
          return 0;
      }
    });

    return filtered;
  }, [analytics, prodSearch, prodCategoryFilter, prodStockFilter, prodSortBy]);

  useEffect(() => {
    setProdPage(1);
  }, [prodSearch, prodCategoryFilter, prodStockFilter, prodSortBy]);

  const paginatedProducts = useMemo(() => {
    const start = (prodPage - 1) * PROD_PAGE_SIZE;
    return filteredProducts.slice(start, start + PROD_PAGE_SIZE);
  }, [filteredProducts, prodPage]);

  const totalProdPages = Math.max(1, Math.ceil(filteredProducts.length / PROD_PAGE_SIZE));

  const filteredProductsTotals = useMemo(() => {
    return filteredProducts.reduce(
      (acc, p) => {
        acc.units += Number(p.stock_quantity || 0);
        acc.cost += Number(p.total_stock_cost || 0);
        acc.rev += Number(p.total_expected_revenue || 0);
        acc.profit += Number(p.total_expected_profit || 0);
        return acc;
      },
      { units: 0, cost: 0, rev: 0, profit: 0 }
    );
  }, [filteredProducts]);

  // Filtered Orders for Section 2
  const filteredSalesOrders = useMemo(() => {
    const list = analytics?.sales_and_delivered?.orders || [];
    const q = orderSearch.trim().toLowerCase();

    return list.filter((ord) => {
      const st = ord.order_status;
      if (ordersTabFilter === 'delivered' && st !== 'delivered') return false;
      if (ordersTabFilter === 'pipeline' && !['new', 'confirmed', 'processing', 'shipped'].includes(st)) {
        return false;
      }
      if (
        ordersTabFilter === 'exceptions' &&
        ![
          'cancelled',
          'returned_to_warehouse',
          'return_requested',
          'return_approved',
          'return_received',
          'refunded',
          'delivery_failed',
        ].includes(st)
      ) {
        return false;
      }

      if (q) {
        return (
          String(ord.order_number || '').toLowerCase().includes(q) ||
          String(ord.customer_name || '').toLowerCase().includes(q) ||
          String(ord.customer_phone || '').toLowerCase().includes(q) ||
          String(ord.governorate || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [analytics, ordersTabFilter, orderSearch]);

  // Export Comprehensive Financial CSV
  const handleExportFinancialCSV = (mode = 'products') => {
    if (!analytics) return;
    let headers = [];
    let rows = [];
    let filename = '';

    if (mode === 'products') {
      headers = [
        'كود SKU',
        'اسم المنتج',
        'القسم',
        'الكمية بالمخزن',
        'متاح للبيع',
        'محجوز',
        'تكلفة الوحدة (ج.م)',
        'سعر البيع الفعلي (ج.م)',
        'ربح الوحدة (ج.م)',
        'هامش الربح %',
        'إجمالي تكلفة المخزن (ج.م)',
        'إجمالي البيع المتوقع (ج.م)',
        'صافي الربح المتوقع (ج.م)',
        'الكمية المباعة والمسلمة',
        'الربح المحقق فعلياً (ج.م)',
      ];
      rows = filteredProducts.map((p) => [
        p.sku,
        `"${(p.name_ar || '').replace(/"/g, '""')}"`,
        `"${(p.category_name || '').replace(/"/g, '""')}"`,
        p.stock_quantity,
        p.available_quantity,
        p.reserved_quantity,
        p.cost_price,
        p.selling_price,
        p.unit_profit,
        `${p.unit_margin_pct}%`,
        p.total_stock_cost,
        p.total_expected_revenue,
        p.total_expected_profit,
        p.delivered_qty_sold,
        p.delivered_profit,
      ]);
      filename = `trendline_inventory_expected_profit_${new Date().toISOString().slice(0, 10)}.csv`;
    } else {
      headers = [
        'كود الطلب',
        'العميل',
        'الهاتف',
        'المحافظة',
        'الحالة',
        'وسيلة الدفع',
        'عدد القطع',
        'قيمة المنتجات',
        'الخصم',
        'صافي المبيعات',
        'الشحن',
        'الإجمالي المحصل',
        'تكلفة البضاعة COGS',
        'صافي الربح',
        'هامش الربح %',
        'التاريخ',
      ];
      rows = filteredSalesOrders.map((o) => [
        o.order_number,
        `"${(o.customer_name || '').replace(/"/g, '""')}"`,
        o.customer_phone,
        `"${(o.governorate || '').replace(/"/g, '""')}"`,
        o.order_status,
        o.payment_method,
        o.units_count,
        o.subtotal,
        o.discount_amount,
        o.net_product_sales,
        o.shipping_fee,
        o.total_amount,
        o.computed_cogs,
        o.net_profit,
        `${o.profit_margin_pct}%`,
        o.created_at ? new Date(o.created_at).toISOString().slice(0, 10) : '',
      ]);
      filename = `trendline_sales_and_profits_${new Date().toISOString().slice(0, 10)}.csv`;
    }

    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast?.success?.(isRtl ? 'تم تصدير التقرير المالي بصيغة Excel / CSV بنجاح' : 'CSV Report exported');
  };

  const getOrderStatusMeta = (st) => {
    switch (st) {
      case 'delivered':
        return { label: isRtl ? 'تم التسليم' : 'Delivered', cls: 'st-delivered' };
      case 'shipped':
        return { label: isRtl ? 'تم الشحن' : 'Shipped', cls: 'st-shipped' };
      case 'processing':
        return { label: isRtl ? 'قيد التنفيذ' : 'Processing', cls: 'st-processing' };
      case 'confirmed':
        return { label: isRtl ? 'معلق / مؤكد' : 'Confirmed', cls: 'st-confirmed' };
      case 'new':
        return { label: isRtl ? 'طلب جديد' : 'New', cls: 'st-new' };
      case 'cancelled':
        return { label: isRtl ? 'ملغي' : 'Cancelled', cls: 'st-cancelled' };
      default:
        return { label: isRtl ? 'مرتجع' : 'Returned', cls: 'st-returned' };
    }
  };

  const getPaymentLabel = (pm) => {
    switch (pm) {
      case 'instapay':
        return 'InstaPay';
      case 'wallet':
        return isRtl ? 'محفظة إلكترونية' : 'E-Wallet';
      case 'credit_card':
        return isRtl ? 'بطاقة بنكية' : 'Card';
      case 'bank_installment':
        return isRtl ? 'تقسيط بنكي' : 'Installment';
      default:
        return isRtl ? 'عند الاستلام' : 'COD';
    }
  };

  const invTotals = analytics?.inventory_analytics?.totals || {};
  const categoryValuation = analytics?.inventory_analytics?.by_category || [];
  const deliveredData = analytics?.sales_and_delivered?.delivered || {};
  const pipelineData = analytics?.sales_and_delivered?.pipeline || {};
  const exceptionsData = analytics?.sales_and_delivered?.exceptions || {};
  const timelineSeries = analytics?.sales_and_delivered?.timeline_series || [];
  const topProducts = analytics?.sales_and_delivered?.top_products || [];
  const siteStats = analytics?.site_statistics || {};
  const ordersOverview = siteStats.orders_overview || {};
  const catalogPulse = siteStats.catalog_pulse || {};

  const costRatioPct =
    invTotals.total_expected_revenue > 0
      ? Math.min(100, Math.round((invTotals.total_inventory_cost / invTotals.total_expected_revenue) * 100))
      : 0;
  const profitRatioPct = Math.max(0, 100 - costRatioPct);

  const maxTimelineVal = useMemo(() => {
    if (!timelineSeries.length) return 1;
    return Math.max(
      1,
      ...timelineSeries.map((d) => Math.max(d.delivered_sales || 0, d.pipeline_sales || 0, d.delivered_profit || 0))
    );
  }, [timelineSeries]);

  return (
    <div className={`admin-page-container ${isRtl ? 'dir-rtl' : 'dir-ltr'}`}>
      <AdminSidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        lang={lang}
      />

      <div className={`admin-main-wrapper ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <AdminHeader
          lang={lang}
          onToggleLanguage={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          isSidebarCollapsed={sidebarCollapsed}
          title={isRtl ? 'الدفتر المالي والإحصائيات الشاملة' : 'Financial Ledger & Store Analytics'}
        />

        <main className="tl-finance-ledger-page">
          {/* =================================================================
              EXECUTIVE VAULT HEADER & GLOBAL CONTROLS
             ================================================================= */}
          <section className="finance-vault-hero">
            <div className="vault-hero-top">
              <div className="vault-title-block">
                <span className="vault-eyebrow">
                  <FaChartLine size={12} />
                  <span>
                    {isRtl
                      ? 'مركز الذكاء المالي وتقييم المخزون والمبيعات الحية'
                      : 'Real-Time Financial Intelligence & Inventory Valuation'}
                  </span>
                </span>
                <h1>
                  {isRtl
                    ? 'الدفتر المالي وتفاصيل الأرباح وإحصائيات المتجر'
                    : 'Financial Ledger, Profit Analytics & Store Telemetry'}
                </h1>
                <p>
                  {isRtl
                    ? 'تحليل لحظي لتكلفة البضاعة الحالية في المخزن، العوائد والأرباح الصافية المتوقعة، والمبيعات الفعلية للطلبات المسلّمة.'
                    : 'Live audit of warehouse inventory capital, projected product profits, realized delivered order margins, and full store metrics.'}
                </p>
              </div>

              <div className="vault-actions-cluster">
                <button
                  type="button"
                  className={`btn-vault-refresh ${refreshing ? 'spinning' : ''}`}
                  onClick={() => fetchAnalytics(true)}
                  disabled={refreshing || loading}
                >
                  <FaArrowsRotate size={13} />
                  <span>{isRtl ? 'تحديث البيانات' : 'Refresh'}</span>
                </button>

                <button
                  type="button"
                  className="btn-vault-export"
                  onClick={() => handleExportFinancialCSV('products')}
                  disabled={loading}
                >
                  <FaDownload size={13} />
                  <span>{isRtl ? 'تصدير جرد وأرباح المخزون' : 'Export Inventory CSV'}</span>
                </button>

                <button
                  type="button"
                  className="btn-vault-export secondary"
                  onClick={() => handleExportFinancialCSV('orders')}
                  disabled={loading}
                >
                  <FaDownload size={13} />
                  <span>{isRtl ? 'تصدير سجل المبيعات' : 'Export Sales CSV'}</span>
                </button>
              </div>
            </div>

            {/* Time Range Filter + View Mode Tabs */}
            <div className="vault-controls-strip">
              <div className="time-range-pills">
                <span className="time-label">
                  <FaCalendarDays size={13} />
                  <span>{isRtl ? 'نطاق المبيعات:' : 'Sales Period:'}</span>
                </span>
                {[
                  { id: 'all', ar: 'كل الأوقات', en: 'All Time' },
                  { id: 'today', ar: 'اليوم', en: 'Today' },
                  { id: '7days', ar: 'آخر 7 أيام', en: '7 Days' },
                  { id: '30days', ar: 'آخر 30 يوم', en: '30 Days' },
                  { id: 'month', ar: 'هذا الشهر', en: 'This Month' },
                  { id: 'year', ar: 'هذا العام', en: 'This Year' },
                  { id: 'custom', ar: 'مخصص', en: 'Custom' },
                ].map((tf) => (
                  <button
                    key={tf.id}
                    type="button"
                    className={`tf-pill ${timeFilter === tf.id ? 'active' : ''}`}
                    onClick={() => setTimeFilter(tf.id)}
                  >
                    {isRtl ? tf.ar : tf.en}
                  </button>
                ))}

                {timeFilter === 'custom' && (
                  <div className="custom-date-pair">
                    <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
                    <span>—</span>
                    <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
                  </div>
                )}
              </div>

              <div className="section-focus-tabs">
                {[
                  { id: 'overview', ar: 'عرض شامل موحد', en: 'Unified View' },
                  { id: 'inventory', ar: 'تحليل المخزون والأرباح المتوقعة', en: 'Inventory & Projected Profit' },
                  { id: 'sales', ar: 'المبيعات والطلبات المسلّمة', en: 'Delivered Sales & Profits' },
                  { id: 'site_stats', ar: 'إحصائيات الموقع التفصيلية', en: 'Store Statistics' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`sec-tab ${activeSectionTab === tab.id ? 'active' : ''}`}
                    onClick={() => setActiveSectionTab(tab.id)}
                  >
                    {isRtl ? tab.ar : tab.en}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {loading ? (
            <div className="finance-loading-box">
              <div className="fin-spinner" />
              <p>{isRtl ? 'جاري احتساب تكاليف المخزون والأرباح المتوقعة والمبيعات...' : 'Calculating financial metrics...'}</p>
            </div>
          ) : (
            <>
              {/* =================================================================
                  6 EXECUTIVE FINANCIAL KPI CARDS
                 ================================================================= */}
              <section className="finance-kpi-grid">
                {/* 1. Current Inventory Capital Cost */}
                <div className="fin-kpi-card tone-slate">
                  <div className="kpi-head">
                    <span className="kpi-icon">
                      <FaBoxesStacked size={18} />
                    </span>
                    <span className="kpi-tag">
                      {fmtNum(invTotals.total_units_in_stock)} {isRtl ? 'قطعة بالمخزن' : 'Units'}
                    </span>
                  </div>
                  <span className="kpi-label">
                    {isRtl ? 'تكلفة المنتجات الحالية في المخزن' : 'Current Inventory Cost'}
                  </span>
                  <strong className="kpi-amount">{fmtMoney(invTotals.total_inventory_cost)}</strong>
                  <span className="kpi-foot">
                    {isRtl
                      ? `متاح للبيع: ${fmtMoney(invTotals.available_inventory_cost)} | محجوز: ${fmtMoney(
                          invTotals.reserved_inventory_cost
                        )}`
                      : `Available: ${fmtMoney(invTotals.available_inventory_cost)}`}
                  </span>
                </div>

                {/* 2. Expected Sales Revenue of Current Stock */}
                <div className="fin-kpi-card tone-blue">
                  <div className="kpi-head">
                    <span className="kpi-icon">
                      <FaCoins size={18} />
                    </span>
                    <span className="kpi-tag">
                      {fmtNum(invTotals.total_products_count)} {isRtl ? 'صنف مسجل' : 'SKUs'}
                    </span>
                  </div>
                  <span className="kpi-label">
                    {isRtl ? 'إجمالي البيع المتوقع للمخزون الحالي' : 'Projected Stock Revenue'}
                  </span>
                  <strong className="kpi-amount">{fmtMoney(invTotals.total_expected_revenue)}</strong>
                  <span className="kpi-foot">
                    {isRtl
                      ? 'بناءً على أسعار البيع والعروض الفعلية الحالية بالمتجر'
                      : 'Valued at active storefront selling prices'}
                  </span>
                </div>

                {/* 3. Expected Net Profit of Current Stock */}
                <div className="fin-kpi-card tone-emerald">
                  <div className="kpi-head">
                    <span className="kpi-icon">
                      <FaArrowTrendUp size={18} />
                    </span>
                    <span className="kpi-tag highlight-emerald">
                      {isRtl ? `هامش ${invTotals.expected_margin_pct}%` : `${invTotals.expected_margin_pct}% Margin`}
                    </span>
                  </div>
                  <span className="kpi-label">
                    {isRtl ? 'صافي الأرباح المتوقعة للمنتجات الحالية' : 'Expected Inventory Net Profit'}
                  </span>
                  <strong className="kpi-amount text-emerald">{fmtMoney(invTotals.total_expected_profit)}</strong>
                  <span className="kpi-foot">
                    {isRtl
                      ? `العائد على رأس مال البضاعة (ROI): +${invTotals.expected_roi_pct}%`
                      : `Return on Inventory Capital: +${invTotals.expected_roi_pct}%`}
                  </span>
                </div>

                {/* 4. Delivered Orders & Realized Sales */}
                <div className="fin-kpi-card tone-royal">
                  <div className="kpi-head">
                    <span className="kpi-icon">
                      <FaCircleCheck size={18} />
                    </span>
                    <span className="kpi-tag">
                      {fmtNum(deliveredData.orders_count)} {isRtl ? 'طلب مسلّم' : 'Delivered'}
                    </span>
                  </div>
                  <span className="kpi-label">
                    {isRtl ? 'مبيعات الطلبات المسلّمة بالفعل' : 'Delivered Sales Revenue'}
                  </span>
                  <strong className="kpi-amount">{fmtMoney(deliveredData.net_product_sales)}</strong>
                  <span className="kpi-foot">
                    {isRtl
                      ? `شامل الشحن المحصّل: ${fmtMoney(deliveredData.gross_collected)} (${fmtNum(
                          deliveredData.units_sold
                        )} قطعة مباعة)`
                      : `Gross collected w/ shipping: ${fmtMoney(deliveredData.gross_collected)}`}
                  </span>
                </div>

                {/* 5. Realized Net Profit from Delivered Orders */}
                <div className="fin-kpi-card tone-profit">
                  <div className="kpi-head">
                    <span className="kpi-icon">
                      <FaSackDollar size={18} />
                    </span>
                    <span className="kpi-tag highlight-emerald">
                      {isRtl ? `هامش ${deliveredData.profit_margin_pct || 0}%` : `${deliveredData.profit_margin_pct || 0}%`}
                    </span>
                  </div>
                  <span className="kpi-label">
                    {isRtl ? 'صافي الأرباح المحققة (الطلبات المسلّمة)' : 'Realized Profit (Delivered)'}
                  </span>
                  <strong className="kpi-amount text-emerald">{fmtMoney(deliveredData.realized_net_profit)}</strong>
                  <span className="kpi-foot">
                    {isRtl
                      ? `بعد خصم تكلفة البضاعة المباعة (${fmtMoney(deliveredData.total_cogs)})`
                      : `Net after COGS (${fmtMoney(deliveredData.total_cogs)})`}
                  </span>
                </div>

                {/* 6. Active Pipeline Sales & Pending Profit */}
                <div className="fin-kpi-card tone-cyan">
                  <div className="kpi-head">
                    <span className="kpi-icon">
                      <FaTruckFast size={18} />
                    </span>
                    <span className="kpi-tag">
                      {fmtNum(pipelineData.orders_count)} {isRtl ? 'طلب جارٍ' : 'In Progress'}
                    </span>
                  </div>
                  <span className="kpi-label">
                    {isRtl ? 'مبيعات وأرباح قيد التسليم والتحصيل' : 'Active Pipeline Revenue'}
                  </span>
                  <strong className="kpi-amount">{fmtMoney(pipelineData.expected_net_sales)}</strong>
                  <span className="kpi-foot">
                    {isRtl
                      ? `ربح منتظر عند التسليم: ${fmtMoney(pipelineData.expected_profit)}`
                      : `Expected profit upon delivery: ${fmtMoney(pipelineData.expected_profit)}`}
                  </span>
                </div>
              </section>

              {/* =================================================================
                  SECTION 1: INVENTORY VALUATION & PRODUCT EXPECTED PROFIT SUITE
                 ================================================================= */}
              {(activeSectionTab === 'overview' || activeSectionTab === 'inventory') && (
                <section className="fin-major-section">
                  <div className="section-banner-head">
                    <div className="sec-title-group">
                      <span className="sec-badge badge-blue">
                        <FaBoxesStacked size={14} />
                        <span>{isRtl ? 'القسم الأول' : 'Section 01'}</span>
                      </span>
                      <h2>
                        {isRtl
                          ? 'التحليل المالي للمنتجات وتكلفة المخزن والأرباح المتوقعة'
                          : 'Product Inventory Cost Valuation & Expected Profit Analysis'}
                      </h2>
                      <p>
                        {isRtl
                          ? 'تفصيل دقيق لرأس المال الفعلي للمنتجات الموجودة بالمخزن حالياً، سعر بيع كل قطعة، وصافي الربح المتوقع لكل منتج وقسم.'
                          : 'Granular valuation of current warehouse stock cost, unit selling prices, profit margins, and projected net profit per SKU.'}
                      </p>
                    </div>

                    {invTotals.missing_cost_count > 0 && (
                      <button
                        type="button"
                        className="missing-cost-alert"
                        onClick={() => setProdStockFilter('missing_cost')}
                      >
                        <FaTriangleExclamation size={14} />
                        <span>
                          {isRtl
                            ? `يوجد ${invTotals.missing_cost_count} منتج بتكلفة (0 ج.م) — اضغط لمراجعته وتحديده`
                            : `${invTotals.missing_cost_count} SKU missing cost price`}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Inventory Capital vs Expected Profit Visual Bar + Category Valuation */}
                  <div className="inv-valuation-split">
                    <div className="valuation-equation-card">
                      <h3>{isRtl ? 'معادلة تقييم المخزون الحالي والعائد المتوقع' : 'Warehouse Valuation Breakdown'}</h3>

                      <div className="valuation-stacked-bar">
                        <div className="bar-segment seg-cost" style={{ width: `${costRatioPct}%` }}>
                          <span>{costRatioPct}%</span>
                        </div>
                        <div className="bar-segment seg-profit" style={{ width: `${profitRatioPct}%` }}>
                          <span>{profitRatioPct}%</span>
                        </div>
                      </div>

                      <div className="valuation-legend-grid">
                        <div className="val-box">
                          <span className="dot dot-cost" />
                          <div>
                            <small>{isRtl ? 'إجمالي تكلفة الشراء بالمخزن' : 'Stock Capital Cost'}</small>
                            <strong>{fmtMoney(invTotals.total_inventory_cost)}</strong>
                          </div>
                        </div>

                        <div className="val-box">
                          <span className="dot dot-profit" />
                          <div>
                            <small>{isRtl ? 'صافي الربح المتوقع للمخزون' : 'Expected Net Profit'}</small>
                            <strong className="emerald">{fmtMoney(invTotals.total_expected_profit)}</strong>
                          </div>
                        </div>

                        <div className="val-box total-box">
                          <span className="dot dot-rev" />
                          <div>
                            <small>{isRtl ? 'القيمة البيعية الكلية للمخزون' : 'Total Retail Value'}</small>
                            <strong className="royal">{fmtMoney(invTotals.total_expected_revenue)}</strong>
                          </div>
                        </div>
                      </div>

                      <div className="stock-health-strip">
                        <div className="sh-pill">
                          <span>{isRtl ? 'وحدات متاحة فوراً:' : 'Available Units:'}</span>
                          <strong>{fmtNum(invTotals.available_units)}</strong>
                        </div>
                        <div className="sh-pill">
                          <span>{isRtl ? 'وحدات محجوزة لطلبات:' : 'Reserved Units:'}</span>
                          <strong>{fmtNum(invTotals.reserved_units)}</strong>
                        </div>
                        <div className="sh-pill warn">
                          <span>{isRtl ? 'أصناف منخفضة المخزون:' : 'Low Stock SKUs:'}</span>
                          <strong>{fmtNum(invTotals.low_stock_count)}</strong>
                        </div>
                        <div className="sh-pill danger">
                          <span>{isRtl ? 'أصناف نافدة:' : 'Out of Stock:'}</span>
                          <strong>{fmtNum(invTotals.out_of_stock_count)}</strong>
                        </div>
                      </div>
                    </div>

                    {/* Category Inventory Profit Distribution */}
                    <div className="category-valuation-card">
                      <div className="card-mini-head">
                        <h3>{isRtl ? 'توزيع تكلفة المخزون والأرباح المتوقعة حسب الأقسام' : 'Valuation by Category'}</h3>
                        <span>{categoryValuation.length} {isRtl ? 'قسم' : 'Categories'}</span>
                      </div>

                      <div className="cat-val-list">
                        {categoryValuation.slice(0, 6).map((cat) => (
                          <div key={cat.category_id} className="cat-val-row">
                            <div className="cat-row-top">
                              <div className="cat-name-meta">
                                <strong>{cat.category_name}</strong>
                                <span>
                                  ({cat.products_count} {isRtl ? 'منتج' : 'SKUs'} • {fmtNum(cat.stock_units)}{' '}
                                  {isRtl ? 'قطعة' : 'pcs'})
                                </span>
                              </div>
                              <div className="cat-numbers">
                                <span className="cat-cost">
                                  {isRtl ? 'التكلفة:' : 'Cost:'} {fmtMoney(cat.inventory_cost)}
                                </span>
                                <strong className="cat-profit">
                                  {isRtl ? 'ربح متوقع:' : 'Profit:'} {fmtMoney(cat.expected_profit)} ({cat.margin_pct}%)
                                </strong>
                              </div>
                            </div>
                            <div className="cat-progress-track">
                              <div
                                className="cat-progress-fill"
                                style={{ width: `${Math.max(4, cat.share_of_cost_pct)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Product Financial Analytics Table */}
                  <div className="fin-table-card">
                    <div className="fin-table-toolbar">
                      <div className="search-input-box">
                        <FaMagnifyingGlass size={13} />
                        <input
                          type="text"
                          placeholder={isRtl ? 'ابحث باسم المنتج أو كود SKU...' : 'Search product or SKU...'}
                          value={prodSearch}
                          onChange={(e) => setProdSearch(e.target.value)}
                        />
                      </div>

                      <div className="toolbar-selects">
                        <select
                          value={prodCategoryFilter}
                          onChange={(e) => setProdCategoryFilter(e.target.value)}
                        >
                          <option value="all">{isRtl ? 'كل الأقسام' : 'All Categories'}</option>
                          {categoryValuation
                            .filter((c) => c.category_id !== 'uncategorized')
                            .map((c) => (
                              <option key={c.category_id} value={c.category_id}>
                                {c.category_name}
                              </option>
                            ))}
                        </select>

                        <select value={prodStockFilter} onChange={(e) => setProdStockFilter(e.target.value)}>
                          <option value="all">{isRtl ? 'كل حالات المخزون' : 'All Stock States'}</option>
                          <option value="in_stock">{isRtl ? 'متوفر بالمخزن' : 'In Stock'}</option>
                          <option value="low">{isRtl ? 'مخزون منخفض' : 'Low Stock'}</option>
                          <option value="out">{isRtl ? 'نفد من المخزن' : 'Out of Stock'}</option>
                          <option value="missing_cost">{isRtl ? 'بدون سعر تكلفة (0 ج.م)' : 'Missing Cost Price'}</option>
                        </select>

                        <select value={prodSortBy} onChange={(e) => setProdSortBy(e.target.value)}>
                          <option value="expected_profit_desc">
                            {isRtl ? 'الأعلى ربحاً متوقعاً بالمخزن' : 'Highest Expected Profit'}
                          </option>
                          <option value="stock_cost_desc">
                            {isRtl ? 'الأعلى تكلفة بالمخزن' : 'Highest Stock Cost'}
                          </option>
                          <option value="expected_rev_desc">
                            {isRtl ? 'الأعلى مبيعات متوقعة' : 'Highest Expected Revenue'}
                          </option>
                          <option value="margin_desc">
                            {isRtl ? 'الأعلى نسبة هامش ربح %' : 'Highest Margin %'}
                          </option>
                          <option value="stock_qty_desc">{isRtl ? 'الأعلى كمية بالمخزن' : 'Highest Quantity'}</option>
                          <option value="sold_desc">{isRtl ? 'الأكثر مبيعاً وطلباً' : 'Best Selling'}</option>
                        </select>
                      </div>
                    </div>

                    <div className="fin-table-scroll">
                      <table className="fin-data-table">
                        <thead>
                          <tr>
                            <th>{isRtl ? 'المنتج' : 'Product'}</th>
                            <th>{isRtl ? 'المخزون' : 'Stock'}</th>
                            <th>{isRtl ? 'تكلفة الوحدة' : 'Unit Cost'}</th>
                            <th>{isRtl ? 'سعر البيع' : 'Selling Price'}</th>
                            <th>{isRtl ? 'ربح القطعة والهامش' : 'Unit Profit'}</th>
                            <th>{isRtl ? 'تكلفة المخزون الحالي' : 'Total Stock Cost'}</th>
                            <th>{isRtl ? 'البيع المتوقع للمخزون' : 'Expected Sales'}</th>
                            <th>{isRtl ? 'الربح المتوقع للمخزون' : 'Expected Profit'}</th>
                            <th>{isRtl ? 'المباع فعلياً' : 'Delivered Sold'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedProducts.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="empty-row">
                                {isRtl ? 'لا توجد منتجات مطابقة لمعايير التصفية الحالية' : 'No matching products'}
                              </td>
                            </tr>
                          ) : (
                            paginatedProducts.map((p) => (
                              <tr key={p.id}>
                                <td>
                                  <div className="prod-cell-flex">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={p.image_url || '/assets/logo.png'}
                                      alt={p.name_ar}
                                      className="prod-mini-thumb"
                                    />
                                    <div className="prod-meta-col">
                                      <Link href={`/admin/products/edit/${p.id}`} className="prod-name-link">
                                        {isRtl ? p.name_ar : p.name_en || p.name_ar}
                                      </Link>
                                      <span className="prod-sub-line">
                                        <code>{p.sku}</code> • {p.category_name}
                                      </span>
                                    </div>
                                  </div>
                                </td>

                                <td>
                                  <div className="stock-cell-col">
                                    <strong className={p.stock_quantity === 0 ? 'danger' : ''}>
                                      {fmtNum(p.stock_quantity)} {isRtl ? 'قطعة' : 'pcs'}
                                    </strong>
                                    {p.reserved_quantity > 0 && (
                                      <small className="reserved-note">
                                        {isRtl ? `محجوز: ${p.reserved_quantity}` : `Reserved: ${p.reserved_quantity}`}
                                      </small>
                                    )}
                                  </div>
                                </td>

                                <td>
                                  <div className="cost-edit-inline">
                                    <span className={p.cost_price <= 0 ? 'warn-zero-cost' : 'cost-num'}>
                                      {fmtMoney(p.cost_price)}
                                    </span>
                                    <button
                                      type="button"
                                      className="btn-quick-cost"
                                      title={isRtl ? 'تعديل تكلفة وسعر المنتج' : 'Edit Cost & Price'}
                                      onClick={() => {
                                        setEditingProduct(p);
                                        setCostForm({
                                          cost_price: p.cost_price,
                                          original_price: p.original_price,
                                          sale_price: p.sale_price ?? '',
                                        });
                                      }}
                                    >
                                      <FaPenToSquare size={11} />
                                    </button>
                                  </div>
                                </td>

                                <td>
                                  <div className="price-cell-col">
                                    <strong>{fmtMoney(p.selling_price)}</strong>
                                    {p.is_on_sale && (
                                      <small className="old-price-strike">{fmtMoney(p.original_price)}</small>
                                    )}
                                  </div>
                                </td>

                                <td>
                                  <div className="profit-unit-col">
                                    <strong className={p.unit_profit >= 0 ? 'pos' : 'neg'}>
                                      {fmtMoney(p.unit_profit)}
                                    </strong>
                                    <span className={`margin-pill ${p.unit_margin_pct >= 15 ? 'good' : 'low'}`}>
                                      {p.unit_margin_pct}%
                                    </span>
                                  </div>
                                </td>

                                <td className="num-strong">{fmtMoney(p.total_stock_cost)}</td>
                                <td className="num-royal">{fmtMoney(p.total_expected_revenue)}</td>
                                <td className="num-profit">
                                  <strong>{fmtMoney(p.total_expected_profit)}</strong>
                                </td>

                                <td>
                                  <div className="sold-cell-col">
                                    <strong>
                                      {fmtNum(p.delivered_qty_sold)} {isRtl ? 'مسلّم' : 'sold'}
                                    </strong>
                                    {p.delivered_profit > 0 && (
                                      <small className="emerald">+{fmtMoney(p.delivered_profit)}</small>
                                    )}
                                    {p.pipeline_qty > 0 && (
                                      <small className="cyan">
                                        {isRtl ? `${p.pipeline_qty} بطلبات جارية` : `${p.pipeline_qty} in pipeline`}
                                      </small>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                        {filteredProducts.length > 0 && (
                          <tfoot>
                            <tr>
                              <th>
                                {isRtl
                                  ? `إجمالي المنتجات المعروضة (${filteredProducts.length} صنف)`
                                  : `Filtered Total (${filteredProducts.length} SKUs)`}
                              </th>
                              <th>{fmtNum(filteredProductsTotals.units)}</th>
                              <th colSpan={3}>—</th>
                              <th>{fmtMoney(filteredProductsTotals.cost)}</th>
                              <th className="num-royal">{fmtMoney(filteredProductsTotals.rev)}</th>
                              <th className="num-profit">{fmtMoney(filteredProductsTotals.profit)}</th>
                              <th>—</th>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>

                    {totalProdPages > 1 && (
                      <div className="fin-pagination-bar">
                        <span>
                          {isRtl
                            ? `صفحة ${prodPage} من ${totalProdPages} (${filteredProducts.length} منتج)`
                            : `Page ${prodPage} of ${totalProdPages}`}
                        </span>
                        <div className="pg-btns">
                          <button
                            type="button"
                            disabled={prodPage <= 1}
                            onClick={() => setProdPage((p) => Math.max(1, p - 1))}
                          >
                            {isRtl ? 'السابق' : 'Prev'}
                          </button>
                          <button
                            type="button"
                            disabled={prodPage >= totalProdPages}
                            onClick={() => setProdPage((p) => Math.min(totalProdPages, p + 1))}
                          >
                            {isRtl ? 'التالي' : 'Next'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* =================================================================
                  SECTION 2: DELIVERED ORDERS, REALIZED SALES & PROFITS LEDGER
                 ================================================================= */}
              {(activeSectionTab === 'overview' || activeSectionTab === 'sales') && (
                <section className="fin-major-section">
                  <div className="section-banner-head">
                    <div className="sec-title-group">
                      <span className="sec-badge badge-emerald">
                        <FaSackDollar size={14} />
                        <span>{isRtl ? 'القسم الثاني' : 'Section 02'}</span>
                      </span>
                      <h2>
                        {isRtl
                          ? 'المبيعات والطلبات المسلّمة بالفعل والأرباح المحققة منها'
                          : 'Realized Sales, Delivered Orders & Net Profit Breakdown'}
                      </h2>
                      <p>
                        {isRtl
                          ? 'فصل محاسبي دقيق بين الطلبات التي تم تسليمها وتحصيلها فعلياً للعملاء وبين الطلبات الجارية قيد التجهيز والشحن.'
                          : 'Strict accounting separation between completed delivered orders and active in-transit pipeline orders.'}
                      </p>
                    </div>
                  </div>

                  {/* Delivered Summary Strip */}
                  <div className="delivered-metrics-strip">
                    <div className="dm-box primary-delivered">
                      <span className="dm-title">{isRtl ? 'عدد الطلبات المسلّمة فعلياً' : 'Delivered Orders'}</span>
                      <strong>{fmtNum(deliveredData.orders_count)}</strong>
                      <small>
                        {fmtNum(deliveredData.units_sold)} {isRtl ? 'قطعة تم تسليمها' : 'Units delivered'}
                      </small>
                    </div>

                    <div className="dm-box">
                      <span className="dm-title">{isRtl ? 'إجمالي مبيعات المنتجات المسلّمة' : 'Delivered Net Sales'}</span>
                      <strong>{fmtMoney(deliveredData.net_product_sales)}</strong>
                      <small>
                        {isRtl
                          ? `الخصومات الممنوحة: ${fmtMoney(deliveredData.discounts_granted)}`
                          : `Discounts: ${fmtMoney(deliveredData.discounts_granted)}`}
                      </small>
                    </div>

                    <div className="dm-box">
                      <span className="dm-title">{isRtl ? 'تكلفة البضاعة المسلّمة (COGS)' : 'Delivered COGS'}</span>
                      <strong>{fmtMoney(deliveredData.total_cogs)}</strong>
                      <small>
                        {isRtl
                          ? `رسوم شحن محصلة: ${fmtMoney(deliveredData.shipping_collected)}`
                          : `Shipping collected: ${fmtMoney(deliveredData.shipping_collected)}`}
                      </small>
                    </div>

                    <div className="dm-box highlight-profit">
                      <span className="dm-title">{isRtl ? 'صافي الربح المحقق من المسلّم' : 'Realized Net Profit'}</span>
                      <strong>{fmtMoney(deliveredData.realized_net_profit)}</strong>
                      <small>
                        {isRtl
                          ? `متوسط ربح الطلب: ${fmtMoney(deliveredData.average_profit_per_order)} | AOV: ${fmtMoney(
                              deliveredData.average_order_value
                            )}`
                          : `Avg Order Value: ${fmtMoney(deliveredData.average_order_value)}`}
                      </small>
                    </div>
                  </div>

                  {/* Chart + Top Products Split */}
                  <div className="sales-chart-and-top-split">
                    <div className="sales-timeline-card">
                      <div className="card-mini-head">
                        <h3>{isRtl ? 'المؤشر الزمني للمبيعات والأرباح' : 'Sales & Profit Timeline'}</h3>
                        <div className="chart-legend">
                          <span>
                            <i className="lg-dot delivered" /> {isRtl ? 'مبيعات مسلّمة' : 'Delivered Sales'}
                          </span>
                          <span>
                            <i className="lg-dot profit" /> {isRtl ? 'صافي الربح' : 'Net Profit'}
                          </span>
                          <span>
                            <i className="lg-dot pipeline" /> {isRtl ? 'طلبات جارية' : 'Pipeline'}
                          </span>
                        </div>
                      </div>

                      {timelineSeries.length === 0 ? (
                        <div className="empty-chart-box">
                          <p>{isRtl ? 'لا توجد بيانات مبيعات مسجلة في هذه الفترة الزمنية' : 'No timeline data'}</p>
                        </div>
                      ) : (
                        <div className="bars-chart-viewport">
                          {timelineSeries.slice(-14).map((pt) => {
                            const hDeliv = Math.round(((pt.delivered_sales || 0) / maxTimelineVal) * 100);
                            const hProf = Math.round(((pt.delivered_profit || 0) / maxTimelineVal) * 100);
                            const hPipe = Math.round(((pt.pipeline_sales || 0) / maxTimelineVal) * 100);

                            return (
                              <div
                                key={pt.date}
                                className="chart-day-col"
                                title={`${pt.date}\nمبيعات مسلّمة: ${fmtMoney(pt.delivered_sales)}\nربح محقق: ${fmtMoney(
                                  pt.delivered_profit
                                )}\nقيد التنفيذ: ${fmtMoney(pt.pipeline_sales)}`}
                              >
                                <div className="bars-triplet">
                                  <div
                                    className="c-bar bar-deliv"
                                    style={{ height: `${Math.max(pt.delivered_sales > 0 ? 8 : 2, hDeliv)}%` }}
                                  />
                                  <div
                                    className="c-bar bar-prof"
                                    style={{ height: `${Math.max(pt.delivered_profit > 0 ? 8 : 2, hProf)}%` }}
                                  />
                                  <div
                                    className="c-bar bar-pipe"
                                    style={{ height: `${Math.max(pt.pipeline_sales > 0 ? 8 : 2, hPipe)}%` }}
                                  />
                                </div>
                                <span className="day-lbl">{pt.date.slice(5)}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Top Sold & Profitable Products */}
                    <div className="top-products-card">
                      <div className="card-mini-head">
                        <h3>
                          <FaCrown style={{ color: '#f59e0b', marginInlineEnd: 6 }} />
                          {isRtl ? 'الأصناف الأكثر طلباً وربحية' : 'Top Performing Products'}
                        </h3>
                      </div>

                      {topProducts.length === 0 ? (
                        <div className="empty-chart-box">
                          <p>{isRtl ? 'سيظهر ترتيب المنتجات الأكثر مبيعاً مع حركة الطلبات' : 'No sold items yet'}</p>
                        </div>
                      ) : (
                        <div className="top-prods-list">
                          {topProducts.slice(0, 5).map((tp, idx) => (
                            <div key={tp.product_id} className="tp-item">
                              <span className="tp-rank">#{idx + 1}</span>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={tp.image_url || '/assets/logo.png'} alt={tp.name_ar} />
                              <div className="tp-info">
                                <strong>{tp.name_ar}</strong>
                                <span>
                                  {isRtl
                                    ? `مسلّم: ${tp.delivered_qty} | جارٍ: ${tp.pipeline_qty}`
                                    : `Sold: ${tp.delivered_qty} | Pipeline: ${tp.pipeline_qty}`}
                                </span>
                              </div>
                              <div className="tp-val">
                                <strong className="emerald">
                                  {tp.delivered_profit > 0
                                    ? `+${fmtMoney(tp.delivered_profit)}`
                                    : fmtMoney(tp.pipeline_revenue)}
                                </strong>
                                <small>{tp.delivered_profit > 0 ? (isRtl ? 'ربح محقق' : 'Profit') : isRtl ? 'مبيعات جارية' : 'Pipeline'}</small>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Detailed Orders Financial Table */}
                  <div className="fin-table-card">
                    <div className="fin-table-toolbar">
                      <div className="order-bucket-tabs">
                        <button
                          type="button"
                          className={ordersTabFilter === 'delivered' ? 'active' : ''}
                          onClick={() => setOrdersTabFilter('delivered')}
                        >
                          {isRtl ? 'الطلبات المسلّمة بالفعل' : 'Delivered'} ({deliveredData.orders_count || 0})
                        </button>
                        <button
                          type="button"
                          className={ordersTabFilter === 'pipeline' ? 'active' : ''}
                          onClick={() => setOrdersTabFilter('pipeline')}
                        >
                          {isRtl ? 'قيد التنفيذ والشحن' : 'In Pipeline'} ({pipelineData.orders_count || 0})
                        </button>
                        <button
                          type="button"
                          className={ordersTabFilter === 'exceptions' ? 'active' : ''}
                          onClick={() => setOrdersTabFilter('exceptions')}
                        >
                          {isRtl ? 'المرتجعات والملغاة' : 'Returns & Cancelled'} (
                          {(exceptionsData.returned_count || 0) + (exceptionsData.cancelled_count || 0)})
                        </button>
                        <button
                          type="button"
                          className={ordersTabFilter === 'all' ? 'active' : ''}
                          onClick={() => setOrdersTabFilter('all')}
                        >
                          {isRtl ? 'كافة الطلبات' : 'All Orders'} ({ordersOverview.total_orders || 0})
                        </button>
                      </div>

                      <div className="search-input-box">
                        <FaMagnifyingGlass size={13} />
                        <input
                          type="text"
                          placeholder={isRtl ? 'ابحث بكود الطلب، العميل، المحافظة...' : 'Search order...'}
                          value={orderSearch}
                          onChange={(e) => setOrderSearch(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="fin-table-scroll">
                      <table className="fin-data-table">
                        <thead>
                          <tr>
                            <th>{isRtl ? 'كود الطلب' : 'Order ID'}</th>
                            <th>{isRtl ? 'العميل والمحافظة' : 'Customer'}</th>
                            <th>{isRtl ? 'التاريخ' : 'Date'}</th>
                            <th>{isRtl ? 'الدفع' : 'Payment'}</th>
                            <th>{isRtl ? 'صافي المبيعات' : 'Net Sales'}</th>
                            <th>{isRtl ? 'الشحن' : 'Shipping'}</th>
                            <th>{isRtl ? 'الإجمالي' : 'Gross Total'}</th>
                            <th>{isRtl ? 'تكلفة البضاعة (COGS)' : 'COGS'}</th>
                            <th>{isRtl ? 'صافي الربح والهامش' : 'Net Profit'}</th>
                            <th>{isRtl ? 'الحالة' : 'Status'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredSalesOrders.length === 0 ? (
                            <tr>
                              <td colSpan={10} className="empty-row">
                                {ordersTabFilter === 'delivered'
                                  ? isRtl
                                    ? 'لا توجد طلبات مكتملة التسليم حالياً في هذا النطاق — بمجرد تحويل حالة أي طلب إلى (تم التسليم) ستُدرج مبيعاته وأرباحه هنا تلقائياً.'
                                    : 'No delivered orders in this period yet.'
                                  : isRtl
                                  ? 'لا توجد طلبات مطابقة للفلتر المحدد'
                                  : 'No matching orders'}
                              </td>
                            </tr>
                          ) : (
                            filteredSalesOrders.map((ord) => {
                              const stMeta = getOrderStatusMeta(ord.order_status);
                              const dStr = ord.created_at
                                ? new Date(ord.created_at).toLocaleDateString(isRtl ? 'ar-EG' : 'en-GB')
                                : '-';
                              const isVoid =
                                ord.order_status === 'cancelled' ||
                                ord.order_status === 'returned_to_warehouse' ||
                                ord.order_status === 'refunded';

                              return (
                                <tr key={ord.id}>
                                  <td>
                                    <Link href={`/admin/orders/${ord.id}`} className="order-id-pill">
                                      <span>{ord.order_number}</span>
                                      <FaArrowUpRightFromSquare size={10} />
                                    </Link>
                                  </td>
                                  <td>
                                    <div className="prod-meta-col">
                                      <strong>{ord.customer_name}</strong>
                                      <span className="prod-sub-line">
                                        {ord.governorate} {ord.city ? `- ${ord.city}` : ''}
                                      </span>
                                    </div>
                                  </td>
                                  <td>{dStr}</td>
                                  <td>
                                    <span className="pay-chip">{getPaymentLabel(ord.payment_method)}</span>
                                  </td>
                                  <td className="num-royal">
                                    {fmtMoney(ord.net_product_sales)}
                                    {ord.discount_amount > 0 && (
                                      <small className="discount-sub">
                                        {isRtl ? `خصم: ${fmtMoney(ord.discount_amount)}` : `Disc: ${fmtMoney(ord.discount_amount)}`}
                                      </small>
                                    )}
                                  </td>
                                  <td>
                                    {ord.shipping_fee > 0
                                      ? fmtMoney(ord.shipping_fee)
                                      : isRtl
                                      ? 'لم تحدد'
                                      : 'Unset'}
                                  </td>
                                  <td className="num-strong">{fmtMoney(ord.total_amount)}</td>
                                  <td>{fmtMoney(ord.computed_cogs)}</td>
                                  <td>
                                    {isVoid ? (
                                      <span className="void-profit">—</span>
                                    ) : (
                                      <div className="profit-unit-col">
                                        <strong className={ord.net_profit >= 0 ? 'pos' : 'neg'}>
                                          {fmtMoney(ord.net_profit)}
                                        </strong>
                                        <span className="margin-pill good">{ord.profit_margin_pct}%</span>
                                      </div>
                                    )}
                                  </td>
                                  <td>
                                    <span className={`st-pill ${stMeta.cls}`}>{stMeta.label}</span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {/* =================================================================
                  SECTION 3: COMPREHENSIVE SITE & PLATFORM STATISTICS
                 ================================================================= */}
              {(activeSectionTab === 'overview' || activeSectionTab === 'site_stats') && (
                <section className="fin-major-section">
                  <div className="section-banner-head">
                    <div className="sec-title-group">
                      <span className="sec-badge badge-indigo">
                        <FaChartPie size={14} />
                        <span>{isRtl ? 'القسم الثالث' : 'Section 03'}</span>
                      </span>
                      <h2>
                        {isRtl
                          ? 'الإحصائيات التفصيلية الشاملة للموقع والعملاء والكتالوج'
                          : 'Comprehensive Storefront, Customer & Catalog Statistics'}
                      </h2>
                      <p>
                        {isRtl
                          ? 'مؤشرات الأداء التشغيلية، معدلات التسليم والمرتجعات، وسائل الدفع المفضلة، التوزيع الجغرافي للمحافظات، وحالة الكتالوج.'
                          : 'Full operational KPIs, fulfillment conversion funnel, payment mix, geographic demand, and catalog health.'}
                      </p>
                    </div>
                  </div>

                  {/* Operational Rate Strips */}
                  <div className="ops-rates-grid">
                    <div className="rate-card">
                      <span>{isRtl ? 'نسبة إتمام التسليم (من الطلبات النشطة)' : 'Delivery Completion Rate'}</span>
                      <strong className="emerald">{ordersOverview.delivery_completion_rate_pct || 0}%</strong>
                      <small>
                        {isRtl
                          ? `${ordersOverview.delivered_orders || 0} مسلّم من إجمالي ${ordersOverview.total_orders || 0} طلب`
                          : `${ordersOverview.delivered_orders || 0} of ${ordersOverview.total_orders || 0} orders`}
                      </small>
                    </div>

                    <div className="rate-card">
                      <span>{isRtl ? 'العملاء الفريدون ومعدل تكرار الشراء' : 'Unique & Repeat Customers'}</span>
                      <strong className="royal">{fmtNum(ordersOverview.unique_customers)}</strong>
                      <small>
                        {isRtl
                          ? `${ordersOverview.repeat_customers || 0} عميل مكرر (${ordersOverview.repeat_rate_pct || 0}%)`
                          : `${ordersOverview.repeat_rate_pct || 0}% Repeat rate`}
                      </small>
                    </div>

                    <div className="rate-card">
                      <span>{isRtl ? 'نسبة المرتجعات (RMA / فشل تسليم)' : 'Return Rate'}</span>
                      <strong className="amber">{ordersOverview.return_rate_pct || 0}%</strong>
                      <small>
                        {isRtl
                          ? `${ordersOverview.returned_orders || 0} طلبات مرتجعة للمخزن`
                          : `${ordersOverview.returned_orders || 0} returned orders`}
                      </small>
                    </div>

                    <div className="rate-card">
                      <span>{isRtl ? 'نسبة إلغاء الطلبات' : 'Cancellation Rate'}</span>
                      <strong className="rose">{ordersOverview.cancellation_rate_pct || 0}%</strong>
                      <small>
                        {isRtl
                          ? `${ordersOverview.cancelled_orders || 0} طلبات ملغاة`
                          : `${ordersOverview.cancelled_orders || 0} cancelled orders`}
                      </small>
                    </div>
                  </div>

                  {/* 3-Column Deep Analytics Panels */}
                  <div className="site-deep-stats-grid">
                    {/* Panel 1: Order Funnel Breakdown */}
                    <div className="deep-stat-card">
                      <div className="card-mini-head">
                        <h3>
                          <FaLayerGroup /> {isRtl ? 'خريطة توزيع حالات الطلبات' : 'Order Status Funnel'}
                        </h3>
                      </div>
                      <div className="funnel-rows">
                        {(siteStats.status_funnel || []).map((st) => (
                          <div key={st.key} className="funnel-item">
                            <div className="fn-top">
                              <span className="fn-label">{st.label_ar}</span>
                              <span className="fn-meta">
                                <strong>{st.count}</strong> ({st.share_pct}%) • {fmtMoney(st.amount)}
                              </span>
                            </div>
                            <div className="fn-bar-bg">
                              <div className={`fn-bar-fill fill-${st.key}`} style={{ width: `${Math.max(st.count > 0 ? 6 : 0, st.share_pct)}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Panel 2: Payment Methods & Governorates */}
                    <div className="deep-stat-card">
                      <div className="card-mini-head">
                        <h3>
                          <FaCreditCard /> {isRtl ? 'وسائل الدفع والمحافظات الأعلى طلباً' : 'Payments & Top Regions'}
                        </h3>
                      </div>

                      <div className="sub-stat-block">
                        <h4>{isRtl ? 'توزيع وسائل الدفع' : 'Payment Methods'}</h4>
                        {(siteStats.payment_methods || []).map((pm) => (
                          <div key={pm.key} className="mini-stat-line">
                            <span>{pm.label_ar}</span>
                            <div>
                              <strong>{fmtMoney(pm.total_amount)}</strong>
                              <small>
                                ({pm.orders_count} {isRtl ? 'طلب' : 'orders'} • {pm.share_pct}%)
                              </small>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="sub-stat-block">
                        <h4>
                          <FaLocationDot size={12} /> {isRtl ? 'أعلى المحافظات مبيعاً' : 'Top Governorates'}
                        </h4>
                        {(siteStats.top_governorates || []).length === 0 ? (
                          <p className="muted-empty">{isRtl ? 'لا توجد بيانات جغرافية بعد' : 'No region data'}</p>
                        ) : (
                          (siteStats.top_governorates || []).slice(0, 5).map((g) => (
                            <div key={g.governorate} className="mini-stat-line">
                              <span>{g.governorate}</span>
                              <div>
                                <strong>{fmtMoney(g.total_sales)}</strong>
                                <small>
                                  ({g.orders_count} {isRtl ? 'طلب' : 'orders'} • {g.share_pct}%)
                                </small>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Panel 3: Catalog & Store Ecosystem Pulse */}
                    <div className="deep-stat-card">
                      <div className="card-mini-head">
                        <h3>
                          <FaCube /> {isRtl ? 'نبض الكتالوج وأقسام المتجر' : 'Storefront & Catalog Pulse'}
                        </h3>
                      </div>

                      <div className="pulse-tiles-grid">
                        <div className="pulse-tile">
                          <FaBoxesStacked className="pt-icon blue" />
                          <strong>{fmtNum(catalogPulse.products_active)}</strong>
                          <span>{isRtl ? 'منتج نشط بالمتجر' : 'Active Products'}</span>
                          <small>
                            {isRtl ? `${catalogPulse.products_featured || 0} مميز` : `${catalogPulse.products_featured || 0} featured`}
                          </small>
                        </div>

                        <div className="pulse-tile">
                          <FaLayerGroup className="pt-icon indigo" />
                          <strong>{fmtNum(catalogPulse.categories_total)}</strong>
                          <span>{isRtl ? 'قسم وتصنيف' : 'Categories'}</span>
                          <small>{fmtNum(catalogPulse.brands_total)} {isRtl ? 'علامة تجارية' : 'Brands'}</small>
                        </div>

                        <div className="pulse-tile">
                          <FaCube className="pt-icon cyan" />
                          <strong>{fmtNum(catalogPulse.bundles_total)}</strong>
                          <span>{isRtl ? 'باقات توفير (Bundles)' : 'Bundles'}</span>
                          <small>
                            <FaWrench size={10} /> {fmtNum(catalogPulse.services_total)} {isRtl ? 'خدمات هندسية' : 'Services'}
                          </small>
                        </div>

                        <div className="pulse-tile">
                          <FaTicket className="pt-icon emerald" />
                          <strong>{fmtNum(catalogPulse.coupons_active)}</strong>
                          <span>{isRtl ? 'كوبون خصم نشط' : 'Active Coupons'}</span>
                          <small>
                            {isRtl
                              ? `وفر للعملاء: ${fmtMoney(catalogPulse.total_discounts_granted)}`
                              : `Saved: ${fmtMoney(catalogPulse.total_discounts_granted)}`}
                          </small>
                        </div>

                        <div className="pulse-tile">
                          <FaStar className="pt-icon amber" />
                          <strong>{catalogPulse.avg_rating || 5} ★</strong>
                          <span>{isRtl ? 'متوسط تقييم المتجر' : 'Avg Store Rating'}</span>
                          <small>{fmtNum(catalogPulse.reviews_count)} {isRtl ? 'مراجعة مسجلة' : 'Reviews'}</small>
                        </div>

                        <div className="pulse-tile">
                          <FaEnvelopeOpenText className="pt-icon royal" />
                          <strong>{fmtNum(catalogPulse.contact_messages_count)}</strong>
                          <span>{isRtl ? 'رسائل واستفسارات' : 'Contact Inquiries'}</span>
                          <small>
                            {fmtNum(catalogPulse.newsletter_subscribers_count)} {isRtl ? 'مشترك بالنشرة' : 'Subscribers'}
                          </small>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>

      {/* =================================================================
          QUICK PRODUCT COST & PRICE UPDATE MODAL
         ================================================================= */}
      {editingProduct && (
        <div className="fin-modal-backdrop" onClick={() => setEditingProduct(null)}>
          <div className="fin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="fin-modal-header">
              <h3>{isRtl ? 'تحديث تكلفة وسعر بيع المنتج' : 'Update Product Cost & Price'}</h3>
              <button type="button" onClick={() => setEditingProduct(null)}>
                <FaXmark />
              </button>
            </div>
            <form onSubmit={handleSaveProductCost}>
              <div className="fin-modal-body">
                <div className="prod-target-banner">
                  <strong>{editingProduct.name_ar}</strong>
                  <span>
                    SKU: {editingProduct.sku} • {isRtl ? 'المخزون:' : 'Stock:'} {editingProduct.stock_quantity}
                  </span>
                </div>

                <div className="fin-field">
                  <label>{isRtl ? 'سعر التكلفة للقطعة الواحدة (COGS - ج.م):' : 'Unit Cost Price (EGP):'}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={costForm.cost_price}
                    onChange={(e) => setCostForm({ ...costForm, cost_price: e.target.value })}
                    required
                    autoFocus
                  />
                </div>

                <div className="fin-field">
                  <label>{isRtl ? 'السعر الأصلي (ج.م):' : 'Original Price (EGP):'}</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={costForm.original_price}
                    onChange={(e) => setCostForm({ ...costForm, original_price: e.target.value })}
                    required
                  />
                </div>

                <div className="fin-field">
                  <label>{isRtl ? 'سعر العرض / البيع المخفض (اختياري - ج.م):' : 'Sale Price (Optional - EGP):'}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder={isRtl ? 'اتركه فارغاً للبيع بالسعر الأصلي' : 'Leave empty to use original price'}
                    value={costForm.sale_price}
                    onChange={(e) => setCostForm({ ...costForm, sale_price: e.target.value })}
                  />
                </div>

                {/* Live Preview of Expected Profit */}
                {(() => {
                  const previewCost = Number(costForm.cost_price || 0);
                  const previewSell =
                    costForm.sale_price !== '' && Number(costForm.sale_price) > 0
                      ? Number(costForm.sale_price)
                      : Number(costForm.original_price || 0);
                  const previewUnitProfit = previewSell - previewCost;
                  const previewTotalProfit = previewUnitProfit * Number(editingProduct.stock_quantity || 0);
                  return (
                    <div className="live-profit-preview">
                      <div>
                        <span>{isRtl ? 'ربح القطعة المتوقع:' : 'Unit Profit:'}</span>
                        <strong className={previewUnitProfit >= 0 ? 'pos' : 'neg'}>
                          {fmtMoney(previewUnitProfit)}
                        </strong>
                      </div>
                      <div>
                        <span>
                          {isRtl
                            ? `إجمالي الربح المتوقع (${editingProduct.stock_quantity} قطعة):`
                            : 'Total Stock Profit:'}
                        </span>
                        <strong className={previewTotalProfit >= 0 ? 'pos' : 'neg'}>
                          {fmtMoney(previewTotalProfit)}
                        </strong>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="fin-modal-footer">
                <button type="button" className="btn-cancel" onClick={() => setEditingProduct(null)}>
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" className="btn-save" disabled={savingCost}>
                  <FaCheck size={12} />
                  <span>{savingCost ? (isRtl ? 'جاري الحفظ...' : 'Saving...') : isRtl ? 'حفظ وإعادة الحساب' : 'Save'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminFinancePage() {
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
          جاري تحميل الدفتر المالي والإحصائيات...
        </div>
      }
    >
      <FinanceLedgerContent />
    </Suspense>
  );
}
