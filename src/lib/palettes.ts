import { Service, ProductInventory, LookbookItem, SalonPackage } from '@/types';

export interface LuxuryShadePalette {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  surfaceTint: string;
  vipAccent: string;
  description: string;
}

export const LUXURY_SHADE_PALETTES: LuxuryShadePalette[] = [
  {
    id: 'obsidian-gold',
    name: 'Obsidian & Champagne Gold',
    primary: '#18181b',
    secondary: '#d4af37',
    surfaceTint: '#faf8f3',
    vipAccent: '#b45309',
    description: 'High-contrast couture black with warm champagne gold accents',
  },
  {
    id: 'royal-plum',
    name: 'Royal Velvet Plum',
    primary: '#581c87',
    secondary: '#f59e0b',
    surfaceTint: '#faf5ff',
    vipAccent: '#7e22ce',
    description: 'Deep regal plum paired with warm amber gold',
  },
  {
    id: 'emerald-botanical',
    name: 'Emerald Botanical',
    primary: '#064e3b',
    secondary: '#10b981',
    surfaceTint: '#f0fdf4',
    vipAccent: '#047857',
    description: 'Organic luxury spa emerald with crisp botanical mint',
  },
  {
    id: 'bordeaux-burgundy',
    name: 'Bordeaux Burgundy',
    primary: '#881337',
    secondary: '#e11d48',
    surfaceTint: '#fff1f2',
    vipAccent: '#9f1239',
    description: 'Timeless bridal & beauty editorial crimson',
  },
  {
    id: 'midnight-sapphire',
    name: 'Midnight Sapphire',
    primary: '#1e3a8a',
    secondary: '#38bdf8',
    surfaceTint: '#eff6ff',
    vipAccent: '#1d4ed8',
    description: 'Sharp clinical aesthetic blue with sky highlights',
  },
  {
    id: 'terracotta-clay',
    name: 'Terracotta Clay',
    primary: '#9a3412',
    secondary: '#fb923c',
    surfaceTint: '#fff7ed',
    vipAccent: '#c2410c',
    description: 'Warm Mediterranean clay & sun-kissed copper',
  },
  {
    id: 'espresso-mocha',
    name: 'Espresso Mocha',
    primary: '#451a03',
    secondary: '#d97706',
    surfaceTint: '#fefce8',
    vipAccent: '#78350f',
    description: 'Rich artisan roast brown with honey caramel',
  },
  {
    id: 'graphite-slate',
    name: 'Graphite Slate',
    primary: '#334155',
    secondary: '#94a3b8',
    surfaceTint: '#f8fafc',
    vipAccent: '#475569',
    description: 'Minimalist architectural slate & brushed steel',
  },
];

export interface NicheStarterPack {
  id: 'unisex_luxury' | 'bridal_skin' | 'gents_barber' | 'aesthetic_laser';
  label: string;
  tagline: string;
  defaultPaletteId: string;
  services: Omit<Service, 'id' | 'salon_id'>[];
  inventory: Omit<ProductInventory, 'id' | 'salon_id'>[];
}

export const NICHE_STARTER_PACKS: NicheStarterPack[] = [
  {
    id: 'unisex_luxury',
    label: 'Unisex Luxury Salon',
    tagline: 'Precision cuts, Keratin, Hydra Facials & Spa',
    defaultPaletteId: 'obsidian-gold',
    services: [
      {
        category: 'Haircuts & Styling',
        name: 'Signature Precision Haircut & Blowdry',
        description: 'Custom face-framing cut with detox wash & silk blowout.',
        duration_minutes: 45,
        price: 799,
        image_url: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['shampoo', 'serum'],
        is_popular: true,
      },
      {
        category: 'Hair Spa & Keratin',
        name: 'Zero-Formaldehyde Keratin Ritual',
        description: 'Frizz-free mirror shine therapy lasting up to 4 months.',
        duration_minutes: 120,
        price: 3999,
        image_url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['keratin'],
        is_popular: true,
      },
      {
        category: 'Facials & Skin',
        name: '7-Step Glass Skin Hydra Facial',
        description: 'Deep vortex extraction, hyaluronic infusion & LED glow.',
        duration_minutes: 60,
        price: 2199,
        image_url: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['hydra', 'serum'],
        is_popular: true,
      },
      {
        category: 'Massage',
        name: 'Aroma Deep Tissue & Head Reflexology',
        description: 'Warm botanical oils releasing neck, shoulder & scalp tension.',
        duration_minutes: 45,
        price: 1199,
        image_url: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['aroma-oil'],
      },
    ],
    inventory: [
      {
        name: 'Brazilian Keratin Protein Complex',
        brand: 'GK Hair',
        category: 'Hair Spa & Keratin',
        stock_units: 18,
        max_units: 30,
        low_stock_threshold: 5,
        unit_cost_inr: 650,
        supplier_whatsapp: '919823045678',
        linked_service_ids: [],
      },
      {
        name: 'Hyaluronic Hydra Serum Concentrate',
        brand: 'O3+ Pro',
        category: 'Facials & Skin',
        stock_units: 24,
        max_units: 40,
        low_stock_threshold: 6,
        unit_cost_inr: 420,
        supplier_whatsapp: '919823045678',
        linked_service_ids: [],
      },
    ],
  },
  {
    id: 'bridal_skin',
    label: 'Bridal & Skin Lounge',
    tagline: 'HD Bridal Makeup, Pre-Bridal Glow & Hair Couture',
    defaultPaletteId: 'bordeaux-burgundy',
    services: [
      {
        category: 'Bridal & Grooming',
        name: 'HD Airbrush Bridal Couture Makeup',
        description: 'Sweat-proof 18hr HD finish with draping & hairstyling.',
        duration_minutes: 150,
        price: 14999,
        image_url: 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['hd-kit'],
        is_popular: true,
      },
      {
        category: 'Facials & Skin',
        name: '24K Gold Bridal Radiance Facial',
        description: 'Instant brightening luxury facial for pre-wedding glow.',
        duration_minutes: 75,
        price: 3499,
        image_url: 'https://images.unsplash.com/photo-1512290923902-8a9f81dc236c?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['gold-kit'],
        is_popular: true,
      },
      {
        category: 'Hair Spa & Keratin',
        name: 'Moroccan Argan Silk Hair Spa',
        description: 'Deep repair mask with ozone steam for bridal lustre.',
        duration_minutes: 60,
        price: 1499,
        image_url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['argan'],
      },
    ],
    inventory: [
      {
        name: '24K Gold Bridal Facial Kit (Single Use)',
        brand: 'Cheryl’s Cosmeceuticals',
        category: 'Facials & Skin',
        stock_units: 14,
        max_units: 25,
        low_stock_threshold: 4,
        unit_cost_inr: 750,
        supplier_whatsapp: '919823045678',
        linked_service_ids: [],
      },
    ],
  },
  {
    id: 'gents_barber',
    label: 'Gents Barber Studio',
    tagline: 'Skin Fades, Beard Sculpting & Detox Grooming',
    defaultPaletteId: 'espresso-mocha',
    services: [
      {
        category: 'Haircuts & Styling',
        name: 'Executive Skin Fade & Beard Sculpt',
        description: 'Precision taper fade with hot towel straight-razor beard line.',
        duration_minutes: 45,
        price: 599,
        image_url: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['pomade'],
        is_popular: true,
      },
      {
        category: 'Facials & Skin',
        name: 'Charcoal Detox & D-Tan Clean-Up',
        description: 'Activated bamboo charcoal peel & cooling icy aloe mask.',
        duration_minutes: 35,
        price: 799,
        image_url: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['charcoal'],
        is_popular: true,
      },
      {
        category: 'Massage',
        name: 'Champi & Shoulder Stress Buster',
        description: 'Traditional warm almond oil head massage + neck release.',
        duration_minutes: 30,
        price: 499,
        image_url: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['oil'],
      },
    ],
    inventory: [
      {
        name: 'Matte Clay Grooming Pomade',
        brand: 'Reuzel',
        category: 'Haircuts & Styling',
        stock_units: 22,
        max_units: 35,
        low_stock_threshold: 5,
        unit_cost_inr: 320,
        supplier_whatsapp: '919823045678',
        linked_service_ids: [],
      },
    ],
  },
  {
    id: 'aesthetic_laser',
    label: 'Aesthetic & Laser Clinic',
    tagline: 'Medi-Facials, Laser Toning & Scalp PRP Rituals',
    defaultPaletteId: 'midnight-sapphire',
    services: [
      {
        category: 'Facials & Skin',
        name: 'Carbon Laser Hollywood Peel',
        description: 'Q-switched laser pore refinement & instant tone brightening.',
        duration_minutes: 45,
        price: 4499,
        image_url: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['carbon-gel'],
        is_popular: true,
      },
      {
        category: 'Facials & Skin',
        name: 'Chemical Glycolic Glow Peel',
        description: 'Dermatologist-grade gentle resurfacing for pigmentation.',
        duration_minutes: 30,
        price: 2499,
        image_url: 'https://images.unsplash.com/photo-1512290923902-8a9f81dc236c?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['peel'],
      },
      {
        category: 'Hair Spa & Keratin',
        name: 'Korean Scalp Micro-Detox Therapy',
        description: 'Micro-mist follicle oxygenation & peptide serum booster.',
        duration_minutes: 50,
        price: 2999,
        image_url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80',
        required_product_tags: ['peptide'],
        is_popular: true,
      },
    ],
    inventory: [
      {
        name: 'Medical Grade Carbon Laser Gel',
        brand: 'DermaTech',
        category: 'Facials & Skin',
        stock_units: 12,
        max_units: 20,
        low_stock_threshold: 3,
        unit_cost_inr: 900,
        supplier_whatsapp: '919823045678',
        linked_service_ids: [],
      },
    ],
  },
];

export const DEFAULT_LOOKBOOK_ITEMS: LookbookItem[] = [
  {
    id: 'look-1',
    title: 'Caramel Balayage + Glass Keratin',
    category: 'Hair Spa & Keratin',
    before_image_url: 'https://images.unsplash.com/photo-1519699047748-de8e457a634e?auto=format&fit=crop&w=500&q=80',
    after_image_url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=500&q=80',
    stylist_name: 'Senior Creative Director',
    price_label: '₹3,999',
  },
  {
    id: 'look-2',
    title: '7-Step Korean Glass Skin Facial',
    category: 'Facials & Skin',
    before_image_url: 'https://images.unsplash.com/photo-1512290923902-8a9f81dc236c?auto=format&fit=crop&w=500&q=80',
    after_image_url: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=500&q=80',
    stylist_name: 'Lead Skin Specialist',
    price_label: '₹2,199',
  },
  {
    id: 'look-3',
    title: 'Precision Taper Fade & Beard Sculpt',
    category: 'Haircuts & Styling',
    before_image_url: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=500&q=80',
    after_image_url: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=500&q=80',
    stylist_name: 'Master Barber',
    price_label: '₹599',
  },
];

export const DEFAULT_SALON_PACKAGES: SalonPackage[] = [
  {
    id: 'pkg-haircut-5',
    title: '5-Session Executive Haircut Pass',
    description: 'Prepay for 4 haircuts & get the 5th session complimentary.',
    sessions_count: 5,
    price: 2799,
    valid_days: 180,
    category: 'Haircuts & Styling',
  },
  {
    id: 'pkg-hydra-3',
    title: '3-Session Glass Skin Glow Pack',
    description: 'Monthly Hydra Facial & LED maintenance bundle.',
    sessions_count: 3,
    price: 5499,
    valid_days: 120,
    category: 'Facials & Skin',
  },
  {
    id: 'pkg-spa-4',
    title: '4-Session Luxury Hair Spa Wallet',
    description: 'Deep repair & scalp detox rituals valid across branches.',
    sessions_count: 4,
    price: 4499,
    valid_days: 150,
    category: 'Hair Spa & Keratin',
  },
];
