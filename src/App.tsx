import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { LOOKBOOK_PLATES, PRODUCTS } from './data/catalog';
import { AudienceSegment, BagItem, GarmentSize, PreviewOrder, Product } from './types';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { FeaturedCollection } from './components/FeaturedCollection';
import { BrandStatement } from './components/BrandStatement';
import { LookbookSection } from './components/LookbookSection';
import { NewArrivalsSection } from './components/NewArrivalsSection';
import { NewsletterSection } from './components/NewsletterSection';
import { Footer } from './components/Footer';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ShoppingBagDrawer } from './components/ShoppingBagDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { AccountDrawer } from './components/AccountDrawer';
import { CollectionArchiveModal } from './components/CollectionArchiveModal';
import { LookbookModal } from './components/LookbookModal';

const STORAGE_KEYS = {
  bag: 'vanta_bag_v1',
  wishlist: 'vanta_wishlist_v1',
  orders: 'vanta_orders_v1',
  newsletter: 'vanta_newsletter_v1',
  member: 'vanta_member_v1',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [bag, setBag] = useState<BagItem[]>(() => loadJson<BagItem[]>(STORAGE_KEYS.bag, []));
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.wishlist, [])
  );
  const [orders, setOrders] = useState<PreviewOrder[]>(() =>
    loadJson<PreviewOrder[]>(STORAGE_KEYS.orders, [])
  );
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(() =>
    loadJson<string | null>(STORAGE_KEYS.newsletter, null)
  );
  const [memberName, setMemberName] = useState<string | null>(() =>
    loadJson<string | null>(STORAGE_KEYS.member, null)
  );

  const [activeSegment, setActiveSegment] = useState<AudienceSegment>('all');
  const [selectedProduct, setSelectedProduct] = useState<{
    product: Product;
    colorId?: string;
  } | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [archiveState, setArchiveState] = useState<{
    open: boolean;
    segment: AudienceSegment;
  }>({ open: false, segment: 'all' });
  const [lookbookState, setLookbookState] = useState<{
    open: boolean;
    plateIndex: number;
  }>({ open: false, plateIndex: 0 });
  const [infoNotice, setInfoNotice] = useState<{ title: string; body: string } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.bag, JSON.stringify(bag));
    } catch {
      // ignore storage quota errors
    }
  }, [bag]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.newsletter, JSON.stringify(subscribedEmail));
    } catch {
      // ignore
    }
  }, [subscribedEmail]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.member, JSON.stringify(memberName));
    } catch {
      // ignore
    }
  }, [memberName]);

  // Lock body scroll when any modal/drawer is open
  const anyOverlayOpen =
    Boolean(selectedProduct) ||
    bagOpen ||
    searchOpen ||
    accountOpen ||
    archiveState.open ||
    lookbookState.open ||
    Boolean(infoNotice);

  useEffect(() => {
    if (!anyOverlayOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [anyOverlayOpen]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const bagCount = bag.reduce((sum, item) => sum + item.quantity, 0);

  const handleToggleWishlist = (productId: string) => {
    const product = PRODUCTS.find((p) => p.id === productId);
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      if (product) {
        showToast(exists ? `Removed ${product.name}` : `Saved ${product.name}`);
      }
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  const handleAddToBag = (product: Product, colorId: string, size: GarmentSize) => {
    const key = `${product.id}__${colorId}__${size}`;
    setBag((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { key, productId: product.id, colorId, size, quantity: 1 }];
    });
    showToast(`Added ${product.name} (${size}) to bag`);
    setSelectedProduct(null);
    setBagOpen(true);
  };

  const handleQuickAdd = (product: Product, size: GarmentSize) => {
    handleAddToBag(product, product.colors[0].id, size);
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setBag((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveBagItem = (key: string) => {
    setBag((prev) => prev.filter((item) => item.key !== key));
  };

  const handleClearAndConfirmOrder = (order: PreviewOrder) => {
    setOrders((prev) => [order, ...prev]);
    setBag([]);
  };

  const handleScrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openArchive = (segment: AudienceSegment = 'all') => {
    setArchiveState({ open: true, segment });
  };

  const openLookbook = (plateIndex = 0) => {
    setLookbookState({ open: true, plateIndex });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#080808] text-[#F2F0EB]">
        <Header
          bagCount={bagCount}
          wishlistCount={wishlistIds.length}
          activeSegment={activeSegment}
          onSelectSegment={setActiveSegment}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenAccount={() => setAccountOpen(true)}
          onOpenBag={() => setBagOpen(true)}
          onOpenArchive={openArchive}
          onResetHome={() => setActiveSegment('all')}
        />

        <main>
          <Hero
            onExplore={() => handleScrollToSection('uniform')}
            onOpenLookbook={() => openLookbook(0)}
          />

          <FeaturedCollection
            products={PRODUCTS}
            activeSegment={activeSegment}
            onSegmentChange={setActiveSegment}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onOpenProduct={(product, colorId) => setSelectedProduct({ product, colorId })}
            onOpenArchive={openArchive}
          />

          <BrandStatement />

          <LookbookSection
            plates={LOOKBOOK_PLATES}
            products={PRODUCTS}
            onExploreCampaign={openLookbook}
            onOpenProduct={(product) => setSelectedProduct({ product })}
          />

          <NewArrivalsSection
            products={PRODUCTS}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onOpenProduct={(product) => setSelectedProduct({ product })}
            onQuickAdd={handleQuickAdd}
            onViewAll={() => openArchive('all')}
          />

          <NewsletterSection
            subscribedEmail={subscribedEmail}
            onSubscribe={(email) => {
              setSubscribedEmail(email);
              showToast('Subscribed to VANTA early access');
            }}
          />
        </main>

        <Footer
          onOpenArchive={openArchive}
          onOpenLookbook={() => openLookbook(0)}
          onOpenAccount={() => setAccountOpen(true)}
          onScrollToSection={handleScrollToSection}
          onShowInfoNotice={(title, body) => setInfoNotice({ title, body })}
        />

        {/* Interactive Overlays & Drawers */}
        <ProductDetailModal
          product={selectedProduct?.product ?? null}
          initialColorId={selectedProduct?.colorId}
          isSaved={
            selectedProduct ? wishlistIds.includes(selectedProduct.product.id) : false
          }
          onClose={() => setSelectedProduct(null)}
          onToggleWishlist={handleToggleWishlist}
          onAddToBag={handleAddToBag}
        />

        <ShoppingBagDrawer
          open={bagOpen}
          items={bag}
          products={PRODUCTS}
          onClose={() => setBagOpen(false)}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveBagItem}
          onClearAndConfirmOrder={handleClearAndConfirmOrder}
          onBrowseArchive={() => openArchive('all')}
        />

        <SearchOverlay
          open={searchOpen}
          products={PRODUCTS}
          onClose={() => setSearchOpen(false)}
          onSelectProduct={(product) => setSelectedProduct({ product })}
        />

        <AccountDrawer
          open={accountOpen}
          wishlistIds={wishlistIds}
          products={PRODUCTS}
          orders={orders}
          memberName={memberName}
          onSetMemberName={setMemberName}
          onClose={() => setAccountOpen(false)}
          onRemoveWishlist={handleToggleWishlist}
          onOpenProduct={(product) => setSelectedProduct({ product })}
        />

        <CollectionArchiveModal
          open={archiveState.open}
          initialSegment={archiveState.segment}
          products={PRODUCTS}
          wishlistIds={wishlistIds}
          onClose={() => setArchiveState((prev) => ({ ...prev, open: false }))}
          onToggleWishlist={handleToggleWishlist}
          onOpenProduct={(product) => {
            setArchiveState((prev) => ({ ...prev, open: false }));
            setSelectedProduct({ product });
          }}
        />

        <LookbookModal
          open={lookbookState.open}
          initialPlateIndex={lookbookState.plateIndex}
          plates={LOOKBOOK_PLATES}
          products={PRODUCTS}
          onClose={() => setLookbookState((prev) => ({ ...prev, open: false }))}
          onOpenProduct={(product) => setSelectedProduct({ product })}
        />

        {/* Quiet Editorial Info Dialog for Footer Policies */}
        <AnimatePresence>
          {infoNotice && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setInfoNotice(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/75 p-5 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              aria-label={infoNotice.title}
            >
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-[#F2F0EB] p-8 text-[#111111]"
              >
                <div className="flex items-start justify-between gap-4 border-b border-[#111111]/15 pb-4">
                  <h3 className="font-display text-3xl font-bold uppercase leading-none">
                    {infoNotice.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setInfoNotice(null)}
                    aria-label="Close notice"
                    className="p-1 text-[#111111] hover:opacity-60"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-5 text-sm leading-relaxed text-[#3B3935]">{infoNotice.body}</p>
                <button
                  type="button"
                  onClick={() => setInfoNotice(null)}
                  className="mt-7 h-11 w-full bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
                >
                  Close
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle bottom-left status toast */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              aria-live="polite"
              className="fixed bottom-6 left-5 z-50 border border-[#F2F0EB]/20 bg-[#111111] px-5 py-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F2F0EB] md:left-10"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
