import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { AudienceSegment, StoreSettings } from '../types';
import { LegalDocumentId } from '../utils/collectionRouting';

export interface FooterInfoNotice {
  title: string;
  body: string;
  copyValue?: string;
  copyLabel?: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface FooterProps {
  supportEmail?: string;
  headquarters?: string;
  settings?: StoreSettings;
  onOpenArchive: (segment?: AudienceSegment) => void;
  onOpenLookbook: () => void;
  onOpenStylist: () => void;
  onOpenBag: () => void;
  onOpenAccount: () => void;
  onTrackOrder?: () => void;
  onOpenContact: () => void;
  onOpenLegal: (docId: LegalDocumentId) => void;
  onScrollToSection: (id: string) => void;
  onShowInfoNotice: (notice: FooterInfoNotice) => void;
}

export function Footer({
  supportEmail = 'piyush.singhal.2004@gmail.com',
  headquarters = 'Jaipur, Rajasthan',
  settings,
  onOpenArchive,
  onOpenLookbook,
  onOpenStylist,
  onOpenBag,
  onOpenAccount,
  onTrackOrder,
  onOpenContact,
  onOpenLegal,
  onScrollToSection,
  onShowInfoNotice,
}: FooterProps) {
  const returnDays = settings?.returnWindowDays ?? 14;
  const instagramHref =
    settings?.instagramUrl && settings.instagramUrl.startsWith('https://')
      ? settings.instagramUrl
      : undefined;
  return (
    <footer className="border-t border-[#F2F0EB]/12 bg-[#080808] text-[#F2F0EB]">
      <div className="mx-auto w-full max-w-[1600px] px-5 py-16 md:px-10 md:py-20 lg:px-12">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <div className="font-display text-5xl font-bold uppercase tracking-[0.12em] text-[#F2F0EB] md:text-6xl">
              VANTA
            </div>
            <p className="mt-3 text-[11px] uppercase tracking-[0.24em] text-[#B6B0A7]">
              Wear Your Identity.
            </p>
            <p className="mt-6 max-w-xs text-sm leading-relaxed text-[#B8B2A8]">
              Contemporary minimalist streetwear built around heavyweight fabric density, architectural volume, and gender-inclusive proportion.
            </p>
            <div className="mt-6 border-t border-[#F2F0EB]/10 pt-5 text-xs text-[#C4BEB4]">
              <p className="font-mono-tabular uppercase tracking-[0.16em] text-[#9E988F]">
                Atelier &amp; Dispatch
              </p>
              <p className="mt-1.5 text-[#EAE6DE]">{headquarters}</p>
              {settings?.legalEntityName && (
                <p className="mt-1 text-[#B8B2A8]">{settings.legalEntityName}</p>
              )}
              {settings?.gstin && (
                <p className="mt-0.5 font-mono-tabular text-[11px] text-[#B8B2A8]">
                  GSTIN: {settings.gstin}
                </p>
              )}
              {settings?.supportPhone && (
                <p className="mt-1 font-mono-tabular text-[#EAE6DE]">{settings.supportPhone}</p>
              )}
              {settings?.businessHours && (
                <p className="mt-0.5 text-[#B8B2A8]">{settings.businessHours}</p>
              )}
            </div>
          </div>

          {/* Link Columns */}
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-4 lg:col-span-8">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B6B0A7]">
                Shop
              </h3>
              <ul className="mt-5 space-y-3 text-sm text-[#F2F0EB]/85">
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenArchive('all')}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    All Collections
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenArchive('men')}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Men
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenArchive('women')}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Women
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onScrollToSection('new-arrivals')}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    New Arrivals
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B6B0A7]">
                House
              </h3>
              <ul className="mt-5 space-y-3 text-sm text-[#F2F0EB]/85">
                <li>
                  <button
                    type="button"
                    onClick={onOpenLookbook}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    AW26 Lookbook
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenStylist}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Personal Stylist
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice({
                        title: 'Textile & Fabric Archive',
                        body: 'Archive 04 centres on 320 GSM carded organic jersey, 500–520 GSM brushed loopback cotton, 5-gauge extra-fine Australian merino knitwear, 14.5 oz Okayama shuttle-loomed selvedge denim, and 3-layer bonded nylon shells. Complete fabric origin and care specifications live on each garment page.',
                        actionLabel: 'Browse Full Archive',
                        onAction: () => onOpenArchive('all'),
                      })
                    }
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Fabric Archive
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onScrollToSection('newsletter')}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Private Releases
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B6B0A7]">
                Client Care
              </h3>
              <ul className="mt-5 space-y-3 text-sm text-[#F2F0EB]/85">
                <li>
                  <button
                    type="button"
                    onClick={onTrackOrder ?? onOpenAccount}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Track Order
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice({
                        title: 'Shipping Across India',
                        body: `Complimentary insured standard shipping on orders above ₹10,000 (₹450 below threshold). Priority air dispatch is available for ₹750 across metro pin codes with 48-hour dispatch from ${headquarters}.`,
                        actionLabel: 'Open Shopping Bag',
                        onAction: onOpenBag,
                      })
                    }
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Shipping &amp; Dispatch
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice({
                        title: 'Returns & Exchanges',
                        body: `Unworn garments with original archive seals intact are eligible for complimentary size exchange or return pickup within ${returnDays} days of delivery across India. Orders in placed status can also be cancelled directly inside Account → Orders.`,
                        actionLabel: 'Open My Orders',
                        onAction: onOpenAccount,
                      })
                    }
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Returns &amp; Exchanges
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice({
                        title: 'Sizing & Fit Guide',
                        body: 'VANTA cuts are intentionally relaxed with architectural shoulder drop. Take your regular size for our runway silhouette, or consult the detailed centimetre garment table on any product page and run Virtual Fit Preview.',
                        actionLabel: 'Consult AI Stylist',
                        onAction: onOpenStylist,
                      })
                    }
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Fit &amp; Sizing
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Account &amp; Wishlist
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenContact}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Report an Issue
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B6B0A7]">
                Concierge
              </h3>
              <ul className="mt-5 space-y-3 text-sm text-[#F2F0EB]/85">
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice({
                        title: `${headquarters.split(',')[0].trim() || 'Jaipur'} Studio Appointments`,
                        body: `Private Archive 04 fittings operate by appointment out of ${headquarters}, Tuesday through Sunday (11:00–19:30 IST). Contact Client Concierge at ${supportEmail} for garment measurements or fitting bookings.`,
                        copyValue: supportEmail,
                        copyLabel: 'Copy Concierge Email',
                      })
                    }
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Studio Appointments
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice({
                        title: 'Archive & Press Lookbook',
                        body: 'Explore high-resolution seasonal editorial campaigns, garment plates, and fabric dossiers curated inside the VANTA Lookbook archive.',
                        actionLabel: 'Open Lookbook',
                        onAction: onOpenLookbook,
                      })
                    }
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Editorial Dispatches
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenBag}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Shopping Bag
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenContact}
                    className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
                  >
                    Contact &amp; Support
                  </button>
                </li>
                <li className="pt-1">
                  <button
                    type="button"
                    onClick={onOpenContact}
                    className="group inline-flex items-center gap-1.5 text-left text-xs tracking-[0.04em] text-[#EAE6DE] transition-colors hover:text-[#B6B0A7]"
                  >
                    <span>{supportEmail}</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                </li>
                {instagramHref && (
                  <li>
                    <a
                      href={instagramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex items-center gap-1.5 text-xs tracking-[0.04em] text-[#EAE6DE] transition-colors hover:text-[#B6B0A7]"
                    >
                      <span>Instagram</span>
                      <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>

        {/* Legal & Customer Trust Links */}
        <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#F2F0EB]/12 pt-6 text-[11px] uppercase tracking-[0.16em] text-[#B6B0A7]">
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
          >
            Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('cancellations-refunds')}
            className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
          >
            Cancellation &amp; Refunds
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('cookies')}
            className="vanta-link-underline transition-colors hover:text-[#F2F0EB]"
          >
            Cookies &amp; Storage
          </button>
        </div>

        {(settings?.grievanceOfficerName || settings?.grievanceOfficerEmail) && (
          <div className="mt-4 text-[11px] text-[#B8B2A8]">
            Grievance Officer:{' '}
            <span className="text-[#EAE6DE]">
              {[settings.grievanceOfficerName, settings.grievanceOfficerEmail]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        )}

        {/* Bottom Copyright & Region Bar */}
        <div className="mt-6 flex flex-col gap-4 border-t border-[#F2F0EB]/12 pt-6 text-[11px] uppercase tracking-[0.18em] text-[#B8B2A8] sm:flex-row sm:items-center sm:justify-between">
          <span>
            © 2026 {settings?.legalEntityName || 'VANTA Studio'} · {headquarters}
          </span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[#C4BEB4]">
            <span>India / INR (₹)</span>
            <span aria-hidden="true" className="text-[#A39D94]">
              ·
            </span>
            <span>Razorpay Verified Checkout & COD</span>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="vanta-link-underline inline-flex items-center gap-1.5 text-[#F2F0EB] transition-opacity hover:opacity-75"
              aria-label="Scroll back to top"
            >
              <span>Top</span>
              <ArrowUp className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
