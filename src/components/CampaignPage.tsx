import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { CampaignRecord } from '../data/campaigns';
import { Product } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';
import { ArchivePlateFrame } from './ArchivePlateFrame';

interface CampaignPageProps {
  campaigns: CampaignRecord[];
  products: Product[];
  onOpenCampaign: (slug: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickViewProduct: (product: Product) => void;
  onBrowseCollection: () => void;
  onReturnHome: () => void;
}

export function CampaignPage({
  campaigns,
  products,
  onOpenCampaign,
  onOpenProduct,
  onQuickViewProduct,
  onBrowseCollection,
  onReturnHome,
}: CampaignPageProps) {
  const lead = campaigns[0];
  const archive = campaigns.slice(1);
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const mediaY = useTransform(scrollYProgress, [0, 1], ['0%', '12%']);
  const mediaScale = useTransform(scrollYProgress, [0, 1], [1, 1.07]);

  const findProduct = (id: string) => products.find((p) => p.id === id);

  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0EB]">
      {/* Full-Bleed Flagship Campaign Hero */}
      <section
        ref={heroRef}
        aria-labelledby="campaign-hero-title"
        className="relative flex min-h-[92svh] w-full items-end overflow-hidden bg-[#080808]"
      >
        <motion.div
          style={{ y: mediaY, scale: mediaScale }}
          className="absolute inset-0 h-full w-full will-change-transform"
        >
          <EditorialImage
            src={lead.heroImage}
            alt={lead.title}
            objectPosition={lead.heroObjectPosition}
            priority
            className="h-full w-full"
          />
        </motion.div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[#080808] via-[#080808]/60 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#080808]/72 to-transparent"
        />

        <div className="relative z-10 mx-auto w-full max-w-[1600px] px-5 pb-12 pt-32 md:px-10 md:pb-16 lg:px-12 lg:pb-20">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#F2F0EB]/18 pb-5 text-[11px] uppercase tracking-[0.2em]">
            <button
              type="button"
              onClick={onReturnHome}
              className="group inline-flex items-center gap-2 text-[#D0CAC0] transition-colors hover:text-[#F2F0EB]"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>Back to Editorial</span>
            </button>
            <span className="text-[#D0CAC0]">
              Campaign {lead.number} / {lead.season}
            </span>
          </div>

          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-4xl">
              <motion.h1
                id="campaign-hero-title"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                className="font-display text-[clamp(3.25rem,8.6vw,7.75rem)] font-bold uppercase leading-[0.86] tracking-[-0.02em] text-[#F2F0EB] [text-wrap:balance]"
              >
                {lead.title}
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.16, duration: 0.68, ease: [0.16, 1, 0.3, 1] }}
                className="mt-5 max-w-xl text-sm leading-relaxed text-[#D0CAC0] md:text-base"
              >
                {lead.summary}
              </motion.p>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.24, duration: 0.68, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center gap-5 shrink-0"
            >
              <button
                type="button"
                onClick={() => onOpenCampaign(lead.slug)}
                className="group inline-flex h-12 items-center gap-3 border border-[#F2F0EB] bg-[#F2F0EB] px-7 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] whitespace-nowrap transition-colors hover:bg-[#080808] hover:text-[#F2F0EB]"
              >
                <span>Explore Campaign</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
              <button
                type="button"
                onClick={onBrowseCollection}
                className="py-2 text-[11px] font-medium uppercase tracking-[0.2em] text-[#F2F0EB] underline underline-offset-4 transition-opacity hover:opacity-70 whitespace-nowrap"
              >
                Shop Collection
              </button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Flagship Campaign Featured Garments Band */}
      <section className="border-t border-[#F2F0EB]/12 bg-[#111111] py-16 md:py-20">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#F2F0EB]/12 pb-5">
            <div>
              <span className="text-[10px] uppercase tracking-[0.22em] text-[#B6B0A7]">
                Featured in Campaign {lead.number}
              </span>
              <h2 className="mt-1 font-display text-3xl font-bold uppercase text-[#F2F0EB]">
                Key Campaign Pieces
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenCampaign(lead.slug)}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#F2F0EB] underline underline-offset-4 hover:opacity-70"
            >
              <span>View All {lead.plates.length} Plates</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
            {lead.productIds.map((pid) => {
              const p = findProduct(pid);
              if (!p) return null;
              return (
                <div key={p.id} className="group flex flex-col">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(p)}
                    className="relative block aspect-[3/4] w-full overflow-hidden border border-[#F2F0EB]/10 bg-[#1B1B1B] text-left"
                  >
                    <EditorialImage
                      src={p.primaryImage}
                      alt={p.name}
                      objectPosition={p.primaryObjectPosition}
                      className="h-full w-full"
                      imgClassName="group-hover:scale-[1.03]"
                    />
                    <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:opacity-100">
                      <EditorialImage
                        src={p.hoverImage}
                        alt={`${p.name} — detail`}
                        objectPosition={p.hoverObjectPosition}
                        scale={p.hoverScale ?? 1.04}
                        monochrome={p.hoverMonochrome}
                        className="h-full w-full"
                      />
                    </div>
                  </button>
                  <div className="mt-3.5 flex items-start justify-between gap-3 border-t border-[#F2F0EB]/14 pt-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenProduct(p)}
                        className="text-left text-sm font-semibold text-[#F2F0EB] hover:opacity-70"
                      >
                        {p.name}
                      </button>
                      <p className="mt-0.5 text-[11px] uppercase tracking-[0.14em] text-[#B8B2A8]">
                        {p.gsm} · {p.category}
                      </p>
                    </div>
                    <span className="font-mono-tabular shrink-0 text-sm text-[#F2F0EB]">
                      {formatInr(p.priceInr)}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-4 text-[10px] font-medium uppercase tracking-[0.18em]">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(p)}
                      className="text-[#F2F0EB] underline underline-offset-4 hover:opacity-70"
                    >
                      Open Page
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickViewProduct(p)}
                      className="text-[#B6B0A7] hover:text-[#F2F0EB]"
                    >
                      Quick View
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Asymmetric Lookbook Archive Index (Campaigns 03, 02, 01) */}
      <section
        aria-labelledby="lookbook-archive-heading"
        className="bg-[#F2F0EB] py-20 text-[#111111] md:py-28 lg:py-32"
      >
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="flex flex-col gap-5 border-b border-[#111111] pb-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#595651]">
                Visual Repository · AW26
              </span>
              <h2
                id="lookbook-archive-heading"
                className="mt-2 font-display text-[clamp(2.75rem,6vw,5.25rem)] font-bold uppercase leading-[0.88] text-[#111111]"
              >
                Lookbook Archive.
              </h2>
            </div>
            <span className="font-mono-tabular text-xs uppercase tracking-[0.18em] text-[#595651]">
              {String(campaigns.length).padStart(2, '0')} Editorial Editions
            </span>
          </div>

          <div className="mt-14 space-y-20 md:mt-20 md:space-y-28">
            {archive.map((campaign, idx) => {
              const reversed = idx % 2 === 1;
              return (
                <motion.article
                  key={campaign.slug}
                  initial={{ opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.16 }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className="grid grid-cols-1 gap-8 border-b border-[#111111]/15 pb-16 last:border-b-0 last:pb-0 lg:grid-cols-12 lg:items-center lg:gap-12"
                >
                  {/* Cover Plate */}
                  <div
                    className={`lg:col-span-7 ${reversed ? 'lg:order-2 lg:col-start-6' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenCampaign(campaign.slug)}
                      aria-label={`Open ${campaign.title} campaign`}
                      className="group relative block w-full border border-[#111111]/10 bg-[#DDD9D0] text-left"
                    >
                      <ArchivePlateFrame
                        aspectClassName={
                          campaign.coverAspect === 'wide'
                            ? 'aspect-[16/10] w-full'
                            : 'aspect-[4/4.6] sm:aspect-[4/4] w-full'
                        }
                        delay={0.04}
                        parallaxOffset={22}
                      >
                        <EditorialImage
                          src={campaign.heroImage}
                          alt={campaign.title}
                          objectPosition={campaign.heroObjectPosition}
                          className="h-full w-full"
                          imgClassName="group-hover:scale-[1.03]"
                        />
                      </ArchivePlateFrame>
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#080808]/72 via-[#080808]/20 to-transparent px-5 pb-4 pt-12 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                        <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#F2F0EB]">
                          Open Campaign {campaign.number}
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-[#F2F0EB]" />
                      </div>
                    </button>
                  </div>

                  {/* Editorial Narrative Column */}
                  <div
                    className={`flex flex-col justify-between lg:col-span-4 ${
                      reversed ? 'lg:order-1 lg:col-start-1' : 'lg:col-start-9'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#595651]">
                        <span className="font-mono-tabular font-semibold text-[#111111]">
                          Campaign {campaign.number}
                        </span>
                        <span aria-hidden="true">/</span>
                        <span>{campaign.season}</span>
                      </div>

                      <h3 className="mt-4 font-display text-[clamp(2.5rem,4.6vw,4rem)] font-bold uppercase leading-[0.9] text-[#111111] [text-wrap:balance]">
                        {campaign.title}
                      </h3>

                      <p className="mt-4 text-sm leading-relaxed text-[#3B3935]">
                        {campaign.summary}
                      </p>

                      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#111111]/12 pt-4 text-[11px] uppercase tracking-[0.16em] text-[#595651]">
                        <span>{campaign.plates.length} Editorial Plates</span>
                        <span aria-hidden="true">·</span>
                        <span>{campaign.location}</span>
                      </div>
                    </div>

                    <div className="mt-8 flex flex-wrap items-center gap-5">
                      <button
                        type="button"
                        onClick={() => onOpenCampaign(campaign.slug)}
                        className="group inline-flex h-12 items-center gap-3 bg-[#111111] px-7 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
                      >
                        <span>Explore Campaign</span>
                        <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
