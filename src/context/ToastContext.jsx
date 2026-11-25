'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  FaCircleCheck,
  FaCircleXmark,
  FaTriangleExclamation,
  FaCircleInfo,
  FaXmark,
} from 'react-icons/fa6';
import { translateSystemMessage } from '@/src/utils/messageTranslator';
import './Toast.scss';

const ToastContext = createContext(null);

function detectActiveSiteLang() {
  if (typeof window === 'undefined') return 'ar';
  try {
    const sp = new URLSearchParams(window.location.search);
    const qLang = sp.get('lang');
    if (qLang === 'ar' || qLang === 'en') return qLang;

    // Admin panel maintains its own language toggle in localStorage (`admin_lang`) if on /admin
    if (window.location.pathname.startsWith('/admin')) {
      const adminLang = localStorage.getItem('admin_lang') || localStorage.getItem('trendline_admin_lang');
      if (adminLang === 'ar' || adminLang === 'en') return adminLang;
    }

    const stored = localStorage.getItem('trendline_lang');
    if (stored === 'ar' || stored === 'en') return stored;

    const docLang = document.documentElement?.getAttribute('lang');
    if (docLang === 'ar' || docLang === 'en') return docLang;
  } catch (_e) {
    // ignore
  }
  return 'ar';
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [siteLang, setSiteLang] = useState('ar');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const sync = (e) => {
      const next = e?.detail === 'ar' || e?.detail === 'en' ? e.detail : detectActiveSiteLang();
      setSiteLang(next);
    };
    sync();
    window.addEventListener('trendline_lang_changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('trendline_lang_changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, message, type = 'info', duration = 5000 }) => {
      const activeLang = detectActiveSiteLang();
      setSiteLang(activeLang);

      const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newToast = {
        id,
        rawTitle: title || '',
        rawMessage: message || '',
        type, // 'success' | 'error' | 'warning' | 'info'
        duration,
      };

      setToasts((prev) => [newToast, ...prev].slice(0, 5));

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }

      return id;
    },
    [removeToast]
  );

  const success = useCallback(
    (message, title = '') => addToast({ message, title, type: 'success' }),
    [addToast]
  );

  const error = useCallback(
    (message, title = '') => addToast({ message, title, type: 'error', duration: 7000 }),
    [addToast]
  );

  const warning = useCallback(
    (message, title = '') => addToast({ message, title, type: 'warning', duration: 6000 }),
    [addToast]
  );

  const info = useCallback(
    (message, title = '') => addToast({ message, title, type: 'info' }),
    [addToast]
  );

  const getToastIcon = (type) => {
    switch (type) {
      case 'success':
        return <FaCircleCheck className="toast-icon success" />;
      case 'error':
        return <FaCircleXmark className="toast-icon error" />;
      case 'warning':
        return <FaTriangleExclamation className="toast-icon warning" />;
      case 'info':
      default:
        return <FaCircleInfo className="toast-icon info" />;
    }
  };

  const isRtl = siteLang !== 'en';

  return (
    <ToastContext.Provider value={{ addToast, removeToast, success, error, warning, info }}>
      {children}
      <div
        className="trendline-toast-viewport"
        dir={isRtl ? 'rtl' : 'ltr'}
        aria-live="polite"
        suppressHydrationWarning
      >
        {toasts.map((toast) => {
          const localizedTitle = toast.rawTitle
            ? translateSystemMessage(toast.rawTitle, siteLang)
            : '';
          const localizedMessage = translateSystemMessage(toast.rawMessage, siteLang);

          return (
            <div
              key={toast.id}
              className={`trendline-toast-item toast-${toast.type}`}
              role="alert"
            >
              <span className="toast-accent-strip" aria-hidden="true" />
              <div className="toast-icon-wrapper">{getToastIcon(toast.type)}</div>
              <div className="toast-content-wrapper">
                {localizedTitle && <h5 className="toast-title">{localizedTitle}</h5>}
                <p className="toast-message">{localizedMessage}</p>
              </div>
              <button
                type="button"
                className="toast-close-btn"
                onClick={() => removeToast(toast.id)}
                aria-label={isRtl ? 'إغلاق الإشعار' : 'Close notification'}
              >
                <FaXmark />
              </button>
              <div
                className="toast-progress-bar"
                style={{ animationDuration: `${toast.duration}ms` }}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    return {
      success: (msg) => console.log('[Toast Success]:', msg),
      error: (msg) => console.error('[Toast Error]:', msg),
      warning: (msg) => console.warn('[Toast Warning]:', msg),
      info: (msg) => console.info('[Toast Info]:', msg),
      addToast: () => {},
      removeToast: () => {},
    };
  }
  return context;
}
