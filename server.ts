import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { categories, products } from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import { storeRouter } from './src/server/routes/store.ts';
import { accountRouter } from './src/server/routes/account.ts';
import { checkoutRouter } from './src/server/routes/checkout.ts';
import { adminRouter } from './src/server/routes/admin.ts';

async function startServer() {
  if (process.env['NODE_ENV'] === 'production' && !process.env['SESSION_SECRET']) {
    throw new Error('SESSION_SECRET must be configured in production.');
  }

  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'glow-hera' });
  });

  // Mount API routes
  app.use('/api', storeRouter);
  app.use('/api', accountRouter);
  app.use('/api', checkoutRouter);
  app.use('/api/admin', adminRouter);

  // SEO: Dynamic XML Sitemap
  app.get('/sitemap.xml', async (req, res) => {
    try {
      await ensureSeeded();
      const baseUrl = process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`;
      const [activeCats, activeProds] = await Promise.all([
        db.select({ slug: categories.slug }).from(categories).where(eq(categories.isActive, true)),
        db.select({ slug: products.slug, updatedAt: products.updatedAt }).from(products).where(eq(products.isActive, true)),
      ]);

      const staticUrls = ['/', '/shop', '/about', '/track-order', '/legal/privacy', '/legal/terms', '/legal/shipping', '/legal/refund', '/legal/cookies', '/legal/payment'];
      const entries = [
        ...staticUrls.map((u) => `<url><loc>${baseUrl}${u}</loc><changefreq>weekly</changefreq></url>`),
        ...activeCats.map((c) => `<url><loc>${baseUrl}/shop?category=${encodeURIComponent(c.slug)}</loc><changefreq>weekly</changefreq></url>`),
        ...activeProds.map((p) => `<url><loc>${baseUrl}/product/${encodeURIComponent(p.slug)}</loc><changefreq>daily</changefreq></url>`),
      ];

      res.setHeader('Content-Type', 'application/xml');
      res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>`);
    } catch {
      res.status(500).send('Unable to generate sitemap');
    }
  });

  // SEO: Robots.txt
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`;
    res.setHeader('Content-Type', 'text/plain');
    res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /owner\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  if (process.env['NODE_ENV'] === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env['PORT'] || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Glow Hera server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Glow Hera server:', err);
  process.exit(1);
});
