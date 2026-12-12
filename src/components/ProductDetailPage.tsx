import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  ZoomIn,
} from 'lucide-react';
import { SKIN_TYPES, formatLkr } from '../lib/constants.ts';
import type {
  PaymentSettings,
  Product,
  ProductVariant,
  ReviewItem,
  StoreSettings,
  UserSession,
} from '../types/store.ts';
import { ProductCard } from './ProductCard.tsx';
import { ProductVisual } from './ProductVisual.tsx';

interface ProductDetailPageProps {
  product: Product;
  allProducts: Product[];
  store: StoreSettings;
  paymentSettings: PaymentSettings;
  wishlistIds: number[];
  user: UserSession | null;
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onOpenProduct: (slug: string) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onBuyNow: (product: Product, variant: ProductVariant, quantity: number) => void;
  onToggleWishlist: (productId: number) => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  allProducts,
  store,
  paymentSettings,
  wishlistIds,
  user,
  onNavigate,
  onOpenProduct,
  onQuickView,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
}) => {
  const [selectedVariantId, setSelectedVariantId] = useState<number>(
    () => (product.variants.find((v) => v.isDefault) ?? product.variants[0])?.id ?? 0,
  );
  const [quantity, setQuantity] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [shareToast, setShareToast] = useState<string | null>(null);

  // Genuine verified reviews loaded from PostgreSQL
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    reviewerName: user?.fullName || '',
    reviewerEmail: user?.email || '',
    rating: 5,
    title: '',
    body: '',
    skinType: 'Normal skin',
    orderNumber: '',
  });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);

  // Frequently bought together selection
  const fbtProducts = product.frequentlyBoughtIds
    .map((id) => allProducts.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));
  const [fbtSelectedIds, setFbtSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    const def = product.variants.find((v) => v.isDefault) ?? product.variants[0];
    setSelectedVariantId(def?.id ?? 0);
    setQuantity(1);
    setActiveImageIdx(0);
    setFbtSelectedIds([product.id, ...product.frequentlyBoughtIds]);

    setLoadingReviews(true);
    fetch(`/api/products/${encodeURIComponent(product.slug)}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.reviews)) {
          setReviews(data.reviews);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingReviews(false));
  }, [product]);

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const isSoldOut = !activeVariant || activeVariant.stockQty <= 0;
  const isWishlisted = wishlistIds.includes(product.id);

  const hasDiscount =
    Boolean(activeVariant?.originalPriceLkr) &&
    (activeVariant?.originalPriceLkr ?? 0) > (activeVariant?.priceLkr ?? 0);
  const discountPct =
    hasDiscount && activeVariant?.originalPriceLkr
      ? Math.round(
          ((activeVariant.originalPriceLkr - activeVariant.priceLkr) /
            activeVariant.originalPriceLkr) *
            100,
        )
      : 0;

  const images =
    product.images.length > 0
      ? product.images
      : [{ url: '', alt: product.name, angle: 'Primary', visualType: 'serum' as const }];

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?product=${encodeURIComponent(product.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareToast('Product link copied');
      setTimeout(() => setShareToast(null), 2500);
    } catch {
      setShareToast(shareUrl);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewSubmitting(true);
    setReviewMessage(null);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.token ? { Authorization: `Bearer ${user.token}` } : {}),
        },
        body: JSON.stringify({
          productId: product.id,
          ...reviewForm,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit review.');
      setReviewMessage(data.message);
      setReviewForm((prev) => ({ ...prev, title: '', body: '', orderNumber: '' }));
      setShowReviewForm(false);
    } catch (err: unknown) {
      setReviewMessage(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const fbtItems = [product, ...fbtProducts];
  const fbtTotalLkr = fbtItems
    .filter((p) => fbtSelectedIds.includes(p.id))
    .reduce((sum, p) => {
      const v = p.variants.find((x) => x.isDefault) ?? p.variants[0];
      return sum + (v?.priceLkr ?? 0);
    }, 0);

  const handleAddFbtToBag = () => {
    for (const p of fbtItems) {
      if (!fbtSelectedIds.includes(p.id)) continue;
      const v = p.variants.find((x) => x.isDefault) ?? p.variants[0];
      if (v && v.stockQty > 0) {
        onAddToCart(p, v, 1);
      }
    }
  };

  const relatedProducts = allProducts
    .filter((p) => p.id !== product.id)
    .sort((a, b) => Number(b.categoryId === product.categoryId) - Number(a.categoryId === product.categoryId))
    .slice(0, 3);

  const avgRating =
    reviews.length > 0
      ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
      : null;

  return (
    <article className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumbs */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-[#7D6366]" aria-label="Breadcrumb">
        <button type="button" onClick={() => onNavigate('home')} className="hover:text-[#9D4E5A]">
          Home
        </button>
        <ChevronRight className="h-3.5 w-3.5" />
        <button
          type="button"
          onClick={() =>
            onNavigate('shop', product.category ? { category: product.category.slug } : undefined)
          }
          className="hover:text-[#9D4E5A]"
        >
          {product.category?.name ?? 'Shop'}
        </button>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-[#2B1E1F]">{product.name}</span>
      </nav>

      {/* Main Split: Sticky Gallery Left + Contiguous Purchase Module Right */}
      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
        {/* A. Product Image Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-24">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#EBDADF] bg-[#F7ECEE]">
            <ProductVisual
              image={images[activeImageIdx] ?? images[0]}
              productName={product.name}
              zoomable={Boolean(images[activeImageIdx]?.url)}
              className="h-full w-full"
            />
            {images[activeImageIdx]?.url && (
              <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-md bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#4A3437] backdrop-blur-xs">
                <ZoomIn className="h-3.5 w-3.5 text-[#9D4E5A]" />
                <span>Hover or tap to zoom</span>
              </div>
            )}
          </div>

          <div className="mt-3 grid grid-cols-4 gap-3">
            {images.map((img, idx) => (
              <button
                key={`${img.angle}-${idx}`}
                type="button"
                onClick={() => setActiveImageIdx(idx)}
                className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                  activeImageIdx === idx
                    ? 'border-[#9D4E5A] ring-1 ring-[#9D4E5A]'
                    : 'border-[#EBDADF] hover:border-[#C9A7AE]'
                }`}
              >
                <div className="aspect-[4/3] w-full bg-[#F7ECEE]">
                  <ProductVisual image={img} productName={product.name} className="h-full w-full" />
                </div>
                <span className="truncate bg-white px-2 py-1 text-[11px] text-[#5C474A]">
                  {img.angle}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* B. Product Purchasing Module */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7D6366]">
              <span>
                {product.category?.name ?? 'Skincare'} · SKU {activeVariant?.sku ?? 'N/A'}
                {product.isDemo ? ' · Demonstration Formula' : ''}
              </span>
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1 text-[#5C474A] hover:text-[#9D4E5A]"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{shareToast || 'Share'}</span>
              </button>
            </div>

            <h1 className="mt-2 font-display text-3xl font-semibold leading-tight text-[#2B1E1F] sm:text-4xl">
              {product.name}
            </h1>
            <p className="mt-1.5 text-sm font-medium text-[#8C5961]">{product.subtitle}</p>

            {/* Honest Rating Line */}
            <div className="mt-3 flex items-center gap-2 text-xs">
              {reviews.length > 0 && avgRating !== null ? (
                <a href="#reviews-section" className="flex items-center gap-1.5 text-[#2B1E1F] hover:text-[#9D4E5A]">
                  <Star className="h-4 w-4 fill-[#C28D5C] text-[#C28D5C]" />
                  <span className="font-semibold tabular-nums">{avgRating} / 5</span>
                  <span className="text-[#7D6366]">({reviews.length} verified reviews)</span>
                </a>
              ) : (
                <a href="#reviews-section" className="text-[#7D6366] hover:text-[#9D4E5A]">
                  No verified reviews yet · Be the first to review
                </a>
              )}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#5C474A]">{product.shortDescription}</p>

            {/* Price & Savings */}
            <div className="mt-5 flex flex-wrap items-baseline gap-3 border-y border-[#F3E6E9] py-4">
              <span className="font-mono text-2xl font-semibold tabular-nums text-[#2B1E1F]">
                {activeVariant ? formatLkr(activeVariant.priceLkr) : 'Unavailable'}
              </span>
              {hasDiscount && activeVariant?.originalPriceLkr && (
                <>
                  <span className="font-mono text-base tabular-nums text-[#9B8588] line-through">
                    {formatLkr(activeVariant.originalPriceLkr)}
                  </span>
                  <span className="text-xs font-semibold text-[#9D4E5A]">
                    Save {discountPct}%
                  </span>
                </>
              )}
              <span
                className={`ml-auto text-xs font-semibold ${
                  isSoldOut
                    ? 'text-[#9E2A3B]'
                    : activeVariant && activeVariant.stockQty <= activeVariant.lowStockThreshold
                      ? 'text-[#A66324]'
                      : 'text-[#4F6D4D]'
                }`}
              >
                {isSoldOut
                  ? 'SOLD OUT'
                  : activeVariant && activeVariant.stockQty <= activeVariant.lowStockThreshold
                    ? `Low Stock (${activeVariant.stockQty} left)`
                    : `In Stock (${activeVariant?.stockQty} available)`}
              </span>
            </div>

            {/* Size / Variant Selector */}
            <div className="mt-5">
              <p className="text-xs font-semibold tracking-wide text-[#4A3437]">
                Select Size / Format
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                {product.variants.map((variant) => {
                  const selected = variant.id === activeVariant?.id;
                  const out = variant.stockQty <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`flex flex-col items-start rounded-xl border px-4 py-2 text-left transition-all ${
                        selected
                          ? 'border-[#9D4E5A] bg-[#FCF4F5] ring-1 ring-[#9D4E5A]'
                          : 'border-[#DFC9CD] bg-white hover:border-[#9D4E5A]'
                      } ${out ? 'opacity-65' : ''}`}
                    >
                      <span className="text-xs font-semibold text-[#2B1E1F]">
                        {variant.sizeLabel}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[#6B5658]">
                        {out ? 'Sold Out' : formatLkr(variant.priceLkr)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & Primary Purchase Buttons */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex h-12 items-center justify-between rounded-lg border border-[#DEC9CD] bg-[#FDF9F7] px-2 sm:w-32">
                <button
                  type="button"
                  disabled={isSoldOut || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-8 w-8 items-center justify-center rounded text-[#4A3437] hover:bg-white disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono text-sm font-medium tabular-nums">{quantity}</span>
                <button
                  type="button"
                  disabled={isSoldOut || quantity >= (activeVariant?.stockQty ?? 1)}
                  onClick={() =>
                    setQuantity((q) => Math.min(activeVariant?.stockQty ?? 1, q + 1))
                  }
                  aria-label="Increase quantity"
                  className="flex h-8 w-8 items-center justify-center rounded text-[#4A3437] hover:bg-white disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isSoldOut}
                onClick={() => activeVariant && onAddToCart(product, activeVariant, quantity)}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[#9D4E5A] px-6 text-sm font-medium text-white transition-colors hover:bg-[#843D49] disabled:cursor-not-allowed disabled:bg-[#D9C7CA] disabled:text-[#6B5658]"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{isSoldOut ? 'SOLD OUT' : 'Add to Bag'}</span>
              </button>

              <button
                type="button"
                disabled={isSoldOut}
                onClick={() => activeVariant && onBuyNow(product, activeVariant, quantity)}
                className="h-12 rounded-lg border border-[#2B1E1F] bg-[#2B1E1F] px-5 text-sm font-medium text-white transition-colors hover:bg-[#422F31] disabled:cursor-not-allowed disabled:border-[#D9C7CA] disabled:bg-[#E7DADF] disabled:text-[#7D6366]"
              >
                Buy Now
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                  isWishlisted
                    ? 'border-[#9D4E5A] bg-[#FCF4F5] text-[#9D4E5A]'
                    : 'border-[#DEC9CD] bg-white text-[#4A3437] hover:border-[#9D4E5A]'
                }`}
              >
                <Heart className="h-4 w-4" fill={isWishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>

            {/* Islandwide Delivery & Payment Options Disclosure */}
            <div className="mt-6 space-y-2.5 rounded-xl bg-[#FAF3F4] p-4 text-xs text-[#5C474A]">
              <p className="flex items-center gap-2">
                <Truck className="h-4 w-4 shrink-0 text-[#9D4E5A]" />
                <span>
                  Islandwide delivery across Sri Lanka · Free above{' '}
                  <strong className="font-mono">{formatLkr(store.freeDeliveryThresholdLkr)}</strong>
                </span>
              </p>
              <p className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#9D4E5A]" />
                <span>
                  Accepted at checkout:{' '}
                  {[
                    paymentSettings.card.enabled ? 'Visa / Mastercard / Amex' : null,
                    paymentSettings.bankTransfer.enabled ? 'Bank Transfer' : null,
                    paymentSettings.cod.enabled ? 'Cash on Delivery' : null,
                    paymentSettings.koko.enabled && paymentSettings.koko.merchantApproved
                      ? 'Koko (3 instalments)'
                      : null,
                    paymentSettings.mintpay.enabled && paymentSettings.mintpay.merchantApproved
                      ? 'Mintpay (3 instalments)'
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Deep Educational Product Sections */}
      <div className="mt-14 space-y-12">
        {/* C & D: Product Overview & Recommended Skin Types */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8 lg:col-span-8">
            <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">FORMULATION OVERVIEW</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#2B1E1F]">
              What It Is & How It Fits Your Routine
            </h2>

            <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-[#8C5961]">What It Is</dt>
                <dd className="mt-1 text-sm leading-relaxed text-[#4A3437]">{product.overview.whatItIs}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[#8C5961]">What It Does</dt>
                <dd className="mt-1 text-sm leading-relaxed text-[#4A3437]">{product.overview.whatItDoes}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[#8C5961]">What Makes It Different</dt>
                <dd className="mt-1 text-sm leading-relaxed text-[#4A3437]">{product.overview.whatMakesItDifferent}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[#8C5961]">Texture & Finish</dt>
                <dd className="mt-1 text-sm leading-relaxed text-[#4A3437]">{product.overview.textureProfile}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[#8C5961]">Intended Purpose & Routine Step</dt>
                <dd className="mt-1 text-sm leading-relaxed text-[#4A3437]">
                  {product.overview.intendedPurpose} ({product.overview.routineFit})
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[#8C5961]">Realistic Expectations</dt>
                <dd className="mt-1 text-sm leading-relaxed text-[#4A3437]">{product.overview.realisticExpectations}</dd>
              </div>
            </dl>
          </div>

          {/* D. Recommended Skin Types */}
          <div className="rounded-2xl border border-[#EBDADF] bg-[#FAF3F4] p-6 sm:p-8 lg:col-span-4">
            <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">SUITABILITY</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#2B1E1F]">
              Recommended Skin Types
            </h2>
            <p className="mt-2 text-xs text-[#6B5658]">
              Only skin types verified as compatible with this formulation are marked below.
            </p>
            <ul className="mt-5 space-y-2.5">
              {SKIN_TYPES.map((st) => {
                const supported = product.recommendedSkinTypes.includes(st);
                return (
                  <li
                    key={st}
                    className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm ${
                      supported
                        ? 'border-[#DFC4C9] bg-white font-medium text-[#2B1E1F]'
                        : 'border-transparent bg-white/40 text-[#9B8588]'
                    }`}
                  >
                    <span>{st}</span>
                    <span className="text-xs">
                      {supported ? (
                        <span className="inline-flex items-center gap-1 text-[#4F6D4D]">
                          <Check className="h-3.5 w-3.5" /> Suitable
                        </span>
                      ) : (
                        'Not primary match'
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* E. Key Benefits */}
        <section className="rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8">
          <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">COSMETIC BENEFITS</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-[#2B1E1F]">
            Key Benefits Explained Clearly
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {product.keyBenefits.map((b, idx) => (
              <div key={idx} className="border-t border-[#EBDADF] pt-4">
                <div className="flex items-center gap-2 text-[#9D4E5A]">
                  <Sparkles className="h-4 w-4" />
                  <h3 className="font-display text-lg font-semibold text-[#2B1E1F]">{b.title}</h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#5C474A]">{b.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* F. Detailed Ingredients & Full INCI */}
        <section className="rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8">
          <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">INGREDIENT TRANSPARENCY</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-[#2B1E1F]">
            Key Ingredients & Full INCI List
          </h2>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#EBDADF] text-xs font-semibold text-[#7D6366]">
                  <th className="py-3 pr-4">Ingredient</th>
                  <th className="py-3 pr-4">Function</th>
                  <th className="py-3 pr-4">Role in Formulation</th>
                  <th className="py-3">Precautions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E6E9]">
                {product.ingredients.map((ing, i) => (
                  <tr key={i}>
                    <td className="py-3.5 pr-4 font-medium text-[#2B1E1F]">{ing.name}</td>
                    <td className="py-3.5 pr-4 text-[#8C5961]">{ing.function}</td>
                    <td className="py-3.5 pr-4 text-[#5C474A]">{ing.role}</td>
                    <td className="py-3.5 text-xs text-[#6B5658]">{ing.precautions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 rounded-xl bg-[#FAF3F4] p-4">
            <p className="text-xs font-semibold text-[#4A3437]">Complete INCI Ingredient List</p>
            <p className="mt-1.5 font-mono text-xs leading-relaxed text-[#5C474A]">
              {product.inciList}
            </p>
          </div>
        </section>

        {/* G & H: How to Use + Cautions & Patch-Test Guide */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8">
            <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">APPLICATION GUIDE</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#2B1E1F]">How to Use</h2>
            <dl className="mt-5 space-y-3.5 text-sm">
              <div className="flex justify-between gap-4 border-b border-[#F3E6E9] pb-2.5">
                <dt className="font-medium text-[#7D6366]">Suitability</dt>
                <dd className="text-right font-semibold text-[#2B1E1F]">{product.howToUse.timeOfDay}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#F3E6E9] pb-2.5">
                <dt className="font-medium text-[#7D6366]">Routine Placement</dt>
                <dd className="text-right text-[#2B1E1F]">{product.howToUse.routineStep}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#F3E6E9] pb-2.5">
                <dt className="font-medium text-[#7D6366]">Dosage</dt>
                <dd className="text-right text-[#2B1E1F]">{product.howToUse.amount}</dd>
              </div>
              <div>
                <dt className="font-medium text-[#7D6366]">Method</dt>
                <dd className="mt-1 text-[#4A3437]">{product.howToUse.method}</dd>
              </div>
              <div>
                <dt className="font-medium text-[#7D6366]">Pairs Well With</dt>
                <dd className="mt-1 text-[#4A3437]">{product.howToUse.combineWith}</dd>
              </div>
              <div>
                <dt className="font-medium text-[#7D6366]">Pairing Precaution</dt>
                <dd className="mt-1 text-[#4A3437]">{product.howToUse.avoidWith}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-[#EBDADF] bg-[#FAF3F4] p-6 sm:p-8">
            <div className="flex items-center gap-2 text-[#9D4E5A]">
              <AlertTriangle className="h-4 w-4" />
              <p className="text-xs font-medium tracking-[0.16em]">SAFETY & STORAGE</p>
            </div>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#2B1E1F]">
              Cautions & 24-Hour Patch-Test Guide
            </h2>
            <dl className="mt-5 space-y-3.5 text-sm">
              <div>
                <dt className="font-semibold text-[#2B1E1F]">Patch-Test Instructions</dt>
                <dd className="mt-1 text-[#5C474A]">{product.cautions.patchTest}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#2B1E1F]">Warnings & Sensitivities</dt>
                <dd className="mt-1 text-[#5C474A]">
                  {product.cautions.irritationWarnings} ({product.cautions.sensitivities})
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#2B1E1F]">Storage (Sri Lankan Climate)</dt>
                <dd className="mt-1 text-[#5C474A]">{product.cautions.storage}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#2B1E1F]">Shelf Life & PAO</dt>
                <dd className="mt-1 text-[#5C474A]">{product.cautions.shelfLife}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* I. Product-Specific FAQs */}
        {product.faqs.length > 0 && (
          <section className="rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8">
            <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">QUESTIONS & ANSWERS</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#2B1E1F]">
              Frequently Asked Questions
            </h2>
            <div className="mt-5 divide-y divide-[#F1E3E6]">
              {product.faqs.map((faq, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div key={idx} className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-[#2B1E1F]"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#9D4E5A] transition-transform ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <p className="mt-2.5 text-sm leading-relaxed text-[#5C474A]">{faq.answer}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* K1. Frequently Bought Together */}
        {fbtProducts.length > 0 && (
          <section className="rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8">
            <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">COMPLETE THE RITUAL</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#2B1E1F]">
              Frequently Bought Together
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-9">
                {fbtItems.map((item) => {
                  const v = item.variants.find((x) => x.isDefault) ?? item.variants[0];
                  const selected = fbtSelectedIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3 ${
                        selected ? 'border-[#9D4E5A] bg-[#FCF4F5]' : 'border-[#EBDADF] opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-[#7D6366]">
                          {item.id === product.id ? 'This item' : item.category?.name}
                        </span>
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() =>
                            setFbtSelectedIds((prev) =>
                              prev.includes(item.id)
                                ? prev.filter((x) => x !== item.id)
                                : [...prev, item.id],
                            )
                          }
                          aria-label={`Include ${item.name}`}
                          className="h-4 w-4 accent-[#9D4E5A]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenProduct(item.slug)}
                        className="mt-2 aspect-[4/3] w-full overflow-hidden rounded-lg"
                      >
                        <ProductVisual
                          image={item.images[0] ?? { url: '', alt: item.name, angle: 'Main' }}
                          productName={item.name}
                          className="h-full w-full"
                        />
                      </button>
                      <p className="mt-2 line-clamp-2 text-xs font-semibold text-[#2B1E1F]">{item.name}</p>
                      <p className="mt-1 font-mono text-xs tabular-nums text-[#5C474A]">
                        {v ? formatLkr(v.priceLkr) : ''}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="rounded-xl bg-[#FAF3F4] p-5 lg:col-span-3">
                <p className="text-xs text-[#6B5658]">Combined Bundle Total</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#2B1E1F]">
                  {formatLkr(fbtTotalLkr)}
                </p>
                <button
                  type="button"
                  disabled={fbtSelectedIds.length === 0}
                  onClick={handleAddFbtToBag}
                  className="mt-4 h-11 w-full rounded-lg bg-[#9D4E5A] text-xs font-medium text-white hover:bg-[#843D49] disabled:opacity-50"
                >
                  Add Selected ({fbtSelectedIds.length}) to Bag
                </button>
              </div>
            </div>
          </section>
        )}

        {/* J. Verified Customer Reviews */}
        <section id="reviews-section" className="rounded-2xl border border-[#EBDADF] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">CUSTOMER FEEDBACK</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[#2B1E1F]">
                Verified Customer Reviews
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowReviewForm((v) => !v)}
              className="h-10 rounded-lg border border-[#9D4E5A] px-4 text-xs font-medium text-[#9D4E5A] hover:bg-[#FCF4F5]"
            >
              {showReviewForm ? 'Cancel Review' : 'Write a Review'}
            </button>
          </div>

          {reviewMessage && (
            <div className="mt-4 rounded-lg border border-[#D8E2D6] bg-[#F5F9F4] p-3 text-sm text-[#355033]">
              {reviewMessage}
            </div>
          )}

          {showReviewForm && (
            <form onSubmit={handleSubmitReview} className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-[#EBDADF] bg-[#FDF9F7] p-5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Your Name *</label>
                <input
                  type="text"
                  required
                  value={reviewForm.reviewerName}
                  onChange={(e) => setReviewForm({ ...reviewForm, reviewerName: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Email Address (for purchase verification)</label>
                <input
                  type="email"
                  value={reviewForm.reviewerEmail}
                  onChange={(e) => setReviewForm({ ...reviewForm, reviewerEmail: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Rating *</label>
                <select
                  value={reviewForm.rating}
                  onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                >
                  <option value={5}>5 Stars — Excellent</option>
                  <option value={4}>4 Stars — Very Good</option>
                  <option value={3}>3 Stars — Good</option>
                  <option value={2}>2 Stars — Fair</option>
                  <option value={1}>1 Star — Poor</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Order Number (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. GH-XXXXX-XXXX"
                  value={reviewForm.orderNumber}
                  onChange={(e) => setReviewForm({ ...reviewForm, orderNumber: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Skin Type</label>
                <select
                  value={reviewForm.skinType}
                  onChange={(e) => setReviewForm({ ...reviewForm, skinType: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                >
                  {SKIN_TYPES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3437]">Review Headline *</label>
                <input
                  type="text"
                  required
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#DEC9CD] bg-white px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4A3437]">Your Honest Experience *</label>
                <textarea
                  required
                  rows={3}
                  value={reviewForm.body}
                  onChange={(e) => setReviewForm({ ...reviewForm, body: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#DEC9CD] bg-white p-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2 flex items-center justify-between gap-4">
                <p className="text-xs text-[#7D6366]">
                  Reviews are published after store moderation to ensure authenticity.
                </p>
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="h-10 rounded-lg bg-[#9D4E5A] px-6 text-xs font-medium text-white hover:bg-[#843D49]"
                >
                  {reviewSubmitting ? 'Submitting...' : 'Submit Review'}
                </button>
              </div>
            </form>
          )}

          {loadingReviews ? (
            <p className="mt-6 text-sm text-[#7D6366]">Loading verified reviews...</p>
          ) : reviews.length === 0 ? (
            <div className="mt-6 rounded-xl bg-[#FAF3F4] p-6 text-center">
              <p className="text-sm font-medium text-[#2B1E1F]">No published reviews yet for this product.</p>
              <p className="mt-1 text-xs text-[#6B5658]">
                We never display fabricated ratings or sample testimonials. Share your honest experience after trying this formulation.
              </p>
            </div>
          ) : (
            <div className="mt-6 divide-y divide-[#F1E3E6]">
              {reviews.map((rev) => (
                <div key={rev.id} className="py-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5 text-[#C28D5C]">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                      <span className="text-sm font-semibold text-[#2B1E1F]">{rev.title}</span>
                    </div>
                    <span className="text-xs text-[#7D6366]">
                      {new Date(rev.createdAt).toLocaleDateString('en-LK', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#4A3437]">{rev.body}</p>
                  <p className="mt-2 text-xs text-[#7D6366]">
                    {rev.reviewerName}
                    {rev.skinType ? ` · ${rev.skinType}` : ''}
                    {rev.isVerifiedPurchase ? ' · Verified Purchase' : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* K2. Customers Also Viewed */}
        {relatedProducts.length > 0 && (
          <section>
            <h2 className="font-display text-2xl font-semibold text-[#2B1E1F]">
              Customers Also Viewed
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              {relatedProducts.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  isWishlisted={wishlistIds.includes(item.id)}
                  onOpenProduct={onOpenProduct}
                  onQuickView={onQuickView}
                  onAddToCart={onAddToCart}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
};
