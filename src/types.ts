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

export interface PreviewOrder {
  orderRef: string;
  createdAt: string;
  itemsCount: number;
  totalInr: number;
}
