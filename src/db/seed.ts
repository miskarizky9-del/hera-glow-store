import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  categories,
  coupons,
  productVariants,
  products,
  shippingRules,
  websiteSettings,
  type ProductBenefit,
  type ProductCautions,
  type ProductFaq,
  type ProductHowToUse,
  type ProductImage,
  type ProductIngredient,
  type ProductOverview,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

const PHOTO_HERO = '/src/assets/images/hero_glow_hera_1796983615399.jpg';
const PHOTO_SERUM = '/src/assets/images/product_rose_nectar_serum_1796983616543.jpg';
const PHOTO_CLEANSER = '/src/assets/images/product_velvet_cloud_cleanser_1796983614847.jpg';
const PHOTO_CREAM = '/src/assets/images/product_champagne_barrier_cream_1796983615790.jpg';
const PHOTO_SUNSCREEN = '/src/assets/images/product_hibiscus_sun_fluid_1796983616730.jpg';
const PHOTO_RITUAL = '/src/assets/images/story_botanical_ritual_1796983619725.jpg';

async function runSeedIfEmpty(): Promise<void> {
  const existingCategories = await db.select({ value: count() }).from(categories);
  if ((existingCategories[0]?.value ?? 0) > 0) {
    return;
  }

  const categorySeed = [
    { slug: 'cleansers', name: 'Cleansers', description: 'Gentle lipid-respecting cleansing formulas for daily preparation.', displayOrder: 1 },
    { slug: 'face-wash', name: 'Face Wash', description: 'pH-balanced foaming and gel washes suited to Sri Lanka’s humid climate.', displayOrder: 2 },
    { slug: 'toners', name: 'Toners', description: 'Alcohol-free hydrating essences and balancing botanical mists.', displayOrder: 3 },
    { slug: 'serums', name: 'Serums', description: 'Targeted water-based actives for radiance, barrier comfort, and clarity.', displayOrder: 4 },
    { slug: 'moisturisers', name: 'Moisturisers', description: 'Lightweight emulsions and barrier creams that hydrate without heaviness.', displayOrder: 5 },
    { slug: 'sunscreens', name: 'Sunscreens', description: 'Broad-spectrum daily UV protection designed with minimal white cast.', displayOrder: 6 },
    { slug: 'face-oils', name: 'Face Oils', description: 'Cold-pressed botanical lipids to seal evening moisture.', displayOrder: 7 },
    { slug: 'face-masks', name: 'Face Masks', description: 'Weekly calming clay and hydrating overnight treatments.', displayOrder: 8 },
    { slug: 'exfoliators', name: 'Exfoliators', description: 'Controlled mild acid exfoliants for smoother surface texture.', displayOrder: 9 },
    { slug: 'eye-care', name: 'Eye Care', description: 'Delicate peptide and caffeine care for the under-eye contour.', displayOrder: 10 },
    { slug: 'lip-care', name: 'Lip Care', description: 'Nourishing botanical balms for soft, conditioned lips.', displayOrder: 11 },
    { slug: 'skincare-bundles', name: 'Skincare Bundles', description: 'Curated multi-step routines designed to work harmoniously together.', displayOrder: 12 },
  ];

  const insertedCats = await db.insert(categories).values(categorySeed).returning();
  const catMap = new Map(insertedCats.map((c) => [c.slug, c.id]));

  interface SeedProductDef {
    slug: string;
    name: string;
    subtitle: string;
    categorySlug: string;
    shortDescription: string;
    overview: ProductOverview;
    recommendedSkinTypes: string[];
    keyBenefits: ProductBenefit[];
    ingredients: ProductIngredient[];
    inciList: string;
    howToUse: ProductHowToUse;
    cautions: ProductCautions;
    faqs: ProductFaq[];
    images: ProductImage[];
    isBestSeller: boolean;
    isNewArrival: boolean;
    isFeatured: boolean;
    seoTitle: string;
    seoDescription: string;
    variants: { sku: string; sizeLabel: string; priceLkr: number; originalPriceLkr?: number; stockQty: number; isDefault: boolean }[];
  }

  const productDefs: SeedProductDef[] = [
    {
      slug: 'rose-nectar-radiance-serum',
      name: 'Rose Nectar Barrier & Radiance Serum',
      subtitle: '5% Niacinamide + Damask Rose Hydrosol · Demonstration Formulation',
      categorySlug: 'serums',
      shortDescription: 'A silky, fast-absorbing hydration serum formulated to support the skin barrier and visibly soften dullness in humid weather.',
      overview: {
        whatItIs: 'A water-light botanical treatment serum pairing 5% niacinamide with soothing Damask rose hydrosol and multi-weight hyaluronic humectants.',
        whatItDoes: 'Delivers lasting surface hydration, helps balance excess midday sebum, and leaves dehydrated skin looking plumper and more even-toned.',
        whatMakesItDifferent: 'Balanced at a gentle pH 5.5 without synthetic dyes or drying denatured alcohol, calibrated for warm tropical humidity so it layers cleanly under sunscreen.',
        intendedPurpose: 'Daily AM and PM barrier-supportive hydration and gentle tone refinement.',
        textureProfile: 'Dewy rose-tinted gel-serum that melts in within 20 seconds with a non-sticky satin finish.',
        routineFit: 'Step 3 after cleansing and hydrating toner, before moisturiser and morning SPF.',
        realisticExpectations: 'Immediate soft hydration from day one; smoother skin feel and calmer surface tone typically appear after 4 to 6 weeks of consistent twice-daily use.',
      },
      recommendedSkinTypes: ['Normal skin', 'Dry skin', 'Combination skin', 'Sensitive skin'],
      keyBenefits: [
        { title: 'Reinforces Moisture Barrier', detail: '5% niacinamide supports natural ceramide synthesis to reduce transepidermal water loss.' },
        { title: 'Weightless Tropical Hydration', detail: 'Sodium hyaluronate and panthenol bind water without heavy occlusive film.' },
        { title: 'Calms Visible Redness', detail: 'Damask rose distillate and allantoin soothe skin stressed by heat and air conditioning.' },
      ],
      ingredients: [
        { name: 'Rosa Damascena Flower Water', function: 'Botanical Hydrosol & Soothing Humectant', role: 'Forms the gentle aromatic aqueous base to refresh reactive or tight skin.', precautions: 'Patch-test first if sensitive to natural floral distillates.' },
        { name: 'Niacinamide (Vitamin B3, 5%)', function: 'Barrier & Tone Supporter', role: 'Helps visibly balance oil production, soften uneven tone, and strengthen moisture retention.', precautions: 'Mild transient warmth can occur on compromised barriers; start once daily if reactive.' },
        { name: 'Sodium Hyaluronate', function: 'Humectant', role: 'Draws moisture into the upper stratum corneum for supple bounce.', precautions: 'Apply onto slightly damp skin and seal with moisturiser.' },
        { name: 'Panthenol (Pro-Vitamin B5)', function: 'Conditioning Humectant', role: 'Calms dryness and supports comfortable post-cleanse recovery.', precautions: 'Generally well tolerated across skin types.' },
      ],
      inciList: 'Aqua, Rosa Damascena Flower Water, Glycerin, Niacinamide, Propanediol, Panthenol, Sodium Hyaluronate, Allantoin, Betaine, Ethylhexylglycerin, Phenoxyethanol, Citric Acid.',
      howToUse: {
        whenToUse: 'Morning and evening after cleansing and toning.',
        amount: '2 to 3 drops dispensed onto fingertips.',
        method: 'Press gently onto slightly damp face and neck; avoid rubbing aggressively around the eye rim.',
        timeOfDay: 'Morning & Evening',
        routineStep: 'Treatment Serum (Step 3)',
        combineWith: 'Pairs seamlessly with Hyaluronic Toners, Ceramide Barrier Creams, and Daily Sunscreens.',
        avoidWith: 'Avoid layering directly over high-strength low-pH L-ascorbic acid or strong exfoliating acids in the same minute if your skin flushes easily.',
      },
      cautions: {
        patchTest: 'Apply a pea-sized drop to the inner forearm or behind the ear for 24 hours before full-face application. Discontinue if persistent redness, stinging, or itching appears.',
        irritationWarnings: 'For external use only. Do not apply to broken, weeping, or freshly waxed skin. Keep out of eyes.',
        sensitivities: 'Contains natural Rosa Damascena flower water distillate.',
        storage: 'Store upright below 28°C away from direct Sri Lankan sunlight and bathroom steam.',
        shelfLife: '24 months unopened; use within 6 months after opening (6M PAO).',
      },
      faqs: [
        { question: 'Is this suitable for sensitive skin?', answer: 'It is formulated without synthetic fragrance or drying alcohols, using a gentle 5% niacinamide level. However, because it contains natural rose hydrosol, sensitive users should complete a 24-hour patch test first.' },
        { question: 'Can I use it with Vitamin C?', answer: 'Yes—either use Vitamin C in the morning and Rose Nectar Serum at night, or wait 10–15 minutes between layers if your skin tolerates both.' },
        { question: 'Will it feel sticky in Colombo humidity?', answer: 'No. The propanediol-glycerin matrix absorbs cleanly in under 20 seconds without tacky residue.' },
      ],
      images: [
        { url: PHOTO_SERUM, alt: 'Glow Hera Rose Nectar Serum frosted blush bottle and dewy gel texture', angle: 'Bottle & Texture', visualType: 'photo' },
        { url: PHOTO_RITUAL, alt: 'Applying Glow Hera Rose Nectar Serum drops onto radiant skin', angle: 'Application Ritual', visualType: 'photo' },
        { url: PHOTO_HERO, alt: 'Glow Hera Serum alongside companion barrier ritual packaging', angle: 'Collection View', visualType: 'photo' },
        { url: '', alt: 'Botanical formulation profile and glass dropper packaging diagram', angle: 'Packaging & Specs', visualType: 'serum' },
      ],
      isBestSeller: true,
      isNewArrival: false,
      isFeatured: true,
      seoTitle: 'Rose Nectar Barrier & Radiance Serum | Glow Hera Sri Lanka',
      seoDescription: 'Hydrating 5% niacinamide and Damask rose hydrosol serum formulated for tropical Sri Lankan climates. Shop online with islandwide delivery.',
      variants: [
        { sku: 'GH-SRM-30', sizeLabel: '30 ml', priceLkr: 4850, originalPriceLkr: 5400, stockQty: 28, isDefault: true },
        { sku: 'GH-SRM-50', sizeLabel: '50 ml', priceLkr: 7200, originalPriceLkr: 7900, stockQty: 14, isDefault: false },
      ],
    },
    {
      slug: 'velvet-cloud-silk-cleanser',
      name: 'Velvet Cloud Amino Silk Cleanser',
      subtitle: 'pH 5.3 Oat Amino + White Tea Foam · Demonstration Formulation',
      categorySlug: 'cleansers',
      shortDescription: 'An airy cushion-soft cleanser that lifts sunscreen, urban dust, and excess sebum without stripping natural skin lipids.',
      overview: {
        whatItIs: 'A sulfate-free amino acid foaming cleanser cushioned with colloidal oat ferment and antioxidant white tea extract.',
        whatItDoes: 'Dissolves daily grime, mineral UV filters, and light makeup while leaving the acid mantle calm and comfortable.',
        whatMakesItDifferent: 'Uses gentle sodium cocoyl glycinate and decyl glucoside instead of harsh SLS/SLES surfactants that leave skin tight after rinsing.',
        intendedPurpose: 'Daily morning and evening facial cleansing without barrier disruption.',
        textureProfile: 'Self-foaming cloud mousse that rinses completely clean with lukewarm water.',
        routineFit: 'Step 1 (or Step 2 after an oil cleanser on heavy makeup days).',
        realisticExpectations: 'Leaves skin immediately clean, soft, and comfortable—never squeaky or tight.',
      },
      recommendedSkinTypes: ['Normal skin', 'Dry skin', 'Oily skin', 'Combination skin', 'Sensitive skin'],
      keyBenefits: [
        { title: 'Respects Skin pH', detail: 'Buffered at pH 5.3 to preserve healthy microbiome balance.' },
        { title: 'Zero Tight After-Feel', detail: 'Oat amino surfactants cleanse gently while glycerin maintains surface suppleness.' },
        { title: 'Effortless Rinse', detail: 'Whipped foam cushions fingers to reduce friction during massage.' },
      ],
      ingredients: [
        { name: 'Sodium Cocoyl Glycinate', function: 'Mild Amino Surfactant', role: 'Creates dense creamy micro-foam that lifts sebum gently.', precautions: 'Rinse thoroughly around the lash line.' },
        { name: 'Camellia Sinensis (White Tea) Leaf Extract', function: 'Antioxidant Botanical', role: 'Helps comfort skin exposed to daily urban pollution.', precautions: 'External cosmetic use only.' },
        { name: 'Avena Sativa (Oat) Kernel Extract', function: 'Soothing Beta-Glucan Rich Extract', role: 'Calms dry or sensitized patches during washing.', precautions: 'Patch-test if you have severe oat sensitivity.' },
      ],
      inciList: 'Aqua, Glycerin, Sodium Cocoyl Glycinate, Decyl Glucoside, Cocamidopropyl Betaine, Avena Sativa Kernel Extract, Camellia Sinensis Leaf Extract, Panthenol, Citric Acid, Sodium Benzoate, Potassium Sorbate.',
      howToUse: {
        whenToUse: 'Morning and evening.',
        amount: '1 to 2 pumps onto damp palms.',
        method: 'Massage gently across damp face and neck for 30 to 45 seconds, then rinse with cool or lukewarm water.',
        timeOfDay: 'Morning & Evening',
        routineStep: 'Cleanser (Step 1)',
        combineWith: 'Follow with Pearl Dew Hydrating Toner and Rose Nectar Serum.',
        avoidWith: 'Avoid getting directly into open eyes; rinse immediately with water if contact occurs.',
      },
      cautions: {
        patchTest: 'Test a small amount on the jawline or inner forearm for 24 hours before first full-face use.',
        irritationWarnings: 'Do not ingest. Avoid direct eye contact.',
        sensitivities: 'Contains oat extract.',
        storage: 'Keep pump locked when travelling; store in a cool dry spot away from direct heat.',
        shelfLife: '24 months unopened; 12 months after opening.',
      },
      faqs: [
        { question: 'Does it remove daily sunscreen?', answer: 'Yes, it effectively removes non-waterproof daily sunscreens. For water-resistant sport SPF or heavy foundation, double cleanse first.' },
        { question: 'Is it safe for acne-prone combination skin?', answer: 'Yes, it rinses cleanly without pore-clogging waxes or heavy oils.' },
      ],
      images: [
        { url: PHOTO_CLEANSER, alt: 'Glow Hera Velvet Cloud Amino Silk Cleanser bottle and whipped foam', angle: 'Bottle & Foam', visualType: 'photo' },
        { url: '', alt: 'Velvet Cloud pH 5.3 minimalist pump silhouette', angle: 'Packaging Detail', visualType: 'cleanser' },
      ],
      isBestSeller: true,
      isNewArrival: false,
      isFeatured: true,
      seoTitle: 'Velvet Cloud Amino Silk Cleanser | Glow Hera Sri Lanka',
      seoDescription: 'pH-balanced sulfate-free foaming cleanser with oat amino acids and white tea. Gentle daily cleansing for all skin types.',
      variants: [
        { sku: 'GH-CLN-120', sizeLabel: '120 ml', priceLkr: 3650, originalPriceLkr: 4100, stockQty: 34, isDefault: true },
        { sku: 'GH-CLN-200', sizeLabel: '200 ml', priceLkr: 5200, stockQty: 18, isDefault: false },
      ],
    },
    {
      slug: 'champagne-ceramide-barrier-cream',
      name: 'Champagne Ceramide Silk Barrier Cream',
      subtitle: 'Ceramide NP + Squalane + Shea Esters · Demonstration Formulation',
      categorySlug: 'moisturisers',
      shortDescription: 'A whipped cashmere moisturiser that replenishes depleted skin lipids and softens dry patches without greasy shine.',
      overview: {
        whatItIs: 'A lamellar emulsion formulated with skin-identical ceramides, plant squalane, and chamomile bisabolol.',
        whatItDoes: 'Locks in hydrating serums, cushions dry or air-conditioned skin, and supports a resilient lipid barrier overnight and by day.',
        whatMakesItDifferent: 'Whipped emulsification melts on skin contact without heavy mineral oils or pore-suffocating petrolatum.',
        intendedPurpose: 'Daily morning and night moisture sealing and barrier repair support.',
        textureProfile: 'Velvety champagne soufflé cream that sets to a soft natural-skin glow.',
        routineFit: 'Step 4 after serums; final step at night or before sunscreen in the morning.',
        realisticExpectations: 'Immediate comfort on flaky or tight areas; noticeably smoother, bouncier moisture balance within 2 weeks.',
      },
      recommendedSkinTypes: ['Normal skin', 'Dry skin', 'Combination skin', 'Sensitive skin'],
      keyBenefits: [
        { title: 'Skin-Identical Lipid Replenishment', detail: 'Ceramide NP, cholesterol, and fatty acids mimic the natural mortar between skin cells.' },
        { title: 'Breathable Squalane Cushion', detail: 'Olive-derived squalane prevents moisture loss without clogging pores.' },
        { title: 'Post-Active Comfort', detail: 'Bisabolol soothes skin following retinoid or exfoliating acid nights.' },
      ],
      ingredients: [
        { name: 'Ceramide NP', function: 'Barrier Lipid', role: 'Supports skin barrier integrity against dryness and environmental stress.', precautions: 'Suitable for daily AM/PM application.' },
        { name: 'Squalane', function: 'Biomimetic Emollient', role: 'Softens surface texture with weightless slip.', precautions: 'Non-comedogenic for most skin types.' },
        { name: 'Bisabolol', function: 'Soothing Botanical Active', role: 'Calms visible reactivity and redness.', precautions: 'Patch-test if allergic to Asteraceae family plants.' },
      ],
      inciList: 'Aqua, Caprylic/Capric Triglyceride, Squalane, Glycerin, Cetearyl Olivate, Sorbitan Olivate, Butyrospermum Parkii Butter, Ceramide NP, Cholesterol, Bisabolol, Tocopherol, Carbomer, Ethylhexylglycerin, Phenoxyethanol.',
      howToUse: {
        whenToUse: 'Morning and evening as the final hydrating step.',
        amount: 'A pearl-sized scoop (approx. 0.5 g).',
        method: 'Warm lightly between fingertips and smooth upward across face and neck.',
        timeOfDay: 'Morning & Evening',
        routineStep: 'Moisturiser (Step 4)',
        combineWith: 'Layer over Rose Nectar Serum or soothing essences.',
        avoidWith: 'If your skin is very oily in midday heat, reserve this cream for evening use only.',
      },
      cautions: {
        patchTest: 'Perform a 24-hour inner-arm patch test before first facial use.',
        irritationWarnings: 'Use clean dry fingers or a spatula to avoid introducing water into the jar.',
        sensitivities: 'Contains plant-derived emollients and bisabolol.',
        storage: 'Close rose-gold lid firmly after each use; keep below 28°C.',
        shelfLife: '24 months unopened; 6 months after opening.',
      },
      faqs: [
        { question: 'Is it too heavy for Sri Lankan daytime weather?', answer: 'Dry and normal skin types can wear a thin layer by day; combination or oily skin types often prefer a pea-sized amount at night in air-conditioned rooms.' },
      ],
      images: [
        { url: PHOTO_CREAM, alt: 'Glow Hera Champagne Ceramide Silk Barrier Cream open jar texture', angle: 'Jar & Texture', visualType: 'photo' },
        { url: PHOTO_HERO, alt: 'Champagne Barrier Cream paired with Rose Nectar Serum', angle: 'Routine Pairing', visualType: 'photo' },
        { url: '', alt: 'Champagne frosted jar technical specification', angle: 'Jar Dimensions', visualType: 'cream' },
      ],
      isBestSeller: true,
      isNewArrival: false,
      isFeatured: true,
      seoTitle: 'Champagne Ceramide Silk Barrier Cream | Glow Hera Sri Lanka',
      seoDescription: 'Ceramide NP and squalane barrier moisturiser crafted for breathable comfort. Shop Glow Hera online with islandwide delivery.',
      variants: [
        { sku: 'GH-CRM-50', sizeLabel: '50 ml', priceLkr: 5600, originalPriceLkr: 6200, stockQty: 22, isDefault: true },
        { sku: 'GH-CRM-15', sizeLabel: '15 ml Travel', priceLkr: 2150, stockQty: 40, isDefault: false },
      ],
    },
    {
      slug: 'hibiscus-veil-daily-sun-fluid',
      name: 'Hibiscus Veil Daily UV Sun Fluid SPF 50+ PA++++',
      subtitle: 'Weightless Tropical Broad-Spectrum Fluid · Demonstration Formulation',
      categorySlug: 'sunscreens',
      shortDescription: 'An ultra-sheer botanical sun fluid crafted for South Asian skin tones with zero chalky white cast and breathable satin comfort.',
      overview: {
        whatItIs: 'A fluid daily UV emulsion combining modern organic UV filters with antioxidant hibiscus flower extract and niacinamide.',
        whatItDoes: 'Helps shield skin from UVA/UVB exposure that contributes to premature photoaging and uneven dark marks.',
        whatMakesItDifferent: 'Specifically tested for invisible blending on medium-to-deep South Asian complexions without stinging eyes or pilling under makeup.',
        intendedPurpose: 'Daily broad-spectrum morning sun protection.',
        textureProfile: 'Runny milk-lotion that dries down sheer within 30 seconds.',
        routineFit: 'Final skincare step every morning, at least 15 minutes before sun exposure.',
        realisticExpectations: 'Immediate breathable sun protection with zero white cast; helps prevent new sun-induced tanning when reapplied every 2–3 hours outdoors.',
      },
      recommendedSkinTypes: ['Normal skin', 'Dry skin', 'Oily skin', 'Combination skin', 'Sensitive skin'],
      keyBenefits: [
        { title: 'Zero White Cast', detail: 'Dispersed modern UV filters blend transparently across every skin depth.' },
        { title: 'Sweat & Humidity Friendly', detail: 'Lightweight fluid film resists heavy greasiness during warm commutes.' },
        { title: 'Antioxidant Hibiscus Shield', detail: 'Anthocyanin-rich hibiscus extract supports defence against daytime oxidative stress.' },
      ],
      ingredients: [
        { name: 'Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine (Tinosorb S)', function: 'Broad-Spectrum UV Filter', role: 'Provides photostable UVA and UVB absorption.', precautions: 'Reapply every 2 hours during direct sun exposure.' },
        { name: 'Diethylamino Hydroxybenzoyl Hexyl Benzoate (Uvinul A Plus)', function: 'UVA Filter', role: 'Protects against long-wave UVA rays.', precautions: 'Apply generously (two-finger rule) for stated protection.' },
        { name: 'Hibiscus Sabdariffa Flower Extract', function: 'Botanical Antioxidant', role: 'Helps condition skin against environmental stressors.', precautions: 'Patch-test if sensitive to botanical extracts.' },
      ],
      inciList: 'Aqua, Dibutyl Adipate, Propanediol, Diethylamino Hydroxybenzoyl Hexyl Benzoate, Ethylhexyl Triazone, Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine, Niacinamide, Hibiscus Sabdariffa Flower Extract, Tocopherol, Silica, Ammonium Acryloyldimethyltaurate/VP Copolymer, Phenoxyethanol, Ethylhexylglycerin.',
      howToUse: {
        whenToUse: 'Every morning as the final step of your skincare routine.',
        amount: 'Two full finger-lengths for face, ears, and neck.',
        method: 'Dot evenly across skin and smooth outward; allow 60 seconds to set before makeup.',
        timeOfDay: 'Morning',
        routineStep: 'Sunscreen (Final AM Step)',
        combineWith: 'Wears smoothly over Rose Nectar Serum and lightweight gel or barrier creams.',
        avoidWith: 'Do not mix directly inside your bottle with foundation or oils, which dilutes UV filter film uniformity.',
      },
      cautions: {
        patchTest: 'Patch-test along the jawline for 24 hours if prone to sunscreen sensitivity.',
        irritationWarnings: 'Reapply after swimming, towel drying, or heavy perspiration. Avoid prolonged midday sun exposure even while wearing sunscreen.',
        sensitivities: 'Contains modern organic UV filters.',
        storage: 'Never leave inside a hot parked car; store below 28°C to protect filter stability.',
        shelfLife: '24 months unopened; 9 months after opening.',
      },
      faqs: [
        { question: 'Does it leave a purple or white cast on deeper Sri Lankan skin tones?', answer: 'No—it uses non-chalky organic UV filters that dry completely transparent.' },
        { question: 'Can I skip moisturiser underneath?', answer: 'Oily and combination skin types often find the fluid hydrating enough on its own over serum.' },
      ],
      images: [
        { url: PHOTO_SUNSCREEN, alt: 'Glow Hera Hibiscus Veil Daily UV Sun Fluid tube and sheer swatch', angle: 'Tube & Swatch', visualType: 'photo' },
        { url: '', alt: 'UV filter spectrum and travel tube profile', angle: 'UV Protection Profile', visualType: 'sunscreen' },
      ],
      isBestSeller: true,
      isNewArrival: true,
      isFeatured: true,
      seoTitle: 'Hibiscus Veil Daily UV Sun Fluid SPF 50+ | Glow Hera Sri Lanka',
      seoDescription: 'No-white-cast broad-spectrum SPF 50+ PA++++ sun fluid tailored for Sri Lankan skin tones and tropical humidity.',
      variants: [
        { sku: 'GH-SPF-50', sizeLabel: '50 ml', priceLkr: 4450, originalPriceLkr: 4950, stockQty: 31, isDefault: true },
        { sku: 'GH-SPF-30', sizeLabel: '30 ml', priceLkr: 2950, stockQty: 19, isDefault: false },
      ],
    },
    {
      slug: 'pearl-dew-lotus-essence-toner',
      name: 'Pearl Dew Lotus Hydrating Essence Toner',
      subtitle: 'Sacred Lotus Water + Polyglutamic Acid · Demonstration Formulation',
      categorySlug: 'toners',
      shortDescription: 'A bouncy, alcohol-free essence toner that floods freshly cleansed skin with dewy hydration and prepares it for active serums.',
      overview: {
        whatItIs: 'A cushiony Japanese-inspired hydrating essence-toner infused with Nelumbo nucifera (sacred lotus) extract and polyglutamic acid.',
        whatItDoes: 'Rebalances skin moisture immediately after rinsing so serums absorb evenly without tugging.',
        whatMakesItDifferent: 'Zero astringent SD alcohol or menthol cooling agents—pure humectant hydration.',
        intendedPurpose: 'Post-cleanse hydration prep and 7-skin layering.',
        textureProfile: 'Silky micro-viscous water that presses effortlessly into skin.',
        routineFit: 'Step 2 right after cleansing.',
        realisticExpectations: 'Immediate relief from post-wash tightness and softer skin texture.',
      },
      recommendedSkinTypes: ['Normal skin', 'Dry skin', 'Combination skin', 'Sensitive skin'],
      keyBenefits: [
        { title: 'Plumping Hydration Prep', detail: 'Polyglutamic acid holds moisture at the skin surface for supple elasticity.' },
        { title: 'Alcohol-Free Comfort', detail: 'Soothing botanical lotus water refreshes without stinging.' },
      ],
      ingredients: [
        { name: 'Nelumbo Nucifera (Lotus) Flower Extract', function: 'Hydrating Botanical', role: 'Provides gentle soothing antioxidants.', precautions: 'Patch-test before use.' },
        { name: 'Polyglutamic Acid', function: 'Surface Moisture Binder', role: 'Forms a breathable hydrating veil.', precautions: 'External use only.' },
      ],
      inciList: 'Aqua, Nelumbo Nucifera Flower Water, Butylene Glycol, Glycerin, Polyglutamic Acid, Betaine, Panthenol, Phenoxyethanol, Ethylhexylglycerin.',
      howToUse: {
        whenToUse: 'Morning and evening right after cleansing.',
        amount: '4 to 5 drops into palms or on a soft reusable cotton pad.',
        method: 'Pat gently across face and neck until absorbed.',
        timeOfDay: 'Morning & Evening',
        routineStep: 'Hydrating Toner (Step 2)',
        combineWith: 'Follow immediately with Rose Nectar Serum while skin is still slightly dewy.',
        avoidWith: 'No known conflicts with standard daily actives.',
      },
      cautions: {
        patchTest: 'Test on inner forearm for 24 hours before first use.',
        irritationWarnings: 'Discontinue if persistent irritation occurs.',
        sensitivities: 'Contains botanical lotus extract.',
        storage: 'Store cool and away from direct sun.',
        shelfLife: '24 months unopened; 12 months opened.',
      },
      faqs: [
        { question: 'Do I need cotton pads?', answer: 'Applying directly with clean palms minimises friction and avoids wasting product.' },
      ],
      images: [
        { url: '', alt: 'Glow Hera Pearl Dew Lotus Hydrating Essence Toner glass bottle', angle: 'Studio Bottle', visualType: 'toner' },
        { url: PHOTO_RITUAL, alt: 'Dewy hydrated skin finish after essence toner ritual', angle: 'Dewy Finish', visualType: 'photo' },
      ],
      isBestSeller: false,
      isNewArrival: true,
      isFeatured: false,
      seoTitle: 'Pearl Dew Lotus Essence Toner | Glow Hera Sri Lanka',
      seoDescription: 'Alcohol-free hydrating toner with sacred lotus water and polyglutamic acid.',
      variants: [
        { sku: 'GH-TON-150', sizeLabel: '150 ml', priceLkr: 3950, stockQty: 24, isDefault: true },
      ],
    },
    {
      slug: 'ceylon-tea-balancing-face-wash',
      name: 'Ceylon Green Tea Clarifying Face Wash',
      subtitle: '0.5% Salicylic + Highland Green Tea · Demonstration Formulation',
      categorySlug: 'face-wash',
      shortDescription: 'A gentle low-foaming gel wash tailored for congestion-prone T-zones, balancing excess shine without drying cheeks.',
      overview: {
        whatItIs: 'A clear botanical gel face wash combining Sri Lankan highland green tea polyphenols with a mild 0.5% beta-hydroxy acid level.',
        whatItDoes: 'Helps keep pores feeling clear of excess oil and sunscreen build-up.',
        whatMakesItDifferent: 'Mild 0.5% salicylic concentration means daily comfort instead of harsh peeling.',
        intendedPurpose: 'Daily pore-clarifying wash for oily and combination skin.',
        textureProfile: 'Cooling botanical gel transforming into a light lather.',
        routineFit: 'Morning or evening cleanser for oilier complexions.',
        realisticExpectations: 'Fresher T-zone balance within 1–2 weeks of daily washing.',
      },
      recommendedSkinTypes: ['Oily skin', 'Combination skin', 'Normal skin'],
      keyBenefits: [
        { title: 'Gentle Pore Maintenance', detail: '0.5% salicylic acid dissolves excess sebum inside pores.' },
        { title: 'Highland Green Tea Calm', detail: 'Catechins soothe blemish-prone areas without harsh fragrance.' },
      ],
      ingredients: [
        { name: 'Salicylic Acid (0.5%)', function: 'Oil-Soluble BHA', role: 'Helps keep pores clear during short rinse-off contact.', precautions: 'Not recommended on severely dry or eczema-prone skin; avoid eye area.' },
        { name: 'Camellia Sinensis Leaf Extract', function: 'Antioxidant Botanical', role: 'Supports calmer sebum balance.', precautions: 'External use only.' },
      ],
      inciList: 'Aqua, Cocamidopropyl Betaine, Sodium Lauroyl Sarcosinate, Glycerin, Camellia Sinensis Leaf Extract, Salicylic Acid, Zinc PCA, Allantoin, Phenoxyethanol, Citric Acid.',
      howToUse: {
        whenToUse: 'Once or twice daily depending on skin oiliness.',
        amount: 'Coin-sized drop.',
        method: 'Lather with water and massage over T-zone for 30 seconds; rinse thoroughly.',
        timeOfDay: 'Morning & Evening',
        routineStep: 'Face Wash (Step 1)',
        combineWith: 'Follow with hydrating essence and oil-free moisturiser or SPF.',
        avoidWith: 'Avoid combining with strong leave-on scrubs on the same routine.',
      },
      cautions: {
        patchTest: 'Patch-test on jawline for 24 hours; reduce to once daily if dryness appears.',
        irritationWarnings: 'Contains 0.5% salicylic acid. Avoid if allergic to salicylates.',
        sensitivities: 'Salicylic acid.',
        storage: 'Store away from direct heat.',
        shelfLife: '24 months unopened; 12 months opened.',
      },
      faqs: [
        { question: 'Can dry skin use this daily?', answer: 'Dry or sensitive skin types should choose our Velvet Cloud Amino Silk Cleanser instead.' },
      ],
      images: [
        { url: '', alt: 'Ceylon Green Tea Clarifying Face Wash minimalist bottle', angle: 'Studio Bottle', visualType: 'cleanser' },
        { url: PHOTO_CLEANSER, alt: 'Cleansing texture comparison', angle: 'Lather Texture', visualType: 'photo' },
      ],
      isBestSeller: false,
      isNewArrival: false,
      isFeatured: false,
      seoTitle: 'Ceylon Green Tea Clarifying Face Wash | Glow Hera Sri Lanka',
      seoDescription: 'Gentle 0.5% BHA and Ceylon green tea gel face wash for oily and combination skin.',
      variants: [
        { sku: 'GH-FW-150', sizeLabel: '150 ml', priceLkr: 3450, stockQty: 20, isDefault: true },
      ],
    },
    {
      slug: 'damask-rosehip-night-face-oil',
      name: 'Damask Rosehip & Marula Silk Face Oil',
      subtitle: 'Cold-Pressed Botanical Lipids · Demonstration Formulation',
      categorySlug: 'face-oils',
      shortDescription: 'A silky dry-touch facial oil pressed from rosehip seed, marula, and jojoba to nourish parched skin overnight.',
      overview: {
        whatItIs: 'An anhydrous botanical lipid blend fortified with natural tocopherol (Vitamin E).',
        whatItDoes: 'Seals evening hydration into the skin and softens dry, wind-chapped, or dehydrated complexions.',
        whatMakesItDifferent: 'High-linoleic dry-touch oils absorb evenly without leaving heavy residue on pillowcases.',
        intendedPurpose: 'Evening moisture-sealing facial oil.',
        textureProfile: 'Featherlight golden-blush oil.',
        routineFit: 'Final evening step pressed over damp moisturiser.',
        realisticExpectations: 'Immediate velvety glow and softer morning skin suppleness.',
      },
      recommendedSkinTypes: ['Dry skin', 'Normal skin', 'Combination skin'],
      keyBenefits: [
        { title: 'Seals Evening Hydration', detail: 'Prevents overnight moisture evaporation in air-conditioned bedrooms.' },
        { title: 'Omega-Rich Nourishment', detail: 'Cold-pressed rosehip seed provides essential linoleic and linolenic fatty acids.' },
      ],
      ingredients: [
        { name: 'Rosa Canina Fruit Oil', function: 'Cold-Pressed Botanical Oil', role: 'Rich in omega fatty acids to replenish dry skin.', precautions: 'Not recommended on active fungal acne.' },
        { name: 'Simmondsia Chinensis Seed Oil', function: 'Liquid Wax Ester', role: 'Closely mimics natural skin sebum for balanced absorption.', precautions: 'Patch-test first if acne-prone.' },
      ],
      inciList: 'Simmondsia Chinensis Seed Oil, Sclerocarya Birrea Seed Oil, Rosa Canina Fruit Oil, Squalane, Tocopherol.',
      howToUse: {
        whenToUse: 'Evening routine as final lock-in step.',
        amount: '2 to 3 drops.',
        method: 'Warm between palms and press gently onto face after moisturiser.',
        timeOfDay: 'Evening',
        routineStep: 'Face Oil (Final PM Step)',
        combineWith: 'Champagne Ceramide Silk Barrier Cream.',
        avoidWith: 'Never apply facial oil before sunscreen in the morning as oils can disrupt UV film.',
      },
      cautions: {
        patchTest: 'Patch-test on jawline for 24 hours.',
        irritationWarnings: 'External use only. Keep dropper tip clean.',
        sensitivities: 'Botanical seed oils.',
        storage: 'Store in a cool dark cupboard; cold-pressed oils oxidise faster in heat.',
        shelfLife: '18 months unopened; 6 months after opening.',
      },
      faqs: [
        { question: 'Should I use face oil before or after moisturiser?', answer: 'Press 2 drops over your moisturiser at night to seal water-based hydration in.' },
      ],
      images: [
        { url: '', alt: 'Damask Rosehip and Marula Silk Face Oil dropper bottle', angle: 'Dropper Bottle', visualType: 'oil' },
        { url: PHOTO_RITUAL, alt: 'Applying facial oil drops during evening routine', angle: 'Application', visualType: 'photo' },
      ],
      isBestSeller: false,
      isNewArrival: true,
      isFeatured: false,
      seoTitle: 'Damask Rosehip & Marula Silk Face Oil | Glow Hera Sri Lanka',
      seoDescription: 'Cold-pressed rosehip, marula, and jojoba facial oil for luminous overnight nourishment.',
      variants: [
        { sku: 'GH-OIL-30', sizeLabel: '30 ml', priceLkr: 5400, originalPriceLkr: 5950, stockQty: 16, isDefault: true },
      ],
    },
    {
      slug: 'pink-kaolin-petal-clay-mask',
      name: 'Pink Kaolin & Calendula Soothing Mask',
      subtitle: 'Creamy Non-Drying Clay Treatment · Demonstration Formulation',
      categorySlug: 'face-masks',
      shortDescription: 'A velvety rose-kaolin creamy mask that draws out midday impurities while soothing redness without cracking or tightening.',
      overview: {
        whatItIs: 'A conditioning kaolin clay emulsion blended with calendula and glycerin.',
        whatItDoes: 'Refines congested pores gently in 10 minutes while leaving skin soft.',
        whatMakesItDifferent: 'Emulsified with sweet almond lipids so it stays creamy on the skin instead of drying hard.',
        intendedPurpose: 'Once-to-twice weekly detoxifying and calming mask.',
        textureProfile: 'Whipped pastel blush clay souffle.',
        routineFit: 'Weekly treatment after cleansing.',
        realisticExpectations: 'Immediately calmer, cleaner-looking pores without dryness.',
      },
      recommendedSkinTypes: ['Normal skin', 'Oily skin', 'Combination skin', 'Sensitive skin'],
      keyBenefits: [
        { title: 'Non-Cracking Clay Comfort', detail: 'Glycerin keeps kaolin soft and comfortable throughout wear.' },
        { title: 'Calendula Calm', detail: 'Softens the look of stressed or congested areas.' },
      ],
      ingredients: [
        { name: 'Kaolin', function: 'Mild Mineral Clay', role: 'Gently absorbs excess surface oil.', precautions: 'Rinse before clay turns bone-dry.' },
        { name: 'Calendula Officinalis Flower Extract', function: 'Soothing Botanical', role: 'Comforts sensitized skin.', precautions: 'Patch-test if sensitive to marigold family.' },
      ],
      inciList: 'Aqua, Kaolin, Glycerin, Prunus Amygdalus Dulcis Oil, Cetearyl Alcohol, Calendula Officinalis Extract, Allantoin, Tocopherol, Phenoxyethanol, CI 77491.',
      howToUse: {
        whenToUse: '1 to 2 evenings per week.',
        amount: 'An even opaque layer across clean dry skin.',
        method: 'Leave on for 8 to 10 minutes, then rinse away with lukewarm water and a soft cloth.',
        timeOfDay: 'Evening',
        routineStep: 'Weekly Mask',
        combineWith: 'Follow with Pearl Dew Toner and Champagne Barrier Cream.',
        avoidWith: 'Do not use on the same night as leave-on exfoliating acids.',
      },
      cautions: {
        patchTest: 'Test behind ear for 24 hours prior to full-face masking.',
        irritationWarnings: 'Contains sweet almond oil (Prunus Amygdalus Dulcis) — avoid if tree-nut allergic.',
        sensitivities: 'Tree nut oil (almond).',
        storage: 'Reseal jar tightly to prevent moisture evaporation.',
        shelfLife: '24 months unopened; 6 months opened.',
      },
      faqs: [
        { question: 'How long should I leave it on?', answer: '8 to 10 minutes is ideal—rinse while the clay still feels cushiony.' },
      ],
      images: [
        { url: '', alt: 'Pink Kaolin and Calendula Soothing Mask jar', angle: 'Mask Jar', visualType: 'mask' },
        { url: PHOTO_CREAM, alt: 'Whipped mask texture closeup', angle: 'Creamy Clay Texture', visualType: 'photo' },
      ],
      isBestSeller: false,
      isNewArrival: false,
      isFeatured: false,
      seoTitle: 'Pink Kaolin & Calendula Soothing Mask | Glow Hera Sri Lanka',
      seoDescription: 'Gentle non-drying pink kaolin clay mask with calendula for calm, refined skin.',
      variants: [
        { sku: 'GH-MSK-60', sizeLabel: '60 g', priceLkr: 4200, stockQty: 15, isDefault: true },
      ],
    },
    {
      slug: 'mandelic-blossom-gentle-exfoliator',
      name: '5% Mandelic & PHA Silk Exfoliant',
      subtitle: 'Mild Alpha + Polyhydroxy Resurfacer · Demonstration Formulation',
      categorySlug: 'exfoliators',
      shortDescription: 'A gentle leave-on liquid exfoliant designed with large-molecule mandelic acid and PHA to smooth texture without stinging.',
      overview: {
        whatItIs: 'An alcohol-free 5% mandelic acid and 2% gluconolactone (PHA) resurfacing fluid.',
        whatItDoes: 'Encourages gentle surface cell turnover to soften roughness and post-blemish dullness.',
        whatMakesItDifferent: 'Larger molecular size penetrates slowly, making it far gentler than harsh glycolic peels.',
        intendedPurpose: '2–3x weekly evening resurfacing.',
        textureProfile: 'Silky aqueous fluid.',
        routineFit: 'Evening after cleansing, 2 to 3 nights per week.',
        realisticExpectations: 'Smoother surface feel within 2 to 4 weeks; requires daily morning SPF.',
      },
      recommendedSkinTypes: ['Normal skin', 'Oily skin', 'Combination skin'],
      keyBenefits: [
        { title: 'Measured Gentle Resurfacing', detail: 'Mandelic acid works slowly at the surface for minimal tingling.' },
        { title: 'PHA Moisture Support', detail: 'Gluconolactone acts as both a mild exfoliant and humectant.' },
      ],
      ingredients: [
        { name: 'Mandelic Acid (5%)', function: 'Gentle AHA', role: 'Loosens dead surface cells to refine dull texture.', precautions: 'Increases sun sensitivity—morning SPF 50+ is mandatory.' },
        { name: 'Gluconolactone (2%)', function: 'Polyhydroxy Acid', role: 'Mildly exfoliates while drawing surface hydration.', precautions: 'Start twice weekly.' },
      ],
      inciList: 'Aqua, Propanediol, Mandelic Acid, Gluconolactone, Glycerin, Sodium Hydroxide, Panthenol, Allantoin, Phenoxyethanol.',
      howToUse: {
        whenToUse: '2 to 3 evenings per week on dry skin after cleansing.',
        amount: '3 to 4 drops onto fingers or cotton pad.',
        method: 'Smooth evenly avoiding eye rim and corners of nose; wait 2 minutes before moisturiser.',
        timeOfDay: 'Evening',
        routineStep: 'Exfoliant (2–3x Weekly PM)',
        combineWith: 'Follow with Champagne Ceramide Barrier Cream.',
        avoidWith: 'Do not combine on the same night with retinoids, scrubs, or vitamin C.',
      },
      cautions: {
        patchTest: 'Mandatory 24-hour patch test before first use.',
        irritationWarnings: 'Sunburn Alert: Contains AHA which may increase skin sensitivity to UV light. Wear Hibiscus Veil SPF 50+ daily.',
        sensitivities: 'AHA / PHA acids; avoid if pregnant/nursing without clinician guidance.',
        storage: 'Store cool and away from light.',
        shelfLife: '24 months unopened; 6 months opened.',
      },
      faqs: [
        { question: 'Can I use this every single day?', answer: 'No—2 to 3 evenings per week is optimal to avoid over-exfoliation.' },
      ],
      images: [
        { url: '', alt: '5% Mandelic and PHA Silk Exfoliant bottle', angle: 'Bottle View', visualType: 'serum' },
      ],
      isBestSeller: false,
      isNewArrival: true,
      isFeatured: false,
      seoTitle: '5% Mandelic & PHA Silk Exfoliant | Glow Hera Sri Lanka',
      seoDescription: 'Gentle leave-on AHA/PHA liquid exfoliant formulated for smoother radiance without harsh stinging.',
      variants: [
        { sku: 'GH-EXF-50', sizeLabel: '50 ml', priceLkr: 4650, stockQty: 12, isDefault: true },
      ],
    },
    {
      slug: 'peony-peptide-eye-elixir',
      name: 'Peony Peptide & Caffeine Eye Gel-Cream',
      subtitle: 'Cooling Under-Eye Contour Care · Demonstration Formulation',
      categorySlug: 'eye-care',
      shortDescription: 'A featherlight, fragrance-free under-eye serum-cream designed to refresh morning puffiness and hydrate fine dehydration lines.',
      overview: {
        whatItIs: 'A lightweight gel-cream formulated specifically for thin orbital skin without essential oils or fragrance.',
        whatItDoes: 'Hydrates crepey under-eye skin and helps temporarily reduce morning puffiness.',
        whatMakesItDifferent: 'Ophthalmologist-considerate fragrance-free base that resists migrating into eyes.',
        intendedPurpose: 'Daily AM and PM orbital hydration.',
        textureProfile: 'Cooling silk gel-cream.',
        routineFit: 'Tap gently along orbital bone after serum.',
        realisticExpectations: 'Immediate cooling hydration; smoother concealer wear.',
      },
      recommendedSkinTypes: ['Normal skin', 'Dry skin', 'Oily skin', 'Combination skin', 'Sensitive skin'],
      keyBenefits: [
        { title: 'Fragrance-Free Comfort', detail: 'Zero essential oils or perfume near delicate eyes.' },
        { title: 'Caffeine + Peptides', detail: 'Refreshes tired morning under-eyes and supports skin bounce.' },
      ],
      ingredients: [
        { name: 'Caffeine (1%)', function: 'De-Puffing Active', role: 'Helps refresh fluid-retaining under-eyes in the morning.', precautions: 'Keep outside the lash line.' },
        { name: 'Palmitoyl Tripeptide-1', function: 'Signal Peptide', role: 'Conditions surface smoothness around fine dehydration lines.', precautions: 'External use only.' },
      ],
      inciList: 'Aqua, Glycerin, Propanediol, Caffeine, Palmitoyl Tripeptide-1, Squalane, Panthenol, Carbomer, Phenoxyethanol.',
      howToUse: {
        whenToUse: 'Morning and evening.',
        amount: 'Half a grain-of-rice per eye on your ring finger.',
        method: 'Tap lightly along the orbital bone without pulling skin.',
        timeOfDay: 'Morning & Evening',
        routineStep: 'Eye Care',
        combineWith: 'Pairs well under Hibiscus Veil Sun Fluid.',
        avoidWith: 'Keep away from direct tear ducts.',
      },
      cautions: {
        patchTest: 'Patch-test near the outer cheekbone first.',
        irritationWarnings: 'Flush with clean water if product enters the eye.',
        sensitivities: 'Fragrance-free.',
        storage: 'Optional: store upright at room temperature or cool drawer.',
        shelfLife: '24 months unopened; 6 months opened.',
      },
      faqs: [
        { question: 'Will this erase hereditary dark circles?', answer: 'No topical eye cream can alter bone structure or deep vascular pigment, though hydration and caffeine visibly brighten tired-looking skin.' },
      ],
      images: [
        { url: '', alt: 'Peony Peptide Eye Gel-Cream slim applicator', angle: 'Applicator Bottle', visualType: 'eye' },
      ],
      isBestSeller: false,
      isNewArrival: false,
      isFeatured: false,
      seoTitle: 'Peony Peptide & Caffeine Eye Gel-Cream | Glow Hera Sri Lanka',
      seoDescription: 'Fragrance-free hydrating eye gel-cream with caffeine and peptides.',
      variants: [
        { sku: 'GH-EYE-15', sizeLabel: '15 ml', priceLkr: 3850, stockQty: 9, isDefault: true },
      ],
    },
    {
      slug: 'rose-velvet-butter-lip-nectar',
      name: 'Rose Velvet Shea & Berry Lip Nectar',
      subtitle: 'Cushioning Overnight & Daily Lip Balm · Demonstration Formulation',
      categorySlug: 'lip-care',
      shortDescription: 'A glossy, non-sticky botanical lip treatment rich in shea butter, meadowfoam oil, and vitamin E.',
      overview: {
        whatItIs: 'A concentrated water-free botanical balm that wraps dry lips in lasting cushion.',
        whatItDoes: 'Softens chapped texture and locks in moisture through air-conditioned nights.',
        whatMakesItDifferent: 'Formulated without menthol, camphor, or drying synthetic tingle agents.',
        intendedPurpose: 'Daily protective balm and overnight lip mask.',
        textureProfile: 'Plush cushion nectar with subtle sheer sheen.',
        routineFit: 'Apply whenever lips feel dry or before sleep.',
        realisticExpectations: 'Immediate supple comfort and soft sheen.',
      },
      recommendedSkinTypes: ['Normal skin', 'Dry skin', 'Combination skin', 'Sensitive skin'],
      keyBenefits: [
        { title: 'Zero Menthol Irritation', detail: 'Nourishes genuinely instead of using cooling irritants.' },
        { title: 'Long-Wear Cushion', detail: 'Meadowfoam seed oil resists slipping off quickly.' },
      ],
      ingredients: [
        { name: 'Butyrospermum Parkii (Shea) Butter', function: 'Rich Lipid Emollient', role: 'Softens flaky lip skin.', precautions: 'External lip use only.' },
        { name: 'Limnanthes Alba (Meadowfoam) Seed Oil', function: 'Long-Chain Lipid', role: 'Provides glossy cushioning without stickiness.', precautions: 'Store below 30°C.' },
      ],
      inciList: 'Ricinus Communis Seed Oil, Butyrospermum Parkii Butter, Limnanthes Alba Seed Oil, Euphorbia Cerifera Cera, Tocopherol, Rosa Damascena Flower Oil.',
      howToUse: {
        whenToUse: 'Daytime as needed and generously before sleep.',
        amount: 'Thin even layer.',
        method: 'Smooth cleanly over lips.',
        timeOfDay: 'Morning & Evening',
        routineStep: 'Lip Care',
        combineWith: 'Use over plain water-dampened lips at bedtime.',
        avoidWith: 'Discontinue if lip tingling or peeling occurs.',
      },
      cautions: {
        patchTest: 'Apply a tiny dab to the lip corner for 24 hours if sensitive to floral oils.',
        irritationWarnings: 'Keep out of reach of children.',
        sensitivities: 'Contains trace natural rose flower oil.',
        storage: 'Keep away from direct sunlight so balm does not soften.',
        shelfLife: '24 months unopened; 12 months opened.',
      },
      faqs: [
        { question: 'Is it tinted?', answer: 'It imparts a transparent soft-sheen finish suitable for all lip tones.' },
      ],
      images: [
        { url: '', alt: 'Rose Velvet Shea and Berry Lip Nectar pot', angle: 'Lip Pot', visualType: 'lip' },
      ],
      isBestSeller: false,
      isNewArrival: false,
      isFeatured: false,
      seoTitle: 'Rose Velvet Shea & Berry Lip Nectar | Glow Hera Sri Lanka',
      seoDescription: 'Nourishing shea butter and meadowfoam lip treatment balm without drying menthol.',
      variants: [
        { sku: 'GH-LIP-12', sizeLabel: '12 g', priceLkr: 2250, stockQty: 38, isDefault: true },
      ],
    },
    {
      slug: 'complete-barrier-radiance-ritual-set',
      name: 'The Complete Barrier & Glow 4-Step Ritual',
      subtitle: 'Cleanser + Serum + Barrier Cream + SPF · Demonstration Bundle',
      categorySlug: 'skincare-bundles',
      shortDescription: 'Our complete four-step daily routine pairing Velvet Cloud Cleanser, Rose Nectar Serum, Champagne Barrier Cream, and Hibiscus Sun Fluid with complimentary islandwide shipping.',
      overview: {
        whatItIs: 'A cohesive four-piece daily regimen spanning gentle cleansing, hydrating niacinamide treatment, lipid sealing, and broad-spectrum UV care.',
        whatItDoes: 'Simplifies daily skincare into four complementary steps that layer smoothly without ingredient clashes.',
        whatMakesItDifferent: 'Includes full-size formats with bundle savings and automatically qualifies for complimentary islandwide delivery.',
        intendedPurpose: 'Complete AM and PM skincare routine.',
        textureProfile: 'Foam + silky serum + whipped cream + sheer UV fluid.',
        routineFit: 'Full routine right out of the box.',
        realisticExpectations: 'Cohesive daily hydration and reliable UV protection when used consistently.',
      },
      recommendedSkinTypes: ['Normal skin', 'Dry skin', 'Combination skin', 'Sensitive skin'],
      keyBenefits: [
        { title: 'Zero Ingredient Conflicts', detail: 'Every step is formulated to layer smoothly together.' },
        { title: 'Complimentary Islandwide Delivery', detail: 'Exceeds the LKR 15,000 free shipping threshold automatically.' },
      ],
      ingredients: [
        { name: 'Full 4-Step Synergy', function: 'Amino Surfactants + 5% Niacinamide + Ceramide NP + Photostable UV Filters', role: 'Covers cleanse, hydrate, seal, and protect.', precautions: 'Patch-test each individual bottle 24 hours apart when introducing a full new routine.' },
      ],
      inciList: 'Includes full INCI lists printed on each individual full-size product box (Velvet Cloud Cleanser 120ml, Rose Nectar Serum 30ml, Champagne Barrier Cream 50ml, Hibiscus Sun Fluid 50ml).',
      howToUse: {
        whenToUse: 'AM: Cleanser -> Serum -> (Optional Cream) -> SPF. PM: Cleanser -> Serum -> Cream.',
        amount: 'Follow each individual bottle’s measured dosage.',
        method: 'Introduce one new product every 3–4 days if you have reactive skin.',
        timeOfDay: 'Morning & Evening',
        routineStep: 'Complete 4-Step Routine',
        combineWith: 'Self-contained routine.',
        avoidWith: 'No additional harsh scrubs needed during initial adjustment.',
      },
      cautions: {
        patchTest: 'Introduce one formula at a time over 10 days after patch-testing on the inner forearm.',
        irritationWarnings: 'Check individual product cautions before first use.',
        sensitivities: 'See individual bottle ingredient lists.',
        storage: 'Store all four bottles below 28°C away from direct sunlight.',
        shelfLife: '24 months unopened.',
      },
      faqs: [
        { question: 'Does this bundle qualify for free delivery in Sri Lanka?', answer: 'Yes, at LKR 16,500 it automatically qualifies for complimentary islandwide delivery.' },
      ],
      images: [
        { url: PHOTO_HERO, alt: 'Glow Hera Complete 4-Step Barrier & Glow Ritual Set', angle: 'Full Set', visualType: 'photo' },
        { url: PHOTO_SERUM, alt: 'Rose Nectar Serum included in the set', angle: 'Serum Step', visualType: 'photo' },
        { url: PHOTO_CREAM, alt: 'Champagne Barrier Cream included in the set', angle: 'Cream Step', visualType: 'photo' },
        { url: PHOTO_SUNSCREEN, alt: 'Hibiscus Sun Fluid included in the set', angle: 'SPF Step', visualType: 'photo' },
      ],
      isBestSeller: true,
      isNewArrival: true,
      isFeatured: true,
      seoTitle: 'Complete Barrier & Glow 4-Step Ritual | Glow Hera Sri Lanka',
      seoDescription: 'Full 4-step luxury skincare set with complimentary islandwide delivery across Sri Lanka.',
      variants: [
        { sku: 'GH-BND-04', sizeLabel: '4-Piece Full Set', priceLkr: 16500, originalPriceLkr: 18550, stockQty: 14, isDefault: true },
      ],
    },
  ];

  const insertedProducts: { id: number; slug: string }[] = [];
  for (const def of productDefs) {
    const [prod] = await db
      .insert(products)
      .values({
        slug: def.slug,
        name: def.name,
        subtitle: def.subtitle,
        categoryId: catMap.get(def.categorySlug) ?? null,
        shortDescription: def.shortDescription,
        overview: def.overview,
        recommendedSkinTypes: def.recommendedSkinTypes,
        keyBenefits: def.keyBenefits,
        ingredients: def.ingredients,
        inciList: def.inciList,
        howToUse: def.howToUse,
        cautions: def.cautions,
        faqs: def.faqs,
        images: def.images,
        isBestSeller: def.isBestSeller,
        isNewArrival: def.isNewArrival,
        isFeatured: def.isFeatured,
        isDemo: true,
        seoTitle: def.seoTitle,
        seoDescription: def.seoDescription,
        frequentlyBoughtIds: [],
        isActive: true,
      })
      .returning({ id: products.id, slug: products.slug });

    insertedProducts.push(prod);

    await db.insert(productVariants).values(
      def.variants.map((v) => ({
        productId: prod.id,
        sku: v.sku,
        sizeLabel: v.sizeLabel,
        priceLkr: v.priceLkr,
        originalPriceLkr: v.originalPriceLkr ?? null,
        stockQty: v.stockQty,
        lowStockThreshold: 5,
        isDefault: v.isDefault,
      })),
    );
  }

  // Link Frequently Bought Together IDs cleanly
  const idBySlug = new Map(insertedProducts.map((p) => [p.slug, p.id]));
  const pairings: Record<string, string[]> = {
    'rose-nectar-radiance-serum': ['velvet-cloud-silk-cleanser', 'champagne-ceramide-barrier-cream', 'hibiscus-veil-daily-sun-fluid'],
    'velvet-cloud-silk-cleanser': ['pearl-dew-lotus-essence-toner', 'rose-nectar-radiance-serum', 'champagne-ceramide-barrier-cream'],
    'champagne-ceramide-barrier-cream': ['rose-nectar-radiance-serum', 'hibiscus-veil-daily-sun-fluid', 'damask-rosehip-night-face-oil'],
    'hibiscus-veil-daily-sun-fluid': ['velvet-cloud-silk-cleanser', 'rose-nectar-radiance-serum', 'rose-velvet-butter-lip-nectar'],
  };
  const { eq } = await import('drizzle-orm');
  for (const [slug, pairedSlugs] of Object.entries(pairings)) {
    const prodId = idBySlug.get(slug);
    if (!prodId) continue;
    const targetIds = pairedSlugs.map((s) => idBySlug.get(s)).filter((x): x is number => typeof x === 'number');
    await db.update(products).set({ frequentlyBoughtIds: targetIds }).where(eq(products.id, prodId));
  }

  // Seed Sri Lanka Shipping Rules
  await db.insert(shippingRules).values([
    {
      zoneName: 'Colombo & Gampaha Metro',
      districts: ['Colombo', 'Gampaha'],
      feeLkr: 350,
      estimatedDays: '1–2 Business Days',
      codAvailable: true,
      isActive: true,
    },
    {
      zoneName: 'Western & Central Corridor',
      districts: ['Kalutara', 'Kandy', 'Galle', 'Matara', 'Kurunegala'],
      feeLkr: 450,
      estimatedDays: '2–3 Business Days',
      codAvailable: true,
      isActive: true,
    },
    {
      zoneName: 'Islandwide Express',
      districts: [
        'Hambantota', 'Matale', 'Nuwara Eliya', 'Ratnapura', 'Kegalle', 'Puttalam',
        'Anuradhapura', 'Polonnaruwa', 'Badulla', 'Monaragala', 'Ampara', 'Batticaloa',
        'Trincomalee', 'Jaffna', 'Kilinochchi', 'Mannar', 'Mullaitivu', 'Vavuniya',
      ],
      feeLkr: 550,
      estimatedDays: '2–4 Business Days',
      codAvailable: true,
      isActive: true,
    },
  ]);

  // Seed demonstration coupon
  await db.insert(coupons).values({
    code: 'GLOW10',
    description: 'Welcome privilege — 10% off orders above LKR 5,000',
    discountType: 'percentage',
    discountValue: 10,
    minOrderLkr: 5000,
    maxUses: 500,
    usedCount: 0,
    isActive: true,
  });

  // Seed Website Settings
  await db.insert(websiteSettings).values([
    {
      key: 'store',
      value: {
        brandName: 'Glow Hera',
        tagline: 'Thoughtful Botanical Skincare, Formulated for Tropical Radiance',
        announcementText: 'Islandwide Delivery Across Sri Lanka · Complimentary Shipping Above LKR 15,000',
        announcementEnabled: true,
        supportEmail: 'hello@glowhera.lk',
        supportPhone: '+94 77 000 0000',
        whatsappNumber: '94770000000',
        address: 'Colombo, Sri Lanka',
        instagramHandle: '@glowhera.lk',
        instagramUrl: 'https://instagram.com/',
        facebookUrl: 'https://facebook.com/',
        freeDeliveryThresholdLkr: 15000,
        heroHeadline: 'Calm, luminous skin crafted with botanical honesty.',
        heroSubheadline: 'Sri Lankan skincare anchored in transparent INCI lists, gentle tropical-climate textures, and barrier-first routines.',
        heroBannerUrl: PHOTO_HERO,
      },
    },
    {
      key: 'payment',
      value: {
        card: {
          enabled: true,
          provider: 'payhere',
          label: 'Credit / Debit Card (Visa, Mastercard, American Express)',
          supportedBrands: ['VISA', 'MASTERCARD', 'AMEX'],
          sandboxMode: true,
          merchantApprovalStatus: 'Configured via server environment variables (PAYHERE_MERCHANT_ID / PAYHERE_MERCHANT_SECRET)',
        },
        bankTransfer: {
          enabled: true,
          label: 'Direct Bank Transfer (Sri Lanka)',
          bankName: 'Commercial Bank of Ceylon PLC (Update in Admin)',
          accountHolder: 'Glow Hera (Pvt) Ltd (Update in Admin)',
          accountNumber: '0000 0000 0000 (Update in Admin)',
          branch: 'Colombo 03 — Kollupitiya',
          instructions: 'Transfer the exact LKR total using your Order Number as the payment reference and upload your bank slip below. Orders remain Payment Pending until verified by our accounts team.',
        },
        cod: {
          enabled: true,
          label: 'Cash on Delivery (Islandwide)',
          feeLkr: 0,
          maxOrderLkr: 35000,
          instructions: 'Pay in cash to the courier upon delivery anywhere in Sri Lanka.',
        },
        koko: {
          enabled: false,
          label: 'Koko — Split in 3 Instalments',
          merchantApproved: false,
          shariahComplianceVerified: false,
          shariahVerificationEvidence: '',
          shariahPolicyNotice: 'Pending written Shariah compliance confirmation from Koko or a qualified Shariah adviser. Disabled until merchant approval and compliance verification are recorded by the owner.',
          instalmentTerms: '3 monthly instalments (subject to Koko merchant approval and current provider terms).',
        },
        mintpay: {
          enabled: false,
          label: 'Mintpay — Pay in 3',
          merchantApproved: false,
          shariahComplianceVerified: false,
          shariahVerificationEvidence: '',
          shariahPolicyNotice: 'Pending written Shariah compliance confirmation from Mintpay or a qualified Shariah adviser. Disabled until merchant approval and compliance verification are recorded by the owner.',
          instalmentTerms: '3 instalments (subject to Mintpay merchant approval and current provider terms).',
        },
      },
    },
    {
      key: 'tracking',
      value: {
        metaPixelId: '',
        ga4MeasurementId: '',
        gtmId: '',
        googleSearchConsoleVerification: '',
        enableMetaCapi: false,
      },
    },
    {
      key: 'legal',
      value: {
        reviewNotice: 'DRAFT POLICY — Must be reviewed and approved by the Glow Hera business owner and a qualified Sri Lankan legal professional prior to public launch.',
        privacyPolicy: 'Glow Hera ("we", "our") collects only the personal information needed to fulfil your skincare orders, verify payments, manage customer accounts, and deliver islandwide across Sri Lanka (such as your name, email address, Sri Lankan telephone number, and delivery address). Payment card details are processed exclusively through authorised Sri Lankan payment gateways and are never stored in the Glow Hera database. You may request access, correction, or deletion of your account data at any time by contacting our support email. [Requires legal review under Sri Lanka Personal Data Protection Act No. 9 of 2022.]',
        termsAndConditions: 'By placing an order on Glow Hera, you confirm that all delivery and contact details provided are accurate. Prices are displayed in Sri Lankan Rupees (LKR). Skincare products are intended for external cosmetic use only; customers are advised to review full INCI lists and perform a 24-hour patch test prior to full application. Glow Hera reserves the right to cancel orders where stock becomes unavailable or payment verification fails. [Requires legal review.]',
        shippingPolicy: 'We deliver across all 25 districts of Sri Lanka. Orders placed before 1:00 PM on business days are typically dispatched within 1–2 business days (excluding public holidays). Orders of LKR 15,000 or more (after eligible discounts) qualify for complimentary islandwide delivery. Orders below LKR 15,000 incur the district zone fee shown at checkout. [Requires owner review of courier SLAs.]',
        refundPolicy: 'For hygiene and product safety reasons, opened or used skincare items cannot be returned unless damaged in transit, defective, or incorrectly fulfilled. Unopened, sealed items in original packaging may be requested for return within 7 days of delivery. Approved card refunds are returned via the original payment gateway; bank transfer and COD refunds are settled via Sri Lankan bank transfer within 5–7 business days. [Requires legal & Consumer Affairs Authority review.]',
        cookiePolicy: 'Essential session memory is used solely to keep your shopping bag and checkout progress functional. Optional analytics and marketing tags (Meta Pixel and Google Analytics 4) are only activated if configured by the store and expressly accepted via our cookie consent control. [Requires legal review.]',
        paymentPolicy: 'Glow Hera accepts Visa, Mastercard, and American Express through authorised Sri Lankan payment gateways, direct Sri Lankan Bank Transfer (verified manually before dispatch), and Cash on Delivery. Buy-Now-Pay-Later options (Koko and Mintpay) are individually configurable and are only enabled once merchant approval and written Shariah compliance verification have been reviewed by the business owner. Glow Hera does not advertise any payment option as Shariah-compliant or halal-certified without verified written supporting evidence.',
      },
    },
  ]);
}
