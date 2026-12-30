import { motion } from 'framer-motion';
import { BRAND_PRINCIPLES } from '../data/catalog';

export function BrandStatement() {
  return (
    <section
      aria-labelledby="statement-heading"
      className="relative overflow-hidden bg-[#080808] py-24 text-[#F2F0EB] md:py-36 lg:py-44"
    >
      <div className="editorial-grid-dark pointer-events-none absolute inset-0" />
      <div className="editorial-grain pointer-events-none absolute inset-0 opacity-45" />

      <div className="relative mx-auto w-full max-w-[1600px] px-5 md:px-10 lg:px-12">
        <div className="mb-10 flex items-center justify-between gap-4 text-[11px] uppercase tracking-[0.24em] text-[#C4BEB4]">
          <div className="flex items-center gap-3">
            <span>Philosophy</span>
            <span aria-hidden="true">/</span>
            <span>Wear Your Identity</span>
          </div>
          <span className="hidden font-mono-tabular text-[10px] tracking-[0.2em] text-[#B8B2A8] sm:inline">
            ARCHIVE 04 MANIFESTO
          </span>
        </div>

        {/* Monumental Statement Typography */}
        <motion.h2
          id="statement-heading"
          initial={{ opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-5xl font-display text-[clamp(3.75rem,11.5vw,10.5rem)] font-bold uppercase leading-[0.86] tracking-[-0.02em] text-[#F2F0EB] [text-wrap:balance]"
        >
          Not Made to Follow.
        </motion.h2>

        <div className="relative mt-12 grid grid-cols-1 gap-12 pt-10 lg:mt-16 lg:grid-cols-12 lg:pt-12">
          <motion.span
            aria-hidden="true"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-x-0 top-0 h-px origin-left bg-[#F2F0EB]/18"
          />

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="text-lg font-light leading-relaxed text-[#F2F0EB]/90 md:text-2xl md:leading-[1.45] lg:col-span-6"
          >
            Designed for those who move differently. Built around expression, individuality, and the freedom to define your own uniform.
          </motion.p>

          <div className="flex flex-col divide-y divide-[#F2F0EB]/14 lg:col-span-5 lg:col-start-8">
            {BRAND_PRINCIPLES.map((item, idx) => (
              <motion.div
                key={item.index}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{
                  duration: 0.55,
                  delay: 0.14 + idx * 0.08,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="group flex gap-6 py-5 transition-colors duration-300 first:pt-0 last:pb-0 hover:bg-[#141414]/60 sm:px-3"
              >
                <span className="font-mono-tabular pt-0.5 text-xs tracking-[0.14em] text-[#B8B2A8] transition-colors duration-300 group-hover:text-[#F2F0EB]">
                  {item.index}.
                </span>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F2F0EB]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#C4BEB4] transition-colors duration-300 group-hover:text-[#EAE6DE]">
                    {item.description}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
