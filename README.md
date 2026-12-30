# VANTA — Contemporary Architecture & Streetwear Commerce

> **Tagline:** *WEAR YOUR IDENTITY.* — Dark editorial e-commerce platform (`#080808` / `#F2F0EB`) built with React 19, Vite, Tailwind CSS v4, Express, Gemini Interactions API, and Firebase (Auth + Firestore).

---

## Architecture Overview

- **Frontend (`src/`):** React 19 + TypeScript SPA on Vite using hash-based routing (`src/utils/collectionRouting.ts`), bundled catalog fallback (`src/data/catalog.ts`), live Firestore overlays (`src/lib/adminStore.ts`, `src/lib/customerStore.ts`, `src/lib/growthStore.ts`), and responsive dark editorial components (`src/components/`).
- **Backend (`server.ts`, `server/tryOnService.ts`):** Express server listening on `0.0.0.0:${PORT:-3000}` serving Vite middleware in development (`tsx server.ts`) and bundled static assets (`dist/` + `server.js`) in production (`node server.js`).
- **Database & Auth (`firestore.rules`, `firebase-blueprint.json`):** Firebase Authentication + Cloud Firestore (`ai-studio-vanta-f0df5229-66c4-4f3e-b7c8-391d228757ca`) enforcing role-based access control (`/admins/{uid}`) and owner-scoped customer data.
- **Automated Tests (`tests/vanta-core.test.ts`):** Unit and regression suite using Node's built-in `node:test` runner via `tsx` covering bag totals/shipping rules, promo validation, checkout validation, hash routing, variant stock rules, and virtual try-on image/category safety checks.

---

## Directory Structure

```text
├── server.ts                  # Express server, security middleware, SEO & API routes
├── server/tryOnService.ts     # Ephemeral Virtual Try-On validation & provider routing
├── src/
│   ├── App.tsx                # Root storefront shell, auth, bag, wishlist & route state
│   ├── components/            # Storefront views, drawers, AI modals, Try-On, Turntable
│   ├── components/admin/      # Role-gated Admin Console workspace
│   ├── data/                  # Bundled fallback catalog (11 SKUs), campaigns, defaults
│   ├── lib/                   # Firebase SDK & Firestore stores + shared storeHelpers
│   └── utils/                 # Commerce math, hash routing, styling & stock utilities
├── tests/vanta-core.test.ts   # Regression test suite
├── firestore.rules            # Firestore RBAC & field-validation security rules
├── firebase-blueprint.json    # Firestore collection/schema blueprint
└── PRODUCTION_READINESS.md    # Staging-to-production launch & operations guide
```

---

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Express + Vite middleware dev server on port `3000` |
| `npm run build` | Build frontend (`dist/`) and bundle backend (`server.js`) |
| `npm start` | Start production server (`node server.js`) |
| `npm run lint` | Run TypeScript typecheck (`tsc --noEmit`) |
| `npm test` | Run unit & regression tests (`tsx --test tests/*.test.ts`) |

---

## Server API Endpoints

- `GET /api/health` — Readiness flags (`ai`, `email`, `paymentGateway`, `scheduler`, `firebaseAuthCheck`, `virtualTryOn`, `cartRecoverySecretPersistent`).
- `GET /api/ai/status` · `POST /api/ai/stylist` · `POST /api/ai/search` · `POST /api/ai/outfit-suggest` · `POST /api/ai/product-assist` — Server-side Gemini discovery and styling routes.
- `GET /api/tryon/status` · `POST /api/tryon/generate` — Ephemeral Virtual Try-On for `outerwear`, `hoodies`, `tees`, and `trousers` (zero local disk storage; explicit user consent enforced).
- `GET /api/growth/status` · `POST /api/cart/recover-token` (admin) · `POST /api/cart/recover-verify` · `POST /api/notifications/email` (admin) — Growth & Resend transactional email routes.
- `GET /robots.txt` · `GET /sitemap.xml` · `POST /api/observability/error` — Crawl metadata and client error logging.

---

## Environment Configuration

Copy `.env.example` to `.env` for local development or configure secrets in your hosting platform's secret manager. Never prefix server credentials with `VITE_` or commit `.env` files.

- **Core:** `NODE_ENV`, `PORT`, `APP_URL`, `GEMINI_API_KEY`, `CART_RECOVERY_SECRET`, `ADMIN_EMAILS`, `FIREBASE_PROJECT_ID`
- **Virtual Try-On (no paid key required by default):** Defaults to `VTON_PROVIDER="hf-free"` (`yisol/IDM-VTON` for tops, `levihsu/OOTDiffusion` for bottoms). Optional `HF_TOKEN` improves queue priority; optional `GENLOOK_API_KEY` acts strictly as an automatic fallback when free queues fail; `VTON_PROVIDER="none"` disables live try-on.
- **Optional Email:** `RESEND_API_KEY` and `RESEND_FROM_EMAIL` (returns `status: "not-configured"` until set).

---

## Integration & Launch Notes

- **Demonstration Checkout:** Payment gateway credentials (`RAZORPAY_*`) are intentionally unwired (`paymentGateway: false`). Checkout generates clearly labelled preview/demonstration orders only.
- **360° Studio Turntable:** Activates automatically on products supplying `>= 8` multi-angle studio frames (`turntableFrames`), including `Storm-Flap Architectural Coat` (`storm-flap-shell-coat`).
- **Security Rules Check:** Run `npx eslint firestore.rules` whenever editing `firestore.rules`. See `PRODUCTION_READINESS.md` for full domain, backup (PITR), and compliance checklists.
