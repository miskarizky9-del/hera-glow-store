import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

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

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name'),
  phone: text('phone'),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('customer'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const addresses = pgTable('addresses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull().default('Home'),
  recipientName: text('recipient_name').notNull(),
  phone: text('phone').notNull(),
  addressLine1: text('address_line_1').notNull(),
  addressLine2: text('address_line_2'),
  city: text('city').notNull(),
  district: text('district').notNull(),
  postalCode: text('postal_code'),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  displayOrder: integer('display_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  subtitle: text('subtitle').notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'set null' }),
  shortDescription: text('short_description').notNull(),
  overview: jsonb('overview').$type<ProductOverview>().notNull(),
  recommendedSkinTypes: jsonb('recommended_skin_types').$type<string[]>().notNull(),
  keyBenefits: jsonb('key_benefits').$type<ProductBenefit[]>().notNull(),
  ingredients: jsonb('ingredients').$type<ProductIngredient[]>().notNull(),
  inciList: text('inci_list').notNull(),
  howToUse: jsonb('how_to_use').$type<ProductHowToUse>().notNull(),
  cautions: jsonb('cautions').$type<ProductCautions>().notNull(),
  faqs: jsonb('faqs').$type<ProductFaq[]>().notNull(),
  images: jsonb('images').$type<ProductImage[]>().notNull(),
  isBestSeller: boolean('is_best_seller').notNull().default(false),
  isNewArrival: boolean('is_new_arrival').notNull().default(false),
  isFeatured: boolean('is_featured').notNull().default(false),
  isDemo: boolean('is_demo').notNull().default(true),
  seoTitle: text('seo_title'),
  seoDescription: text('seo_description'),
  frequentlyBoughtIds: jsonb('frequently_bought_ids').$type<number[]>().notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const productVariants = pgTable('product_variants', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  sku: text('sku').notNull().unique(),
  sizeLabel: text('size_label').notNull(),
  priceLkr: integer('price_lkr').notNull(),
  originalPriceLkr: integer('original_price_lkr'),
  stockQty: integer('stock_qty').notNull().default(0),
  lowStockThreshold: integer('low_stock_threshold').notNull().default(5),
  isDefault: boolean('is_default').notNull().default(false),
});

export const stockHistory = pgTable('stock_history', {
  id: serial('id').primaryKey(),
  variantId: integer('variant_id')
    .references(() => productVariants.id, { onDelete: 'cascade' })
    .notNull(),
  productName: text('product_name').notNull(),
  variantLabel: text('variant_label').notNull(),
  delta: integer('delta').notNull(),
  previousQty: integer('previous_qty').notNull(),
  newQty: integer('new_qty').notNull(),
  reason: text('reason').notNull(),
  actorEmail: text('actor_email'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const wishlistItems = pgTable('wishlist_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'set null' }),
  reviewerName: text('reviewer_name').notNull(),
  reviewerEmail: text('reviewer_email'),
  rating: integer('rating').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  skinType: text('skin_type'),
  isVerifiedPurchase: boolean('is_verified_purchase').notNull().default(false),
  orderNumber: text('order_number'),
  moderationStatus: text('moderation_status').notNull().default('pending'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description'),
  discountType: text('discount_type').notNull(),
  discountValue: integer('discount_value').notNull(),
  minOrderLkr: integer('min_order_lkr').notNull().default(0),
  maxUses: integer('max_uses'),
  usedCount: integer('used_count').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const shippingRules = pgTable('shipping_rules', {
  id: serial('id').primaryKey(),
  zoneName: text('zone_name').notNull(),
  districts: jsonb('districts').$type<string[]>().notNull(),
  feeLkr: integer('fee_lkr').notNull(),
  estimatedDays: text('estimated_days').notNull(),
  codAvailable: boolean('cod_available').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  customerPhone: text('customer_phone').notNull(),
  deliveryAddress: text('delivery_address').notNull(),
  district: text('district').notNull(),
  city: text('city').notNull(),
  postalCode: text('postal_code'),
  deliveryInstructions: text('delivery_instructions'),
  subtotalLkr: integer('subtotal_lkr').notNull(),
  discountLkr: integer('discount_lkr').notNull().default(0),
  couponCode: text('coupon_code'),
  shippingFeeLkr: integer('shipping_fee_lkr').notNull(),
  totalLkr: integer('total_lkr').notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentStatus: text('payment_status').notNull().default('pending'),
  orderStatus: text('order_status').notNull().default('Pending'),
  trackingReference: text('tracking_reference'),
  courierName: text('courier_name'),
  metaEventSent: boolean('meta_event_sent').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'set null' }),
  variantId: integer('variant_id')
    .references(() => productVariants.id, { onDelete: 'set null' }),
  productName: text('product_name').notNull(),
  variantLabel: text('variant_label').notNull(),
  sku: text('sku').notNull(),
  unitPriceLkr: integer('unit_price_lkr').notNull(),
  quantity: integer('quantity').notNull(),
  lineTotalLkr: integer('line_total_lkr').notNull(),
});

export const paymentTransactions = pgTable('payment_transactions', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  orderNumber: text('order_number').notNull(),
  provider: text('provider').notNull(),
  transactionRef: text('transaction_ref').notNull().unique(),
  gatewayPaymentId: text('gateway_payment_id'),
  amountLkr: integer('amount_lkr').notNull(),
  currency: text('currency').notNull().default('LKR'),
  status: text('status').notNull(),
  cardBrand: text('card_brand'),
  transferReference: text('transfer_reference'),
  receiptImageData: text('receipt_image_data'),
  receiptMimeType: text('receipt_mime_type'),
  reviewedBy: text('reviewed_by'),
  reviewNote: text('review_note'),
  rawPayloadSummary: text('raw_payload_summary'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const websiteSettings = pgTable('website_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const adminAccounts = pgTable('admin_accounts', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});
