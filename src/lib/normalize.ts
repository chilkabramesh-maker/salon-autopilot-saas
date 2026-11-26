import { Salon, SalonFeatureFlags, PlanTier, PlanBilling } from '@/types';
import { getISTDateString } from './utils';

export const PLAN_CATALOG: Record<
  PlanTier,
  {
    tier: PlanTier;
    badgeLabel: string;
    branchLimit: string;
    prices: Record<PlanBilling, number>;
    features: SalonFeatureFlags;
  }
> = {
  Silver: {
    tier: 'Silver',
    badgeLabel: 'SILVER • 1 Salon',
    branchLimit: '1 Salon Branch',
    prices: { Monthly: 1999, Quarterly: 5499, Yearly: 17999 },
    features: {
      enable_chairs: true,
      enable_staff_tiers: true,
      enable_loyalty: true,
      enable_inventory: false,
      enable_ai_advisor: false,
      enable_instagram: false,
    },
  },
  Gold: {
    tier: 'Gold',
    badgeLabel: 'GOLD • Up to 2 Salons',
    branchLimit: 'Up to 2 Salon Branches',
    prices: { Monthly: 3299, Quarterly: 8999, Yearly: 28999 },
    features: {
      enable_chairs: true,
      enable_staff_tiers: true,
      enable_loyalty: true,
      enable_inventory: true,
      enable_ai_advisor: true,
      enable_instagram: false,
    },
  },
  Platinum: {
    tier: 'Platinum',
    badgeLabel: 'PLATINUM • 3+ Salons',
    branchLimit: '3+ Salon Branches',
    prices: { Monthly: 4999, Quarterly: 12999, Yearly: 40000 },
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

export const TIER_MAX_BRANCHES: Record<PlanTier, number | null> = {
  Silver: 1,
  Gold: 2,
  Platinum: null,
};

export function migratePlanTier(raw?: string | null): PlanTier {
  if (!raw) return 'Platinum';
  const lower = raw.toLowerCase();
  if (lower.startsWith('silver') || lower.startsWith('starter')) return 'Silver';
  if (lower.startsWith('gold') || lower.startsWith('growth')) return 'Gold';
  if (lower.startsWith('platinum') || lower.startsWith('pro brand')) return 'Platinum';
  return 'Platinum';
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
  if (!phone) return '9823045678';
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return '9823045678';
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

  return {
    id: r.id || 'salon-aura-solapur',
    slug: r.slug || 'aura',
    name: r.name || 'Aura Unisex Salon & Spa',
    tagline: r.tagline || 'Luxury Hair, Skin & Wellness Experience',
    city: r.city || 'Solapur',
    address: r.address || 'Main Road, City Center',
    phone: r.phone || `+91 ${waDigits.slice(0, 5)} ${waDigits.slice(5)}`,
    whatsapp_number: r.whatsapp_number || `91${waDigits}`,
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
    total_chairs: typeof r.total_chairs === 'number' && r.total_chairs > 0 ? r.total_chairs : 5,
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
    plan_billing: r.plan_billing || 'Quarterly',
    plan_amount: typeof r.plan_amount === 'number' ? r.plan_amount : 4999,
    subscription_expires_at: validExpiry,
    grace_buffer_days: typeof r.grace_buffer_days === 'number' ? r.grace_buffer_days : 5,
    agency_whatsapp: r.agency_whatsapp || '919823045678',
    renewal_date: r.renewal_date || validExpiry,
    meta_title: r.meta_title || `${r.name || 'Salon'} | ${r.city || 'India'}`,
    meta_description: r.meta_description || r.tagline || 'Luxury Hair, Skin & Wellness Experience',
    google_review_url: r.google_review_url || '',
    privacy_mask_phones: Boolean(r.privacy_mask_phones),
    agency_attribution: r.agency_attribution || 'Autopilot System by Bravik Labs',
    feature_flags: flags,
  };
}
