import { Service, ServiceCategory } from '@/types';

export interface RegionalPreset {
  city: string;
  label: string;
  locality: string;
  address: string;
  metaTitleTemplate: string;
  metaDescTemplate: string;
  defaultColor: string;
  services: Omit<Service, 'id' | 'salon_id'>[];
}

const COMMON_TS_AP_SERVICES: Omit<Service, 'id' | 'salon_id'>[] = [
  {
    category: 'Haircuts & Styling' as ServiceCategory,
    name: 'Express Haircut + Beard Sculpt',
    description: 'Precision haircut, hot-towel beard line-up, and soothing scalp tonic.',
    duration_minutes: 40,
    price: 499,
    image_url: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=600&q=80',
    required_product_tags: ["L'Oréal Homme", 'Beard Elixir'],
    linked_product_id: 'inv-1',
    is_popular: true,
  },
  {
    category: 'Facials & Skin' as ServiceCategory,
    name: 'Hydra Facial (7-Step Glass Skin)',
    description: 'Vortex hydro-dermabrasion, hyaluronic infusion, LED photon therapy & cryo-lift.',
    duration_minutes: 60,
    price: 2199,
    image_url: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=600&q=80',
    required_product_tags: ['HydraPeel Serum', 'O3+ Peptide Mask'],
    linked_product_id: 'inv-2',
    is_popular: true,
  },
  {
    category: 'Hair Spa & Keratin' as ServiceCategory,
    name: 'Korean Scalp Spa & Detox Therapy',
    description: '12-step micro-mist waterfall scalp therapy, deep follicle detox, and botanical essence.',
    duration_minutes: 55,
    price: 1599,
    image_url: 'https://images.unsplash.com/photo-1560750588-73207b1ef5b8?auto=format&fit=crop&w=600&q=80',
    required_product_tags: ['Korean Ginseng Ampoule', 'Moroccanoil Mask'],
    linked_product_id: 'inv-3',
    is_popular: true,
  },
  {
    category: 'Hair Spa & Keratin' as ServiceCategory,
    name: 'Keratin Smoothening (Zero-Formaldehyde)',
    description: 'Frizz-free mirror-shine protein smoothening lasting up to 4 months.',
    duration_minutes: 120,
    price: 3699,
    image_url: 'https://images.unsplash.com/photo-1522337094846-8a818192de1f?auto=format&fit=crop&w=600&q=80',
    required_product_tags: ['Schwarzkopf Keratin', 'Titanium Sealer'],
    linked_product_id: 'inv-4',
  },
  {
    category: 'Bridal & Grooming' as ServiceCategory,
    name: 'Bridal / Muhurtham Glow Package',
    description: 'HD waterproof airbrush makeup, traditional saree/pattu draping, floral veni & pre-bridal radiance.',
    duration_minutes: 150,
    price: 8999,
    image_url: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=600&q=80',
    required_product_tags: ['MAC Studio Fix', 'Kryolan HD', '24K Gold Primer'],
    linked_product_id: 'inv-6',
    is_popular: true,
  },
  {
    category: 'Massage' as ServiceCategory,
    name: 'Aroma Deep Tissue & Head Reflexology',
    description: 'Warm essential oil muscle release with acupressure scalp & shoulder massage.',
    duration_minutes: 50,
    price: 1299,
    image_url: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=600&q=80',
    required_product_tags: ['Forest Essentials Tailam', 'Hot Herbal Compress'],
    linked_product_id: 'inv-7',
  },
];

export const REGIONAL_PRESETS: Record<string, RegionalPreset> = {
  Hyderabad: {
    city: 'Hyderabad',
    label: 'Hyderabad (TS)',
    locality: 'Jubilee Hills / Madhapur, Hyderabad',
    address: 'Road No. 36, Jubilee Hills / Madhapur, Hyderabad, Telangana 500033',
    metaTitleTemplate: '{name} | Luxury Hair & Hydra Facial Studio in Jubilee Hills, Hyderabad',
    metaDescTemplate:
      'Book Hydra Facial, Korean Scalp Spa, Keratin & Muhurtham Bridal Makeup at {name}, Jubilee Hills / Madhapur, Hyderabad. 4.9★ Rated.',
    defaultColor: '#9333ea',
    services: COMMON_TS_AP_SERVICES,
  },
  Visakhapatnam: {
    city: 'Visakhapatnam',
    label: 'Visakhapatnam (Vizag)',
    locality: 'MVP Colony / Siripuram, Visakhapatnam',
    address: 'Sector 4, MVP Colony / Siripuram, Visakhapatnam, Andhra Pradesh 530017',
    metaTitleTemplate: '{name} | Best Salon & Korean Scalp Spa in MVP Colony, Visakhapatnam',
    metaDescTemplate:
      'Top-rated unisex salon in MVP Colony / Siripuram, Vizag. Instant WhatsApp booking for Hydra Facial, Keratin & Bridal Glow.',
    defaultColor: '#0284c7',
    services: COMMON_TS_AP_SERVICES,
  },
  Vijayawada: {
    city: 'Vijayawada',
    label: 'Vijayawada (AP)',
    locality: 'MG Road / Benz Circle, Vijayawada',
    address: 'Near Benz Circle, MG Road, Vijayawada, Andhra Pradesh 520010',
    metaTitleTemplate: '{name} | Premier Hair & Bridal Studio in Benz Circle, Vijayawada',
    metaDescTemplate:
      'Luxury haircuts, Hydra Facial, and Muhurtham Bridal packages at {name}, Vijayawada. Reserve your chair online in 30 seconds.',
    defaultColor: '#be123c',
    services: COMMON_TS_AP_SERVICES,
  },
  Warangal: {
    city: 'Warangal',
    label: 'Warangal (TS)',
    locality: 'Hanamkonda / Nakkalagutta, Warangal',
    address: 'Main Road, Nakkalagutta, Hanamkonda, Warangal, Telangana 506001',
    metaTitleTemplate: '{name} | Luxury Unisex Salon & Spa in Hanamkonda, Warangal',
    metaDescTemplate:
      'Book haircuts, Korean Scalp Spa, and Bridal Glow at {name}, Hanamkonda, Warangal with instant chair confirmation.',
    defaultColor: '#0f766e',
    services: COMMON_TS_AP_SERVICES,
  },
  Solapur: {
    city: 'Solapur',
    label: 'Solapur (MH)',
    locality: 'Saat Rasta / Old Pune Naka, Solapur',
    address: 'Opp. Old Pune Naka, Near Saat Rasta, Solapur, Maharashtra 413003',
    metaTitleTemplate: '{name} | Luxury Hair, Skin & Wellness in Solapur',
    metaDescTemplate:
      'Book haircuts, O3+ Diamond Facial, Keratin & Bridal Makeup at {name}, Solapur. 4.9★ Google Rated.',
    defaultColor: '#a8293e',
    services: COMMON_TS_AP_SERVICES,
  },
};
