import { AudienceSegment } from '../types';

interface FooterProps {
  onOpenArchive: (segment?: AudienceSegment) => void;
  onOpenLookbook: () => void;
  onOpenAccount: () => void;
  onScrollToSection: (id: string) => void;
  onShowInfoNotice: (title: string, body: string) => void;
}

export function Footer({
  onOpenArchive,
  onOpenLookbook,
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
            <p className="mt-6 max-w-xs text-sm leading-relaxed text-[#898989]">
              Contemporary minimalist streetwear built around heavyweight fabric density, architectural volume, and gender-inclusive proportion.
            </p>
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
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    All Collections
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenArchive('men')}
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    Men
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenArchive('women')}
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    Women
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onScrollToSection('new-arrivals')}
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    New Arrivals
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B6B0A7]">
                About VANTA
              </h3>
              <ul className="mt-5 space-y-3 text-sm text-[#F2F0EB]/85">
                <li>
                  <button
                    type="button"
                    onClick={onOpenLookbook}
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    AW26 Lookbook
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice(
                        'Textile & Construction Notes',
                        'Archive 04 focuses on heavyweight cotton jersey, dense brushed fleece, structured wool blends, and weather-resistant outerwear shells. Exact fabric weights (GSM), composition, and care notes are published on each product page.'
                      )
                    }
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    Fabric Archive
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice(
                        'Showroom & Stockists',
                        'Private fitting appointments and showroom details will be published ahead of official launch. [Showroom address and hours pending launch finalization.]'
                      )
                    }
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    Stockists & Studio
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onScrollToSection('newsletter')}
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    Newsletter
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B6B0A7]">
                Support
              </h3>
              <ul className="mt-5 space-y-3 text-sm text-[#F2F0EB]/85">
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice(
                        'Shipping Across India',
                        'Complimentary standard shipping on orders above ₹10,000 (₹450 below threshold). Priority air dispatch is available for ₹750 across metro pin codes.'
                      )
                    }
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    Shipping & Delivery
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice(
                        'Returns & Exchanges',
                        'Unworn garments with original archive tags may be exchanged or returned within 14 days of delivery across India.'
                      )
                    }
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    Returns & Exchanges
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice(
                        'Sizing & Fit Guide',
                        'All VANTA cuts are intentionally relaxed and gender-inclusive. Take your usual size for the campaign silhouette, or size down one step for a closer shoulder line.'
                      )
                    }
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    Fit & Sizing
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    Saved Wishlist
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B6B0A7]">
                Connect
              </h3>
              <ul className="mt-5 space-y-3 text-sm text-[#F2F0EB]/85">
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice(
                        'Official Channels',
                        'VANTA social channels are being finalized ahead of public launch. Verified handles will be linked here once live.'
                      )
                    }
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    Instagram (Pending)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice(
                        'Official Channels',
                        'VANTA social channels are being finalized ahead of public launch. Verified handles will be linked here once live.'
                      )
                    }
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    X / Twitter (Pending)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      onShowInfoNotice(
                        'Official Channels',
                        'VANTA campaign film channels are being finalized ahead of public launch. Verified links will be published here once live.'
                      )
                    }
                    className="transition-colors hover:text-[#B6B0A7]"
                  >
                    YouTube (Pending)
                  </button>
                </li>
                <li>
                  <span className="text-xs leading-relaxed text-[#898989]">
                    Support email pending domain setup
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Legal & Customer Trust Links (matches real configured operations) */}
        <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#F2F0EB]/12 pt-6 text-[11px] uppercase tracking-[0.16em] text-[#B6B0A7]">
          <button
            type="button"
            onClick={() =>
              onShowInfoNotice(
                'Privacy Policy (Draft)',
                'VANTA stores account profiles, saved addresses, wishlists, orders, reviews, and loyalty records in Google Firebase Firestore when you sign in. Guest shopping bags and preferences stay in browser localStorage. Optional AI styling requests send garment specs and your prompt to the server without personal identifiers. [Pending final legal review: registered entity name, Grievance Officer contact, and data retention schedule.]'
              )
            }
            className="transition-colors hover:text-[#F2F0EB]"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() =>
              onShowInfoNotice(
                'Terms & Conditions (Draft)',
                'This preview storefront currently records orders in Demonstration / Unpaid mode with no live payment debit. Pricing is listed in INR. Promo codes, gift cards, and loyalty rewards are governed by rules configured in the store admin console. [Pending final legal review: registered corporate entity, GSTIN, governing law, and commercial terms prior to live launch.]'
              )
            }
            className="transition-colors hover:text-[#F2F0EB]"
          >
            Terms & Conditions
          </button>
          <button
            type="button"
            onClick={() =>
              onShowInfoNotice(
                'Cancellation & Refunds (Draft)',
                'Orders in "placed" status may be cancelled directly from your Account → Orders view before fulfillment begins. Because no live payment gateway is connected in this preview, no monetary refund is initiated automatically. [Pending launch configuration: finalized return window, refund SLA, and payment provider settlement terms.]'
              )
            }
            className="transition-colors hover:text-[#F2F0EB]"
          >
            Cancellation & Refunds
          </button>
          <button
            type="button"
            onClick={() =>
              onShowInfoNotice(
                'Cookies & Local Storage',
                'VANTA uses essential browser localStorage to retain your shopping bag, checkout draft, style preferences, wishlist (when signed out), and referral code capture before sign-in. Firebase Authentication manages session state strictly for sign-in functionality. No third-party advertising trackers are loaded.'
              )
            }
            className="transition-colors hover:text-[#F2F0EB]"
          >
            Cookies & Storage
          </button>
        </div>

        {/* Bottom Copyright & Region Bar */}
        <div className="mt-6 flex flex-col gap-4 border-t border-[#F2F0EB]/10 pt-6 text-[11px] uppercase tracking-[0.18em] text-[#898989] sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 VANTA Studio. All Rights Reserved.</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[#B6B0A7]">
            <span>India / INR (₹)</span>
            <span aria-hidden="true" className="text-[#898989]">
              ·
            </span>
            <span>Demonstration Checkout Mode · No Real Payment Processed</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
