import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { LookbookPlate, Product } from '../types';
import { EditorialImage } from './EditorialImage';
import { ArchivePlateFrame } from './ArchivePlateFrame';

interface LookbookSectionProps {
  plates: LookbookPlate[];
  products: Product[];
  onExploreCampaign: (plateIndex?: number) => void;
  onOpenProduct: (product: Product) => void;
}

export function LookbookSection({
  plates,
  products,
  onExploreCampaign,
  onOpenProduct,
}: LookbookSectionProps) {
  const bannerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: bannerRef,
    offset: ['start end', 'end start'],
  });
  const bannerY = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);

  const heroPlate = plates[0];
  const secondaryPlates = plates.slice(1, 5);

  const findProduct = (id: string) => products.find((p) => p.id === id);

  return (
    <section
      id="lookbook"
      aria-labelledby="lookbook-heading"
      className="bg-[#E9E5DD] text-[#111111]"
    >
      {/* Full-Width Campaign Opening Banner */}
      <div
        ref={bannerRef}
        className="relative flex min-h-[68vh] w-full items-end overflow-hidden bg-[#111111] md:min-h-[82vh]"
      >
        <motion.div
          style={{ y: bannerY }}
          className="absolute inset-0 -top-[8%] h-[116%] w-full will-change-transform"
        >
          <EditorialImage
            src={heroPlate.image}
            alt={heroPlate.title}
            objectPosition="50% 48%"
            className="h-full w-full"
          />
        </motion.div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080808]/88 via-[#080808]/32 to-[#080808]/15"
        />

        <div className="relative z-10 mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-5 pb-12 pt-24 md:flex-row md:items-end md:justify-between md:px-10 md:pb-16 lg:px-12">
          <div className="max-w-3xl">
            <div className="mb-3 flex items-center gap-3 text-[11px] uppercase tracking-[0.22em] text-[#D8D3CA]">
              <span>Editorial Lookbook</span>
              <span aria-hidden="true">/</span>
              <span>AW26 Campaign</span>
            </div>
            <h2
              id="lookbook-heading"
              className="font-display text-[clamp(3rem,7.8vw,6.8rem)] font-bold uppercase leading-[0.88] tracking-[-0.015em] text-[#F2F0EB] [text-wrap:balance]"
            >
              Form / Function / Freedom
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onExploreCampaign(0)}
            className="group inline-flex h-12 w-fit items-center gap-3 border border-[#F2F0EB]/65 bg-[#080808]/50 px-7 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] backdrop-blur-sm whitespace-nowrap shrink-0 transition-colors duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[#F2F0EB] hover:text-[#080808]"
          >
            <span>Explore Campaign</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>

      {/* Asymmetric Lookbook Plate Gallery */}
      <div className="mx-auto w-full max-w-[1600px] px-5 py-20 md:px-10 md:py-28 lg:px-12 lg:py-32">
        <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-12 md:items-start">
          {/* Left narrative column + tall plate */}
          <div className="flex flex-col gap-10 md:col-span-5">
            <div className="border-t border-[#111111]/18 pt-6">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#4B4742]">
                {heroPlate.plateNumber} · {heroPlate.location}
              </p>
              <p className="mt-4 max-w-md text-base leading-relaxed text-[#111111]/85">
                {heroPlate.caption} A visual study in spatial calm, matte surface absorption, and unhurried proportion.
              </p>
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
                {heroPlate.featuredProductIds.map((pid) => {
                  const p = findProduct(pid);
                  if (!p) return null;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onOpenProduct(p)}
                      className="vanta-link-underline group inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#111111] transition-opacity hover:opacity-75"
                    >
                      <span>{p.name}</span>
                      <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            {secondaryPlates[0] && (
              <button
                type="button"
                onClick={() => onExploreCampaign(1)}
                className="group block w-full text-left"
              >
                <div className="relative w-full border border-[#111111]/10 bg-[#CFCAC0]">
                  <ArchivePlateFrame
                    aspectClassName="aspect-[3/4] w-full"
                    parallaxOffset={22}
                  >
                    <EditorialImage
                      src={secondaryPlates[0].image}
                      alt={secondaryPlates[0].title}
                      objectPosition={secondaryPlates[0].objectPosition}
                      monochrome={secondaryPlates[0].monochrome}
                      className="h-full w-full"
                      imgClassName="group-hover:scale-[1.04]"
                    />
                  </ArchivePlateFrame>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#080808]/88 via-[#080808]/40 to-transparent px-4 pb-3 pt-12 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#F2F0EB]">
                      {secondaryPlates[0].location}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#F2F0EB]" />
                  </div>
                </div>
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-3 origin-left border-t border-[#111111]/20"
                />
                <div className="flex items-baseline justify-between gap-4 pt-3">
                  <span className="text-xs font-medium uppercase tracking-[0.16em] text-[#111111]">
                    {secondaryPlates[0].plateNumber} · {secondaryPlates[0].title}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.16em] text-[#4B4742] transition-colors group-hover:text-[#111111]">
                    <span>Open Plate</span>
                    <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </button>
            )}
          </div>

          {/* Right staggered editorial diptych */}
          <div className="grid grid-cols-1 gap-8 md:col-span-6 md:col-start-7 sm:grid-cols-2">
            {secondaryPlates[1] && (
              <button
                type="button"
                onClick={() => onExploreCampaign(2)}
                className="group block w-full text-left sm:col-span-2"
              >
                <div className="relative w-full border border-[#111111]/10 bg-[#CFCAC0]">
                  <ArchivePlateFrame
                    aspectClassName="aspect-[4/3] w-full"
                    delay={0.08}
                    parallaxOffset={18}
                  >
                    <EditorialImage
                      src={secondaryPlates[1].image}
                      alt={secondaryPlates[1].title}
                      objectPosition="50% 22%"
                      scale={1.03}
                      className="h-full w-full"
                      imgClassName="group-hover:scale-[1.08]"
                    />
                  </ArchivePlateFrame>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#080808]/88 via-[#080808]/40 to-transparent px-4 pb-3 pt-12 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#F2F0EB]">
                      {secondaryPlates[1].location}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#F2F0EB]" />
                  </div>
                </div>
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-3 origin-left border-t border-[#111111]/20"
                />
                <div className="flex items-baseline justify-between gap-4 pt-3">
                  <span className="text-xs font-medium uppercase tracking-[0.16em] text-[#111111]">
                    {secondaryPlates[1].plateNumber} · {secondaryPlates[1].title}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.16em] text-[#4B4742] transition-colors group-hover:text-[#111111]">
                    <span>Open Plate</span>
                    <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </button>
            )}

            {secondaryPlates.slice(2, 4).map((plate, i) => (
              <button
                key={plate.id}
                type="button"
                onClick={() => onExploreCampaign(i + 3)}
                className={`group block w-full text-left ${i === 1 ? 'sm:mt-14' : ''}`}
              >
                <div className="relative w-full border border-[#111111]/10 bg-[#CFCAC0]">
                  <ArchivePlateFrame
                    aspectClassName="aspect-[3/4] w-full"
                    delay={0.1 + i * 0.08}
                    parallaxOffset={i === 0 ? 18 : 26}
                  >
                    <EditorialImage
                      src={plate.image}
                      alt={plate.title}
                      objectPosition={plate.objectPosition}
                      className="h-full w-full"
                      imgClassName="group-hover:scale-[1.04]"
                    />
                  </ArchivePlateFrame>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#080808]/88 via-[#080808]/40 to-transparent px-4 pb-3 pt-12 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#F2F0EB]">
                      Open Study
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#F2F0EB]" />
                  </div>
                </div>
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.6, delay: 0.12 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-3 origin-left border-t border-[#111111]/20"
                />
                <div className="pt-3">
                  <span className="block font-mono-tabular text-[11px] font-medium uppercase tracking-[0.16em] text-[#111111]">
                    {plate.plateNumber}
                  </span>
                  <span className="mt-1 block text-xs text-[#4B4742] transition-colors group-hover:text-[#111111]">
                    {plate.title}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
