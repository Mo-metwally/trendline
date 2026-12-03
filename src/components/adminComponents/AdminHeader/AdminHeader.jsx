'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { forceAdminLogout } from '@/src/utils/adminAuth';
import { CONTACT_EMAIL } from '@/src/utils/siteConfig';
import './AdminHeader.scss';

const ADMIN_ROUTES = [
  { href: '/admin', labelAr: 'لوحة التحكم الرئيسية', labelEn: 'Dashboard Home', keywords: 'dashboard home رئيسية' },
  { href: '/admin/products', labelAr: 'إدارة المنتجات', labelEn: 'All Products', keywords: 'products catalog مخزون منتجات' },
  { href: '/admin/products/new', labelAr: 'إضافة منتج جديد', labelEn: 'Add New Product', keywords: 'add product create جديد منتج' },
  { href: '/admin/orders', labelAr: 'إدارة الطلبات', labelEn: 'Orders Management', keywords: 'orders sales طلبات مبيعات' },
  { href: '/admin/returns', labelAr: 'المرتجعات وفحص الجودة (RMA)', labelEn: 'Returns & RMA', keywords: 'returns rma مرتجع استرجاع' },
  { href: '/admin/categories', labelAr: 'الأقسام والتصنيفات', labelEn: 'Categories', keywords: 'categories اقسام تصنيفات' },
  { href: '/admin/brands', labelAr: 'العلامات التجارية', labelEn: 'Brands', keywords: 'brands براند ماركات' },
  { href: '/admin/tags', labelAr: 'وسوم الربط', labelEn: 'Tags', keywords: 'tags وسوم' },
  { href: '/admin/services', labelAr: 'إدارة الخدمات', labelEn: 'Services', keywords: 'services خدمات' },
  { href: '/admin/bundles', labelAr: 'باقات التوفير (Bundles)', labelEn: 'Bundles', keywords: 'bundles باقات عروض' },
  { href: '/admin/coupons', labelAr: 'كوبونات الخصم', labelEn: 'Coupons', keywords: 'coupons خصم كوبون' },
  { href: '/admin/finance', labelAr: 'الدفتر المالي والحسابات', labelEn: 'Financial Ledger', keywords: 'finance ledger مالية ارباح' },
  { href: '/admin/slider', labelAr: 'السلايدر والبنرات', labelEn: 'Slider & Banners', keywords: 'slider banners بنر' },
  { href: '/admin/guide', labelAr: 'كتيب تعليمات الاستخدام', labelEn: 'Operations Guide', keywords: 'guide docs تعليمات دليل' },
];

export default function AdminHeader({
  adminUser = { name: 'Ahmed Sayed', email: CONTACT_EMAIL, role: 'SUPER_ADMIN' },
  lang = 'ar',
  onToggleLanguage,
  onToggleSidebar,
  isSidebarCollapsed = false,
  notificationCount = 3
}) {
  const isRtl = lang === 'ar';
  const router = useRouter();
  const modalInputRef = useRef(null);
  const notifRef = useRef(null);

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'products' | 'orders' | 'customers' | 'routes'
  const [modalOpen, setModalOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [productResults, setProductResults] = useState([]);
  const [orderResults, setOrderResults] = useState([]);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState([]);
  const [notifData, setNotifData] = useState({
    loaded: false,
    newOrders: [],
    newOrdersCount: 0,
    pendingRmas: [],
    pendingRmasCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('trendline_admin_read_notifs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setReadNotifIds(parsed);
      }
    } catch {}
  }, []);

  const persistReadIds = useCallback((nextIds) => {
    const trimmed = nextIds.slice(-100);
    setReadNotifIds(trimmed);
    try {
      localStorage.setItem('trendline_admin_read_notifs', JSON.stringify(trimmed));
    } catch {}
  }, []);

  const markNotificationRead = useCallback(
    (id) => {
      if (!id) return;
      persistReadIds(readNotifIds.includes(id) ? readNotifIds : [...readNotifIds, id]);
    },
    [readNotifIds, persistReadIds]
  );

  const unreadOrders = useMemo(
    () => notifData.newOrders.filter((o) => !readNotifIds.includes(`ord-${o.id}`)),
    [notifData.newOrders, readNotifIds]
  );

  const unreadRmas = useMemo(
    () => notifData.pendingRmas.filter((r) => !readNotifIds.includes(`rma-${r.id}`)),
    [notifData.pendingRmas, readNotifIds]
  );

  const stockAlertId = `stock-${notifData.lowStockCount}-${notifData.outOfStockCount}`;
  const hasUnreadStock =
    (notifData.lowStockCount > 0 || notifData.outOfStockCount > 0) &&
    !readNotifIds.includes(stockAlertId);

  const unreadTotal = unreadOrders.length + unreadRmas.length + (hasUnreadStock ? 1 : 0);

  const markAllNotificationsRead = useCallback(() => {
    const currentIds = [
      ...unreadOrders.map((o) => `ord-${o.id}`),
      ...unreadRmas.map((r) => `rma-${r.id}`),
      ...(hasUnreadStock ? [stockAlertId] : []),
    ];
    if (currentIds.length === 0) return;
    persistReadIds(Array.from(new Set([...readNotifIds, ...currentIds])));
  }, [unreadOrders, unreadRmas, hasUnreadStock, stockAlertId, readNotifIds, persistReadIds]);

  const fetchNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('trendline_admin_token') : null;
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const opts = { headers, credentials: 'include' };

      const [ordersRes, returnsRes, finRes] = await Promise.all([
        fetch('/api/v1/orders?limit=6', opts),
        fetch('/api/v1/erp/returns', opts),
        fetch('/api/v1/erp/financials/analytics?time_filter=all', opts),
      ]);

      const [ordersJson, returnsJson, finJson] = await Promise.all([
        ordersRes.ok ? ordersRes.json() : Promise.resolve(null),
        returnsRes.ok ? returnsRes.json() : Promise.resolve(null),
        finRes.ok ? finRes.json() : Promise.resolve(null),
      ]);

      const ordersList = Array.isArray(ordersJson?.data) ? ordersJson.data : [];
      const newOrders = ordersList.filter((o) =>
        ['new', 'pending'].includes(String(o.order_status || '').toLowerCase())
      );
      const newOrdersCount = Number(
        (ordersJson?.status_counts?.new || 0) + (ordersJson?.status_counts?.pending || 0)
      );

      const returnsList = Array.isArray(returnsJson?.data) ? returnsJson.data : [];
      const pendingRmas = returnsList.filter((r) =>
        ['requested', 'approved', 'received_in_warehouse'].includes(String(r.status || '').toLowerCase())
      );
      const rCounts = returnsJson?.counts || {};
      const pendingRmasCount = Number(
        (rCounts.requested || 0) + (rCounts.approved || 0) + (rCounts.received_in_warehouse || 0)
      );

      const invTotals = finJson?.inventory_analytics?.totals || {};
      const lowStockCount = Number(invTotals.low_stock_count || 0);
      const outOfStockCount = Number(invTotals.out_of_stock_count || 0);

      setNotifData({
        loaded: true,
        newOrders: newOrders.slice(0, 4),
        newOrdersCount,
        pendingRmas: pendingRmas.slice(0, 4),
        pendingRmasCount,
        lowStockCount,
        outOfStockCount,
      });
    } catch (err) {
      console.error('Failed to fetch admin notifications:', err);
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setModalOpen(true);
        setNotifOpen(false);
      } else if (e.key === 'Escape') {
        setModalOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (modalOpen) {
      const t = setTimeout(() => modalInputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [modalOpen]);

  const matchedRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ADMIN_ROUTES.filter(
      (r) =>
        r.labelAr.toLowerCase().includes(q) ||
        r.labelEn.toLowerCase().includes(q) ||
        r.href.toLowerCase().includes(q) ||
        r.keywords.toLowerCase().includes(q)
    ).slice(0, 5);
  }, [query]);

  const customerResults = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const o of orderResults) {
      const key = `${o.customer_phone || ''}|${o.customer_email || ''}|${o.customer_name || ''}`;
      if (!o.customer_name || seen.has(key)) continue;
      seen.add(key);
      list.push({
        orderId: o.id,
        name: o.customer_name,
        phone: o.customer_phone || '',
        email: o.customer_email || '',
        governorate: o.governorate || '',
      });
      if (list.length >= 4) break;
    }
    return list;
  }, [orderResults]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!modalOpen || trimmed.length < 2) {
      if (trimmed.length < 2) {
        setProductResults([]);
        setOrderResults([]);
        setSearching(false);
      }
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const token =
          typeof window !== 'undefined' ? localStorage.getItem('trendline_admin_token') : null;
        const headers = token ? { Authorization: `Bearer ${token}` } : {};

        const [prodRes, ordRes] = await Promise.all([
          fetch(
            `/api/v1/catalog/products?search=${encodeURIComponent(trimmed)}&is_active=all&limit=8`,
            { headers, credentials: 'include', signal: controller.signal }
          ),
          fetch(
            `/api/v1/orders?search=${encodeURIComponent(trimmed)}&limit=10`,
            { headers, credentials: 'include', signal: controller.signal }
          ),
        ]);

        const [prodJson, ordJson] = await Promise.all([
          prodRes.ok ? prodRes.json() : Promise.resolve(null),
          ordRes.ok ? ordRes.json() : Promise.resolve(null),
        ]);

        if (!controller.signal.aborted) {
          setProductResults(Array.isArray(prodJson?.data) ? prodJson.data.slice(0, 8) : []);
          setOrderResults(Array.isArray(ordJson?.data) ? ordJson.data.slice(0, 8) : []);
        }
      } catch (err) {
        if (err?.name !== 'AbortError') {
          console.error('Admin global search error:', err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, modalOpen]);

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Escape') {
      setModalOpen(false);
      return;
    }
    if (e.key === 'Enter') {
      const firstHref =
        matchedRoutes[0]?.href ||
        (orderResults[0] ? `/admin/orders/${orderResults[0].id}` : null) ||
        (productResults[0] ? `/admin/products/edit/${productResults[0].id}` : null);
      if (firstHref) {
        e.preventDefault();
        setModalOpen(false);
        router.push(firstHref);
      }
    }
  };

  const hasAnyResults =
    matchedRoutes.length > 0 ||
    orderResults.length > 0 ||
    customerResults.length > 0 ||
    productResults.length > 0;

  const handleLogout = async () => {
    await forceAdminLogout('/admin/login');
  };

  const getInitials = (name) => {
    if (!name) return 'A';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <>
    <header className={`admin-header ${isRtl ? 'dir-rtl' : 'dir-ltr'} ${isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Left Area: Toggle & Search */}
      <div className="header-left">
        {onToggleSidebar && (
          <button
            type="button"
            className="header-action-btn mobile-menu-btn"
            onClick={onToggleSidebar}
            aria-label="Toggle Sidebar Menu"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
        )}

        <button
          type="button"
          className="header-search header-search-trigger"
          onClick={() => setModalOpen(true)}
          aria-label={isRtl ? 'فتح البحث الشامل' : 'Open global search'}
        >
          <span className="search-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </span>
          <span className="search-trigger-placeholder">
            {query.trim()
              ? query
              : isRtl
              ? 'ابحث في المنتجات، الطلبات، العملاء، وصفحات الإدارة...'
              : 'Search products, orders, customers, or admin pages...'}
          </span>
          <kbd className="search-kbd-hint">Ctrl+K</kbd>
        </button>
      </div>

      {/* Right Area: Language Switcher, Notifications, Profile & Logout */}
      <div className="header-right">
        {onToggleLanguage && (
          <button
            type="button"
            className="lang-toggle-btn"
            onClick={onToggleLanguage}
            title={isRtl ? 'تغيير اللغة إلى الإنجليزية' : 'Switch to Arabic'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="2" y1="12" x2="22" y2="12"></line>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
            </svg>
            <span>{isRtl ? 'English' : 'العربية'}</span>
          </button>
        )}

        {/* Notifications Icon & Live Dropdown */}
        <div className="admin-notif-wrapper" ref={notifRef}>
          <button
            type="button"
            className={`header-action-btn ${notifOpen ? 'is-open' : ''}`}
            aria-label={isRtl ? 'الإشعارات والتنبيهات' : 'Notifications'}
            aria-expanded={notifOpen}
            title={isRtl ? 'الإشعارات والتنبيهات' : 'Notifications'}
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              if (next) fetchNotifications();
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
            </svg>
            {(() => {
              const liveTotal = notifData.loaded ? unreadTotal : notificationCount;
              return liveTotal > 0 ? (
                <span className="notification-count-badge">
                  {liveTotal > 99 ? '99+' : liveTotal}
                </span>
              ) : null;
            })()}
          </button>

          {notifOpen && (
            <div className="admin-notifications-dropdown" role="menu">
              <div className="and-header">
                <div className="and-title-wrap">
                  <strong>{isRtl ? 'الإشعارات والتنبيهات' : 'Notifications & Alerts'}</strong>
                  <span className="and-total-pill">{unreadTotal}</span>
                </div>
                <div className="and-header-actions">
                  {unreadTotal > 0 && (
                    <button
                      type="button"
                      className="and-mark-read-btn"
                      onClick={markAllNotificationsRead}
                    >
                      {isRtl ? 'مقروء' : 'Mark read'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="and-refresh-btn"
                    onClick={fetchNotifications}
                    disabled={notifLoading}
                  >
                    {notifLoading ? (isRtl ? 'جارٍ التحديث...' : 'Refreshing...') : (isRtl ? 'تحديث' : 'Refresh')}
                  </button>
                </div>
              </div>

              <div className="and-body">
                {unreadTotal === 0 ? (
                  <div className="and-empty">
                    {isRtl ? 'لا توجد إشعارات أو تنبيهات جديدة حالياً' : 'No pending notifications right now'}
                  </div>
                ) : (
                  <>
                    {/* New Orders Alerts */}
                    {unreadOrders.map((ord) => (
                      <Link
                        key={`ord-${ord.id}`}
                        href={`/admin/orders/${ord.id}`}
                        className="and-item"
                        onClick={() => {
                          markNotificationRead(`ord-${ord.id}`);
                          setNotifOpen(false);
                        }}
                      >
                        <span className="and-item-badge badge-order">
                          {isRtl ? 'طلب جديد' : 'New Order'}
                        </span>
                        <div className="and-item-content">
                          <strong>
                            {ord.order_number || `#${ord.id}`} — {ord.customer_name}
                          </strong>
                          <span>
                            {Number(ord.total_amount || 0).toLocaleString()} EGP • {ord.governorate || ''}
                          </span>
                        </div>
                      </Link>
                    ))}

                    {/* Pending RMA Alerts */}
                    {unreadRmas.map((rma) => (
                      <Link
                        key={`rma-${rma.id}`}
                        href="/admin/returns"
                        className="and-item"
                        onClick={() => {
                          markNotificationRead(`rma-${rma.id}`);
                          setNotifOpen(false);
                        }}
                      >
                        <span className="and-item-badge badge-rma">RMA</span>
                        <div className="and-item-content">
                          <strong>
                            {rma.rma_number || `#${rma.id}`} — {rma.order?.order_number || ''}
                          </strong>
                          <span>{rma.customer_name || rma.reason || (isRtl ? 'طلب استرجاع نشط' : 'Active return')}</span>
                        </div>
                      </Link>
                    ))}

                    {/* Stock Alerts */}
                    {hasUnreadStock && (
                      <Link
                        href="/admin/products"
                        className="and-item"
                        onClick={() => {
                          markNotificationRead(stockAlertId);
                          setNotifOpen(false);
                        }}
                      >
                        <span className="and-item-badge badge-stock">
                          {isRtl ? 'المخزون' : 'Stock'}
                        </span>
                        <div className="and-item-content">
                          <strong>
                            {isRtl ? 'تنبيه مخزون المنتجات' : 'Inventory Stock Alert'}
                          </strong>
                          <span>
                            {isRtl
                              ? `أوشك على النفاد: ${notifData.lowStockCount} • نفذ: ${notifData.outOfStockCount}`
                              : `Low stock: ${notifData.lowStockCount} • Out of stock: ${notifData.outOfStockCount}`}
                          </span>
                        </div>
                      </Link>
                    )}
                  </>
                )}
              </div>

              <div className="and-footer">
                <Link href="/admin/orders" onClick={() => setNotifOpen(false)}>
                  {isRtl ? 'إدارة الطلبات' : 'All Orders'}
                </Link>
                <Link href="/admin/returns" onClick={() => setNotifOpen(false)}>
                  {isRtl ? 'المرتجعات (RMA)' : 'Returns (RMA)'}
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* User Profile & Logout */}
        <div className="admin-user-profile">
          <div className="avatar-box" title={adminUser?.name || 'Admin'}>
            {getInitials(adminUser?.name)}
          </div>
          <div className="user-meta">
            <span className="user-name">{adminUser?.name || 'Ahmed Sayed'}</span>
            <span className="user-role-badge">
              {adminUser?.role === 'SUPER_ADMIN' 
                ? (isRtl ? 'مدير عام النظام' : 'Super Admin')
                : (isRtl ? 'مسؤول مستودع' : 'Inventory Manager')}
            </span>
          </div>

          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
            title={isRtl ? 'تسجيل الخروج' : 'Logout'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
            <span>{isRtl ? 'خروج' : 'Logout'}</span>
          </button>
        </div>
      </div>
    </header>

    {modalOpen && (
      <div
        className="admin-search-modal-overlay"
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={() => setModalOpen(false)}
        role="dialog"
        aria-modal="true"
        aria-label={isRtl ? 'البحث الشامل في لوحة الإدارة' : 'Admin Global Search'}
      >
        <div className="admin-search-modal" onClick={(e) => e.stopPropagation()}>
          {/* Modal Top Search Bar */}
          <div className="asm-header">
            <div className="asm-input-row">
              <span className="asm-search-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
              </span>
              <input
                ref={modalInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={isRtl ? 'ابحث في المنتجات، الطلبات، العملاء، أو صفحات الإدارة...' : 'Search products, orders, customers, or admin pages...'}
              />
              {query && (
                <button
                  type="button"
                  className="asm-clear-btn"
                  onClick={() => {
                    setQuery('');
                    setProductResults([]);
                    setOrderResults([]);
                    modalInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
              <button
                type="button"
                className="asm-close-btn"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                {isRtl ? 'إغلاق (Esc)' : 'Esc'}
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="ags-filter-tabs">
              {[
                { key: 'all', label: isRtl ? 'الكل' : 'All', count: matchedRoutes.length + orderResults.length + customerResults.length + productResults.length },
                { key: 'products', label: isRtl ? 'المنتجات' : 'Products', count: productResults.length },
                { key: 'orders', label: isRtl ? 'الطلبات' : 'Orders', count: orderResults.length },
                { key: 'customers', label: isRtl ? 'العملاء' : 'Customers', count: customerResults.length },
                { key: 'routes', label: isRtl ? 'صفحات الإدارة' : 'Admin Pages', count: matchedRoutes.length },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`ags-tab-pill ${activeTab === tab.key ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.key)}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && <span className="ags-tab-count">{tab.count}</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Modal Scrollable Results */}
          <div className="asm-body">
            {query.trim().length === 0 && (
              <div className="ags-group">
                <div className="ags-group-title">
                  <span>{isRtl ? 'الوصول السريع لصفحات الإدارة' : 'Quick Jump to Admin Pages'}</span>
                </div>
                <div className="asm-quick-grid">
                  {ADMIN_ROUTES.map((route) => (
                    <Link
                      key={route.href}
                      href={route.href}
                      className="ags-item ags-rich-item"
                      onClick={() => setModalOpen(false)}
                    >
                      <div className="ags-icon-box icon-route">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                        </svg>
                      </div>
                      <div className="ags-item-body">
                        <div className="ags-item-top">
                          <span className="ags-item-main">{isRtl ? route.labelAr : route.labelEn}</span>
                          <span className="ags-type-badge badge-route">{isRtl ? 'صفحة' : 'Page'}</span>
                        </div>
                        <div className="ags-item-sub">
                          <span dir="ltr">{route.href}</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {searching && query.trim().length >= 2 && (
              <div className="ags-status">
                {isRtl ? 'جارٍ البحث في المنتجات والطلبات والعملاء...' : 'Searching products, orders & customers...'}
              </div>
            )}

            {!searching && !hasAnyResults && query.trim().length >= 2 && (
              <div className="ags-status">
                {isRtl ? 'لا توجد نتائج مطابقة لبحثك' : 'No matching results found'}
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'products') && productResults.length > 0 && (
              <div className="ags-group">
                <div className="ags-group-title">
                  <span>{isRtl ? 'المنتجات' : 'Products'}</span>
                  <Link href={`/admin/products?search=${encodeURIComponent(query.trim())}`} onClick={() => setModalOpen(false)}>
                    {isRtl ? 'عرض الكل' : 'View all'}
                  </Link>
                </div>
                {productResults.map((prod) => {
                  const thumb =
                    prod.images?.find((img) => img.is_primary)?.image_url ||
                    prod.images?.[0]?.image_url ||
                    '/assets/placeholder-tech.png';
                  const catName = prod.categories?.[0]
                    ? (isRtl ? prod.categories[0].name_ar : prod.categories[0].name_en)
                    : null;
                  const price = Number(prod.sale_price || prod.original_price || 0);
                  return (
                    <Link
                      key={prod.id}
                      href={`/admin/products/edit/${prod.id}`}
                      className="ags-item ags-rich-item"
                      onClick={() => setModalOpen(false)}
                    >
                      <div className="ags-thumb-box">
                        <img src={thumb} alt={prod.name_ar || prod.name_en || ''} />
                      </div>
                      <div className="ags-item-body">
                        <div className="ags-item-top">
                          <span className="ags-item-main">
                            {isRtl ? prod.name_ar || prod.name_en : prod.name_en || prod.name_ar}
                          </span>
                          <span className="ags-type-badge badge-product">
                            {catName ? `${isRtl ? 'منتج' : 'Product'} • ${catName}` : (isRtl ? 'منتج' : 'Product')}
                          </span>
                        </div>
                        <div className="ags-item-sub">
                          {prod.sku && <span>SKU: {prod.sku}</span>}
                          <span>{isRtl ? `المخزون: ${prod.stock_quantity ?? 0}` : `Stock: ${prod.stock_quantity ?? 0}`}</span>
                          <strong className="ags-price">{price.toLocaleString()} EGP</strong>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'orders') && orderResults.length > 0 && (
              <div className="ags-group">
                <div className="ags-group-title">
                  <span>{isRtl ? 'الطلبات' : 'Orders'}</span>
                  <Link href="/admin/orders" onClick={() => setModalOpen(false)}>
                    {isRtl ? 'عرض الكل' : 'View all'}
                  </Link>
                </div>
                {orderResults.map((ord) => (
                  <Link
                    key={ord.id}
                    href={`/admin/orders/${ord.id}`}
                    className="ags-item ags-rich-item"
                    onClick={() => setModalOpen(false)}
                  >
                    <div className="ags-icon-box icon-order">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                        <line x1="3" y1="6" x2="21" y2="6"></line>
                      </svg>
                    </div>
                    <div className="ags-item-body">
                      <div className="ags-item-top">
                        <span className="ags-item-main">
                          {ord.order_number || `#${ord.id}`} — {ord.customer_name}
                        </span>
                        <span className="ags-type-badge badge-order">
                          {isRtl ? 'طلب' : 'Order'} • {ord.order_status}
                        </span>
                      </div>
                      <div className="ags-item-sub">
                        <span>{ord.governorate || '—'}</span>
                        <span>{ord.customer_phone || ''}</span>
                        <strong className="ags-price">{Number(ord.total_amount || 0).toLocaleString()} EGP</strong>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'customers') && customerResults.length > 0 && (
              <div className="ags-group">
                <div className="ags-group-title">
                  <span>{isRtl ? 'العملاء' : 'Customers'}</span>
                </div>
                {customerResults.map((cust, idx) => (
                  <Link
                    key={`${cust.orderId}-${idx}`}
                    href={`/admin/orders/${cust.orderId}`}
                    className="ags-item ags-rich-item"
                    onClick={() => setModalOpen(false)}
                  >
                    <div className="ags-icon-box icon-customer">
                      {getInitials(cust.name)}
                    </div>
                    <div className="ags-item-body">
                      <div className="ags-item-top">
                        <span className="ags-item-main">{cust.name}</span>
                        <span className="ags-type-badge badge-customer">
                          {isRtl ? 'عميل' : 'Customer'}
                        </span>
                      </div>
                      <div className="ags-item-sub">
                        <span>{cust.phone || cust.email || '—'}</span>
                        {cust.governorate && <span>{cust.governorate}</span>}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'routes') && matchedRoutes.length > 0 && (
              <div className="ags-group">
                <div className="ags-group-title">
                  <span>{isRtl ? 'صفحات الإدارة' : 'Admin Pages'}</span>
                </div>
                {matchedRoutes.map((route) => (
                  <Link
                    key={route.href}
                    href={route.href}
                    className="ags-item ags-rich-item"
                    onClick={() => setModalOpen(false)}
                  >
                    <div className="ags-icon-box icon-route">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                      </svg>
                    </div>
                    <div className="ags-item-body">
                      <div className="ags-item-top">
                        <span className="ags-item-main">{isRtl ? route.labelAr : route.labelEn}</span>
                        <span className="ags-type-badge badge-route">
                          {isRtl ? 'صفحة إدارة' : 'Admin Page'}
                        </span>
                      </div>
                      <div className="ags-item-sub">
                        <span dir="ltr">{route.href}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    )}
    </>
  );
}
