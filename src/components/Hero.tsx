import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { CAMPAIGN_ASSETS } from '../data/catalog';
import { EditorialImage } from './EditorialImage';

interface HeroProps {
  onExplore: () => void;
  onOpenLookbook: () => void;
}

export function Hero({ onExplore, onOpenLookbook }: HeroProps) {
  const containerRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });

  const mediaY = useTransform(scrollYProgress, [0, 1], ['0%', '12%']);
  const mediaScale = useTransform(scrollYProgress, [0, 1], [1.0, 1.06]);
  const copyY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.78], [1, 0]);

  return (
    <section
      ref={containerRef}
      aria-label="VANTA AW26 Campaign Hero"
      className="relative flex min-h-[100svh] w-full items-end overflow-hidden bg-[#080808]"
    >
      {/* Full-bleed campaign photography with clean, unobstructed subject contrast */}
      <motion.div
        style={{ y: mediaY, scale: mediaScale }}
        className="absolute inset-0 h-full w-full will-change-transform"
      >
        <EditorialImage
          src={CAMPAIGN_ASSETS.hero}
          alt="VANTA Autumn Winter 2026 campaign featuring oversized matte black modular parka"
          objectPosition="38% 16%"
          priority
          className="h-full w-full"
          imgClassName="brightness-[1.04] contrast-[1.06]"
        />
      </motion.div>

      {/* Measured minimal scrims: bottom anchor for legibility without darkening the model */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-t from-[#080808] via-[#080808]/58 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#080808]/68 to-transparent"
      />

      {/* Editorial Foreground Composition */}
      <motion.div
        style={{ y: copyY, opacity: copyOpacity }}
        className="relative z-10 mx-auto flex w-full max-w-[1600px] flex-col justify-end px-5 pb-8 pt-36 sm:pb-10 md:px-10 md:pb-12 lg:px-12 lg:pb-14"
      >
        {/* Right-aligned subtle seasonal marker on desktop for cleaner left model breathing room */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-[0.24em] text-[#D8D3CA] sm:text-[11px] md:mb-5"
        >
          <span>AW26 · Archive 04</span>
          <span aria-hidden="true" className="text-[#B6B0A7]">
            /
          </span>
          <span>Seasonal Campaign</span>
        </motion.div>

        {/* Monumental VANTA wordmark tightly anchored below model torso */}
        <div className="overflow-hidden">
          <motion.div
            initial={{ y: '104%' }}
            animate={{ y: 0 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="font-display text-[clamp(4.5rem,14.5vw,12.5rem)] font-bold uppercase leading-[0.8] tracking-[-0.02em] text-[#F2F0EB]"
          >
            VANTA
          </motion.div>
        </div>

        {/* Crisp Horizontal Editorial Base Row with animated rule draw */}
        <div className="relative mt-5 flex flex-col gap-6 pt-5 md:mt-6 md:flex-row md:items-end md:justify-between md:pt-6">
          <motion.span
            aria-hidden="true"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.14, duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-x-0 top-0 h-px origin-left bg-[#F2F0EB]/24"
          />
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-xl"
          >
            <h1 className="font-display text-[clamp(1.85rem,3.6vw,3.35rem)] font-semibold uppercase leading-[0.95] tracking-[0.015em] text-[#F2F0EB] [text-wrap:balance]">
              Beyond the Ordinary.
            </h1>
            <p className="mt-2 text-[11px] uppercase tracking-[0.2em] text-[#D0CAC0] sm:text-xs">
              A new perspective on everyday uniform.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-wrap items-center gap-5 md:gap-7"
          >
            <button
              type="button"
              onClick={onExplore}
              className="group relative inline-flex h-12 items-center gap-3 overflow-hidden border border-[#F2F0EB] bg-[#F2F0EB] px-7 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] whitespace-nowrap shrink-0 transition-all duration-300 hover:bg-[#080808] hover:text-[#F2F0EB] active:scale-[0.99]"
            >
              <span>Explore Collection</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>

            <button
              type="button"
              onClick={onOpenLookbook}
              className="vanta-link-underline py-2 text-[11px] font-medium uppercase tracking-[0.2em] text-[#F2F0EB] whitespace-nowrap shrink-0 transition-colors hover:text-[#D0CAC0]"
            >
              View Lookbook
            </button>
          </motion.div>
        </div>
      </motion.div>

      {/* Subtle Scroll Indicator */}
      <motion.button
        type="button"
        onClick={onExplore}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.6 }}
        className="absolute bottom-8 right-6 z-20 hidden flex-col items-center gap-2 text-[10px] uppercase tracking-[0.24em] text-[#D0CAC0] transition-colors hover:text-[#F2F0EB] lg:flex xl:right-12"
        aria-label="Scroll to featured collection"
      >
        <span className="[writing-mode:vertical-rl]">Scroll</span>
        <motion.span
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <ArrowDown className="h-3.5 w-3.5 stroke-[1.4]" />
        </motion.span>
      </motion.button>
    </section>
  );
}
