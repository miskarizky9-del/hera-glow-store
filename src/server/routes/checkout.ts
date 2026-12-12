import crypto from 'node:crypto';
import { Router } from 'express';
import { eq, inArray } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  coupons,
  orderItems,
  orders,
  paymentTransactions,
  productVariants,
  products,
  shippingRules,
  stockHistory,
  websiteSettings,
} from '../../db/schema.ts';
import {
  generatePayHereHash,
  sanitizeText,
  verifyPayHereMd5Sig,
} from '../../lib/security.ts';
import { optionalAuth, type AuthRequest } from '../../middleware/auth.ts';

export const checkoutRouter = Router();

interface CartItemInput {
  variantId: number;
  quantity: number;
}

async function getSettingValue<T>(key: string): Promise<T | null> {
  const [row] = await db.select().from(websiteSettings).where(eq(websiteSettings.key, key)).limit(1);
  return (row?.value as T) ?? null;
}

async function dispatchMetaPurchaseCapi(order: typeof orders.$inferSelect) {
  try {
    const token = process.env['META_CAPI_ACCESS_TOKEN'];
    const tracking = await getSettingValue<{ metaPixelId?: string; enableMetaCapi?: boolean }>('tracking');
    if (!token || !tracking?.metaPixelId || !tracking.enableMetaCapi || order.metaEventSent) {
      return;
    }

    const hashedEmail = crypto
      .createHash('sha256')
      .update(order.customerEmail.trim().toLowerCase())
      .digest('hex');

    await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(tracking.metaPixelId)}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: [
          {
            event_name: 'Purchase',
            event_time: Math.floor(Date.now() / 1000),
            event_id: `purchase_${order.orderNumber}`,
            action_source: 'website',
            user_data: {
              em: [hashedEmail],
            },
            custom_data: {
              currency: 'LKR',
              value: order.totalLkr,
              order_id: order.orderNumber,
            },
          },
        ],
        access_token: token,
      }),
    });

    await db.update(orders).set({ metaEventSent: true }).where(eq(orders.id, order.id));
  } catch (err) {
    console.error('Meta CAPI purchase dispatch error:', err);
  }
}

checkoutRouter.post('/checkout/orders', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const customerName = sanitizeText(req.body?.customerName, 120);
    const customerEmail = sanitizeText(req.body?.customerEmail, 160).toLowerCase();
    const customerPhone = sanitizeText(req.body?.customerPhone, 30);
    const deliveryAddress = sanitizeText(req.body?.deliveryAddress, 300);
    const district = sanitizeText(req.body?.district, 60);
    const city = sanitizeText(req.body?.city, 80);
    const postalCode = sanitizeText(req.body?.postalCode, 20);
    const deliveryInstructions = sanitizeText(req.body?.deliveryInstructions, 300);
    const couponCodeInput = sanitizeText(req.body?.couponCode, 40).toUpperCase();
    const paymentMethod = sanitizeText(req.body?.paymentMethod, 30) as
      | 'card'
      | 'bank_transfer'
      | 'cod'
      | 'koko'
      | 'mintpay';

    const itemsInput: CartItemInput[] = Array.isArray(req.body?.items)
      ? req.body.items.map((x: { variantId?: unknown; quantity?: unknown }) => ({
          variantId: Number(x.variantId),
          quantity: Number(x.quantity),
        }))
      : [];

    if (!customerName || !customerEmail || !customerEmail.includes('@') || !customerPhone || !deliveryAddress || !district || !city) {
      res.status(400).json({ error: 'Complete customer contact and Sri Lankan delivery address fields are required.' });
      return;
    }

    if (!['card', 'bank_transfer', 'cod', 'koko', 'mintpay'].includes(paymentMethod)) {
      res.status(400).json({ error: 'Unsupported payment method selected.' });
      return;
    }

    if (itemsInput.length === 0 || itemsInput.some((i) => !Number.isInteger(i.variantId) || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 20)) {
      res.status(400).json({ error: 'Cart items or quantities are invalid.' });
      return;
    }

    const [paymentConfig, storeConfig, activeRules] = await Promise.all([
      getSettingValue<Record<string, Record<string, unknown>>>('payment'),
      getSettingValue<{ freeDeliveryThresholdLkr?: number }>('store'),
      db.select().from(shippingRules).where(eq(shippingRules.isActive, true)),
    ]);

    // Enforce payment method availability & Shariah / Merchant approval gates
    if (paymentMethod === 'card' && !paymentConfig?.card?.enabled) {
      res.status(400).json({ error: 'Card payments are currently disabled.' });
      return;
    }
    if (paymentMethod === 'bank_transfer' && !paymentConfig?.bankTransfer?.enabled) {
      res.status(400).json({ error: 'Bank Transfer is currently disabled.' });
      return;
    }
    if (paymentMethod === 'cod' && !paymentConfig?.cod?.enabled) {
      res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
      return;
    }
    if (paymentMethod === 'koko') {
      const kokoEnabled = Boolean(paymentConfig?.koko?.enabled);
      const kokoApproved = Boolean(paymentConfig?.koko?.merchantApproved);
      const kokoCreds = Boolean(process.env['KOKO_MERCHANT_ID'] && process.env['KOKO_API_KEY']);
      if (!kokoEnabled || !kokoApproved || !kokoCreds) {
        res.status(400).json({
          error: 'Koko checkout requires active merchant approval and live Koko credentials configured on the server.',
        });
        return;
      }
    }
    if (paymentMethod === 'mintpay') {
      const mintEnabled = Boolean(paymentConfig?.mintpay?.enabled);
      const mintApproved = Boolean(paymentConfig?.mintpay?.merchantApproved);
      const mintCreds = Boolean(process.env['MINTPAY_MERCHANT_ID'] && process.env['MINTPAY_API_KEY']);
      if (!mintEnabled || !mintApproved || !mintCreds) {
        res.status(400).json({
          error: 'Mintpay checkout requires active merchant approval and live Mintpay credentials configured on the server.',
        });
        return;
      }
    }

    // Match district shipping rule
    const matchedRule =
      activeRules.find((r) => r.districts.includes(district)) ??
      activeRules[activeRules.length - 1];

    if (paymentMethod === 'cod' && matchedRule && !matchedRule.codAvailable) {
      res.status(400).json({ error: `Cash on Delivery is not available for ${district}.` });
      return;
    }

    const freeThreshold = Number(storeConfig?.freeDeliveryThresholdLkr ?? 15000);

    // Transactional order placement with stock locking & validation
    const result = await db.transaction(async (tx) => {
      const variantIds = itemsInput.map((i) => i.variantId);
      const dbVariants = await tx
        .select()
        .from(productVariants)
        .where(inArray(productVariants.id, variantIds));

      const variantMap = new Map(dbVariants.map((v) => [v.id, v]));
      const productIds = Array.from(new Set(dbVariants.map((v) => v.productId)));
      const dbProducts = productIds.length
        ? await tx.select().from(products).where(inArray(products.id, productIds))
        : [];
      const productMap = new Map(dbProducts.map((p) => [p.id, p]));

      let subtotalLkr = 0;
      const lineItemsToInsert: {
        productId: number;
        variantId: number;
        productName: string;
        variantLabel: string;
        sku: string;
        unitPriceLkr: number;
        quantity: number;
        lineTotalLkr: number;
        previousStock: number;
      }[] = [];

      for (const reqItem of itemsInput) {
        const variant = variantMap.get(reqItem.variantId);
        if (!variant) {
          throw new Error(`Product variant #${reqItem.variantId} is no longer available.`);
        }
        const product = productMap.get(variant.productId);
        if (!product || !product.isActive) {
          throw new Error('One of the selected products is currently unavailable.');
        }
        if (variant.stockQty < reqItem.quantity) {
          throw new Error(`Insufficient stock for ${product.name} (${variant.sizeLabel}). Only ${variant.stockQty} left.`);
        }

        const lineTotal = variant.priceLkr * reqItem.quantity;
        subtotalLkr += lineTotal;
        lineItemsToInsert.push({
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          variantLabel: variant.sizeLabel,
          sku: variant.sku,
          unitPriceLkr: variant.priceLkr,
          quantity: reqItem.quantity,
          lineTotalLkr: lineTotal,
          previousStock: variant.stockQty,
        });
      }

      // Apply coupon if provided
      let discountLkr = 0;
      let appliedCoupon: string | null = null;
      if (couponCodeInput) {
        const [coupon] = await tx.select().from(coupons).where(eq(coupons.code, couponCodeInput)).limit(1);
        if (!coupon || !coupon.isActive) {
          throw new Error('Promo code is invalid or inactive.');
        }
        if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
          throw new Error('Promo code has expired.');
        }
        if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
          throw new Error('Promo code usage limit reached.');
        }
        if (subtotalLkr < coupon.minOrderLkr) {
          throw new Error(`Minimum order of LKR ${coupon.minOrderLkr} required for ${coupon.code}.`);
        }

        discountLkr =
          coupon.discountType === 'percentage'
            ? Math.min(subtotalLkr, Math.round((subtotalLkr * coupon.discountValue) / 100))
            : Math.min(subtotalLkr, coupon.discountValue);
        appliedCoupon = coupon.code;
        await tx
          .update(coupons)
          .set({ usedCount: coupon.usedCount + 1 })
          .where(eq(coupons.id, coupon.id));
      }

      const eligibleSubtotal = Math.max(0, subtotalLkr - discountLkr);
      const baseShippingFee = matchedRule ? matchedRule.feeLkr : 550;
      const shippingFeeLkr = eligibleSubtotal >= freeThreshold ? 0 : baseShippingFee;
      const codFee = paymentMethod === 'cod' ? Number(paymentConfig?.cod?.feeLkr ?? 0) : 0;
      const totalLkr = eligibleSubtotal + shippingFeeLkr + codFee;

      if (paymentMethod === 'cod') {
        const codMax = Number(paymentConfig?.cod?.maxOrderLkr ?? 35000);
        if (totalLkr > codMax) {
          throw new Error(`Cash on Delivery is capped at LKR ${codMax.toLocaleString('en-LK')}. Please select Card or Bank Transfer.`);
        }
      }

      // Deduct stock atomically and log history
      for (const item of lineItemsToInsert) {
        const newQty = item.previousStock - item.quantity;
        await tx
          .update(productVariants)
          .set({ stockQty: newQty })
          .where(eq(productVariants.id, item.variantId));

        await tx.insert(stockHistory).values({
          variantId: item.variantId,
          productName: item.productName,
          variantLabel: item.variantLabel,
          delta: -item.quantity,
          previousQty: item.previousStock,
          newQty,
          reason: 'Customer order reservation',
          actorEmail: customerEmail,
        });
      }

      const orderNumber = `GH-${Date.now().toString(36).toUpperCase().slice(-5)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      let initialOrderStatus = 'Payment Pending';
      let initialPaymentStatus = 'pending';
      if (paymentMethod === 'bank_transfer') {
        initialOrderStatus = 'Payment Pending';
        initialPaymentStatus = 'pending_verification';
      } else if (paymentMethod === 'cod') {
        initialOrderStatus = 'Processing';
        initialPaymentStatus = 'cod_uncollected';
      }

      const [createdOrder] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: req.principal?.userId ?? null,
          customerName,
          customerEmail,
          customerPhone,
          deliveryAddress,
          district,
          city,
          postalCode: postalCode || null,
          deliveryInstructions: deliveryInstructions || null,
          subtotalLkr,
          discountLkr,
          couponCode: appliedCoupon,
          shippingFeeLkr: shippingFeeLkr + codFee,
          totalLkr,
          paymentMethod,
          paymentStatus: initialPaymentStatus,
          orderStatus: initialOrderStatus,
        })
        .returning();

      await tx.insert(orderItems).values(
        lineItemsToInsert.map((item) => ({
          orderId: createdOrder.id,
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          variantLabel: item.variantLabel,
          sku: item.sku,
          unitPriceLkr: item.unitPriceLkr,
          quantity: item.quantity,
          lineTotalLkr: item.lineTotalLkr,
        })),
      );

      const transactionRef = `TXN-${orderNumber}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const providerName = paymentMethod === 'card' ? 'payhere' : paymentMethod;
      await tx.insert(paymentTransactions).values({
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        provider: providerName,
        transactionRef,
        amountLkr: totalLkr,
        currency: 'LKR',
        status: paymentMethod === 'bank_transfer' ? 'pending_verification' : 'initiated',
      });

      return { createdOrder, lineItems: lineItemsToInsert, transactionRef };
    });

    const { createdOrder, lineItems, transactionRef } = result;

    // Prepare payment gateway handoff payload for Card (PayHere)
    let cardGatewayPayload: Record<string, unknown> | null = null;
    if (paymentMethod === 'card') {
      const merchantId = process.env['PAYHERE_MERCHANT_ID'];
      const merchantSecret = process.env['PAYHERE_MERCHANT_SECRET'];
      const isSandbox = process.env['PAYHERE_SANDBOX'] !== 'false';
      const appUrl = process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`;

      if (merchantId && merchantSecret) {
        const amountFormatted = createdOrder.totalLkr.toFixed(2);
        const hash = generatePayHereHash({
          merchantId,
          orderId: createdOrder.orderNumber,
          amountFormatted,
          currency: 'LKR',
          merchantSecret,
        });
        const [firstName, ...restName] = customerName.split(' ');
        cardGatewayPayload = {
          mode: 'payhere_hosted',
          actionUrl: isSandbox
            ? 'https://sandbox.payhere.lk/pay/checkout'
            : 'https://www.payhere.lk/pay/checkout',
          fields: {
            merchant_id: merchantId,
            return_url: `${appUrl}/?payment=return&order=${createdOrder.orderNumber}`,
            cancel_url: `${appUrl}/?payment=cancel&order=${createdOrder.orderNumber}`,
            notify_url: `${appUrl}/api/payments/payhere/notify`,
            order_id: createdOrder.orderNumber,
            items: lineItems.map((i) => `${i.productName} (${i.variantLabel}) x${i.quantity}`).join(', ').slice(0, 250),
            currency: 'LKR',
            amount: amountFormatted,
            first_name: firstName || customerName,
            last_name: restName.join(' ') || 'Customer',
            email: customerEmail,
            phone: customerPhone,
            address: deliveryAddress,
            city,
            country: 'Sri Lanka',
            hash,
          },
        };
      } else {
        cardGatewayPayload = {
          mode: 'credentials_required',
          sandboxAvailable: isSandbox,
          message:
            'PayHere merchant credentials (PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET) are not configured on the server yet. You can inspect Sandbox Test Flows below or complete payment via Bank Transfer / Cash on Delivery.',
        };
      }
    }

    res.status(201).json({
      order: createdOrder,
      items: lineItems,
      transactionRef,
      cardGatewayPayload,
      bankDetails: paymentMethod === 'bank_transfer' ? paymentConfig?.bankTransfer ?? null : null,
    });
  } catch (error: unknown) {
    console.error('Order creation failed:', error);
    const message = error instanceof Error ? error.message : 'Unable to place order.';
    res.status(400).json({ error: message });
  }
});

checkoutRouter.post('/payments/bank-transfer/receipt', async (req, res) => {
  try {
    const orderNumber = sanitizeText(req.body?.orderNumber, 40).toUpperCase();
    const customerEmail = sanitizeText(req.body?.customerEmail, 160).toLowerCase();
    const transferReference = sanitizeText(req.body?.transferReference, 100);
    const receiptImageData = typeof req.body?.receiptImageData === 'string' ? req.body.receiptImageData : '';

    if (!orderNumber || !customerEmail || !transferReference) {
      res.status(400).json({ error: 'Order number, email, and bank transfer reference are required.' });
      return;
    }

    let validatedMime: string | null = null;
    let validatedData: string | null = null;
    if (receiptImageData) {
      const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(receiptImageData);
      if (!match) {
        res.status(400).json({ error: 'Receipt must be a valid JPEG, PNG, or WEBP image.' });
        return;
      }
      if (receiptImageData.length > 2_800_000) {
        res.status(400).json({ error: 'Receipt image must be under 2 MB.' });
        return;
      }
      validatedMime = match[1];
      validatedData = receiptImageData;
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (!order || order.customerEmail.toLowerCase() !== customerEmail) {
      res.status(404).json({ error: 'Matching order not found.' });
      return;
    }

    await db
      .update(paymentTransactions)
      .set({
        transferReference,
        receiptImageData: validatedData,
        receiptMimeType: validatedMime,
        status: 'pending_verification',
        updatedAt: new Date(),
      })
      .where(eq(paymentTransactions.orderId, order.id));

    await db
      .update(orders)
      .set({
        paymentStatus: 'pending_verification',
        orderStatus: 'Payment Pending',
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));

    res.json({
      message:
        'Transfer reference received. Your order remains Payment Pending until our team verifies your bank transfer.',
    });
  } catch (error) {
    console.error('Receipt upload failed:', error);
    res.status(500).json({ error: 'Could not save bank transfer confirmation.' });
  }
});

// Authentic PayHere server-to-server notification webhook
checkoutRouter.post('/payments/payhere/notify', async (req, res) => {
  try {
    const merchantSecret = process.env['PAYHERE_MERCHANT_SECRET'];
    const configuredMerchantId = process.env['PAYHERE_MERCHANT_ID'];
    if (!merchantSecret || !configuredMerchantId) {
      res.status(503).send('Gateway secret not configured');
      return;
    }

    const merchantId = String(req.body?.merchant_id ?? '');
    const orderId = String(req.body?.order_id ?? '');
    const paymentId = String(req.body?.payment_id ?? '');
    const payhereAmount = String(req.body?.payhere_amount ?? '');
    const payhereCurrency = String(req.body?.payhere_currency ?? '');
    const statusCode = String(req.body?.status_code ?? '');
    const md5sig = String(req.body?.md5sig ?? '');
    const cardBrand = sanitizeText(req.body?.method, 40);

    if (merchantId !== configuredMerchantId) {
      res.status(400).send('Invalid merchant');
      return;
    }

    const valid = verifyPayHereMd5Sig({
      merchantId,
      orderId,
      payhereAmount,
      payhereCurrency,
      statusCode,
      md5sig,
      merchantSecret,
    });

    if (!valid) {
      res.status(400).send('Invalid signature');
      return;
    }

    const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderId)).limit(1);
    if (!order) {
      res.status(404).send('Order not found');
      return;
    }

    // Duplicate notification / idempotency guard
    if (order.paymentStatus === 'paid' && statusCode === '2') {
      res.status(200).send('OK');
      return;
    }

    let nextOrderStatus = order.orderStatus;
    let nextPaymentStatus = order.paymentStatus;
    let nextTxnStatus = 'pending_verification';

    if (statusCode === '2') {
      nextOrderStatus = 'Payment Confirmed';
      nextPaymentStatus = 'paid';
      nextTxnStatus = 'succeeded';
    } else if (statusCode === '0') {
      nextOrderStatus = 'Payment Pending';
      nextPaymentStatus = 'pending';
      nextTxnStatus = 'initiated';
    } else if (statusCode === '-1') {
      nextOrderStatus = 'Cancelled';
      nextPaymentStatus = 'cancelled';
      nextTxnStatus = 'cancelled';
    } else {
      nextOrderStatus = 'Payment Pending';
      nextPaymentStatus = 'failed';
      nextTxnStatus = 'failed';
    }

    await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({
          orderStatus: nextOrderStatus,
          paymentStatus: nextPaymentStatus,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));

      await tx
        .update(paymentTransactions)
        .set({
          gatewayPaymentId: paymentId || null,
          status: nextTxnStatus,
          cardBrand: cardBrand || null,
          rawPayloadSummary: `PayHere status_code=${statusCode} amount=${payhereAmount} ${payhereCurrency}`,
          updatedAt: new Date(),
        })
        .where(eq(paymentTransactions.orderId, order.id));
    });

    if (statusCode === '2') {
      await dispatchMetaPurchaseCapi(order);
    }

    res.status(200).send('OK');
  } catch (error) {
    console.error('PayHere notify error:', error);
    res.status(500).send('Webhook processing error');
  }
});

// Explicit Sandbox-only outcome simulator when merchant credentials are not yet configured
checkoutRouter.post('/payments/sandbox/outcome', async (req, res) => {
  try {
    const isSandbox = process.env['PAYHERE_SANDBOX'] !== 'false';
    const hasLiveCreds = Boolean(process.env['PAYHERE_MERCHANT_ID'] && process.env['PAYHERE_MERCHANT_SECRET']);
    if (!isSandbox || hasLiveCreds) {
      res.status(403).json({ error: 'Sandbox outcome simulation is disabled when live gateway credentials are active.' });
      return;
    }

    const orderNumber = sanitizeText(req.body?.orderNumber, 40).toUpperCase();
    const customerEmail = sanitizeText(req.body?.customerEmail, 160).toLowerCase();
    const outcome = sanitizeText(req.body?.outcome, 20) as 'success' | 'failed' | 'cancelled';

    if (!orderNumber || !customerEmail || !['success', 'failed', 'cancelled'].includes(outcome)) {
      res.status(400).json({ error: 'Invalid sandbox test request.' });
      return;
    }

    const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
    if (!order || order.customerEmail.toLowerCase() !== customerEmail) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (order.paymentStatus === 'paid') {
      res.status(409).json({ error: 'Order is already paid (duplicate payment prevented).' });
      return;
    }

    const nextPaymentStatus =
      outcome === 'success' ? 'paid' : outcome === 'cancelled' ? 'cancelled' : 'failed';
    const nextOrderStatus =
      outcome === 'success' ? 'Payment Confirmed' : outcome === 'cancelled' ? 'Cancelled' : 'Payment Pending';
    const nextTxnStatus =
      outcome === 'success' ? 'succeeded' : outcome === 'cancelled' ? 'cancelled' : 'failed';

    await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({
          paymentStatus: nextPaymentStatus,
          orderStatus: nextOrderStatus,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));

      await tx
        .update(paymentTransactions)
        .set({
          status: nextTxnStatus,
          gatewayPaymentId: `SANDBOX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          rawPayloadSummary: `Sandbox test outcome=${outcome} (not a live card charge)`,
          updatedAt: new Date(),
        })
        .where(eq(paymentTransactions.orderId, order.id));
    });

    res.json({
      sandbox: true,
      orderNumber,
      paymentStatus: nextPaymentStatus,
      orderStatus: nextOrderStatus,
    });
  } catch (error) {
    console.error('Sandbox outcome error:', error);
    res.status(500).json({ error: 'Sandbox outcome failed.' });
  }
});
