import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Globe, MessageCircle, ShieldCheck } from 'lucide-react';
import { AccountModal } from './components/AccountModal.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutPage } from './components/CheckoutPage.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './components/HomePage.tsx';
import { AboutPage, ContactPage, LegalPage } from './components/InfoPages.tsx';
import { Navbar } from './components/Navbar.tsx';
import { ProductDetailPage } from './components/ProductDetailPage.tsx';
import { QuickViewModal } from './components/QuickViewModal.tsx';
import { ShopPage } from './components/ShopPage.tsx';
import { TrackOrderPage } from './components/TrackOrderPage.tsx';
import { WishlistPage } from './components/WishlistPage.tsx';
import {
  initTrackingScripts,
  trackAddPaymentInfo,
  trackAddToCart,
  trackConfirmedPurchase,
  trackInitiateCheckout,
  trackLead,
  trackPageView,
  trackSearch,
  trackViewContent,
} from './lib/analytics.ts';
import { auth } from './lib/firebase.ts';
import { updateSeoMetadata } from './lib/seo.ts';
import type {
  CartItem,
  Category,
  GatewayStatus,
  LegalSettings,
  PaymentSettings,
  Product,
  ProductVariant,
  ShippingRule,
  StoreSettings,
  TrackingSettings,
  UserSession,
} from './types/store.ts';

interface BootstrapPayload {
  categories: Category[];
  products: Product[];
  shippingRules: ShippingRule[];
  settings: {
    store: StoreSettings;
    payment: PaymentSettings;
    tracking: TrackingSettings;
    legal: LegalSettings;
  };
  gatewayStatus: GatewayStatus;
}

function isOwnerSiteRequest(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    host.startsWith('owner.') ||
    host.startsWith('admin.') ||
    path.startsWith('/owner') ||
    path.startsWith('/admin') ||
    params.get('site') === 'owner' ||
    params.get('view') === 'admin'
  );
}

export default function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOwnerSite, setIsOwnerSite] = useState<boolean>(() => isOwnerSiteRequest());

  const [view, setView] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('product')) return 'product';
    const v = params.get('view');
    if (v && v !== 'admin' && v !== 'launch-guide') return v;
    return 'home';
  });
  const [viewParams, setViewParams] = useState<Record<string, string>>(() => {
    const params = new URLSearchParams(window.location.search);
    const out: Record<string, string> = {};
    params.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [user, setUser] = useState<UserSession | null>(null);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [trackingConsent, setTrackingConsent] = useState<'unknown' | 'accepted' | 'declined'>('unknown');

  const fetchBootstrap = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await fetch('/api/bootstrap');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load store.');
      setData(json);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to HERA GLOW.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  useEffect(() => {
    const handlePopState = () => {
      setIsOwnerSite(isOwnerSiteRequest());
      const params = new URLSearchParams(window.location.search);
      if (params.get('product')) {
        setView('product');
      } else {
        const v = params.get('view');
        setView(v && v !== 'admin' && v !== 'launch-guide' ? v : 'home');
      }
      const out: Record<string, string> = {};
      params.forEach((val, key) => {
        out[key] = val;
      });
      setViewParams(out);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Listen to Firebase Auth state changes (for Google Sign-In persistence)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;
      try {
        const idToken = await fbUser.getIdToken();
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) return;
        const me = await res.json();
        setUser({
          token: idToken,
          uid: me.user.uid,
          email: me.user.email,
          fullName: me.user.fullName || fbUser.displayName || 'Customer',
          phone: me.user.phone,
          role: me.user.role,
          provider: 'firebase',
        });
      } catch {
        // Ignore silent auth refresh issues
      }
    });
    return () => unsub();
  }, []);

  // Load wishlist when user signs in
  useEffect(() => {
    if (!user?.token || user.uid === 'admin') return;
    fetch('/api/wishlist', { headers: { Authorization: `Bearer ${user.token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (Array.isArray(res?.productIds)) {
          setWishlistIds(res.productIds);
        }
      })
      .catch(() => {});
  }, [user]);

  // Initialize tracking scripts when user consents
  useEffect(() => {
    if (trackingConsent === 'accepted' && data?.settings.tracking) {
      initTrackingScripts(data.settings.tracking, true);
    }
  }, [trackingConsent, data]);

  const activeProduct =
    view === 'product' && viewParams['product'] && data
      ? data.products.find((p) => p.slug === viewParams['product']) ?? null
      : null;

  // Sync SEO metadata & page view analytics (storefront only)
  useEffect(() => {
    if (isOwnerSite) {
      document.title = 'HERA GLOW — Owner & Domain Console';
      return;
    }
    if (!data) return;
    const store = data.settings.store;
    const displayBrand = !store.brandName || store.brandName === 'Glow Hera' ? 'HERA GLOW' : store.brandName;
    const gsc = data.settings.tracking?.googleSearchConsoleVerification;

    if (view === 'product' && activeProduct) {
      updateSeoMetadata({
        title: activeProduct.seoTitle || `${activeProduct.name} | ${displayBrand} Sri Lanka`,
        description: activeProduct.seoDescription || activeProduct.shortDescription,
        path: `/?product=${activeProduct.slug}`,
        store,
        product: activeProduct,
        gscVerification: gsc,
      });
      const defVar = activeProduct.variants.find((v) => v.isDefault) ?? activeProduct.variants[0];
      trackViewContent(
        {
          id: activeProduct.id,
          name: activeProduct.name,
          category: activeProduct.category?.name ?? 'Skincare',
          priceLkr: defVar?.priceLkr ?? 0,
        },
        trackingConsent === 'accepted',
      );
    } else {
      const titles: Record<string, string> = {
        home: `${displayBrand} — Luxury Botanical Skincare | Sri Lanka`,
        shop: `Shop Skincare | ${displayBrand} Sri Lanka`,
        about: `Our Story | ${displayBrand} Sri Lanka`,
        contact: `Contact Support | ${displayBrand} Sri Lanka`,
        'track-order': `Track Your Order | ${displayBrand} Sri Lanka`,
        wishlist: `Your Wishlist | ${displayBrand} Sri Lanka`,
        checkout: `Secure Checkout | ${displayBrand} Sri Lanka`,
        legal: `Store Policies | ${displayBrand} Sri Lanka`,
      };
      updateSeoMetadata({
        title: titles[view] || `${displayBrand} Sri Lanka`,
        description: store.tagline,
        path: view === 'home' ? '/' : `/?view=${view}`,
        store,
        gscVerification: gsc,
      });
    }

    trackPageView(window.location.pathname + window.location.search, trackingConsent === 'accepted');
  }, [isOwnerSite, view, activeProduct, data, trackingConsent]);

  const navigate = (nextView: string, params: Record<string, string> = {}) => {
    if (nextView === 'admin') {
      setIsOwnerSite(true);
      window.history.pushState({}, '', '/owner');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setIsOwnerSite(false);
    setView(nextView);
    setViewParams(params);
    const search = new URLSearchParams();
    if (nextView !== 'home') {
      if (nextView === 'product' && params['product']) {
        search.set('product', params['product']);
      } else {
        search.set('view', nextView);
        Object.entries(params).forEach(([k, v]) => {
          if (v) search.set(k, v);
        });
      }
    }
    const qs = search.toString();
    window.history.pushState({}, '', qs ? `/?${qs}` : '/');
    if (nextView === 'home' && params['section']) {
      setTimeout(() => {
        document.getElementById(params['section'])?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleAddToCart = (product: Product, variant: ProductVariant, quantity: number) => {
    if (variant.stockQty <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.variantId === variant.id);
      if (existing) {
        const nextQty = Math.min(variant.stockQty, existing.quantity + quantity);
        return prev.map((i) => (i.variantId === variant.id ? { ...i, quantity: nextQty } : i));
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          variantId: variant.id,
          sizeLabel: variant.sizeLabel,
          sku: variant.sku,
          unitPriceLkr: variant.priceLkr,
          quantity: Math.min(variant.stockQty, quantity),
          image: product.images[0] ?? { url: '', alt: product.name, angle: 'Primary' },
          maxStock: variant.stockQty,
        },
      ];
    });
    trackAddToCart(
      {
        id: product.id,
        name: product.name,
        variant: variant.sizeLabel,
        priceLkr: variant.priceLkr,
        quantity,
      },
      trackingConsent === 'accepted',
    );
    setCartOpen(true);
  };

  const handleBuyNow = (product: Product, variant: ProductVariant, quantity: number) => {
    handleAddToCart(product, variant, quantity);
    setCartOpen(false);
    const total = variant.priceLkr * quantity;
    trackInitiateCheckout(total, quantity, trackingConsent === 'accepted');
    navigate('checkout');
  };

  const handleUpdateCartQty = (variantId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.variantId !== variantId) return item;
          const next = Math.min(item.maxStock, item.quantity + delta);
          return next <= 0 ? null : { ...item, quantity: next };
        })
        .filter((x): x is CartItem => Boolean(x)),
    );
  };

  const handleRemoveCartItem = (variantId: number) => {
    setCart((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const handleToggleWishlist = async (productId: number) => {
    if (user?.token && user.uid !== 'admin') {
      try {
        const res = await fetch('/api/wishlist/toggle', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
          body: JSON.stringify({ productId }),
        });
        const json = await res.json();
        if (res.ok && Array.isArray(json.productIds)) {
          setWishlistIds(json.productIds);
          showNotice(json.saved ? 'Saved to your wishlist' : 'Removed from wishlist');
          return;
        }
      } catch {
        // Fallback to local state if network hiccups
      }
    }

    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      showNotice(exists ? 'Removed from wishlist' : 'Saved to wishlist');
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  const handleSubscribeNewsletter = async (email: string) => {
    const res = await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Could not subscribe.');
    trackLead('newsletter', trackingConsent === 'accepted');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFDFC] px-4">
        <p className="font-display text-3xl tracking-[0.18em] text-[#2E2022]">HERA GLOW</p>
        <p className="mt-2 text-xs text-[#856E71]">Preparing formulations...</p>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFDFC] px-4 text-center">
        <p className="font-display text-2xl text-[#2E2022]">Unable to Load Storefront</p>
        <p className="mt-2 text-sm text-[#6A5759]">{loadError || 'Database connection unavailable.'}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            fetchBootstrap();
          }}
          className="mt-5 h-10 rounded-lg bg-[#9E5A65] px-5 text-xs font-medium text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const { categories, products, shippingRules, settings, gatewayStatus } = data;
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + i.unitPriceLkr * i.quantity, 0);

  // Isolated standalone Owner & Domain Website (/owner or owner.* / admin.* subdomains)
  if (isOwnerSite) {
    const exitToStorefront = () => {
      const host = window.location.hostname.toLowerCase();
      if (host.startsWith('owner.') || host.startsWith('admin.')) {
        const apexHost = host.replace(/^(owner|admin)\./, '');
        window.location.href = `${window.location.protocol}//${apexHost}/`;
        return;
      }
      navigate('home');
    };

    return (
      <div className="min-h-screen bg-[#FAF5F6] text-[#2E2022]">
        <header className="border-b border-[#3E2C2E] bg-[#2E2022] text-[#FFFDFC]">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-4 w-4 text-[#E6B8C1]" />
              <span className="font-display text-lg font-semibold tracking-[0.14em]">
                HERA GLOW
              </span>
              <span className="hidden text-xs text-[#D5BFC3] sm:inline">
                Owner & Domain Website
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="hidden items-center gap-1.5 text-[#D5BFC3] md:inline-flex">
                <Globe className="h-3.5 w-3.5 text-[#E6B8C1]" />
                {window.location.hostname}
              </span>
              <button
                type="button"
                onClick={exitToStorefront}
                className="h-8 rounded-lg border border-[#5B4346] bg-[#3B2A2C] px-3 font-medium text-white hover:border-[#E6B8C1] whitespace-nowrap"
              >
                Customer Storefront
              </button>
            </div>
          </div>
        </header>

        <main>
          <AdminDashboard
            isStandaloneOwnerSite
            user={user}
            storeSettings={settings.store}
            paymentSettings={settings.payment}
            trackingSettings={settings.tracking}
            legalSettings={settings.legal}
            onRefreshStore={fetchBootstrap}
            onAuthSession={(s) => setUser(s)}
            onExitAdmin={exitToStorefront}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FFFDFC] text-[#2E2022]">
      <Navbar
        store={settings.store}
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        user={user}
        currentView={view}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
        onSearchSubmit={(q) => {
          trackSearch(q, trackingConsent === 'accepted');
          navigate('shop', { search: q });
        }}
      />

      {toast && (
        <div className="fixed top-20 right-4 z-50 rounded-lg border border-[#EBDADF] bg-[#2B1E1F] px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <main className="flex-1">
        {view === 'home' && (
          <HomePage
            store={settings.store}
            categories={categories}
            products={products}
            wishlistIds={wishlistIds}
            onNavigate={navigate}
            onOpenProduct={(slug) => navigate('product', { product: slug })}
            onQuickView={(prod) => setQuickViewProduct(prod)}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
            onSubscribeNewsletter={handleSubscribeNewsletter}
          />
        )}

        {view === 'shop' && (
          <ShopPage
            categories={categories}
            products={products}
            wishlistIds={wishlistIds}
            initialCategorySlug={viewParams['category'] || 'all'}
            initialFilter={viewParams['filter'] || 'all'}
            initialConcern={viewParams['concern'] || 'all'}
            initialSearch={viewParams['search'] || ''}
            onOpenProduct={(slug) => navigate('product', { product: slug })}
            onQuickView={(prod) => setQuickViewProduct(prod)}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
            onSearchTracked={(q) => trackSearch(q, trackingConsent === 'accepted')}
          />
        )}

        {view === 'product' && activeProduct && (
          <ProductDetailPage
            product={activeProduct}
            allProducts={products}
            store={settings.store}
            paymentSettings={settings.payment}
            wishlistIds={wishlistIds}
            user={user}
            onNavigate={navigate}
            onOpenProduct={(slug) => navigate('product', { product: slug })}
            onQuickView={(prod) => setQuickViewProduct(prod)}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {view === 'product' && !activeProduct && (
          <div className="mx-auto max-w-2xl px-4 py-16 text-center">
            <h1 className="font-display text-3xl font-semibold">Product Not Found</h1>
            <button
              type="button"
              onClick={() => navigate('shop')}
              className="mt-5 h-10 rounded-lg bg-[#9D4E5A] px-5 text-xs font-medium text-white"
            >
              Return to Shop
            </button>
          </div>
        )}

        {view === 'checkout' && (
          <CheckoutPage
            items={cart}
            store={settings.store}
            paymentSettings={settings.payment}
            gatewayStatus={gatewayStatus}
            shippingRules={shippingRules}
            user={user}
            onClearCart={() => setCart([])}
            onNavigate={navigate}
            onAddPaymentInfoTracked={(m, total) =>
              trackAddPaymentInfo(m, total, trackingConsent === 'accepted')
            }
            onConfirmedPurchaseTracked={(ordNum, total, pStatus) =>
              trackConfirmedPurchase(ordNum, total, pStatus, trackingConsent === 'accepted')
            }
          />
        )}

        {view === 'wishlist' && (
          <WishlistPage
            products={products}
            wishlistIds={wishlistIds}
            user={user}
            onOpenProduct={(slug) => navigate('product', { product: slug })}
            onQuickView={(prod) => setQuickViewProduct(prod)}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
            onOpenAccount={() => setAccountOpen(true)}
            onBrowseShop={() => navigate('shop')}
          />
        )}

        {view === 'track-order' && <TrackOrderPage />}
        {view === 'about' && (
          <AboutPage store={settings.store} onShopNow={() => navigate('shop')} />
        )}
        {view === 'contact' && <ContactPage store={settings.store} />}
        {view === 'legal' && (
          <LegalPage docKey={viewParams['doc'] || 'privacy'} legal={settings.legal} />
        )}
      </main>

      <Footer
        store={settings.store}
        onNavigate={navigate}
        onSubscribeNewsletter={handleSubscribeNewsletter}
      />

      {/* Slide-over Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        freeDeliveryThresholdLkr={settings.store.freeDeliveryThresholdLkr}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          trackInitiateCheckout(cartSubtotal, cartCount, trackingConsent === 'accepted');
          navigate('checkout');
        }}
      />

      {/* Quick View Modal */}
      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={handleAddToCart}
        onOpenFullPage={(slug) => navigate('product', { product: slug })}
      />

      {/* Customer Account Modal */}
      <AccountModal
        open={accountOpen}
        user={user}
        onClose={() => setAccountOpen(false)}
        onAuthSuccess={(session) => {
          setUser(session);
          setAccountOpen(false);
          showNotice(`Welcome, ${session.fullName || session.email}`);
        }}
        onLogout={() => {
          setUser(null);
          setWishlistIds([]);
          setAccountOpen(false);
          showNotice('Signed out');
        }}
        onOpenAdmin={() => navigate('admin')}
      />

      {/* Discreet WhatsApp Customer Support Floating Action */}
      <a
        href={`https://wa.me/${settings.store.whatsappNumber}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with HERA GLOW on WhatsApp"
        className="fixed bottom-5 right-5 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-[#D4E2D3] bg-[#2B593F] px-4 text-xs font-medium text-white shadow-lg transition-transform hover:scale-105"
      >
        <MessageCircle className="h-4 w-4" />
        <span className="hidden sm:inline">WhatsApp Care</span>
      </a>

      {/* Cookie & Analytics Consent Banner */}
      {trackingConsent === 'unknown' && (
        <div className="fixed bottom-4 left-4 z-40 max-w-sm rounded-xl border border-[#EBDADF] bg-white p-4 shadow-xl">
          <p className="text-xs font-semibold text-[#2B1E1F]">Cookie & Analytics Preferences</p>
          <p className="mt-1 text-xs leading-relaxed text-[#5C474A]">
            Essential storage keeps your bag active. Accept optional analytics to allow Meta Pixel and Google Analytics measurement when configured.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTrackingConsent('accepted')}
              className="h-8 rounded-lg bg-[#9D4E5A] px-3.5 text-xs font-medium text-white"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => setTrackingConsent('declined')}
              className="h-8 rounded-lg border border-[#DEC9CD] px-3.5 text-xs text-[#4A3437]"
            >
              Essential Only
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
