import React from 'react';
import { Eye, Heart, ShoppingBag, Star } from 'lucide-react';
import { formatLkr } from '../lib/constants.ts';
import type { Product, ProductVariant } from '../types/store.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onOpenProduct: (slug: string) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onToggleWishlist: (productId: number) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted,
  onOpenProduct,
  onQuickView,
  onAddToCart,
  onToggleWishlist,
}) => {
  const defaultVariant = product.variants.find((v) => v.isDefault) ?? product.variants[0];
  const totalStock = product.variants.reduce((acc, v) => acc + v.stockQty, 0);
  const isSoldOut = !defaultVariant || totalStock <= 0;

  const hasDiscount =
    Boolean(defaultVariant?.originalPriceLkr) &&
    (defaultVariant?.originalPriceLkr ?? 0) > (defaultVariant?.priceLkr ?? 0);
  const discountPct =
    hasDiscount && defaultVariant?.originalPriceLkr
      ? Math.round(
          ((defaultVariant.originalPriceLkr - defaultVariant.priceLkr) /
            defaultVariant.originalPriceLkr) *
            100,
        )
      : 0;

  const primaryImage = product.images[0] ?? {
    url: '',
    alt: product.name,
    angle: 'Primary',
    visualType: 'serum' as const,
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#EFE0E3] bg-[#FFFDFC] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#DFC2C8] hover:shadow-[0_14px_34px_rgba(74,45,50,0.07)]">
      {/* Large Product Photograph Frame */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#FAF2F4]">
        <button
          type="button"
          onClick={() => onOpenProduct(product.slug)}
          className="block h-full w-full text-left focus-visible:outline-2 focus-visible:outline-[#9E5A65]"
          aria-label={`View ${product.name}`}
        >
          <ProductVisual
            image={primaryImage}
            productName={product.name}
            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        {/* Subtle Top-Left Discount Text Tag when applicable */}
        {hasDiscount && discountPct > 0 && !isSoldOut && (
          <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-[#FFFDFC]/92 px-2.5 py-1 text-[11px] font-medium tracking-wide text-[#9E5A65] shadow-xs">
            Save {discountPct}%
          </span>
        )}

        {/* Wishlist & Quick View overlay actions */}
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className={`flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-sm transition-colors ${
              isWishlisted
                ? 'border-[#9E5A65] bg-[#9E5A65] text-white'
                : 'border-[#EDE0E2] bg-white/92 text-[#4A3538] hover:border-[#9E5A65] hover:text-[#9E5A65]'
            }`}
          >
            <Heart className="h-4 w-4" fill={isWishlisted ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={() => onQuickView(product)}
            aria-label={`Quick view ${product.name}`}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EDE0E2] bg-white/92 text-[#4A3538] backdrop-blur-sm transition-colors hover:border-[#9E5A65] hover:text-[#9E5A65]"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>

        {isSoldOut && (
          <div className="absolute inset-x-0 bottom-0 bg-[#2E2022]/85 py-1.5 text-center text-xs font-medium tracking-wider text-white">
            SOLD OUT
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        {/* Clean unboxed metadata */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#856E71]">
          <span>{product.category?.name ?? 'Skincare'}</span>
          {defaultVariant && (
            <>
              <span aria-hidden="true">·</span>
              <span>{defaultVariant.sizeLabel}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className={isSoldOut ? 'font-medium text-[#9E3545]' : 'text-[#5A7058]'}>
            {isSoldOut
              ? 'Out of stock'
              : defaultVariant && defaultVariant.stockQty <= defaultVariant.lowStockThreshold
                ? `Only ${defaultVariant.stockQty} left`
                : 'In stock'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpenProduct(product.slug)}
          className="mt-2 text-left focus-visible:outline-2 focus-visible:outline-[#9E5A65]"
        >
          <h3 className="font-display text-xl font-semibold leading-snug text-[#2E2022] transition-colors group-hover:text-[#9E5A65]">
            {product.name}
          </h3>
        </button>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#6A5759]">
          {product.shortDescription}
        </p>

        {/* Verified rating shown strictly when genuine approved reviews exist */}
        {product.reviewCount > 0 && product.averageRating !== null && (
          <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[#4A3538]">
            <Star className="h-3.5 w-3.5 fill-[#C99B72] text-[#C99B72]" />
            <span className="font-medium tabular-nums">{product.averageRating}</span>
            <span className="text-[#8E787B]">({product.reviewCount} verified)</span>
          </div>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-[#F4E8EA] pt-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-base font-medium tabular-nums text-[#2E2022]">
                {defaultVariant ? formatLkr(defaultVariant.priceLkr) : 'Unavailable'}
              </span>
              {hasDiscount && defaultVariant?.originalPriceLkr && (
                <span className="font-mono text-xs tabular-nums text-[#A18A8D] line-through">
                  {formatLkr(defaultVariant.originalPriceLkr)}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onOpenProduct(product.slug)}
              className="mt-0.5 text-xs font-medium text-[#856E71] hover:text-[#9E5A65]"
            >
              Product details
            </button>
          </div>

          <button
            type="button"
            disabled={isSoldOut}
            onClick={() => defaultVariant && onAddToCart(product, defaultVariant, 1)}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#9E5A65] px-4 text-xs font-medium text-white transition-colors hover:bg-[#8A4A55] disabled:cursor-not-allowed disabled:bg-[#E1CFD2] disabled:text-[#6A5759] whitespace-nowrap"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {isSoldOut ? 'Sold Out' : 'Add to Bag'}
          </button>
        </div>
      </div>
    </article>
  );
};
