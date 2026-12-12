import crypto from 'node:crypto';
import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  addresses,
  orderItems,
  orders,
  passwordResetTokens,
  users,
  wishlistItems,
} from '../../db/schema.ts';
import {
  hashPassword,
  sanitizeText,
  sha256Hex,
  signSessionToken,
  verifyPassword,
} from '../../lib/security.ts';
import { OWNER_ADMIN_EMAIL, requireAuth, type AuthRequest } from '../../middleware/auth.ts';

export const accountRouter = Router();

accountRouter.post('/auth/register', async (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const fullName = sanitizeText(req.body?.fullName, 120);
    const phone = sanitizeText(req.body?.phone, 30);

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (!fullName) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }

    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing[0]) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const uid = `local_${crypto.randomUUID()}`;
    const role: 'customer' | 'admin' = email === OWNER_ADMIN_EMAIL ? 'admin' : 'customer';

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName,
        phone: phone || null,
        passwordHash: hashPassword(password),
        role,
      })
      .returning();

    const token = signSessionToken({
      sub: String(created.id),
      uid: created.uid,
      email: created.email,
      role,
      name: created.fullName ?? undefined,
    });

    res.status(201).json({
      token,
      user: {
        id: created.id,
        uid: created.uid,
        email: created.email,
        fullName: created.fullName,
        phone: created.phone,
        role,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Could not create account.' });
  }
});

accountRouter.post('/auth/login', async (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const [found] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!found || !found.passwordHash || !verifyPassword(password, found.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const role: 'customer' | 'admin' =
      found.role === 'admin' || found.email === OWNER_ADMIN_EMAIL ? 'admin' : 'customer';

    const token = signSessionToken({
      sub: String(found.id),
      uid: found.uid,
      email: found.email,
      role,
      name: found.fullName ?? undefined,
    });

    res.json({
      token,
      user: {
        id: found.id,
        uid: found.uid,
        email: found.email,
        fullName: found.fullName,
        phone: found.phone,
        role,
      },
    });
  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({ error: 'Sign-in failed.' });
  }
});

accountRouter.post('/auth/forgot-password', async (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    const [found] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (found && found.passwordHash) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await db.insert(passwordResetTokens).values({
        userId: found.id,
        tokenHash,
        expiresAt,
      });
    }

    res.json({
      message:
        'If an email/password account exists for that address, a reset request has been registered. Email dispatch requires an SMTP provider configured in server environment variables.',
    });
  } catch (error) {
    console.error('Password reset request error:', error);
    res.status(500).json({ error: 'Failed to process password reset request.' });
  }
});

accountRouter.post('/auth/reset-password', async (req, res) => {
  try {
    const token = sanitizeText(req.body?.token, 128);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!token || newPassword.length < 8) {
      res.status(400).json({ error: 'Valid reset token and password (8+ chars) are required.' });
      return;
    }

    const tokenHash = sha256Hex(token);
    const [resetRow] = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash))
      .limit(1);

    if (!resetRow || resetRow.usedAt || new Date(resetRow.expiresAt) < new Date()) {
      res.status(400).json({ error: 'Reset token is invalid or has expired.' });
      return;
    }

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: hashPassword(newPassword), updatedAt: new Date() })
        .where(eq(users.id, resetRow.userId));
      await tx
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(eq(passwordResetTokens.id, resetRow.id));
    });

    res.json({ message: 'Password updated. You can now sign in.' });
  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({ error: 'Could not update password.' });
  }
});

accountRouter.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const principal = req.principal!;
    if (!principal.userId) {
      res.json({
        user: {
          uid: principal.uid,
          email: principal.email,
          fullName: principal.name ?? 'Store Administrator',
          phone: null,
          role: principal.role,
          provider: principal.provider,
        },
      });
      return;
    }

    const [user] = await db.select().from(users).where(eq(users.id, principal.userId)).limit(1);
    res.json({
      user: {
        id: user?.id,
        uid: principal.uid,
        email: user?.email ?? principal.email,
        fullName: user?.fullName ?? principal.name ?? '',
        phone: user?.phone ?? '',
        role: principal.role,
        provider: principal.provider,
      },
    });
  } catch (error) {
    console.error('Fetch profile failed:', error);
    res.status(500).json({ error: 'Could not load profile.' });
  }
});

accountRouter.put('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.principal?.userId;
    if (!userId) {
      res.status(400).json({ error: 'Profile updates require a registered customer account.' });
      return;
    }
    const fullName = sanitizeText(req.body?.fullName, 120);
    const phone = sanitizeText(req.body?.phone, 30);

    const [updated] = await db
      .update(users)
      .set({ fullName: fullName || null, phone: phone || null, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    res.json({
      user: {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        fullName: updated.fullName,
        phone: updated.phone,
        role: updated.role,
      },
    });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Could not update profile.' });
  }
});

accountRouter.get('/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.principal?.userId;
    if (!userId) {
      res.json({ addresses: [] });
      return;
    }
    const rows = await db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, userId))
      .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
    res.json({ addresses: rows });
  } catch (error) {
    console.error('Load addresses failed:', error);
    res.status(500).json({ error: 'Failed to load saved addresses.' });
  }
});

accountRouter.post('/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.principal?.userId;
    if (!userId) {
      res.status(400).json({ error: 'Customer account required to save addresses.' });
      return;
    }

    const label = sanitizeText(req.body?.label || 'Home', 40);
    const recipientName = sanitizeText(req.body?.recipientName, 120);
    const phone = sanitizeText(req.body?.phone, 30);
    const addressLine1 = sanitizeText(req.body?.addressLine1, 200);
    const addressLine2 = sanitizeText(req.body?.addressLine2, 200);
    const city = sanitizeText(req.body?.city, 80);
    const district = sanitizeText(req.body?.district, 60);
    const postalCode = sanitizeText(req.body?.postalCode, 20);
    const isDefault = Boolean(req.body?.isDefault);

    if (!recipientName || !phone || !addressLine1 || !city || !district) {
      res.status(400).json({ error: 'Recipient name, phone, address, city, and district are required.' });
      return;
    }

    const created = await db.transaction(async (tx) => {
      if (isDefault) {
        await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, userId));
      }
      const [row] = await tx
        .insert(addresses)
        .values({
          userId,
          label,
          recipientName,
          phone,
          addressLine1,
          addressLine2: addressLine2 || null,
          city,
          district,
          postalCode: postalCode || null,
          isDefault,
        })
        .returning();
      return row;
    });

    res.status(201).json({ address: created });
  } catch (error) {
    console.error('Create address failed:', error);
    res.status(500).json({ error: 'Failed to save address.' });
  }
});

accountRouter.delete('/addresses/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.principal?.userId;
    const addressId = Number(req.params.id);
    if (!userId || !Number.isInteger(addressId)) {
      res.status(400).json({ error: 'Invalid address ID.' });
      return;
    }
    await db
      .delete(addresses)
      .where(and(eq(addresses.id, addressId), eq(addresses.userId, userId)));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete address failed:', error);
    res.status(500).json({ error: 'Could not delete address.' });
  }
});

accountRouter.get('/wishlist', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.principal?.userId;
    if (!userId) {
      res.json({ productIds: [] });
      return;
    }
    const rows = await db
      .select({ productId: wishlistItems.productId })
      .from(wishlistItems)
      .where(eq(wishlistItems.userId, userId));
    res.json({ productIds: rows.map((r) => r.productId) });
  } catch (error) {
    console.error('Wishlist fetch failed:', error);
    res.status(500).json({ error: 'Failed to fetch wishlist.' });
  }
});

accountRouter.post('/wishlist/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.principal?.userId;
    const productId = Number(req.body?.productId);
    if (!userId || !Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid wishlist request.' });
      return;
    }

    const existing = await db
      .select()
      .from(wishlistItems)
      .where(and(eq(wishlistItems.userId, userId), eq(wishlistItems.productId, productId)))
      .limit(1);

    let saved = false;
    if (existing[0]) {
      await db.delete(wishlistItems).where(eq(wishlistItems.id, existing[0].id));
      saved = false;
    } else {
      await db.insert(wishlistItems).values({ userId, productId });
      saved = true;
    }

    const all = await db
      .select({ productId: wishlistItems.productId })
      .from(wishlistItems)
      .where(eq(wishlistItems.userId, userId));

    res.json({ saved, productIds: all.map((r) => r.productId) });
  } catch (error) {
    console.error('Wishlist toggle failed:', error);
    res.status(500).json({ error: 'Failed to update wishlist.' });
  }
});

accountRouter.get('/my-orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.principal?.userId;
    if (!userId) {
      res.json({ orders: [] });
      return;
    }

    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));

    const enriched = await Promise.all(
      userOrders.map(async (order) => {
        const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
        return { ...order, items };
      }),
    );

    res.json({ orders: enriched });
  } catch (error) {
    console.error('Fetch customer orders failed:', error);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});
