import React, { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { SKIN_TYPES, formatLkr } from '../lib/constants.ts';
import type { Category, Product, ProductVariant } from '../types/store.ts';
import { ProductCard } from './ProductCard.tsx';

interface ShopPageProps {
  categories: Category[];
  products: Product[];
  wishlistIds: number[];
  initialCategorySlug?: string;
  initialFilter?: string;
  initialConcern?: string;
  initialSearch?: string;
  onOpenProduct: (slug: string) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onToggleWishlist: (productId: number) => void;
  onSearchTracked: (query: string) => void;
}

const CONCERN_OPTIONS = [
  { key: 'all', label: 'All Concerns' },
  { key: 'acne-prone', label: 'Acne-Prone' },
  { key: 'dryness', label: 'Dryness' },
  { key: 'dullness', label: 'Dullness' },
  { key: 'sensitive-skin', label: 'Sensitive Skin' },
  { key: 'pigmentation', label: 'Pigmentation' },
] as const;

function matchesSkinConcern(product: Product, concernKey: string): boolean {
  if (concernKey === 'all') return true;
  const text = [
    product.name,
    product.subtitle,
    product.shortDescription,
    product.overview?.whatItDoes ?? '',
    product.overview?.intendedPurpose ?? '',
    product.inciList,
    ...product.recommendedSkinTypes,
    ...product.keyBenefits.map((b) => `${b.title} ${b.detail}`),
    ...product.ingredients.map((i) => `${i.name} ${i.function} ${i.role}`),
  ]
    .join(' ')
    .toLowerCase();

  switch (concernKey) {
    case 'acne-prone':
      return (
        product.recommendedSkinTypes.includes('Oily skin') ||
        product.recommendedSkinTypes.includes('Combination skin') ||
        /acne|blemish|salicylic|bha|niacinamide|sebum|pore|clay|clarify/.test(text)
      );
    case 'dryness':
      return (
        product.recommendedSkinTypes.includes('Dry skin') ||
        /dry|dehydrat|ceramide|hyaluron|squalane|moisture|barrier|butter|oil/.test(text)
      );
    case 'dullness':
      return /dull|radiance|brighten|glow|vitamin c|ascorb|exfoliat|lactic|rose/.test(text);
    case 'sensitive-skin':
      return (
        product.recommendedSkinTypes.includes('Sensitive skin') ||
        /sensitive|calm|sooth|oat|panthenol|bisabolol|allantoin|gentle/.test(text)
      );
    case 'pigmentation':
      return /pigment|dark spot|uneven tone|niacinamide|vitamin c|spf|sunscreen|broad-spectrum/.test(text);
    default:
      return true;
  }
}

export const ShopPage: React.FC<ShopPageProps> = ({
  categories,
  products,
  wishlistIds,
  initialCategorySlug = 'all',
  initialFilter = 'all',
  initialConcern = 'all',
  initialSearch = '',
  onOpenProduct,
  onQuickView,
  onAddToCart,
  onToggleWishlist,
  onSearchTracked,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategorySlug);
  const [collectionFilter, setCollectionFilter] = useState<string>(initialFilter);
  const [selectedConcern, setSelectedConcern] = useState<string>(initialConcern);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [selectedSkinType, setSelectedSkinType] = useState<string>('all');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [maxPriceLkr, setMaxPriceLkr] = useState<number>(25000);
  const [sortBy, setSortBy] = useState<string>('featured');

  useEffect(() => {
    setSelectedCategory(initialCategorySlug);
  }, [initialCategorySlug]);

  useEffect(() => {
    setCollectionFilter(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    setSelectedConcern(initialConcern);
  }, [initialConcern]);

  useEffect(() => {
    setSearchQuery(initialSearch);
  }, [initialSearch]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.category?.slug !== selectedCategory) return false;
      if (collectionFilter === 'best-sellers' && !p.isBestSeller) return false;
      if (collectionFilter === 'new-arrivals' && !p.isNewArrival) return false;
      if (collectionFilter === 'featured' && !p.isFeatured) return false;

      if (!matchesSkinConcern(p, selectedConcern)) return false;

      if (selectedSkinType !== 'all' && !p.recommendedSkinTypes.includes(selectedSkinType)) {
        return false;
      }

      const defaultVar = p.variants.find((v) => v.isDefault) ?? p.variants[0];
      const totalStock = p.variants.reduce((acc, v) => acc + v.stockQty, 0);
      if (inStockOnly && totalStock <= 0) return false;
      if (defaultVar && defaultVar.priceLkr > maxPriceLkr) return false;

      if (q) {
        const haystack = [
          p.name,
          p.subtitle,
          p.shortDescription,
          p.inciList,
          p.category?.name ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      const aPrice = (a.variants.find((v) => v.isDefault) ?? a.variants[0])?.priceLkr ?? 0;
      const bPrice = (b.variants.find((v) => v.isDefault) ?? b.variants[0])?.priceLkr ?? 0;

      if (sortBy === 'price-asc') return aPrice - bPrice;
      if (sortBy === 'price-desc') return bPrice - aPrice;
      if (sortBy === 'best-selling') return Number(b.isBestSeller) - Number(a.isBestSeller);
      if (sortBy === 'newest') return Number(b.isNewArrival) - Number(a.isNewArrival) || b.id - a.id;
      return Number(b.isFeatured) - Number(a.isFeatured);
    });

    return sorted;
  }, [
    products,
    selectedCategory,
    collectionFilter,
    selectedConcern,
    selectedSkinType,
    inStockOnly,
    maxPriceLkr,
    searchQuery,
    sortBy,
  ]);

  const resetFilters = () => {
    setSelectedCategory('all');
    setCollectionFilter('all');
    setSelectedConcern('all');
    setSearchQuery('');
    setSelectedSkinType('all');
    setInStockOnly(false);
    setMaxPriceLkr(25000);
    setSortBy('featured');
  };

  const activeConcernLabel = CONCERN_OPTIONS.find((c) => c.key === selectedConcern)?.label;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Page Title */}
      <div className="border-b border-[#EFE0E3] pb-6">
        <p className="text-xs font-medium tracking-[0.18em] text-[#9E5A65]">HERA GLOW CATALOGUE</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold text-[#2E2022] sm:text-4xl">
            {selectedConcern !== 'all'
              ? `${activeConcernLabel} Care`
              : selectedCategory === 'all'
                ? collectionFilter === 'best-sellers'
                  ? 'Best Sellers'
                  : collectionFilter === 'new-arrivals'
                    ? 'New Arrivals'
                    : 'All Skincare Formulations'
                : categories.find((c) => c.slug === selectedCategory)?.name ?? 'Collection'}
          </h1>
          <p className="text-xs text-[#856E71] tabular-nums">
            Showing {filteredProducts.length} of {products.length} formulations
          </p>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('all');
            setCollectionFilter('all');
          }}
          className={`h-9 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
            selectedCategory === 'all' && collectionFilter === 'all'
              ? 'bg-[#9E5A65] text-white'
              : 'bg-[#FAF0F2] text-[#4A3538] hover:bg-[#F2DFE3]'
          }`}
        >
          All Products
        </button>
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('all');
            setCollectionFilter('best-sellers');
          }}
          className={`h-9 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
            collectionFilter === 'best-sellers'
              ? 'bg-[#9E5A65] text-white'
              : 'bg-[#FAF0F2] text-[#4A3538] hover:bg-[#F2DFE3]'
          }`}
        >
          Best Sellers
        </button>
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('all');
            setCollectionFilter('new-arrivals');
          }}
          className={`h-9 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
            collectionFilter === 'new-arrivals'
              ? 'bg-[#9E5A65] text-white'
              : 'bg-[#FAF0F2] text-[#4A3538] hover:bg-[#F2DFE3]'
          }`}
        >
          New Arrivals
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setSelectedCategory(cat.slug);
              setCollectionFilter('all');
            }}
            className={`h-9 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategory === cat.slug
                ? 'bg-[#9E5A65] text-white'
                : 'border border-[#EFE0E3] bg-[#FFFDFC] text-[#4A3538] hover:border-[#9E5A65]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Skin Concern Quick Strip */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#856E71]">Skin Concern:</span>
        {CONCERN_OPTIONS.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setSelectedConcern(c.key)}
            className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              selectedConcern === c.key
                ? 'bg-[#2E2022] text-white'
                : 'border border-[#EFE0E3] bg-[#FFFDFC] text-[#5C484A] hover:border-[#9E5A65]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Search & Attribute Controls */}
      <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-[#EFE0E3] bg-[#FFFDFC] p-4 md:grid-cols-12 md:items-center">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E787B]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (e.target.value.trim().length > 2) {
                onSearchTracked(e.target.value.trim());
              }
            }}
            placeholder="Search by ingredient, name, concern..."
            className="h-10 w-full rounded-lg border border-[#E6D2D6] bg-[#FDF9FA] pl-9 pr-3 text-sm text-[#2E2022] focus:border-[#9E5A65] focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <select
            value={selectedSkinType}
            onChange={(e) => setSelectedSkinType(e.target.value)}
            aria-label="Filter by skin type"
            className="h-10 w-full rounded-lg border border-[#E6D2D6] bg-[#FDF9FA] px-3 text-xs font-medium text-[#2E2022] focus:border-[#9E5A65] focus:outline-none"
          >
            <option value="all">All Skin Types</option>
            {SKIN_TYPES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 md:col-span-3">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#8E787B]" />
          <div className="flex-1">
            <div className="flex justify-between text-[11px] text-[#6A5759]">
              <span>Max Price</span>
              <span className="font-mono tabular-nums">{formatLkr(maxPriceLkr)}</span>
            </div>
            <input
              type="range"
              min={2000}
              max={25000}
              step={500}
              value={maxPriceLkr}
              onChange={(e) => setMaxPriceLkr(Number(e.target.value))}
              className="w-full accent-[#9E5A65]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 md:col-span-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#4A3538]">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="h-4 w-4 rounded accent-[#9E5A65]"
            />
            <span>In Stock</span>
          </label>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort products"
            className="h-10 rounded-lg border border-[#E6D2D6] bg-[#FDF9FA] px-3 text-xs font-medium text-[#2E2022] focus:border-[#9E5A65] focus:outline-none"
          >
            <option value="featured">Featured</option>
            <option value="best-selling">Best Selling</option>
            <option value="newest">Newest</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Product Grid or Empty State */}
      {filteredProducts.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-[#EFE0E3] bg-[#FFFDFC] p-12 text-center">
          <p className="font-display text-2xl font-semibold text-[#2E2022]">
            No matching formulations found
          </p>
          <p className="mt-2 text-sm text-[#6A5759]">
            Try widening your price range, clearing the search term, or viewing all categories.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#9E5A65] px-5 text-xs font-medium text-white hover:bg-[#8A4A55]"
          >
            <X className="h-3.5 w-3.5" />
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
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
