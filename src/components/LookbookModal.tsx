import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react';
import { LookbookPlate, Product } from '../types';
import { formatInr } from '../data/catalog';
import { EditorialImage } from './EditorialImage';

interface LookbookModalProps {
  open: boolean;
  initialPlateIndex: number;
  plates: LookbookPlate[];
  products: Product[];
  onClose: () => void;
  onOpenProduct: (product: Product) => void;
}

export function LookbookModal({
  open,
  initialPlateIndex,
  plates,
  products,
  onClose,
  onOpenProduct,
}: LookbookModalProps) {
  const [index, setIndex] = useState(initialPlateIndex);

  useEffect(() => {
    setIndex(initialPlateIndex);
  }, [initialPlateIndex, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % plates.length);
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + plates.length) % plates.length);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, plates.length]);

  const activePlate = plates[index] ?? plates[0];
  const linkedProducts = activePlate.featuredProductIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 flex flex-col bg-[#080808] text-[#F2F0EB]"
          role="dialog"
          aria-modal="true"
          aria-label="FORM / FUNCTION / FREEDOM Lookbook Viewer"
        >
          {/* Top bar */}
          <div className="flex items-center justify-between border-b border-[#F2F0EB]/14 px-5 py-4 md:px-10">
            <div className="flex items-center gap-4 text-[11px] uppercase tracking-[0.2em]">
              <span className="font-display text-xl font-bold tracking-[0.12em]">VANTA</span>
              <span aria-hidden="true" className="text-[#898989]">
                /
              </span>
              <span className="hidden text-[#B6B0A7] sm:inline">Form · Function · Freedom</span>
            </div>

            <div className="flex items-center gap-4">
              <span className="font-mono-tabular text-xs text-[#B6B0A7]">
                0{index + 1} / 0{plates.length}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close lookbook"
                className="flex h-10 w-10 items-center justify-center border border-[#F2F0EB]/20 text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB] hover:text-[#080808]"
              >
                <X className="h-4 w-4 stroke-[1.6]" />
              </button>
            </div>
          </div>

          {/* Main Plate Viewer */}
          <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden">
            <div className="relative flex min-h-[48vh] items-center justify-center bg-[#0D0D0D] p-5 md:p-10 lg:col-span-8 lg:min-h-0">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePlate.id}
                  initial={{ opacity: 0, scale: 0.985 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.99 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full max-h-[74vh] w-full overflow-hidden"
                >
                  <EditorialImage
                    src={activePlate.image}
                    alt={activePlate.title}
                    objectPosition={activePlate.objectPosition}
                    monochrome={activePlate.monochrome}
                    priority
                    fit="contain"
                    className="h-full w-full bg-[#0D0D0D]"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Side Plate Editorial Narrative + Featured Garments */}
            <div className="flex flex-col justify-between border-t border-[#F2F0EB]/14 px-6 py-8 lg:col-span-4 lg:overflow-y-auto lg:border-l lg:border-t-0 lg:px-9 lg:py-10">
              <div>
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#B6B0A7]">
                  {activePlate.plateNumber} · {activePlate.location}
                </div>
                <h2 className="mt-3 font-display text-4xl font-bold uppercase leading-[0.95] text-[#F2F0EB] md:text-5xl">
                  {activePlate.title}
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#B6B0A7]">
                  {activePlate.caption}
                </p>

                <div className="mt-8 border-t border-[#F2F0EB]/14 pt-6">
                  <div className="mb-4 text-[10px] uppercase tracking-[0.22em] text-[#898989]">
                    Worn in This Plate
                  </div>
                  <div className="space-y-4">
                    {linkedProducts.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenProduct(prod);
                        }}
                        className="group flex w-full items-center gap-4 border border-[#F2F0EB]/14 p-3 text-left transition-colors hover:border-[#F2F0EB]/45"
                      >
                        <div className="h-20 w-16 shrink-0 overflow-hidden bg-[#1A1A1A]">
                          <EditorialImage
                            src={prod.primaryImage}
                            alt={prod.name}
                            objectPosition={prod.primaryObjectPosition}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-[#F2F0EB]">
                            {prod.name}
                          </div>
                          <div className="font-mono-tabular mt-1 text-xs text-[#B6B0A7]">
                            {formatInr(prod.priceInr)}
                          </div>
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[#B6B0A7] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Navigation Arrows */}
              <div className="mt-10 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIndex((i) => (i - 1 + plates.length) % plates.length)}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 border border-[#F2F0EB]/25 text-[11px] font-medium uppercase tracking-[0.18em] text-[#F2F0EB] transition-colors hover:bg-[#F2F0EB] hover:text-[#080808]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIndex((i) => (i + 1) % plates.length)}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 bg-[#F2F0EB] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#B6B0A7]"
                >
                  <span>Next Plate</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
