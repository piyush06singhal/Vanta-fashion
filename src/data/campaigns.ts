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
    productIds: [
      'brutalist-wool-overcoat',
      'draped-gabardine-trench',
      'monolith-520-hoodie',
      'pleated-cargo-trouser',
    ],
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
        title: 'Gabardine Corridor Study',
        caption:
          'Ankle-grazing obsidian trench belted over tailored black wool trousers in directional architectural daylight.',
        location: 'Poured Concrete Corridor, Mumbai',
        image: CAMPAIGN_ASSETS.drapedTrenchWomen,
        objectPosition: '50% 15%',
        layout: 'left-wide',
        productIds: ['draped-gabardine-trench'],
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
        title: 'Stride & Pleat Geometry',
        caption:
          'High-rise wide twill drape breaking cleanly in motion over matte commando leather derbies.',
        location: 'Raw Concrete Floor, East Wing',
        image: CAMPAIGN_ASSETS.trousersMotion,
        objectPosition: '50% 42%',
        layout: 'paired-left',
        productIds: ['pleated-cargo-trouser', 'monolith-leather-boot'],
      },
      {
        id: 'fff-05',
        plateNumber: 'PLATE 05',
        title: 'Travertine Courtyard Study',
        caption:
          'Oversized melton and boxy fleece proportions framed across architectural concrete columns.',
        location: 'Travertine Courtyard, Sector IV',
        image: CAMPAIGN_ASSETS.lookbookCourtyard,
        objectPosition: '50% 34%',
        layout: 'paired-right',
        productIds: ['brutalist-wool-overcoat', 'monolith-520-hoodie'],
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
    productIds: [
      'modular-field-parka',
      'storm-flap-shell-coat',
      'insulated-utility-gilet',
      'tech-ripstop-overshirt',
    ],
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
        title: 'Modular Field Gilet',
        caption:
          'Sleeveless baffled matte nylon layer worn over heavy carbon jersey with concealed storm pockets.',
        location: 'Neutral Concrete Set',
        image: CAMPAIGN_ASSETS.paddedUtilityGilet,
        objectPosition: '50% 15%',
        layout: 'paired-left',
        productIds: ['insulated-utility-gilet'],
      },
      {
        id: 'bto-03',
        plateNumber: 'PLATE 03',
        title: 'Ripstop Overshirt & Merino',
        caption:
          'Micro-ripstop utility shirting with concealed horn snaps engineered for crisp architectural layering.',
        location: 'Limestone Studio, Mumbai',
        image: CAMPAIGN_ASSETS.techOvershirt,
        objectPosition: '50% 14%',
        layout: 'paired-right',
        productIds: ['tech-ripstop-overshirt', 'bone-essential-tee'],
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
        title: 'Boiled Wool Profile',
        caption:
          'Dense 460 GSM boiled wool blouson proportioned crisply from the side above high-rise trousers.',
        location: 'Gallery Room 02',
        image: CAMPAIGN_ASSETS.zipJacketSide,
        objectPosition: '50% 22%',
        layout: 'paired-left',
        productIds: ['cropped-merino-zip'],
      },
      {
        id: 'tnu-04',
        plateNumber: 'PLATE 04',
        title: 'Sculpted Foot & Harness',
        caption:
          'Lug-sole calfskin derbies, suede runners, and hardware pouches resting on raw basalt stone.',
        location: 'Sculpture Plinth, West Studio',
        image: CAMPAIGN_ASSETS.footwearStillLife,
        objectPosition: '50% 55%',
        layout: 'paired-right',
        productIds: ['monolith-leather-boot', 'monolith-low-runner'],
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
    productIds: [
      'bone-essential-tee',
      'pleated-cargo-trouser',
      'selvedge-wide-denim',
      'fisherman-rib-cardigan',
      'atelier-halfzip-sweatshirt',
    ],
    plates: [
      {
        id: 'ms-01',
        plateNumber: 'PLATE 01',
        title: 'Fisherman Rib Knitwear',
        caption:
          '540 GSM 5-gauge English rib spun from extra-fine merino wool with a two-way brushed metal zip.',
        location: 'Plaster Gallery Room, Mumbai',
        image: CAMPAIGN_ASSETS.ribKnitCardigan,
        objectPosition: '50% 16%',
        layout: 'full',
        productIds: ['fisherman-rib-cardigan'],
      },
      {
        id: 'ms-02',
        plateNumber: 'PLATE 02',
        title: 'Shuttle-Loomed Selvedge Denim',
        caption:
          '14.5 oz rope-dyed charcoal over indigo Okayama denim paired with unbleached dry-hand organic cotton.',
        location: 'Limestone Studio, East Wing',
        image: CAMPAIGN_ASSETS.selvedgeWideDenim,
        objectPosition: '50% 28%',
        layout: 'left-wide',
        productIds: ['selvedge-wide-denim', 'bone-essential-tee'],
      },
      {
        id: 'ms-03',
        plateNumber: 'PLATE 03',
        title: 'Washed 500 GSM French Terry',
        caption:
          'Enzyme-washed slate cotton pullover featuring a sculpted funnel collar and antique nickel riri zip.',
        location: 'Archive Studio B',
        image: CAMPAIGN_ASSETS.halfzipSweatshirt,
        objectPosition: '50% 16%',
        layout: 'right-tall',
        productIds: ['atelier-halfzip-sweatshirt', 'pleated-cargo-trouser'],
      },
    ],
  },
];
