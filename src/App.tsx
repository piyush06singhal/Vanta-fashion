import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { LOOKBOOK_PLATES } from './data/catalog';
import {
  AudienceSegment,
  BagItem,
  CheckoutDraft,
  GarmentSize,
  PreviewOrder,
  Product,
  ProductCategory,
  PromotionRecord,
  StylePreferences,
} from './types';
import {
  AccountSection,
  AdminSection,
  AuthMode,
  CollectionFilterState,
  DEFAULT_COLLECTION_FILTERS,
  LegalDocumentId,
  StylistTab,
  buildAccountHash,
  buildAdminHash,
  buildAuthHash,
  buildBagHash,
  buildCampaignHash,
  buildCheckoutHash,
  buildCollectionHash,
  buildContactHash,
  buildLegalHash,
  buildOrderConfirmationHash,
  buildProductHash,
  buildStylistHash,
  hashToCleanPath,
  parseLocationRoute,
} from './utils/collectionRouting';
import { DEFAULT_CHECKOUT_DRAFT } from './utils/commerce';
import { EMPTY_STYLE_PREFERENCES, getVariantStockCount } from './utils/recommendations';
import { updateDocumentMeta } from './utils/seo';
import { useAuth } from './contexts/AuthContext';
import { useStore } from './contexts/StoreContext';
import { checkIsAdmin } from './lib/adminStore';
import { createNotificationRecord, syncAuthenticatedCart } from './lib/growthStore';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { FeaturedCollection } from './components/FeaturedCollection';
import { BrandStatement } from './components/BrandStatement';
import { LookbookSection } from './components/LookbookSection';
import { NewArrivalsSection } from './components/NewArrivalsSection';
import { NewsletterSection } from './components/NewsletterSection';
import { Footer, FooterInfoNotice } from './components/Footer';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ShoppingBagDrawer } from './components/ShoppingBagDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { AccountDrawer } from './components/AccountDrawer';
import { LookbookModal } from './components/LookbookModal';

const AdminConsole = lazy(() =>
  import('./components/admin/AdminConsole').then((m) => ({ default: m.AdminConsole }))
);
const CollectionPage = lazy(() =>
  import('./components/CollectionPage').then((m) => ({ default: m.CollectionPage }))
);
const ProductPage = lazy(() =>
  import('./components/ProductPage').then((m) => ({ default: m.ProductPage }))
);
const CampaignPage = lazy(() =>
  import('./components/CampaignPage').then((m) => ({ default: m.CampaignPage }))
);
const CampaignDetailPage = lazy(() =>
  import('./components/CampaignDetailPage').then((m) => ({ default: m.CampaignDetailPage }))
);
const StylistPage = lazy(() =>
  import('./components/StylistPage').then((m) => ({ default: m.StylistPage }))
);
const BagPage = lazy(() =>
  import('./components/BagPage').then((m) => ({ default: m.BagPage }))
);
const CheckoutPage = lazy(() =>
  import('./components/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const OrderConfirmationPage = lazy(() =>
  import('./components/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage }))
);
const AccountPage = lazy(() =>
  import('./components/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const AuthPage = lazy(() =>
  import('./components/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const LegalPage = lazy(() =>
  import('./components/LegalPage').then((m) => ({ default: m.LegalPage }))
);
const ContactPage = lazy(() =>
  import('./components/ContactPage').then((m) => ({ default: m.ContactPage }))
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[70vh] items-center justify-center bg-[#080808] px-6 text-center text-[11px] uppercase tracking-[0.22em] text-[#B6B0A7]"
    >
      Loading VANTA…
    </div>
  );
}

const STORAGE_KEYS = {
  bag: 'vanta_bag_v1',
  wishlist: 'vanta_wishlist_v1',
  newsletter: 'vanta_newsletter_v1',
  checkoutDraft: 'vanta_checkout_draft_v1',
  stylePrefs: 'vanta_style_prefs_v1',
  dismissedRecs: 'vanta_dismissed_recs_v1',
};

type AppView =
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
  | 'auth'
  | 'legal'
  | 'contact'
  | 'admin';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const {
    authReady,
    user,
    profile,
    addresses,
    wishlistEntries,
    orders: cloudOrders,
    isVerified,
    signOutUser,
    syncAddWishlist,
    syncRemoveWishlist,
    updateStylePreferences,
    persistOrder,
  } = useAuth();

  const authStateRef = useRef({ user, isVerified, authReady });
  authStateRef.current = { user, isVerified, authReady };

  const {
    products: PRODUCTS,
    campaigns: CAMPAIGNS,
    settings: storeSettings,
  } = useStore();

  const initialRoute = parseLocationRoute(
    typeof window !== 'undefined' ? window.location.pathname : '/',
    typeof window !== 'undefined' ? window.location.search : '',
    typeof window !== 'undefined' ? window.location.hash : ''
  );

  const [currentView, setCurrentView] = useState<AppView>(() => initialRoute.view);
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
    initialRoute.view === 'order-confirmation' || initialRoute.accountSection === 'order-detail'
      ? initialRoute.orderRef
      : undefined
  );
  const [activeAccountSection, setActiveAccountSection] = useState<AccountSection>(
    initialRoute.accountSection ?? 'overview'
  );
  const [activeAuthMode, setActiveAuthMode] = useState<AuthMode>(
    initialRoute.authMode ?? 'login'
  );
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocumentId>(
    initialRoute.legalDocument ?? 'privacy'
  );
  const [supportOrderRef, setSupportOrderRef] = useState<string | undefined>(
    initialRoute.view === 'contact' ? initialRoute.orderRef : undefined
  );
  const [activeAdminSection, setActiveAdminSection] = useState<AdminSection>(
    initialRoute.adminSection ?? 'overview'
  );
  const [activeStylistTab, setActiveStylistTab] = useState<StylistTab>(
    initialRoute.stylistTab ?? 'stylist'
  );
  const [activeStylistPrompt, setActiveStylistPrompt] = useState<string | undefined>(
    initialRoute.stylistPrompt
  );
  const [appliedPromo, setAppliedPromo] = useState<PromotionRecord | null>(null);
  const [bagRecoveryNotice, setBagRecoveryNotice] = useState<string | null>(null);
  const [pendingAccountTarget, setPendingAccountTarget] = useState<AccountSection | null>(
    initialRoute.view === 'account' ? (initialRoute.accountSection ?? 'overview') : null
  );
  const [homeSegment, setHomeSegment] = useState<AudienceSegment>('all');

  const [bag, setBag] = useState<BagItem[]>(() => loadJson<BagItem[]>(STORAGE_KEYS.bag, []));
  const [localWishlistIds, setLocalWishlistIds] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.wishlist, [])
  );
  const [localStylePrefs, setLocalStylePrefs] = useState<StylePreferences>(() => ({
    ...EMPTY_STYLE_PREFERENCES,
    ...loadJson<Partial<StylePreferences>>(STORAGE_KEYS.stylePrefs, {}),
  }));
  const [dismissedRecIds, setDismissedRecIds] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.dismissedRecs, [])
  );
  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutDraft>(() => ({
    ...DEFAULT_CHECKOUT_DRAFT,
    ...loadJson<Partial<CheckoutDraft>>(STORAGE_KEYS.checkoutDraft, {}),
  }));
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(() =>
    loadJson<string | null>(STORAGE_KEYS.newsletter, null)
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
  const [infoNotice, setInfoNotice] = useState<FooterInfoNotice | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!authReady || !user || !isVerified) {
      setIsAdminUser(false);
      return;
    }
    void checkIsAdmin(user.uid, user.email, user.emailVerified)
      .then((res) => {
        if (!cancelled) setIsAdminUser(res.isAdmin);
      })
      .catch(() => {
        if (!cancelled) setIsAdminUser(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isVerified]);

  // Single unified wishlist, orders, and style preference sources of truth
  const wishlistIds = user && isVerified
    ? wishlistEntries.map((e) => e.productId)
    : localWishlistIds;
  const wishlistColorPrefs: Record<string, string | undefined> = user && isVerified
    ? Object.fromEntries(wishlistEntries.map((e) => [e.productId, e.colorId]))
    : {};
  const orders = user && isVerified ? cloudOrders : [];
  const orderedProductIds = Array.from(
    new Set(orders.flatMap((o) => (o.items ?? []).map((it) => it.productId)))
  );
  const stylePreferences: StylePreferences =
    user && isVerified && profile?.stylePreferences
      ? profile.stylePreferences
      : localStylePrefs;
  const stylePersistenceNote =
    user && isVerified
      ? 'Saved securely to your VANTA cloud account profile.'
      : 'Stored locally in this browser. Sign in with a verified email to sync across devices.';

  // Persist guest local state & reset promo code when bag empties
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.bag, JSON.stringify(bag));
    } catch {
      // ignore storage quota errors
    }
    if (bag.length === 0) {
      setAppliedPromo(null);
    }
  }, [bag]);

  // Capture referral code safely (never auto-awards on link open)
  useEffect(() => {
    if (initialRoute.referralCode) {
      try {
        window.localStorage.setItem('vanta_pending_ref_v1', initialRoute.referralCode);
      } catch {
        // ignore
      }
      showToast(`Referral code ${initialRoute.referralCode} saved. Apply it in Account → My Referrals.`);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Verify signed abandoned-cart recovery token when opening #bag?recover=...
  const verifyRecoveryToken = useCallback(async (token: string) => {
    try {
      const resp = await fetch('/api/cart/recover-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = (await resp.json()) as { valid?: boolean; items?: BagItem[]; error?: string };
      if (data.valid && Array.isArray(data.items) && data.items.length > 0) {
        const validItems = data.items.filter(
          (it) =>
            it &&
            typeof it.quantity === 'number' &&
            it.quantity > 0 &&
            PRODUCTS.some((p) => p.id === it.productId)
        );
        if (validItems.length > 0) {
          setBag(validItems);
          setBagRecoveryNotice('Your saved bag was restored from the recovery link.');
          window.history.replaceState(null, '', hashToCleanPath(buildBagHash()));
        } else {
          setBagRecoveryNotice('Recovered items are no longer available in the catalog.');
        }
      } else {
        setBagRecoveryNotice(data.error || 'This cart recovery link is invalid or expired.');
      }
    } catch {
      setBagRecoveryNotice('Unable to verify recovery link right now.');
    }
  }, []);

  useEffect(() => {
    if (initialRoute.recoverToken) {
      void verifyRecoveryToken(initialRoute.recoverToken);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced sync of authenticated verified customer's active cart for abandoned-cart tracking
  useEffect(() => {
    if (!user || !isVerified || bag.length === 0) return;
    const timer = window.setTimeout(() => {
      const subtotalInr = bag.reduce((sum, item) => {
        const p = PRODUCTS.find((pr) => pr.id === item.productId);
        return sum + (p ? p.priceInr * item.quantity : 0);
      }, 0);
      void syncAuthenticatedCart({
        userId: user.uid,
        customerEmail: profile?.email ?? user.email ?? undefined,
        customerName: profile?.fullName ?? user.displayName ?? undefined,
        items: bag,
        subtotalInr,
        marketingConsent: Boolean(
          profile?.notificationPreferences?.abandonedCartEmails ?? profile?.marketingConsent
        ),
        converted: false,
      });
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [bag, user, isVerified, profile, PRODUCTS]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify(localWishlistIds));
    } catch {
      // ignore
    }
  }, [localWishlistIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.newsletter, JSON.stringify(subscribedEmail));
    } catch {
      // ignore
    }
  }, [subscribedEmail]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.checkoutDraft, JSON.stringify(checkoutDraft));
    } catch {
      // ignore
    }
  }, [checkoutDraft]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.stylePrefs, JSON.stringify(localStylePrefs));
    } catch {
      // ignore
    }
  }, [localStylePrefs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.dismissedRecs, JSON.stringify(dismissedRecIds));
    } catch {
      // ignore
    }
  }, [dismissedRecIds]);

  // Synchronize with browser back/forward, clean History API paths, and legacy hash links
  useEffect(() => {
    const syncFromHash = () => {
      const parsed = parseLocationRoute(
        window.location.pathname,
        window.location.search,
        window.location.hash
      );
      // Seamlessly upgrade legacy #route URLs to clean History API paths (preserving bare home section anchors)
      if (window.location.hash && parsed.view !== 'home') {
        const clean = hashToCleanPath(window.location.hash);
        window.history.replaceState(null, '', clean);
      }

      if (parsed.view === 'admin') {
        setCurrentView('admin');
        setActiveAdminSection(parsed.adminSection ?? 'overview');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'campaign' && parsed.campaignSlug) {
        setCurrentView('campaign');
        setActiveCampaignSlug(parsed.campaignSlug);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'campaigns') {
        setCurrentView('campaigns');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'stylist') {
        setCurrentView('stylist');
        setActiveStylistTab(parsed.stylistTab ?? 'stylist');
        setActiveStylistPrompt(parsed.stylistPrompt);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'product' && parsed.productId) {
        setCurrentView('product');
        setActiveProductRoute({ productId: parsed.productId, colorId: parsed.colorId });
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'auth') {
        setCurrentView('auth');
        setActiveAuthMode(parsed.authMode ?? 'login');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'legal') {
        setCurrentView('legal');
        setActiveLegalDoc(parsed.legalDocument ?? 'privacy');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'contact') {
        setCurrentView('contact');
        setSupportOrderRef(parsed.orderRef);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'account') {
        const nextSection = parsed.accountSection ?? 'overview';
        setCurrentView('account');
        setActiveAccountSection(nextSection);
        if (nextSection === 'order-detail') {
          setActiveOrderRef(parsed.orderRef);
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'bag') {
        setCurrentView('bag');
        if (parsed.recoverToken) {
          void verifyRecoveryToken(parsed.recoverToken);
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (parsed.view === 'checkout') {
        const currentAuth = authStateRef.current;
        if (currentAuth.authReady && (!currentAuth.user || !currentAuth.isVerified)) {
          showToast('Please sign in and verify your account to access checkout.');
          setCurrentView('auth');
          setActiveAuthMode('login');
          window.history.replaceState(null, '', hashToCleanPath(buildAuthHash('login')));
          return;
        }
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

  useEffect(() => {
    if (!infoNotice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInfoNotice(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [infoNotice]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const pushCleanRoute = useCallback((hash: string, replace = false) => {
    const target = hashToCleanPath(hash);
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== target || window.location.hash) {
      if (replace) {
        window.history.replaceState(null, '', target);
      } else {
        window.history.pushState(null, '', target);
      }
    }
  }, []);

  const navigateToCollection = useCallback(
    (nextFilters: CollectionFilterState, replace = false) => {
      const hash = buildCollectionHash(nextFilters);
      const wasDifferent = currentView !== 'collection';
      setCurrentView('collection');
      setCollectionFilters(nextFilters);
      pushCleanRoute(hash, replace);

      if (wasDifferent) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [currentView, pushCleanRoute]
  );

  const navigateToProduct = useCallback((product: Product, colorId?: string) => {
    const hash = buildProductHash(product.id, colorId);
    setSelectedQuickView(null);
    setCurrentView('product');
    setActiveProductRoute({ productId: product.id, colorId });
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const navigateToCampaignArchive = useCallback(() => {
    const hash = buildCampaignHash();
    setLookbookState((prev) => ({ ...prev, open: false }));
    setCurrentView('campaigns');
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const navigateToCampaignDetail = useCallback((slug: string) => {
    const hash = buildCampaignHash(slug);
    setLookbookState((prev) => ({ ...prev, open: false }));
    setCurrentView('campaign');
    setActiveCampaignSlug(slug);
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const navigateToBag = useCallback(() => {
    const hash = buildBagHash();
    setBagOpen(false);
    setCurrentView('bag');
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const navigateToCheckout = useCallback(() => {
    if (!user || !isVerified) {
      showToast('Please sign in or create an account to proceed to checkout and make payments.');
      setActiveAuthMode('login');
      setCurrentView('auth');
      pushCleanRoute('#login');
      return;
    }
    const hash = buildCheckoutHash();
    setBagOpen(false);
    setCurrentView('checkout');
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [user, isVerified, showToast, pushCleanRoute]);

  const navigateToOrderConfirmation = useCallback((orderRef?: string) => {
    const hash = buildOrderConfirmationHash(orderRef);
    setBagOpen(false);
    setActiveOrderRef(orderRef);
    setCurrentView('order-confirmation');
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const navigateToAccount = useCallback((section: AccountSection = 'overview', orderRef?: string) => {
    const hash = buildAccountHash(section, orderRef);
    setAccountOpen(false);
    setActiveAccountSection(section);
    if (section === 'order-detail') {
      setActiveOrderRef(orderRef);
    }
    setPendingAccountTarget(section);
    setCurrentView('account');
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const navigateToAuth = useCallback((mode: AuthMode = 'login') => {
    const hash = buildAuthHash(mode);
    setAccountOpen(false);
    setActiveAuthMode(mode);
    setCurrentView('auth');
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const navigateToLegal = useCallback((docId: LegalDocumentId = 'privacy') => {
    const hash = buildLegalHash(docId);
    setInfoNotice(null);
    setActiveLegalDoc(docId);
    setCurrentView('legal');
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const navigateToContact = useCallback((orderRef?: string) => {
    const hash = buildContactHash(orderRef);
    setInfoNotice(null);
    setSupportOrderRef(orderRef);
    setCurrentView('contact');
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const navigateToAdminSection = useCallback((section: AdminSection = 'overview') => {
    const hash = buildAdminHash(section);
    setActiveAdminSection(section);
    setCurrentView('admin');
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const navigateToStylist = useCallback((tab: StylistTab = 'stylist', prompt?: string) => {
    const hash = buildStylistHash(tab, prompt);
    setActiveStylistTab(tab);
    setActiveStylistPrompt(prompt);
    setCurrentView('stylist');
    pushCleanRoute(hash);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pushCleanRoute]);

  const handleSaveStylePreferences = useCallback(
    async (next: StylePreferences) => {
      setLocalStylePrefs(next);
      if (user && isVerified) {
        await updateStylePreferences(next);
      }
      showToast('Style preferences saved');
    },
    [user, isVerified, updateStylePreferences, showToast]
  );

  const handleDismissRecommendation = useCallback(
    (productId: string) => {
      setDismissedRecIds((prev) =>
        prev.includes(productId) ? prev : [...prev, productId]
      );
      showToast('Recommendation hidden');
    },
    [showToast]
  );

  const handleResetDismissedRecs = useCallback(() => {
    setDismissedRecIds([]);
    showToast('Recommendations restored');
  }, [showToast]);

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
    if (window.location.pathname !== '/' || window.location.search || window.location.hash) {
      window.history.pushState(null, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleScrollToSection = useCallback(
    (id: string) => {
      if (currentView !== 'home') {
        setCurrentView('home');
        window.history.pushState(null, '', `/#${id}`);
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
    const exists = wishlistIds.includes(productId);

    if (user && isVerified) {
      if (exists) {
        void syncRemoveWishlist(productId)
          .then(() => {
            if (product) showToast(`Removed ${product.name}`);
          })
          .catch(() => showToast('Unable to update wishlist'));
      } else {
        void syncAddWishlist(productId, product?.colors[0]?.id)
          .then(() => {
            if (product) showToast(`Saved ${product.name}`);
          })
          .catch(() => showToast('Unable to update wishlist'));
      }
      return;
    }

    setLocalWishlistIds((prev) => {
      const has = prev.includes(productId);
      if (product) {
        showToast(has ? `Removed ${product.name}` : `Saved ${product.name}`);
      }
      return has ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  const handleAddToBag = (product: Product, colorId: string, size: GarmentSize) => {
    const validColor = product.colors.some((c) => c.id === colorId);
    const validSize = product.sizes.includes(size);
    if (!validColor || !validSize) {
      showToast('Selected variant is unavailable');
      return;
    }

    const availableStock = getVariantStockCount(product, colorId, size);
    if (availableStock !== null && availableStock <= 0) {
      showToast('Selected variant is out of stock');
      return;
    }

    const key = `${product.id}__${colorId}__${size}`;
    const existingItem = bag.find((item) => item.key === key);
    if (
      availableStock !== null &&
      existingItem &&
      existingItem.quantity >= availableStock
    ) {
      showToast(`Only ${availableStock} unit${availableStock === 1 ? '' : 's'} available for ${product.name} (${size})`);
      setSelectedQuickView(null);
      setBagOpen(true);
      return;
    }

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

  const handleQuickAdd = (product: Product, size: GarmentSize, colorId?: string) => {
    handleAddToBag(product, colorId ?? product.colors[0].id, size);
  };

  const handleCollectionQuickAdd = (product: Product, colorId: string, size: GarmentSize) => {
    handleAddToBag(product, colorId, size);
  };

  const handleUpdateQty = (key: string, delta: number) => {
    const target = bag.find((item) => item.key === key);
    if (target && delta > 0) {
      const product = PRODUCTS.find((p) => p.id === target.productId);
      if (product) {
        const availableStock = getVariantStockCount(product, target.colorId, target.size);
        if (availableStock !== null && target.quantity + delta > availableStock) {
          showToast(`Maximum available stock (${availableStock}) reached`);
          return;
        }
      }
    }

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
    if (user && isVerified) {
      void syncAddWishlist(product.id, item.colorId)
        .then(() => {
          setBag((prev) => prev.filter((entry) => entry.key !== item.key));
          showToast(`Moved ${product.name} to wishlist`);
        })
        .catch(() => {
          showToast('Unable to move item to wishlist');
        });
      return;
    }

    setLocalWishlistIds((prev) =>
      prev.includes(product.id) ? prev : [...prev, product.id]
    );
    setBag((prev) => prev.filter((entry) => entry.key !== item.key));
    showToast(`Moved ${product.name} to wishlist`);
  };

  const handleCompleteCheckoutOrder = async (order: PreviewOrder): Promise<void> => {
    if (!user || !isVerified) {
      throw new Error('Please sign in with a verified email address to complete your order.');
    }

    const saved = await persistOrder(order);
    void syncAuthenticatedCart({
      userId: user.uid,
      customerEmail: profile?.email ?? user.email ?? undefined,
      customerName: profile?.fullName ?? user.displayName ?? undefined,
      items: [],
      subtotalInr: 0,
      marketingConsent: Boolean(profile?.marketingConsent),
      converted: true,
      convertedOrderRef: saved.orderRef,
    });
    void createNotificationRecord({
      userId: user.uid,
      category: 'order',
      title: `Order Received · ${saved.orderRef}`,
      message: saved.razorpayPaymentId
        ? `Order ${saved.orderRef} (${saved.itemsCount} item${saved.itemsCount === 1 ? '' : 's'}) confirmed via Razorpay (${saved.razorpayPaymentId}).`
        : saved.paymentStatusLabel === 'Gift Card Settled — Zero Balance Due'
          ? `Order ${saved.orderRef} (${saved.itemsCount} item${saved.itemsCount === 1 ? '' : 's'}) settled with gift card credit.`
          : saved.paymentMethod === 'cod'
            ? `COD order ${saved.orderRef} (${saved.itemsCount} item${saved.itemsCount === 1 ? '' : 's'}) recorded. Payment due on delivery.`
            : `Preview order ${saved.orderRef} (${saved.itemsCount} item${saved.itemsCount === 1 ? '' : 's'}) recorded (${saved.paymentStatusLabel ?? 'unpaid demonstration'}).`,
      linkHash: `#account/orders/${saved.orderRef}`,
      channel: 'in-app',
      emailDeliveryStatus: 'not-applicable',
    }).catch(() => undefined);
    setBag([]);
    setAppliedPromo(null);
    showToast(`Order ${saved.orderRef} saved to your account`);
    navigateToOrderConfirmation(saved.orderRef);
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
    ? CAMPAIGNS.find((c) => c.slug === activeCampaignSlug) ?? null
    : null;

  const activeOrder = activeOrderRef
    ? orders.find((o) => o.orderRef.toLowerCase() === activeOrderRef.toLowerCase()) ?? null
    : orders[0] ?? null;

  // Dynamic document metadata and Product JSON-LD
  useEffect(() => {
    switch (currentView) {
      case 'collection': {
        const segmentLabel =
          collectionFilters.segment === 'men'
            ? 'Men'
            : collectionFilters.segment === 'women'
              ? 'Women'
              : 'All Collections';
        updateDocumentMeta({
          title: `${segmentLabel} — VANTA`,
          description: `Explore VANTA ${segmentLabel.toLowerCase()} — minimalist heavyweight streetwear, oversized silhouettes, and limited seasonal garments.`,
          breadcrumbs: [
            { name: 'Home', url: '' },
            { name: segmentLabel, url: buildCollectionHash(collectionFilters) },
          ],
        });
        break;
      }
      case 'product': {
        if (activeProduct) {
          updateDocumentMeta({
            title: `${activeProduct.name} — VANTA`,
            description: activeProduct.description,
            product: activeProduct,
            breadcrumbs: [
              { name: 'Home', url: '' },
              { name: 'Collections', url: '/collections' },
              { name: activeProduct.name, url: buildProductHash(activeProduct.id) },
            ],
          });
        } else {
          updateDocumentMeta({
            title: 'Garment Not Found — VANTA',
            description: 'The requested VANTA garment could not be found in the current archive.',
            noIndex: true,
          });
        }
        break;
      }
      case 'campaigns': {
        updateDocumentMeta({
          title: 'Campaigns & Lookbook — VANTA',
          description: 'Explore seasonal VANTA visual campaigns, lookbook plates, and editorial garment studies.',
          breadcrumbs: [
            { name: 'Home', url: '' },
            { name: 'Campaigns', url: '/lookbook' },
          ],
        });
        break;
      }
      case 'campaign': {
        if (activeCampaign) {
          updateDocumentMeta({
            title: `${activeCampaign.title} — VANTA Campaign`,
            description: activeCampaign.summary,
            image: activeCampaign.heroImage,
            breadcrumbs: [
              { name: 'Home', url: '' },
              { name: 'Campaigns', url: '/lookbook' },
              { name: activeCampaign.title, url: buildCampaignHash(activeCampaign.slug) },
            ],
          });
        } else {
          updateDocumentMeta({
            title: 'Campaign Not Found — VANTA',
            description: 'The requested VANTA campaign could not be found in the archive.',
            noIndex: true,
          });
        }
        break;
      }
      case 'bag': {
        updateDocumentMeta({
          title: 'Shopping Bag — VANTA',
          description: 'Review your selected VANTA garments before checkout.',
          noIndex: true,
        });
        break;
      }
      case 'checkout': {
        updateDocumentMeta({
          title: 'Checkout — VANTA',
          description: 'Complete shipping details and record your VANTA order.',
          noIndex: true,
        });
        break;
      }
      case 'order-confirmation': {
        updateDocumentMeta({
          title: activeOrderRef ? `Order ${activeOrderRef} — VANTA` : 'Order Summary — VANTA',
          description: 'Review your VANTA order confirmation and dispatch summary.',
          noIndex: true,
        });
        break;
      }
      case 'stylist': {
        updateDocumentMeta({
          title: 'Personal Stylist & Outfit Builder — VANTA',
          description: 'Curate complete contemporary streetwear looks, build outfits, and refine your style profile grounded in the live VANTA Archive 04 catalogue.',
        });
        break;
      }
      case 'account': {
        const labels: Record<AccountSection, string> = {
          overview: 'Account',
          profile: 'Profile',
          style: 'Style Profile',
          orders: 'Orders',
          'order-detail': 'Order Detail',
          addresses: 'Addresses',
          wishlist: 'Saved Pieces',
          reviews: 'My Reviews',
          rewards: 'My Rewards',
          'gift-cards': 'My Gift Cards',
          referrals: 'My Referrals',
          notifications: 'Notifications',
          preferences: 'Preferences',
        };
        updateDocumentMeta({
          title: `${labels[activeAccountSection]} — VANTA`,
          description: 'Manage your VANTA profile, style preferences, saved addresses, wishlist, and order history.',
          noIndex: true,
        });
        break;
      }
      case 'auth': {
        const authLabels: Record<AuthMode, string> = {
          login: 'Sign In',
          register: 'Create Account',
          'forgot-password': 'Reset Password',
        };
        updateDocumentMeta({
          title: `${authLabels[activeAuthMode]} — VANTA`,
          description: 'Access your private VANTA client account, saved pieces, and order history.',
          noIndex: true,
        });
        break;
      }
      case 'legal': {
        const legalTitles: Record<LegalDocumentId, string> = {
          privacy: 'Privacy Policy — VANTA',
          terms: 'Terms & Conditions — VANTA',
          'cancellations-refunds': 'Cancellation & Refunds — VANTA',
          cookies: 'Cookies & Storage — VANTA',
        };
        const legalDescriptions: Record<LegalDocumentId, string> = {
          privacy: 'Read the VANTA Privacy Policy covering account, checkout, AI stylist, and virtual try-on data practices.',
          terms: 'Review VANTA Terms & Conditions for storefront access, verified orders, and AI fit guidance.',
          'cancellations-refunds': 'Read VANTA pre-dispatch cancellation, 14-day return, exchange, and Razorpay refund policies.',
          cookies: 'Details on essential browser storage, Firebase authentication tokens, and zero ad tracking at VANTA.',
        };
        updateDocumentMeta({
          title: legalTitles[activeLegalDoc],
          description: legalDescriptions[activeLegalDoc],
          breadcrumbs: [
            { name: 'Home', url: '' },
            { name: legalTitles[activeLegalDoc].replace(' — VANTA', ''), url: buildLegalHash(activeLegalDoc) },
          ],
        });
        break;
      }
      case 'contact': {
        updateDocumentMeta({
          title: 'Contact & Client Support — VANTA',
          description: 'Reach VANTA Client Concierge regarding orders, payments, exchanges, garment fit, or website issues.',
          breadcrumbs: [
            { name: 'Home', url: '' },
            { name: 'Contact & Support', url: '/contact' },
          ],
        });
        break;
      }
      case 'admin': {
        updateDocumentMeta({
          title: 'Admin Console — VANTA Operations',
          description: 'Restricted VANTA store operations console.',
          noIndex: true,
        });
        break;
      }
      default: {
        updateDocumentMeta({
          title: 'VANTA — Wear Your Identity',
          description:
            'Contemporary minimalist streetwear. Heavyweight fabrics, oversized silhouettes, and limited seasonal drops.',
        });
      }
    }
  }, [
    currentView,
    collectionFilters.segment,
    activeProduct,
    activeCampaign,
    activeOrderRef,
    activeAccountSection,
    activeAuthMode,
    activeLegalDoc,
  ]);

  if (currentView === 'admin') {
    return (
      <MotionConfig reducedMotion="user">
        <Suspense fallback={<RouteLoadingFallback />}>
          <AdminConsole
            section={activeAdminSection}
            onChangeSection={navigateToAdminSection}
            onReturnStorefront={handleReturnHome}
            onToast={showToast}
          />
        </Suspense>
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              aria-live="polite"
              className="fixed bottom-6 left-5 z-[90] border border-[#F2F0EB]/20 bg-[#111111] px-5 py-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F2F0EB] md:left-10"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#080808] text-[#F2F0EB]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-[#F2F0EB] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:uppercase focus:tracking-[0.16em] focus:text-[#080808]"
        >
          Skip to main content
        </a>
        <Header
          currentView={currentView}
          bagCount={bagCount}
          wishlistCount={wishlistIds.length}
          activeSegment={currentView === 'collection' ? collectionFilters.segment : homeSegment}
          onNavigateCollection={(seg) => openCollectionBySegment(seg, 'all')}
          onNavigateLookbook={navigateToCampaignArchive}
          onNavigateStylist={() => navigateToStylist('stylist')}
          onNavigateContact={() => navigateToContact()}
          onNavigateSection={handleScrollToSection}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenAccount={() => openAccountWithTab('wishlist')}
          onOpenBag={() => setBagOpen(true)}
          onResetHome={handleReturnHome}
        />

        <main id="main-content" tabIndex={-1}>
          <Suspense fallback={<RouteLoadingFallback />}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${currentView}-${currentView === 'product' ? activeProductRoute?.productId ?? '' : currentView === 'campaign' ? activeCampaignSlug ?? '' : ''}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
          {currentView === 'auth' ? (
            <AuthPage
              mode={activeAuthMode}
              onChangeMode={navigateToAuth}
              onAuthenticated={() =>
                navigateToAccount(pendingAccountTarget ?? 'overview')
              }
              onReturnHome={handleReturnHome}
            />
          ) : currentView === 'account' ? (
            !authReady ? (
              <div className="flex min-h-[70vh] items-center justify-center bg-[#F2F0EB] text-xs uppercase tracking-[0.2em] text-[#595651]">
                Checking session…
              </div>
            ) : !user ? (
              <AuthPage
                mode={activeAuthMode}
                onChangeMode={setActiveAuthMode}
                notice="Sign in or create an account to access your private VANTA dashboard, saved addresses, and order history."
                onAuthenticated={() =>
                  navigateToAccount(activeAccountSection ?? 'overview', activeOrderRef)
                }
                onReturnHome={handleReturnHome}
              />
            ) : (
              <AccountPage
                section={activeAccountSection}
                orderRef={activeOrderRef}
                products={PRODUCTS}
                wishlistIds={wishlistIds}
                wishlistColorPrefs={wishlistColorPrefs}
                stylePreferences={stylePreferences}
                stylePersistenceNote={stylePersistenceNote}
                onSaveStylePreferences={handleSaveStylePreferences}
                onNavigateSection={navigateToAccount}
                onRemoveWishlist={handleToggleWishlist}
                onOpenProduct={navigateToProduct}
                onAddToBag={handleAddToBag}
                onContinueShopping={() => openCollectionBySegment('all', 'all')}
                onSignedOut={handleReturnHome}
                onOpenAdmin={isAdminUser ? () => navigateToAdminSection('overview') : undefined}
                onReportOrderIssue={(ref) => navigateToContact(ref)}
              />
            )
          ) : currentView === 'stylist' ? (
            <StylistPage
              initialTab={activeStylistTab}
              initialPrompt={activeStylistPrompt}
              products={PRODUCTS}
              preferences={stylePreferences}
              persistenceNote={stylePersistenceNote}
              wishlistIds={wishlistIds}
              orderedProductIds={orderedProductIds}
              dismissedRecIds={dismissedRecIds}
              onTabChange={(tab) => navigateToStylist(tab)}
              onSavePreferences={handleSaveStylePreferences}
              onDismissRecommendation={handleDismissRecommendation}
              onResetDismissedRecs={handleResetDismissedRecs}
              onAddToBag={handleAddToBag}
              onToggleWishlist={handleToggleWishlist}
              onOpenProduct={navigateToProduct}
            />
          ) : currentView === 'bag' ? (
            <BagPage
              items={bag}
              products={PRODUCTS}
              wishlistIds={wishlistIds}
              settings={storeSettings}
              appliedPromo={appliedPromo}
              isNewCustomer={orders.filter((o) => o.orderStatus !== 'cancelled').length === 0}
              isSignedIn={Boolean(user && isVerified)}
              recoveryNotice={bagRecoveryNotice}
              onApplyPromo={setAppliedPromo}
              onUpdateQty={handleUpdateQty}
              onRemoveItem={handleRemoveBagItem}
              onMoveToWishlist={handleMoveToWishlist}
              onOpenProduct={navigateToProduct}
              onProceedToCheckout={navigateToCheckout}
              onContinueShopping={() => openCollectionBySegment('all', 'all')}
            />
          ) : currentView === 'checkout' ? (
            !authReady ? (
              <div className="flex min-h-[70vh] items-center justify-center bg-[#F2F0EB] text-xs uppercase tracking-[0.2em] text-[#595651]">
                Checking session…
              </div>
            ) : !user || !isVerified ? (
              <AuthPage
                mode={activeAuthMode}
                onChangeMode={navigateToAuth}
                notice={
                  !user
                    ? 'Please sign in or create an account to access checkout and place orders.'
                    : 'Please verify your email address before proceeding to checkout.'
                }
                onAuthenticated={navigateToCheckout}
                onReturnHome={handleReturnHome}
              />
            ) : (
              <CheckoutPage
                items={bag}
                products={PRODUCTS}
                draft={checkoutDraft}
                profile={profile}
                savedAddresses={addresses}
                settings={storeSettings}
                appliedPromo={appliedPromo}
                isNewCustomer={orders.filter((o) => o.orderStatus !== 'cancelled').length === 0}
                onChangeDraft={setCheckoutDraft}
                onBackToBag={navigateToBag}
                onContinueShopping={() => openCollectionBySegment('all', 'all')}
                onCompleteOrder={handleCompleteCheckoutOrder}
              />
            )
          ) : currentView === 'order-confirmation' ? (
            <OrderConfirmationPage
              order={activeOrder}
              orderRef={activeOrderRef}
              onContinueShopping={() => openCollectionBySegment('all', 'all')}
              onOpenAccountOrders={() => {
                const ref = activeOrder?.orderRef ?? activeOrderRef;
                if (user && ref) {
                  navigateToAccount('order-detail', ref);
                } else if (user) {
                  navigateToAccount('orders');
                } else {
                  openAccountWithTab('orders');
                }
              }}
              onReportIssue={(ref) => navigateToContact(ref)}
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
          ) : currentView === 'campaign' ? (
            <section className="flex min-h-[70vh] items-center justify-center bg-[#F2F0EB] px-6 py-24 text-[#111111]">
              <div className="w-full max-w-md border border-[#111111]/15 p-10 text-center">
                <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#595651]">
                  Archive Notice
                </p>
                <h1 className="mt-4 font-display text-4xl font-bold uppercase leading-none">
                  Campaign Not Found
                </h1>
                <p className="mt-4 text-sm leading-relaxed text-[#3B3935]">
                  The requested campaign edition is unavailable or the archive link may be outdated.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={navigateToCampaignArchive}
                    className="h-11 flex-1 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
                  >
                    View Campaigns
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnHome}
                    className="h-11 flex-1 border border-[#111111]/25 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                  >
                    Return Home
                  </button>
                </div>
              </div>
            </section>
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
              settings={storeSettings}
              stylePreferences={stylePreferences}
              dismissedRecIds={dismissedRecIds}
              onDismissRecommendation={handleDismissRecommendation}
              onToggleWishlist={handleToggleWishlist}
              onAddToBag={handleAddToBag}
              onNavigateProduct={navigateToProduct}
              onNavigateCollection={(seg, cat) =>
                openCollectionBySegment(seg ?? 'all', cat ?? 'all')
              }
              onGoBack={handleProductBack}
            />
          ) : currentView === 'product' ? (
            <section className="flex min-h-[70vh] items-center justify-center bg-[#F2F0EB] px-6 py-24 text-[#111111]">
              <div className="w-full max-w-md border border-[#111111]/15 p-10 text-center">
                <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#595651]">
                  Catalog Notice
                </p>
                <h1 className="mt-4 font-display text-4xl font-bold uppercase leading-none">
                  Product Not Found
                </h1>
                <p className="mt-4 text-sm leading-relaxed text-[#3B3935]">
                  This garment is no longer listed in the active catalog or the link could not be resolved.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => openCollectionBySegment('all', 'all')}
                    className="h-11 flex-1 bg-[#111111] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
                  >
                    Browse Collection
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnHome}
                    className="h-11 flex-1 border border-[#111111]/25 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                  >
                    Return Home
                  </button>
                </div>
              </div>
            </section>
          ) : currentView === 'legal' ? (
            <LegalPage
              documentId={activeLegalDoc}
              settings={storeSettings}
              onSelectDocument={navigateToLegal}
              onReturnHome={handleReturnHome}
              onOpenAccountOrders={() =>
                user ? navigateToAccount('orders') : navigateToAuth('login')
              }
            />
          ) : currentView === 'contact' ? (
            <ContactPage
              settings={storeSettings}
              userId={user?.uid}
              isVerified={isVerified}
              profile={profile}
              orders={orders}
              initialOrderRef={supportOrderRef}
              onReturnHome={handleReturnHome}
              onOpenOrders={() =>
                user ? navigateToAccount('orders') : navigateToAuth('login')
              }
              onOpenStylist={() => navigateToStylist('stylist')}
              onOpenRefundPolicy={() => navigateToLegal('cancellations-refunds')}
              onOpenAuth={() => navigateToAuth('login')}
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
                onOpenProduct={(product, colorId) => setSelectedQuickView({ product, colorId })}
                onQuickAdd={handleQuickAdd}
                onViewAll={() => openCollectionBySegment('all', 'all')}
              />

              <NewsletterSection
                subscribedEmail={subscribedEmail}
                onSubscribe={(email, status) => {
                  setSubscribedEmail(email);
                  showToast(
                    status === 'already-subscribed'
                      ? 'This email is already on the VANTA list'
                      : 'Saved to VANTA early access list'
                  );
                }}
                onResetSubscription={() => setSubscribedEmail(null)}
              />
            </>
          )}
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>

        <Footer
          supportEmail={storeSettings.supportEmail}
          headquarters={storeSettings.headquarters}
          settings={storeSettings}
          onOpenArchive={(seg) => openCollectionBySegment(seg ?? 'all', 'all')}
          onOpenLookbook={navigateToCampaignArchive}
          onOpenStylist={() => navigateToStylist('stylist')}
          onOpenBag={() => setBagOpen(true)}
          onOpenAccount={() => setAccountOpen(true)}
          onTrackOrder={() =>
            user ? navigateToAccount('orders') : openAccountWithTab('orders')
          }
          onOpenContact={() => navigateToContact()}
          onOpenLegal={navigateToLegal}
          onScrollToSection={handleScrollToSection}
          onShowInfoNotice={(notice) => setInfoNotice(notice)}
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
          settings={storeSettings}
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
          preferences={stylePreferences}
          onClose={() => setSearchOpen(false)}
          onSelectProduct={(product) => navigateToProduct(product)}
          onAskStylist={(promptText) => navigateToStylist('stylist', promptText)}
        />

        <AccountDrawer
          open={accountOpen}
          wishlistIds={wishlistIds}
          products={PRODUCTS}
          orders={orders}
          memberName={profile?.fullName ?? user?.displayName ?? null}
          memberEmail={profile?.email ?? user?.email ?? null}
          isAuthenticated={Boolean(user)}
          onSignOut={() => {
            void signOutUser().then(() => {
              showToast('Signed out');
              setAccountOpen(false);
            });
          }}
          onOpenAuth={(mode) => navigateToAuth(mode)}
          onOpenAccountPage={(section) => navigateToAccount(section ?? 'overview')}
          onOpenAdmin={isAdminUser ? () => navigateToAdminSection('overview') : undefined}
          onClose={() => setAccountOpen(false)}
          onRemoveWishlist={handleToggleWishlist}
          onOpenProduct={(product) => navigateToProduct(product)}
          onOpenOrder={(ref) =>
            user ? navigateToAccount('order-detail', ref) : navigateToOrderConfirmation(ref)
          }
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
                className="w-full max-w-md border border-[#111111]/15 bg-[#F2F0EB] p-8 text-[#111111] shadow-2xl"
              >
                <div className="flex items-start justify-between gap-4 border-b border-[#111111]/15 pb-4">
                  <h3 className="font-display text-3xl font-bold uppercase leading-none">
                    {infoNotice.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setInfoNotice(null)}
                    aria-label="Close notice"
                    className="flex h-9 w-9 items-center justify-center text-[#111111] transition-opacity hover:opacity-60"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-5 text-sm leading-relaxed text-[#3B3935]">{infoNotice.body}</p>
                <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
                  {infoNotice.copyValue && (
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard && infoNotice.copyValue) {
                          void navigator.clipboard.writeText(infoNotice.copyValue).then(
                            () => showToast(`Copied ${infoNotice.copyValue}`),
                            () => showToast(infoNotice.copyValue ?? 'Copied')
                          );
                        }
                      }}
                      className="h-11 flex-1 border border-[#111111] px-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                    >
                      {infoNotice.copyLabel ?? 'Copy Contact'}
                    </button>
                  )}
                  {infoNotice.actionLabel && infoNotice.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        const fn = infoNotice.onAction;
                        setInfoNotice(null);
                        fn?.();
                      }}
                      className="h-11 flex-1 border border-[#111111] px-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F2F0EB]"
                    >
                      {infoNotice.actionLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setInfoNotice(null)}
                    className="h-11 flex-1 bg-[#111111] px-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F0EB] transition-colors hover:bg-[#2A2A2A]"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle bottom-left status toast */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              key={toastMessage}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              aria-live="polite"
              className="fixed bottom-6 left-5 z-50 flex items-center gap-3 border border-[#F2F0EB]/22 bg-[#111111] px-5 py-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F2F0EB] shadow-xl md:left-10"
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 bg-[#F2F0EB]" />
              <span>{toastMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
