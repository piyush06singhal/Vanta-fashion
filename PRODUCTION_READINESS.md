# VANTA — Phase 8 Final Production Launch & Activation Guide

This document defines the exact production configuration, unconfigured external integrations, security posture, deployment steps, and manual owner checklist required to take VANTA from staging/preview readiness to a live public storefront.

> **Current Launch Status:** Configured for **public portfolio / staging & Test-Mode showcase** on Firebase Starter Tier (`parabolic-aegis-s3zd3`). Razorpay Test Mode, Resend sandbox email, Shiprocket fulfillment, Upstash Redis KV, and Cron scheduling are implemented in code and activate whenever their server secrets are populated. Commercial real-money launch requires Razorpay Live keys (`rzp_live_*`), a verified custom sender domain, legal/GSTIN completion, and upgrading Firebase to Blaze for PITR backups.

---

## 1. Environment Configuration & Separation

Configure variables via your hosting platform's secret manager (never commit `.env` files and never prefix server secrets with `VITE_`). See `.env.example` for safe placeholder syntax.

| Variable | Dev / Showcase | Commercial Production | Purpose |
|---|---|---|---|
| `NODE_ENV` | `development` | `production` | Switches between Vite middleware and static `dist/` serving, enables strict production startup warnings and HTTPS HSTS headers |
| `PORT` | `3000` | `3000` (or host-assigned) | Express HTTP listen port |
| `APP_URL` | Auto-injected | Canonical `https://` origin | Allowed origin, `robots.txt` sitemap URL, `sitemap.xml` URLs, and cart recovery/unsubscribe links |
| `GEMINI_API_KEY` | AI Studio Secret | Secret Manager | Server-only Gemini Interactions API key (`gemini-3.5-flash-lite`) for Stylist & discovery endpoints |
| `FIREBASE_PROJECT_ID` | Auto-read / `parabolic-aegis-s3zd3` | Secret Manager | Used to verify `aud` and `iss` claims on Firebase RS256 ID tokens in `server.ts` |
| `ADMIN_EMAILS` | Bootstrap super-admin | Comma-separated verified emails | Server-side allowlist for verified admin API endpoints (Firestore RBAC remains governed by `/admins/{uid}`) |
| `CART_RECOVERY_SECRET` | Secret Manager | Secret Manager (`>= 32` chars; 64 hex) | Persistent HMAC-SHA256 signing secret for 7-day cart recovery, unsubscribe, and payment receipt tokens |
| `RESEND_API_KEY` | Secret Manager | Secret Manager | Transactional email dispatch via Resend API |
| `RESEND_FROM_EMAIL` | Sandbox (`onboarding@resend.dev`) | Verified domain sender | Verified sender identity for Resend (custom domain requires SPF + DKIM DNS records) |
| `RAZORPAY_KEY_ID` | `rzp_test_*` | `rzp_live_*` | Razorpay Checkout Key ID (Test Mode or Live Mode) |
| `RAZORPAY_KEY_SECRET` | Secret Manager | Secret Manager | Server-side order creation (`POST /api/payments/create-order`), HMAC verification, and refunds |
| `RAZORPAY_WEBHOOK_SECRET` | Secret Manager | Secret Manager | Timing-safe raw-body webhook signature verification at `POST /api/payments/webhook` |
| `SHIPROCKET_EMAIL` / `SHIPROCKET_PASSWORD` | Secret Manager | Secret Manager | Shiprocket API authentication for admin AWB generation and live shipment tracking |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Optional / Secret Manager | Secret Manager | Distributed KV store for shared rate-limiting & webhook idempotency (falls back cleanly to in-memory) |
| `CRON_SECRET` | Optional / Secret Manager | Secret Manager | Shared secret (`x-cron-secret` header) authorizing `POST /api/scheduler/abandoned-carts` sweeps |

At startup, `server.ts` emits a structured environment audit log (`startup_env_audit`) showing booleans only (never secret values) and warns loudly in `production` if critical secrets or `APP_URL` are missing.

---

## 2. Hosting, Domain, HTTPS & Runtime Commands

- **Build command:** `npm run build`  
  Runs `vite build` (emitting `dist/` and copying `src/assets` into `dist/src/assets`) followed by `esbuild` bundling `server.ts` to `server.js`.
- **Start command:** `npm start`  
  Runs `node server.js` listening on `0.0.0.0:${PORT:-3000}`.
- **Verification commands:** `npm test` · `npm run lint` · `npx eslint firestore.rules`
- **Health check endpoint:** `GET /api/health`  
  Returns HTTP `200` with service status flags (`ai`, `email`, `paymentGateway`, `scheduler`, `firebaseAuthCheck`, `cartRecoverySecretPersistent`).
- **Status endpoints:** `GET /api/ai/status`, `GET /api/growth/status`
- **SEO endpoints:** `GET /robots.txt`, `GET /sitemap.xml` (XML-escaped), `GET /favicon.svg`
- **Security headers:** Express sets `X-Content-Type-Options: nosniff`, `X-Request-Id`, and conditional `Strict-Transport-Security: max-age=31536000; includeSubDomains` when `NODE_ENV=production` and traffic arrives over HTTPS (`req.secure` or `x-forwarded-proto: https`).

Before attaching a custom domain:
1. Point DNS (`A`/`AAAA` or `CNAME`) to your chosen host and provision a managed TLS certificate.
2. Force HTTP -> HTTPS redirection at the edge proxy.
3. Set `APP_URL=https://<your-verified-domain>` and redeploy so `robots.txt`, `sitemap.xml`, and recovery links use the canonical domain.
4. Add the custom domain to **Firebase Console → Authentication → Settings → Authorized domains** so Google/email sign-in works seamlessly.

---

## 3. Payment Gateway Readiness (India Commerce)

- **Implemented pipeline (`server/paymentService.ts` + `server/inventoryReservation.ts`):**
  - `GET /api/payments/status` — reports configured/unconfigured state, `test` vs `live` mode, webhook readiness, and public `keyId`.
  - `POST /api/payments/quote` — computes authoritative INR subtotal, promo discount, loyalty discount, shipping tier, and gift card deduction from live Firestore / catalog pricing.
  - `POST /api/orders/reserve-stock` & `POST /api/orders/release-stock` — atomic single-process 20-minute stock/gift-card/loyalty hold engine to prevent overselling during concurrent checkouts.
  - `POST /api/payments/create-order` — creates a Razorpay order using server-computed `payablePaise` (never trusts client amounts).
  - `POST /api/payments/verify` — validates `razorpay_order_id|razorpay_payment_id` against `RAZORPAY_KEY_SECRET` using `crypto.timingSafeEqual`, commits the reservation, issues a signed receipt token, and triggers optional Resend order confirmation.
  - `POST /api/payments/webhook` — validates `x-razorpay-signature` against raw request bytes (`express.raw`) before JSON parsing, with 24h event deduplication.
  - `POST /api/payments/refund` — admin-only (`requireVerifiedAdmin`) refund endpoint wired into `#admin → Orders`.
- **Starter Tier Architecture Note:** Because Firebase Starter Tier does not enable privileged `firebase-admin` server IAM writes into Firestore, `CheckoutPage` writes the verified order directly to `/users/{uid}/orders/{orderRef}` under `firestore.rules` (enforcing exact `Razorpay Verified (pay_...)`, `Cash on Delivery — Pending Collection`, `Gift Card Settled — Zero Balance Due`, or `Demonstration / Unpaid — No Real Payment Processed` states), and `#admin → Orders` provides one-click **Deduct Order Stock** and **Settle Gift Card / Points** actions. Before high-volume commercial launch with automated background fulfillment, upgrade to Blaze and add `firebase-admin` webhook settlement.

---

## 4. Shipping & Order Fulfilment Workflow

- **Current state:** Server-side shipping aggregator integration (`server/shippingService.ts`) is **live in code** for **Shiprocket** (auth token cache, adhoc order creation, AWB assignment, live tracking), **Delhivery** (live waybill tracking), and **Blue Dart** (live tracking hook with strict `https://*.bluedart.com` validation). All routes return honest `503` unconfigured messages when credentials are unset—zero fake AWBs or scan histories are ever generated.
- **Endpoints:**
  - `GET /api/shipping/status` — provider readiness flags (booleans only).
  - `POST /api/shipping/create-shipment` — admin-only (`requireVerifiedAdmin`), creates a Shiprocket shipment and assigns an AWB.
  - `POST /api/shipping/track` — rate-limited live courier scan lookup used in both `#admin` Orders and customer Order Detail pages.
- **Environment variables to activate:**
  - Shiprocket: `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_PICKUP_LOCATION` (default `"Primary"`).
  - Delhivery: `DELHIVERY_API_TOKEN`.
  - Blue Dart: `BLUEDART_API_KEY`, `BLUEDART_LOGIN_ID`, `BLUEDART_LICENCE_KEY` (optional `BLUEDART_API_URL` restricted to `https://*.bluedart.com`).
- **Available today without keys:** Admins can manage order statuses and enter verified manual `trackingCarrier` / `trackingNumber` values in `#admin`.

---

## 5. Business, Legal & Catalog Readiness Checklist

All legal, compliance, and contact fields are now **editable directly in `#admin → Settings`** and persisted to `store_settings/public` (rendered in the storefront Footer only once entered — zero fabricated values). Replace pending blanks with verified business details before public launch:

- [ ] Legal entity name (`legalEntityName`), registered business address, and CIN/LLP (if applicable)
- [ ] GSTIN (`gstin`) and tax invoice format verification (confirm `taxRatePercent: 12` / `taxInclusive: true` matches your CA's HSN classification)
- [ ] Consumer Protection (E-Commerce) Rules, 2020 **Grievance Officer** name (`grievanceOfficerName`) and email (`grievanceOfficerEmail`)
- [ ] Verified public support email (`supportEmail`), phone (`supportPhone`), and business hours (`businessHours`)
- [ ] Verified Instagram URL (`instagramUrl`, must start with `https://`)
- [ ] Return / exchange window (`returnWindowDays`, default `14`)
- [ ] Verify garment `origin` / mill strings in `src/data/catalog.ts` against actual supplier invoices and manufacturing units
- [ ] Run **Seed Baseline Catalog** once from `#admin` when deploying against a fresh Firestore database

---

## 6. Newsletter Database, Transactional Email, Scheduler & Analytics

- **Newsletter Subscribers (Firestore):** Persisted to `/newsletter_subscribers/{subscriberId}` using deterministic SHA-256 hex IDs (`sub_<24hex>`) so emails never appear inside document IDs. Public create only (`status: 'subscribed'`, `consent: true`); reads, updates, deletes, and CSV export are restricted to verified admins under `#admin → Customers → Newsletter Subscribers`.
- **Email (Resend) & Unsubscribe:** Wired in `server/emailService.ts` using `RESEND_API_KEY` and `RESEND_FROM_EMAIL`, including HMAC-signed one-click unsubscribe (`/api/notifications/unsubscribe`). Note: Resend's default `onboarding@resend.dev` sandbox sender delivers only to the Resend account owner's email until you verify a custom sending domain with `SPF` and `DKIM`.
- **Abandoned Cart Scheduler & Upstash KV:** `POST /api/scheduler/abandoned-carts` (authenticated via `x-cron-secret: <CRON_SECRET>` or a verified Admin Firebase Bearer token) dispatches abandoned-cart reminders via Resend and logs rate-limit/KV state in `server/kvStore.ts` (Upstash Redis REST when `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` are set, with in-memory fallback).
- **Analytics (GA4 / Meta Pixel):** Unconfigured (`measurementId` in `firebase-applet-config.json` is empty). When adding analytics, load scripts only after explicit user cookie consent (DPDP Act 2023 compliance).

---

## 7. Security Posture & Database Recovery

### Server-Side Access Control
- `POST /api/notifications/email` and `POST /api/cart/recover-token` now require a verified Firebase ID token (`Authorization: Bearer <token>`) checked cryptographically (`RS256`) against Google's public securetoken certificates, validating `aud`, `iss`, `sub`, `exp`, `iat`, `email_verified`, and membership in `ADMIN_EMAILS`.
- Limitation to note on Starter Tier: because server-side Admin SDK IAM reads of Firestore `/admins/{uid}` are unavailable on Starter Tier, `ADMIN_EMAILS` controls server-side admin API access (defaulting to the bootstrap super-admin). All Firestore reads/writes continue to enforce `/admins/{uid}` RBAC via `firestore.rules`.
- Review and harden `firestore.rules` regularly before scaling traffic or enabling live payments, and always validate rule edits with `npx eslint firestore.rules` before deployment.

### Firestore Backups & PITR
Database ID: `ai-studio-vanta-f0df5229-66c4-4f3e-b7c8-391d228757ca` (Enterprise Edition, project `parabolic-aegis-s3zd3`).  
Automated scheduled backups are **not yet enabled** on this Starter Tier project. Before taking real customer orders:
1. Enable **Point-in-Time Recovery (PITR)** and daily scheduled Firestore exports to a versioned GCS bucket (30-day retention; 90-day archive for orders/ledgers).
2. Example manual export (requires Blaze/IAM):
   `gcloud firestore export gs://<BACKUP_BUCKET>/vanta-$(date +%Y%m%d) --database=ai-studio-vanta-f0df5229-66c4-4f3e-b7c8-391d228757ca`
3. Keep the previous `firestore.rules` revision in source control for immediate rollback via Firebase Console or `DeployRules`.
4. Test restoring a backup into a staging database quarterly and verify counts for `products`, `users`, `orders`, `loyalty_accounts`, and `gift_cards`.

---

## 8. Final Manual Owner Checklist (Before Opening Publicly)

1. Confirm `ADMIN_EMAILS` and `CART_RECOVERY_SECRET` are set in production Secret Manager.
2. Confirm `APP_URL` matches the live HTTPS domain and add the domain to Firebase Auth Authorized domains.
3. Complete Razorpay KYC & server-side payment/webhook implementation (or keep storefront clearly marked as preview/demonstration).
4. Configure Resend + DNS (`SPF`/`DKIM`) and verify one real test email.
5. Enable Firestore PITR + daily GCS exports.
6. Sign in as bootstrap super-admin at `#admin`, run **Seed Baseline Catalog** once, and verify all 17 SKUs, stock counts, and size charts.
7. Update Store Settings with real support email, verified GST/tax rates, and shipping fees.
8. Replace legal placeholders, Footer links, and unverified catalog origin metadata.
9. Run full end-to-end test in production mode (browse → search → PDP → size guide → bag → wishlist → auth → checkout → order history → admin review/order update).
10. Keep error monitoring and uptime alerts pointed at `GET /api/health`.

---

## 9. Phase 9 — Virtual Try-On & Advanced Product Visualization

- **Current state:** `virtualTryOn: true` (default provider: **`hf-free`**, zero paid API keys required). Paid Gemini image models are **not** used.
- **Eligible categories (fixed):** `outerwear`, `hoodies`, `tees`, and `trousers` only. `footwear` and `accessories` are blocked from torso garment-replacement AI on both client and server (`UNSUPPORTED_CATEGORY` 400) and instead display an honest **Fit & Dimension Preview** with exact insole/exterior measurements.
- **Free public models active by default (`VTON_PROVIDER="hf-free"`):**
  - **Tops (`outerwear`, `hoodies`, `tees`):** `yisol/IDM-VTON` (`https://yisol-idm-vton.hf.space`) — **verified live end-to-end**, returning valid `768×1024` PNG previews (~20–30s on free ZeroGPU).
  - **Bottoms (`trousers`):** `levihsu/OOTDiffusion` (`https://levihsu-ootdiffusion.hf.space`, `Lower-body`) — wired and tested; anonymous free ZeroGPU calls can hit queue timeouts (`No GPU was available after 60s`). Set an optional free `HF_TOKEN` for higher queue priority.
  - **Automatic Fallback (`GENLOOK_API_KEY`):** When configured in server-only `process.env` / `.env`, Genlook (`https://api.genlook.app/tryon/v1`) activates **only when the free Hugging Face model fails** (preserving limited credits). Garment uploads are cached per hash for 6 days and results are deduplicated in memory for 10 minutes.
  - **Licensing caveat before commercial scale:** Public Hugging Face research models (`IDM-VTON` / `OOTDiffusion`) carry non-commercial research licenses (`CC-BY-NC-SA-4.0`) and shared ZeroGPU queue limits. `/api/tryon/status` reports `commercialReady: false` until you switch to a commercially licensed provider (`VTON_PROVIDER="genlook"`, `"fashn"`, or self-hosted `"custom"`).
  - **Disable switch:** Set `VTON_PROVIDER="none"` (or `"disabled"`) to turn off live generation cleanly.
- **Variant photography limitation:** Baseline secondary colourways currently share a base studio photo with CSS tone filters (`colorImages` is optional on `Product`). Add real per-variant studio photos in `colorImages` for exact colour-matched garment transfer.
- **360° Turntable status:** `TurntableViewer.tsx` activates only when a product supplies `turntableFrames` with **≥ 8 real multi-angle studio photos** (never simulates rotation from a single image). **`Storm-Flap Architectural Coat` (`storm-flap-shell-coat`)** currently ships with a live **8-angle clockwise 360° studio turnaround** (`1/17` baseline SKUs). Remaining `16/17` SKUs cleanly use the multi-plate gallery with cursor-tracked `2.1×` texture loupe and fullscreen zoom/pan/swipe lightbox until their multi-angle sets are photographed and uploaded.
- **Privacy & cost controls:** Explicit customer consent enforced server-side, magic-byte + dimension validation (`JPEG`/`PNG`/`WebP`, ≤ 6 MB, 256–4096px), zero disk writes or public URLs on VANTA servers (images pass temporarily over HTTPS to the active inference endpoint), per-IP rate limiting (6/min), max 2 concurrent jobs, and SHA-256 short-lived dedup caching (10 min TTL).
