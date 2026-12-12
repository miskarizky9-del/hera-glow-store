import React, { useState } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { formatLkr } from '../lib/constants.ts';
import type { Product, ProductVariant } from '../types/store.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onOpenFullPage: (slug: string) => void;
}

export const QuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  onClose,
  onAddToCart,
  onOpenFullPage,
}) => {
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [qty, setQty] = useState(1);

  if (!product) return null;

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants.find((v) => v.isDefault) ??
    product.variants[0];

  const isSoldOut = !activeVariant || activeVariant.stockQty <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1E1F]/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.name}`}
    >
      <div className="relative grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-2xl border border-[#EBDADF] bg-[#FDF9F7] shadow-2xl md:grid-cols-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#2B1E1F] shadow-sm hover:bg-[#F5E8EA]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="aspect-[4/3] md:aspect-auto md:h-full bg-[#F7ECEE]">
          <ProductVisual
            image={product.images[0] ?? { url: '', alt: product.name, angle: 'Main' }}
            productName={product.name}
            className="h-full w-full"
          />
        </div>

        <div className="flex flex-col p-6">
          <p className="text-xs text-[#7D6366]">
            {product.category?.name ?? 'Skincare'} · {activeVariant?.sku}
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-semibold text-[#2B1E1F]">
            {product.name}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#5C474A]">
            {product.shortDescription}
          </p>

          <div className="mt-4 flex items-baseline gap-2.5">
            <span className="font-mono text-xl font-semibold tabular-nums text-[#2B1E1F]">
              {activeVariant ? formatLkr(activeVariant.priceLkr) : 'Unavailable'}
            </span>
            {activeVariant?.originalPriceLkr && activeVariant.originalPriceLkr > activeVariant.priceLkr && (
              <span className="font-mono text-sm tabular-nums text-[#9B8588] line-through">
                {formatLkr(activeVariant.originalPriceLkr)}
              </span>
            )}
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium text-[#4A3437]">Select Size</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {product.variants.map((v) => {
                const selected = v.id === activeVariant?.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(v.id);
                      setQty(1);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-[#9D4E5A] bg-[#9D4E5A] text-white'
                        : 'border-[#DEC9CD] bg-white text-[#2B1E1F] hover:border-[#9D4E5A]'
                    }`}
                  >
                    {v.sizeLabel} {v.stockQty <= 0 ? '(Sold Out)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <div className="flex h-10 items-center rounded-lg border border-[#DEC9CD] bg-white">
              <button
                type="button"
                disabled={isSoldOut || qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-full w-9 items-center justify-center text-[#4A3437] disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-8 text-center font-mono text-xs tabular-nums">{qty}</span>
              <button
                type="button"
                disabled={isSoldOut || qty >= (activeVariant?.stockQty ?? 1)}
                onClick={() => setQty((q) => Math.min(activeVariant?.stockQty ?? 1, q + 1))}
                aria-label="Increase quantity"
                className="flex h-full w-9 items-center justify-center text-[#4A3437] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={isSoldOut}
              onClick={() => {
                if (activeVariant) {
                  onAddToCart(product, activeVariant, qty);
                  onClose();
                }
              }}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#9D4E5A] text-xs font-medium text-white hover:bg-[#843D49] disabled:bg-[#D9C7CA] disabled:text-[#6B5658]"
            >
              <ShoppingBag className="h-4 w-4" />
              {isSoldOut ? 'SOLD OUT' : 'Add to Bag'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullPage(product.slug);
            }}
            className="mt-auto pt-5 inline-flex items-center gap-1.5 text-xs font-medium text-[#9D4E5A] hover:underline"
          >
            <span>Read Full Ingredients, Usage & Patch-Test Guide</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
