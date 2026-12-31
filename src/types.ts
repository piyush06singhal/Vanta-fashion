export type ProductCategory =
  | 'outerwear'
  | 'hoodies'
  | 'tees'
  | 'trousers'
  | 'footwear'
  | 'accessories';

export type AudienceSegment = 'all' | 'men' | 'women' | 'unisex';

export type GarmentSize =
  | 'XS'
  | 'S'
  | 'M'
  | 'L'
  | 'XL'
  | 'XXL'
  | 'UK 6'
  | 'UK 7'
  | 'UK 8'
  | 'UK 9'
  | 'UK 10'
  | 'UK 11'
  | 'OS';

export interface ProductSizeMeasurement {
  size: GarmentSize;
  chestCm?: number;
  shoulderCm?: number;
  lengthCm?: number;
  sleeveCm?: number;
  waistCm?: number;
  inseamCm?: number;
  thighCm?: number;
  hemOpeningCm?: number;
  footLengthCm?: number;
  soleHeightCm?: number;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  strapDropCm?: number;
  circumferenceCm?: number;
}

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
  /** Real per-SKU flat-garment or object measurements in centimetres. */
  sizeChart?: ProductSizeMeasurement[];
  /** Concise note describing how sizeChart values are measured. */
  measurementNote?: string;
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
  /** Optional real variant-specific studio photo URLs keyed by colorId. */
  colorImages?: Record<string, string>;
  /** Optional real 360-degree multi-angle frame URLs (>= 8 frames activates drag/touch turntable). */
  turntableFrames?: string[];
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

export interface NotificationPreferences {
  orderUpdates: boolean;
  loyaltyUpdates: boolean;
  referralUpdates: boolean;
  marketingEmails: boolean;
  abandonedCartEmails: boolean;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  defaultAddressId?: string;
  stylePreferences?: StylePreferences;
  notificationPreferences?: NotificationPreferences;
  marketingConsent?: boolean;
  referralCode?: string;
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
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  refundId?: string;
  giftCardCode?: string;
  giftCardAppliedInr?: number;
  loyaltyPointsApplied?: number;
  loyaltyDiscountInr?: number;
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

export type PromotionEligibility = 'all' | 'new' | 'returning';
export type PromotionCampaignStatus = 'draft' | 'scheduled' | 'active' | 'paused' | 'expired';

export interface PromotionRecord {
  code: string;
  label: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr?: number;
  maxUses?: number;
  usedCount: number;
  startsAt?: string;
  expiresAt?: string;
  productIds?: string[];
  collectionIds?: string[];
  customerEligibility?: PromotionEligibility;
  stackable?: boolean;
  campaignStatus?: PromotionCampaignStatus;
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
  legalEntityName?: string;
  gstin?: string;
  grievanceOfficerName?: string;
  grievanceOfficerEmail?: string;
  supportPhone?: string;
  businessHours?: string;
  instagramUrl?: string;
  returnWindowDays?: number;
  updatedAt?: string;
}

export type NewsletterSource = 'homepage' | 'footer' | 'account';
export type NewsletterStatus = 'subscribed' | 'unsubscribed';

export interface NewsletterSubscriber {
  id: string;
  email: string;
  status: NewsletterStatus;
  source: NewsletterSource;
  consent: boolean;
  subscribedAt?: string;
  subscribedAtMs?: number;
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
  entityType:
    | 'product'
    | 'collection'
    | 'campaign'
    | 'inventory'
    | 'order'
    | 'promotion'
    | 'settings'
    | 'admin'
    | 'seed'
    | 'review'
    | 'loyalty'
    | 'gift-card'
    | 'referral'
    | 'abandoned-cart'
    | 'notification'
    | 'support';
  entityId: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
  createdAt: string;
  createdAtMs?: number;
}

// === Phase 5: Advanced Commerce, Retention & Growth ===

export type ReviewStatus = 'pending' | 'approved' | 'hidden' | 'removed';

export interface ProductReview {
  id: string;
  productId: string;
  productName: string;
  userId: string;
  authorName: string;
  orderRef: string;
  rating: number;
  title: string;
  body: string;
  verifiedPurchase: boolean;
  status: ReviewStatus;
  moderationNote?: string;
  createdAt: string;
  createdAtMs?: number;
  updatedAt?: string;
}

export interface LoyaltyRuleConfig {
  pointsPerHundredInr: number;
  signupBonusPoints: number;
  reviewBonusPoints: number;
  referralBonusPoints: number;
  minRedeemPoints: number;
  pointValueInr: number;
  enabled: boolean;
  updatedAt?: string;
}

export type LoyaltyTransactionType =
  | 'earn-purchase'
  | 'earn-review'
  | 'earn-referral'
  | 'earn-bonus'
  | 'redeem-request'
  | 'redeem-fulfilled'
  | 'reversal'
  | 'adjustment';

export interface LoyaltyAccount {
  uid: string;
  pointsBalance: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  tier: 'obsidian' | 'archive' | 'atelier';
  updatedAt?: string;
}

export interface LoyaltyTransaction {
  id: string;
  uid: string;
  type: LoyaltyTransactionType;
  points: number;
  balanceAfter: number;
  description: string;
  sourceOrderRef?: string;
  sourceRewardId?: string;
  status: 'posted' | 'pending' | 'reversed' | 'rejected';
  actorUid?: string;
  createdAt: string;
  createdAtMs?: number;
}

export interface LoyaltyReward {
  id: string;
  title: string;
  description: string;
  pointsCost: number;
  discountValueInr: number;
  minOrderInr: number;
  active: boolean;
  updatedAt?: string;
}

export type GiftCardStatus = 'active' | 'depleted' | 'voided' | 'expired';

export interface GiftCardRecord {
  code: string;
  initialBalanceInr: number;
  currentBalanceInr: number;
  status: GiftCardStatus;
  recipientEmail?: string;
  ownerUid?: string;
  note?: string;
  issuedByUid: string;
  expiresAt?: string;
  createdAt: string;
  createdAtMs?: number;
  updatedAt?: string;
}

export interface GiftCardTransaction {
  id: string;
  code: string;
  type: 'issue' | 'redeem-preview' | 'adjust' | 'void' | 'restore';
  amountInr: number;
  balanceAfterInr: number;
  note: string;
  actorUid: string;
  createdAt: string;
  createdAtMs?: number;
}

export interface ReferralRuleConfig {
  enabled: boolean;
  referrerRewardPoints: number;
  refereeDiscountInr: number;
  minQualifyingOrderInr: number;
  maxReferralsPerUser: number;
  updatedAt?: string;
}

export interface ReferralCodeRecord {
  code: string;
  ownerUid: string;
  ownerName: string;
  usesCount: number;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type ReferralStatus = 'pending' | 'qualified' | 'rewarded' | 'rejected' | 'disabled';

export interface ReferralRecord {
  id: string;
  code: string;
  referrerUid: string;
  refereeUid: string;
  refereeEmail?: string;
  qualifyingOrderRef?: string;
  status: ReferralStatus;
  rewardPointsIssued: number;
  note?: string;
  createdAt: string;
  createdAtMs?: number;
  updatedAt?: string;
}

export interface AbandonedCartRecord {
  id: string;
  userId?: string;
  sessionToken?: string;
  customerEmail?: string;
  customerName?: string;
  items: BagItem[];
  subtotalInr: number;
  itemsCount: number;
  marketingConsent: boolean;
  converted: boolean;
  convertedOrderRef?: string;
  recoveryEmailStatus: 'not-sent' | 'not-configured' | 'sent' | 'skipped-no-consent';
  lastActiveAt: string;
  lastActiveMs?: number;
  updatedAt?: string;
}

export interface CartRecoveryCampaign {
  id: string;
  name: string;
  inactiveAfterHours: number;
  reminderLimit: number;
  promoCode?: string;
  active: boolean;
  updatedAt?: string;
}

export type NotificationCategory =
  | 'order'
  | 'shipping'
  | 'loyalty'
  | 'referral'
  | 'review'
  | 'promotion'
  | 'support';

export interface NotificationRecord {
  id: string;
  userId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  linkHash?: string;
  channel: 'in-app' | 'email';
  emailDeliveryStatus: 'not-applicable' | 'not-configured' | 'sent' | 'failed';
  read: boolean;
  createdAt: string;
  createdAtMs?: number;
}

export type SupportTicketCategory =
  | 'order-issue'
  | 'payment-billing'
  | 'sizing-exchange'
  | 'damaged-item'
  | 'website-bug'
  | 'general';

export type SupportTicketStatus = 'open' | 'in-progress' | 'resolved' | 'closed';

export type SupportTicketPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface SupportTicket {
  id: string;
  ticketRef: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  orderRef?: string;
  pageUrl?: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminReply?: string;
  resolvedByEmail?: string;
  createdAt: string;
  createdAtMs?: number;
  updatedAt?: string;
}



