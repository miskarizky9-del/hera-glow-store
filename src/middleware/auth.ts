import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/security.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export const OWNER_ADMIN_EMAIL = 'miskarizky9@gmail.com';

export interface AuthenticatedPrincipal {
  userId?: number;
  uid: string;
  email: string;
  name?: string;
  role: 'customer' | 'admin';
  provider: 'firebase' | 'session';
}

export interface AuthRequest extends Request {
  principal?: AuthenticatedPrincipal;
}

async function resolvePrincipal(req: Request): Promise<AuthenticatedPrincipal | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  // 1. Try server-signed custom session token
  const session = verifySessionToken(token);
  if (session) {
    let dbUserId: number | undefined;
    let role: 'customer' | 'admin' = session.role;
    if (session.uid.startsWith('local_') || session.uid.startsWith('fb_')) {
      const found = await db.select().from(users).where(eq(users.uid, session.uid)).limit(1);
      if (found[0]) {
        dbUserId = found[0].id;
        if (found[0].role === 'admin' || found[0].email.toLowerCase() === OWNER_ADMIN_EMAIL) {
          role = 'admin';
        }
      }
    }
    return {
      userId: dbUserId,
      uid: session.uid,
      email: session.email,
      name: session.name,
      role,
      provider: 'session',
    };
  }

  // 2. Try Firebase ID token (verified cryptographically via Google public certs)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email ?? '').toLowerCase();
    const isInitialOwner = email === OWNER_ADMIN_EMAIL;
    const upserted = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email: email || `${decoded.uid}@firebase.local`,
        fullName: decoded.name ?? null,
        role: isInitialOwner ? 'admin' : 'customer',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email || `${decoded.uid}@firebase.local`,
          updatedAt: new Date(),
        },
      })
      .returning();

    const dbUser = upserted[0];
    const effectiveRole: 'customer' | 'admin' =
      dbUser?.role === 'admin' || isInitialOwner ? 'admin' : 'customer';

    return {
      userId: dbUser?.id,
      uid: decoded.uid,
      email: dbUser?.email ?? email,
      name: dbUser?.fullName ?? decoded.name,
      role: effectiveRole,
      provider: 'firebase',
    };
  } catch {
    return null;
  }
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const principal = await resolvePrincipal(req);
    if (principal) {
      req.principal = principal;
    }
  } catch (err) {
    console.error('Optional auth inspection failed:', err);
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const principal = await resolvePrincipal(req);
    if (!principal) {
      res.status(401).json({ error: 'Unauthorized: Please sign in to continue.' });
      return;
    }
    req.principal = principal;
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(401).json({ error: 'Unauthorized: Invalid credentials.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const principal = await resolvePrincipal(req);
    if (!principal) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    if (principal.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Administrator privileges required.' });
      return;
    }
    req.principal = principal;
    next();
  } catch (err) {
    console.error('Admin verification error:', err);
    res.status(401).json({ error: 'Unauthorized: Invalid admin session.' });
  }
};
