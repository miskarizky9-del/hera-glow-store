import crypto from 'node:crypto';
import { Router } from 'express';
import { asc, count, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  adminAccounts,
  categories,
  coupons,
  orderItems,
  orders,
  paymentTransactions,
  productVariants,
  products,
  reviews,
  shippingRules,
  stockHistory,
  users,
  websiteSettings,
  type ProductImage,
} from '../../db/schema.ts';
import {
  hashPassword,
  sanitizeText,
  signSessionToken,
  verifyPassword,
} from '../../lib/security.ts';
import { ORDER_STATUSES } from '../../lib/constants.ts';
import { requireAdmin, type AuthRequest } from '../../middleware/auth.ts';

export const adminRouter = Router();

const ALLOWED_VISUAL_TYPES = new Set<NonNullable<ProductImage['visualType']>>([
  'photo',
  'serum',
  'cleanser',
  'cream',
  'sunscreen',
  'toner',
  'oil',
  'mask',
  'eye',
  'lip',
  'bundle',
]);

function sanitizeProductImages(input: unknown, fallbackName: string): ProductImage[] | undefined {
  if (!Array.isArray(input)) return undefined;
  const cleaned = input
    .slice(0, 10)
    .map((item): ProductImage | null => {
      const rawUrl = typeof item?.url === 'string' ? item.url.trim() : '';
      const isAllowedUrl =
        rawUrl === '' ||
        rawUrl.startsWith('/src/assets/') ||
        rawUrl.startsWith('https://') ||
        /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(rawUrl);
      if (!isAllowedUrl || rawUrl.length > 2_500_000) {
        return null;
      }
      const candidateType = sanitizeText(item?.visualType || (rawUrl ? 'photo' : 'serum'), 30) as NonNullable<
        ProductImage['visualType']
      >;
      const visualType: NonNullable<ProductImage['visualType']> = ALLOWED_VISUAL_TYPES.has(candidateType)
        ? candidateType
        : rawUrl
          ? 'photo'
          : 'serum';
      return {
        url: rawUrl,
        alt: sanitizeText(item?.alt || fallbackName, 200) || fallbackName,
        angle: sanitizeText(item?.angle || 'Studio Photo', 60) || 'Studio Photo',
        visualType,
      };
    })
    .filter((x): x is ProductImage => Boolean(x));

  return cleaned;
}

adminRouter.get('/status', async (_req, res) => {
  try {
    const envPasscodeSet = Boolean(process.env['ADMIN_PASSCODE']?.trim());
    const [existing] = await db.select({ value: count() }).from(adminAccounts);
    const hasClaimedAdmin = (existing?.value ?? 0) > 0;
    res.json({
      // In production, never expose first-run admin claiming to anonymous visitors.
      // Configure ADMIN_PASSCODE in the host dashboard and use it to sign in.
      requiresBootstrap: process.env['NODE_ENV'] !== 'production' && !envPasscodeSet && !hasClaimedAdmin,
      envPasscodeActive: envPasscodeSet,
    });
  } catch (error) {
    console.error('Admin status error:', error);
    res.status(500).json({ error: 'Unable to check administrator status.' });
  }
});

adminRouter.post('/bootstrap', async (req, res) => {
  try {
    if (process.env['NODE_ENV'] === 'production') {
      res.status(403).json({ error: 'First-run admin claiming is disabled in production. Set ADMIN_PASSCODE in your hosting environment and sign in with that passcode.' });
      return;
    }
    if (process.env['ADMIN_PASSCODE']?.trim()) {
      res.status(403).json({ error: 'Admin passcode is managed via server environment variables.' });
      return;
    }

    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid administrator email is required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx.select({ value: count() }).from(adminAccounts);
      if ((existing?.value ?? 0) > 0) {
        return null;
      }
      const [created] = await tx
        .insert(adminAccounts)
        .values({
          email,
          passwordHash: hashPassword(password),
        })
        .returning();
      return created;
    });

    if (!result) {
      res.status(403).json({ error: 'Administrator account has already been claimed.' });
      return;
    }

    const token = signSessionToken({
      sub: `admin_${result.id}`,
      uid: `admin_${result.id}`,
      email: result.email,
      role: 'admin',
      name: 'Glow Hera Administrator',
    });

    res.status(201).json({
      token,
      admin: { email: result.email, role: 'admin' },
    });
  } catch (error) {
    console.error('Admin bootstrap failed:', error);
    res.status(500).json({ error: 'Could not complete administrator setup.' });
  }
});

adminRouter.post('/login', async (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPasscode = process.env['ADMIN_PASSCODE']?.trim();

    if (envPasscode && password) {
      const a = Buffer.from(password, 'utf8');
      const b = Buffer.from(envPasscode, 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        const token = signSessionToken({
          sub: 'admin_env',
          uid: 'admin_env',
          email: email || 'admin@glowhera.lk',
          role: 'admin',
          name: 'Glow Hera Administrator',
        });
        res.json({ token, admin: { email: email || 'admin@glowhera.lk', role: 'admin' } });
        return;
      }
    }

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const [account] = await db.select().from(adminAccounts).where(eq(adminAccounts.email, email)).limit(1);
    if (!account || !verifyPassword(password, account.passwordHash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const token = signSessionToken({
      sub: `admin_${account.id}`,
      uid: `admin_${account.id}`,
      email: account.email,
      role: 'admin',
      name: 'Glow Hera Administrator',
    });

    res.json({ token, admin: { email: account.email, role: 'admin' } });
  } catch (error) {
    console.error('Admin login failed:', error);
    res.status(500).json({ error: 'Administrator sign-in failed.' });
  }
});

// All routes below require verified admin role
adminRouter.use(requireAdmin);

adminRouter.get('/overview', async (_req, res) => {
  try {
    const [allOrders, allVariants, allProducts, recentHistory, allReviews, allTxns] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(productVariants).orderBy(asc(productVariants.stockQty)),
      db.select({ id: products.id, name: products.name }).from(products),
      db.select().from(stockHistory).orderBy(desc(stockHistory.createdAt)).limit(30),
      db.select().from(reviews).orderBy(desc(reviews.createdAt)),
      db.select().from(paymentTransactions).orderBy(desc(paymentTransactions.createdAt)),
    ]);

    const productMap = new Map(allProducts.map((p) => [p.id, p.name]));

    const totalOrders = allOrders.length;
    const confirmedRevenueLkr = allOrders
      .filter((o) => !['Cancelled', 'Refunded'].includes(o.orderStatus))
      .reduce((sum, o) => sum + o.totalLkr, 0);
    const pendingOrders = allOrders.filter((o) =>
      ['Pending', 'Payment Pending', 'Processing', 'Packed', 'Dispatched', 'Out for Delivery'].includes(o.orderStatus),
    ).length;
    const completedOrders = allOrders.filter((o) => o.orderStatus === 'Delivered').length;

    const lowStockVariants = allVariants
      .filter((v) => v.stockQty > 0 && v.stockQty <= v.lowStockThreshold)
      .map((v) => ({ ...v, productName: productMap.get(v.productId) ?? 'Product' }));
    const outOfStockVariants = allVariants
      .filter((v) => v.stockQty === 0)
      .map((v) => ({ ...v, productName: productMap.get(v.productId) ?? 'Product' }));

    const pendingReviewsCount = allReviews.filter((r) => r.moderationStatus === 'pending').length;
    const pendingTransfersCount = allTxns.filter((t) => t.status === 'pending_verification').length;

    res.json({
      kpis: {
        totalOrders,
        confirmedRevenueLkr,
        pendingOrders,
        completedOrders,
        lowStockCount: lowStockVariants.length,
        outOfStockCount: outOfStockVariants.length,
        pendingReviewsCount,
        pendingTransfersCount,
      },
      lowStockVariants,
      outOfStockVariants,
      recentOrders: allOrders.slice(0, 10),
      stockHistory: recentHistory,
      envSecretsConfigured: {
        payhereMerchantId: Boolean(process.env['PAYHERE_MERCHANT_ID']),
        payhereMerchantSecret: Boolean(process.env['PAYHERE_MERCHANT_SECRET']),
        payhereSandbox: process.env['PAYHERE_SANDBOX'] !== 'false',
        kokoCredentials: Boolean(process.env['KOKO_MERCHANT_ID'] && process.env['KOKO_API_KEY']),
        mintpayCredentials: Boolean(process.env['MINTPAY_MERCHANT_ID'] && process.env['MINTPAY_API_KEY']),
        metaCapiToken: Boolean(process.env['META_CAPI_ACCESS_TOKEN']),
        adminPasscodeEnv: Boolean(process.env['ADMIN_PASSCODE']),
      },
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Failed to load dashboard overview.' });
  }
});

// Categories CRUD
adminRouter.get('/categories', async (_req, res) => {
  const rows = await db.select().from(categories).orderBy(asc(categories.displayOrder), asc(categories.id));
  res.json({ categories: rows });
});

adminRouter.post('/categories', async (req, res) => {
  try {
    const name = sanitizeText(req.body?.name, 80);
    const slug = sanitizeText(req.body?.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), 80);
    const description = sanitizeText(req.body?.description, 300);
    const displayOrder = Number(req.body?.displayOrder ?? 0);

    if (!name || !slug) {
      res.status(400).json({ error: 'Category name and slug are required.' });
      return;
    }

    const [created] = await db
      .insert(categories)
      .values({ name, slug, description: description || null, displayOrder, isActive: true })
      .returning();
    res.status(201).json({ category: created });
  } catch (error) {
    console.error('Create category failed:', error);
    res.status(400).json({ error: 'Category slug must be unique.' });
  }
});

adminRouter.put('/categories/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = sanitizeText(req.body?.name, 80);
    const description = sanitizeText(req.body?.description, 300);
    const displayOrder = Number(req.body?.displayOrder ?? 0);
    const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true;

    const [updated] = await db
      .update(categories)
      .set({ name, description: description || null, displayOrder, isActive })
      .where(eq(categories.id, id))
      .returning();
    res.json({ category: updated });
  } catch (error) {
    console.error('Update category failed:', error);
    res.status(400).json({ error: 'Could not update category.' });
  }
});

adminRouter.delete('/categories/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(categories).where(eq(categories.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete category failed:', error);
    res.status(400).json({ error: 'Could not delete category.' });
  }
});

// Products CRUD
adminRouter.get('/products', async (_req, res) => {
  const [allProds, allVars, allCats] = await Promise.all([
    db.select().from(products).orderBy(asc(products.id)),
    db.select().from(productVariants).orderBy(asc(productVariants.id)),
    db.select().from(categories),
  ]);
  const varsByProd = new Map<number, typeof allVars>();
  for (const v of allVars) {
    const arr = varsByProd.get(v.productId) ?? [];
    arr.push(v);
    varsByProd.set(v.productId, arr);
  }
  const catMap = new Map(allCats.map((c) => [c.id, c]));
  res.json({
    products: allProds.map((p) => ({
      ...p,
      category: p.categoryId ? catMap.get(p.categoryId) ?? null : null,
      variants: varsByProd.get(p.id) ?? [],
    })),
  });
});

adminRouter.post('/products', async (req, res) => {
  try {
    const body = req.body;
    const name = sanitizeText(body?.name, 160);
    const slug = sanitizeText(body?.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), 160);
    if (!name || !slug) {
      res.status(400).json({ error: 'Product name and slug are required.' });
      return;
    }

    const created = await db.transaction(async (tx) => {
      const [prod] = await tx
        .insert(products)
        .values({
          slug,
          name,
          subtitle: sanitizeText(body?.subtitle || 'Botanical Skincare Formulation', 200),
          categoryId: body?.categoryId ? Number(body.categoryId) : null,
          shortDescription: sanitizeText(body?.shortDescription || name, 500),
          overview: body?.overview ?? {
            whatItIs: sanitizeText(body?.shortDescription || name, 400),
            whatItDoes: 'Supports daily skin hydration and comfort.',
            whatMakesItDifferent: 'Balanced formulation calibrated for tropical weather.',
            intendedPurpose: 'Daily external cosmetic care.',
            textureProfile: 'Lightweight silky texture.',
            routineFit: 'Daily skincare routine.',
            realisticExpectations: 'Supports consistent surface hydration with regular use.',
          },
          recommendedSkinTypes: Array.isArray(body?.recommendedSkinTypes) ? body.recommendedSkinTypes : ['Normal skin'],
          keyBenefits: Array.isArray(body?.keyBenefits) ? body.keyBenefits : [],
          ingredients: Array.isArray(body?.ingredients) ? body.ingredients : [],
          inciList: sanitizeText(body?.inciList || 'Aqua, Glycerin', 2000),
          howToUse: body?.howToUse ?? {
            whenToUse: 'Morning and evening.',
            amount: 'Measured amount.',
            method: 'Apply gently to clean skin.',
            timeOfDay: 'Morning & Evening',
            routineStep: 'Daily Care',
            combineWith: 'Gentle cleanser and sunscreen.',
            avoidWith: 'Avoid direct eye contact.',
          },
          cautions: body?.cautions ?? {
            patchTest: 'Perform a 24-hour inner forearm patch test prior to first use.',
            irritationWarnings: 'For external use only. Discontinue if persistent irritation occurs.',
            sensitivities: 'Review full INCI list before use.',
            storage: 'Store below 28°C away from direct sunlight.',
            shelfLife: '24 months unopened.',
          },
          faqs: Array.isArray(body?.faqs) ? body.faqs : [],
          images: ((): ProductImage[] => {
            const sanitized = sanitizeProductImages(body?.images, name);
            return sanitized && sanitized.length > 0
              ? sanitized
              : [{ url: '', alt: name, angle: 'Studio Bottle', visualType: 'serum' }];
          })(),
          isBestSeller: Boolean(body?.isBestSeller),
          isNewArrival: Boolean(body?.isNewArrival),
          isFeatured: Boolean(body?.isFeatured),
          isDemo: Boolean(body?.isDemo ?? false),
          seoTitle: sanitizeText(body?.seoTitle || `${name} | HERA GLOW Sri Lanka`, 160),
          seoDescription: sanitizeText(body?.seoDescription || body?.shortDescription || name, 300),
          frequentlyBoughtIds: Array.isArray(body?.frequentlyBoughtIds) ? body.frequentlyBoughtIds : [],
          isActive: body?.isActive !== undefined ? Boolean(body.isActive) : true,
        })
        .returning();

      const variantsInput = Array.isArray(body?.variants) && body.variants.length > 0
        ? body.variants
        : [{ sku: `GH-${prod.id}-DEF`, sizeLabel: 'Standard', priceLkr: 3500, stockQty: 10, isDefault: true }];

      const insertedVars = await tx
        .insert(productVariants)
        .values(
          variantsInput.map((v: { sku?: string; sizeLabel?: string; priceLkr?: number; originalPriceLkr?: number | null; stockQty?: number; lowStockThreshold?: number; isDefault?: boolean }, idx: number) => ({
            productId: prod.id,
            sku: sanitizeText(v.sku || `GH-${prod.id}-${idx + 1}`, 40),
            sizeLabel: sanitizeText(v.sizeLabel || 'Standard', 40),
            priceLkr: Math.max(100, Number(v.priceLkr ?? 3500)),
            originalPriceLkr: v.originalPriceLkr ? Number(v.originalPriceLkr) : null,
            stockQty: Math.max(0, Number(v.stockQty ?? 0)),
            lowStockThreshold: Math.max(1, Number(v.lowStockThreshold ?? 5)),
            isDefault: idx === 0 ? true : Boolean(v.isDefault),
          })),
        )
        .returning();

      return { ...prod, variants: insertedVars };
    });

    res.status(201).json({ product: created });
  } catch (error) {
    console.error('Create product failed:', error);
    res.status(400).json({ error: 'Could not create product. Ensure slug and variant SKUs are unique.' });
  }
});

adminRouter.put('/products/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const body = req.body;
    const updated = await db.transaction(async (tx) => {
      const [prod] = await tx
        .update(products)
        .set({
          name: sanitizeText(body?.name, 160),
          subtitle: sanitizeText(body?.subtitle, 200),
          categoryId: body?.categoryId ? Number(body.categoryId) : null,
          shortDescription: sanitizeText(body?.shortDescription, 500),
          overview: body?.overview,
          recommendedSkinTypes: body?.recommendedSkinTypes,
          keyBenefits: body?.keyBenefits,
          ingredients: body?.ingredients,
          inciList: body?.inciList,
          howToUse: body?.howToUse,
          cautions: body?.cautions,
          faqs: body?.faqs,
          images: (() => {
            const sanitized = sanitizeProductImages(
              body?.images,
              sanitizeText(body?.name, 160) || 'HERA GLOW Product',
            );
            if (!sanitized) return undefined;
            return sanitized.length > 0
              ? sanitized
              : [{ url: '', alt: sanitizeText(body?.name, 160) || 'HERA GLOW Product', angle: 'Studio Bottle', visualType: 'serum' as const }];
          })(),
          isBestSeller: Boolean(body?.isBestSeller),
          isNewArrival: Boolean(body?.isNewArrival),
          isFeatured: Boolean(body?.isFeatured),
          isDemo: Boolean(body?.isDemo),
          seoTitle: sanitizeText(body?.seoTitle, 160),
          seoDescription: sanitizeText(body?.seoDescription, 300),
          isActive: body?.isActive !== undefined ? Boolean(body.isActive) : true,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning();

      if (Array.isArray(body?.variants)) {
        for (const v of body.variants) {
          if (v.id) {
            await tx
              .update(productVariants)
              .set({
                sizeLabel: sanitizeText(v.sizeLabel, 40),
                priceLkr: Math.max(100, Number(v.priceLkr)),
                originalPriceLkr: v.originalPriceLkr ? Number(v.originalPriceLkr) : null,
                stockQty: Math.max(0, Number(v.stockQty)),
                lowStockThreshold: Math.max(1, Number(v.lowStockThreshold ?? 5)),
              })
              .where(eq(productVariants.id, Number(v.id)));
          } else {
            await tx.insert(productVariants).values({
              productId: id,
              sku: sanitizeText(v.sku || `GH-${id}-${Date.now().toString(36).slice(-4)}`, 40),
              sizeLabel: sanitizeText(v.sizeLabel || 'Standard', 40),
              priceLkr: Math.max(100, Number(v.priceLkr ?? 3500)),
              originalPriceLkr: v.originalPriceLkr ? Number(v.originalPriceLkr) : null,
              stockQty: Math.max(0, Number(v.stockQty ?? 0)),
              lowStockThreshold: Math.max(1, Number(v.lowStockThreshold ?? 5)),
              isDefault: false,
            });
          }
        }
      }

      const freshVariants = await tx.select().from(productVariants).where(eq(productVariants.productId, id));
      return { ...prod, variants: freshVariants };
    });

    res.json({ product: updated });
  } catch (error) {
    console.error('Update product failed:', error);
    res.status(400).json({ error: 'Could not update product.' });
  }
});

adminRouter.delete('/products/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(products).where(eq(products.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete product failed:', error);
    res.status(400).json({ error: 'Could not delete product.' });
  }
});

// Inventory Stock Adjustment
adminRouter.post('/inventory/adjust', async (req: AuthRequest, res) => {
  try {
    const variantId = Number(req.body?.variantId);
    const newQty = Number(req.body?.newQty);
    const reason = sanitizeText(req.body?.reason || 'Manual stock adjustment', 120);

    if (!Number.isInteger(variantId) || !Number.isInteger(newQty) || newQty < 0) {
      res.status(400).json({ error: 'Valid variant ID and non-negative quantity required.' });
      return;
    }

    const updated = await db.transaction(async (tx) => {
      const [variant] = await tx.select().from(productVariants).where(eq(productVariants.id, variantId)).limit(1);
      if (!variant) throw new Error('Variant not found.');
      const [product] = await tx.select().from(products).where(eq(products.id, variant.productId)).limit(1);

      const previousQty = variant.stockQty;
      const delta = newQty - previousQty;

      await tx.update(productVariants).set({ stockQty: newQty }).where(eq(productVariants.id, variantId));
      await tx.insert(stockHistory).values({
        variantId,
        productName: product?.name ?? 'Product',
        variantLabel: variant.sizeLabel,
        delta,
        previousQty,
        newQty,
        reason,
        actorEmail: req.principal?.email ?? 'admin',
      });

      return { variantId, previousQty, newQty, delta };
    });

    res.json(updated);
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Stock update failed.' });
  }
});

// Orders Management
adminRouter.get('/orders', async (_req, res) => {
  const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
  const enriched = await Promise.all(
    allOrders.map(async (order) => {
      const [items, txns] = await Promise.all([
        db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
        db.select().from(paymentTransactions).where(eq(paymentTransactions.orderId, order.id)),
      ]);
      return { ...order, items, transactions: txns };
    }),
  );
  res.json({ orders: enriched });
});

adminRouter.patch('/orders/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const orderStatus = sanitizeText(req.body?.orderStatus, 40);
    const paymentStatus = sanitizeText(req.body?.paymentStatus, 40);
    const trackingReference = sanitizeText(req.body?.trackingReference, 80);
    const courierName = sanitizeText(req.body?.courierName, 80);

    if (orderStatus && !ORDER_STATUSES.includes(orderStatus as (typeof ORDER_STATUSES)[number])) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(orders).where(eq(orders.id, id)).limit(1);
      if (!existing) throw new Error('Order not found.');

      const wasTerminalCancel = ['Cancelled', 'Refunded'].includes(existing.orderStatus);
      const becomingCancel = ['Cancelled', 'Refunded'].includes(orderStatus);

      if (!wasTerminalCancel && becomingCancel) {
        const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
        for (const item of items) {
          if (!item.variantId) continue;
          const [variant] = await tx.select().from(productVariants).where(eq(productVariants.id, item.variantId)).limit(1);
          if (variant) {
            const nextQty = variant.stockQty + item.quantity;
            await tx.update(productVariants).set({ stockQty: nextQty }).where(eq(productVariants.id, variant.id));
            await tx.insert(stockHistory).values({
              variantId: variant.id,
              productName: item.productName,
              variantLabel: item.variantLabel,
              delta: item.quantity,
              previousQty: variant.stockQty,
              newQty: nextQty,
              reason: `Stock restored on order ${orderStatus}`,
              actorEmail: req.principal?.email ?? 'admin',
            });
          }
        }
      }

      const [saved] = await tx
        .update(orders)
        .set({
          orderStatus: orderStatus || existing.orderStatus,
          paymentStatus: paymentStatus || existing.paymentStatus,
          trackingReference: trackingReference || existing.trackingReference,
          courierName: courierName || existing.courierName,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, id))
        .returning();

      return saved;
    });

    res.json({ order: updated });
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Order update failed.' });
  }
});

// Bank Transfer & Transaction Reviews / Refunds
adminRouter.get('/transactions', async (_req, res) => {
  const rows = await db.select().from(paymentTransactions).orderBy(desc(paymentTransactions.createdAt));
  res.json({ transactions: rows });
});

adminRouter.post('/transactions/:id/review', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const decision = sanitizeText(req.body?.decision, 20) as 'approve' | 'reject';
    const reviewNote = sanitizeText(req.body?.reviewNote, 300);

    if (!['approve', 'reject'].includes(decision)) {
      res.status(400).json({ error: 'Decision must be approve or reject.' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [txn] = await tx.select().from(paymentTransactions).where(eq(paymentTransactions.id, id)).limit(1);
      if (!txn) throw new Error('Transaction not found.');

      const nextTxnStatus = decision === 'approve' ? 'succeeded' : 'failed';
      const nextPaymentStatus = decision === 'approve' ? 'paid' : 'failed';
      const nextOrderStatus = decision === 'approve' ? 'Payment Confirmed' : 'Payment Pending';

      await tx
        .update(paymentTransactions)
        .set({
          status: nextTxnStatus,
          reviewedBy: req.principal?.email ?? 'admin',
          reviewNote: reviewNote || null,
          updatedAt: new Date(),
        })
        .where(eq(paymentTransactions.id, id));

      await tx
        .update(orders)
        .set({
          paymentStatus: nextPaymentStatus,
          orderStatus: nextOrderStatus,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, txn.orderId));

      return { id, status: nextTxnStatus };
    });

    res.json(result);
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Review failed.' });
  }
});

adminRouter.post('/transactions/:id/refund', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const reviewNote = sanitizeText(req.body?.reviewNote || 'Refund recorded by administrator', 300);

    await db.transaction(async (tx) => {
      const [txn] = await tx.select().from(paymentTransactions).where(eq(paymentTransactions.id, id)).limit(1);
      if (!txn) throw new Error('Transaction not found.');

      await tx
        .update(paymentTransactions)
        .set({
          status: 'refunded',
          reviewedBy: req.principal?.email ?? 'admin',
          reviewNote,
          updatedAt: new Date(),
        })
        .where(eq(paymentTransactions.id, id));

      await tx
        .update(orders)
        .set({
          paymentStatus: 'refunded',
          orderStatus: 'Refunded',
          updatedAt: new Date(),
        })
        .where(eq(orders.id, txn.orderId));
    });

    res.json({ refunded: true });
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Refund recording failed.' });
  }
});

// Reviews Moderation
adminRouter.get('/reviews', async (_req, res) => {
  const [allReviews, allProds] = await Promise.all([
    db.select().from(reviews).orderBy(desc(reviews.createdAt)),
    db.select({ id: products.id, name: products.name }).from(products),
  ]);
  const prodMap = new Map(allProds.map((p) => [p.id, p.name]));
  res.json({
    reviews: allReviews.map((r) => ({ ...r, productName: prodMap.get(r.productId) ?? 'Product' })),
  });
});

adminRouter.patch('/reviews/:id', async (req, res) => {
  const id = Number(req.params.id);
  const moderationStatus = sanitizeText(req.body?.moderationStatus, 20);
  if (!['pending', 'approved', 'rejected'].includes(moderationStatus)) {
    res.status(400).json({ error: 'Invalid moderation status.' });
    return;
  }
  const [updated] = await db
    .update(reviews)
    .set({ moderationStatus })
    .where(eq(reviews.id, id))
    .returning();
  res.json({ review: updated });
});

// Customers List
adminRouter.get('/customers', async (_req, res) => {
  const [allUsers, allOrders] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        phone: users.phone,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt)),
    db.select().from(orders),
  ]);

  const enriched = allUsers.map((u) => {
    const userOrders = allOrders.filter((o) => o.userId === u.id || o.customerEmail.toLowerCase() === u.email.toLowerCase());
    const totalSpentLkr = userOrders
      .filter((o) => !['Cancelled', 'Refunded'].includes(o.orderStatus))
      .reduce((acc, o) => acc + o.totalLkr, 0);
    return {
      ...u,
      orderCount: userOrders.length,
      totalSpentLkr,
    };
  });

  res.json({ customers: enriched });
});

// Coupons CRUD
adminRouter.get('/coupons', async (_req, res) => {
  const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
  res.json({ coupons: rows });
});

adminRouter.post('/coupons', async (req, res) => {
  try {
    const code = sanitizeText(req.body?.code, 40).toUpperCase();
    const description = sanitizeText(req.body?.description, 200);
    const discountType = req.body?.discountType === 'fixed_lkr' ? 'fixed_lkr' : 'percentage';
    const discountValue = Math.max(1, Number(req.body?.discountValue ?? 10));
    const minOrderLkr = Math.max(0, Number(req.body?.minOrderLkr ?? 0));

    if (!code) {
      res.status(400).json({ error: 'Coupon code is required.' });
      return;
    }

    const [created] = await db
      .insert(coupons)
      .values({ code, description, discountType, discountValue, minOrderLkr, isActive: true })
      .returning();
    res.status(201).json({ coupon: created });
  } catch {
    res.status(400).json({ error: 'Coupon code must be unique.' });
  }
});

adminRouter.delete('/coupons/:id', async (req, res) => {
  await db.delete(coupons).where(eq(coupons.id, Number(req.params.id)));
  res.json({ deleted: true });
});

// Shipping Rules CRUD
adminRouter.get('/shipping-rules', async (_req, res) => {
  const rows = await db.select().from(shippingRules).orderBy(asc(shippingRules.id));
  res.json({ shippingRules: rows });
});

adminRouter.put('/shipping-rules/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const zoneName = sanitizeText(req.body?.zoneName, 80);
    const feeLkr = Math.max(0, Number(req.body?.feeLkr ?? 0));
    const estimatedDays = sanitizeText(req.body?.estimatedDays, 60);
    const codAvailable = Boolean(req.body?.codAvailable);
    const isActive = Boolean(req.body?.isActive);
    const districts = Array.isArray(req.body?.districts) ? req.body.districts : undefined;

    const [updated] = await db
      .update(shippingRules)
      .set({
        zoneName,
        feeLkr,
        estimatedDays,
        codAvailable,
        isActive,
        ...(districts ? { districts } : {}),
      })
      .where(eq(shippingRules.id, id))
      .returning();
    res.json({ shippingRule: updated });
  } catch {
    res.status(400).json({ error: 'Failed to update shipping rule.' });
  }
});

// Website Settings
adminRouter.put('/settings/:key', async (req, res) => {
  try {
    const key = sanitizeText(req.params.key, 40);
    if (!['store', 'payment', 'tracking', 'legal'].includes(key)) {
      res.status(400).json({ error: 'Invalid settings key.' });
      return;
    }
    const value = req.body?.value;
    if (!value || typeof value !== 'object') {
      res.status(400).json({ error: 'Settings payload object is required.' });
      return;
    }

    const [saved] = await db
      .insert(websiteSettings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: websiteSettings.key,
        set: { value, updatedAt: new Date() },
      })
      .returning();

    res.json({ setting: saved });
  } catch (error) {
    console.error('Update settings failed:', error);
    res.status(500).json({ error: 'Failed to update settings.' });
  }
});

// PostgreSQL JSON Backup Export (excludes password hashes and raw base64 receipt blobs)
adminRouter.get('/backup', async (_req, res) => {
  try {
    const [
      allCategories,
      allProducts,
      allVariants,
      allOrders,
      allOrderItems,
      allTxns,
      allCoupons,
      allShippingRules,
      allReviews,
      allStockHistory,
      allSettings,
      allUsers,
    ] = await Promise.all([
      db.select().from(categories).orderBy(asc(categories.id)),
      db.select().from(products).orderBy(asc(products.id)),
      db.select().from(productVariants).orderBy(asc(productVariants.id)),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(orderItems).orderBy(asc(orderItems.id)),
      db.select().from(paymentTransactions).orderBy(desc(paymentTransactions.createdAt)),
      db.select().from(coupons).orderBy(asc(coupons.id)),
      db.select().from(shippingRules).orderBy(asc(shippingRules.id)),
      db.select().from(reviews).orderBy(desc(reviews.createdAt)),
      db.select().from(stockHistory).orderBy(desc(stockHistory.createdAt)),
      db.select().from(websiteSettings).orderBy(asc(websiteSettings.key)),
      db
        .select({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(asc(users.id)),
    ]);

    const dateStr = new Date().toISOString().slice(0, 10);
    const snapshot = {
      exportedAt: new Date().toISOString(),
      service: 'glow-hera-postgresql-backup',
      counts: {
        categories: allCategories.length,
        products: allProducts.length,
        productVariants: allVariants.length,
        orders: allOrders.length,
        orderItems: allOrderItems.length,
        paymentTransactions: allTxns.length,
        coupons: allCoupons.length,
        shippingRules: allShippingRules.length,
        reviews: allReviews.length,
        users: allUsers.length,
      },
      data: {
        categories: allCategories,
        products: allProducts,
        productVariants: allVariants,
        orders: allOrders,
        orderItems: allOrderItems,
        paymentTransactions: allTxns.map(({ receiptImageData, ...rest }) => ({
          ...rest,
          hasReceiptImage: Boolean(receiptImageData),
        })),
        coupons: allCoupons,
        shippingRules: allShippingRules,
        reviews: allReviews,
        stockHistory: allStockHistory,
        websiteSettings: allSettings,
        users: allUsers,
      },
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="glow-hera-backup-${dateStr}.json"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(JSON.stringify(snapshot, null, 2));
  } catch (error) {
    console.error('Database backup export failed:', error);
    res.status(500).json({ error: 'Unable to generate database backup.' });
  }
});
