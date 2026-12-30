import { GarmentSize, Product, ProductCategory, StylePreferences } from '../types';
import { getColorFamily, getFitTags, getGsmTier } from './collectionRouting';

export type OutfitSlotKey = 'outerwear' | 'top' | 'bottom' | 'footwear' | 'accessories';

export const OUTFIT_SLOTS: { key: OutfitSlotKey; label: string; subtitle: string; categories: ProductCategory[] }[] = [
  {
    key: 'outerwear',
    label: 'Outerwear',
    subtitle: 'Architectural outer layer',
    categories: ['outerwear'],
  },
  {
    key: 'top',
    label: 'Top / Layer',
    subtitle: 'Hoodies and heavyweight tees',
    categories: ['hoodies', 'tees'],
  },
  {
    key: 'bottom',
    label: 'Bottoms',
    subtitle: 'Wide-leg and structured trousers',
    categories: ['trousers'],
  },
  {
    key: 'footwear',
    label: 'Footwear',
    subtitle: 'Leather boots and low runners',
    categories: ['footwear'],
  },
  {
    key: 'accessories',
    label: 'Accessories',
    subtitle: 'Bags and merino headwear',
    categories: ['accessories'],
  },
];

export const EMPTY_STYLE_PREFERENCES: StylePreferences = {
  styles: [],
  preferredColors: [],
  preferredFits: [],
  preferredCategories: [],
  budgetMaxInr: null,
};

export const STYLE_OPTIONS = [
  'Minimalist',
  'Architectural',
  'Monochrome',
  'Utilitarian',
  'Relaxed Everyday',
  'Evening Layering',
];

export const PREFERRED_COLOR_OPTIONS: { value: string; label: string; hex: string }[] = [
  { value: 'obsidian', label: 'Obsidian', hex: '#101010' },
  { value: 'charcoal', label: 'Charcoal', hex: '#343638' },
  { value: 'concrete', label: 'Concrete', hex: '#71706D' },
  { value: 'stone', label: 'Stone', hex: '#9E988F' },
  { value: 'warm-bone', label: 'Warm Bone', hex: '#E5DFD5' },
];

export const PREFERRED_FIT_OPTIONS = [
  { value: 'oversized', label: 'Oversized / Boxy' },
  { value: 'relaxed', label: 'Relaxed / Wide' },
  { value: 'regular', label: 'Regular / Structured' },
];

export const CATEGORY_PREFERENCE_OPTIONS: { value: ProductCategory; label: string }[] = [
  { value: 'outerwear', label: 'Outerwear' },
  { value: 'hoodies', label: 'Hoodies' },
  { value: 'tees', label: 'Essential Tees' },
  { value: 'trousers', label: 'Trousers' },
  { value: 'footwear', label: 'Footwear' },
  { value: 'accessories', label: 'Accessories' },
];

export const BUDGET_PRESETS: { value: number | null; label: string }[] = [
  { value: null, label: 'No ceiling' },
  { value: 6000, label: 'Up to ₹6,000' },
  { value: 12000, label: 'Up to ₹12,000' },
  { value: 18000, label: 'Up to ₹18,000' },
  { value: 25000, label: 'Up to ₹25,000' },
];

export function hasAnyStylePreference(prefs?: StylePreferences | null): boolean {
  if (!prefs) return false;
  return (
    prefs.styles.length > 0 ||
    prefs.preferredColors.length > 0 ||
    prefs.preferredFits.length > 0 ||
    prefs.preferredCategories.length > 0 ||
    prefs.budgetMaxInr !== null
  );
}

export function getOutfitSlotForProduct(product: Product): OutfitSlotKey {
  if (product.category === 'outerwear') return 'outerwear';
  if (product.category === 'trousers') return 'bottom';
  if (product.category === 'footwear') return 'footwear';
  if (product.category === 'accessories') return 'accessories';
  return 'top';
}

export function getVariantStockCount(
  product: Product,
  colorId: string,
  size: GarmentSize
): number | null {
  if (!product.variantStock) return null; // Stock not tracked (bundled fallback catalog)
  const key = `${colorId}__${size}`;
  if (typeof product.variantStock[key] === 'number') {
    return Math.max(0, product.variantStock[key]);
  }
  return 0;
}

export function getProductStockSummary(product: Product): {
  tracked: boolean;
  inStock: boolean;
  lowStock: boolean;
  inStockSizes: GarmentSize[];
  totalStock: number | null;
} {
  if (!product.variantStock) {
    return {
      tracked: false,
      inStock: true,
      lowStock: false,
      inStockSizes: [...product.sizes],
      totalStock: null,
    };
  }
  const threshold = product.lowStockThreshold ?? 5;
  let total = 0;
  const inStockSizesSet = new Set<GarmentSize>();
  for (const color of product.colors) {
    for (const size of product.sizes) {
      const qty = Math.max(0, product.variantStock[`${color.id}__${size}`] ?? 0);
      total += qty;
      if (qty > 0) inStockSizesSet.add(size);
    }
  }
  return {
    tracked: true,
    inStock: total > 0,
    lowStock: total > 0 && total <= threshold,
    inStockSizes: product.sizes.filter((s) => inStockSizesSet.has(s)),
    totalStock: total,
  };
}

export function getFirstAvailableVariant(
  product: Product
): { colorId: string; size: GarmentSize; inStock: boolean } {
  const defaultColor = product.colors[0]?.id ?? 'default';
  const defaultSize = product.sizes.includes('M') ? 'M' : (product.sizes[0] ?? 'M');
  if (!product.variantStock) {
    return { colorId: defaultColor, size: defaultSize, inStock: true };
  }
  if ((product.variantStock[`${defaultColor}__${defaultSize}`] ?? 0) > 0) {
    return { colorId: defaultColor, size: defaultSize, inStock: true };
  }
  for (const color of product.colors) {
    for (const size of product.sizes) {
      if ((product.variantStock[`${color.id}__${size}`] ?? 0) > 0) {
        return { colorId: color.id, size, inStock: true };
      }
    }
  }
  return { colorId: defaultColor, size: defaultSize, inStock: false };
}

function getColorFamiliesForProduct(product: Product): string[] {
  return Array.from(new Set(product.colors.map((c) => getColorFamily(c.name))));
}

export function getSimilarProducts(
  target: Product,
  products: Product[],
  limit = 4,
  dismissedIds: string[] = []
): Product[] {
  const dismissed = new Set(dismissedIds);
  const targetFits = getFitTags(target);
  const targetGsm = getGsmTier(target);
  const targetColors = new Set(getColorFamiliesForProduct(target));

  return products
    .filter((p) => p.id !== target.id && !dismissed.has(p.id) && (p.status ?? 'published') === 'published')
    .map((candidate) => {
      let score = 0;
      if (candidate.category === target.category) score += 45;
      const candFits = getFitTags(candidate);
      if (candFits.some((f) => targetFits.includes(f))) score += 20;
      if (getGsmTier(candidate) === targetGsm) score += 12;
      const candColors = getColorFamiliesForProduct(candidate);
      if (candColors.some((c) => targetColors.has(c))) score += 15;
      const priceDiffRatio = Math.abs(candidate.priceInr - target.priceInr) / Math.max(target.priceInr, 1);
      score += Math.max(0, Math.round((1 - Math.min(priceDiffRatio, 1)) * 18));
      if (getProductStockSummary(candidate).inStock) score += 5;
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.candidate);
}

export function getCompleteTheLook(
  target: Product,
  products: Product[],
  limit = 3,
  dismissedIds: string[] = []
): Product[] {
  const dismissed = new Set(dismissedIds);
  const targetSlot = getOutfitSlotForProduct(target);
  const targetColors = new Set(getColorFamiliesForProduct(target));

  return products
    .filter((p) => p.id !== target.id && !dismissed.has(p.id) && (p.status ?? 'published') === 'published')
    .map((candidate) => {
      const slot = getOutfitSlotForProduct(candidate);
      let score = 0;
      if (slot !== targetSlot) score += 40;
      if (candidate.category !== target.category) score += 15;
      const candColors = getColorFamiliesForProduct(candidate);
      if (candColors.some((c) => targetColors.has(c))) score += 14;
      if (candidate.isFeatured) score += 6;
      if (getProductStockSummary(candidate).inStock) score += 8;
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.candidate);
}

export interface ScoredRecommendation {
  product: Product;
  reason: string;
  score: number;
}

export function getPersonalizedRecommendations(
  products: Product[],
  opts: {
    preferences?: StylePreferences | null;
    wishlistIds?: string[];
    orderedProductIds?: string[];
    dismissedIds?: string[];
    excludeIds?: string[];
    limit?: number;
  }
): ScoredRecommendation[] {
  const {
    preferences,
    wishlistIds = [],
    orderedProductIds = [],
    dismissedIds = [],
    excludeIds = [],
    limit = 4,
  } = opts;

  const excluded = new Set([...dismissedIds, ...excludeIds]);
  const wishlistSet = new Set(wishlistIds);
  const orderedSet = new Set(orderedProductIds);

  const affinityProducts = products.filter(
    (p) => wishlistSet.has(p.id) || orderedSet.has(p.id)
  );
  const affinityCategories = new Set(affinityProducts.map((p) => p.category));
  const affinityFits = new Set(affinityProducts.flatMap((p) => getFitTags(p)));
  const affinityColors = new Set(affinityProducts.flatMap((p) => getColorFamiliesForProduct(p)));

  const scored = products
    .filter((p) => (p.status ?? 'published') === 'published' && !excluded.has(p.id))
    .map((product) => {
      let score = product.isFeatured ? 10 : 5;
      if (product.isNewArrival) score += 6;
      if (getProductStockSummary(product).inStock) score += 8;

      const reasons: string[] = [];
      const fits = getFitTags(product);
      const colors = getColorFamiliesForProduct(product);

      if (preferences) {
        if (preferences.preferredCategories.includes(product.category)) {
          score += 26;
          reasons.push(`Matches your ${product.category} preference`);
        }
        if (preferences.preferredFits.some((f) => fits.includes(f as 'oversized' | 'relaxed' | 'regular'))) {
          score += 22;
          reasons.push(`Cut in a ${fits[0]} silhouette`);
        }
        if (preferences.preferredColors.some((c) => colors.includes(c))) {
          score += 18;
          reasons.push('Aligned with your preferred palette');
        }
        if (preferences.budgetMaxInr !== null) {
          if (product.priceInr <= preferences.budgetMaxInr) {
            score += 14;
          } else {
            score -= 18;
          }
        }
        if (preferences.styles.includes('Monochrome') && colors.some((c) => c === 'obsidian' || c === 'charcoal' || c === 'warm-bone')) {
          score += 8;
        }
        if (preferences.styles.includes('Architectural') && product.category === 'outerwear') {
          score += 8;
        }
      }

      if (wishlistSet.has(product.id)) {
        score += 12;
        reasons.push('Saved in your wishlist');
      } else if (affinityCategories.size > 0 && !orderedSet.has(product.id)) {
        if (affinityCategories.has(product.category)) {
          score += 10;
          reasons.push('Complements pieces you have explored');
        }
        if (fits.some((f) => affinityFits.has(f))) score += 6;
        if (colors.some((c) => affinityColors.has(c))) score += 6;
      }

      if (orderedSet.has(product.id)) {
        score -= 12; // Encourage discovering new items over re-suggesting purchased ones
      }

      const reason =
        reasons[0] ||
        (product.isNewArrival
          ? 'New arrival from Archive 04'
          : 'Core silhouette from the VANTA archive');

      return { product, score, reason };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit);
}

export function getDeterministicComplements(
  selectedIds: string[],
  products: Product[],
  preferences?: StylePreferences | null,
  limit = 3
): { productId: string; role: string; reason: string }[] {
  const selectedSet = new Set(selectedIds);
  const selectedProducts = products.filter((p) => selectedSet.has(p.id));
  const occupiedSlots = new Set(selectedProducts.map((p) => getOutfitSlotForProduct(p)));
  const paletteColors = new Set(selectedProducts.flatMap((p) => getColorFamiliesForProduct(p)));

  return products
    .filter((p) => (p.status ?? 'published') === 'published' && !selectedSet.has(p.id))
    .map((candidate) => {
      const slot = getOutfitSlotForProduct(candidate);
      let score = 0;
      const reasons: string[] = [];

      if (!occupiedSlots.has(slot)) {
        score += 45;
        reasons.push(`Completes the ${slot} slot`);
      }
      if (getColorFamiliesForProduct(candidate).some((c) => paletteColors.has(c))) {
        score += 15;
        reasons.push('keeps a cohesive monochrome palette');
      }
      if (preferences?.budgetMaxInr && candidate.priceInr <= preferences.budgetMaxInr) {
        score += 8;
      }
      if (getProductStockSummary(candidate).inStock) {
        score += 10;
      }
      if (candidate.isFeatured) score += 5;

      const roleLabel =
        slot === 'outerwear'
          ? 'Outerwear'
          : slot === 'bottom'
          ? 'Bottoms'
          : slot === 'footwear'
          ? 'Footwear'
          : slot === 'accessories'
          ? 'Accessories'
          : 'Top / Layer';

      return {
        productId: candidate.id,
        role: roleLabel,
        reason:
          reasons.length > 0
            ? `${reasons.join(' and ')}.`
            : `Balances the silhouette with ${candidate.gsm} ${candidate.fabric.toLowerCase()}.`,
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ productId, role, reason }) => ({ productId, role, reason }));
}
