import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { AudienceSegment } from '../types';

interface HeaderProps {
  bagCount: number;
  wishlistCount: number;
  activeSegment: AudienceSegment;
  onSelectSegment: (segment: AudienceSegment) => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenBag: () => void;
  onOpenArchive: (segment?: AudienceSegment) => void;
  onResetHome: () => void;
}

export function Header({
  bagCount,
  wishlistCount,
  activeSegment,
  onSelectSegment,
  onOpenSearch,
  onOpenAccount,
  onOpenBag,
  onOpenArchive,
  onResetHome,
}: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 48);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenSearch();
      } else if (!isTyping && e.key === '/') {
        e.preventDefault();
        onOpenSearch();
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [onOpenSearch]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const scrollToSection = (id: string) => {
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSegmentNav = (segment: AudienceSegment, sectionId?: string) => {
    setMobileOpen(false);
    onSelectSegment(segment);
    if (sectionId) {
      scrollToSection(sectionId);
    } else {
      scrollToSection('uniform');
    }
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          scrolled
            ? 'border-b border-[#F2F0EB]/12 bg-[#080808]/92 backdrop-blur-md'
            : 'border-b border-transparent bg-gradient-to-b from-[#080808]/75 via-[#080808]/30 to-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-6 px-5 md:h-[72px] md:px-10 lg:px-12">
          {/* Left: Brand wordmark */}
          <button
            type="button"
            onClick={() => {
              onResetHome();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-[26px] font-bold leading-none tracking-[0.14em] text-[#F2F0EB] whitespace-nowrap shrink-0 transition-opacity hover:opacity-75"
            aria-label="VANTA Home"
          >
            VANTA
          </button>

          {/* Center: Desktop Editorial Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 lg:flex xl:gap-9"
          >
            <button
              type="button"
              onClick={() => onOpenArchive('all')}
              className="group relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-[#F2F0EB]/90 whitespace-nowrap shrink-0 transition-colors hover:text-[#F2F0EB]"
            >
              Collections
              <span className="absolute bottom-0 left-0 h-px w-0 bg-[#F2F0EB] transition-all duration-300 group-hover:w-full" />
            </button>
            <button
              type="button"
              onClick={() => handleSegmentNav('men', 'uniform')}
              className={`group relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] whitespace-nowrap shrink-0 transition-colors ${
                activeSegment === 'men'
                  ? 'text-[#F2F0EB]'
                  : 'text-[#F2F0EB]/80 hover:text-[#F2F0EB]'
              }`}
            >
              Men
              <span
                className={`absolute bottom-0 left-0 h-px bg-[#F2F0EB] transition-all duration-300 ${
                  activeSegment === 'men' ? 'w-full' : 'w-0 group-hover:w-full'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => handleSegmentNav('women', 'uniform')}
              className={`group relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] whitespace-nowrap shrink-0 transition-colors ${
                activeSegment === 'women'
                  ? 'text-[#F2F0EB]'
                  : 'text-[#F2F0EB]/80 hover:text-[#F2F0EB]'
              }`}
            >
              Women
              <span
                className={`absolute bottom-0 left-0 h-px bg-[#F2F0EB] transition-all duration-300 ${
                  activeSegment === 'women' ? 'w-full' : 'w-0 group-hover:w-full'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('lookbook')}
              className="group relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-[#F2F0EB]/80 whitespace-nowrap shrink-0 transition-colors hover:text-[#F2F0EB]"
            >
              Lookbook
              <span className="absolute bottom-0 left-0 h-px w-0 bg-[#F2F0EB] transition-all duration-300 group-hover:w-full" />
            </button>
          </nav>

          {/* Right: Utility Controls */}
          <div className="flex items-center gap-5 md:gap-6 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="hidden items-center gap-2 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F2F0EB]/85 whitespace-nowrap shrink-0 transition-colors hover:text-[#F2F0EB] md:flex"
              aria-label="Search collection"
            >
              <Search className="h-3.5 w-3.5 stroke-[1.6]" />
              <span>Search</span>
            </button>

            <button
              type="button"
              onClick={onOpenSearch}
              className="flex h-10 w-10 items-center justify-center text-[#F2F0EB] md:hidden"
              aria-label="Search"
            >
              <Search className="h-4 w-4 stroke-[1.6]" />
            </button>

            <button
              type="button"
              onClick={onOpenAccount}
              className="hidden items-center gap-2 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F2F0EB]/85 whitespace-nowrap shrink-0 transition-colors hover:text-[#F2F0EB] md:flex"
              aria-label="Account and saved pieces"
            >
              <User className="h-3.5 w-3.5 stroke-[1.6]" />
              <span>
                Account{wishlistCount > 0 ? ` (${wishlistCount})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenBag}
              className="flex items-center gap-2 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F2F0EB] whitespace-nowrap shrink-0 transition-opacity hover:opacity-75"
              aria-label={`Shopping bag with ${bagCount} items`}
            >
              <ShoppingBag className="h-4 w-4 stroke-[1.6] md:h-3.5 md:w-3.5" />
              <span className="hidden sm:inline">Shopping Bag</span>
              <span className="tabular-nums font-mono-tabular text-[11px] text-[#F2F0EB]/90">
                [{bagCount}]
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 items-center justify-center text-[#F2F0EB] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5 stroke-[1.6]" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Full-Screen Editorial Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 flex flex-col justify-between bg-[#080808] px-6 py-5 text-[#F2F0EB] lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
          >
            <div className="flex items-center justify-between border-b border-[#F2F0EB]/14 pb-5">
              <span className="font-display text-[26px] font-bold tracking-[0.14em]">
                VANTA
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="flex h-11 w-11 items-center justify-center text-[#F2F0EB]"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5 stroke-[1.5]" />
              </button>
            </div>

            <nav className="flex flex-col gap-3 py-8">
              {[
                { label: 'Collections', action: () => { setMobileOpen(false); onOpenArchive('all'); } },
                { label: 'Men', action: () => handleSegmentNav('men', 'uniform') },
                { label: 'Women', action: () => handleSegmentNav('women', 'uniform') },
                { label: 'Lookbook', action: () => scrollToSection('lookbook') },
                { label: 'New Arrivals', action: () => scrollToSection('new-arrivals') },
              ].map((item, idx) => (
                <motion.button
                  key={item.label}
                  type="button"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + idx * 0.04, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  onClick={item.action}
                  className="flex items-baseline justify-between border-b border-[#F2F0EB]/10 py-3.5 text-left font-display text-4xl font-semibold uppercase tracking-[0.04em] text-[#F2F0EB] transition-opacity hover:opacity-70"
                >
                  <span>{item.label}</span>
                  <span className="font-mono-tabular text-xs font-normal tracking-[0.12em] text-[#B6B0A7]">
                    0{idx + 1}
                  </span>
                </motion.button>
              ))}
            </nav>

            <div className="space-y-5 border-t border-[#F2F0EB]/14 pt-6">
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenSearch();
                  }}
                  className="flex h-12 items-center justify-center gap-2 border border-[#F2F0EB]/25 text-xs uppercase tracking-[0.18em] text-[#F2F0EB]"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Search</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAccount();
                  }}
                  className="flex h-12 items-center justify-center gap-2 border border-[#F2F0EB]/25 text-xs uppercase tracking-[0.18em] text-[#F2F0EB]"
                >
                  <User className="h-3.5 w-3.5" />
                  <span>Account</span>
                </button>
              </div>
              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-[#B6B0A7]">
                <span>Wear Your Identity.</span>
                <span>India / INR</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
