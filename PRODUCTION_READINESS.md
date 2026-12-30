# VANTA — Phase 8 Final Production Launch & Activation Guide

This document defines the exact production configuration, unconfigured external integrations, security posture, deployment steps, and manual owner checklist required to take VANTA from staging/preview readiness to a live public storefront.

> **Current Launch Status:** Ready for **staging / preview** launch. **NOT ready for live public payments** until a payment gateway, verified legal/business details, transactional email provider, automated Firestore backups, and live catalog seeding are completed.

---

## 1. Environment Configuration & Separation

Configure variables via your hosting platform's secret manager (never commit `.env` files and never prefix server secrets with `VITE_`). See `.env.example` for safe placeholder syntax.

| Variable | Dev | Staging / Production | Purpose |
|---|---|---|---|
| `NODE_ENV` | `development` | `production` | Switches between Vite middleware and static `dist/` serving, enables strict production startup warnings and HTTPS HSTS headers |
| `PORT` | `3000` | `3000` (or host-assigned) | Express HTTP listen port |
| `APP_URL` | Auto-injected | Canonical `https://` origin | Allowed origin, `robots.txt` sitemap URL, `sitemap.xml` URLs, and cart recovery link base |
| `GEMINI_API_KEY` | AI Studio Secret | Secret Manager | Server-only Gemini Interactions API key (`gemini-helium`) for Stylist & discovery endpoints |
| `FIREBASE_PROJECT_ID` | Auto-read from `firebase-applet-config.json` | Optional explicit override | Used to verify `aud` and `iss` claims on Firebase RS256 ID tokens in `server.ts` |
| `ADMIN_EMAILS` | Defaults to bootstrap super-admin | Comma-separated verified emails | Server-side allowlist for `/api/notifications/email` and `/api/cart/recover-token` (Firestore RBAC remains governed by `/admins/{uid}`) |
| `CART_RECOVERY_SECRET` | Local `.env` (gitignored) | Secret Manager (`>= 16` chars; 64 hex recommended) | Persistent HMAC-SHA256 signing secret for 7-day cart recovery tokens |
| `RESEND_API_KEY` | Unset | Secret Manager | Transactional email dispatch via Resend API (returns `not-configured` honestly until set) |
| `RESEND_FROM_EMAIL` | Unset | Verified sender address | Verified domain `From:` address for Resend (requires SPF + DKIM DNS records) |
| `RAZORPAY_KEY_ID` *(future)* | Unset | Secret Manager | Not yet wired; reserved for future live India checkout integration |
| `RAZORPAY_KEY_SECRET` *(future)* | Unset | Secret Manager | Not yet wired; server-side order creation & signature verification |
| `RAZORPAY_WEBHOOK_SECRET` *(future)* | Unset | Secret Manager | Not yet wired; webhook HMAC verification |

At startup, `server.ts` emits a structured environment audit log (`startup_env_audit`) showing booleans only (never secret values) and warns loudly in `production` if `CART_RECOVERY_SECRET`, `APP_URL`, or `FIREBASE_PROJECT_ID` are missing.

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

- **Current state:** `paymentGateway: false` (live payments **safely disabled**). Checkout records clearly labelled `Demonstration / Unpaid — No Real Payment Processed` orders only. Gift card purchases and atomic payment-time deductions remain safely gated.
- **Recommended gateway:** **Razorpay** (native INR, UPI, cards, netbanking, Indian GST-compatible settlement reports).
- **Prerequisites before enabling live checkout:**
  1. Upgrade the Firebase/GCP project to a billing tier supporting server-side Admin SDK IAM writes so webhooks can atomically update orders, inventory, loyalty points, and gift card balances.
  2. Complete Razorpay KYC and generate test/live keys in Secret Manager (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`).
  3. Implement server-side `POST /api/payments/create-order` (recomputing totals server-side from authoritative catalog prices, never trusting client amounts).
  4. Implement webhook verification using `crypto.timingSafeEqual` against the raw request body with strict idempotency keys before marking any order `paid`.
  5. Test full success, failure, cancelled, timeout, refund, and duplicate webhook flows in Razorpay Test Mode before switching to Live Mode.

---

## 4. Shipping & Order Fulfilment Workflow

- **Current state:** No third-party shipping aggregator API (Shiprocket / Delhivery / Blue Dart) is wired.
- **Available today:** Admins can manage order statuses and manually enter verified `trackingCarrier` and `trackingNumber` values in `#admin` only after a real shipment is dispatched.
- **Never generate synthetic tracking numbers or fake delivery timelines.**
- **Future automation:** Connect Shiprocket or Delhivery server-side APIs once pickup warehouse address, GSTIN, and verified courier account are finalized.

---

## 5. Business, Legal & Catalog Readiness Checklist

Replace all pending placeholders with verified business details before public launch:

- [ ] Legal entity name, registered business address, and CIN/LLP (if applicable)
- [ ] GSTIN and tax invoice format verification (confirm `taxRatePercent: 12` / `taxInclusive: true` in Admin Settings matches your CA's HSN classification)
- [ ] Consumer Protection (E-Commerce) Rules, 2020 **Grievance Officer** name, email, and response timeline
- [ ] Verified public support email (replace admin default `concierge@vanta-archive.in` in `src/data/storeDefaults.ts` / Admin Settings with a live monitored inbox)
- [ ] Verified social media handles (Instagram, X, YouTube) in Footer
- [ ] Finalized Terms of Service, Privacy Policy, Refund/Return Policy, and Shipping SLA
- [ ] Verify garment `origin` / mill strings in `src/data/catalog.ts` against actual supplier invoices and manufacturing units
- [ ] Replace any editorial placeholder photography if final physical sample shoot images differ
- [ ] Run **Seed Baseline Catalog** once from `#admin` when deploying against a previously seeded or empty live Firestore database

---

## 6. Transactional Email, Scheduler & Analytics

- **Email (Resend):** Unconfigured (`RESEND_API_KEY` and `RESEND_FROM_EMAIL` unset). To activate: create a Resend account, verify DNS records (`SPF`, `DKIM`, `DMARC`), set secrets, and test dispatch from `#admin → Notifications`.
- **Abandoned Cart Scheduler:** Unconfigured (`scheduler: false`). Configure Cloud Scheduler to invoke an authenticated endpoint once Resend is live and email consent copy is finalized.
- **Analytics (GA4 / Meta Pixel):** Unconfigured (`measurementId` in `firebase-applet-config.json` is empty). When adding analytics:
  - Load tracking scripts **only after explicit user consent** (DPDP Act 2023 compliance).
  - Track core funnel events (`view_item`, `add_to_cart`, `begin_checkout`, `purchase` — only after verified server-side payment confirmation).
  - Never report or seed fabricated conversion numbers.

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
6. Sign in as bootstrap super-admin at `#admin`, run **Seed Baseline Catalog** once, and verify all 11 SKUs, stock counts, and size charts.
7. Update Store Settings with real support email, verified GST/tax rates, and shipping fees.
8. Replace legal placeholders, Footer links, and unverified catalog origin metadata.
9. Run full end-to-end test in production mode (browse → search → PDP → size guide → bag → wishlist → auth → checkout → order history → admin review/order update).
10. Keep error monitoring and uptime alerts pointed at `GET /api/health`.

---

## 9. Phase 9 — Virtual Try-On & Advanced Product Visualization

- **Current state:** `virtualTryOn: true` (default provider: **`hf-free`**, zero paid API keys required). Paid Gemini image models are **not** used.
- **Eligible categories:** `outerwear`, `hoodies`, `tees`, and `trousers` (7 of 11 baseline SKUs). `footwear` and `accessories` (4 SKUs) are excluded both in UI and server-side validation.
- **Free public models active by default (`VTON_PROVIDER="hf-free"`):**
  - **Tops (`outerwear`, `hoodies`, `tees`):** `yisol/IDM-VTON` (`https://yisol-idm-vton.hf.space`) — **verified live end-to-end**, returning valid `768×1024` PNG previews (~20–30s on free ZeroGPU).
  - **Bottoms (`trousers`):** `levihsu/OOTDiffusion` (`https://levihsu-ootdiffusion.hf.space`, `Lower-body`) — wired and tested; anonymous free ZeroGPU calls can hit queue timeouts (`No GPU was available after 60s`). Set an optional free `HF_TOKEN` for higher queue priority.
  - **Automatic Fallback (`GENLOOK_API_KEY`):** When configured in server-only `process.env` / `.env`, Genlook (`https://api.genlook.app/tryon/v1`) activates **only when the free Hugging Face model fails** (preserving limited credits). Garment uploads are cached per hash for 6 days and results are deduplicated in memory for 10 minutes.
  - **Licensing caveat before commercial scale:** Public Hugging Face research models (`IDM-VTON` / `OOTDiffusion`) carry non-commercial research licenses (`CC-BY-NC-SA-4.0`) and shared ZeroGPU queue limits. Switch to a commercially licensed provider (`VTON_PROVIDER="genlook"`, `"fashn"`, or self-hosted `"custom"`) before high-volume commercial launch.
  - **Disable switch:** Set `VTON_PROVIDER="none"` (or `"disabled"`) to turn off live generation cleanly.
- **Variant photography limitation:** Baseline secondary colourways currently share a base studio photo with CSS tone filters (`colorImages` is optional on `Product`). Add real per-variant studio photos in `colorImages` for exact colour-matched garment transfer.
- **360° Turntable status:** `TurntableViewer.tsx` activates only when a product supplies `turntableFrames` with **≥ 8 real multi-angle studio photos** (never simulates rotation from a single image). **`Storm-Flap Architectural Coat` (`storm-flap-shell-coat`)** ships with a live **8-angle clockwise 360° studio turnaround** (`0°`, `45°`, `90°`, `135°`, `180°`, `225°`, `270°`, `315°`). Remaining SKUs cleanly use the multi-plate gallery with cursor-tracked `2.1×` texture loupe and fullscreen zoom/pan/swipe lightbox until their multi-angle sets are shot/added.
- **Privacy & cost controls:** Explicit customer consent enforced server-side, magic-byte + dimension validation (`JPEG`/`PNG`/`WebP`, ≤ 6 MB, 256–4096px), zero disk writes or public URLs on VANTA servers (images pass temporarily over HTTPS to the active inference endpoint), per-IP rate limiting (6/min), max 2 concurrent jobs, and SHA-256 short-lived dedup caching (10 min TTL).
