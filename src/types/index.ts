export type StaffTier = 'New Joiner' | 'Intermediate' | 'Senior Expert';

export type StaffDutyStatus =
  | 'full_present'
  | 'first_half_present'
  | 'second_half_present'
  | 'full_holiday';

export type PlanTier = 'Silver' | 'Gold' | 'Platinum';

export type PlanBilling = 'Monthly' | 'Quarterly' | 'Yearly';

export interface SalonFeatureFlags {
  enable_chairs: boolean;
  enable_staff_tiers: boolean;
  enable_inventory: boolean;
  enable_loyalty: boolean;
  enable_instagram: boolean;
  enable_ai_advisor?: boolean;
}

export interface Salon {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  city: string;
  address: string;
  phone: string;
  whatsapp_number: string;
  primary_color: string;
  secondary_color: string;
  logo_url: string;
  logo_blend_white?: boolean;
  hero_banner_url: string;
  google_rating: number;
  google_reviews_count: number;
  total_chairs: number;
  normal_chairs_count?: number;
  vip_chairs_count?: number;
  vip_chair_label?: string;
  vip_chair_surcharge?: number;
  country_code?: 'IN' | 'AE' | 'GB' | 'US' | 'AU';
  currency_code?: string;
  currency_symbol?: string;
  calling_code?: string;
  timezone?: string;
  tax_label?: string;
  loyalty_target_visits: number;
  loyalty_reward_text: string;
  min_loyalty_bill_inr?: number;
  opening_time: string;
  closing_time: string;
  half_day_cutoff?: string;
  weekly_off_day?: string;
  bookings_paused?: boolean;
  pause_reason?: string;
  slot_interval_minutes: number;
  domain?: string;
  plan_tier?: PlanTier;
  plan_billing?: PlanBilling;
  plan_amount?: number;
  subscription_expires_at?: string;
  grace_buffer_days?: number;
  agency_whatsapp?: string;
  owner_phone?: string;
  owner_pin?: string;
  brand_id?: string;
  parent_slug?: string;
  branch_number?: number;
  branch_label?: string;
  branch_pin?: string;
  owner_master_pin?: string;
  renewal_date?: string;
  meta_title?: string;
  meta_description?: string;
  google_review_url?: string;
  privacy_mask_phones?: boolean;
  agency_attribution?: string;
  feature_flags: SalonFeatureFlags;
  services_json?: Service[];
  inventory_json?: ProductInventory[];
  staff_json?: Staff[];
}

export interface Staff {
  id: string;
  salon_id: string;
  name: string;
  role: string;
  tier: StaffTier;
  rating: number;
  experience_years: number;
  avatar_url: string;
  specialties: string[];
  chair_number?: number;
  tier_surcharge: number;
  is_available: boolean;
  duty_status?: StaffDutyStatus;
  half_day_cutoff?: string;
  holiday_note?: string;
  employment_status?: 'active' | 'left';
  joined_date?: string;
  phone?: string;
}

export type ServiceCategory =
  | 'Haircuts & Styling'
  | 'Facials & Skin'
  | 'Hair Spa & Keratin'
  | 'Bridal & Grooming'
  | 'Massage';

export interface Service {
  id: string;
  salon_id: string;
  category: ServiceCategory;
  name: string;
  description: string;
  duration_minutes: number;
  price: number;
  image_url: string;
  required_product_tags: string[];
  linked_product_id?: string;
  is_popular?: boolean;
  is_hidden?: boolean;
}

export type BookingStatus = 'confirmed' | 'in_chair' | 'completed' | 'cancelled';

export interface Booking {
  id: string;
  salon_id: string;
  customer_name: string;
  customer_phone: string;
  service_ids: string[];
  service_names: string[];
  staff_id?: string;
  staff_name?: string;
  staff_tier?: StaffTier;
  booking_date: string;
  booking_time: string;
  duration_minutes: number;
  chair_number: number;
  chair_tier?: 'normal' | 'vip';
  chair_label?: string;
  total_price: number;
  status: BookingStatus;
  arrival_verified?: boolean;
  device_id?: string;
  fraud_flag?: string;
  started_at?: string;
  timer_end_at?: string;
  arrived_at?: string;
  completed_at?: string;
  is_walkin?: boolean;
  created_at: string;
}

export interface LoyaltyAuditEntry {
  date: string;
  amount: number;
  booking_id: string;
}

export interface LoyaltyRecord {
  id: string;
  salon_id: string;
  customer_phone: string;
  customer_name: string;
  total_visits: number;
  total_spend: number;
  last_visit_date: string;
  last_qualifying_visit_at?: string;
  rewards_claimed: number;
  coupon_code?: string;
  coupon_token?: string;
  coupon_expires_at?: string;
  coupon_redeemed?: boolean;
  coupon_redeemed_at?: string;
  qualifying_visits_audit?: LoyaltyAuditEntry[];
  fraud_flag?: string;
}

export interface ProductInventory {
  id: string;
  salon_id: string;
  name: string;
  brand: string;
  category: string;
  stock_units: number;
  max_units: number;
  low_stock_threshold: number;
  unit_cost_inr: number;
  supplier_name?: string;
  supplier_whatsapp: string;
  linked_service_ids: string[];
  is_hidden?: boolean;
}

export interface AutopilotLog {
  id: string;
  salon_id: string;
  timestamp: string;
  message: string;
  type: 'completion' | 'stock' | 'loyalty' | 'coupon' | 'walkin' | 'fraud' | 'security';
  chair_number?: number;
}

export interface SuperAdminConfig {
  super_admin_phone: string;
  super_admin_pin: string;
}

export interface TimeSlot {
  time: string;
  displayTime: string;
  availableChairs: number;
  totalChairs: number;
  isFull: boolean;
}

export interface InstagramReel {
  id: string;
  salon_id: string;
  title: string;
  thumbnail_url: string;
  video_url: string;
  views_count: string;
  likes_count: string;
  stylist_name: string;
  service_tag: string;
}
