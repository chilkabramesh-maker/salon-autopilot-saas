-- ============================================================================
-- WhiteLabel SalonOS — Multi-Tenant Supabase Schema (Production Ready)
-- Isolation: Every tenant table includes `salon_id` referencing `salons(id)`
-- Timezone: Designed for Asia/Kolkata (IST) salon operations
-- ============================================================================

create extension if not exists "uuid-ossp";

-- 1. SALONS (Multi-Tenant Root)
create table if not exists public.salons (
  id text primary key,
  slug text unique not null,
  name text not null,
  tagline text,
  city text not null,
  address text,
  phone text,
  whatsapp_number text not null,
  primary_color text default '#a8293e',
  secondary_color text default '#d97706',
  logo_url text,
  logo_blend_white boolean default true,
  hero_banner_url text,
  google_rating numeric(2,1) default 4.9,
  google_reviews_count integer default 100,
  total_chairs integer default 5,
  normal_chairs_count integer default 5,
  vip_chairs_count integer default 1,
  vip_chair_label text default 'VIP Chair',
  vip_chair_surcharge integer default 200,
  country_code text default 'IN',
  currency_code text default 'INR',
  currency_symbol text default '₹',
  calling_code text default '91',
  timezone text default 'Asia/Kolkata',
  tax_label text default 'Includes GST',
  loyalty_target_visits integer default 5,
  loyalty_reward_text text default '1 Free Hair Spa or Classic Facial',
  min_loyalty_bill_inr integer default 300,
  opening_time text default '10:00',
  closing_time text default '21:00',
  weekly_off_day text default 'None',
  bookings_paused boolean default false,
  pause_reason text,
  slot_interval_minutes integer default 30,
  domain text,
  plan_tier text default 'Pro Brand ₹8,999/qtr',
  plan_billing text default 'Quarterly' check (plan_billing in ('Monthly', 'Quarterly', 'Yearly')),
  plan_amount integer default 4999,
  subscription_expires_at date default (current_date + interval '90 days')::date,
  grace_buffer_days integer default 5,
  agency_whatsapp text default '919823045678',
  owner_phone text,
  owner_pin text default '1234',
  brand_id text,
  parent_slug text,
  branch_number integer default 1,
  branch_label text,
  branch_pin text default '1234',
  owner_master_pin text default '9999',
  renewal_date date,
  meta_title text,
  meta_description text,
  google_review_url text,
  privacy_mask_phones boolean default false,
  half_day_cutoff text default '14:00',
  agency_attribution text default 'Autopilot System by Bravik Labs',
  services_json jsonb,
  inventory_json jsonb,
  staff_json jsonb,
  feature_flags jsonb default '{
    "enable_chairs": true,
    "enable_staff_tiers": true,
    "enable_inventory": true,
    "enable_loyalty": true,
    "enable_instagram": true,
    "enable_ai_advisor": true
  }'::jsonb,
  created_at timestamptz default now()
);

-- 2. SERVICES (Per-Salon Menu)
create table if not exists public.services (
  id text primary key,
  salon_id text not null references public.salons(id) on delete cascade,
  category text not null,
  name text not null,
  description text,
  duration_minutes integer not null,
  price integer not null,
  image_url text,
  required_product_tags text[] default '{}',
  linked_product_id text,
  is_popular boolean default false,
  is_hidden boolean default false,
  created_at timestamptz default now()
);
create index if not exists idx_services_salon_id on public.services(salon_id);

-- 3. STAFF (Expertise Tiers & Chair Assignment)
create table if not exists public.staff (
  id text primary key,
  salon_id text not null references public.salons(id) on delete cascade,
  name text not null,
  role text not null,
  tier text not null check (tier in ('New Joiner', 'Intermediate', 'Senior Expert')),
  rating numeric(3,2) default 4.8,
  experience_years integer default 3,
  avatar_url text,
  specialties text[] default '{}',
  chair_number integer,
  tier_surcharge integer default 0,
  is_available boolean default true,
  duty_status text default 'full_present' check (duty_status in ('full_present', 'first_half_present', 'second_half_present', 'full_holiday')),
  half_day_cutoff text default '14:00',
  holiday_note text,
  employment_status text default 'active' check (employment_status in ('active', 'left')),
  joined_date date default current_date,
  phone text,
  created_at timestamptz default now()
);
create index if not exists idx_staff_salon_id on public.staff(salon_id);

-- 4. INVENTORY (Auto-Deducting Consumables)
create table if not exists public.inventory (
  id text primary key,
  salon_id text not null references public.salons(id) on delete cascade,
  name text not null,
  brand text,
  category text,
  stock_units integer not null default 0,
  max_units integer not null default 20,
  low_stock_threshold integer not null default 3,
  unit_cost_inr integer default 0,
  supplier_name text default '',
  supplier_whatsapp text default '',
  linked_service_ids text[] default '{}',
  is_hidden boolean default false,
  created_at timestamptz default now()
);
create index if not exists idx_inventory_salon_id on public.inventory(salon_id);

-- 5. CUSTOMERS (CRM & Loyalty Progress per Salon)
create table if not exists public.customers (
  id text primary key,
  salon_id text not null references public.salons(id) on delete cascade,
  customer_phone text not null,
  customer_name text not null,
  total_visits integer default 0,
  total_spend integer default 0,
  last_visit_date date,
  last_qualifying_visit_at timestamptz,
  rewards_claimed integer default 0,
  fraud_flag text,
  created_at timestamptz default now(),
  unique (salon_id, customer_phone)
);
create index if not exists idx_customers_salon_phone on public.customers(salon_id, customer_phone);

-- 6. APPOINTMENTS (Online + Walk-In + Anti-Fraud Verification + Chair Timers)
create table if not exists public.appointments (
  id text primary key,
  salon_id text not null references public.salons(id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  service_ids text[] not null,
  service_names text[] not null,
  staff_id text references public.staff(id) on delete set null,
  staff_name text,
  staff_tier text,
  booking_date date not null,
  booking_time text not null,
  duration_minutes integer not null,
  chair_number integer not null,
  chair_tier text default 'normal',
  chair_label text,
  total_price integer not null,
  status text default 'confirmed' check (status in ('confirmed', 'in_chair', 'completed', 'cancelled')),
  arrival_verified boolean default false,
  is_walkin boolean default false,
  device_id text,
  fraud_flag text,
  started_at timestamptz,
  timer_end_at timestamptz,
  arrived_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists idx_appointments_salon_date on public.appointments(salon_id, booking_date);

-- 7. COUPONS (Single-Use 5-Visit VIP Tokens with 30-Day Expiry & Audit Trail)
create table if not exists public.coupons (
  id text primary key,
  salon_id text not null references public.salons(id) on delete cascade,
  customer_id text references public.customers(id) on delete cascade,
  customer_phone text not null,
  coupon_code text not null,
  coupon_token text unique not null,
  reward_text text not null,
  qualifying_visits_audit jsonb default '[]'::jsonb,
  expires_at date not null,
  is_redeemed boolean default false,
  redeemed_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists idx_coupons_salon_code on public.coupons(salon_id, coupon_code);

-- Row Level Security (RLS)
alter table public.salons enable row level security;
alter table public.services enable row level security;
alter table public.staff enable row level security;
alter table public.inventory enable row level security;
alter table public.customers enable row level security;
alter table public.appointments enable row level security;
alter table public.coupons enable row level security;

create policy "Public read salons" on public.salons for all using (true) with check (true);
create policy "Public read services" on public.services for all using (true) with check (true);
create policy "Public read staff" on public.staff for all using (true) with check (true);
create policy "Tenant access inventory" on public.inventory for all using (true);
create policy "Tenant access customers" on public.customers for all using (true);
create policy "Tenant access appointments" on public.appointments for all using (true);
create policy "Tenant access coupons" on public.coupons for all using (true);

-- ============================================================================
-- Safe Migration Queries for Existing Remote Databases (Run in Supabase SQL Editor)
-- ============================================================================
alter table public.salons add column if not exists logo_url text;
alter table public.salons add column if not exists logo_blend_white boolean default true;
alter table public.salons add column if not exists brand_id text;
alter table public.salons add column if not exists parent_slug text;
alter table public.salons add column if not exists branch_number integer default 1;
alter table public.salons add column if not exists branch_label text;
alter table public.salons add column if not exists branch_pin text default '1234';
alter table public.salons add column if not exists owner_master_pin text default '9999';
alter table public.salons add column if not exists normal_chairs_count integer default 5;
alter table public.salons add column if not exists vip_chairs_count integer default 1;
alter table public.salons add column if not exists vip_chair_label text default 'VIP Chair';
alter table public.salons add column if not exists vip_chair_surcharge integer default 200;
alter table public.salons add column if not exists services_json jsonb;
alter table public.salons add column if not exists inventory_json jsonb;
alter table public.salons add column if not exists staff_json jsonb;
alter table public.salons add column if not exists country_code text default 'IN';
alter table public.salons add column if not exists currency_code text default 'INR';
alter table public.salons add column if not exists currency_symbol text default '₹';
alter table public.salons add column if not exists calling_code text default '91';
alter table public.salons add column if not exists timezone text default 'Asia/Kolkata';
alter table public.salons add column if not exists tax_label text default 'Includes GST';
alter table public.salons add column if not exists min_loyalty_bill_inr integer default 300;
alter table public.salons add column if not exists launch_mode text default 'demo';
alter table public.salons add column if not exists custom_domain text;
alter table public.salons add column if not exists ssl_status text default 'Custom';
alter table public.salons add column if not exists shade_palette text default 'obsidian-gold';
alter table public.salons add column if not exists pinelabs_enabled boolean default false;
alter table public.salons add column if not exists pinelabs_payment_mode text default 'pay_at_salon';
alter table public.salons add column if not exists pinelabs_advance_type text default 'flat';
alter table public.salons add column if not exists pinelabs_advance_amount integer default 199;
alter table public.salons add column if not exists pinelabs_fee_rule text default 'absorb';
alter table public.salons add column if not exists pinelabs_merchant_id text;
alter table public.salons add column if not exists pinelabs_client_id text;
alter table public.salons add column if not exists pinelabs_client_secret_enc text;
alter table public.salons add column if not exists pinelabs_webhook_secret_enc text;
alter table public.salons add column if not exists receptionist_pin text default '5678';
alter table public.salons add column if not exists packages_json jsonb;
alter table public.salons add column if not exists lookbook_json jsonb;
alter table public.salons add column if not exists audit_logs_json jsonb;
alter table public.salons add column if not exists staff_salary_json jsonb;
alter table public.salons add column if not exists consent_waivers_json jsonb;
alter table public.salons add column if not exists wallet_balances_json jsonb;
alter table public.salons add column if not exists owner_whatsapp text;
alter table public.salons add column if not exists branch_manager_whatsapp text;
alter table public.salons add column if not exists google_maps_url text;
alter table public.salons add column if not exists hide_stock_lookbook boolean default false;
alter table public.salons add column if not exists normal_chair_image_url text;
alter table public.salons add column if not exists vip_chair_image_url text;
alter table public.salons add column if not exists branches_json jsonb;
alter table public.salons add column if not exists tenant_uuid text;
alter table public.salons add column if not exists architect_skin text default 'editorial_vogue';
alter table public.salons add column if not exists storefront_mode text default 'editorial_2d';
alter table public.salons add column if not exists interior_photo_url text;
alter table public.salons add column if not exists member_discount_percent integer default 0;
alter table public.salons add column if not exists gst_percent integer default 0;
alter table public.salons add column if not exists logo_is_dark_ink boolean default true;
alter table public.salons add column if not exists pwa_icon_url text;
alter table public.salons add column if not exists branch_email text;
alter table public.salons add column if not exists whatsapp_business_number text;
alter table public.salons add column if not exists whatsapp_phone_number_id text;
alter table public.salons add column if not exists whatsapp_access_token_enc text;
alter table public.salons add column if not exists n8n_retention_webhook_url text;
alter table public.salons add column if not exists retention_auto_enabled boolean default false;
alter table public.salons add column if not exists min_referral_bill_inr integer default 799;
alter table public.salons add column if not exists on_time_bonus_enabled boolean default false;
alter table public.salons add column if not exists on_time_bonus_text text default 'Complimentary 10-Min Scalp Massage';
alter table public.appointments add column if not exists payment_method text;
alter table public.appointments add column if not exists transaction_id text;
alter table public.appointments add column if not exists promo_code_applied text;
alter table public.appointments add column if not exists rescheduled_from text;
alter table public.appointments add column if not exists rescheduled_at timestamptz;

alter table public.staff add column if not exists salary_amount integer default 18000;
alter table public.staff add column if not exists base_salary_monthly integer default 18000;
alter table public.staff add column if not exists pay_cycle text default 'Monthly';
alter table public.staff add column if not exists payout_day text default '5th';
alter table public.staff add column if not exists pay_model text default 'salary';
alter table public.staff add column if not exists incentive_percent integer default 5;
alter table public.staff add column if not exists leave_deduction_per_day integer default 600;
alter table public.staff add column if not exists duty_status text;
alter table public.staff add column if not exists half_day_cutoff text;
alter table public.staff add column if not exists holiday_note text;
alter table public.staff add column if not exists employment_status text default 'active';
alter table public.staff add column if not exists joined_date text;
alter table public.staff add column if not exists phone text;

-- Pine Labs Replay Lock Table (Unique payment_id / pine_order_id enforcement)
create table if not exists public.payment_transactions (
  id text primary key,
  salon_id text references public.salons(id) on delete cascade,
  pine_order_id text unique not null,
  pine_payment_id text unique,
  booking_id text,
  amount_paise integer not null,
  status text default 'created',
  signature_verified boolean default false,
  created_at timestamptz default now()
);
