import { AudienceSegment, Product, ProductCategory } from '../types';

export type FitFilter = 'oversized' | 'relaxed' | 'regular';
export type GsmFilter = 'lightweight' | 'midweight' | 'heavyweight';
export type ColorFamilyFilter = 'obsidian' | 'warm-bone' | 'charcoal' | 'stone' | 'concrete';
export type SortOption = 'featured' | 'newest' | 'price-asc' | 'price-desc';

export interface CollectionFilterState {
  segment: AudienceSegment;
  category: 'all' | ProductCategory;
  fits: FitFilter[];
  gsms: GsmFilter[];
  colors: ColorFamilyFilter[];
  minPrice: number | null;
  maxPrice: number | null;
  sort: SortOption;
}

export const DEFAULT_COLLECTION_FILTERS: CollectionFilterState = {
  segment: 'all',
  category: 'all',
  fits: [],
  gsms: [],
  colors: [],
  minPrice: null,
  maxPrice: null,
  sort: 'featured',
};

export const CATEGORY_SLUG_MAP: Record<string, ProductCategory> = {
  outerwear: 'outerwear',
  hoodies: 'hoodies',
  'essential-tees': 'tees',
  tees: 'tees',
  trousers: 'trousers',
  footwear: 'footwear',
  accessories: 'accessories',
};

export const CATEGORY_TO_SLUG: Record<ProductCategory, string> = {
  outerwear: 'outerwear',
  hoodies: 'hoodies',
  tees: 'essential-tees',
  trousers: 'trousers',
  footwear: 'footwear',
  accessories: 'accessories',
};

export const COLOR_FAMILY_OPTIONS: { value: ColorFamilyFilter; label: string; hex: string }[] = [
  { value: 'obsidian', label: 'Obsidian', hex: '#101010' },
  { value: 'warm-bone', label: 'Warm Bone', hex: '#E5DFD5' },
  { value: 'charcoal', label: 'Charcoal', hex: '#343638' },
  { value: 'stone', label: 'Stone', hex: '#9E988F' },
  { value: 'concrete', label: 'Concrete', hex: '#71706D' },
];

export const FIT_OPTIONS: { value: FitFilter; label: string }[] = [
  { value: 'oversized', label: 'Oversized' },
  { value: 'relaxed', label: 'Relaxed' },
  { value: 'regular', label: 'Regular' },
];

export const GSM_OPTIONS: { value: GsmFilter; label: string; range: string }[] = [
  { value: 'lightweight', label: 'Lightweight', range: '< 300 GSM' },
  { value: 'midweight', label: 'Midweight', range: '300–400 GSM' },
  { value: 'heavyweight', label: 'Heavyweight', range: '> 400 GSM' },
];

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
];

export function parseGsmValue(gsm: string): number {
  const match = gsm.match(/\d+/);
  return match ? Number(match[0]) : 0;
}

export function getGsmTier(product: Product): GsmFilter {
  const val = parseGsmValue(product.gsm);
  if (val < 300) return 'lightweight';
  if (val <= 400) return 'midweight';
  return 'heavyweight';
}

export function getFitTags(product: Product): FitFilter[] {
  const text = `${product.fit} ${product.subtitle}`.toLowerCase();
  const tags: FitFilter[] = [];
  if (
    text.includes('oversized') ||
    text.includes('boxy') ||
    text.includes('sweeping') ||
    text.includes('cocoon')
  ) {
    tags.push('oversized');
  }
  if (text.includes('relaxed') || text.includes('wide leg') || text.includes('ultra-wide')) {
    tags.push('relaxed');
  }
  if (tags.length === 0 || text.includes('cropped') && text.includes('straight')) {
    tags.push('regular');
  }
  return Array.from(new Set(tags));
}

export function getColorFamily(colorName: string): ColorFamilyFilter {
  const n = colorName.toLowerCase();
  if (n.includes('bone')) return 'warm-bone';
  if (n.includes('stone')) return 'stone';
  if (n.includes('concrete')) return 'concrete';
  if (n.includes('charcoal') || n.includes('slate') || n.includes('graphite') || n.includes('ash')) {
    return 'charcoal';
  }
  return 'obsidian';
}

export function filterAndSortProducts(
  products: Product[],
  filters: CollectionFilterState
): Product[] {
  const filtered = products.filter((product) => {
    if (filters.segment !== 'all' && !product.segment.includes(filters.segment)) {
      return false;
    }
    if (filters.category !== 'all' && product.category !== filters.category) {
      return false;
    }
    if (filters.fits.length > 0) {
      const productFits = getFitTags(product);
      if (!filters.fits.some((f) => productFits.includes(f))) {
        return false;
      }
    }
    if (filters.gsms.length > 0) {
      const tier = getGsmTier(product);
      if (!filters.gsms.includes(tier)) {
        return false;
      }
    }
    if (filters.colors.length > 0) {
      const productFamilies = product.colors.map((c) => getColorFamily(c.name));
      if (!filters.colors.some((cf) => productFamilies.includes(cf))) {
        return false;
      }
    }
    if (filters.minPrice !== null && product.priceInr < filters.minPrice) {
      return false;
    }
    if (filters.maxPrice !== null && product.priceInr > filters.maxPrice) {
      return false;
    }
    return true;
  });

  switch (filters.sort) {
    case 'price-asc':
      return [...filtered].sort((a, b) => a.priceInr - b.priceInr);
    case 'price-desc':
      return [...filtered].sort((a, b) => b.priceInr - a.priceInr);
    case 'newest':
      return [...filtered].sort((a, b) => {
        if (a.isNewArrival !== b.isNewArrival) return a.isNewArrival ? -1 : 1;
        return Number(b.index) - Number(a.index);
      });
    case 'featured':
    default:
      return [...filtered].sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return Number(a.index) - Number(b.index);
      });
  }
}

export type AccountSection =
  | 'overview'
  | 'profile'
  | 'style'
  | 'orders'
  | 'order-detail'
  | 'addresses'
  | 'wishlist'
  | 'reviews'
  | 'rewards'
  | 'gift-cards'
  | 'referrals'
  | 'notifications'
  | 'preferences';
export type StylistTab = 'stylist' | 'builder' | 'profile';
export type AuthMode = 'login' | 'register' | 'forgot-password';
export type LegalDocumentId =
  | 'privacy'
  | 'terms'
  | 'cancellations-refunds'
  | 'cookies';
export type AdminSection =
  | 'overview'
  | 'engagement'
  | 'products'
  | 'collections'
  | 'campaigns'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'promotions'
  | 'reviews'
  | 'loyalty'
  | 'gift-cards'
  | 'referrals'
  | 'abandoned-carts'
  | 'notifications'
  | 'support'
  | 'analytics'
  | 'media'
  | 'settings'
  | 'activity';

export interface ParsedRoute {
  view:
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
  filters: CollectionFilterState;
  section?: string;
  productId?: string;
  colorId?: string;
  campaignSlug?: string;
  stylistTab?: StylistTab;
  stylistPrompt?: string;
  orderRef?: string;
  accountSection?: AccountSection;
  authMode?: AuthMode;
  legalDocument?: LegalDocumentId;
  adminSection?: AdminSection;
  recoverToken?: string;
  referralCode?: string;
}

export function buildProductHash(productId: string, colorId?: string): string {
  const base = `#product/${encodeURIComponent(productId)}`;
  if (!colorId) return base;
  return `${base}?color=${encodeURIComponent(colorId)}`;
}

export function buildCampaignHash(slug?: string): string {
  if (!slug) return '#lookbook';
  return `#campaign/${encodeURIComponent(slug)}`;
}

export function buildBagHash(): string {
  return '#bag';
}

export function buildCheckoutHash(): string {
  return '#checkout';
}

export function buildOrderConfirmationHash(orderRef?: string): string {
  if (!orderRef) return '#order-confirmation';
  return `#order/${encodeURIComponent(orderRef)}`;
}

export function buildAccountHash(section: AccountSection = 'overview', orderRef?: string): string {
  if (section === 'overview') return '#account';
  if (section === 'order-detail' && orderRef) {
    return `#account/orders/${encodeURIComponent(orderRef)}`;
  }
  if (section === 'order-detail') return '#account/orders';
  return `#account/${section}`;
}

export function buildAuthHash(mode: AuthMode = 'login'): string {
  return `#${mode}`;
}

export function buildAdminHash(section: AdminSection = 'overview'): string {
  return section === 'overview' ? '#admin' : `#admin/${section}`;
}

export function buildLegalHash(doc: LegalDocumentId = 'privacy'): string {
  return `#legal/${doc}`;
}

export function buildContactHash(orderRef?: string): string {
  if (!orderRef) return '#contact';
  return `#contact?order=${encodeURIComponent(orderRef)}`;
}

export function buildStylistHash(tab: StylistTab = 'stylist', prompt?: string): string {
  const base = tab === 'stylist' ? '#stylist' : tab === 'builder' ? '#stylist/outfit-builder' : '#stylist/profile';
  if (!prompt) return base;
  return `${base}?q=${encodeURIComponent(prompt)}`;
}

export function parseHashRoute(hash: string): ParsedRoute {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned) {
    return { view: 'home', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }

  const [rawPath, rawQuery = ''] = cleaned.split('?');
  const path = rawPath.toLowerCase().replace(/\/+$/, '');
  const params = new URLSearchParams(rawQuery);

  if (path === 'admin' || path.startsWith('admin/')) {
    const sub = path === 'admin' ? 'overview' : path.slice('admin/'.length);
    const validAdminSections: AdminSection[] = [
      'overview',
      'engagement',
      'products',
      'collections',
      'campaigns',
      'inventory',
      'orders',
      'customers',
      'promotions',
      'reviews',
      'loyalty',
      'gift-cards',
      'referrals',
      'abandoned-carts',
      'notifications',
      'support',
      'analytics',
      'media',
      'settings',
      'activity',
    ];
    const adminSection: AdminSection = validAdminSections.includes(sub as AdminSection)
      ? (sub as AdminSection)
      : 'overview';
    return {
      view: 'admin',
      adminSection,
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (path === 'login' || path === 'register' || path === 'forgot-password') {
    return {
      view: 'auth',
      authMode: path,
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (
    path === 'legal' ||
    path.startsWith('legal/') ||
    path === 'privacy' ||
    path === 'privacy-policy' ||
    path === 'terms' ||
    path === 'terms-and-conditions' ||
    path === 'cancellations-refunds' ||
    path === 'refund-policy' ||
    path === 'returns-policy' ||
    path === 'cookies' ||
    path === 'cookie-policy' ||
    path === 'cookies-policy'
  ) {
    const sub = path.startsWith('legal/') ? path.slice('legal/'.length) : path;
    const legalDocument: LegalDocumentId =
      sub === 'terms' || sub === 'terms-and-conditions'
        ? 'terms'
        : sub === 'cancellations-refunds' || sub === 'refund-policy' || sub === 'returns-policy'
          ? 'cancellations-refunds'
          : sub === 'cookies' || sub === 'cookie-policy' || sub === 'cookies-policy'
            ? 'cookies'
            : 'privacy';
    return {
      view: 'legal',
      legalDocument,
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (
    path === 'contact' ||
    path === 'contact-us' ||
    path === 'support' ||
    path === 'help' ||
    path === 'issues'
  ) {
    return {
      view: 'contact',
      orderRef: params.get('order') ?? undefined,
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (path === 'account') {
    return {
      view: 'account',
      accountSection: 'overview',
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (path.startsWith('account/orders/')) {
    const rawRef = rawPath.slice('account/orders/'.length).replace(/\/+$/, '');
    return {
      view: 'account',
      accountSection: 'order-detail',
      orderRef: decodeURIComponent(rawRef) || undefined,
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (path === 'stylist' || path.startsWith('stylist/')) {
    const sub = path === 'stylist' ? '' : path.slice('stylist/'.length);
    const stylistTab: StylistTab =
      sub === 'outfit-builder' || sub === 'builder'
        ? 'builder'
        : sub === 'profile' || sub === 'preferences'
        ? 'profile'
        : 'stylist';
    return {
      view: 'stylist',
      stylistTab,
      stylistPrompt: params.get('q') ?? undefined,
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (path === 'account/profile') {
    return { view: 'account', accountSection: 'profile', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  if (path === 'account/style') {
    return { view: 'account', accountSection: 'style', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  if (path === 'account/orders') {
    return { view: 'account', accountSection: 'orders', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  if (path === 'account/addresses') {
    return { view: 'account', accountSection: 'addresses', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  if (path === 'account/wishlist') {
    return { view: 'account', accountSection: 'wishlist', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  if (path === 'account/reviews') {
    return { view: 'account', accountSection: 'reviews', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  if (path === 'account/rewards') {
    return { view: 'account', accountSection: 'rewards', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  if (path === 'account/gift-cards') {
    return { view: 'account', accountSection: 'gift-cards', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  if (path === 'account/referrals') {
    return { view: 'account', accountSection: 'referrals', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  if (path === 'account/notifications') {
    return { view: 'account', accountSection: 'notifications', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  if (path === 'account/preferences') {
    return { view: 'account', accountSection: 'preferences', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }

  const safeDecode = (val: string): string => {
    try {
      return decodeURIComponent(val);
    } catch {
      return val;
    }
  };

  if (path.startsWith('ref/')) {
    const rawCode = rawPath.slice('ref/'.length).replace(/\/+$/, '');
    return {
      view: 'home',
      referralCode: safeDecode(rawCode).trim().toUpperCase() || undefined,
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (path === 'bag') {
    return {
      view: 'bag',
      recoverToken: params.get('recover') ?? undefined,
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (path === 'checkout') {
    return {
      view: 'checkout',
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (path === 'order-confirmation') {
    return {
      view: 'order-confirmation',
      filters: { ...DEFAULT_COLLECTION_FILTERS },
      orderRef: params.get('ref') ?? undefined,
    };
  }

  if (path.startsWith('order/')) {
    const rawRef = rawPath.slice('order/'.length).replace(/\/+$/, '');
    const orderRef = safeDecode(rawRef);
    return {
      view: 'order-confirmation',
      filters: { ...DEFAULT_COLLECTION_FILTERS },
      orderRef: orderRef || undefined,
    };
  }

  if (path === 'lookbook' || path === 'campaigns') {
    return {
      view: 'campaigns',
      filters: { ...DEFAULT_COLLECTION_FILTERS },
    };
  }

  if (path.startsWith('campaign/')) {
    const rawSlug = rawPath.slice('campaign/'.length).replace(/\/+$/, '');
    const campaignSlug = safeDecode(rawSlug).toLowerCase();
    if (campaignSlug) {
      return {
        view: 'campaign',
        filters: { ...DEFAULT_COLLECTION_FILTERS },
        campaignSlug,
      };
    }
  }

  if (path.startsWith('product/')) {
    const rawId = rawPath.slice('product/'.length).replace(/\/+$/, '');
    const productId = safeDecode(rawId);
    const colorId = params.get('color') ?? undefined;
    if (productId) {
      return {
        view: 'product',
        filters: { ...DEFAULT_COLLECTION_FILTERS },
        productId,
        colorId,
      };
    }
  }

  const isCollectionRoute =
    path === 'collections' ||
    path === 'men' ||
    path === 'women' ||
    path === 'unisex' ||
    path.startsWith('collection/');

  if (!isCollectionRoute) {
    return {
      view: 'home',
      filters: { ...DEFAULT_COLLECTION_FILTERS },
      section: path,
    };
  }

  let segment: AudienceSegment = 'all';
  let category: 'all' | ProductCategory = 'all';

  if (path === 'men' || path === 'women' || path === 'unisex') {
    segment = path;
  } else if (path.startsWith('collection/')) {
    const slug = path.replace('collection/', '');
    if (CATEGORY_SLUG_MAP[slug]) {
      category = CATEGORY_SLUG_MAP[slug];
    }
  }

  const querySeg = params.get('segment') as AudienceSegment | null;
  if (querySeg && ['all', 'men', 'women', 'unisex'].includes(querySeg)) {
    segment = querySeg;
  }

  const queryCat = params.get('category');
  if (queryCat && CATEGORY_SLUG_MAP[queryCat]) {
    category = CATEGORY_SLUG_MAP[queryCat];
  }

  const fits = (params.get('fit') ?? '')
    .split(',')
    .filter((v): v is FitFilter => ['oversized', 'relaxed', 'regular'].includes(v));

  const gsms = (params.get('gsm') ?? '')
    .split(',')
    .filter((v): v is GsmFilter => ['lightweight', 'midweight', 'heavyweight'].includes(v));

  const colors = (params.get('color') ?? '')
    .split(',')
    .filter((v): v is ColorFamilyFilter =>
      ['obsidian', 'warm-bone', 'charcoal', 'stone', 'concrete'].includes(v)
    );

  const minRaw = params.get('min');
  const maxRaw = params.get('max');
  const minPrice = minRaw && !Number.isNaN(Number(minRaw)) ? Number(minRaw) : null;
  const maxPrice = maxRaw && !Number.isNaN(Number(maxRaw)) ? Number(maxRaw) : null;

  const sortRaw = params.get('sort') as SortOption | null;
  const sort: SortOption =
    sortRaw && ['featured', 'newest', 'price-asc', 'price-desc'].includes(sortRaw)
      ? sortRaw
      : 'featured';

  return {
    view: 'collection',
    filters: {
      segment,
      category,
      fits,
      gsms,
      colors,
      minPrice,
      maxPrice,
      sort,
    },
  };
}

export function buildCollectionHash(filters: CollectionFilterState): string {
  let base = '#collections';
  const params = new URLSearchParams();

  if (filters.category !== 'all') {
    base = `#collection/${CATEGORY_TO_SLUG[filters.category]}`;
    if (filters.segment !== 'all') {
      params.set('segment', filters.segment);
    }
  } else if (filters.segment === 'men' || filters.segment === 'women') {
    base = `#${filters.segment}`;
  } else if (filters.segment === 'unisex') {
    params.set('segment', 'unisex');
  }

  if (filters.fits.length > 0) params.set('fit', filters.fits.join(','));
  if (filters.gsms.length > 0) params.set('gsm', filters.gsms.join(','));
  if (filters.colors.length > 0) params.set('color', filters.colors.join(','));
  if (filters.minPrice !== null) params.set('min', String(filters.minPrice));
  if (filters.maxPrice !== null) params.set('max', String(filters.maxPrice));
  if (filters.sort !== 'featured') params.set('sort', filters.sort);

  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function countActiveFilters(filters: CollectionFilterState): number {
  let count = 0;
  if (filters.segment !== 'all') count += 1;
  if (filters.category !== 'all') count += 1;
  count += filters.fits.length;
  count += filters.gsms.length;
  count += filters.colors.length;
  if (filters.minPrice !== null || filters.maxPrice !== null) count += 1;
  return count;
}

/**
 * Converts a legacy hash route (e.g. "#product/coat?color=obsidian") into a
 * clean History API path (e.g. "/product/coat?color=obsidian").
 */
export function hashToCleanPath(hash: string): string {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned) return '/';
  return `/${cleaned}`;
}

/**
 * Parses either a clean History API URL (pathname + search) or a legacy
 * hash route (#...), prioritizing non-empty legacy hash routes so old
 * bookmarks and email links continue working seamlessly.
 */
export function parseLocationRoute(
  pathname: string,
  search = '',
  hash = ''
): ParsedRoute {
  const trimmedHash = hash.replace(/^#\/?/, '').trim();
  if (trimmedHash) {
    return parseHashRoute(hash);
  }
  const cleanPath = pathname.replace(/^\/+/, '').trim();
  if (!cleanPath || cleanPath === 'index.html') {
    return { view: 'home', filters: { ...DEFAULT_COLLECTION_FILTERS } };
  }
  return parseHashRoute(`#${cleanPath}${search || ''}`);
}
