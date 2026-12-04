-- ========================================================
-- WHITE-LABEL SALON BOOKING & MANAGEMENT - SUPABASE SCHEMA
-- ========================================================

-- 1. Enable UUID extension
create extension if not exists "uuid-ossp";

-- 2. Salons Table (Multi-tenant)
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
  hero_banner_url text,
  google_rating numeric(2,1) default 4.9,
  google_reviews_count integer default 100,
  total_chairs integer default 5,
  loyalty_target_visits integer default 5,
  loyalty_reward_text text default '1 Free Hair Spa or Classic Facial',
  opening_time text default '09:00',
  closing_time text default '21:00',
  slot_interval_minutes integer default 30,
  feature_flags jsonb default '{"enable_chairs": true, "enable_staff_tiers": true, "enable_inventory": true, "enable_loyalty": true, "enable_instagram": true}'::jsonb,
  created_at timestamptz default now()
);

-- 3. Staff Table with Tiers
create table if not exists public.staff (
  id text primary key,
  salon_id text references public.salons(id) on delete cascade,
  name text not null,
  role text not null,
  tier text check (tier in ('New Joiner', 'Intermediate', 'Senior Expert')),
  rating numeric(3,2) default 4.8,
  experience_years integer default 3,
  avatar_url text,
  specialties text[] default '{}',
  chair_number integer,
  tier_surcharge integer default 0,
  is_available boolean default true,
  created_at timestamptz default now()
);

-- 4. Services Table
create table if not exists public.services (
  id text primary key,
  salon_id text references public.salons(id) on delete cascade,
  category text not null,
  name text not null,
  description text,
  duration_minutes integer not null,
  price integer not null,
  image_url text,
  required_product_tags text[] default '{}',
  is_popular boolean default false,
  created_at timestamptz default now()
);

-- 5. Bookings Table
create table if not exists public.bookings (
  id text primary key,
  salon_id text references public.salons(id) on delete cascade,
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
  total_price integer not null,
  status text default 'confirmed' check (status in ('confirmed', 'in_chair', 'completed', 'cancelled')),
  created_at timestamptz default now()
);

-- 6. Loyalty Records Table
create table if not exists public.loyalty_records (
  id text primary key,
  salon_id text references public.salons(id) on delete cascade,
  customer_phone text not null,
  customer_name text not null,
  total_visits integer default 1,
  last_visit_date date default current_date,
  rewards_claimed integer default 0,
  created_at timestamptz default now(),
  unique (salon_id, customer_phone)
);

-- 7. Instagram Reels Table
create table if not exists public.instagram_reels (
  id text primary key,
  salon_id text references public.salons(id) on delete cascade,
  title text not null,
  thumbnail_url text,
  video_url text,
  views_count text,
  likes_count text,
  stylist_name text,
  service_tag text,
  created_at timestamptz default now()
);

-- Row Level Security (RLS)
alter table public.salons enable row level security;
alter table public.staff enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.loyalty_records enable row level security;
alter table public.instagram_reels enable row level security;

-- Public read policies for demo & customer booking
create policy "Public read salons" on public.salons for select using (true);
create policy "Public read staff" on public.staff for select using (true);
create policy "Public read services" on public.services for select using (true);
create policy "Public read & insert bookings" on public.bookings for all using (true);
create policy "Public read & insert loyalty" on public.loyalty_records for all using (true);
create policy "Public read instagram_reels" on public.instagram_reels for select using (true);

-- Migration: Add newer columns to existing salons table safely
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
alter table public.salons add column if not exists country_code text default 'IN';
alter table public.salons add column if not exists currency_code text default 'INR';
alter table public.salons add column if not exists currency_symbol text default '₹';
alter table public.salons add column if not exists calling_code text default '91';
alter table public.salons add column if not exists timezone text default 'Asia/Kolkata';
alter table public.salons add column if not exists tax_label text default 'Includes GST';
alter table public.salons add column if not exists min_loyalty_bill_inr integer default 300;
alter table public.salons add column if not exists services_json jsonb;
alter table public.salons add column if not exists inventory_json jsonb;
alter table public.salons add column if not exists staff_json jsonb;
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
