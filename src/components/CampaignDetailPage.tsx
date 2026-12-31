import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, Heart, ShoppingBag, X } from 'lucide-react';
import { CampaignPlate, CampaignRecord } from '../data/campaigns';
import { Product } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';
import { ArchivePlateFrame } from './ArchivePlateFrame';

interface CampaignDetailPageProps {
  campaign: CampaignRecord;
  allCampaigns: CampaignRecord[];
  products: Product[];
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onOpenCampaign: (slug: string) => void;
  onOpenArchive: () => void;
  onOpenProduct: (product: Product) => void;
  onQuickViewProduct: (product: Product) => void;
}

export function CampaignDetailPage({
  campaign,
  allCampaigns,
  products,
  wishlistIds,
  onToggleWishlist,
  onOpenCampaign,
  onOpenArchive,
  onOpenProduct,
  onQuickViewProduct,
}: CampaignDetailPageProps) {
  const [activePlateDrawer, setActivePlateDrawer] = useState<CampaignPlate | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: pageRef });

  useEffect(() => {
    setActivePlateDrawer(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [campaign.slug]);

  useEffect(() => {
    if (!activePlateDrawer) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePlateDrawer(null);
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onEsc);
    };
  }, [activePlateDrawer]);

  const currentIdx = allCampaigns.findIndex((c) => c.slug === campaign.slug);
  const prevCampaign =
    currentIdx >= 0
      ? allCampaigns[(currentIdx - 1 + allCampaigns.length) % allCampaigns.length]
      : allCampaigns[0];
  const nextCampaign =
    currentIdx >= 0 ? allCampaigns[(currentIdx + 1) % allCampaigns.length] : allCampaigns[0];

  const campaignProducts = useMemo(() => {
    const uniqueIds = Array.from(
      new Set([
        ...campaign.productIds,
        ...campaign.plates.flatMap((plate) => plate.productIds),
      ])
    );
    return uniqueIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
  }, [campaign, products]);

  const drawerProducts = useMemo(() => {
    if (!activePlateDrawer) return [];
    return activePlateDrawer.productIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
  }, [activePlateDrawer, products]);

  const getPlateSpan = (layout: CampaignPlate['layout']) => {
    switch (layout) {
      case 'full':
        return 'lg:col-span-12';
      case 'left-wide':
        return 'lg:col-span-7';
      case 'right-tall':
        return 'lg:col-span-4 lg:col-start-9 lg:mt-20';
      case 'paired-left':
        return 'lg:col-span-6';
      case 'paired-right':
        return 'lg:col-span-6 lg:mt-16';
    }
  };

  const getPlateAspect = (layout: CampaignPlate['layout']) =>
    layout === 'full' ? 'aspect-[16/10] lg:aspect-[16/9]' : 'aspect-[3/4]';

  return (
    <div ref={pageRef} className="min-h-screen bg-[#F2F0EB] text-[#111111]">
      {/* Subtle fixed editorial reading progress rule beneath header */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-16 z-30 h-[2px] bg-[#111111]/10 md:top-[72px]"
      >
        <motion.div
          style={{ scaleX: scrollYProgress }}
          className="h-full w-full origin-left bg-[#111111]"
        />
      </div>

      {/* Dark Magazine Hero Header */}
      <section className="relative bg-[#080808] pb-14 pt-24 text-[#F2F0EB] md:pb-20 md:pt-28">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          {/* Breadcrumb */}
          <div className="mb-10 flex flex-wrap items-center justify-between gap-4 border-t border-b border-[#F2F0EB]/14 py-4 text-[11px] uppercase tracking-[0.2em]">
            <button
              type="button"
              onClick={onOpenArchive}
              className="group inline-flex items-center gap-2 text-[#B6B0A7] transition-colors hover:text-[#F2F0EB]"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>Lookbook Archive</span>
            </button>
            <div className="flex items-center gap-3 text-[#B6B0A7]">
              <span className="font-mono-tabular text-[#F2F0EB]">
                Campaign {campaign.number}
              </span>
              <span aria-hidden="true">/</span>
              <span>{campaign.season}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="font-display text-[clamp(3.25rem,8vw,7.25rem)] font-bold uppercase leading-[0.86] tracking-[-0.02em] text-[#F2F0EB] [text-wrap:balance]"
              >
                {campaign.title}
              </motion.h1>
            </div>
            <div className="lg:col-span-4 lg:text-right">
              <p className="text-sm leading-relaxed text-[#B6B0A7]">{campaign.summary}</p>
              <p className="mt-4 text-[10px] uppercase tracking-[0.2em] text-[#B8B2A8]">
                {campaign.location} · {campaign.plates.length} Plates
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Plates Sequence */}
      <section className="mx-auto w-full max-w-[1600px] px-5 py-16 md:px-10 md:py-24 lg:px-12 lg:py-28">
        <div className="grid grid-cols-1 gap-x-8 gap-y-20 lg:grid-cols-12 lg:gap-y-28">
          {campaign.plates.map((plate, idx) => {
            const plateCount = plate.productIds.length;
            return (
              <motion.figure
                key={plate.id}
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.14 }}
                transition={{ duration: 0.7, delay: idx === 0 ? 0 : 0.05, ease: [0.16, 1, 0.3, 1] }}
                className={`group flex flex-col ${getPlateSpan(plate.layout)}`}
              >
                <div className="relative border border-[#111111]/10 bg-[#DDD9D0]">
                  <ArchivePlateFrame
                    aspectClassName={getPlateAspect(plate.layout)}
                    delay={idx === 0 ? 0 : 0.05}
                    parallaxOffset={plate.layout === 'full' ? 28 : 20}
                    priority={idx === 0}
                  >
                    <EditorialImage
                      src={plate.image}
                      alt={`${campaign.title} — ${plate.title}`}
                      objectPosition={plate.objectPosition}
                      scale={plate.scale ?? 1}
                      monochrome={plate.monochrome}
                      priority={idx === 0}
                      className="h-full w-full"
                      imgClassName="group-hover:scale-[1.02]"
                    />
                  </ArchivePlateFrame>

                  <button
                    type="button"
                    onClick={() => setActivePlateDrawer(plate)}
                    className="absolute bottom-4 right-4 inline-flex h-10 items-center gap-2 border border-[#F2F0EB]/60 bg-[#080808]/78 px-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2F0EB] backdrop-blur-sm transition-colors hover:bg-[#F2F0EB] hover:text-[#080808]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5 stroke-[1.6]" />
                    <span>
                      Shop This Plate ({plateCount})
                    </span>
                  </button>
                </div>

                <figcaption className="mt-4 flex flex-col gap-3 border-t border-[#111111]/15 pt-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="max-w-xl">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-[#595651]">
                      <span className="font-mono-tabular font-semibold text-[#111111]">
                        {plate.plateNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{plate.location}</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-2xl font-bold uppercase tracking-[0.02em] text-[#111111] md:text-3xl">
                      {plate.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#3B3935]">
                      {plate.caption}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActivePlateDrawer(plate)}
                    className="inline-flex w-fit shrink-0 items-center gap-1.5 border-b border-[#111111] pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#111111] transition-opacity hover:opacity-65"
                  >
                    <span>Shop This Plate</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </figcaption>
              </motion.figure>
            );
          })}
        </div>
      </section>

      {/* Shop the Campaign Band */}
      <section
        aria-labelledby="shop-campaign-heading"
        className="border-t border-[#F2F0EB]/12 bg-[#080808] py-20 text-[#F2F0EB] md:py-28"
      >
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
          <div className="flex flex-col gap-4 border-b border-[#F2F0EB]/14 pb-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#B6B0A7]">
                Campaign {campaign.number} Garments
              </span>
              <h2
                id="shop-campaign-heading"
                className="mt-2 font-display text-[clamp(2.5rem,5vw,4.5rem)] font-bold uppercase leading-[0.9] text-[#F2F0EB]"
              >
                Shop the Campaign.
              </h2>
            </div>
            <span className="font-mono-tabular text-xs uppercase tracking-[0.18em] text-[#B6B0A7]">
              {campaignProducts.length} Featured {campaignProducts.length === 1 ? 'Piece' : 'Pieces'}
            </span>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {campaignProducts.map((product) => {
              const isSaved = wishlistIds.includes(product.id);
              return (
                <article key={product.id} className="group flex flex-col">
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#181818]">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className="block h-full w-full text-left"
                    >
                      <EditorialImage
                        src={product.primaryImage}
                        alt={product.name}
                        objectPosition={product.primaryObjectPosition}
                        className="h-full w-full"
                        imgClassName="group-hover:scale-[1.03]"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(product.id)}
                      aria-label={isSaved ? 'Remove from wishlist' : 'Save piece'}
                      aria-pressed={isSaved}
                      className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center transition-colors ${
                        isSaved
                          ? 'bg-[#F2F0EB] text-[#080808]'
                          : 'bg-[#080808]/70 text-[#F2F0EB] hover:bg-[#F2F0EB] hover:text-[#080808]'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 stroke-[1.6] ${isSaved ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <div className="mt-4 flex flex-1 flex-col justify-between gap-3 border-t border-[#F2F0EB]/14 pt-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="text-left text-sm font-semibold text-[#F2F0EB] hover:opacity-70"
                        >
                          {product.name}
                        </button>
                        <p className="mt-0.5 text-[11px] uppercase tracking-[0.14em] text-[#B8B2A8]">
                          {product.gsm} · {product.sku}
                        </p>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-sm text-[#F2F0EB]">
                        {formatInr(product.priceInr)}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-[10px] font-medium uppercase tracking-[0.18em]">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product)}
                        className="inline-flex items-center gap-1 text-[#F2F0EB] underline underline-offset-4 hover:opacity-70"
                      >
                        <span>Full Page</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickViewProduct(product)}
                        className="text-[#B6B0A7] hover:text-[#F2F0EB]"
                      >
                        Quick View
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Previous / Next Campaign Architectural Navigation */}
      <section className="border-t border-[#111111]/15 bg-[#EAE6DE] text-[#111111]">
        <div className="mx-auto grid max-w-[1600px] grid-cols-1 divide-y divide-[#111111]/15 md:grid-cols-2 md:divide-x md:divide-y-0">
          <button
            type="button"
            onClick={() => onOpenCampaign(prevCampaign.slug)}
            className="group flex flex-col items-start justify-between px-5 py-12 text-left transition-colors hover:bg-[#E1DDD4] md:px-10 md:py-16 lg:px-12"
          >
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#595651]">
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
              <span>Previous Campaign · {prevCampaign.number}</span>
            </span>
            <span className="mt-4 font-display text-3xl font-bold uppercase leading-[0.94] md:text-5xl">
              {prevCampaign.title}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenCampaign(nextCampaign.slug)}
            className="group flex flex-col items-end justify-between px-5 py-12 text-right transition-colors hover:bg-[#E1DDD4] md:px-10 md:py-16 lg:px-12"
          >
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#595651]">
              <span>Next Campaign · {nextCampaign.number}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </span>
            <span className="mt-4 font-display text-3xl font-bold uppercase leading-[0.94] md:text-5xl">
              {nextCampaign.title}
            </span>
          </button>
        </div>
      </section>

      {/* Shop This Plate Drawer */}
      <AnimatePresence>
        {activePlateDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setActivePlateDrawer(null)}
            className="fixed inset-0 z-50 flex justify-end bg-[#080808]/78 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={`Shop ${activePlateDrawer.title}`}
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-[440px] flex-col border-l border-[#F2F0EB]/18 bg-[#131312] text-[#F2F0EB]"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#F2F0EB]/14 px-6 py-5">
                <div>
                  <span className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#B6B0A7]">
                    {activePlateDrawer.plateNumber} · Shop This Plate
                  </span>
                  <h3 className="mt-1 font-display text-2xl font-bold uppercase tracking-[0.04em]">
                    {activePlateDrawer.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePlateDrawer(null)}
                  aria-label="Close plate products"
                  className="flex h-11 w-11 items-center justify-center text-[#F2F0EB] hover:opacity-65"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
                {drawerProducts.map((product) => {
                  const isSaved = wishlistIds.includes(product.id);
                  return (
                    <div
                      key={product.id}
                      className="flex gap-4 border-b border-[#F2F0EB]/12 pb-6 last:border-b-0"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActivePlateDrawer(null);
                          onOpenProduct(product);
                        }}
                        className="h-32 w-24 shrink-0 overflow-hidden bg-[#1D1D1D]"
                      >
                        <EditorialImage
                          src={product.primaryImage}
                          alt={product.name}
                          objectPosition={product.primaryObjectPosition}
                          className="h-full w-full"
                        />
                      </button>

                      <div className="flex flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActivePlateDrawer(null);
                                onOpenProduct(product);
                              }}
                              className="text-left text-sm font-semibold text-[#F2F0EB] hover:opacity-70"
                            >
                              {product.name}
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleWishlist(product.id)}
                              aria-label={isSaved ? 'Remove from wishlist' : 'Save piece'}
                              className="p-1 text-[#B6B0A7] hover:text-[#F2F0EB]"
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${isSaved ? 'fill-current text-[#F2F0EB]' : ''}`}
                              />
                            </button>
                          </div>
                          <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-[#B8B2A8]">
                            {product.gsm} · {product.sku}
                          </p>
                          <p className="font-mono-tabular mt-2 text-sm text-[#F2F0EB]">
                            {formatInr(product.priceInr)}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center gap-4 text-[10px] font-semibold uppercase tracking-[0.18em]">
                          <button
                            type="button"
                            onClick={() => {
                              setActivePlateDrawer(null);
                              onOpenProduct(product);
                            }}
                            className="inline-flex items-center gap-1 text-[#F2F0EB] underline underline-offset-4 hover:opacity-70"
                          >
                            <span>View Piece</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActivePlateDrawer(null);
                              onQuickViewProduct(product);
                            }}
                            className="text-[#B6B0A7] hover:text-[#F2F0EB]"
                          >
                            Quick Add
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
