import React from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { formatLkr } from '../lib/constants.ts';
import type { CartItem } from '../types/store.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  freeDeliveryThresholdLkr: number;
  onClose: () => void;
  onUpdateQty: (variantId: number, delta: number) => void;
  onRemoveItem: (variantId: number) => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  freeDeliveryThresholdLkr,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedToCheckout,
}) => {
  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + i.unitPriceLkr * i.quantity, 0);
  const remainingForFree = Math.max(0, freeDeliveryThresholdLkr - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / freeDeliveryThresholdLkr) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#2B1E1F]/45 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div className="flex h-full w-full max-w-md flex-col bg-[#FDF9F7] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EBDADF] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#9D4E5A]" />
            <h2 className="font-display text-2xl font-semibold text-[#2B1E1F]">Your Bag</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5C474A] hover:bg-[#F5E8EA]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free Delivery Progress */}
        <div className="border-b border-[#EBDADF] bg-[#FAF3F4] px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs text-[#4A3437]">
            <Truck className="h-4 w-4 shrink-0 text-[#9D4E5A]" />
            {remainingForFree === 0 && subtotal > 0 ? (
              <span className="font-medium text-[#4F6D4D]">
                Complimentary islandwide delivery unlocked!
              </span>
            ) : (
              <span>
                Add <strong className="font-mono tabular-nums">{formatLkr(remainingForFree)}</strong> more for free islandwide delivery (above {formatLkr(freeDeliveryThresholdLkr)})
              </span>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E8D5D9]">
            <div
              className="h-full rounded-full bg-[#9D4E5A] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Line Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-10 w-10 text-[#C9A7AE]" />
              <p className="mt-3 font-display text-xl font-semibold text-[#2B1E1F]">Your bag is empty</p>
              <p className="mt-1 text-sm text-[#6B5658]">
                Explore our botanical cleansers, serums, and barrier creams.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-lg bg-[#9D4E5A] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#843D49]"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFE0E3]">
              {items.map((item) => (
                <li key={item.variantId} className="flex gap-4 py-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#EBDADF] bg-[#F7ECEE]">
                    <ProductVisual image={item.image} productName={item.name} className="h-full w-full" />
                  </div>
                  <div className="flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-base font-semibold leading-snug text-[#2B1E1F]">
                          {item.name}
                        </p>
                        <p className="text-xs text-[#7D6366]">{item.sizeLabel} · {item.sku}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.variantId)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[#9B8588] hover:text-[#9E2A3B]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex h-8 items-center rounded-md border border-[#DEC9CD] bg-white">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.variantId, -1)}
                          aria-label="Decrease quantity"
                          className="flex h-full w-7 items-center justify-center text-[#4A3437]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.maxStock}
                          onClick={() => onUpdateQty(item.variantId, 1)}
                          aria-label="Increase quantity"
                          className="flex h-full w-7 items-center justify-center text-[#4A3437] disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <span className="font-mono text-sm font-medium tabular-nums text-[#2B1E1F]">
                        {formatLkr(item.unitPriceLkr * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Summary Footer */}
        {items.length > 0 && (
          <div className="border-t border-[#EBDADF] bg-white px-6 py-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5C474A]">Subtotal</span>
              <span className="font-mono text-lg font-semibold tabular-nums text-[#2B1E1F]">
                {formatLkr(subtotal)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#7D6366]">
              District delivery fees & promo codes calculated at checkout.
            </p>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#9D4E5A] text-sm font-medium text-white hover:bg-[#843D49]"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
