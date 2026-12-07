export type StaffTier = 'New Joiner' | 'Intermediate' | 'Senior Expert';

export type StaffDutyStatus =
  | 'full_present'
  | 'first_half_present'
  | 'second_half_present'
  | 'full_holiday';

export type PlanTier = 'Autopilot Growth Partner' | 'Brand Empire Partner';

export type ArchitectSkin =
  | 'editorial_vogue'
  | 'warm_atelier'
  | 'botanical_organic'
  | 'architectural_noir'
  | 'royal_bridal';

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
  tenant_uuid?: string;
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
  launch_mode?: 'demo' | 'production';
  custom_domain?: string;
  ssl_status?: 'Active' | 'Pending' | 'Custom';
  shade_palette?: string;
  architect_skin?: ArchitectSkin;
  pinelabs_enabled?: boolean;
  pinelabs_payment_mode?: 'pay_at_salon' | 'booking_advance' | 'full_prepayment';
  pinelabs_advance_type?: 'flat' | 'percent';
  pinelabs_advance_amount?: number;
  pinelabs_fee_rule?: 'absorb' | 'convenience_fee';
  pinelabs_merchant_id?: string;
  pinelabs_client_id?: string;
  pinelabs_client_secret_enc?: string;
  pinelabs_webhook_secret_enc?: string;
  receptionist_pin?: string;
  packages_json?: SalonPackage[];
  lookbook_json?: LookbookItem[];
  audit_logs_json?: CashAuditEntry[];
  staff_salary_json?: StaffSalarySettlement[];
  consent_waivers_json?: ConsentWaiverRecord[];
  wallet_balances_json?: CustomerWallet[];
  owner_whatsapp?: string;
  branch_manager_whatsapp?: string;
  branch_email?: string;
  google_maps_url?: string;
  hide_stock_lookbook?: boolean;
  normal_chair_image_url?: string;
  vip_chair_image_url?: string;
  branches_json?: Record<string, unknown>[];
  storefront_mode?: 'editorial_2d' | 'spatial_3d';
  interior_photo_url?: string;
  member_discount_percent?: number;
  gst_percent?: number;
  logo_is_dark_ink?: boolean;
  pwa_icon_url?: string;
  whatsapp_business_number?: string;
  whatsapp_phone_number_id?: string;
  whatsapp_access_token_enc?: string;
  n8n_retention_webhook_url?: string;
  retention_auto_enabled?: boolean;
  min_referral_bill_inr?: number;
  on_time_bonus_enabled?: boolean;
  on_time_bonus_text?: string;
  gstin?: string;
  max_receptionist_discount_inr?: number;
  upi_id?: string;
  upi_payee_name?: string;
}

export interface SalonPackage {
  id: string;
  title: string;
  description: string;
  sessions_count: number;
  price: number;
  valid_days: number;
  category: string;
}

export interface CustomerWallet {
  id: string;
  salon_id: string;
  customer_phone: string;
  customer_name: string;
  package_id: string;
  package_title: string;
  sessions_remaining: number;
  total_sessions: number;
  purchased_at: string;
  expires_at: string;
}

export interface LookbookItem {
  id: string;
  title: string;
  category: string;
  before_image_url: string;
  after_image_url: string;
  stylist_name: string;
  service_id?: string;
  price_label: string;
}

export interface CashAuditEntry {
  id: string;
  salon_id: string;
  timestamp: string;
  actor_role: 'master' | 'branch' | 'receptionist';
  action_type: 'discount' | 'price_override' | 'void_session' | 'salary_settled' | 'pinelabs_config';
  details: string;
  amount_delta?: number;
}

export interface StaffSalarySettlement {
  id: string;
  salon_id: string;
  staff_id: string;
  staff_name: string;
  month_label: string;
  base_salary: number;
  leave_deductions: number;
  incentive_amount: number;
  net_paid: number;
  revenue_generated: number;
  services_count: number;
  payment_method: 'Cash' | 'Bank Transfer';
  settled_at: string;
}

export interface ConsentWaiverRecord {
  id: string;
  salon_id: string;
  customer_name: string;
  customer_phone: string;
  service_names: string[];
  allergies_noted: string;
  patch_test_agreed: boolean;
  signed_at: string;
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
  pay_model?: 'salary' | 'salary_plus_incentive';
  salary_amount?: number;
  base_salary_monthly?: number;
  pay_cycle?: 'Monthly' | 'Weekly';
  payout_day?: string;
  incentive_percent?: number;
  leave_deduction_per_day?: number;
}

export type ServiceCategory =
  | 'Haircuts & Styling'
  | 'Facials & Skin'
  | 'Hair Spa & Keratin'
  | 'Bridal & Grooming'
  | 'Massage'
  | string;

export interface Service {
  id: string;
  salon_id: string;
  category: ServiceCategory;
  sub_category?: string;
  section?: 'WOMEN' | 'MEN' | 'UNISEX';
  name: string;
  description: string;
  duration_minutes: number;
  price: number | null;
  pricing_type?: 'fixed' | 'variable';
  price_label?: string;
  is_consultation?: boolean;
  notes?: string;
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
  payment_status?: 'unpaid' | 'advance_paid' | 'paid_full' | 'pay_at_salon' | 'pending_at_salon' | 'verified_paid';
  payment_method?: 'pay_online' | 'pay_at_salon';
  payment_gateway?: 'pinelabs' | 'cash' | 'upi_desk';
  pine_order_id?: string;
  pine_payment_id?: string;
  transaction_id?: string;
  amount_paid_online?: number;
  consent_signed?: boolean;
  consent_signed_at?: string;
  discount_amount?: number;
  promo_code_applied?: string;
  price_override_reason?: string;
  rescheduled_from?: string;
  rescheduled_at?: string;
  checkin_pin?: string;
  checkin_method?: 'google_lens' | 'in_app_scanner' | 'desk_code_pin' | 'reception_customer_pin' | 'mirror_qr';
  on_time_bonus_earned?: boolean;
  gross_service_total?: number;
  desk_discount_amount?: number;
  desk_discount_reason?: string;
  gst_amount?: number;
  cgst_amount?: number;
  sgst_amount?: number;
  customer_gstin?: string;
  payment_split?: Array<{ method: 'Cash' | 'UPI' | 'Card' | 'Shop UPI'; amount: number }>;
  invoice_locked?: boolean;
  invoice_number?: string;
  settled_at?: string;
  added_service_ids?: string[];
  service_prices?: number[];
  service_finished?: boolean;
  manual_discount_percent?: number;
  manual_discount_amount?: number;
  calculated_total?: number;
  final_billed_amount?: number;
  promo_loyalty_id?: string;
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
  last_treatment?: string;
  next_nudge_date?: string;
  nudge_status?: 'Scheduled' | 'Auto-Sent via WhatsApp Business ✓' | 'Delivered';
  last_nudged_at?: string;
  feedback_status?: 'loved_it' | 'needs_tweaking';
  feedback_note?: string;
  referral_code?: string;
  referred_by_code?: string;
  referral_bonus_unlocked?: boolean;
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
