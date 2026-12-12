import React from 'react';
import { Heart } from 'lucide-react';
import type { Product, ProductVariant, UserSession } from '../types/store.ts';
import { ProductCard } from './ProductCard.tsx';

interface WishlistPageProps {
  products: Product[];
  wishlistIds: number[];
  user: UserSession | null;
  onOpenProduct: (slug: string) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onToggleWishlist: (productId: number) => void;
  onOpenAccount: () => void;
  onBrowseShop: () => void;
}

export const WishlistPage: React.FC<WishlistPageProps> = ({
  products,
  wishlistIds,
  user,
  onOpenProduct,
  onQuickView,
  onAddToCart,
  onToggleWishlist,
  onOpenAccount,
  onBrowseShop,
}) => {
  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EBDADF] pb-6">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-[#9D4E5A]">SAVED FORMULATIONS</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#2B1E1F]">Your Wishlist</h1>
          {!user && (
            <p className="mt-1 text-xs text-[#6B5658]">
              Sign in to sync your saved skincare wishlist across devices.
            </p>
          )}
        </div>
        {!user && (
          <button
            type="button"
            onClick={onOpenAccount}
            className="h-10 rounded-lg border border-[#9D4E5A] px-4 text-xs font-medium text-[#9D4E5A] hover:bg-[#FCF4F5]"
          >
            Sign In to Sync Wishlist
          </button>
        )}
      </div>

      {savedProducts.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-[#EBDADF] bg-white p-12 text-center">
          <Heart className="mx-auto h-9 w-9 text-[#C9A7AE]" />
          <p className="mt-3 font-display text-2xl font-semibold text-[#2B1E1F]">
            No Saved Products Yet
          </p>
          <p className="mt-1 text-sm text-[#6B5658]">
            Tap the heart icon on any cleanser, serum, moisturiser, or SPF to save it here.
          </p>
          <button
            type="button"
            onClick={onBrowseShop}
            className="mt-6 h-11 rounded-lg bg-[#9D4E5A] px-6 text-xs font-medium text-white hover:bg-[#843D49]"
          >
            Explore Skincare
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {savedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={true}
              onOpenProduct={onOpenProduct}
              onQuickView={onQuickView}
              onAddToCart={onAddToCart}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      )}
    </section>
  );
};
