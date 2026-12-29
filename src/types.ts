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

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  defaultAddressId?: string;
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
  itemsCount: number;
  totalInr: number;
  status?: string;
  orderStatus?: OrderStatus;
  subtotalInr?: number;
  shippingInr?: number;
  discountInr?: number;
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
  trackingCarrier?: string;
  trackingNumber?: string;
}
