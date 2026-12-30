import { CAMPAIGN_ASSETS, PRODUCTS } from './catalog';
import { StoreCollection, StoreSettings } from '../types';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'VANTA',
  tagline: 'WEAR YOUR IDENTITY.',
  supportEmail: 'concierge@vanta-archive.in',
  headquarters: 'Mumbai, Maharashtra, India',
  currency: 'INR',
  freeShippingThresholdInr: 10000,
  standardShippingInr: 450,
  expressShippingInr: 750,
  taxRatePercent: 12,
  taxInclusive: true,
  lowStockDefaultThreshold: 5,
};

export const DEFAULT_COLLECTIONS: StoreCollection[] = [
  {
    id: 'archive-04',
    slug: 'archive-04',
    name: 'Archive 04',
    season: 'AW26',
    description:
      'Architectural outerwear, 520 GSM loopback fleece, wide-leg trousers, calfskin footwear, and modular accessories engineered for calm motion.',
    heroImage: CAMPAIGN_ASSETS.lookbookWide,
    productIds: PRODUCTS.map((p) => p.id),
    sortOrder: 0,
    published: true,
  },
  {
    id: 'outerwear-edit',
    slug: 'outerwear',
    name: 'Architectural Outerwear',
    season: 'AW26 · Capsule',
    description:
      'Weatherproof bonded twill shells, ankle-length gabardine trenches, insulated utility gilets, and cropped boiled-wool zip jackets.',
    heroImage: CAMPAIGN_ASSETS.outerwear,
    productIds: PRODUCTS.filter((p) => p.category === 'outerwear').map((p) => p.id),
    sortOrder: 1,
    published: true,
  },
  {
    id: 'core-uniform',
    slug: 'core-uniform',
    name: 'Core Uniform Essentials',
    season: 'Permanent Edition',
    description:
      'Heavyweight everyday silhouettes across 520 GSM fleece, 5-gauge merino knitwear, unbleached jersey, and 14.5 oz selvedge denim.',
    heroImage: CAMPAIGN_ASSETS.hoodie,
    productIds: PRODUCTS.filter(
      (p) => p.category === 'hoodies' || p.category === 'tees' || p.category === 'trousers'
    ).map((p) => p.id),
    sortOrder: 2,
    published: true,
  },
  {
    id: 'footwear-accessories',
    slug: 'footwear-accessories',
    name: 'Footwear & Objects',
    season: 'Archive 04 · Capsule',
    description:
      'Goodyear-welted matte calfskin boots, tonal low runners, ballistic nylon carry, and extra-fine merino knitwear.',
    heroImage: CAMPAIGN_ASSETS.monolithBoot,
    productIds: PRODUCTS.filter(
      (p) => p.category === 'footwear' || p.category === 'accessories'
    ).map((p) => p.id),
    sortOrder: 3,
    published: true,
  },
];

export const BOOTSTRAP_ADMIN_EMAIL = 'piyush.singhal.2004@gmail.com';
