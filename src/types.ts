export type ProductCategory = 'outerwear' | 'hoodies' | 'tees' | 'trousers';

export type AudienceSegment = 'all' | 'men' | 'women' | 'unisex';

export type GarmentSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export interface ProductColor {
  id: string;
  name: string;
  hex: string;
  filterClass?: string;
}

export interface ProductImageView {
  label: string;
  src: string;
  objectPosition: string;
  scale?: number;
  monochrome?: boolean;
}

export interface Product {
  id: string;
  sku: string;
  index: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  segment: ('men' | 'women' | 'unisex')[];
  collection: string;
  editionNote?: string;
  priceInr: number;
  gsm: string;
  fabric: string;
  fit: string;
  origin: string;
  description: string;
  details: string[];
  care: string[];
  sizes: GarmentSize[];
  colors: ProductColor[];
  primaryImage: string;
  hoverImage: string;
  primaryObjectPosition?: string;
  hoverObjectPosition?: string;
  hoverScale?: number;
  hoverMonochrome?: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  views: ProductImageView[];
  /** Optional admin-managed publish state; defaults to 'published' for bundled catalog. */
  status?: 'published' | 'draft' | 'archived';
  /** Optional per-variant stock keyed by `${colorId}__${size}`. */
  variantStock?: Record<string, number>;
  /** Optional total stock count derived from variantStock. */
  inventoryTotal?: number;
  /** Optional threshold at which a variant is flagged low stock. */
  lowStockThreshold?: number;
  /** Optional linked collection IDs. */
  collectionIds?: string[];
  updatedAt?: string;
}

export interface BagItem {
  key: string;
  productId: string;
  colorId: string;
  size: GarmentSize;
  quantity: number;
}

export interface LookbookPlate {
  id: string;
  plateNumber: string;
  title: string;
  caption: string;
  location: string;
  image: string;
  objectPosition: string;
  scale?: number;
  monochrome?: boolean;
  aspect: 'wide' | 'tall' | 'square';
  featuredProductIds: string[];
}

export type DeliveryMethodId = 'standard' | 'express';

export type PaymentMethodId = 'upi' | 'card' | 'cod';

export interface CheckoutDraft {
  fullName: string;
  email: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  deliveryMethod: DeliveryMethodId;
  paymentMethod: PaymentMethodId;
  notes: string;
  promoCode?: string;
}

export interface PreviewOrderItem {
  productId: string;
  sku: string;
  name: string;
  colorId: string;
  colorName: string;
  size: GarmentSize;
  unitPriceInr: number;
  quantity: number;
  image: string;
  objectPosition?: string;
  filterClass?: string;
}

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'out-for-delivery'
  | 'delivered'
  | 'cancelled';

export interface StylePreferences {
  styles: string[];
  preferredColors: string[];
  preferredFits: string[];
  preferredCategories: ProductCategory[];
  budgetMaxInr: number | null;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  defaultAddressId?: string;
  stylePreferences?: StylePreferences;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomerAddress {
  id: string;
  userId: string;
  label?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface WishlistEntry {
  productId: string;
  userId: string;
  colorId?: string;
}

export interface PreviewOrder {
  orderRef: string;
  userId?: string;
  createdAt: string;
  createdAtMs?: number;
  itemsCount: number;
  totalInr: number;
  status?: string;
  orderStatus?: OrderStatus;
  subtotalInr?: number;
  shippingInr?: number;
  discountInr?: number;
  promoCode?: string;
  deliveryMethod?: DeliveryMethodId;
  deliveryLabel?: string;
  deliveryEstimate?: string;
  paymentMethod?: PaymentMethodId;
  paymentLabel?: string;
  paymentStatusLabel?: string;
  customerName?: string;
  email?: string;
  phone?: string;
  shippingAddress?: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  items?: PreviewOrderItem[];
  notes?: string;
  adminNotes?: string;
  trackingCarrier?: string;
  trackingNumber?: string;
  updatedAt?: string;
}

// === Phase 3: Admin & Operations Entities ===

export interface StoreCollection {
  id: string;
  slug: string;
  name: string;
  season: string;
  description: string;
  heroImage: string;
  productIds: string[];
  sortOrder: number;
  published: boolean;
  updatedAt?: string;
}

export type InventoryAdjustmentReason =
  | 'restock'
  | 'order-fulfillment'
  | 'return'
  | 'damaged'
  | 'audit-correction'
  | 'initial-stock';

export interface InventoryLogEntry {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  variantKey: string;
  colorId: string;
  size: GarmentSize;
  previousStock: number;
  delta: number;
  newStock: number;
  reason: InventoryAdjustmentReason;
  note?: string;
  actorUid: string;
  actorEmail: string;
  createdAt: string;
  createdAtMs?: number;
}

export interface PromotionRecord {
  code: string;
  label: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr?: number;
  maxUses?: number;
  usedCount: number;
  expiresAt?: string;
  active: boolean;
  updatedAt?: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  supportEmail: string;
  headquarters: string;
  currency: 'INR';
  freeShippingThresholdInr: number;
  standardShippingInr: number;
  expressShippingInr: number;
  taxRatePercent: number;
  taxInclusive: boolean;
  lowStockDefaultThreshold: number;
  updatedAt?: string;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  fullName: string;
  role: 'super-admin' | 'manager' | 'staff';
  active: boolean;
  addedBy?: string;
  updatedAt?: string;
}

export interface ActivityLogEntry {
  id: string;
  action: string;
  entityType: 'product' | 'collection' | 'campaign' | 'inventory' | 'order' | 'promotion' | 'settings' | 'admin' | 'seed';
  entityId: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
  createdAt: string;
  createdAtMs?: number;
}

