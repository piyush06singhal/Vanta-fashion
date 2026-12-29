import { ArrowUpRight } from 'lucide-react';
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
              Contemporary minimalist streetwear designed in Mumbai. Built around heavyweight fabric density, architectural volume, and gender-inclusive proportion.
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
                        'Textile & Mill Standards',
                        'VANTA works with certified organic jersey mills in Tiruppur, tailoring ateliers in Bengaluru and New Delhi, and technical twill weavers in Okayama. Every run is numbered to reduce deadstock.'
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
                        'Mumbai Showroom',
                        'Private appointments for Archive 04 fittings are held Tuesday through Sunday at Kala Ghoda Studio 04, Fort, Mumbai 400001.'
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
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 transition-colors hover:text-[#B6B0A7]"
                  >
                    <span>Instagram</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#898989]" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://x.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 transition-colors hover:text-[#B6B0A7]"
                  >
                    <span>X / Twitter</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#898989]" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://youtube.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 transition-colors hover:text-[#B6B0A7]"
                  >
                    <span>YouTube</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#898989]" />
                  </a>
                </li>
                <li>
                  <span className="text-xs text-[#898989]">care@vantastudio.in</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Region Bar */}
        <div className="mt-16 flex flex-col gap-4 border-t border-[#F2F0EB]/12 pt-8 text-[11px] uppercase tracking-[0.18em] text-[#898989] sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 VANTA Studio. All Rights Reserved.</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[#B6B0A7]">
            <span>India / INR (₹)</span>
            <span aria-hidden="true" className="text-[#898989]">
              ·
            </span>
            <span>Free Standard Shipping Over ₹10,000</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
