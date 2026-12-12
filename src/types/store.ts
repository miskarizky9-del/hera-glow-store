export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface ProductVariant {
  id: number;
  productId: number;
  sku: string;
  sizeLabel: string;
  priceLkr: number;
  originalPriceLkr: number | null;
  stockQty: number;
  lowStockThreshold: number;
  isDefault: boolean;
}

export interface ProductOverview {
  whatItIs: string;
  whatItDoes: string;
  whatMakesItDifferent: string;
  intendedPurpose: string;
  textureProfile: string;
  routineFit: string;
  realisticExpectations: string;
}

export interface ProductBenefit {
  title: string;
  detail: string;
}

export interface ProductIngredient {
  name: string;
  function: string;
  role: string;
  precautions: string;
}

export interface ProductHowToUse {
  whenToUse: string;
  amount: string;
  method: string;
  timeOfDay: 'Morning' | 'Evening' | 'Morning & Evening';
  routineStep: string;
  combineWith: string;
  avoidWith: string;
}

export interface ProductCautions {
  patchTest: string;
  irritationWarnings: string;
  sensitivities: string;
  storage: string;
  shelfLife: string;
}

export interface ProductFaq {
  question: string;
  answer: string;
}

export interface ProductImage {
  url: string;
  alt: string;
  angle: string;
  visualType?: 'photo' | 'serum' | 'cleanser' | 'cream' | 'sunscreen' | 'toner' | 'oil' | 'mask' | 'eye' | 'lip' | 'bundle';
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  subtitle: string;
  categoryId: number | null;
  category: Category | null;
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
  isDemo: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  frequentlyBoughtIds: number[];
  isActive: boolean;
  variants: ProductVariant[];
  reviewCount: number;
  averageRating: number | null;
}

export interface ReviewItem {
  id: number;
  reviewerName: string;
  rating: number;
  title: string;
  body: string;
  skinType: string | null;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface ShippingRule {
  id: number;
  zoneName: string;
  districts: string[];
  feeLkr: number;
  estimatedDays: string;
  codAvailable: boolean;
  isActive: boolean;
}

export interface StoreSettings {
  brandName: string;
  tagline: string;
  announcementText: string;
  announcementEnabled: boolean;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  address: string;
  instagramHandle: string;
  instagramUrl: string;
  facebookUrl: string;
  freeDeliveryThresholdLkr: number;
  heroHeadline: string;
  heroSubheadline: string;
  heroBannerUrl: string;
}

export interface PaymentSettings {
  card: {
    enabled: boolean;
    provider: string;
    label: string;
    supportedBrands: string[];
    sandboxMode: boolean;
    merchantApprovalStatus: string;
  };
  bankTransfer: {
    enabled: boolean;
    label: string;
    bankName: string;
    accountHolder: string;
    accountNumber: string;
    branch: string;
    instructions: string;
  };
  cod: {
    enabled: boolean;
    label: string;
    feeLkr: number;
    maxOrderLkr: number;
    instructions: string;
  };
  koko: {
    enabled: boolean;
    label: string;
    merchantApproved: boolean;
    shariahComplianceVerified: boolean;
    shariahVerificationEvidence: string;
    shariahPolicyNotice: string;
    instalmentTerms: string;
  };
  mintpay: {
    enabled: boolean;
    label: string;
    merchantApproved: boolean;
    shariahComplianceVerified: boolean;
    shariahVerificationEvidence: string;
    shariahPolicyNotice: string;
    instalmentTerms: string;
  };
}

export interface TrackingSettings {
  metaPixelId: string;
  ga4MeasurementId: string;
  gtmId: string;
  googleSearchConsoleVerification: string;
  enableMetaCapi: boolean;
}

export interface LegalSettings {
  reviewNotice: string;
  privacyPolicy: string;
  termsAndConditions: string;
  shippingPolicy: string;
  refundPolicy: string;
  cookiePolicy: string;
  paymentPolicy: string;
}

export interface GatewayStatus {
  payhereConfigured: boolean;
  payhereSandbox: boolean;
  kokoConfigured: boolean;
  mintpayConfigured: boolean;
}

export interface CartItem {
  productId: number;
  slug: string;
  name: string;
  variantId: number;
  sizeLabel: string;
  sku: string;
  unitPriceLkr: number;
  quantity: number;
  image: ProductImage;
  maxStock: number;
}

export interface UserSession {
  token: string;
  uid: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: 'customer' | 'admin';
  provider: 'firebase' | 'session';
}
