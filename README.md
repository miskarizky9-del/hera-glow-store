# HERA GLOW

Full-stack storefront built with React, Vite, Express, and PostgreSQL.

## Run locally

Requirements: Node.js 22 or newer and PostgreSQL.

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL connection URL.
3. Create/update the database tables: `npm run db:push`
4. Start the app: `npm run dev`
5. Open the local URL printed in the terminal (normally `http://localhost:3000`).

## Deploy on Render

Deploy this project as a **Web Service** (not a Static Site), because the Express API and PostgreSQL-backed store run on the server.

- Runtime: Node
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Pre-deploy command: `npm run db:push`
- Add a Render PostgreSQL database and set `DATABASE_URL` to its **Internal Database URL** on the web service.
- Add `SESSION_SECRET` as a long, random secret in the Render environment settings.
- Add `ADMIN_PASSCODE` as a separate long, unique secret. Production disables public first-run admin claiming; use this passcode in the Admin sign-in screen.
- Set `APP_URL` to the final public `https://...onrender.com` URL.
- Set `DATABASE_SSL=true` only if the database connection provider requires TLS.

Optional payment credentials (PayHere, Koko, Mintpay) should only be added after the merchant accounts are configured. Until then, keep the payment integrations in their test/unconfigured state. Never commit `.env` or production secrets to GitHub.

## Important

The first-run administrator claim is available only in local development. On a public production deployment, configure `ADMIN_PASSCODE` in Render before signing in; this prevents a random visitor from claiming the store administrator account.


This is a full-stack app. A successful frontend build alone does not mean the live store is ready: the PostgreSQL tables must be created and the database connection must be configured. Test admin login, product editing, cart, checkout, and order handling before accepting real customer orders or payments.
