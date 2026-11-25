'use client';

import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { usePathname } from 'next/navigation';
import './GlobalBrandLoader.scss';

/**
 * Installs an idempotent global fetch tracker on `window.__tlFetchTracker`
 * Tracks active, started, and completed GET API requests to drive real 0->100% progress.
 */
function ensureGlobalFetchTracker() {
  if (typeof window === 'undefined') return null;
  if (window.__tlFetchTracker) {
    if (typeof window.__tlFetchTracker.resetCycle !== 'function') {
      window.__tlFetchTracker.startedInCycle = window.__tlFetchTracker.activeCount || 0;
      window.__tlFetchTracker.completedInCycle = 0;
      window.__tlFetchTracker.resetCycle = function resetCycle() {
        this.startedInCycle = this.activeCount || 0;
        this.completedInCycle = 0;
      };
    }
    return window.__tlFetchTracker;
  }

  const tracker = {
    activeCount: 0,
    startedInCycle: 0,
    completedInCycle: 0,
    lastActivityAt: Date.now(),
    listeners: new Set(),
    resetCycle() {
      tracker.startedInCycle = tracker.activeCount;
      tracker.completedInCycle = 0;
    },
    notify() {
      tracker.lastActivityAt = Date.now();
      tracker.listeners.forEach((fn) => {
        try {
          fn(tracker);
        } catch (_e) {
          // ignore listener error
        }
      });
    },
  };

  const shouldTrackRequest = (input, init) => {
    try {
      const rawUrl =
        typeof input === 'string'
          ? input
          : input && typeof input === 'object' && 'url' in input
          ? input.url
          : String(input || '');
      if (!rawUrl) return false;

      const method = String(
        init?.method || (typeof input === 'object' && input?.method) || 'GET'
      ).toUpperCase();

      if (method !== 'GET') return false;

      const headers = init?.headers;
      if (headers) {
        if (typeof headers.get === 'function' && headers.get('Next-Router-Prefetch')) {
          return false;
        }
        if (
          typeof headers === 'object' &&
          (headers['Next-Router-Prefetch'] || headers['next-router-prefetch'])
        ) {
          return false;
        }
      }

      if (!rawUrl.includes('/api/')) return false;
      if (
        rawUrl.includes('/search-suggestions') ||
        rawUrl.includes('/check-unique') ||
        rawUrl.includes('/generate-codes')
      ) {
        return false;
      }

      return true;
    } catch (_e) {
      return false;
    }
  };

  const origFetch = window.fetch.bind(window);
  window.fetch = async function trackedFetch(input, init) {
    if (!shouldTrackRequest(input, init)) {
      return origFetch(input, init);
    }

    tracker.activeCount += 1;
    tracker.startedInCycle += 1;
    tracker.notify();

    let decremented = false;
    const finishOne = () => {
      if (decremented) return;
      decremented = true;
      tracker.activeCount = Math.max(0, tracker.activeCount - 1);
      tracker.completedInCycle += 1;
      tracker.notify();
    };

    try {
      const response = await origFetch(input, init);

      if (response && typeof response.json === 'function') {
        const origJson = response.json.bind(response);
        let jsonCalled = false;
        response.json = async function trackedJson(...args) {
          jsonCalled = true;
          try {
            return await origJson(...args);
          } finally {
            setTimeout(finishOne, 16);
          }
        };

        setTimeout(() => {
          if (!jsonCalled) finishOne();
        }, 120);
      } else {
        finishOne();
      }

      return response;
    } catch (err) {
      finishOne();
      throw err;
    }
  };

  window.__tlFetchTracker = tracker;
  return tracker;
}

/**
 * Pure Logo Color-Fill Fallback (for Next.js loading.jsx & Suspense boundaries — zero text)
 */
export function BrandLogoFallback() {
  return (
    <div className="tl-global-brand-loader is-static-fallback" role="status" aria-label="Loading">
      <div className="tl-logo-fill-stage is-indeterminate" dir="ltr">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/logo.png" alt="" aria-hidden="true" className="tl-logo-layer tl-logo-mono" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/logo.png" alt="TRENDLINE" className="tl-logo-layer tl-logo-color" />
      </div>
    </div>
  );
}

/**
 * Isolated URL observer wrapped in <Suspense fallback={null}>
 */
function PathnameObserver({ onRouteCommit }) {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) {
      onRouteCommit(pathname);
    }
  }, [pathname, onRouteCommit]);

  return null;
}

/**
 * Global Site-Wide Logo Color-Fill Loader (Monochrome Grayscale -> Full Color L-to-R, No Text)
 * Stays visible until all page fetches complete and content renders into the DOM.
 */
export default function GlobalBrandLoader() {
  const [visible, setVisible] = useState(true);
  const [fillPct, setFillPct] = useState(12);

  const gateActiveRef = useRef(true);
  const gateStartedAtRef = useRef(0);
  const settleTimerRef = useRef(null);
  const trickleIntervalRef = useRef(null);
  const failSafeTimerRef = useRef(null);
  const prevPathnameRef = useRef(null);

  const clearTimers = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (trickleIntervalRef.current) {
      clearInterval(trickleIntervalRef.current);
      trickleIntervalRef.current = null;
    }
    if (failSafeTimerRef.current) {
      clearTimeout(failSafeTimerRef.current);
      failSafeTimerRef.current = null;
    }
  }, []);

  const syncProgressFromTracker = useCallback(() => {
    if (!gateActiveRef.current) return;
    const tracker = ensureGlobalFetchTracker();
    const started = tracker?.startedInCycle || 0;
    const completed = tracker?.completedInCycle || 0;

    setFillPct((prev) => {
      let target = prev;
      if (started > 0) {
        // Real ratio mapped to 18% -> 90% range while in flight
        const ratio = Math.min(1, completed / started);
        target = Math.max(prev, Math.round(18 + ratio * 72));
      } else {
        target = Math.max(prev, 24);
      }
      return Math.min(90, target);
    });
  }, []);

  const startTrickle = useCallback(() => {
    if (trickleIntervalRef.current) clearInterval(trickleIntervalRef.current);
    trickleIntervalRef.current = setInterval(() => {
      if (!gateActiveRef.current) return;
      const tracker = ensureGlobalFetchTracker();
      const started = tracker?.startedInCycle || 0;
      const completed = tracker?.completedInCycle || 0;

      setFillPct((prev) => {
        if (prev >= 90) return prev;
        const ratioBoost = started > 0 ? Math.round(18 + (completed / started) * 72) : 0;
        const step = prev < 50 ? 6 : prev < 75 ? 3 : 1.2;
        return Math.min(90, Math.max(prev + step, ratioBoost));
      });
    }, 110);
  }, []);

  const revealPageContent = useCallback(() => {
    if (!gateActiveRef.current) return;
    gateActiveRef.current = false;
    clearTimers();

    // Fill logo 100% left-to-right in full color, wait for paint + brief visual completion beat, then fade out
    setFillPct(100);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setTimeout(() => {
          setVisible(false);
        }, 180);
      });
    });
  }, [clearTimers]);

  const scheduleSettleCheck = useCallback(() => {
    if (!gateActiveRef.current || typeof window === 'undefined') return;

    syncProgressFromTracker();

    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }

    const tracker = ensureGlobalFetchTracker();
    if (tracker && tracker.activeCount > 0) {
      return;
    }

    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    const elapsed = gateStartedAtRef.current > 0 ? now - gateStartedAtRef.current : 0;
    const minRemaining = Math.max(0, 320 - elapsed);
    const quietDelay = Math.max(200, minRemaining);

    settleTimerRef.current = setTimeout(() => {
      const currentTracker = ensureGlobalFetchTracker();
      if (currentTracker && currentTracker.activeCount > 0) {
        return;
      }

      const pendingImgs = Array.from(document.querySelectorAll('main img, .cats-container img'))
        .slice(0, 8)
        .filter((img) => !img.complete && img.currentSrc !== '');

      if (pendingImgs.length === 0) {
        revealPageContent();
        return;
      }

      let resolved = false;
      const doneImgs = () => {
        if (resolved) return;
        resolved = true;
        revealPageContent();
      };

      let remaining = pendingImgs.length;
      const onImgDone = () => {
        remaining -= 1;
        setFillPct((prev) => Math.min(96, prev + 3));
        if (remaining <= 0) doneImgs();
      };

      pendingImgs.forEach((img) => {
        img.addEventListener('load', onImgDone, { once: true });
        img.addEventListener('error', onImgDone, { once: true });
      });

      setTimeout(doneImgs, 450);
    }, quietDelay);
  }, [revealPageContent, syncProgressFromTracker]);

  const openPageGate = useCallback(() => {
    clearTimers();
    const tracker = ensureGlobalFetchTracker();
    tracker?.resetCycle?.();

    gateActiveRef.current = true;
    gateStartedAtRef.current = typeof performance !== 'undefined' ? performance.now() : 0;
    setFillPct(10);
    setVisible(true);
    startTrickle();

    failSafeTimerRef.current = setTimeout(() => {
      revealPageContent();
    }, 8000);

    scheduleSettleCheck();
  }, [clearTimers, revealPageContent, scheduleSettleCheck, startTrickle]);

  // Initial mount subscription
  useEffect(() => {
    if (!gateStartedAtRef.current && typeof performance !== 'undefined') {
      gateStartedAtRef.current = performance.now();
    }
    const tracker = ensureGlobalFetchTracker();
    if (!tracker) return undefined;

    const handleTrackerUpdate = () => {
      if (gateActiveRef.current) {
        scheduleSettleCheck();
      }
    };

    tracker.listeners.add(handleTrackerUpdate);
    startTrickle();
    failSafeTimerRef.current = setTimeout(() => {
      revealPageContent();
    }, 8000);
    scheduleSettleCheck();

    return () => {
      tracker.listeners.delete(handleTrackerUpdate);
      clearTimers();
    };
  }, [clearTimers, revealPageContent, scheduleSettleCheck, startTrickle]);

  // Route commit handler via <Suspense>-isolated PathnameObserver
  const handleRouteCommit = useCallback(
    (nextPathname) => {
      if (prevPathnameRef.current === null) {
        prevPathnameRef.current = nextPathname;
        if (gateActiveRef.current) {
          scheduleSettleCheck();
        }
        return;
      }
      if (prevPathnameRef.current !== nextPathname) {
        prevPathnameRef.current = nextPathname;
        openPageGate();
      } else if (gateActiveRef.current) {
        scheduleSettleCheck();
      }
    },
    [openPageGate, scheduleSettleCheck]
  );

  // Instant zero-latency activation on internal navigation link click
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const handleDocumentClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const anchor = e.target?.closest?.('a[href]');
      if (!anchor) return;
      if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href') || '';
      if (
        !rawHref ||
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('javascript:')
      ) {
        return;
      }

      try {
        const targetUrl = new URL(rawHref, window.location.origin);
        if (targetUrl.origin !== window.location.origin) return;

        const samePath = targetUrl.pathname === window.location.pathname;
        const sameSearch = targetUrl.search === window.location.search;
        if (samePath && sameSearch) return;
        if (samePath && targetUrl.pathname !== '/search' && targetUrl.pathname !== '/products') {
          return;
        }

        openPageGate();
      } catch (_err) {
        // ignore invalid href
      }
    };

    document.addEventListener('click', handleDocumentClick, true);
    return () => document.removeEventListener('click', handleDocumentClick, true);
  }, [openPageGate]);

  return (
    <>
      <Suspense fallback={null}>
        <PathnameObserver onRouteCommit={handleRouteCommit} />
      </Suspense>

      <div
        suppressHydrationWarning
        className={`tl-global-brand-loader ${visible ? 'is-visible' : 'is-hidden'}`}
        aria-hidden={!visible}
        role="status"
        aria-label="Loading"
      >
        <div
          className="tl-logo-fill-stage"
          dir="ltr"
          style={{ '--tl-fill': `${Math.max(0, Math.min(100, fillPct))}%` }}
        >
          {/* Base Monochrome Grayscale Logo */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/logo.png"
            alt=""
            aria-hidden="true"
            className="tl-logo-layer tl-logo-mono"
          />

          {/* Progressive Full-Color Logo Filling Left -> Right */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/logo.png"
            alt="TRENDLINE"
            className="tl-logo-layer tl-logo-color"
          />
        </div>
      </div>
    </>
  );
}
