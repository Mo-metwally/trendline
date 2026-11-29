'use client';

import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import './GlobalBrandLoader.scss';

/**
 * Normalizes pathname + search params (excluding `lang` and `_rsc`) into a canonical route key
 * so we accurately detect genuine route transitions without reacting to pure language toggles.
 */
function buildRouteKey(pathname = '/', rawSearch = '') {
  try {
    const cleanSearch = rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch;
    const sp = new URLSearchParams(cleanSearch);
    sp.delete('lang');
    sp.delete('_rsc');
    const entries = Array.from(sp.entries()).sort(([a], [b]) => a.localeCompare(b));
    const normalizedQs = new URLSearchParams(entries).toString();
    return normalizedQs ? `${pathname}?${normalizedQs}` : pathname;
  } catch (_e) {
    return pathname || '/';
  }
}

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
        <img src="/assets/logo.png" alt="TrendLine eg" className="tl-logo-layer tl-logo-color" />
      </div>
    </div>
  );
}

/**
 * Isolated URL observer wrapped in <Suspense fallback={null}>
 */
function RouteObserver({ onRouteCommit }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchStr = searchParams ? searchParams.toString() : '';
  const routeKey = buildRouteKey(pathname || '/', searchStr);

  useEffect(() => {
    if (pathname) {
      onRouteCommit(routeKey);
    }
  }, [pathname, routeKey, onRouteCommit]);

  return null;
}

/**
 * Global Site-Wide Logo Color-Fill Loader (Monochrome Grayscale -> Full Color L-to-R, No Text)
 * Single continuous pass on navigation: opens on link click, waits for Next.js route commit
 * + new page API fetches, then reveals the destination page once with zero double-loading.
 */
export default function GlobalBrandLoader() {
  const [visible, setVisible] = useState(true);
  const [fillPct, setFillPct] = useState(12);

  const gateActiveRef = useRef(true);
  const awaitingRouteCommitRef = useRef(false);
  const gateStartedAtRef = useRef(0);
  const settleTimerRef = useRef(null);
  const commitDelayTimerRef = useRef(null);
  const routeCommitSafetyTimerRef = useRef(null);
  const trickleIntervalRef = useRef(null);
  const failSafeTimerRef = useRef(null);
  const prevRouteKeyRef = useRef(null);

  const clearTimers = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (commitDelayTimerRef.current) {
      clearTimeout(commitDelayTimerRef.current);
      commitDelayTimerRef.current = null;
    }
    if (routeCommitSafetyTimerRef.current) {
      clearTimeout(routeCommitSafetyTimerRef.current);
      routeCommitSafetyTimerRef.current = null;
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
    if (!gateActiveRef.current || awaitingRouteCommitRef.current) return;
    const tracker = ensureGlobalFetchTracker();
    const started = tracker?.startedInCycle || 0;
    const completed = tracker?.completedInCycle || 0;

    setFillPct((prev) => {
      let target = prev;
      if (started > 0) {
        const ratio = Math.min(1, completed / started);
        target = Math.max(prev, Math.round(52 + ratio * 40));
      } else {
        target = Math.max(prev, 60);
      }
      return Math.min(92, target);
    });
  }, []);

  const startTrickle = useCallback(() => {
    if (trickleIntervalRef.current) clearInterval(trickleIntervalRef.current);
    trickleIntervalRef.current = setInterval(() => {
      if (!gateActiveRef.current) return;
      const waitingForRoute = awaitingRouteCommitRef.current;
      const cap = waitingForRoute ? 58 : 90;

      const tracker = ensureGlobalFetchTracker();
      const started = tracker?.startedInCycle || 0;
      const completed = tracker?.completedInCycle || 0;

      setFillPct((prev) => {
        if (prev >= cap) return prev;
        const ratioBoost =
          !waitingForRoute && started > 0 ? Math.round(52 + (completed / started) * 40) : 0;
        const step = prev < 40 ? 5 : prev < 70 ? 2.5 : 1.2;
        return Math.min(cap, Math.max(prev + step, ratioBoost));
      });
    }, 105);
  }, []);

  const revealPageContent = useCallback(() => {
    if (!gateActiveRef.current) return;
    gateActiveRef.current = false;
    awaitingRouteCommitRef.current = false;
    clearTimers();

    setFillPct(100);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setTimeout(() => {
          setVisible(false);
        }, 150);
      });
    });
  }, [clearTimers]);

  const scheduleSettleCheck = useCallback(() => {
    if (!gateActiveRef.current || typeof window === 'undefined') return;

    // Never close the loader while Next.js is still fetching/transitioning to the clicked route!
    if (awaitingRouteCommitRef.current) {
      return;
    }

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
    const minRemaining = Math.max(0, 240 - elapsed);
    const quietDelay = Math.max(140, minRemaining);

    settleTimerRef.current = setTimeout(() => {
      if (!gateActiveRef.current || awaitingRouteCommitRef.current) {
        return;
      }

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

      setTimeout(doneImgs, 380);
    }, quietDelay);
  }, [revealPageContent, syncProgressFromTracker]);

  const openPageGate = useCallback(
    ({ awaitingCommit = false } = {}) => {
      clearTimers();
      const tracker = ensureGlobalFetchTracker();
      tracker?.resetCycle?.();

      gateActiveRef.current = true;
      awaitingRouteCommitRef.current = awaitingCommit;
      gateStartedAtRef.current = typeof performance !== 'undefined' ? performance.now() : 0;
      setFillPct(14);
      setVisible(true);
      startTrickle();

      if (awaitingCommit) {
        // Safety release in case navigation is aborted or blocked before route commit
        routeCommitSafetyTimerRef.current = setTimeout(() => {
          if (awaitingRouteCommitRef.current) {
            awaitingRouteCommitRef.current = false;
            scheduleSettleCheck();
          }
        }, 5000);
      } else {
        scheduleSettleCheck();
      }

      failSafeTimerRef.current = setTimeout(() => {
        revealPageContent();
      }, 8000);
    },
    [clearTimers, revealPageContent, scheduleSettleCheck, startTrickle]
  );

  // Initial mount subscription
  useEffect(() => {
    if (!gateStartedAtRef.current && typeof performance !== 'undefined') {
      gateStartedAtRef.current = performance.now();
    }
    const tracker = ensureGlobalFetchTracker();
    if (!tracker) return undefined;

    const handleTrackerUpdate = () => {
      if (gateActiveRef.current && !awaitingRouteCommitRef.current) {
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

  // Route commit handler via <Suspense>-isolated RouteObserver
  const handleRouteCommit = useCallback(
    (nextRouteKey) => {
      if (prevRouteKeyRef.current === null) {
        prevRouteKeyRef.current = nextRouteKey;
        if (gateActiveRef.current && !awaitingRouteCommitRef.current) {
          scheduleSettleCheck();
        }
        return;
      }

      if (prevRouteKeyRef.current !== nextRouteKey) {
        prevRouteKeyRef.current = nextRouteKey;

        if (routeCommitSafetyTimerRef.current) {
          clearTimeout(routeCommitSafetyTimerRef.current);
          routeCommitSafetyTimerRef.current = null;
        }

        if (gateActiveRef.current) {
          // Gate is ALREADY open from link click — continue the SAME single loader smoothly!
          awaitingRouteCommitRef.current = false;
          const tracker = ensureGlobalFetchTracker();
          tracker?.resetCycle?.();
          setFillPct((prev) => Math.max(prev, 56));
        } else {
          // Programmatic router.push() or browser Back/Forward without link click
          openPageGate({ awaitingCommit: false });
        }

        // Allow newly mounted page's useEffect API fetches to fire before checking settle
        if (commitDelayTimerRef.current) {
          clearTimeout(commitDelayTimerRef.current);
        }
        commitDelayTimerRef.current = setTimeout(() => {
          commitDelayTimerRef.current = null;
          scheduleSettleCheck();
        }, 90);
      } else if (gateActiveRef.current && !awaitingRouteCommitRef.current) {
        scheduleSettleCheck();
      }
    },
    [openPageGate, scheduleSettleCheck]
  );

  // Instant activation on genuine internal route link click
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const handleDocumentClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const anchor = e.target?.closest?.('a[href]');
      if (!anchor) return;

      // Ignore clicks on buttons/inputs nested inside a card <Link> (e.g. Add to Cart / Share / Copy)
      const nestedControl = e.target?.closest?.('button, input, select, textarea, label');
      if (nestedControl && anchor.contains(nestedControl)) {
        return;
      }

      if (
        anchor.target === '_blank' ||
        anchor.hasAttribute('download') ||
        anchor.hasAttribute('data-no-loader')
      ) {
        return;
      }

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

        const currentRouteKey = buildRouteKey(window.location.pathname, window.location.search);
        const targetRouteKey = buildRouteKey(targetUrl.pathname, targetUrl.search);

        // Same route (e.g. clicking Home while on Home, or jumping to #contact-section on Home) -> do not open loader
        if (targetRouteKey === currentRouteKey) {
          return;
        }

        // Only open once per click; keep it open until RouteObserver commits targetRouteKey!
        if (!gateActiveRef.current) {
          openPageGate({ awaitingCommit: true });
        } else {
          awaitingRouteCommitRef.current = true;
        }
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
        <RouteObserver onRouteCommit={handleRouteCommit} />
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
            alt="TrendLine eg"
            className="tl-logo-layer tl-logo-color"
          />
        </div>
      </div>
    </>
  );
}
