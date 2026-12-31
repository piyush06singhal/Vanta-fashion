# VANTA — Zero-Cost Project Deployment & Seeding Guide

This guide covers how to publish your VANTA storefront so testers can access it live at zero hosting cost, how to generate `CRON_SECRET` if you want scheduled abandoned-cart recovery, and how to run **Seed Baseline Catalog** into Firestore.

---

## 1. Deployment Strategy (Choose Option A or Option B)

### Option A: Publish Directly Inside Google AI Studio (Recommended · Zero Cost)
1. Verify `/api/health` is healthy (AI, Email, Razorpay Test Mode, Upstash Redis, Shiprocket, Virtual Try-On are already live in `.env`).
2. Click the **Publish** button in AI Studio (or the inline Publish button in chat) to deploy the compiled storefront + Express API server (`npm run build` → `npm start`).
3. Copy your live published HTTPS URL (e.g. `https://ais-pre-...run.app` or your assigned Cloud Run URL).
4. **Authorize the domain in Firebase:**
   - Open [Firebase Console](https://console.firebase.google.com/) → project `parabolic-aegis-s3zd3` → **Authentication** → **Settings** → **Authorized domains**.
   - Click **Add domain** and paste your live hostname (without `https://`) so Google Sign-In and email links work for all testers.
5. **Confirm Razorpay Test Webhook URL:**
   - In Razorpay Dashboard (Test Mode) → **Account & Settings** → **Webhooks**, confirm the endpoint URL is `<your-live-url>/api/payments/webhook` with your configured webhook secret.
6. Run **Seed Baseline Catalog** once (Section 3 below) so all 17 garments live in Firestore.

### Option B: Free External Host (Render / Railway / Fly.io)
1. Connect your GitHub repository to a free Node web service.
2. Configure build & start commands:
   - **Build command:** `npm run build`
   - **Start command:** `npm start`
3. Copy your `.env` secrets into the host's **Environment Variables** settings, plus set:
   - `NODE_ENV=production`
   - `APP_URL=https://<your-hosted-domain>`
4. Add `<your-hosted-domain>` to Firebase Authentication **Authorized domains** and point your Razorpay Test Webhook to `https://<your-hosted-domain>/api/payments/webhook`.

---

## 2. How to Generate & Wire `CRON_SECRET` (Optional · Free)

`CRON_SECRET` is a shared password you create yourself so only an authorized scheduler can call `POST /api/scheduler/abandoned-carts`.

1. **Generate a 64-character random hex secret** (run once in any terminal):
   ```bash
   openssl rand -hex 32
   ```
   *(Or use Node: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)*.
2. Add it to your server environment / AI Studio Secrets:
   ```env
   CRON_SECRET=<paste-64-char-hex-string>
   ```
   Restart the server and confirm `/api/health` shows `"scheduler": true`.
3. **Optional free cron trigger (`cron-job.org`):**
   - Method: `POST`
   - URL: `<your-live-url>/api/scheduler/abandoned-carts`
   - Headers: `x-cron-secret: <your-CRON_SECRET>` and `Content-Type: application/json`
   - Body: `{ "dryRun": false, "inactiveAfterHours": 24, "carts": [] }` *(note: on Firebase Starter Tier without `firebase-admin` server DB reads, external pings verify/execute against any `carts` passed in the body; to sweep live Firestore `abandoned_carts`, run the sweep from `/admin` where the browser supplies your live Firestore cart list)*

---

## 3. How to Run "Seed Baseline Catalog"

1. Sign in to the storefront at `/account` using your super-admin email (`piyush.singhal.2004@gmail.com`) via Google Sign-In (already email-verified).
2. Navigate to **`/admin`** in the address bar (legacy `#admin` also redirects automatically).
3. On the **Overview** dashboard, a dark banner at the top reads **"Catalog Not Yet Seeded in Firestore"** with a white button labelled **`Seed Baseline Catalog`**.
4. Click **`Seed Baseline Catalog`** once and wait ~2 seconds for confirmation (`Seeded 17 products, 4 collections, and ... campaigns.`).
5. Visit **`/admin/settings`** right after to update store contact details, tax rate, shipping thresholds, and legal details if desired.

---

## 4. Tester Smoke-Test Checklist
- **Storefront & SEO:** Open `/`, `/collections`, `/collection/outerwear`, `/product/storm-flap-shell-coat`, `/lookbook`, `/legal/privacy`, `/robots.txt`, `/sitemap.xml`.
- **Auth & Gate:** Verify `/checkout` and Virtual Try-On prompt unauthenticated testers to sign in before proceeding.
- **Razorpay Test Checkout:** Add an item to bag, sign in, check out with a Razorpay test card / UPI (`success@razorpay`), verify order appears in `/account/orders` and `/admin/orders`.
- **Resend Sandbox Note:** Because `RESEND_FROM_EMAIL` uses Resend's free `onboarding@resend.dev` sender without a custom domain, transactional emails deliver only to your own verified Resend account email during testing.
