import { Router } from 'express';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { ensureSeeded } from '../../db/seed.ts';
import {
  categories,
  coupons,
  newsletterSubscribers,
  orders,
  productVariants,
  products,
  reviews,
  shippingRules,
  websiteSettings,
} from '../../db/schema.ts';
import { optionalAuth, type AuthRequest } from '../../middleware/auth.ts';
import { sanitizeText } from '../../lib/security.ts';

export const storeRouter = Router();

storeRouter.get('/bootstrap', async (_req, res) => {
  try {
    await ensureSeeded();

    const [
      allCategories,
      allProducts,
      allVariants,
      approvedReviews,
      allShippingRules,
      allSettings,
    ] = await Promise.all([
      db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.displayOrder), asc(categories.id)),
      db.select().from(products).where(eq(products.isActive, true)).orderBy(asc(products.id)),
      db.select().from(productVariants).orderBy(asc(productVariants.id)),
      db.select().from(reviews).where(eq(reviews.moderationStatus, 'approved')).orderBy(desc(reviews.createdAt)),
      db.select().from(shippingRules).where(eq(shippingRules.isActive, true)).orderBy(asc(shippingRules.id)),
      db.select().from(websiteSettings),
    ]);

    const variantsByProduct = new Map<number, typeof allVariants>();
    for (const v of allVariants) {
      const list = variantsByProduct.get(v.productId) ?? [];
      list.push(v);
      variantsByProduct.set(v.productId, list);
    }

    const reviewsByProduct = new Map<number, typeof approvedReviews>();
    for (const r of approvedReviews) {
      const list = reviewsByProduct.get(r.productId) ?? [];
      list.push(r);
      reviewsByProduct.set(r.productId, list);
    }

    const categoryMap = new Map(allCategories.map((c) => [c.id, c]));

    const enrichedProducts = allProducts.map((p) => {
      const pVariants = variantsByProduct.get(p.id) ?? [];
      const pReviews = reviewsByProduct.get(p.id) ?? [];
      const reviewCount = pReviews.length;
      const avgRating =
        reviewCount > 0
          ? Number((pReviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount).toFixed(1))
          : null;

      return {
        ...p,
        category: p.categoryId ? categoryMap.get(p.categoryId) ?? null : null,
        variants: pVariants,
        reviewCount,
        averageRating: avgRating,
      };
    });

    const settingsMap: Record<string, unknown> = {};
    for (const row of allSettings) {
      settingsMap[row.key] = row.value;
    }

    // Attach non-sensitive server gateway configuration status flags
    const gatewayStatus = {
      payhereConfigured: Boolean(process.env['PAYHERE_MERCHANT_ID'] && process.env['PAYHERE_MERCHANT_SECRET']),
      payhereSandbox: process.env['PAYHERE_SANDBOX'] !== 'false',
      kokoConfigured: Boolean(process.env['KOKO_MERCHANT_ID'] && process.env['KOKO_API_KEY']),
      mintpayConfigured: Boolean(process.env['MINTPAY_MERCHANT_ID'] && process.env['MINTPAY_API_KEY']),
    };

    res.json({
      categories: allCategories,
      products: enrichedProducts,
      shippingRules: allShippingRules,
      settings: settingsMap,
      gatewayStatus,
    });
  } catch (error) {
    console.error('Failed to bootstrap store:', error);
    res.status(500).json({ error: 'Unable to load store catalogue. Please try again.' });
  }
});

storeRouter.get('/products/:slug', async (req, res) => {
  try {
    await ensureSeeded();
    const slug = sanitizeText(req.params.slug, 150);
    const [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.isActive, true)))
      .limit(1);

    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const [variants, productReviews] = await Promise.all([
      db.select().from(productVariants).where(eq(productVariants.productId, product.id)).orderBy(asc(productVariants.id)),
      db
        .select({
          id: reviews.id,
          reviewerName: reviews.reviewerName,
          rating: reviews.rating,
          title: reviews.title,
          body: reviews.body,
          skinType: reviews.skinType,
          isVerifiedPurchase: reviews.isVerifiedPurchase,
          createdAt: reviews.createdAt,
        })
        .from(reviews)
        .where(and(eq(reviews.productId, product.id), eq(reviews.moderationStatus, 'approved')))
        .orderBy(desc(reviews.createdAt)),
    ]);

    res.json({
      product,
      variants,
      reviews: productReviews,
    });
  } catch (error) {
    console.error('Failed to load product detail:', error);
    res.status(500).json({ error: 'Failed to load product details.' });
  }
});

storeRouter.post('/reviews', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.body?.productId);
    const rating = Number(req.body?.rating);
    const reviewerName = sanitizeText(req.body?.reviewerName, 80);
    const reviewerEmail = sanitizeText(req.body?.reviewerEmail || req.principal?.email, 120).toLowerCase();
    const title = sanitizeText(req.body?.title, 120);
    const body = sanitizeText(req.body?.body, 1500);
    const skinType = sanitizeText(req.body?.skinType, 60);
    const orderNumber = sanitizeText(req.body?.orderNumber, 40).toUpperCase();

    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Valid product ID is required.' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      return;
    }
    if (!reviewerName || !title || !body) {
      res.status(400).json({ error: 'Name, review title, and review message are required.' });
      return;
    }

    let isVerifiedPurchase = false;
    if (orderNumber && reviewerEmail) {
      const matchedOrder = await db
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.orderNumber, orderNumber), eq(orders.customerEmail, reviewerEmail)))
        .limit(1);
      if (matchedOrder[0]) {
        isVerifiedPurchase = true;
      }
    }

    const [created] = await db
      .insert(reviews)
      .values({
        productId,
        userId: req.principal?.userId ?? null,
        reviewerName,
        reviewerEmail: reviewerEmail || null,
        rating,
        title,
        body,
        skinType: skinType || null,
        isVerifiedPurchase,
        orderNumber: orderNumber || null,
        moderationStatus: 'pending',
      })
      .returning();

    res.status(201).json({
      message: 'Thank you. Your review has been submitted for verification and moderation.',
      reviewId: created.id,
      isVerifiedPurchase,
    });
  } catch (error) {
    console.error('Review submission failed:', error);
    res.status(500).json({ error: 'Could not submit review.' });
  }
});

storeRouter.post('/coupons/validate', async (req, res) => {
  try {
    const code = sanitizeText(req.body?.code, 40).toUpperCase();
    const subtotalLkr = Number(req.body?.subtotalLkr ?? 0);
    if (!code) {
      res.status(400).json({ error: 'Enter a promo code.' });
      return;
    }

    const [coupon] = await db.select().from(coupons).where(eq(coupons.code, code)).limit(1);
    if (!coupon || !coupon.isActive) {
      res.status(404).json({ error: 'Promo code is invalid or inactive.' });
      return;
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      res.status(400).json({ error: 'This promo code has expired.' });
      return;
    }
    if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
      res.status(400).json({ error: 'This promo code has reached its redemption limit.' });
      return;
    }
    if (subtotalLkr < coupon.minOrderLkr) {
      res.status(400).json({
        error: `Minimum order of LKR ${coupon.minOrderLkr.toLocaleString('en-LK')} required for ${coupon.code}.`,
      });
      return;
    }

    const discountLkr =
      coupon.discountType === 'percentage'
        ? Math.min(subtotalLkr, Math.round((subtotalLkr * coupon.discountValue) / 100))
        : Math.min(subtotalLkr, coupon.discountValue);

    res.json({
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountLkr,
    });
  } catch (error) {
    console.error('Coupon validation error:', error);
    res.status(500).json({ error: 'Failed to validate promo code.' });
  }
});

storeRouter.post('/newsletter', async (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    await db
      .insert(newsletterSubscribers)
      .values({ email })
      .onConflictDoNothing({ target: newsletterSubscribers.email });
    res.status(201).json({ message: 'Subscribed to Glow Hera skincare notes.' });
  } catch (error) {
    console.error('Newsletter subscription failed:', error);
    res.status(500).json({ error: 'Subscription failed.' });
  }
});

storeRouter.get('/orders/track', async (req, res) => {
  try {
    const orderNumber = sanitizeText(req.query['orderNumber'], 40).toUpperCase();
    const contact = sanitizeText(req.query['contact'], 140).toLowerCase();
    if (!orderNumber || !contact) {
      res.status(400).json({ error: 'Enter both your Order Number and Email or Phone number.' });
      return;
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (!order) {
      res.status(404).json({ error: 'No matching order found.' });
      return;
    }

    const emailMatches = order.customerEmail.toLowerCase() === contact;
    const normalizedPhone = order.customerPhone.replace(/\D/g, '');
    const normalizedContact = contact.replace(/\D/g, '');
    const phoneMatches = normalizedContact.length >= 7 && normalizedPhone.endsWith(normalizedContact.slice(-9));

    if (!emailMatches && !phoneMatches) {
      res.status(404).json({ error: 'No matching order found for those verification details.' });
      return;
    }

    const { orderItems, paymentTransactions } = await import('../../db/schema.ts');
    const [items, transactions] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
      db
        .select({
          provider: paymentTransactions.provider,
          transactionRef: paymentTransactions.transactionRef,
          status: paymentTransactions.status,
          amountLkr: paymentTransactions.amountLkr,
          transferReference: paymentTransactions.transferReference,
          createdAt: paymentTransactions.createdAt,
        })
        .from(paymentTransactions)
        .where(eq(paymentTransactions.orderId, order.id)),
    ]);

    res.json({
      order: {
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        district: order.district,
        city: order.city,
        subtotalLkr: order.subtotalLkr,
        discountLkr: order.discountLkr,
        shippingFeeLkr: order.shippingFeeLkr,
        totalLkr: order.totalLkr,
        trackingReference: order.trackingReference,
        courierName: order.courierName,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
      items,
      transactions,
    });
  } catch (error) {
    console.error('Order tracking lookup failed:', error);
    res.status(500).json({ error: 'Unable to check order status.' });
  }
});
