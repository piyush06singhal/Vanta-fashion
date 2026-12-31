# VANTA — Contemporary Architectural Streetwear Storefront

> *Wear Your Identity.* — Editorial Indian menswear & womenswear e-commerce platform built with **React 19**, **Vite**, **Tailwind CSS v4**, **Express**, **Cloud Firestore & Firebase Auth**, **Razorpay**, **Shiprocket / Delhivery / Blue Dart**, **Resend**, and **Gemini Interactions API**.

---

## Core Capabilities

### Storefront & Discovery
- **Editorial Architecture:** Dual monochrome palette (`#080808` / `#F2F0EB`) with clean History API navigation (`/`, `/collections`, `/collection/:slug`, `/product/:id`, `/campaign/:slug`, `/lookbook`, `/stylist`, `/bag`, `/checkout`, `/account/*`, `/legal/*`, `/admin`) while remaining backward-compatible with hash links.
- **17-SKU Baseline Archive (`Archive 04`):** Outerwear, heavyweight hoodies (up to 520 GSM), tees, wide-leg trousers, sculpted footwear, and utility accessories with verified size charts, fit guidance, and stock indicators.
- **360° Studio Turntable & Editorial Zoom:** Interactive 8-angle turntable viewer (`storm-flap-shell-coat`) plus high-resolution multi-plate galleries, cursor-tracked magnifier loupe, and fullscreen zoom/pan lightbox across the catalog.
- **AI Stylist & Smart Search (`gemini-3.5-flash-lite`):** Grounded personal outfit builder, multi-attribute natural-language catalog search, and PDP fit Q&A routed strictly through server-side Express proxy endpoints (`/api/ai/*`).
- **Ephemeral Virtual Try-On (`/api/tryon/*`):** Strict image magic-byte/dimension inspection, explicit consent gate, zero local disk retention, `hf-free` (`yisol/IDM-VTON` tops & `levihsu/OOTDiffusion` bottoms) with automatic optional `GENLOOK_API_KEY` fallback, plus honest dimension previews for footwear/accessories.

### Commerce, Payments & Fulfillment
- **Server-Authoritative Pricing & Reservations:** `POST /api/payments/quote` recomputes INR subtotals, tiered courier shipping, promo rules, loyalty discounts, and gift card deductions from live Firestore/catalog records, backed by a 20-minute stock/balance hold engine (`server/inventoryReservation.ts`).
- **Razorpay Test & Live Checkout:** `POST /api/payments/create-order`, HMAC-SHA256 `POST /api/payments/verify`, timing-safe raw-body webhook listener (`POST /api/payments/webhook`), and admin refunds (`POST /api/payments/refund`), alongside Cash on Delivery (COD) and full Gift Card settlement.
- **Multi-Carrier Logistics:** Live waybill tracking (`POST /api/shipping/track`) across Shiprocket, Delhivery, and Blue Dart, plus admin one-click Shiprocket AWB & shipment creation (`POST /api/shipping/create-shipment`).
- **Customer Lifecycle & Compliance:** Verified email/Google accounts, saved addresses, persistent bag sync, wishlist, loyalty ledger, gift cards, referral rewards, newsletter opt-in, order tracking timeline, and dedicated `/legal/privacy`, `/legal/terms`, `/legal/cancellations-refunds`, and `/legal/cookies` views.

### Operations & Security
- **Role-Gated Admin Console (`#admin`):** Analytics dashboard, live Firestore product/collection/campaign CRUD, variant stock ledger, order fulfillment & refund controls, promo/loyalty/gift-card management, Resend notification dispatch, and one-click baseline catalog seeding.
- **Hardened Security Model:** Cryptographic Firebase RS256 ID token verification in Express (`server.ts`), fail-closed CSRF same-origin enforcement on mutations, rate limiting backed by Upstash Redis REST (`server/kvStore.ts`) or in-memory fallback, and schema-validated Cloud Firestore rules (`firestore.rules`).

---

## Project Structure

```text
├── server.ts                         # Express entry point, security headers, SEO, and /api/* routes
├── server/
│   ├── paymentService.ts             # Authoritative INR quotes, Razorpay orders/HMAC/webhooks/refunds
│   ├── inventoryReservation.ts       # 20-min stock, gift-card, and loyalty hold engine
│   ├── shippingService.ts            # Shiprocket, Delhivery & Blue Dart integration
│   ├── emailService.ts               # Resend transactional emails & signed unsubscribe links
│   ├── tryOnService.ts               # Virtual Try-On validation & provider routing
│   ├── firestorePublic.ts            # Authenticated/public Firestore REST helpers for server quotes
│   ├── firebaseAuth.ts               # RS256 Firebase ID token verification & admin allowlist
│   └── kvStore.ts                    # Upstash Redis REST client with automatic memory fallback
├── src/
│   ├── App.tsx                       # Root application shell, History API router & global commerce state
│   ├── components/                   # Storefront views, Checkout, Account, Try-On, Turntable, LegalPage
│   ├── components/admin/             # Super-admin & staff Operations Console
│   ├── contexts/AuthContext.tsx      # Firebase Auth state & verified owner Firestore synchronization
│   ├── data/                         # Bundled 17-SKU fallback catalog, campaigns & lookbook metadata
│   ├── lib/                          # Firestore stores (customerStore, adminStore, growthStore, paymentClient)
│   └── utils/                        # Commerce calculations, routing, sizing & stock helpers
├── tests/                            # Node test runner regression suite
├── firestore.rules                   # Hardened Firestore RBAC & field-level schema validation
├── firebase-blueprint.json           # Canonical Firestore schema specification
├── DEPLOYMENT_GUIDE.md               # Step-by-step public & custom-domain deployment guide
└── PRODUCTION_READINESS.md           # Environment, security, billing-tier & launch checklist
```

---

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Express + Vite dev server on `http://localhost:3000` |
| `npm run build` | Build client bundle (`dist/`) and server bundle (`server.js`) |
| `npm start` | Serve production build (`node server.js` on port `3000`) |
| `npm run lint` | Run TypeScript typechecking (`tsc --noEmit`) |
| `npm test` | Run automated unit & regression tests (`tsx --test tests/*.test.ts`) |
| `npx eslint firestore.rules` | Validate Firestore security rules syntax & hardening constraints |

---

## Server API Surface

| Domain | Endpoints |
|---|---|
| **Health & SEO** | `GET /api/health`, `GET /robots.txt`, `GET /sitemap.xml`, `POST /api/observability/error` |
| **AI Discovery** | `GET /api/ai/status`, `POST /api/ai/stylist`, `POST /api/ai/search`, `POST /api/ai/outfit-suggest`, `POST /api/ai/product-assist` |
| **Virtual Try-On** | `GET /api/tryon/status`, `POST /api/tryon/generate` |
| **Payments & Stock** | `GET /api/payments/status`, `POST /api/payments/quote`, `POST /api/orders/reserve-stock`, `POST /api/orders/release-stock`, `POST /api/payments/create-order`, `POST /api/payments/verify`, `POST /api/payments/webhook`, `POST /api/payments/refund` *(admin)* |
| **Shipping** | `GET /api/shipping/status`, `POST /api/shipping/create-shipment` *(admin)*, `POST /api/shipping/track` |
| **Growth, Email & Cron** | `GET /api/growth/status`, `POST /api/cart/recover-token` *(admin)*, `POST /api/cart/recover-verify`, `POST /api/notifications/email` *(admin)*, `GET/POST /api/notifications/unsubscribe`, `GET /api/scheduler/status`, `POST /api/scheduler/abandoned-carts` *(`x-cron-secret` / admin)* |

---

## Environment Configuration

Copy `.env.example` to `.env` for local runs or configure secrets in your hosting environment. Never expose private keys with a `VITE_` prefix.

- **Core Runtime & Security:** `NODE_ENV`, `PORT`, `APP_URL`, `FIREBASE_PROJECT_ID`, `ADMIN_EMAILS`, `CART_RECOVERY_SECRET`
- **AI & Try-On:** `GEMINI_API_KEY`, `VTON_PROVIDER` (`hf-free` | `genlook` | `none`), optional `HF_TOKEN`, optional `GENLOOK_API_KEY`
- **Payments (Razorpay):** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- **Shipping:** `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_PICKUP_LOCATION`, `DELHIVERY_API_TOKEN`, `BLUEDART_*`
- **Email, KV & Scheduler:** `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `CRON_SECRET`

> **Firebase Tier Note:** Designed to run cleanly on Firebase Starter Tier without billing upgrades; database writes are gated via Firebase Auth + `firestore.rules`. For commercial real-money launch with server-side `firebase-admin` webhook writes and automated PITR/GCS exports, see [`PRODUCTION_READINESS.md`](./PRODUCTION_READINESS.md) and [`DEPLOYMENT_GUIDE.md`](./DEPLOYMENT_GUIDE.md).
