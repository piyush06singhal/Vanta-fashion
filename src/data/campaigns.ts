import { CAMPAIGN_ASSETS } from './catalog';

export interface CampaignPlate {
  id: string;
  plateNumber: string;
  title: string;
  caption: string;
  location: string;
  image: string;
  objectPosition: string;
  scale?: number;
  monochrome?: boolean;
  layout: 'full' | 'left-wide' | 'right-tall' | 'paired-left' | 'paired-right';
  productIds: string[];
}

export interface CampaignRecord {
  slug: string;
  number: string;
  season: string;
  title: string;
  subtitle: string;
  summary: string;
  heroImage: string;
  heroObjectPosition: string;
  coverAspect: 'wide' | 'tall';
  theme: 'dark' | 'light';
  location: string;
  productIds: string[];
  plates: CampaignPlate[];
  published?: boolean;
}

export const CAMPAIGNS: CampaignRecord[] = [
  {
    slug: 'form-function-freedom',
    number: '04',
    season: 'AW26 · Archive 04',
    title: 'Form / Function / Freedom',
    subtitle: 'Architectural proportion studied in natural daylight and concrete.',
    summary:
      'Longline double-faced wool melton paired against unbleached 520 GSM fleece. Photographed inside an expansive poured-concrete pavilion to foreground silhouette, weight, and calm motion.',
    heroImage: CAMPAIGN_ASSETS.lookbookWide,
    heroObjectPosition: '50% 48%',
    coverAspect: 'wide',
    theme: 'dark',
    location: 'Brutalist Concrete Pavilion, Sector IV',
    productIds: ['brutalist-wool-overcoat', 'monolith-520-hoodie', 'pleated-cargo-trouser'],
    plates: [
      {
        id: 'fff-01',
        plateNumber: 'PLATE 01',
        title: 'Pavilion Dialogue',
        caption:
          'Monolith weight in raw daylight — sweeping wool melton positioned beside structured heavyweight fleece.',
        location: 'Main Atrium, Sector IV',
        image: CAMPAIGN_ASSETS.lookbookWide,
        objectPosition: '50% 48%',
        layout: 'full',
        productIds: ['brutalist-wool-overcoat', 'monolith-520-hoodie'],
      },
      {
        id: 'fff-02',
        plateNumber: 'PLATE 02',
        title: 'Elongated Melton Study',
        caption:
          'Double-faced 560 GSM brushed wool melton cut with unstructured shoulders and concealed horn closure.',
        location: 'Studio Cyclorama, Mumbai',
        image: CAMPAIGN_ASSETS.overcoatFront,
        objectPosition: '50% 14%',
        layout: 'left-wide',
        productIds: ['brutalist-wool-overcoat'],
      },
      {
        id: 'fff-03',
        plateNumber: 'PLATE 03',
        title: 'Hood Geometry — Rear',
        caption:
          'Zero-drawcord double-lined hood constructed from dry-hand cotton loopback that holds volume without collapse.',
        location: 'Archive Studio B',
        image: CAMPAIGN_ASSETS.hoodieBack,
        objectPosition: '50% 16%',
        layout: 'right-tall',
        productIds: ['monolith-520-hoodie'],
      },
      {
        id: 'fff-04',
        plateNumber: 'PLATE 04',
        title: 'Proportional Balance',
        caption:
          'High-rise wide twill drape breaking cleanly over dark footwear, anchoring oversized top layers.',
        location: 'Raw Concrete Floor, East Wing',
        image: CAMPAIGN_ASSETS.trousers,
        objectPosition: '50% 42%',
        layout: 'paired-left',
        productIds: ['pleated-cargo-trouser', 'cropped-merino-zip'],
      },
      {
        id: 'fff-05',
        plateNumber: 'PLATE 05',
        title: 'Monochrome Tailoring Detail',
        caption:
          'Pressed center crease and flush flat-seam gussets eliminate visual noise across the leg silhouette.',
        location: 'Raw Concrete Floor, East Wing',
        image: CAMPAIGN_ASSETS.trousers,
        objectPosition: '50% 68%',
        scale: 1.38,
        monochrome: true,
        layout: 'paired-right',
        productIds: ['pleated-cargo-trouser'],
      },
    ],
  },
  {
    slug: 'beyond-the-ordinary',
    number: '03',
    season: 'AW26 · Drop 04',
    title: 'Beyond the Ordinary',
    subtitle: 'A new perspective on everyday uniform.',
    summary:
      'Matte technical shells and weather-sealed outerwear photographed against seamless obsidian darkness. Stripping outerwear back to pure volume, seam geometry, and quiet protection.',
    heroImage: CAMPAIGN_ASSETS.hero,
    heroObjectPosition: '40% 16%',
    coverAspect: 'wide',
    theme: 'dark',
    location: 'Studio Cyclorama, Mumbai',
    productIds: ['modular-field-parka', 'storm-flap-shell-coat'],
    plates: [
      {
        id: 'bto-01',
        plateNumber: 'PLATE 01',
        title: 'Obsidian Field Study',
        caption:
          'Three-layer matte nylon shell framed inside deep shadow to reveal woven seam taping and oversized collar architecture.',
        location: 'Stage 01, Mumbai',
        image: CAMPAIGN_ASSETS.hero,
        objectPosition: '40% 16%',
        layout: 'full',
        productIds: ['modular-field-parka'],
      },
      {
        id: 'bto-02',
        plateNumber: 'PLATE 02',
        title: 'Modular Shell — Studio Front',
        caption:
          'Removable carry harness, concealed storm placket, and generous cocoon drape built for unpredictable urban transit.',
        location: 'Neutral Concrete Set',
        image: CAMPAIGN_ASSETS.parkaProduct,
        objectPosition: '50% 16%',
        layout: 'paired-left',
        productIds: ['modular-field-parka'],
      },
      {
        id: 'bto-03',
        plateNumber: 'PLATE 03',
        title: 'Storm Yoke — Rear Architecture',
        caption:
          'Oversized back storm flap and deep box-pleat vent photographed strictly in monochrome contrast.',
        location: 'Neutral Concrete Set',
        image: CAMPAIGN_ASSETS.outerwearBack,
        objectPosition: '50% 18%',
        monochrome: true,
        layout: 'paired-right',
        productIds: ['storm-flap-shell-coat'],
      },
    ],
  },
  {
    slug: 'the-new-uniform',
    number: '02',
    season: 'AW26 · Core Series',
    title: 'The New Uniform',
    subtitle: 'Foundational silhouettes engineered for daily repetition.',
    summary:
      'An object-level study of the garments that anchor Archive 04: bonded storm-flap outerwear, 520 GSM fleece, boiled funnel-neck wool, and relaxed technical twill.',
    heroImage: CAMPAIGN_ASSETS.outerwear,
    heroObjectPosition: '50% 20%',
    coverAspect: 'tall',
    theme: 'light',
    location: 'Archive Studio B',
    productIds: [
      'storm-flap-shell-coat',
      'monolith-520-hoodie',
      'cropped-merino-zip',
      'pleated-cargo-trouser',
    ],
    plates: [
      {
        id: 'tnu-01',
        plateNumber: 'PLATE 01',
        title: 'Storm-Flap Coat — Front',
        caption:
          'Bonded Japanese cotton-nylon twill holding sharp diagonal drape across the shoulder and hem.',
        location: 'Studio Cyclorama, Mumbai',
        image: CAMPAIGN_ASSETS.outerwear,
        objectPosition: '50% 18%',
        layout: 'left-wide',
        productIds: ['storm-flap-shell-coat'],
      },
      {
        id: 'tnu-02',
        plateNumber: 'PLATE 02',
        title: 'Core Loopback Fleece',
        caption:
          'Enzyme-washed 520 GSM cotton cut cropped at the waist with extended architectural sleeves.',
        location: 'Archive Studio B',
        image: CAMPAIGN_ASSETS.hoodie,
        objectPosition: '50% 15%',
        layout: 'right-tall',
        productIds: ['monolith-520-hoodie'],
      },
      {
        id: 'tnu-03',
        plateNumber: 'PLATE 03',
        title: 'Funnel Collar Study',
        caption:
          'Dense 460 GSM boiled wool blouson proportioned to sit crisply above high-rise trousers.',
        location: 'Gallery Room 02',
        image: CAMPAIGN_ASSETS.zipJacketFront,
        objectPosition: '50% 14%',
        layout: 'paired-left',
        productIds: ['cropped-merino-zip'],
      },
      {
        id: 'tnu-04',
        plateNumber: 'PLATE 04',
        title: 'Architectural Coat — Back',
        caption:
          'Raglan sleeve volume meeting a clean vertical center vent for effortless movement.',
        location: 'Studio Cyclorama, Mumbai',
        image: CAMPAIGN_ASSETS.outerwearBack,
        objectPosition: '50% 18%',
        layout: 'paired-right',
        productIds: ['storm-flap-shell-coat'],
      },
    ],
  },
  {
    slug: 'material-studies',
    number: '01',
    season: 'AW26 · Textiles',
    title: 'Material Studies',
    subtitle: 'Surface grain, high-tension rib binding, and matte weave density.',
    summary:
      'Close-range documentation of the organic cotton jerseys and dry-hand twill weaves forming the foundation of VANTA garments before pigment, cut, or proportion.',
    heroImage: CAMPAIGN_ASSETS.teeDetail,
    heroObjectPosition: '50% 45%',
    coverAspect: 'tall',
    theme: 'light',
    location: 'Plaster Gallery Room',
    productIds: ['bone-essential-tee', 'pleated-cargo-trouser', 'monolith-520-hoodie'],
    plates: [
      {
        id: 'ms-01',
        plateNumber: 'PLATE 01',
        title: 'Unbleached Collar Binding',
        caption:
          'Macro study of the 3 cm 1x1 ribbed neckline and reinforced shoulder twin-needle stitching.',
        location: 'Daylight Table, Studio A',
        image: CAMPAIGN_ASSETS.teeDetail,
        objectPosition: '50% 45%',
        layout: 'full',
        productIds: ['bone-essential-tee'],
      },
      {
        id: 'ms-02',
        plateNumber: 'PLATE 02',
        title: 'Warm Bone Jersey Drape',
        caption:
          '320 GSM carded organic cotton resting off the shoulder against raw lime plaster.',
        location: 'Plaster Gallery Room',
        image: CAMPAIGN_ASSETS.tee,
        objectPosition: '50% 15%',
        layout: 'left-wide',
        productIds: ['bone-essential-tee'],
      },
      {
        id: 'ms-03',
        plateNumber: 'PLATE 03',
        title: 'Matte Black Fleece Weight',
        caption:
          'Chalky enzyme-washed finish absorbing directional studio strobe without synthetic sheen.',
        location: 'Archive Studio B',
        image: CAMPAIGN_ASSETS.hoodie,
        objectPosition: '50% 24%',
        scale: 1.48,
        monochrome: true,
        layout: 'right-tall',
        productIds: ['monolith-520-hoodie'],
      },
    ],
  },
];
