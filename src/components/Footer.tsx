import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { AudienceSegment } from '../types';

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
  onOpenArchive: (segment?: AudienceSegment) => void;
  onOpenLookbook: () => void;
  onOpenStylist: () => void;
  onOpenBag: () => void;
  onOpenAccount: () => void;
  onScrollToSection: (id: string) => void;
  onShowInfoNotice: (notice: FooterInfoNotice) => void;
}

export function Footer({
  supportEmail = 'concierge@vanta-archive.in',
  headquarters = 'Mumbai, Maharashtra, India',
  onOpenArchive,
  onOpenLookbook,
  onOpenStylist,
  onOpenBag,
  onOpenAccount,
  onScrollToSection,
  onShowInfoNotice,
}: FooterProps) {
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
                    onClick={() =>
                      onShowInfoNotice({
                        title: 'Shipping Across India',
                        body: 'Complimentary insured standard shipping on orders above ₹10,000 (₹450 below threshold). Priority air dispatch is available for ₹750 across metro pin codes with 48-hour dispatch from Mumbai.',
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
                        body: 'Unworn garments with original archive seals intact are eligible for complimentary size exchange or return pickup within 14 days of delivery across India. Orders in placed status can also be cancelled directly inside Account → Orders.',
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
                        title: 'Mumbai Showroom & Studio',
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
                <li className="pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice({
                        title: 'Client Concierge',
                        body: `Direct client support, styling inquiries, and stock availability requests are handled by our studio team at ${supportEmail} (${headquarters}).`,
                        copyValue: supportEmail,
                        copyLabel: 'Copy Email Address',
                      })
                    }
                    className="group inline-flex items-center gap-1.5 text-left text-xs tracking-[0.04em] text-[#EAE6DE] transition-colors hover:text-[#B6B0A7]"
                  >
                    <span>{supportEmail}</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Legal & Customer Trust Links */}
        <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#F2F0EB]/12 pt-6 text-[11px] uppercase tracking-[0.16em] text-[#B6B0A7]">
          <button
            type="button"
            onClick={() =>
              onShowInfoNotice({
                title: 'Privacy Policy',
                body: `Signed-in client profiles, saved addresses, wishlists, order history, verified reviews, and loyalty balances are securely persisted in Google Firebase Firestore. Guest bags and display preferences remain in your browser localStorage. Optional AI styling queries send garment metadata only—never personal payment or account credentials. Contact ${supportEmail} for privacy or account export requests.`,
              })
            }
            className="transition-colors hover:text-[#F2F0EB]"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() =>
              onShowInfoNotice({
                title: 'Terms & Conditions',
                body: `All prices on VANTA Archive 04 are listed in Indian Rupees (INR), inclusive of applicable taxes. This storefront operates in Demonstration Checkout Mode: placing an order records a full persisted order reference in your account history without processing any live payment card debit.`,
              })
            }
            className="transition-colors hover:text-[#F2F0EB]"
          >
            Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() =>
              onShowInfoNotice({
                title: 'Cancellation & Refunds',
                body: 'Orders in "placed" status can be cancelled immediately from Account → Orders prior to dispatch. Because Demonstration Checkout Mode does not process monetary charges, cancellation restores order status cleanly without external bank settlement.',
              })
            }
            className="transition-colors hover:text-[#F2F0EB]"
          >
            Cancellation &amp; Refunds
          </button>
          <button
            type="button"
            onClick={() =>
              onShowInfoNotice({
                title: 'Cookies & Local Storage',
                body: 'VANTA uses essential browser localStorage to retain your shopping bag, checkout draft, style profile, and guest wishlist across refreshes. Firebase Authentication stores session tokens strictly for account sign-in. Zero third-party advertising trackers are loaded.',
              })
            }
            className="transition-colors hover:text-[#F2F0EB]"
          >
            Cookies &amp; Storage
          </button>
        </div>

        {/* Bottom Copyright & Region Bar */}
        <div className="mt-6 flex flex-col gap-4 border-t border-[#F2F0EB]/12 pt-6 text-[11px] uppercase tracking-[0.18em] text-[#B8B2A8] sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 VANTA Studio · {headquarters}</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[#C4BEB4]">
            <span>India / INR (₹)</span>
            <span aria-hidden="true" className="text-[#A39D94]">
              ·
            </span>
            <span>Demonstration Checkout Mode · No Live Debit</span>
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
