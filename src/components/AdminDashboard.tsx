import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  ExternalLink,
  ImagePlus,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { ORDER_STATUSES, formatLkr } from '../lib/constants.ts';
import { signInWithGoogle } from '../lib/firebase.ts';
import { DomainHostingPanel } from './DomainHostingPanel.tsx';
import type {
  Category,
  LegalSettings,
  PaymentSettings,
  Product,
  ProductImage,
  ShippingRule,
  StoreSettings,
  TrackingSettings,
  UserSession,
} from '../types/store.ts';

async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid JPG, PNG, or WebP image file.');
  }
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1000;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height / width) * maxDim);
          width = maxDim;
        } else {
          width = Math.round((width / height) * maxDim);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

interface AdminDashboardProps {
  user: UserSession | null;
  storeSettings: StoreSettings;
  paymentSettings: PaymentSettings;
  trackingSettings: TrackingSettings;
  legalSettings: LegalSettings;
  onRefreshStore: () => Promise<void>;
  onAuthSession: (session: UserSession) => void;
  onExitAdmin: () => void;
  isStandaloneOwnerSite?: boolean;
}

type AdminTab =
  | 'overview'
  | 'catalog'
  | 'inventory'
  | 'orders'
  | 'reviews'
  | 'customers'
  | 'shipping'
  | 'settings'
  | 'domain';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  storeSettings,
  paymentSettings,
  trackingSettings,
  legalSettings,
  onRefreshStore,
  onAuthSession,
  onExitAdmin,
  isStandaloneOwnerSite = false,
}) => {
  const [adminToken, setAdminToken] = useState<string | null>(
    user?.role === 'admin' ? user.token : null,
  );
  const [requiresBootstrap, setRequiresBootstrap] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string | null>(null);

  // Admin data states
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [transactions, setTransactions] = useState<Array<Record<string, unknown>>>([]);
  const [reviews, setReviews] = useState<Array<Record<string, unknown>>>([]);
  const [customers, setCustomers] = useState<Array<Record<string, unknown>>>([]);
  const [coupons, setCoupons] = useState<Array<Record<string, unknown>>>([]);
  const [shippingRules, setShippingRules] = useState<ShippingRule[]>([]);

  // Form drafts
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [productDraft, setProductDraft] = useState({
    name: '',
    slug: '',
    subtitle: '',
    categoryId: '',
    shortDescription: '',
    inciList: '',
    sizeLabel: '30 ml',
    sku: '',
    priceLkr: '4500',
    originalPriceLkr: '',
    stockQty: '20',
    isBestSeller: false,
    isNewArrival: true,
    isFeatured: false,
    isDemo: false,
    seoTitle: '',
    seoDescription: '',
    variantId: 0,
    images: [] as ProductImage[],
  });

  const [stockDrafts, setStockDrafts] = useState<Record<number, string>>({});
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discountType: 'percentage',
    discountValue: '10',
    minOrderLkr: '0',
  });

  // Editable settings state
  const [storeDraft, setStoreDraft] = useState<StoreSettings>(storeSettings);
  const [paymentDraft, setPaymentDraft] = useState<PaymentSettings>(paymentSettings);
  const [trackingDraft, setTrackingDraft] = useState<TrackingSettings>(trackingSettings);
  const [legalDraft, setLegalDraft] = useState<LegalSettings>(legalSettings);

  useEffect(() => {
    setStoreDraft(storeSettings);
    setPaymentDraft(paymentSettings);
    setTrackingDraft(trackingSettings);
    setLegalDraft(legalSettings);
  }, [storeSettings, paymentSettings, trackingSettings, legalSettings]);

  useEffect(() => {
    if (user?.role === 'admin') {
      setAdminToken(user.token);
    }
  }, [user]);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((d) => setRequiresBootstrap(Boolean(d.requiresBootstrap)))
      .catch(() => {})
      .finally(() => setAuthLoading(false));
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAdminData = useCallback(async (token: string) => {
    const headers = { Authorization: `Bearer ${token}` };
    const [ov, cats, prods, ords, txns, revs, custs, coups, ships] = await Promise.all([
      fetch('/api/admin/overview', { headers }).then((r) => r.json()),
      fetch('/api/admin/categories', { headers }).then((r) => r.json()),
      fetch('/api/admin/products', { headers }).then((r) => r.json()),
      fetch('/api/admin/orders', { headers }).then((r) => r.json()),
      fetch('/api/admin/transactions', { headers }).then((r) => r.json()),
      fetch('/api/admin/reviews', { headers }).then((r) => r.json()),
      fetch('/api/admin/customers', { headers }).then((r) => r.json()),
      fetch('/api/admin/coupons', { headers }).then((r) => r.json()),
      fetch('/api/admin/shipping-rules', { headers }).then((r) => r.json()),
    ]);
    setOverview(ov);
    setCategories(cats.categories || []);
    setProducts(prods.products || []);
    setOrders(ords.orders || []);
    setTransactions(txns.transactions || []);
    setReviews(revs.reviews || []);
    setCustomers(custs.customers || []);
    setCoupons(coups.coupons || []);
    setShippingRules(ships.shippingRules || []);
  }, []);

  useEffect(() => {
    if (adminToken) {
      loadAdminData(adminToken).catch(() => {});
    }
  }, [adminToken, loadAdminData]);

  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const endpoint = requiresBootstrap ? '/api/admin/bootstrap' : '/api/admin/login';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: authEmail, password: authPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || 'Authentication failed.');
      return;
    }
    setAdminToken(data.token);
    setRequiresBootstrap(false);
    onAuthSession({
      token: data.token,
      uid: 'admin',
      email: data.admin.email,
      fullName: 'HERA GLOW Administrator',
      role: 'admin',
      provider: 'session',
    });
  };

  const handleGoogleAdminSignIn = async () => {
    setAuthError(null);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (!res.ok || data.user?.role !== 'admin') {
        throw new Error('This Google account does not have administrator privileges.');
      }
      setAdminToken(idToken);
      onAuthSession({
        token: idToken,
        uid: data.user.uid,
        email: data.user.email,
        fullName: data.user.fullName || 'Store Owner',
        role: 'admin',
        provider: 'firebase',
      });
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google Admin sign-in failed.');
    }
  };

  if (authLoading) {
    return <div className="p-16 text-center text-sm text-[#6B5658]">Loading administrator portal...</div>;
  }

  if (!adminToken) {
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-[#EBDADF] bg-white p-8 shadow-sm">
          <div className="flex items-center gap-2 text-[#9D4E5A]">
            <Shield className="h-5 w-5" />
            <p className="text-xs font-semibold tracking-[0.16em]">PRIVATE ADMIN PORTAL</p>
          </div>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#2B1E1F]">
            {requiresBootstrap ? 'Claim Store Administrator Access' : 'Administrator Sign In'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#6B5658]">
            {requiresBootstrap
              ? 'First-run setup: create the owner administrator email and password (stored hashed with scrypt on the server).'
              : 'Sign in with your administrator email & password, or continue with the verified Google owner account.'}
          </p>

          {authError && (
            <div className="mt-4 rounded-lg bg-[#FCF0F2] p-3 text-xs text-[#8F2435]">{authError}</div>
          )}

          <form onSubmit={handleAdminAuthSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#4A3437]">Administrator Email *</label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="owner@heraglow.lk"
                className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3437]">
                {requiresBootstrap ? 'Create Password (min 8 chars) *' : 'Password / Passcode *'}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-[#DEC9CD] px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#9D4E5A] text-sm font-medium text-white hover:bg-[#843D49]"
            >
              <KeyRound className="h-4 w-4" />
              <span>{requiresBootstrap ? 'Complete Setup & Enter Dashboard' : 'Sign In to Admin'}</span>
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-[#8A7073]">
            <span className="h-px flex-1 bg-[#EBDADF]" />
            <span>or owner Google login</span>
            <span className="h-px flex-1 bg-[#EBDADF]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleAdminSignIn}
            className="h-11 w-full rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] text-xs font-medium text-[#2B1E1F] hover:border-[#9D4E5A]"
          >
            Continue with Google (Owner Account)
          </button>

          <button
            type="button"
            onClick={onExitAdmin}
            className="mt-4 w-full text-center text-xs text-[#7D6366] hover:text-[#2B1E1F]"
          >
            Return to Storefront
          </button>
        </div>
      </section>
    );
  }

  // Admin action handlers
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${adminToken}`,
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCat) {
      await fetch(`/api/admin/categories/${editingCat.id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          name: editingCat.name,
          description: editingCat.description,
          displayOrder: editingCat.displayOrder,
          isActive: editingCat.isActive,
        }),
      });
      setEditingCat(null);
      showToast('Category updated');
    } else {
      await fetch('/api/admin/categories', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: newCatName, description: newCatDesc }),
      });
      setNewCatName('');
      setNewCatDesc('');
      showToast('Category created');
    }
    await loadAdminData(adminToken);
    await onRefreshStore();
  };

  const handleDeleteCategory = async (id: number) => {
    await fetch(`/api/admin/categories/${id}`, { method: 'DELETE', headers: authHeaders });
    showToast('Category deleted');
    await loadAdminData(adminToken);
    await onRefreshStore();
  };

  const startEditProduct = (prod: Product) => {
    const defVar = prod.variants[0];
    setEditingProductId(prod.id);
    setImageUrlInput('');
    setProductDraft({
      name: prod.name,
      slug: prod.slug,
      subtitle: prod.subtitle,
      categoryId: prod.categoryId ? String(prod.categoryId) : '',
      shortDescription: prod.shortDescription,
      inciList: prod.inciList,
      sizeLabel: defVar?.sizeLabel || '30 ml',
      sku: defVar?.sku || '',
      priceLkr: String(defVar?.priceLkr ?? 3500),
      originalPriceLkr: defVar?.originalPriceLkr ? String(defVar.originalPriceLkr) : '',
      stockQty: String(defVar?.stockQty ?? 0),
      isBestSeller: prod.isBestSeller,
      isNewArrival: prod.isNewArrival,
      isFeatured: prod.isFeatured,
      isDemo: prod.isDemo,
      seoTitle: prod.seoTitle || '',
      seoDescription: prod.seoDescription || '',
      variantId: defVar?.id ?? 0,
      images: Array.isArray(prod.images) ? prod.images : [],
    });
    setShowProductForm(true);
  };

  const handleProductFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const uploaded: ProductImage[] = [];
      for (const file of Array.from(files).slice(0, 5)) {
        const dataUrl = await compressImageFileToDataUrl(file);
        uploaded.push({
          url: dataUrl,
          alt: productDraft.name || 'HERA GLOW skincare product',
          angle: 'Uploaded Photo',
          visualType: 'photo',
        });
      }
      setProductDraft((prev) => ({
        ...prev,
        images: [...prev.images.filter((img) => img.url.trim() !== '' || prev.images.length > 1), ...uploaded],
      }));
      showToast(`Added ${uploaded.length} product image${uploaded.length > 1 ? 's' : ''}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: productDraft.name,
      slug: productDraft.slug || undefined,
      subtitle: productDraft.subtitle || 'HERA GLOW Botanical Skincare',
      categoryId: productDraft.categoryId ? Number(productDraft.categoryId) : null,
      shortDescription: productDraft.shortDescription,
      inciList: productDraft.inciList || 'Aqua, Glycerin',
      isBestSeller: productDraft.isBestSeller,
      isNewArrival: productDraft.isNewArrival,
      isFeatured: productDraft.isFeatured,
      isDemo: productDraft.isDemo,
      seoTitle: productDraft.seoTitle,
      seoDescription: productDraft.seoDescription,
      images: productDraft.images.length > 0
        ? productDraft.images
        : [{ url: '', alt: productDraft.name, angle: 'Studio Bottle', visualType: 'serum' as const }],
      variants: [
        {
          ...(productDraft.variantId ? { id: productDraft.variantId } : {}),
          sku: productDraft.sku || `GH-${Date.now().toString(36).toUpperCase().slice(-5)}`,
          sizeLabel: productDraft.sizeLabel,
          priceLkr: Number(productDraft.priceLkr),
          originalPriceLkr: productDraft.originalPriceLkr ? Number(productDraft.originalPriceLkr) : null,
          stockQty: Number(productDraft.stockQty),
        },
      ],
    };

    const url = editingProductId ? `/api/admin/products/${editingProductId}` : '/api/admin/products';
    const method = editingProductId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: authHeaders,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json();
      showToast(err.error || 'Product save failed');
      return;
    }

    setShowProductForm(false);
    setEditingProductId(null);
    showToast(editingProductId ? 'Product updated' : 'Product added to catalogue');
    await loadAdminData(adminToken);
    await onRefreshStore();
  };

  const handleDeleteProduct = async (id: number) => {
    await fetch(`/api/admin/products/${id}`, { method: 'DELETE', headers: authHeaders });
    showToast('Product removed');
    await loadAdminData(adminToken);
    await onRefreshStore();
  };

  const handleAdjustStock = async (variantId: number) => {
    const val = Number(stockDrafts[variantId]);
    if (!Number.isInteger(val) || val < 0) return;
    await fetch('/api/admin/inventory/adjust', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ variantId, newQty: val, reason: 'Admin stock adjustment' }),
    });
    showToast('Inventory updated');
    await loadAdminData(adminToken);
    await onRefreshStore();
  };

  const handleUpdateOrder = async (
    orderId: number,
    patch: { orderStatus?: string; paymentStatus?: string; trackingReference?: string; courierName?: string },
  ) => {
    await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify(patch),
    });
    showToast('Order updated');
    await loadAdminData(adminToken);
    await onRefreshStore();
  };

  const handleReviewTxn = async (txnId: number, decision: 'approve' | 'reject') => {
    await fetch(`/api/admin/transactions/${txnId}/review`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ decision, reviewNote: `Reviewed via Admin Portal (${decision})` }),
    });
    showToast(decision === 'approve' ? 'Bank transfer approved' : 'Bank transfer rejected');
    await loadAdminData(adminToken);
  };

  const handleRefundTxn = async (txnId: number) => {
    await fetch(`/api/admin/transactions/${txnId}/refund`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ reviewNote: 'Refund recorded by store administrator' }),
    });
    showToast('Refund recorded');
    await loadAdminData(adminToken);
  };

  const handleModerateReview = async (reviewId: number, moderationStatus: 'approved' | 'rejected') => {
    await fetch(`/api/admin/reviews/${reviewId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ moderationStatus }),
    });
    showToast(`Review ${moderationStatus}`);
    await loadAdminData(adminToken);
    await onRefreshStore();
  };

  const handleSaveSetting = async (key: 'store' | 'payment' | 'tracking' | 'legal', value: unknown) => {
    await fetch(`/api/admin/settings/${key}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ value }),
    });
    showToast(`${key.toUpperCase()} settings saved`);
    await onRefreshStore();
  };

  const handleUpdateShippingRule = async (rule: ShippingRule) => {
    await fetch(`/api/admin/shipping-rules/${rule.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify(rule),
    });
    showToast(`Updated shipping zone: ${rule.zoneName}`);
    await onRefreshStore();
  };

  const kpis = (overview?.kpis as Record<string, number>) || {};
  const envSecrets = (overview?.envSecretsConfigured as Record<string, boolean>) || {};

  const filteredOrders = orders.filter((o) => {
    const num = String(o.orderNumber || '').toLowerCase();
    const cust = String(o.customerName || '').toLowerCase();
    const email = String(o.customerEmail || '').toLowerCase();
    const matchesQ =
      !orderSearch.trim() ||
      num.includes(orderSearch.toLowerCase()) ||
      cust.includes(orderSearch.toLowerCase()) ||
      email.includes(orderSearch.toLowerCase());
    const matchesStatus = orderStatusFilter === 'all' || o.orderStatus === orderStatusFilter;
    return matchesQ && matchesStatus;
  });

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EBDADF] pb-5">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">HERA GLOW BACKOFFICE</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#2B1E1F]">
            Store Administration Dashboard
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadAdminData(adminToken)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DEC9CD] bg-white px-3 text-xs font-medium text-[#4A3437] whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2B1E1F] px-3.5 text-xs font-medium text-white whitespace-nowrap"
          >
            {isStandaloneOwnerSite ? <ExternalLink className="h-3.5 w-3.5" /> : <LogOut className="h-3.5 w-3.5" />}
            {isStandaloneOwnerSite ? 'Open Storefront' : 'Storefront'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="mt-4 rounded-lg border border-[#D8E2D6] bg-[#F5F9F4] px-4 py-2.5 text-xs font-medium text-[#355033]">
          {toast}
        </div>
      )}

      {/* Admin Navigation Tabs */}
      <div className="mt-5 flex flex-wrap gap-2 border-b border-[#EBDADF] pb-4">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'catalog', label: 'Products & Categories' },
          { id: 'inventory', label: 'Inventory' },
          { id: 'orders', label: 'Orders & Payments' },
          { id: 'reviews', label: `Reviews (${kpis.pendingReviewsCount ?? 0})` },
          { id: 'customers', label: 'Customers' },
          { id: 'shipping', label: 'Coupons & Shipping' },
          { id: 'settings', label: 'Payment, Pixel & Legal Settings' },
          { id: 'domain', label: 'Domain, SSL & Backups' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as AdminTab)}
            className={`h-9 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#9D4E5A] text-white'
                : 'border border-[#EBDADF] bg-white text-[#4A3437] hover:border-[#9D4E5A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="mt-6 space-y-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[#EBDADF] bg-white p-5">
              <p className="text-xs text-[#7D6366]">Total Orders</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{kpis.totalOrders ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[#EBDADF] bg-white p-5">
              <p className="text-xs text-[#7D6366]">Confirmed Revenue</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#9D4E5A]">
                {formatLkr(kpis.confirmedRevenueLkr ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-[#EBDADF] bg-white p-5">
              <p className="text-xs text-[#7D6366]">Pending / In-Transit</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{kpis.pendingOrders ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[#EBDADF] bg-white p-5">
              <p className="text-xs text-[#7D6366]">Low / Out of Stock</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {(kpis.lowStockCount ?? 0) + (kpis.outOfStockCount ?? 0)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Server Environment Readiness */}
            <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
              <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
                Server Gateway & Secret Readiness
              </h2>
              <p className="mt-1 text-xs text-[#6B5658]">
                Secret keys are read exclusively on the server via environment variables.
              </p>
              <ul className="mt-4 space-y-2 text-xs">
                {[
                  { label: 'PayHere Merchant ID & Secret', ok: envSecrets.payhereMerchantId && envSecrets.payhereMerchantSecret },
                  { label: 'PayHere Sandbox Mode Active', ok: envSecrets.payhereSandbox },
                  { label: 'Koko Merchant Credentials', ok: envSecrets.kokoCredentials },
                  { label: 'Mintpay Merchant Credentials', ok: envSecrets.mintpayCredentials },
                  { label: 'Meta Conversions API Token', ok: envSecrets.metaCapiToken },
                ].map((item) => (
                  <li key={item.label} className="flex items-center justify-between border-b border-[#F3E6E9] pb-2">
                    <span className="text-[#4A3437]">{item.label}</span>
                    <span className={item.ok ? 'font-semibold text-[#4F6D4D]' : 'text-[#8A7073]'}>
                      {item.ok ? 'Configured' : 'Not Configured'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Low / Out of Stock Alerts */}
            <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
              <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Stock Alerts</h2>
              {((overview?.outOfStockVariants as Array<Record<string, unknown>>)?.length ?? 0) === 0 &&
              ((overview?.lowStockVariants as Array<Record<string, unknown>>)?.length ?? 0) === 0 ? (
                <p className="mt-4 text-sm text-[#4F6D4D]">All product variants are currently well stocked.</p>
              ) : (
                <ul className="mt-4 space-y-2 text-xs">
                  {[
                    ...((overview?.outOfStockVariants as Array<Record<string, unknown>>) || []),
                    ...((overview?.lowStockVariants as Array<Record<string, unknown>>) || []),
                  ].map((v) => (
                    <li key={String(v.id)} className="flex items-center justify-between border-b border-[#F3E6E9] pb-2">
                      <span>{String(v.productName)} ({String(v.sizeLabel)})</span>
                      <span className="font-mono font-semibold text-[#9E2A3B]">
                        {Number(v.stockQty)} left
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. PRODUCTS & CATEGORIES TAB */}
      {tab === 'catalog' && (
        <div className="mt-6 space-y-8">
          {/* Categories Manager */}
          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Manage Categories</h2>
            <form onSubmit={handleSaveCategory} className="mt-4 flex flex-wrap gap-3">
              <input
                type="text"
                required
                placeholder="Category name"
                value={editingCat ? editingCat.name : newCatName}
                onChange={(e) =>
                  editingCat
                    ? setEditingCat({ ...editingCat, name: e.target.value })
                    : setNewCatName(e.target.value)
                }
                className="h-10 rounded-lg border border-[#DEC9CD] px-3 text-sm"
              />
              <input
                type="text"
                placeholder="Short description"
                value={editingCat ? editingCat.description || '' : newCatDesc}
                onChange={(e) =>
                  editingCat
                    ? setEditingCat({ ...editingCat, description: e.target.value })
                    : setNewCatDesc(e.target.value)
                }
                className="h-10 flex-1 min-w-[200px] rounded-lg border border-[#DEC9CD] px-3 text-sm"
              />
              <button type="submit" className="h-10 rounded-lg bg-[#9D4E5A] px-4 text-xs font-medium text-white">
                {editingCat ? 'Update Category' : 'Add Category'}
              </button>
              {editingCat && (
                <button type="button" onClick={() => setEditingCat(null)} className="h-10 rounded-lg border border-[#DEC9CD] px-4 text-xs">
                  Cancel
                </button>
              )}
            </form>

            <div className="mt-4 flex flex-wrap gap-2">
              {categories.map((c) => (
                <div key={c.id} className="inline-flex items-center gap-2 rounded-lg border border-[#EBDADF] bg-[#FDF9F7] px-3 py-1.5 text-xs">
                  <span className="font-medium text-[#2B1E1F]">{c.name}</span>
                  <button type="button" onClick={() => setEditingCat(c)} aria-label={`Edit ${c.name}`} className="text-[#6B5658] hover:text-[#9D4E5A]">
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => handleDeleteCategory(c.id)} aria-label={`Delete ${c.name}`} className="text-[#6B5658] hover:text-[#9E2A3B]">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Products List & Editor */}
          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
                Product Catalogue ({products.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingProductId(null);
                  setImageUrlInput('');
                  setProductDraft({
                    name: '',
                    slug: '',
                    subtitle: '',
                    categoryId: categories[0] ? String(categories[0].id) : '',
                    shortDescription: '',
                    inciList: '',
                    sizeLabel: '30 ml',
                    sku: '',
                    priceLkr: '4500',
                    originalPriceLkr: '',
                    stockQty: '20',
                    isBestSeller: false,
                    isNewArrival: true,
                    isFeatured: false,
                    isDemo: false,
                    seoTitle: '',
                    seoDescription: '',
                    variantId: 0,
                    images: [],
                  });
                  setShowProductForm(true);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#9D4E5A] px-4 text-xs font-medium text-white"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </div>

            {showProductForm && (
              <form onSubmit={handleSaveProduct} className="mt-5 grid grid-cols-1 gap-4 rounded-xl border border-[#EBDADF] bg-[#FDF9F7] p-5 sm:grid-cols-2">
                <div className="sm:col-span-2 flex items-center justify-between">
                  <h3 className="font-display text-lg font-semibold">
                    {editingProductId ? 'Edit Product' : 'Add New Product'}
                  </h3>
                  <button type="button" onClick={() => setShowProductForm(false)}><X className="h-4 w-4" /></button>
                </div>
                <input type="text" required placeholder="Product Name" value={productDraft.name} onChange={(e) => setProductDraft({ ...productDraft, name: e.target.value })} className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm" />
                <input type="text" placeholder="Subtitle (e.g. 5% Niacinamide)" value={productDraft.subtitle} onChange={(e) => setProductDraft({ ...productDraft, subtitle: e.target.value })} className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm" />
                <select value={productDraft.categoryId} onChange={(e) => setProductDraft({ ...productDraft, categoryId: e.target.value })} className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input type="text" required placeholder="Size (e.g. 30 ml)" value={productDraft.sizeLabel} onChange={(e) => setProductDraft({ ...productDraft, sizeLabel: e.target.value })} className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm" />
                <input type="number" required placeholder="Selling Price LKR" value={productDraft.priceLkr} onChange={(e) => setProductDraft({ ...productDraft, priceLkr: e.target.value })} className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm" />
                <input type="number" placeholder="Original Price LKR (optional)" value={productDraft.originalPriceLkr} onChange={(e) => setProductDraft({ ...productDraft, originalPriceLkr: e.target.value })} className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm" />
                <input type="number" required placeholder="Stock Qty" value={productDraft.stockQty} onChange={(e) => setProductDraft({ ...productDraft, stockQty: e.target.value })} className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm" />
                <input type="text" placeholder="SKU (auto if blank)" value={productDraft.sku} onChange={(e) => setProductDraft({ ...productDraft, sku: e.target.value })} className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm" />

                {/* Product Image Uploader & Gallery Manager */}
                <div className="sm:col-span-2 rounded-xl border border-[#EBDADF] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#2B1E1F]">Product Images & Gallery</p>
                      <p className="text-[11px] text-[#7D6366]">Upload JPG, PNG, or WebP photos from your device, or paste a verified HTTPS image URL.</p>
                    </div>
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#2B1E1F] px-3.5 text-xs font-medium text-white hover:bg-[#433032]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={handleProductFileUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      placeholder="Or paste image URL (https://... or /src/assets/images/...)"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      className="h-9 flex-1 rounded-lg border border-[#DEC9CD] px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const url = imageUrlInput.trim();
                        if (!url) return;
                        setProductDraft((prev) => ({
                          ...prev,
                          images: [
                            ...prev.images,
                            { url, alt: prev.name || 'HERA GLOW Product', angle: 'Product Photo', visualType: 'photo' },
                          ],
                        }));
                        setImageUrlInput('');
                      }}
                      className="h-9 rounded-lg border border-[#DEC9CD] px-3 text-xs font-medium text-[#2B1E1F] hover:border-[#9D4E5A]"
                    >
                      Add URL
                    </button>
                  </div>

                  {productDraft.images.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {productDraft.images.map((img, idx) => (
                        <div key={`${idx}-${img.angle}`} className="relative rounded-lg border border-[#EBDADF] bg-[#FDF9F7] p-2 text-[11px]">
                          <div className="aspect-square overflow-hidden rounded bg-[#FAF0F2]">
                            {img.url ? (
                              <img src={img.url} alt={img.alt} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full items-center justify-center text-[10px] text-[#856E71]">Studio Illustration</div>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-1">
                            {idx === 0 ? (
                              <span className="font-semibold text-[#9D4E5A]">Primary</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setProductDraft((prev) => {
                                    const copy = [...prev.images];
                                    const [picked] = copy.splice(idx, 1);
                                    return { ...prev, images: [picked, ...copy] };
                                  })
                                }
                                className="text-[#4A3437] hover:underline"
                              >
                                Make Main
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setProductDraft((prev) => ({
                                  ...prev,
                                  images: prev.images.filter((_, i) => i !== idx),
                                }))
                              }
                              className="text-[#9E2A3B] hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <textarea required rows={2} placeholder="Short description" value={productDraft.shortDescription} onChange={(e) => setProductDraft({ ...productDraft, shortDescription: e.target.value })} className="sm:col-span-2 rounded-lg border border-[#DEC9CD] bg-white p-3 text-sm" />
                <textarea rows={2} placeholder="Complete INCI Ingredient List" value={productDraft.inciList} onChange={(e) => setProductDraft({ ...productDraft, inciList: e.target.value })} className="sm:col-span-2 rounded-lg border border-[#DEC9CD] bg-white p-3 text-sm" />
                <input type="text" placeholder="SEO Title" value={productDraft.seoTitle} onChange={(e) => setProductDraft({ ...productDraft, seoTitle: e.target.value })} className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm" />
                <input type="text" placeholder="SEO Description" value={productDraft.seoDescription} onChange={(e) => setProductDraft({ ...productDraft, seoDescription: e.target.value })} className="h-10 rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm" />
                <div className="sm:col-span-2 flex flex-wrap gap-4 text-xs">
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={productDraft.isBestSeller} onChange={(e) => setProductDraft({ ...productDraft, isBestSeller: e.target.checked })} /> Best Seller</label>
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={productDraft.isNewArrival} onChange={(e) => setProductDraft({ ...productDraft, isNewArrival: e.target.checked })} /> New Arrival</label>
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={productDraft.isFeatured} onChange={(e) => setProductDraft({ ...productDraft, isFeatured: e.target.checked })} /> Featured</label>
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={productDraft.isDemo} onChange={(e) => setProductDraft({ ...productDraft, isDemo: e.target.checked })} /> Demo Label</label>
                </div>
                <button type="submit" className="sm:col-span-2 h-10 rounded-lg bg-[#9D4E5A] text-xs font-medium text-white">
                  {editingProductId ? 'Save Product Changes' : 'Create Product'}
                </button>
              </form>
            )}

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EBDADF] text-xs text-[#7D6366]">
                    <th className="py-2.5 pr-4">Product</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4">Variants & LKR Price</th>
                    <th className="py-2.5 pr-4">Stock</th>
                    <th className="py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E6E9]">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#2B1E1F]">{p.name}</p>
                        <p className="text-xs text-[#7D6366]">{p.isDemo ? 'Demo' : 'Live'} · {p.slug}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#5C474A]">{p.category?.name ?? '-'}</td>
                      <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                        {p.variants.map((v) => `${v.sizeLabel}: ${formatLkr(v.priceLkr)}`).join(' · ')}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                        {p.variants.reduce((acc, v) => acc + v.stockQty, 0)}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => startEditProduct(p)} className="text-xs font-medium text-[#9D4E5A] hover:underline">
                            Edit
                          </button>
                          <button type="button" onClick={() => handleDeleteProduct(p.id)} className="text-xs text-[#9E2A3B] hover:underline">
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. INVENTORY TAB */}
      {tab === 'inventory' && (
        <div className="mt-6 space-y-6">
          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Variant Stock Control</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EBDADF] text-xs text-[#7D6366]">
                    <th className="py-2">Product</th>
                    <th className="py-2">SKU · Size</th>
                    <th className="py-2">Current Stock</th>
                    <th className="py-2">Set Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E6E9]">
                  {products.flatMap((p) =>
                    p.variants.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2.5 pr-4 font-medium">{p.name}</td>
                        <td className="py-2.5 pr-4 font-mono text-xs">{v.sku} · {v.sizeLabel}</td>
                        <td className="py-2.5 pr-4 font-mono tabular-nums font-semibold">
                          {v.stockQty === 0 ? <span className="text-[#9E2A3B]">SOLD OUT</span> : v.stockQty}
                        </td>
                        <td className="py-2.5 flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            placeholder={String(v.stockQty)}
                            value={stockDrafts[v.id] ?? ''}
                            onChange={(e) => setStockDrafts({ ...stockDrafts, [v.id]: e.target.value })}
                            className="h-8 w-20 rounded border border-[#DEC9CD] px-2 font-mono text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(v.id)}
                            className="h-8 rounded bg-[#2B1E1F] px-3 text-xs text-white"
                          >
                            Update
                          </button>
                        </td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Recent Stock History</h2>
            <ul className="mt-3 divide-y divide-[#F3E6E9] text-xs">
              {((overview?.stockHistory as Array<Record<string, unknown>>) || []).map((h) => (
                <li key={String(h.id)} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>
                    <strong>{String(h.productName)}</strong> ({String(h.variantLabel)}) · {String(h.reason)}
                  </span>
                  <span className="font-mono tabular-nums">
                    {Number(h.previousQty)} → {Number(h.newQty)} ({Number(h.delta) >= 0 ? `+${Number(h.delta)}` : Number(h.delta)})
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 4. ORDERS & PAYMENTS TAB */}
      {tab === 'orders' && (
        <div className="mt-6 space-y-8">
          {/* Bank Transfer Review & Payment Transactions */}
          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
              Payment Transactions & Bank Transfer Verification
            </h2>
            {transactions.length === 0 ? (
              <p className="mt-3 text-sm text-[#6B5658]">No payment transactions recorded yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {transactions.map((txn) => (
                  <div key={String(txn.id)} className="rounded-xl border border-[#EBDADF] bg-[#FDF9F7] p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#2B1E1F]">
                        {String(txn.transactionRef)} · Order #{String(txn.orderNumber)}
                      </span>
                      <span className="font-semibold uppercase text-[#9D4E5A]">
                        {String(txn.provider)} · {String(txn.status)} · {formatLkr(Number(txn.amountLkr))}
                      </span>
                    </div>
                    {Boolean(txn.transferReference) && (
                      <p className="mt-1 text-[#4A3437]">Transfer Ref: {String(txn.transferReference)}</p>
                    )}
                    {Boolean(txn.receiptImageData) && (
                      <div className="mt-2">
                        <img src={String(txn.receiptImageData)} alt="Uploaded bank slip" className="max-h-40 rounded border border-[#DEC9CD]" />
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {txn.status === 'pending_verification' && (
                        <>
                          <button type="button" onClick={() => handleReviewTxn(Number(txn.id), 'approve')} className="h-8 rounded bg-[#4F6D4D] px-3 text-white">
                            Approve Transfer
                          </button>
                          <button type="button" onClick={() => handleReviewTxn(Number(txn.id), 'reject')} className="h-8 rounded bg-[#9E2A3B] px-3 text-white">
                            Reject Transfer
                          </button>
                        </>
                      )}
                      {txn.status === 'succeeded' && (
                        <button type="button" onClick={() => handleRefundTxn(Number(txn.id))} className="h-8 rounded border border-[#9E2A3B] px-3 text-[#9E2A3B]">
                          Record Refund
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Orders List */}
          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
                Customer Orders ({filteredOrders.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                <input
                  type="search"
                  placeholder="Search order # or customer..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="h-9 rounded-lg border border-[#DEC9CD] px-3 text-xs"
                />
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  className="h-9 rounded-lg border border-[#DEC9CD] px-3 text-xs"
                >
                  <option value="all">All Statuses</option>
                  {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {filteredOrders.map((ord) => (
                <div key={String(ord.id)} className="rounded-xl border border-[#EBDADF] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-sm font-semibold text-[#2B1E1F]">#{String(ord.orderNumber)}</span>
                      <span className="ml-2 text-[#6B5658]">
                        {String(ord.customerName)} · {String(ord.customerPhone)} · {String(ord.district)}
                      </span>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#9D4E5A]">
                      {formatLkr(Number(ord.totalLkr))} ({String(ord.paymentMethod)})
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <select
                      value={String(ord.orderStatus)}
                      onChange={(e) => handleUpdateOrder(Number(ord.id), { orderStatus: e.target.value })}
                      className="h-8 rounded border border-[#DEC9CD] px-2 text-xs"
                    >
                      {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select
                      value={String(ord.paymentStatus)}
                      onChange={(e) => handleUpdateOrder(Number(ord.id), { paymentStatus: e.target.value })}
                      className="h-8 rounded border border-[#DEC9CD] px-2 text-xs"
                    >
                      <option value="pending">pending</option>
                      <option value="pending_verification">pending_verification</option>
                      <option value="paid">paid</option>
                      <option value="cod_uncollected">cod_uncollected</option>
                      <option value="cod_collected">cod_collected</option>
                      <option value="failed">failed</option>
                      <option value="refunded">refunded</option>
                    </select>
                    <input
                      type="text"
                      defaultValue={String(ord.trackingReference || '')}
                      placeholder="Tracking ref..."
                      onBlur={(e) => {
                        if (e.target.value !== (ord.trackingReference || '')) {
                          handleUpdateOrder(Number(ord.id), { trackingReference: e.target.value });
                        }
                      }}
                      className="h-8 rounded border border-[#DEC9CD] px-2 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. REVIEWS MODERATION TAB */}
      {tab === 'reviews' && (
        <div className="mt-6 rounded-xl border border-[#EBDADF] bg-white p-6">
          <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Customer Review Moderation</h2>
          {reviews.length === 0 ? (
            <p className="mt-4 text-sm text-[#6B5658]">No customer reviews submitted yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {reviews.map((rev) => (
                <div key={String(rev.id)} className="rounded-xl border border-[#EBDADF] p-4 text-sm">
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-semibold text-[#2B1E1F]">
                      {String(rev.productName)} — {Number(rev.rating)}/5 · {String(rev.title)}
                    </p>
                    <span className="text-xs font-medium uppercase text-[#9D4E5A]">
                      {String(rev.moderationStatus)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#5C474A]">{String(rev.body)}</p>
                  <p className="mt-1 text-xs text-[#7D6366]">
                    By {String(rev.reviewerName)} {rev.isVerifiedPurchase ? '(Verified Purchase)' : ''}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => handleModerateReview(Number(rev.id), 'approved')} className="inline-flex h-8 items-center gap-1 rounded bg-[#4F6D4D] px-3 text-xs text-white">
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button type="button" onClick={() => handleModerateReview(Number(rev.id), 'rejected')} className="inline-flex h-8 items-center gap-1 rounded bg-[#9E2A3B] px-3 text-xs text-white">
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. CUSTOMERS TAB */}
      {tab === 'customers' && (
        <div className="mt-6 rounded-xl border border-[#EBDADF] bg-white p-6">
          <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Customer Directory</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#EBDADF] text-xs text-[#7D6366]">
                  <th className="py-2">Name</th>
                  <th className="py-2">Email</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Orders</th>
                  <th className="py-2">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E6E9]">
                {customers.map((c) => (
                  <tr key={String(c.id)}>
                    <td className="py-2.5">{String(c.fullName || 'Customer')}</td>
                    <td className="py-2.5 text-xs">{String(c.email)}</td>
                    <td className="py-2.5 text-xs uppercase">{String(c.role)}</td>
                    <td className="py-2.5 font-mono tabular-nums">{Number(c.orderCount)}</td>
                    <td className="py-2.5 font-mono tabular-nums">{formatLkr(Number(c.totalSpentLkr))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. COUPONS & SHIPPING TAB */}
      {tab === 'shipping' && (
        <div className="mt-6 space-y-8">
          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Promo Coupons</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await fetch('/api/admin/coupons', {
                  method: 'POST',
                  headers: authHeaders,
                  body: JSON.stringify(newCoupon),
                });
                setNewCoupon({ code: '', description: '', discountType: 'percentage', discountValue: '10', minOrderLkr: '0' });
                showToast('Coupon created');
                await loadAdminData(adminToken);
              }}
              className="mt-4 flex flex-wrap gap-2"
            >
              <input type="text" required placeholder="CODE" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })} className="h-9 rounded-lg border border-[#DEC9CD] px-3 text-xs uppercase" />
              <select value={newCoupon.discountType} onChange={(e) => setNewCoupon({ ...newCoupon, discountType: e.target.value })} className="h-9 rounded-lg border border-[#DEC9CD] px-2 text-xs">
                <option value="percentage">% Off</option>
                <option value="fixed_lkr">Fixed LKR</option>
              </select>
              <input type="number" required placeholder="Value" value={newCoupon.discountValue} onChange={(e) => setNewCoupon({ ...newCoupon, discountValue: e.target.value })} className="h-9 w-24 rounded-lg border border-[#DEC9CD] px-2 text-xs" />
              <input type="number" placeholder="Min LKR" value={newCoupon.minOrderLkr} onChange={(e) => setNewCoupon({ ...newCoupon, minOrderLkr: e.target.value })} className="h-9 w-28 rounded-lg border border-[#DEC9CD] px-2 text-xs" />
              <button type="submit" className="h-9 rounded-lg bg-[#9D4E5A] px-4 text-xs font-medium text-white">Add Coupon</button>
            </form>
            <div className="mt-4 space-y-2 text-xs">
              {coupons.map((cp) => (
                <div key={String(cp.id)} className="flex items-center justify-between rounded border border-[#EBDADF] p-3">
                  <span><strong>{String(cp.code)}</strong> · {String(cp.discountType)} ({String(cp.discountValue)}) · Used {Number(cp.usedCount)}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/coupons/${cp.id}`, { method: 'DELETE', headers: authHeaders });
                      await loadAdminData(adminToken);
                    }}
                    className="text-[#9E2A3B]"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Sri Lanka District Shipping Zones</h2>
            <p className="mt-1 text-xs text-[#6B5658]">
              Orders above {formatLkr(storeSettings.freeDeliveryThresholdLkr)} automatically receive free delivery.
            </p>
            <div className="mt-4 space-y-4">
              {shippingRules.map((rule) => (
                <div key={rule.id} className="rounded-xl border border-[#EBDADF] p-4 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="text"
                      value={rule.zoneName}
                      onChange={(e) => setShippingRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, zoneName: e.target.value } : r)))}
                      className="h-9 rounded border border-[#DEC9CD] px-3 font-medium"
                    />
                    <input
                      type="number"
                      value={rule.feeLkr}
                      onChange={(e) => setShippingRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, feeLkr: Number(e.target.value) } : r)))}
                      className="h-9 w-28 rounded border border-[#DEC9CD] px-3 font-mono"
                    />
                    <input
                      type="text"
                      value={rule.estimatedDays}
                      onChange={(e) => setShippingRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, estimatedDays: e.target.value } : r)))}
                      className="h-9 rounded border border-[#DEC9CD] px-3"
                    />
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={rule.codAvailable}
                        onChange={(e) => setShippingRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, codAvailable: e.target.checked } : r)))}
                      />
                      COD Available
                    </label>
                    <button type="button" onClick={() => handleUpdateShippingRule(rule)} className="h-9 rounded bg-[#2B1E1F] px-4 text-white">
                      Save Zone
                    </button>
                  </div>
                  <p className="mt-2 text-[#7D6366]">Districts: {rule.districts.join(', ')}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 8. SETTINGS & LEGAL TAB */}
      {tab === 'settings' && (
        <div className="mt-6 space-y-8">
          {/* Store & Banner Settings */}
          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Storefront, Contact & Delivery Threshold</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
              <div>
                <label className="font-medium">Announcement Bar</label>
                <input type="text" value={storeDraft.announcementText} onChange={(e) => setStoreDraft({ ...storeDraft, announcementText: e.target.value })} className="mt-1 h-9 w-full rounded border border-[#DEC9CD] px-3" />
              </div>
              <div>
                <label className="font-medium">Free Delivery Threshold (LKR)</label>
                <input type="number" value={storeDraft.freeDeliveryThresholdLkr} onChange={(e) => setStoreDraft({ ...storeDraft, freeDeliveryThresholdLkr: Number(e.target.value) })} className="mt-1 h-9 w-full rounded border border-[#DEC9CD] px-3 font-mono" />
              </div>
              <div>
                <label className="font-medium">Support Email</label>
                <input type="email" value={storeDraft.supportEmail} onChange={(e) => setStoreDraft({ ...storeDraft, supportEmail: e.target.value })} className="mt-1 h-9 w-full rounded border border-[#DEC9CD] px-3" />
              </div>
              <div>
                <label className="font-medium">WhatsApp Number (digits only, e.g. 9477...)</label>
                <input type="text" value={storeDraft.whatsappNumber} onChange={(e) => setStoreDraft({ ...storeDraft, whatsappNumber: e.target.value })} className="mt-1 h-9 w-full rounded border border-[#DEC9CD] px-3 font-mono" />
              </div>
              <div>
                <label className="font-medium">Instagram Handle</label>
                <input type="text" value={storeDraft.instagramHandle} onChange={(e) => setStoreDraft({ ...storeDraft, instagramHandle: e.target.value })} className="mt-1 h-9 w-full rounded border border-[#DEC9CD] px-3" />
              </div>
              <div>
                <label className="font-medium">Hero Headline</label>
                <input type="text" value={storeDraft.heroHeadline} onChange={(e) => setStoreDraft({ ...storeDraft, heroHeadline: e.target.value })} className="mt-1 h-9 w-full rounded border border-[#DEC9CD] px-3" />
              </div>
            </div>
            <button type="button" onClick={() => handleSaveSetting('store', storeDraft)} className="mt-4 h-9 rounded-lg bg-[#9D4E5A] px-5 text-xs font-medium text-white">
              Save Store Settings
            </button>
          </div>

          {/* Payment & Shariah Compliance Policy Settings */}
          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
              Payment Gateways & Halal-Conscious Policy
            </h2>
            <div className="mt-4 space-y-5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex items-center gap-2 rounded-lg border border-[#EBDADF] p-3">
                  <input type="checkbox" checked={paymentDraft.card.enabled} onChange={(e) => setPaymentDraft({ ...paymentDraft, card: { ...paymentDraft.card, enabled: e.target.checked } })} />
                  <span>Card Payments (PayHere: Visa / MC / Amex)</span>
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-[#EBDADF] p-3">
                  <input type="checkbox" checked={paymentDraft.bankTransfer.enabled} onChange={(e) => setPaymentDraft({ ...paymentDraft, bankTransfer: { ...paymentDraft.bankTransfer, enabled: e.target.checked } })} />
                  <span>Direct Sri Lankan Bank Transfer</span>
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-[#EBDADF] p-3">
                  <input type="checkbox" checked={paymentDraft.cod.enabled} onChange={(e) => setPaymentDraft({ ...paymentDraft, cod: { ...paymentDraft.cod, enabled: e.target.checked } })} />
                  <span>Cash on Delivery (COD)</span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-[#EBDADF] bg-[#FDF9F7] p-4">
                <p className="sm:col-span-2 font-semibold text-[#2B1E1F]">Verified Bank Transfer Account Details</p>
                <input type="text" placeholder="Bank Name" value={paymentDraft.bankTransfer.bankName} onChange={(e) => setPaymentDraft({ ...paymentDraft, bankTransfer: { ...paymentDraft.bankTransfer, bankName: e.target.value } })} className="h-9 rounded border border-[#DEC9CD] bg-white px-3" />
                <input type="text" placeholder="Account Holder" value={paymentDraft.bankTransfer.accountHolder} onChange={(e) => setPaymentDraft({ ...paymentDraft, bankTransfer: { ...paymentDraft.bankTransfer, accountHolder: e.target.value } })} className="h-9 rounded border border-[#DEC9CD] bg-white px-3" />
                <input type="text" placeholder="Account Number" value={paymentDraft.bankTransfer.accountNumber} onChange={(e) => setPaymentDraft({ ...paymentDraft, bankTransfer: { ...paymentDraft.bankTransfer, accountNumber: e.target.value } })} className="h-9 rounded border border-[#DEC9CD] bg-white px-3 font-mono" />
                <input type="text" placeholder="Branch" value={paymentDraft.bankTransfer.branch} onChange={(e) => setPaymentDraft({ ...paymentDraft, bankTransfer: { ...paymentDraft.bankTransfer, branch: e.target.value } })} className="h-9 rounded border border-[#DEC9CD] bg-white px-3" />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Koko Config */}
                <div className="rounded-lg border border-[#EBDADF] p-4 space-y-2">
                  <div className="flex items-center justify-between font-semibold text-[#2B1E1F]">
                    <span>Koko BNPL Configuration</span>
                    <AlertTriangle className="h-4 w-4 text-[#A66324]" />
                  </div>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={paymentDraft.koko.enabled} onChange={(e) => setPaymentDraft({ ...paymentDraft, koko: { ...paymentDraft.koko, enabled: e.target.checked } })} /> Enable Koko Option</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={paymentDraft.koko.merchantApproved} onChange={(e) => setPaymentDraft({ ...paymentDraft, koko: { ...paymentDraft.koko, merchantApproved: e.target.checked } })} /> Merchant Approval Obtained</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={paymentDraft.koko.shariahComplianceVerified} onChange={(e) => setPaymentDraft({ ...paymentDraft, koko: { ...paymentDraft.koko, shariahComplianceVerified: e.target.checked } })} /> Written Shariah Compliance Verified</label>
                  <input type="text" placeholder="Shariah adviser / document reference" value={paymentDraft.koko.shariahVerificationEvidence} onChange={(e) => setPaymentDraft({ ...paymentDraft, koko: { ...paymentDraft.koko, shariahVerificationEvidence: e.target.value } })} className="h-8 w-full rounded border border-[#DEC9CD] px-2" />
                </div>

                {/* Mintpay Config */}
                <div className="rounded-lg border border-[#EBDADF] p-4 space-y-2">
                  <div className="flex items-center justify-between font-semibold text-[#2B1E1F]">
                    <span>Mintpay BNPL Configuration</span>
                    <AlertTriangle className="h-4 w-4 text-[#A66324]" />
                  </div>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={paymentDraft.mintpay.enabled} onChange={(e) => setPaymentDraft({ ...paymentDraft, mintpay: { ...paymentDraft.mintpay, enabled: e.target.checked } })} /> Enable Mintpay Option</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={paymentDraft.mintpay.merchantApproved} onChange={(e) => setPaymentDraft({ ...paymentDraft, mintpay: { ...paymentDraft.mintpay, merchantApproved: e.target.checked } })} /> Merchant Approval Obtained</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={paymentDraft.mintpay.shariahComplianceVerified} onChange={(e) => setPaymentDraft({ ...paymentDraft, mintpay: { ...paymentDraft.mintpay, shariahComplianceVerified: e.target.checked } })} /> Written Shariah Compliance Verified</label>
                  <input type="text" placeholder="Shariah adviser / document reference" value={paymentDraft.mintpay.shariahVerificationEvidence} onChange={(e) => setPaymentDraft({ ...paymentDraft, mintpay: { ...paymentDraft.mintpay, shariahVerificationEvidence: e.target.value } })} className="h-8 w-full rounded border border-[#DEC9CD] px-2" />
                </div>
              </div>
            </div>
            <button type="button" onClick={() => handleSaveSetting('payment', paymentDraft)} className="mt-4 h-9 rounded-lg bg-[#9D4E5A] px-5 text-xs font-medium text-white">
              Save Payment & Shariah Settings
            </button>
          </div>

          {/* Meta Pixel, GA4 & Search Console */}
          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">
              Meta Pixel, Google Analytics 4 & Search Console
            </h2>
            <p className="mt-1 text-xs text-[#6B5658]">
              Leave blank until you have your real property IDs. Events fire only after user cookie consent.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
              <div>
                <label className="font-medium">Meta Pixel ID (numeric)</label>
                <input type="text" placeholder="e.g. 123456789012345" value={trackingDraft.metaPixelId} onChange={(e) => setTrackingDraft({ ...trackingDraft, metaPixelId: e.target.value })} className="mt-1 h-9 w-full rounded border border-[#DEC9CD] px-3 font-mono" />
              </div>
              <div>
                <label className="font-medium">Google Analytics 4 Measurement ID</label>
                <input type="text" placeholder="e.g. G-XXXXXXXXXX" value={trackingDraft.ga4MeasurementId} onChange={(e) => setTrackingDraft({ ...trackingDraft, ga4MeasurementId: e.target.value })} className="mt-1 h-9 w-full rounded border border-[#DEC9CD] px-3 font-mono" />
              </div>
              <div>
                <label className="font-medium">Google Search Console Verification Token</label>
                <input type="text" placeholder="google-site-verification content" value={trackingDraft.googleSearchConsoleVerification} onChange={(e) => setTrackingDraft({ ...trackingDraft, googleSearchConsoleVerification: e.target.value })} className="mt-1 h-9 w-full rounded border border-[#DEC9CD] px-3 font-mono" />
              </div>
              <label className="flex items-center gap-2 pt-5">
                <input type="checkbox" checked={trackingDraft.enableMetaCapi} onChange={(e) => setTrackingDraft({ ...trackingDraft, enableMetaCapi: e.target.checked })} />
                <span>Enable Server-Side Meta Conversions API (requires META_CAPI_ACCESS_TOKEN)</span>
              </label>
            </div>
            <button type="button" onClick={() => handleSaveSetting('tracking', trackingDraft)} className="mt-4 h-9 rounded-lg bg-[#9D4E5A] px-5 text-xs font-medium text-white">
              Save Analytics Settings
            </button>
          </div>

          {/* Editable Legal Policies */}
          <div className="rounded-xl border border-[#EBDADF] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#2B1E1F]">Editable Legal Policies</h2>
            <div className="mt-4 space-y-4 text-xs">
              {(
                [
                  ['privacyPolicy', 'Privacy Policy'],
                  ['termsAndConditions', 'Terms & Conditions'],
                  ['shippingPolicy', 'Shipping & Delivery Policy'],
                  ['refundPolicy', 'Returns & Refund Policy'],
                  ['cookiePolicy', 'Cookie Policy'],
                  ['paymentPolicy', 'Payment & Shariah Policy'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="font-semibold text-[#2B1E1F]">{label}</label>
                  <textarea
                    rows={3}
                    value={legalDraft[field]}
                    onChange={(e) => setLegalDraft({ ...legalDraft, [field]: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#DEC9CD] p-3"
                  />
                </div>
              ))}
            </div>
            <button type="button" onClick={() => handleSaveSetting('legal', legalDraft)} className="mt-4 h-9 rounded-lg bg-[#9D4E5A] px-5 text-xs font-medium text-white">
              Save Legal Policies
            </button>
          </div>
        </div>
      )}

      {/* 9. DOMAIN, SSL & BACKUPS TAB */}
      {tab === 'domain' && (
        <DomainHostingPanel
          adminToken={adminToken}
          googleSearchConsoleVerification={trackingDraft.googleSearchConsoleVerification}
        />
      )}
    </section>
  );
};
