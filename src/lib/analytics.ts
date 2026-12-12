import type { TrackingSettings } from '../types/store.ts';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

let initializedPixelId = '';
let initializedGa4Id = '';
const trackedPurchases = new Set<string>();

export function initTrackingScripts(settings: TrackingSettings | undefined, hasConsent: boolean) {
  if (!hasConsent || !settings) return;

  if (settings.metaPixelId && settings.metaPixelId !== initializedPixelId) {
    const pixelId = settings.metaPixelId.trim();
    if (/^\d{8,20}$/.test(pixelId)) {
      initializedPixelId = pixelId;
      (function (f: Window, b: Document, e: string, v: string) {
        if (f.fbq) return;
        const n: ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue: unknown[][]; push: unknown; loaded: boolean; version: string } = function (...args: unknown[]) {
          if (n.callMethod) {
            n.callMethod(...args);
          } else {
            n.queue.push(args);
          }
        } as never;
        if (!f._fbq) f._fbq = n;
        n.push = n;
        n.loaded = true;
        n.version = '2.0';
        n.queue = [];
        f.fbq = n;
        const t = b.createElement(e) as HTMLScriptElement;
        t.async = true;
        t.src = v;
        const s = b.getElementsByTagName(e)[0];
        s?.parentNode?.insertBefore(t, s);
      })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      window.fbq?.('init', pixelId);
      window.fbq?.('track', 'PageView');
    }
  }

  if (settings.ga4MeasurementId && settings.ga4MeasurementId !== initializedGa4Id) {
    const gaId = settings.ga4MeasurementId.trim();
    if (/^G-[A-Z0-9]{6,14}$/i.test(gaId)) {
      initializedGa4Id = gaId;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function (...args: unknown[]) {
        window.dataLayer?.push(args);
      };
      window.gtag('js', new Date());
      window.gtag('config', gaId);

      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
      document.head.appendChild(script);
    }
  }
}

export function trackPageView(path: string, hasConsent: boolean) {
  if (!hasConsent) return;
  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'PageView');
  }
  if (initializedGa4Id && window.gtag) {
    window.gtag('event', 'page_view', { page_path: path });
  }
}

export function trackViewContent(
  params: { id: number; name: string; category: string; priceLkr: number },
  hasConsent: boolean,
) {
  if (!hasConsent) return;
  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'ViewContent', {
      content_ids: [String(params.id)],
      content_name: params.name,
      content_category: params.category,
      content_type: 'product',
      currency: 'LKR',
      value: params.priceLkr,
    });
  }
  if (initializedGa4Id && window.gtag) {
    window.gtag('event', 'view_item', {
      currency: 'LKR',
      value: params.priceLkr,
      items: [{ item_id: String(params.id), item_name: params.name, item_category: params.category, price: params.priceLkr }],
    });
  }
}

export function trackAddToCart(
  params: { id: number; name: string; variant: string; priceLkr: number; quantity: number },
  hasConsent: boolean,
) {
  if (!hasConsent) return;
  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'AddToCart', {
      content_ids: [String(params.id)],
      content_name: `${params.name} (${params.variant})`,
      content_type: 'product',
      currency: 'LKR',
      value: params.priceLkr * params.quantity,
    });
  }
  if (initializedGa4Id && window.gtag) {
    window.gtag('event', 'add_to_cart', {
      currency: 'LKR',
      value: params.priceLkr * params.quantity,
      items: [{ item_id: String(params.id), item_name: params.name, item_variant: params.variant, price: params.priceLkr, quantity: params.quantity }],
    });
  }
}

export function trackSearch(query: string, hasConsent: boolean) {
  if (!hasConsent || !query.trim()) return;
  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'Search', { search_string: query });
  }
  if (initializedGa4Id && window.gtag) {
    window.gtag('event', 'search', { search_term: query });
  }
}

export function trackInitiateCheckout(totalLkr: number, itemCount: number, hasConsent: boolean) {
  if (!hasConsent) return;
  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'InitiateCheckout', {
      currency: 'LKR',
      value: totalLkr,
      num_items: itemCount,
    });
  }
  if (initializedGa4Id && window.gtag) {
    window.gtag('event', 'begin_checkout', { currency: 'LKR', value: totalLkr });
  }
}

export function trackAddPaymentInfo(method: string, totalLkr: number, hasConsent: boolean) {
  if (!hasConsent) return;
  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'AddPaymentInfo', {
      currency: 'LKR',
      value: totalLkr,
      payment_type: method,
    });
  }
  if (initializedGa4Id && window.gtag) {
    window.gtag('event', 'add_payment_info', { currency: 'LKR', value: totalLkr, payment_type: method });
  }
}

export function trackLead(source: string, hasConsent: boolean) {
  if (!hasConsent) return;
  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'Lead', { content_name: source });
  }
  if (initializedGa4Id && window.gtag) {
    window.gtag('event', 'generate_lead', { event_label: source });
  }
}

export function trackConfirmedPurchase(
  orderNumber: string,
  totalLkr: number,
  paymentStatus: string,
  hasConsent: boolean,
) {
  if (!hasConsent) return;
  if (paymentStatus !== 'paid') return;
  if (trackedPurchases.has(orderNumber)) return;
  trackedPurchases.add(orderNumber);

  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'Purchase', {
      currency: 'LKR',
      value: totalLkr,
      order_id: orderNumber,
    }, { eventID: `purchase_${orderNumber}` });
  }
  if (initializedGa4Id && window.gtag) {
    window.gtag('event', 'purchase', {
      transaction_id: orderNumber,
      currency: 'LKR',
      value: totalLkr,
    });
  }
}
