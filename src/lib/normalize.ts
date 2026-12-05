import { Salon, SalonFeatureFlags, PlanTier, PlanBilling } from '@/types';
import { getISTDateString } from './utils';

export const PLAN_CATALOG: Record<
  PlanTier,
  {
    tier: PlanTier;
    badgeLabel: string;
    branchLimit: string;
    annualPricesByCurrency: Record<string, string>;
    prices: Record<PlanBilling, number>;
    features: SalonFeatureFlags;
  }
> = {
  'Autopilot Growth Partner': {
    tier: 'Autopilot Growth Partner',
    badgeLabel: 'Autopilot Growth Partner • 1–3 Branches',
    branchLimit: '1–3 Branches',
    annualPricesByCurrency: {
      INR: '₹42,999 / year',
      AED: 'AED 4,399 / year',
      GBP: '£3,499 / year',
      USD: '$4,499 / year',
      AUD: 'A$6,499 / year',
    },
    prices: { Monthly: 3999, Quarterly: 11499, Yearly: 42999 },
    features: {
      enable_chairs: true,
      enable_staff_tiers: true,
      enable_loyalty: true,
      enable_inventory: true,
      enable_ai_advisor: true,
      enable_instagram: true,
    },
  },
  'Brand Empire Partner': {
    tier: 'Brand Empire Partner',
    badgeLabel: 'Brand Empire Partner • 4+ Branches',
    branchLimit: '4+ Branches',
    annualPricesByCurrency: {
      INR: '₹64,999 / year',
      AED: 'AED 6,499 / year',
      GBP: '£5,299 / year',
      USD: '$6,499 / year',
      AUD: 'A$9,499 / year',
    },
    prices: { Monthly: 5999, Quarterly: 16999, Yearly: 64999 },
    features: {
      enable_chairs: true,
      enable_staff_tiers: true,
      enable_loyalty: true,
      enable_inventory: true,
      enable_ai_advisor: true,
      enable_instagram: true,
    },
  },
};

export function getPlanAnnualLabel(tier: PlanTier, currencyCode = 'INR'): string {
  const entry = PLAN_CATALOG[tier];
  return entry.annualPricesByCurrency[currencyCode] || entry.annualPricesByCurrency.INR;
}

export const TIER_MAX_BRANCHES: Record<PlanTier, number | null> = {
  'Autopilot Growth Partner': 3,
  'Brand Empire Partner': null,
};

export type CountryPresetKey = 'IN' | 'AE' | 'GB' | 'US' | 'AU';

export const GLOBAL_COUNTRY_PRESETS: Record<
  CountryPresetKey,
  {
    country_code: CountryPresetKey;
    label: string;
    currency_code: string;
    currency_symbol: string;
    calling_code: string;
    timezone: string;
    tax_label: string;
    min_loyalty_spend: number;
    default_city: string;
    sample_phone: string;
  }
> = {
  IN: {
    country_code: 'IN',
    label: 'India (₹ INR)',
    currency_code: 'INR',
    currency_symbol: '₹',
    calling_code: '91',
    timezone: 'Asia/Kolkata',
    tax_label: 'Includes GST',
    min_loyalty_spend: 300,
    default_city: 'Hyderabad',
    sample_phone: '9876543210',
  },
  AE: {
    country_code: 'AE',
    label: 'UAE / Dubai (AED)',
    currency_code: 'AED',
    currency_symbol: 'AED ',
    calling_code: '971',
    timezone: 'Asia/Dubai',
    tax_label: 'Incl. VAT',
    min_loyalty_spend: 99,
    default_city: 'Dubai',
    sample_phone: '501234567',
  },
  GB: {
    country_code: 'GB',
    label: 'United Kingdom (£ GBP)',
    currency_code: 'GBP',
    currency_symbol: '£',
    calling_code: '44',
    timezone: 'Europe/London',
    tax_label: 'Incl. VAT',
    min_loyalty_spend: 20,
    default_city: 'London',
    sample_phone: '7700900123',
  },
  US: {
    country_code: 'US',
    label: 'USA & Canada ($ USD)',
    currency_code: 'USD',
    currency_symbol: '$',
    calling_code: '1',
    timezone: 'America/New_York',
    tax_label: 'Plus Local Tax',
    min_loyalty_spend: 25,
    default_city: 'New York',
    sample_phone: '2125550199',
  },
  AU: {
    country_code: 'AU',
    label: 'Australia (A$ AUD)',
    currency_code: 'AUD',
    currency_symbol: 'A$',
    calling_code: '61',
    timezone: 'Australia/Sydney',
    tax_label: 'Incl. GST',
    min_loyalty_spend: 35,
    default_city: 'Sydney',
    sample_phone: '412345678',
  },
};

export function migratePlanTier(raw?: string | null): PlanTier {
  if (!raw) return 'Autopilot Growth Partner';
  const lower = raw.toLowerCase();
  if (lower.includes('empire') || lower.startsWith('platinum') || lower.startsWith('pro brand')) {
    return 'Brand Empire Partner';
  }
  return 'Autopilot Growth Partner';
}

export function safeArray<T>(val: unknown): T[] {
  return Array.isArray(val) ? (val as T[]) : [];
}

export function isValidDateStr(d?: string): boolean {
  if (!d || typeof d !== 'string') return false;
  const parsed = new Date(`${d.slice(0, 10)}T00:00:00`);
  return !Number.isNaN(parsed.getTime());
}

export function normalizeIndianPhone10(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return '';
}

/**
 * Sanitizes any Salon record (from Supabase, localStorage, URL params, or seed data)
 * so missing or legacy fields never cause runtime client-side exceptions.
 */
export function normalizeSalon(raw: Partial<Salon> | null | undefined): Salon {
  const r = raw || {};
  const defaultExpiry = getISTDateString(new Date(Date.now() + 90 * 86400000));
  const rawExpiry = r.subscription_expires_at || r.renewal_date;
  const validExpiry = isValidDateStr(rawExpiry) ? rawExpiry!.slice(0, 10) : defaultExpiry;

  const defaultFlags: SalonFeatureFlags = {
    enable_chairs: true,
    enable_staff_tiers: true,
    enable_inventory: true,
    enable_loyalty: true,
    enable_instagram: true,
    enable_ai_advisor: true,
  };

  const flags: SalonFeatureFlags = {
    ...defaultFlags,
    ...(r.feature_flags && typeof r.feature_flags === 'object' ? r.feature_flags : {}),
  };

  const waDigits = normalizeIndianPhone10(r.whatsapp_number || r.phone);

  const normalChairs =
    typeof r.normal_chairs_count === 'number' && r.normal_chairs_count > 0
      ? r.normal_chairs_count
      : typeof r.total_chairs === 'number' && r.total_chairs > 0
      ? r.total_chairs
      : 5;
  const vipChairs =
    typeof r.vip_chairs_count === 'number' && r.vip_chairs_count >= 0
      ? r.vip_chairs_count
      : 1;
  const countryKey: CountryPresetKey =
    r.country_code && r.country_code in GLOBAL_COUNTRY_PRESETS ? r.country_code : 'IN';
  const countryPreset = GLOBAL_COUNTRY_PRESETS[countryKey];

  return {
    id: r.id || 'salon-aura-solapur',
    slug: r.slug || 'aura',
    name: r.name || 'Aura Unisex Salon & Spa',
    tagline: r.tagline || 'Luxury Hair, Skin & Wellness Experience',
    city: r.city || 'Solapur',
    address: typeof r.address === 'string' ? r.address : '',
    phone: r.phone || (waDigits ? `+${r.calling_code || countryPreset.calling_code} ${waDigits.slice(0, 5)} ${waDigits.slice(5)}` : ''),
    whatsapp_number: r.whatsapp_number || (waDigits ? `${r.calling_code || countryPreset.calling_code}${waDigits}` : ''),
    owner_phone: normalizeIndianPhone10(r.owner_phone || r.whatsapp_number || r.phone),
    owner_pin: r.owner_pin && /^\d{4}$/.test(r.owner_pin) ? r.owner_pin : '1234',
    brand_id: r.brand_id || r.id || 'salon-aura-solapur',
    parent_slug: r.parent_slug || r.slug || 'aura',
    branch_number: typeof r.branch_number === 'number' && r.branch_number > 0 ? r.branch_number : 1,
    branch_label: r.branch_label || `Branch ${r.branch_number || 1} • ${r.city || 'Main'}`,
    branch_pin: r.branch_pin && /^\d{4}$/.test(r.branch_pin) ? r.branch_pin : (r.owner_pin && /^\d{4}$/.test(r.owner_pin) ? r.owner_pin : '1234'),
    owner_master_pin: r.owner_master_pin && /^\d{4}$/.test(r.owner_master_pin) ? r.owner_master_pin : '9999',
    primary_color: r.primary_color || '#a8293e',
    secondary_color: r.secondary_color || '#d97706',
    logo_url: typeof r.logo_url === 'string' ? r.logo_url : '',
    logo_blend_white: r.logo_blend_white !== false,
    hero_banner_url:
      r.hero_banner_url ||
      'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=1200&q=80',
    google_rating: typeof r.google_rating === 'number' ? r.google_rating : 4.9,
    google_reviews_count: typeof r.google_reviews_count === 'number' ? r.google_reviews_count : 482,
    total_chairs: normalChairs + vipChairs,
    normal_chairs_count: normalChairs,
    vip_chairs_count: vipChairs,
    vip_chair_label: r.vip_chair_label || 'VIP Chair',
    vip_chair_surcharge: typeof r.vip_chair_surcharge === 'number' ? r.vip_chair_surcharge : 200,
    country_code: countryKey,
    currency_code: r.currency_code || countryPreset.currency_code,
    currency_symbol: r.currency_symbol || countryPreset.currency_symbol,
    calling_code: r.calling_code || countryPreset.calling_code,
    timezone: r.timezone || countryPreset.timezone,
    tax_label: r.tax_label || countryPreset.tax_label,
    loyalty_target_visits:
      typeof r.loyalty_target_visits === 'number' && r.loyalty_target_visits > 0
        ? r.loyalty_target_visits
        : 5,
    loyalty_reward_text: r.loyalty_reward_text || '1 Free Hair Spa or Classic Facial',
    min_loyalty_bill_inr:
      typeof r.min_loyalty_bill_inr === 'number' ? r.min_loyalty_bill_inr : 300,
    opening_time: r.opening_time || '10:00',
    closing_time: r.closing_time || '21:00',
    half_day_cutoff: r.half_day_cutoff || '14:00',
    weekly_off_day: r.weekly_off_day || 'None',
    bookings_paused: Boolean(r.bookings_paused),
    pause_reason: r.pause_reason || '',
    slot_interval_minutes:
      typeof r.slot_interval_minutes === 'number' && r.slot_interval_minutes > 0
        ? r.slot_interval_minutes
        : 30,
    domain: r.domain || `${(r.slug || 'salon').replace(/[^a-z0-9]/gi, '')}.in`,
    plan_tier: migratePlanTier(r.plan_tier),
    plan_billing: r.plan_billing || 'Yearly',
    plan_amount: typeof r.plan_amount === 'number' ? r.plan_amount : 42999,
    tenant_uuid: typeof r.tenant_uuid === 'string' && r.tenant_uuid ? r.tenant_uuid : `tn-${r.id || r.slug || 'salon'}`,
    subscription_expires_at: validExpiry,
    grace_buffer_days: typeof r.grace_buffer_days === 'number' ? r.grace_buffer_days : 5,
    agency_whatsapp: r.agency_whatsapp || '',
    renewal_date: r.renewal_date || validExpiry,
    meta_title: r.meta_title || `${r.name || 'Salon'} | ${r.city || 'India'}`,
    meta_description: r.meta_description || r.tagline || 'Luxury Hair, Skin & Wellness Experience',
    google_review_url: r.google_review_url || '',
    privacy_mask_phones: Boolean(r.privacy_mask_phones),
    agency_attribution: r.agency_attribution || 'Autopilot System by Bravik Labs',
    feature_flags: flags,
    services_json: Array.isArray(r.services_json) ? r.services_json : undefined,
    inventory_json: Array.isArray(r.inventory_json) ? r.inventory_json : undefined,
    staff_json: Array.isArray(r.staff_json) ? r.staff_json : undefined,
    launch_mode: r.launch_mode === 'production' ? 'production' : 'demo',
    custom_domain: r.custom_domain || '',
    ssl_status: r.ssl_status || (r.custom_domain ? 'Active' : 'Custom'),
    shade_palette: r.shade_palette || 'obsidian-gold',
    architect_skin: r.architect_skin || 'editorial_vogue',
    pinelabs_enabled: Boolean(r.pinelabs_enabled),
    pinelabs_payment_mode: r.pinelabs_payment_mode || 'pay_at_salon',
    pinelabs_advance_type: r.pinelabs_advance_type || 'flat',
    pinelabs_advance_amount: typeof r.pinelabs_advance_amount === 'number' ? r.pinelabs_advance_amount : 199,
    pinelabs_fee_rule: r.pinelabs_fee_rule || 'absorb',
    pinelabs_merchant_id: r.pinelabs_merchant_id || '',
    pinelabs_client_id: r.pinelabs_client_id || '',
    pinelabs_client_secret_enc: r.pinelabs_client_secret_enc || '',
    pinelabs_webhook_secret_enc: r.pinelabs_webhook_secret_enc || '',
    receptionist_pin: r.receptionist_pin && /^\d{4}$/.test(r.receptionist_pin) ? r.receptionist_pin : '5678',
    packages_json: Array.isArray(r.packages_json) ? r.packages_json : undefined,
    lookbook_json: Array.isArray(r.lookbook_json) ? r.lookbook_json : undefined,
    audit_logs_json: Array.isArray(r.audit_logs_json) ? r.audit_logs_json : [],
    staff_salary_json: Array.isArray(r.staff_salary_json) ? r.staff_salary_json : [],
    consent_waivers_json: Array.isArray(r.consent_waivers_json) ? r.consent_waivers_json : [],
    wallet_balances_json: Array.isArray(r.wallet_balances_json) ? r.wallet_balances_json : [],
    owner_whatsapp: typeof r.owner_whatsapp === 'string' ? r.owner_whatsapp : (typeof r.owner_phone === 'string' ? r.owner_phone : ''),
    branch_manager_whatsapp: typeof r.branch_manager_whatsapp === 'string' ? r.branch_manager_whatsapp : (typeof r.whatsapp_number === 'string' ? r.whatsapp_number : ''),
    branch_email: typeof r.branch_email === 'string' ? r.branch_email : '',
    google_maps_url: typeof r.google_maps_url === 'string' ? r.google_maps_url : '',
    hide_stock_lookbook: Boolean(r.hide_stock_lookbook),
    normal_chair_image_url: typeof r.normal_chair_image_url === 'string' ? r.normal_chair_image_url : '',
    vip_chair_image_url: typeof r.vip_chair_image_url === 'string' ? r.vip_chair_image_url : '',
    branches_json: Array.isArray(r.branches_json) ? r.branches_json : undefined,
    storefront_mode: r.storefront_mode === 'spatial_3d' ? 'spatial_3d' : 'editorial_2d',
    interior_photo_url: typeof r.interior_photo_url === 'string' ? r.interior_photo_url : '',
    member_discount_percent: typeof r.member_discount_percent === 'number' ? r.member_discount_percent : 0,
    gst_percent: typeof r.gst_percent === 'number' ? r.gst_percent : 0,
    logo_is_dark_ink: r.logo_is_dark_ink !== false,
    pwa_icon_url: typeof r.pwa_icon_url === 'string' ? r.pwa_icon_url : '',
    whatsapp_business_number: typeof r.whatsapp_business_number === 'string' ? r.whatsapp_business_number : '',
    whatsapp_phone_number_id: typeof r.whatsapp_phone_number_id === 'string' ? r.whatsapp_phone_number_id : '',
    whatsapp_access_token_enc: typeof r.whatsapp_access_token_enc === 'string' ? r.whatsapp_access_token_enc : '',
    n8n_retention_webhook_url: typeof r.n8n_retention_webhook_url === 'string' ? r.n8n_retention_webhook_url : '',
    retention_auto_enabled: Boolean(r.retention_auto_enabled),
    min_referral_bill_inr: typeof r.min_referral_bill_inr === 'number' ? r.min_referral_bill_inr : 799,
    on_time_bonus_enabled: Boolean(r.on_time_bonus_enabled),
    on_time_bonus_text: typeof r.on_time_bonus_text === 'string' ? r.on_time_bonus_text : 'Complimentary 10-Min Scalp Massage',
    gstin: typeof r.gstin === 'string' ? r.gstin : '',
    max_receptionist_discount_inr: typeof r.max_receptionist_discount_inr === 'number' ? r.max_receptionist_discount_inr : 150,
    upi_id: typeof r.upi_id === 'string' ? r.upi_id : '',
    upi_payee_name: typeof r.upi_payee_name === 'string' ? r.upi_payee_name : '',
  };
}

/**
 * Strips server/admin secrets, private owner numbers, and PINs before serializing Salon into public `/` HTML/RSC props.
 */
export function sanitizePublicSalon(salon: Salon): Salon {
  return {
    ...salon,
    pinelabs_client_secret_enc: undefined,
    pinelabs_webhook_secret_enc: undefined,
    whatsapp_access_token_enc: undefined,
    owner_whatsapp: undefined,
    owner_phone: undefined,
    owner_pin: undefined,
    branch_pin: undefined,
    owner_master_pin: undefined,
    receptionist_pin: undefined,
  };
}
