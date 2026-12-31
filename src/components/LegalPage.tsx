import { ArrowLeft, ArrowUpRight, Check, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { StoreSettings } from '../types';
import { LegalDocumentId } from '../utils/collectionRouting';

interface LegalPageProps {
  documentId: LegalDocumentId;
  settings: StoreSettings;
  onSelectDocument: (docId: LegalDocumentId) => void;
  onReturnHome: () => void;
  onOpenAccountOrders: () => void;
}

interface LegalSectionBlock {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

interface LegalDocumentContent {
  id: LegalDocumentId;
  code: string;
  tabLabel: string;
  title: string;
  subtitle: string;
  effectiveDate: string;
  sections: LegalSectionBlock[];
}

const LEGAL_TABS: { id: LegalDocumentId; label: string }[] = [
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms & Conditions' },
  { id: 'cancellations-refunds', label: 'Cancellation & Refunds' },
  { id: 'cookies', label: 'Cookies & Storage' },
];

function buildLegalDocuments(settings: StoreSettings): Record<LegalDocumentId, LegalDocumentContent> {
  const email = settings.supportEmail || 'piyush.singhal.2004@gmail.com';
  const hq = settings.headquarters || 'Jaipur, Rajasthan';
  const legalEntity = settings.legalEntityName || 'VANTA Studio';
  const returnDays = settings.returnWindowDays ?? 14;
  const thresholdInr = (settings.freeShippingThresholdInr ?? 10000).toLocaleString('en-IN');

  return {
    privacy: {
      id: 'privacy',
      code: 'DOC 01 · PRIVACY',
      tabLabel: 'Privacy Policy',
      title: 'Privacy Policy',
      subtitle:
        'How VANTA collects, stores, and protects account, order, styling, and virtual try-on data.',
      effectiveDate: '31 December 2026',
      sections: [
        {
          id: 'overview',
          heading: '1. Scope & Data Controller',
          paragraphs: [
            `This Privacy Policy explains how ${legalEntity} (${hq}) handles personal information collected when you browse the VANTA storefront, create a verified client account, place test or live orders, subscribe to release dispatches, or use AI styling and virtual try-on features.`,
            `For privacy questions, correction requests, or data deletion inquiries, contact ${email}.`,
          ],
        },
        {
          id: 'data-collected',
          heading: '2. Information We Collect',
          paragraphs: [
            'We collect only the information required to operate storefront accounts, checkout verification, and garment fit guidance:',
          ],
          bullets: [
            'Account & Profile Details: Display name, verified email address, optional phone number, saved shipping addresses, and style preferences.',
            'Orders, Rewards & Gift Cards: Line-item summaries, delivery method, server-verified totals, payment status references, gift card codes, and loyalty ledger entries.',
            'AI & Virtual Try-On Inputs: Search or stylist text prompts (scoped to catalog metadata only) and user-uploaded try-on photographs.',
            'Technical & Rate-Limiting Telemetry: Short-lived error summaries and salted hashed counters in Upstash Redis to protect routes from abuse.',
          ],
        },
        {
          id: 'virtual-tryon-privacy',
          heading: '3. Ephemeral Virtual Try-On Handling',
          paragraphs: [
            'Uploading a photo to Virtual Try-On requires explicit opt-in consent prior to submission. Photos are validated in memory (format, magic bytes, dimensions, and size limits) and transmitted securely over HTTPS to the configured inference provider solely to render your garment preview.',
            'VANTA does not write uploaded portraits to server disk or publish them to public URLs. Short-lived result deduplication caches store previews strictly for repeat-request efficiency.',
          ],
        },
        {
          id: 'processors',
          heading: '4. Infrastructure & Service Providers',
          paragraphs: [
            'Core capabilities rely on vetted infrastructure partners with server-side credential isolation:',
          ],
          bullets: [
            'Google Firebase Authentication & Cloud Firestore for verified identity and per-user data isolation enforced by security rules.',
            'Upstash Redis for distributed API rate limiting, response caching, and immediate newsletter unsubscribe suppression.',
            'Razorpay for payment checkout and webhook signature verification (test mode or live mode depending on deployment configuration).',
            'Shiprocket / courier integrations for shipment dispatch and live tracking status lookups.',
            'Resend for transactional order confirmations, cart recovery links, and one-click unsubscribe headers.',
            'Google Gemini API (server-side) for catalog search interpretation, styling pairings, and fit assistance.',
          ],
        },
        {
          id: 'rights',
          heading: '5. Your Controls & Opt-Out Rights',
          paragraphs: [
            'You can review or edit your profile, shipping addresses, and email/abandoned-cart preferences inside Account → Profile and Account → Preferences at any time.',
            `Every marketing or recovery dispatch contains a signed one-click unsubscribe link and RFC 8058 mail header that immediately places your hashed address on our suppression list. To request full account removal, write to ${email}.`,
          ],
        },
      ],
    },
    terms: {
      id: 'terms',
      code: 'DOC 02 · TERMS',
      tabLabel: 'Terms & Conditions',
      title: 'Terms & Conditions',
      subtitle:
        'Conditions governing storefront access, verified checkout flows, AI tools, and intellectual property.',
      effectiveDate: '31 December 2026',
      sections: [
        {
          id: 'acceptance',
          heading: '1. Storefront & Platform Scope',
          paragraphs: [
            `By accessing or using VANTA (${hq}), you agree to these Terms & Conditions. When Razorpay operates in Test Mode or Demonstration Mode, orders placed through the platform serve showcase, portfolio, and staging verification purposes without live monetary settlement.`,
          ],
        },
        {
          id: 'accounts',
          heading: '2. Accounts & Verified Access',
          paragraphs: [
            'Browsing the catalog, using instant keyword filtering, and preparing a shopping bag do not require an account. However, accessing checkout, submitting payments, using AI discovery/styling endpoints, and generating Virtual Try-On previews require signing in with a verified email address.',
            'You are responsible for maintaining the confidentiality of your login credentials and ensuring shipping contact information you enter is accurate.',
          ],
        },
        {
          id: 'pricing-availability',
          heading: '3. Pricing, Quotes & Inventory',
          paragraphs: [
            `All prices are denominated in Indian Rupees (INR) and reflect ${settings.taxInclusive ? `tax-inclusive (${settings.taxRatePercent ?? 12}% GST)` : 'pre-tax'} storefront pricing. Complimentary standard shipping applies on orders above ₹${thresholdInr}.`,
            'Final bag subtotals, promo discounts, shipping charges, gift card redemptions, and loyalty deductions are verified server-side prior to order confirmation. Inventory reservations are held temporarily during checkout and released automatically if payment is cancelled or incomplete.',
          ],
        },
        {
          id: 'ai-and-tryon',
          heading: '4. AI Styling & Virtual Try-On Disclaimers',
          paragraphs: [
            'AI outfit pairings, size guidance, and Virtual Try-On composites are visual aids and approximations. Garment drape, tone, and exact proportions vary by individual posture, lighting, and textile weight.',
            'Only upload photographs that you own or have explicit permission to process, and avoid automated scraping or high-volume requests across protected endpoints.',
          ],
        },
        {
          id: 'governing-law',
          heading: '5. Intellectual Property & Governing Law',
          paragraphs: [
            `All VANTA wordmarks, lookbook photography, typography layouts, and application code remain the property of ${legalEntity}.`,
            `These terms are governed by the laws of India, with primary operational correspondence handled in ${hq} via ${email}.`,
          ],
        },
      ],
    },
    'cancellations-refunds': {
      id: 'cancellations-refunds',
      code: 'DOC 03 · RETURNS & REFUNDS',
      tabLabel: 'Cancellation & Refunds',
      title: 'Cancellation & Refunds',
      subtitle:
        'Pre-dispatch cancellations, return eligibility windows, exchanges, and payment refund handling.',
      effectiveDate: '31 December 2026',
      sections: [
        {
          id: 'cancellation',
          heading: '1. Order Cancellation Before Dispatch',
          paragraphs: [
            'Orders currently in "Placed" status (prior to courier handover or packing) can be cancelled directly from Account → Orders → Order Detail.',
            'Cancelled orders automatically release reserved garment inventory and stop any further dispatch processing.',
          ],
        },
        {
          id: 'returns-window',
          heading: `2. ${returnDays}-Day Return & Exchange Window`,
          paragraphs: [
            `Eligible unworn garments may be requested for size exchange or return within ${returnDays} calendar days of delivery, subject to studio inspection:`,
          ],
          bullets: [
            'Garments must be unworn, unwashed, free of perfume/alterations, and carry intact VANTA archive seals and woven labels.',
            'Footwear returns must include the original protective dust bag and undamaged archive box.',
            'Custom alterations or items marked final archive edition are non-returnable unless received damaged.',
          ],
        },
        {
          id: 'refund-settlement',
          heading: '3. Refund Processing & Verification',
          paragraphs: [
            'For orders settled through Razorpay (including Test Mode test cards/UPI), refunds are triggered back to the original payment instrument via the server-verified Razorpay Refund API once approved by an administrator.',
            'Standard bank settlement typically reflects within 5–7 business days depending on the issuing bank. For demonstration/unpaid preview orders, cancellation updates status immediately in your account with no external bank transaction required.',
          ],
        },
        {
          id: 'assistance',
          heading: '4. Concierge Support',
          paragraphs: [
            `If a parcel arrives with transit damage or an incorrect size, email ${email} with your order reference (e.g. VN-...) within 48 hours of receipt so our ${hq} studio can prioritize resolution.`,
          ],
        },
      ],
    },
    cookies: {
      id: 'cookies',
      code: 'DOC 04 · COOKIES & STORAGE',
      tabLabel: 'Cookies & Storage',
      title: 'Cookies & Storage',
      subtitle:
        'Essential browser storage, authentication tokens, and zero third-party ad tracking.',
      effectiveDate: '31 December 2026',
      sections: [
        {
          id: 'essential-storage',
          heading: '1. Strictly Necessary Browser Storage',
          paragraphs: [
            'VANTA relies on minimal essential browser storage so storefront state works reliably across reloads without intrusive cookie banners or third-party ad trackers:',
          ],
          bullets: [
            'Shopping Bag & Checkout Draft (localStorage): Keeps your selected sizes, colourways, and incomplete delivery form fields across refreshes.',
            'Guest Wishlist & Style Profile (localStorage): Stores saved items and fit preferences prior to sign-in; verified accounts sync these to Cloud Firestore.',
            'Referral & Newsletter State (localStorage): Remembers an entered referral code until applied in Account and tracks your recent newsletter signup state.',
          ],
        },
        {
          id: 'auth-payments',
          heading: '2. Authentication & Payment Sessions',
          paragraphs: [
            'Google Firebase Authentication stores encrypted session state in browser IndexedDB/localStorage solely to keep you signed in securely and refresh RS256 ID tokens.',
            'When Razorpay Checkout opens during checkout, Razorpay loads its own isolated payment script (`checkout.razorpay.com`) strictly for completing the payment modal interaction.',
          ],
        },
        {
          id: 'no-ad-trackers',
          heading: '3. Zero Advertising Pixels',
          paragraphs: [
            'VANTA currently loads zero third-party behavioral advertising pixels, cross-site retargeting beacons, or behavioral data brokers.',
          ],
        },
        {
          id: 'manage-storage',
          heading: '4. Managing or Clearing Storage',
          paragraphs: [
            `You may clear local browser storage at any time via your browser Site Data settings. Doing so clears any guest bag items stored only on this device while preserving orders and wishlists saved inside your signed-in VANTA account. Questions can be sent to ${email}.`,
          ],
        },
      ],
    },
  };
}

export function LegalPage({
  documentId,
  settings,
  onSelectDocument,
  onReturnHome,
  onOpenAccountOrders,
}: LegalPageProps) {
  const docs = buildLegalDocuments(settings);
  const activeDoc = docs[documentId] ?? docs.privacy;
  const supportEmail = settings.supportEmail || 'piyush.singhal.2004@gmail.com';
  const headquarters = settings.headquarters || 'Jaipur, Rajasthan';

  return (
    <div className="min-h-screen bg-[#F2F0EB] text-[#111111]">
      {/* Dark Masthead */}
      <section className="bg-[#080808] pt-24 pb-12 text-[#F2F0EB] md:pt-32 md:pb-16">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2F0EB]/14 pb-6">
            <button
              type="button"
              onClick={onReturnHome}
              className="inline-flex items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#B6B0A7] transition-colors hover:text-[#F2F0EB]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Storefront</span>
            </button>
            <span className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#B6B0A7]">
              {activeDoc.code} · Effective {activeDoc.effectiveDate}
            </span>
          </div>

          <motion.div
            key={activeDoc.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="mt-9 max-w-4xl"
          >
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#B6B0A7]">
              Legal &amp; Client Trust
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.8rem,6vw,5.2rem)] font-bold uppercase leading-[0.88] text-[#F2F0EB]">
              {activeDoc.title}
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#C4BEB4]">
              {activeDoc.subtitle}
            </p>
          </motion.div>

          {/* Document Switcher Tabs */}
          <nav
            aria-label="Legal documents"
            className="mt-10 flex flex-wrap gap-2 border-t border-[#F2F0EB]/14 pt-6"
          >
            {LEGAL_TABS.map((tab) => {
              const active = tab.id === activeDoc.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectDocument(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                    active
                      ? 'bg-[#F2F0EB] text-[#080808]'
                      : 'border border-[#F2F0EB]/20 text-[#C4BEB4] hover:border-[#F2F0EB]/50 hover:text-[#F2F0EB]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Body Content */}
      <section className="mx-auto w-full max-w-[1600px] px-5 py-12 md:px-10 md:py-16 lg:px-12">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left: Sidebar Summary & Quick Jump */}
          <aside className="lg:col-span-4">
            <div className="border border-[#111111]/15 bg-[#EAE6DE] p-6 md:p-7 lg:sticky lg:top-28">
              <p className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#595651]">
                Sections
              </p>
              <ul className="mt-4 space-y-2.5 border-b border-[#111111]/12 pb-5">
                {activeDoc.sections.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(sec.id)?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                      }}
                      className="block text-xs font-medium text-[#3B3935] transition-colors hover:text-[#111111]"
                    >
                      {sec.heading}
                    </a>
                  </li>
                ))}
              </ul>

              <div className="mt-5 space-y-3 text-xs text-[#3B3935]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111]" />
                  <div>
                    <p className="font-semibold uppercase tracking-[0.14em] text-[#111111]">
                      {settings.legalEntityName || 'VANTA Studio'}
                    </p>
                    <p className="mt-0.5">{headquarters}</p>
                    {settings.gstin && (
                      <p className="font-mono-tabular mt-0.5 text-[11px] text-[#595651]">
                        GSTIN: {settings.gstin}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111]" />
                  <div>
                    <p className="font-semibold uppercase tracking-[0.14em] text-[#111111]">
                      Client Concierge
                    </p>
                    <a
                      href={`mailto:${supportEmail}`}
                      className="mt-0.5 inline-flex items-center gap-1 underline underline-offset-4 hover:text-[#111111]"
                    >
                      <span>{supportEmail}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {(settings.grievanceOfficerName || settings.grievanceOfficerEmail) && (
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111]" />
                    <div>
                      <p className="font-semibold uppercase tracking-[0.14em] text-[#111111]">
                        Grievance Officer
                      </p>
                      <p className="mt-0.5">
                        {[settings.grievanceOfficerName, settings.grievanceOfficerEmail]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {activeDoc.id === 'cancellations-refunds' && (
                <button
                  type="button"
                  onClick={onOpenAccountOrders}
                  className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
                >
                  <span>Manage My Orders</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </aside>

          {/* Right: Structured Policy Copy */}
          <div className="space-y-10 lg:col-span-8">
            {activeDoc.sections.map((section) => (
              <article
                key={section.id}
                id={section.id}
                className="scroll-mt-28 border-t border-[#111111]/14 pt-8 first:border-t-0 first:pt-0"
              >
                <h2 className="font-display text-2xl font-bold uppercase tracking-[0.01em] text-[#111111] md:text-3xl">
                  {section.heading}
                </h2>
                <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-[#3B3935]">
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="mt-4 space-y-2.5 border-l-2 border-[#111111]/20 pl-5 text-sm leading-relaxed text-[#2C2A27]">
                    {section.bullets.map((bullet, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#111111]" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
