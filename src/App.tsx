import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { CAMPAIGNS } from './data/campaigns';
import { LOOKBOOK_PLATES, PRODUCTS } from './data/catalog';
import {
  AudienceSegment,
  BagItem,
  CheckoutDraft,
  GarmentSize,
  PreviewOrder,
  Product,
  ProductCategory,
} from './types';
import {
  CollectionFilterState,
  DEFAULT_COLLECTION_FILTERS,
  buildBagHash,
  buildCampaignHash,
  buildCheckoutHash,
  buildCollectionHash,
  buildOrderConfirmationHash,
  buildProductHash,
  parseHashRoute,
} from './utils/collectionRouting';
import { DEFAULT_CHECKOUT_DRAFT } from './utils/commerce';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { FeaturedCollection } from './components/FeaturedCollection';
import { BrandStatement } from './components/BrandStatement';
import { LookbookSection } from './components/LookbookSection';
import { NewArrivalsSection } from './components/NewArrivalsSection';
import { NewsletterSection } from './components/NewsletterSection';
import { Footer } from './components/Footer';
import { CollectionPage } from './components/CollectionPage';
import { ProductPage } from './components/ProductPage';
import { CampaignPage } from './components/CampaignPage';
import { CampaignDetailPage } from './components/CampaignDetailPage';
import { BagPage } from './components/BagPage';
import { CheckoutPage } from './components/CheckoutPage';
import { OrderConfirmationPage } from './components/OrderConfirmationPage';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ShoppingBagDrawer } from './components/ShoppingBagDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { AccountDrawer } from './components/AccountDrawer';
import { LookbookModal } from './components/LookbookModal';

const STORAGE_KEYS = {
  bag: 'vanta_bag_v1',
  wishlist: 'vanta_wishlist_v1',
  orders: 'vanta_orders_v1',
  newsletter: 'vanta_newsletter_v1',
  member: 'vanta_member_v1',
  checkoutDraft: 'vanta_checkout_draft_v1',
};

type AppView =
  | 'home'
  | 'collection'
  | 'product'
  | 'campaigns'
  | 'campaign'
  | 'bag'
  | 'checkout'
  | 'order-confirmation';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const initialRoute = parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '');

  const [currentView, setCurrentView] = useState<AppView>(() => {
    if (
      initialRoute.view === 'product' &&
      !PRODUCTS.some((p) => p.id === initialRoute.productId)
    ) {
      return 'collection';
    }
    if (
      initialRoute.view === 'campaign' &&
      !CAMPAIGNS.some((c) => c.slug === initialRoute.campaignSlug)
    ) {
      return 'campaigns';
    }
    return initialRoute.view;
  });
  const [collectionFilters, setCollectionFilters] = useState<CollectionFilterState>(
    initialRoute.filters
  );
  const [activeProductRoute, setActiveProductRoute] = useState<{
    productId: string;
    colorId?: string;
  } | null>(
    initialRoute.view === 'product' && initialRoute.productId
      ? { productId: initialRoute.productId, colorId: initialRoute.colorId }
      : null
  );
  const [activeCampaignSlug, setActiveCampaignSlug] = useState<string | null>(
    initialRoute.view === 'campaign' && initialRoute.campaignSlug
      ? initialRoute.campaignSlug
      : null
  );
  const [activeOrderRef, setActiveOrderRef] = useState<string | undefined>(
    initialRoute.view === 'order-confirmation' ? initialRoute.orderRef : undefined
  );
  const [homeSegment, setHomeSegment] = useState<AudienceSegment>('all');

  const [bag, setBag] = useState<BagItem[]>(() => loadJson<BagItem[]>(STORAGE_KEYS.bag, []));
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.wishlist, [])
  );
  const [orders, setOrders] = useState<PreviewOrder[]>(() =>
    loadJson<PreviewOrder[]>(STORAGE_KEYS.orders, [])
  );
  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutDraft>(() => ({
    ...DEFAULT_CHECKOUT_DRAFT,
    ...loadJson<Partial<CheckoutDraft>>(STORAGE_KEYS.checkoutDraft, {}),
  }));
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(() =>
    loadJson<string | null>(STORAGE_KEYS.newsletter, null)
  );
  const [memberName, setMemberName] = useState<string | null>(() =>
    loadJson<string | null>(STORAGE_KEYS.member, null)
  );

  const [selectedQuickView, setSelectedQuickView] = useState<{
    product: Product;
    colorId?: string;
  } | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountInitialTab, setAccountInitialTab] = useState<'wishlist' | 'orders'>('wishlist');
  const [lookbookState, setLookbookState] = useState<{
    open: boolean;
    plateIndex: number;
  }>({ open: false, plateIndex: 0 });
  const [infoNotice, setInfoNotice] = useState<{ title: string; body: string } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Persist user state to localStorage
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

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.checkoutDraft, JSON.stringify(checkoutDraft));
    } catch {
      // ignore
    }
  }, [checkoutDraft]);

  // Synchronize with browser back/forward and direct hash navigation
  useEffect(() => {
    const syncFromHash = () => {
      const parsed = parseHashRoute(window.location.hash);

      if (parsed.view === 'campaign' && parsed.campaignSlug) {
        const exists = CAMPAIGNS.some((c) => c.slug === parsed.campaignSlug);
        if (exists) {
          setCurrentView('campaign');
          setActiveCampaignSlug(parsed.campaignSlug);
          window.scrollTo({ top: 0, behavior: 'auto' });
          return;
        }
        setCurrentView('campaigns');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'campaigns') {
        setCurrentView('campaigns');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'product' && parsed.productId) {
        const exists = PRODUCTS.some((p) => p.id === parsed.productId);
        if (exists) {
          setCurrentView('product');
          setActiveProductRoute({ productId: parsed.productId, colorId: parsed.colorId });
          window.scrollTo({ top: 0, behavior: 'auto' });
          return;
        }
        setCurrentView('collection');
        setCollectionFilters({ ...DEFAULT_COLLECTION_FILTERS });
        return;
      }

      if (parsed.view === 'bag') {
        setCurrentView('bag');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'checkout') {
        setCurrentView('checkout');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'order-confirmation') {
        setCurrentView('order-confirmation');
        setActiveOrderRef(parsed.orderRef);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      setCurrentView(parsed.view);
      setCollectionFilters(parsed.filters);
      if (parsed.view === 'home' && parsed.section) {
        window.setTimeout(() => {
          const el = document.getElementById(parsed.section!);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, []);

  // Lock body scroll when any modal/drawer is open
  const anyOverlayOpen =
    Boolean(selectedQuickView) ||
    bagOpen ||
    searchOpen ||
    accountOpen ||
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

  const navigateToCollection = useCallback(
    (nextFilters: CollectionFilterState, replace = false) => {
      const hash = buildCollectionHash(nextFilters);
      const wasDifferent = currentView !== 'collection';
      setCurrentView('collection');
      setCollectionFilters(nextFilters);

      if (window.location.hash !== hash) {
        if (replace) {
          window.history.replaceState(null, '', hash);
        } else {
          window.history.pushState(null, '', hash);
        }
      }

      if (wasDifferent) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [currentView]
  );

  const navigateToProduct = useCallback((product: Product, colorId?: string) => {
    const hash = buildProductHash(product.id, colorId);
    setSelectedQuickView(null);
    setCurrentView('product');
    setActiveProductRoute({ productId: product.id, colorId });

    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateToCampaignArchive = useCallback(() => {
    const hash = buildCampaignHash();
    setLookbookState((prev) => ({ ...prev, open: false }));
    setCurrentView('campaigns');
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateToCampaignDetail = useCallback((slug: string) => {
    const hash = buildCampaignHash(slug);
    setLookbookState((prev) => ({ ...prev, open: false }));
    setCurrentView('campaign');
    setActiveCampaignSlug(slug);
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateToBag = useCallback(() => {
    const hash = buildBagHash();
    setBagOpen(false);
    setCurrentView('bag');
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateToCheckout = useCallback(() => {
    const hash = buildCheckoutHash();
    setBagOpen(false);
    setCurrentView('checkout');
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateToOrderConfirmation = useCallback((orderRef?: string) => {
    const hash = buildOrderConfirmationHash(orderRef);
    setBagOpen(false);
    setActiveOrderRef(orderRef);
    setCurrentView('order-confirmation');
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openCollectionBySegment = useCallback(
    (segment: AudienceSegment = 'all', category: 'all' | ProductCategory = 'all') => {
      navigateToCollection({
        ...DEFAULT_COLLECTION_FILTERS,
        segment,
        category,
      });
    },
    [navigateToCollection]
  );

  const handleReturnHome = useCallback(() => {
    setCurrentView('home');
    setHomeSegment('all');
    if (window.location.hash && window.location.hash !== '#') {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleScrollToSection = useCallback(
    (id: string) => {
      if (currentView !== 'home') {
        setCurrentView('home');
        window.history.pushState(null, '', `#${id}`);
        window.setTimeout(() => {
          const el = document.getElementById(id);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
        return;
      }
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [currentView]
  );

  const handleProductBack = useCallback(() => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      openCollectionBySegment('all', 'all');
    }
  }, [openCollectionBySegment]);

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
    setSelectedQuickView(null);
    setBagOpen(true);
  };

  const handleQuickAdd = (product: Product, size: GarmentSize) => {
    handleAddToBag(product, product.colors[0].id, size);
  };

  const handleCollectionQuickAdd = (product: Product, colorId: string, size: GarmentSize) => {
    handleAddToBag(product, colorId, size);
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

  const handleMoveToWishlist = (item: BagItem, product: Product) => {
    setWishlistIds((prev) =>
      prev.includes(product.id) ? prev : [...prev, product.id]
    );
    setBag((prev) => prev.filter((entry) => entry.key !== item.key));
    showToast(`Moved ${product.name} to wishlist`);
  };

  const handleCompleteCheckoutOrder = (order: PreviewOrder) => {
    setOrders((prev) => {
      const next = [order, ...prev];
      try {
        window.localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    setBag([]);
    showToast(`Preview order ${order.orderRef} recorded`);
    navigateToOrderConfirmation(order.orderRef);
  };

  const openAccountWithTab = (tab: 'wishlist' | 'orders') => {
    setAccountInitialTab(tab);
    setAccountOpen(true);
  };

  const openLookbookModal = (plateIndex = 0) => {
    setLookbookState({ open: true, plateIndex });
  };

  const activeProduct = activeProductRoute
    ? PRODUCTS.find((p) => p.id === activeProductRoute.productId) ?? null
    : null;

  const activeCampaign = activeCampaignSlug
    ? CAMPAIGNS.find((c) => c.slug === activeCampaignSlug) ?? CAMPAIGNS[0]
    : null;

  const activeOrder = activeOrderRef
    ? orders.find((o) => o.orderRef.toLowerCase() === activeOrderRef.toLowerCase()) ?? null
    : orders[0] ?? null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#080808] text-[#F2F0EB]">
        <Header
          currentView={currentView}
          bagCount={bagCount}
          wishlistCount={wishlistIds.length}
          activeSegment={currentView === 'collection' ? collectionFilters.segment : homeSegment}
          onNavigateCollection={(seg) => openCollectionBySegment(seg, 'all')}
          onNavigateLookbook={navigateToCampaignArchive}
          onNavigateSection={handleScrollToSection}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenAccount={() => openAccountWithTab('wishlist')}
          onOpenBag={() => setBagOpen(true)}
          onResetHome={handleReturnHome}
        />

        <main>
          {currentView === 'bag' ? (
            <BagPage
              items={bag}
              products={PRODUCTS}
              wishlistIds={wishlistIds}
              onUpdateQty={handleUpdateQty}
              onRemoveItem={handleRemoveBagItem}
              onMoveToWishlist={handleMoveToWishlist}
              onOpenProduct={navigateToProduct}
              onProceedToCheckout={navigateToCheckout}
              onContinueShopping={() => openCollectionBySegment('all', 'all')}
            />
          ) : currentView === 'checkout' ? (
            <CheckoutPage
              items={bag}
              products={PRODUCTS}
              draft={checkoutDraft}
              onChangeDraft={setCheckoutDraft}
              onBackToBag={navigateToBag}
              onContinueShopping={() => openCollectionBySegment('all', 'all')}
              onCompleteOrder={handleCompleteCheckoutOrder}
            />
          ) : currentView === 'order-confirmation' ? (
            <OrderConfirmationPage
              order={activeOrder}
              orderRef={activeOrderRef}
              onContinueShopping={() => openCollectionBySegment('all', 'all')}
              onOpenAccountOrders={() => openAccountWithTab('orders')}
            />
          ) : currentView === 'campaign' && activeCampaign ? (
            <CampaignDetailPage
              campaign={activeCampaign}
              allCampaigns={CAMPAIGNS}
              products={PRODUCTS}
              wishlistIds={wishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onOpenCampaign={navigateToCampaignDetail}
              onOpenArchive={navigateToCampaignArchive}
              onOpenProduct={(product) => navigateToProduct(product)}
              onQuickViewProduct={(product) => setSelectedQuickView({ product })}
            />
          ) : currentView === 'campaigns' ? (
            <CampaignPage
              campaigns={CAMPAIGNS}
              products={PRODUCTS}
              onOpenCampaign={navigateToCampaignDetail}
              onOpenProduct={(product) => navigateToProduct(product)}
              onQuickViewProduct={(product) => setSelectedQuickView({ product })}
              onBrowseCollection={() => openCollectionBySegment('all', 'all')}
              onReturnHome={handleReturnHome}
            />
          ) : currentView === 'product' && activeProduct ? (
            <ProductPage
              product={activeProduct}
              allProducts={PRODUCTS}
              initialColorId={activeProductRoute?.colorId}
              isSaved={wishlistIds.includes(activeProduct.id)}
              onToggleWishlist={handleToggleWishlist}
              onAddToBag={handleAddToBag}
              onNavigateProduct={navigateToProduct}
              onNavigateCollection={(seg, cat) =>
                openCollectionBySegment(seg ?? 'all', cat ?? 'all')
              }
              onGoBack={handleProductBack}
            />
          ) : currentView === 'collection' ? (
            <CollectionPage
              products={PRODUCTS}
              filters={collectionFilters}
              wishlistIds={wishlistIds}
              onChangeFilters={(next, replace) => navigateToCollection(next, replace)}
              onToggleWishlist={handleToggleWishlist}
              onOpenProduct={navigateToProduct}
              onQuickAdd={handleCollectionQuickAdd}
              onReturnHome={handleReturnHome}
            />
          ) : (
            <>
              <Hero
                onExplore={() => handleScrollToSection('uniform')}
                onOpenLookbook={navigateToCampaignArchive}
              />

              <FeaturedCollection
                products={PRODUCTS}
                activeSegment={homeSegment}
                onSegmentChange={setHomeSegment}
                wishlistIds={wishlistIds}
                onToggleWishlist={handleToggleWishlist}
                onOpenProduct={(product, colorId) =>
                  setSelectedQuickView({ product, colorId })
                }
                onOpenArchive={(seg) => openCollectionBySegment(seg ?? 'all', 'all')}
              />

              <BrandStatement />

              <LookbookSection
                plates={LOOKBOOK_PLATES}
                products={PRODUCTS}
                onExploreCampaign={(plateIdx) => {
                  if (plateIdx === 0 || plateIdx === undefined) {
                    navigateToCampaignDetail('form-function-freedom');
                  } else {
                    openLookbookModal(plateIdx);
                  }
                }}
                onOpenProduct={(product) => setSelectedQuickView({ product })}
              />

              <NewArrivalsSection
                products={PRODUCTS}
                wishlistIds={wishlistIds}
                onToggleWishlist={handleToggleWishlist}
                onOpenProduct={(product) => setSelectedQuickView({ product })}
                onQuickAdd={handleQuickAdd}
                onViewAll={() => openCollectionBySegment('all', 'all')}
              />

              <NewsletterSection
                subscribedEmail={subscribedEmail}
                onSubscribe={(email) => {
                  setSubscribedEmail(email);
                  showToast('Subscribed to VANTA early access');
                }}
              />
            </>
          )}
        </main>

        <Footer
          onOpenArchive={(seg) => openCollectionBySegment(seg ?? 'all', 'all')}
          onOpenLookbook={navigateToCampaignArchive}
          onOpenAccount={() => setAccountOpen(true)}
          onScrollToSection={handleScrollToSection}
          onShowInfoNotice={(title, body) => setInfoNotice({ title, body })}
        />

        {/* Shared Interactive Overlays & Quick-View Modal */}
        <ProductDetailModal
          product={selectedQuickView?.product ?? null}
          initialColorId={selectedQuickView?.colorId}
          isSaved={
            selectedQuickView ? wishlistIds.includes(selectedQuickView.product.id) : false
          }
          onClose={() => setSelectedQuickView(null)}
          onToggleWishlist={handleToggleWishlist}
          onAddToBag={handleAddToBag}
          onOpenFullPage={navigateToProduct}
        />

        <ShoppingBagDrawer
          open={bagOpen}
          items={bag}
          products={PRODUCTS}
          onClose={() => setBagOpen(false)}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveBagItem}
          onOpenBagPage={navigateToBag}
          onOpenCheckout={navigateToCheckout}
          onOpenProduct={navigateToProduct}
          onBrowseArchive={() => openCollectionBySegment('all', 'all')}
        />

        <SearchOverlay
          open={searchOpen}
          products={PRODUCTS}
          onClose={() => setSearchOpen(false)}
          onSelectProduct={(product) => navigateToProduct(product)}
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
          onOpenProduct={(product) => navigateToProduct(product)}
          onOpenOrder={(ref) => navigateToOrderConfirmation(ref)}
          initialTab={accountInitialTab}
        />

        <LookbookModal
          open={lookbookState.open}
          initialPlateIndex={lookbookState.plateIndex}
          plates={LOOKBOOK_PLATES}
          products={PRODUCTS}
          onClose={() => setLookbookState((prev) => ({ ...prev, open: false }))}
          onOpenProduct={(product) => navigateToProduct(product)}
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
