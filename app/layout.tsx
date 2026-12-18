import type { Metadata, Viewport } from 'next';
import './globals.css';
import Providers from './providers';
import { SEO_BRAND, buildAlternates, buildGlobalJsonLd, toAbsoluteUrl } from '@/src/utils/seoConfig';

export const viewport: Viewport = {
  themeColor: '#0057C2',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SEO_BRAND.siteUrl),
  title: {
    default:
      'ترندلاين | Trendline — أول وأفضل متجر إلكتروني معتمد لأجهزة تكنولوجيا المعلومات في مصر',
    template: '%s | ترندلاين Trendline',
  },
  description: SEO_BRAND.coreDescriptionAr,
  keywords: SEO_BRAND.coreKeywords,
  applicationName: 'Trendline',
  authors: [{ name: 'Trendline', url: SEO_BRAND.siteUrl }],
  creator: 'Trendline',
  publisher: 'Trendline',
  category: 'technology',
  icons: {
    icon: [
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    shortcut: ['/favicon.ico'],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  manifest: '/site.webmanifest',
  alternates: buildAlternates('/'),
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    title: 'ترندلاين | Trendline — أول وأفضل متجر إلكتروني معتمد لأجهزة تكنولوجيا المعلومات في مصر',
    description: SEO_BRAND.shortDescriptionAr,
    url: SEO_BRAND.siteUrl,
    siteName: SEO_BRAND.siteNameAr,
    locale: 'ar_EG',
    alternateLocale: ['en_US'],
    type: 'website',
    images: [
      {
        url: toAbsoluteUrl(SEO_BRAND.defaultOgImage),
        width: 1200,
        height: 630,
        alt: SEO_BRAND.siteNameAr,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ترندلاين | Trendline — أول وأفضل متجر إلكتروني معتمد لأجهزة تكنولوجيا المعلومات في مصر',
    description: SEO_BRAND.shortDescriptionAr,
    images: [toAbsoluteUrl(SEO_BRAND.defaultOgImage)],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
};

const GLOBAL_JSON_LD = JSON.stringify(buildGlobalJsonLd());

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head suppressHydrationWarning>
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  if (typeof window === 'undefined' || window.__tlExtShieldActive) return;
                  window.__tlExtShieldActive = true;

                  // 0. Early Fetch Tracker so initial mount fetches are captured before React parent effects run
                  if (!window.__tlFetchTracker && typeof window.fetch === 'function') {
                    var tracker = {
                      activeCount: 0,
                      startedInCycle: 0,
                      completedInCycle: 0,
                      lastActivityAt: Date.now(),
                      listeners: new Set(),
                      resetCycle: function() {
                        tracker.startedInCycle = tracker.activeCount;
                        tracker.completedInCycle = 0;
                      },
                      notify: function() {
                        tracker.lastActivityAt = Date.now();
                        tracker.listeners.forEach(function(fn) {
                          try { fn(tracker); } catch (e) {}
                        });
                      }
                    };
                    var origFetch = window.fetch.bind(window);
                    window.fetch = function(input, init) {
                      var url = typeof input === 'string' ? input : (input && input.url) || '';
                      if (url.indexOf('/api/') !== -1) {
                        try {
                          var sp = new URLSearchParams(window.location.search);
                          var activeLang = sp.get('lang') || localStorage.getItem('trendline_lang') || 'ar';
                          if (activeLang === 'ar' || activeLang === 'en') {
                            var nextInit = init ? Object.assign({}, init) : {};
                            var hdrs = new Headers(nextInit.headers || (typeof input === 'object' && input && input.headers) || undefined);
                            if (!hdrs.has('x-app-locale')) {
                              hdrs.set('x-app-locale', activeLang);
                            }
                            nextInit.headers = hdrs;
                            init = nextInit;
                          }
                        } catch (e) {}
                      }
                      var method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
                      var isPrefetch = init && init.headers && (
                        (typeof init.headers.get === 'function' && init.headers.get('Next-Router-Prefetch')) ||
                        init.headers['Next-Router-Prefetch'] ||
                        init.headers['next-router-prefetch']
                      );
                      var shouldTrack = method === 'GET' && !isPrefetch && url.indexOf('/api/') !== -1 &&
                        url.indexOf('/search-suggestions') === -1 &&
                        url.indexOf('/check-unique') === -1 &&
                        url.indexOf('/generate-codes') === -1;

                      if (!shouldTrack) return origFetch(input, init);

                      tracker.activeCount += 1;
                      tracker.startedInCycle += 1;
                      tracker.notify();
                      var done = false;
                      var finish = function() {
                        if (done) return;
                        done = true;
                        tracker.activeCount = Math.max(0, tracker.activeCount - 1);
                        tracker.completedInCycle += 1;
                        tracker.notify();
                      };

                      return origFetch(input, init).then(function(res) {
                        if (res && typeof res.json === 'function') {
                          var origJson = res.json.bind(res);
                          var jsonCalled = false;
                          res.json = function() {
                            jsonCalled = true;
                            return origJson.apply(res, arguments).finally(function() {
                              setTimeout(finish, 16);
                            });
                          };
                          setTimeout(function() { if (!jsonCalled) finish(); }, 120);
                        } else {
                          finish();
                        }
                        return res;
                      }, function(err) {
                        finish();
                        throw err;
                      });
                    };
                    window.__tlFetchTracker = tracker;
                  }

                  // 1. Ignore uncaught errors originating from third-party browser extensions
                  window.addEventListener('error', function(event) {
                    var src = (event && (event.filename || (event.error && event.error.stack))) || '';
                    if (
                      src.indexOf('chrome-extension://') !== -1 ||
                      src.indexOf('moz-extension://') !== -1 ||
                      src.indexOf('safari-extension://') !== -1
                    ) {
                      event.stopImmediatePropagation();
                      event.preventDefault();
                      return true;
                    }
                  }, true);

                  window.addEventListener('unhandledrejection', function(event) {
                    var reason = event && event.reason;
                    var stack = (reason && (reason.stack || reason.message)) || '';
                    if (
                      stack.indexOf('chrome-extension://') !== -1 ||
                      stack.indexOf('moz-extension://') !== -1 ||
                      stack.indexOf('safari-extension://') !== -1
                    ) {
                      event.stopImmediatePropagation();
                      event.preventDefault();
                    }
                  }, true);

                  // 2. Strip extension-injected attributes (e.g. Bitdefender bis_skin_checked, Chrome fdprocessedid)
                  // Note: Content scripts run in an isolated world so patching setAttribute alone is bypassed;
                  // wrapping Element.prototype.attributes + MutationObserver guarantees clean DOM before React diffs.
                  var isExtAttr = function(name) {
                    return typeof name === 'string' && (name.indexOf('bis_') === 0 || name === 'fdprocessedid');
                  };

                  var origSetAttribute = Element.prototype.setAttribute;
                  var origRemoveAttribute = Element.prototype.removeAttribute;
                  Element.prototype.setAttribute = function(name, value) {
                    if (isExtAttr(name)) return;
                    return origSetAttribute.apply(this, arguments);
                  };

                  var attrProto = Element.prototype;
                  var attrDesc = Object.getOwnPropertyDescriptor(attrProto, 'attributes');
                  if (!attrDesc && typeof Node !== 'undefined') {
                    attrProto = Node.prototype;
                    attrDesc = Object.getOwnPropertyDescriptor(attrProto, 'attributes');
                  }
                  if (attrDesc && attrDesc.get) {
                    var origAttributesGet = attrDesc.get;
                    Object.defineProperty(attrProto, 'attributes', {
                      configurable: true,
                      enumerable: attrDesc.enumerable,
                      get: function() {
                        var attrs = origAttributesGet.call(this);
                        if (attrs && attrs.length) {
                          for (var i = attrs.length - 1; i >= 0; i--) {
                            var attrName = attrs[i] && attrs[i].name;
                            if (isExtAttr(attrName)) {
                              origRemoveAttribute.call(this, attrName);
                            }
                          }
                        }
                        return attrs;
                      }
                    });
                  }

                  var cleanExtAttrs = function(root) {
                    var scope = root && root.querySelectorAll ? root : document;
                    if (root && root.nodeType === 1 && root.attributes) {
                      void root.attributes;
                    }
                    var els = scope.querySelectorAll('[bis_skin_checked],[bis_register],[bis_size],[bis_id],[fdprocessedid]');
                    for (var i = 0; i < els.length; i++) {
                      void els[i].attributes;
                    }
                  };

                  cleanExtAttrs(document);

                  if (typeof MutationObserver !== 'undefined' && document.documentElement) {
                    var observer = new MutationObserver(function(mutations) {
                      for (var m = 0; m < mutations.length; m++) {
                        var mut = mutations[m];
                        if (mut.type === 'attributes' && isExtAttr(mut.attributeName) && mut.target) {
                          origRemoveAttribute.call(mut.target, mut.attributeName);
                        } else if (mut.type === 'childList' && mut.addedNodes) {
                          for (var n = 0; n < mut.addedNodes.length; n++) {
                            var node = mut.addedNodes[n];
                            if (node && node.nodeType === 1) {
                              cleanExtAttrs(node);
                            }
                          }
                        }
                      }
                    });
                    observer.observe(document.documentElement, {
                      attributes: true,
                      attributeFilter: ['bis_skin_checked', 'bis_register', 'bis_size', 'bis_id', 'fdprocessedid'],
                      childList: true,
                      subtree: true
                    });
                    window.addEventListener('load', function() {
                      setTimeout(function() { observer.disconnect(); }, 10000);
                    }, { once: true });
                  }

                  document.addEventListener('DOMContentLoaded', function() {
                    cleanExtAttrs(document);
                  });
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: GLOBAL_JSON_LD }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
