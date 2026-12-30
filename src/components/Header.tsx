import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { AudienceSegment } from '../types';

interface HeaderProps {
  currentView:
    | 'home'
    | 'collection'
    | 'product'
    | 'campaigns'
    | 'campaign'
    | 'stylist'
    | 'bag'
    | 'checkout'
    | 'order-confirmation'
    | 'account'
    | 'auth';
  bagCount: number;
  wishlistCount: number;
  activeSegment: AudienceSegment;
  onNavigateCollection: (segment: AudienceSegment) => void;
  onNavigateLookbook: () => void;
  onNavigateStylist: () => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenBag: () => void;
  onResetHome: () => void;
}

export function Header({
  currentView,
  bagCount,
  wishlistCount,
  activeSegment,
  onNavigateCollection,
  onNavigateLookbook,
  onNavigateStylist,
  onNavigateSection,
  onOpenSearch,
  onOpenAccount,
  onOpenBag,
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

  const handleCollectionLink = (segment: AudienceSegment) => {
    setMobileOpen(false);
    onNavigateCollection(segment);
  };

  const handleSectionLink = (sectionId: string) => {
    setMobileOpen(false);
    onNavigateSection(sectionId);
  };

  const isCollectionsActive = currentView === 'collection' && activeSegment === 'all';
  const isMenActive = currentView === 'collection' && activeSegment === 'men';
  const isWomenActive = currentView === 'collection' && activeSegment === 'women';
  const isLookbookActive = currentView === 'campaigns' || currentView === 'campaign';
  const isStylistActive = currentView === 'stylist';
  const isAccountActive = currentView === 'account' || currentView === 'auth';

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          scrolled || currentView !== 'home'
            ? 'border-b border-[#F2F0EB]/12 bg-[#080808]/94 backdrop-blur-md'
            : 'border-b border-transparent bg-gradient-to-b from-[#080808]/75 via-[#080808]/30 to-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-6 px-5 md:h-[72px] md:px-10 lg:px-12">
          {/* Left: Brand wordmark */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onResetHome();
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
              onClick={() => handleCollectionLink('all')}
              className={`group relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] whitespace-nowrap shrink-0 transition-colors ${
                isCollectionsActive
                  ? 'text-[#F2F0EB]'
                  : 'text-[#F2F0EB]/85 hover:text-[#F2F0EB]'
              }`}
            >
              Collections
              <span
                className={`absolute bottom-0 left-0 h-px bg-[#F2F0EB] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isCollectionsActive ? 'w-full' : 'w-0 group-hover:w-full'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => handleCollectionLink('men')}
              className={`group relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] whitespace-nowrap shrink-0 transition-colors ${
                isMenActive
                  ? 'text-[#F2F0EB]'
                  : 'text-[#F2F0EB]/80 hover:text-[#F2F0EB]'
              }`}
            >
              Men
              <span
                className={`absolute bottom-0 left-0 h-px bg-[#F2F0EB] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isMenActive ? 'w-full' : 'w-0 group-hover:w-full'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => handleCollectionLink('women')}
              className={`group relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] whitespace-nowrap shrink-0 transition-colors ${
                isWomenActive
                  ? 'text-[#F2F0EB]'
                  : 'text-[#F2F0EB]/80 hover:text-[#F2F0EB]'
              }`}
            >
              Women
              <span
                className={`absolute bottom-0 left-0 h-px bg-[#F2F0EB] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isWomenActive ? 'w-full' : 'w-0 group-hover:w-full'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigateLookbook();
              }}
              className={`group relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] whitespace-nowrap shrink-0 transition-colors ${
                isLookbookActive
                  ? 'text-[#F2F0EB]'
                  : 'text-[#F2F0EB]/80 hover:text-[#F2F0EB]'
              }`}
            >
              Lookbook
              <span
                className={`absolute bottom-0 left-0 h-px bg-[#F2F0EB] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isLookbookActive ? 'w-full' : 'w-0 group-hover:w-full'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigateStylist();
              }}
              className={`group relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] whitespace-nowrap shrink-0 transition-colors ${
                isStylistActive
                  ? 'text-[#F2F0EB]'
                  : 'text-[#F2F0EB]/80 hover:text-[#F2F0EB]'
              }`}
            >
              Stylist
              <span
                className={`absolute bottom-0 left-0 h-px bg-[#F2F0EB] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isStylistActive ? 'w-full' : 'w-0 group-hover:w-full'
                }`}
              />
            </button>
          </nav>

          {/* Right: Utility Controls */}
          <div className="flex items-center gap-2 sm:gap-5 md:gap-6 shrink-0">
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
              className="flex h-11 w-11 items-center justify-center text-[#F2F0EB] transition-opacity hover:opacity-75 md:hidden"
              aria-label="Search"
            >
              <Search className="h-4 w-4 stroke-[1.6]" />
            </button>

            <button
              type="button"
              onClick={onOpenAccount}
              className={`hidden items-center gap-2 py-1 text-[11px] font-medium uppercase tracking-[0.16em] whitespace-nowrap shrink-0 transition-colors md:flex ${
                isAccountActive ? 'text-[#F2F0EB] underline underline-offset-4' : 'text-[#F2F0EB]/85 hover:text-[#F2F0EB]'
              }`}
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
              className="flex min-h-[44px] items-center gap-2 px-1 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F2F0EB] whitespace-nowrap shrink-0 transition-opacity hover:opacity-75 md:min-h-0 md:px-0"
              aria-label={`Shopping bag with ${bagCount} items`}
            >
              <ShoppingBag className="h-4 w-4 stroke-[1.6] md:h-3.5 md:w-3.5" />
              <span className="hidden sm:inline">Bag</span>
              <span className="tabular-nums font-mono-tabular text-[11px] text-[#F2F0EB]/90">
                [{bagCount}]
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-11 w-11 items-center justify-center text-[#F2F0EB] transition-opacity hover:opacity-75 lg:hidden"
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
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onResetHome();
                }}
                className="font-display text-[26px] font-bold tracking-[0.14em]"
              >
                VANTA
              </button>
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
                { label: 'Collections', action: () => handleCollectionLink('all') },
                { label: 'Men', action: () => handleCollectionLink('men') },
                { label: 'Women', action: () => handleCollectionLink('women') },
                {
                  label: 'Lookbook',
                  action: () => {
                    setMobileOpen(false);
                    onNavigateLookbook();
                  },
                },
                {
                  label: 'Stylist',
                  action: () => {
                    setMobileOpen(false);
                    onNavigateStylist();
                  },
                },
                { label: 'New Arrivals', action: () => handleSectionLink('new-arrivals') },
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
                  <span>
                    Account{wishlistCount > 0 ? ` (${wishlistCount})` : ''}
                  </span>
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
