import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Droplets,
  HeartHandshake,
  Leaf,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { formatLkr } from '../lib/constants.ts';
import type { Category, Product, ProductVariant, StoreSettings } from '../types/store.ts';
import { ProductCard } from './ProductCard.tsx';
import { ProductVisual } from './ProductVisual.tsx';

interface HomePageProps {
  store: StoreSettings;
  categories: Category[];
  products: Product[];
  wishlistIds: number[];
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onOpenProduct: (slug: string) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onToggleWishlist: (productId: number) => void;
  onSubscribeNewsletter: (email: string) => Promise<void>;
}

interface JournalArticle {
  id: string;
  topic: string;
  readTime: string;
  title: string;
  excerpt: string;
  image: string;
  alt: string;
  paragraphs: string[];
  recommendedSlug: string;
}

const SKIN_CONCERNS = [
  {
    key: 'acne-prone',
    title: 'Acne-Prone Skin',
    subtitle: 'Weightless non-comedogenic clarifiers & 5% niacinamide balance',
    activeFocus: 'Clarify & Calm',
  },
  {
    key: 'dryness',
    title: 'Dryness',
    subtitle: 'Biomimetic ceramides & multi-weight hydration to lock moisture',
    activeFocus: 'Replenish Lipids',
  },
  {
    key: 'dullness',
    title: 'Dullness',
    subtitle: 'Botanical hydrosols & brightening antioxidants for soft radiance',
    activeFocus: 'Restore Glow',
  },
  {
    key: 'sensitive-skin',
    title: 'Sensitive Skin',
    subtitle: 'Fragrance-conscious oat amino & panthenol barrier comfort',
    activeFocus: 'Soothe & Protect',
  },
  {
    key: 'pigmentation',
    title: 'Pigmentation',
    subtitle: 'Tone-evening niacinamide paired with zero-cast daily SPF 50+',
    activeFocus: 'Even Skin Tone',
  },
];

const JOURNAL_ARTICLES: JournalArticle[] = [
  {
    id: 'humidity-barrier',
    topic: 'Barrier Care',
    readTime: '4 min read',
    title: 'Why Lightweight Hydration Beats Heavy Creams in Sri Lankan Humidity',
    excerpt:
      'Learn how humectants, panthenol, and breathable ceramides keep your skin barrier plump without midday shine.',
    image: '/src/assets/images/product_rose_nectar_serum_1796983616543.jpg',
    alt: 'HERA GLOW Rose Nectar Barrier Serum in warm sunlight',
    paragraphs: [
      'In tropical coastal humidity like Colombo or Galle, occlusive waxes and thick petrolatum layers can trap sweat and feel uncomfortable within an hour of morning application.',
      'A well-balanced barrier routine focuses first on water-binding humectants—such as sodium hyaluronate, glycerin, and pro-vitamin B5—applied directly onto slightly damp skin right after cleansing.',
      'Sealing that hydration with a lamellar ceramide emulsion restores lipid mortar without suffocating pores, leaving skin calm under both air conditioning and outdoor sun.',
    ],
    recommendedSlug: 'rose-nectar-radiance-serum',
  },
  {
    id: 'ph-cleansing',
    topic: 'Gentle Cleansing',
    readTime: '3 min read',
    title: 'The Quiet Damage of Squeaky-Clean Face Washes and How pH 5.3 Helps',
    excerpt:
      'Discover why amino-acid surfactants lift daily sunscreen cleanly without stripping your acid mantle.',
    image: '/src/assets/images/product_velvet_cloud_cleanser_1796983614847.jpg',
    alt: 'HERA GLOW Velvet Cloud Amino Silk Cleanser bottle and whipped foam',
    paragraphs: [
      'That tight, squeaky sensation after rinsing is not cleanliness—it is a sign that alkaline surfactants have disrupted your stratum corneum lipids.',
      'When your acid mantle rises above pH 6, moisture escapes faster and blemish-prone skin often overproduces oil to compensate by mid-afternoon.',
      'Choosing a buffered pH 5.3 amino-acid cleanser lifts urban dust and mineral UV filters while preserving softness from the very first step.',
    ],
    recommendedSlug: 'velvet-cloud-silk-cleanser',
  },
  {
    id: 'uv-pigmentation',
    topic: 'Sun & Tone',
    readTime: '5 min read',
    title: 'Fading Post-Blemish Marks Starts with Zero-Cast Daily UV Protection',
    excerpt:
      'Why brightening serums plateau without broad-spectrum UVA protection, and how to layer effortlessly.',
    image: '/src/assets/images/product_hibiscus_sun_fluid_1796983616730.jpg',
    alt: 'HERA GLOW Hibiscus Veil Daily Sun Fluid SPF 50+',
    paragraphs: [
      'Even 15 minutes of morning commute light through car or office windows stimulates melanin production in healing blemishes, undoing weeks of careful serum use.',
      'Modern broad-spectrum fluids designed for deeper and warm Sri Lankan skin tones eliminate chalky white residue so wearing the full two-finger measure feels effortless.',
      'Pair morning SPF 50+ with evening niacinamide and soothing botanical moisture for steady, realistic tone clarity over 6 to 8 weeks.',
    ],
    recommendedSlug: 'hibiscus-veil-daily-sun-fluid',
  },
];

export const HomePage: React.FC<HomePageProps> = ({
  store,
  categories,
  products,
  wishlistIds,
  onNavigate,
  onOpenProduct,
  onQuickView,
  onAddToCart,
  onToggleWishlist,
  onSubscribeNewsletter,
}) => {
  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 3);
  const routineProducts = [
    products.find((p) => p.slug === 'velvet-cloud-silk-cleanser'),
    products.find((p) => p.slug === 'rose-nectar-radiance-serum'),
    products.find((p) => p.slug === 'champagne-ceramide-barrier-cream'),
  ].filter((p): p is Product => Boolean(p));

  const [selectedRoutineIds, setSelectedRoutineIds] = useState<number[]>(() =>
    routineProducts.map((p) => p.id),
  );
  const [promoCopied, setPromoCopied] = useState(false);
  const [activeJournal, setActiveJournal] = useState<JournalArticle | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterFeedback, setNewsletterFeedback] = useState<string | null>(null);

  const toggleRoutineItem = (id: number) => {
    setSelectedRoutineIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const selectedRoutineTotal = routineProducts
    .filter((p) => selectedRoutineIds.includes(p.id))
    .reduce((sum, p) => {
      const v = p.variants.find((x) => x.isDefault) ?? p.variants[0];
      return sum + (v?.priceLkr ?? 0);
    }, 0);

  const handleAddRoutine = () => {
    for (const p of routineProducts) {
      if (!selectedRoutineIds.includes(p.id)) continue;
      const v = p.variants.find((x) => x.isDefault) ?? p.variants[0];
      if (v && v.stockQty > 0) {
        onAddToCart(p, v, 1);
      }
    }
  };

  const handleCopyPromo = async () => {
    try {
      await navigator.clipboard.writeText('GLOW10');
      setPromoCopied(true);
      setTimeout(() => setPromoCopied(false), 2200);
    } catch {
      setPromoCopied(true);
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterLoading(true);
    setNewsletterFeedback(null);
    try {
      await onSubscribeNewsletter(newsletterEmail.trim());
      setNewsletterEmail('');
      setNewsletterFeedback('Welcome to the HERA GLOW Letter. Thank you for subscribing.');
    } catch (err: unknown) {
      setNewsletterFeedback(err instanceof Error ? err.message : 'Unable to subscribe.');
    } finally {
      setNewsletterLoading(false);
    }
  };

  const scrollToConcerns = () => {
    document.getElementById('skin-concerns')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="bg-[#FFFDFC] text-[#2E2022]">
      {/* 1. Large Premium Light-Blush Hero Section */}
      <section className="relative overflow-hidden border-b border-[#EFE0E3] bg-gradient-to-br from-[#FDF6F7] via-[#FAF1F3] to-[#FFFDFC]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium tracking-[0.2em] text-[#9E5A65]">
              HERA GLOW · BOTANICAL SKINCARE
            </p>
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-[#2E2022] sm:text-5xl lg:text-[3.5rem]">
              {store.heroHeadline}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#6A5759]">
              {store.heroSubheadline}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-lg bg-[#9E5A65] px-7 text-sm font-medium text-white transition-colors hover:bg-[#8A4A55] whitespace-nowrap"
              >
                <span>Shop Now</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={scrollToConcerns}
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-lg border border-[#DFC7CC] bg-white px-7 text-sm font-medium text-[#2E2022] transition-colors hover:border-[#9E5A65] hover:text-[#9E5A65] whitespace-nowrap"
              >
                Shop by Skin Concern
              </button>
            </div>
            <p className="mt-6 text-xs text-[#856E71]">
              Islandwide delivery across all 25 Sri Lankan districts · Complimentary shipping above{' '}
              {formatLkr(store.freeDeliveryThresholdLkr)}
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-[16/10] min-h-[340px] overflow-hidden rounded-2xl border border-[#EFE0E3] bg-[#FAF0F2] shadow-[0_24px_60px_rgba(74,45,50,0.08)] lg:aspect-auto lg:h-full">
              <img
                src={store.heroBannerUrl}
                alt="HERA GLOW luxury frosted blush serum bottle and champagne barrier cream on travertine stone"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Trust & Benefits Section */}
      <section className="border-b border-[#EFE0E3] bg-[#FFFDFC]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-[#F2E4E7] px-4 sm:grid-cols-2 sm:divide-y-0 sm:px-6 lg:grid-cols-5 lg:divide-x lg:px-8">
          {[
            {
              icon: Leaf,
              title: 'Clean Ingredients',
              detail: 'Full INCI breakdowns with zero harsh sulfates or heavy silicones',
            },
            {
              icon: HeartHandshake,
              title: 'Skin-Friendly Formulas',
              detail: 'Buffered pH levels calibrated for warm tropical climates',
            },
            {
              icon: ShieldCheck,
              title: 'Quality & Safety',
              detail: 'Clear patch-test guidance and heat-conscious storage instructions',
            },
            {
              icon: Truck,
              title: 'Islandwide Delivery',
              detail: `Fast courier delivery across 25 districts · Free above ${formatLkr(store.freeDeliveryThresholdLkr)}`,
            },
            {
              icon: RotateCcw,
              title: 'Easy Returns',
              detail: '7-day sealed return assurance plus direct WhatsApp care support',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3.5 py-6 lg:px-5 first:lg:pl-0 last:lg:pr-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF0F2] text-[#9E5A65]">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#2E2022]">{item.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#6A5759]">{item.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Shop by Skin Concern Section */}
      <section id="skin-concerns" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-[#9E5A65]">TAILORED RITUALS</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-[#2E2022] sm:text-4xl">
              Shop by Skin Concern
            </h2>
            <p className="mt-1.5 text-sm text-[#6A5759]">
              Select your primary skin focus to view formulas with compatible actives and barrier care.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9E5A65] hover:underline"
          >
            <span>Browse Full Catalogue</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {SKIN_CONCERNS.map((concern, index) => (
            <button
              key={concern.key}
              type="button"
              onClick={() => onNavigate('shop', { concern: concern.key })}
              className="group flex flex-col justify-between rounded-xl border border-[#EFE0E3] bg-gradient-to-b from-[#FDF7F8] to-[#FFFDFC] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#9E5A65] hover:shadow-[0_12px_28px_rgba(74,45,50,0.06)]"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#9E5A65]">
                  <span>0{index + 1}. {concern.activeFocus}</span>
                  <Droplets className="h-3.5 w-3.5 opacity-70" />
                </div>
                <h3 className="mt-3 font-display text-2xl font-semibold text-[#2E2022] group-hover:text-[#9E5A65]">
                  {concern.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#6A5759]">{concern.subtitle}</p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-[#9E5A65]">
                Explore formulas <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          ))}
        </div>

        {/* Clean Category Directory Strip */}
        <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-[#F2E4E7] pt-6">
          <span className="mr-2 text-xs font-medium text-[#856E71]">Categories:</span>
          {categories.slice(0, 12).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate('shop', { category: cat.slug })}
              className="rounded-lg border border-[#EFE0E3] bg-[#FFFDFC] px-3 py-1.5 text-xs font-medium text-[#4A3538] transition-colors hover:border-[#9E5A65] hover:bg-[#FAF0F2] hover:text-[#9E5A65]"
            >
              {cat.name}
            </button>
          ))}
        </div>
      </section>

      {/* 4. Bestselling Collection */}
      <section className="border-y border-[#EFE0E3] bg-[#FAF2F4]/65 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] text-[#9E5A65]">MOST LOVED</p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#2E2022] sm:text-4xl">
                Bestselling Formulations
              </h2>
              <p className="mt-1 text-sm text-[#6A5759]">
                Transparent LKR pricing, size selectors, and complete ingredient disclosures on every product.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('shop', { filter: 'best-sellers' })}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9E5A65] hover:underline"
            >
              <span>Shop All Best Sellers</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {bestSellers.map((product) => (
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
        </div>
      </section>

      {/* 5. Wide Promotional Discount Banner */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-[#EAD4D9] bg-gradient-to-r from-[#FAF0F2] via-[#F7E8EC] to-[#F8EFEA] p-8 sm:p-12">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex items-center gap-2 text-xs font-medium tracking-[0.18em] text-[#9E5A65]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>HERA GLOW WELCOME PRIVILEGE</span>
              </div>
              <h2 className="mt-3 font-display text-3xl font-semibold text-[#2E2022] sm:text-4xl">
                Enjoy 10% Off Your Ritual Above LKR 5,000
              </h2>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#5C484A]">
                Apply promo code <strong className="font-mono text-[#2E2022]">GLOW10</strong> at checkout to unlock 10% savings across all cleansers, serums, barrier creams, and sunscreens, plus complimentary delivery over {formatLkr(store.freeDeliveryThresholdLkr)}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 lg:col-span-4 lg:justify-end">
              <button
                type="button"
                onClick={handleCopyPromo}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#D8BDC2] bg-white px-5 text-xs font-medium text-[#2E2022] transition-colors hover:border-[#9E5A65] whitespace-nowrap"
              >
                {promoCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#4F6D4D]" />
                    <span>Copied GLOW10</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#9E5A65]" />
                    <span>Copy Code: GLOW10</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#9E5A65] px-6 text-xs font-medium text-white transition-colors hover:bg-[#8A4A55] whitespace-nowrap"
              >
                <span>Shop the Offer</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Curated Routine Builder (Preserved Frequently Bought Together) */}
      {routineProducts.length > 0 && (
        <section className="border-y border-[#EFE0E3] bg-[#FFFDFC] py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium tracking-[0.18em] text-[#9E5A65]">CURATED 3-STEP RITUAL</p>
                <h2 className="mt-2 font-display text-3xl font-semibold text-[#2E2022]">
                  Frequently Bought Together: The Barrier Trio
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#6A5759]">
                  Designed to layer harmoniously without ingredient conflicts: cleanse gently, flood skin with 5% niacinamide hydration, and seal with biomimetic ceramides.
                </p>

                <div className="mt-6 rounded-xl border border-[#EFE0E3] bg-[#FDF8F9] p-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#5C484A]">Selected Routine ({selectedRoutineIds.length} items)</span>
                    <span className="font-mono text-lg font-semibold tabular-nums text-[#2E2022]">
                      {formatLkr(selectedRoutineTotal)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#856E71]">
                    {selectedRoutineTotal >= store.freeDeliveryThresholdLkr
                      ? 'Qualifies for complimentary islandwide delivery.'
                      : `Add ${formatLkr(store.freeDeliveryThresholdLkr - selectedRoutineTotal)} more to unlock free delivery.`}
                  </p>
                  <button
                    type="button"
                    disabled={selectedRoutineIds.length === 0}
                    onClick={handleAddRoutine}
                    className="mt-4 h-11 w-full rounded-lg bg-[#9E5A65] text-sm font-medium text-white transition-colors hover:bg-[#8A4A55] disabled:opacity-50"
                  >
                    Add Selected Routine to Bag
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
                {routineProducts.map((item, idx) => {
                  const variant = item.variants.find((v) => v.isDefault) ?? item.variants[0];
                  const selected = selectedRoutineIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex flex-col rounded-xl border p-4 transition-colors ${
                        selected ? 'border-[#9E5A65] bg-[#FDF7F8]' : 'border-[#EFE0E3] bg-white opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#856E71]">Step 0{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => toggleRoutineItem(item.id)}
                          aria-label={selected ? `Deselect ${item.name}` : `Select ${item.name}`}
                          className={`flex h-6 w-6 items-center justify-center rounded border transition-colors ${
                            selected
                              ? 'border-[#9E5A65] bg-[#9E5A65] text-white'
                              : 'border-[#D8BDC2] bg-white text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenProduct(item.slug)}
                        className="mt-3 aspect-[4/3] w-full overflow-hidden rounded-lg"
                      >
                        <ProductVisual
                          image={item.images[0] ?? { url: '', alt: item.name, angle: 'Main' }}
                          productName={item.name}
                          className="h-full w-full"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProduct(item.slug)}
                        className="mt-3 text-left font-display text-base font-semibold text-[#2E2022] hover:text-[#9E5A65]"
                      >
                        {item.name}
                      </button>
                      <span className="mt-auto pt-2 font-mono text-sm tabular-nums text-[#5C484A]">
                        {variant ? formatLkr(variant.priceLkr) : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 7. Skincare Journal Section */}
      <section id="journal" className="bg-[#FAF2F4]/55 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] text-[#9E5A65]">HERA GLOW JOURNAL</p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#2E2022] sm:text-4xl">
                Thoughtful Skin Education
              </h2>
              <p className="mt-1.5 text-sm text-[#6A5759]">
                Calm, evidence-minded guides to ingredients, layering, and Sri Lankan climate care.
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {JOURNAL_ARTICLES.map((article) => (
              <article
                key={article.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#EFE0E3] bg-[#FFFDFC] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(74,45,50,0.06)]"
              >
                <button
                  type="button"
                  onClick={() => setActiveJournal(article)}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#FAF0F2] text-left"
                >
                  <img
                    src={article.image}
                    alt={article.alt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </button>
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center gap-2 text-xs text-[#856E71]">
                    <span>{article.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.readTime}</span>
                  </div>
                  <h3 className="mt-2.5 font-display text-2xl font-semibold leading-snug text-[#2E2022]">
                    {article.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#6A5759]">{article.excerpt}</p>
                  <button
                    type="button"
                    onClick={() => setActiveJournal(article)}
                    className="mt-auto inline-flex items-center gap-1.5 pt-5 text-xs font-medium text-[#9E5A65] hover:underline"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Read Article</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Dedicated Newsletter Subscription Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#EFE0E3] bg-gradient-to-br from-[#FDF6F7] to-[#FAF0F2] px-6 py-12 text-center sm:px-12">
          <p className="text-xs font-medium tracking-[0.2em] text-[#9E5A65]">PRIVATE SKIN NOTES</p>
          <h2 className="mt-2 font-display text-3xl font-semibold text-[#2E2022] sm:text-4xl">
            Join the HERA GLOW Newsletter
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#6A5759]">
            Receive seasonal skincare guides, clean ingredient spotlights, and early invitations to new HERA GLOW Sri Lanka releases.
          </p>

          <form
            onSubmit={handleNewsletterSubmit}
            className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row"
          >
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              aria-label="Newsletter email address"
              className="h-11 flex-1 rounded-lg border border-[#E2CCD0] bg-white px-4 text-sm text-[#2E2022] placeholder:text-[#9D878A] focus:border-[#9E5A65] focus:outline-none"
            />
            <button
              type="submit"
              disabled={newsletterLoading}
              className="h-11 shrink-0 rounded-lg bg-[#9E5A65] px-6 text-xs font-medium text-white transition-colors hover:bg-[#8A4A55] disabled:opacity-60 whitespace-nowrap"
            >
              {newsletterLoading ? 'Joining...' : 'Subscribe'}
            </button>
          </form>

          {newsletterFeedback && (
            <p className="mt-3 text-xs font-medium text-[#4A3538]">{newsletterFeedback}</p>
          )}
        </div>
      </section>

      {/* Editorial Journal Reader Modal */}
      {activeJournal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2E2022]/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={activeJournal.title}
        >
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#EFE0E3] bg-[#FFFDFC] p-6 shadow-2xl sm:p-8">
            <button
              type="button"
              onClick={() => setActiveJournal(null)}
              aria-label="Close journal article"
              className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-lg text-[#6A5759] hover:bg-[#FAF0F2]"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-xs text-[#9E5A65]">
              <span>{activeJournal.topic}</span>
              <span aria-hidden="true">·</span>
              <span>{activeJournal.readTime}</span>
            </div>
            <h2 className="mt-2 pr-8 font-display text-3xl font-semibold leading-snug text-[#2E2022]">
              {activeJournal.title}
            </h2>

            <div className="mt-5 aspect-[16/9] overflow-hidden rounded-xl border border-[#EFE0E3] bg-[#FAF0F2]">
              <img
                src={activeJournal.image}
                alt={activeJournal.alt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="mt-6 space-y-4 text-sm leading-relaxed text-[#4A3538]">
              {activeJournal.paragraphs.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE0E3] pt-5">
              <button
                type="button"
                onClick={() => {
                  const slug = activeJournal.recommendedSlug;
                  setActiveJournal(null);
                  onOpenProduct(slug);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#9E5A65] px-5 text-xs font-medium text-white hover:bg-[#8A4A55]"
              >
                <span>View Featured Formulation</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveJournal(null)}
                className="h-10 rounded-lg border border-[#E2CCD0] px-4 text-xs font-medium text-[#4A3538]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
