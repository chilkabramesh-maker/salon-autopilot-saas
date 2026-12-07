import { 
  Salon, 
  Staff, 
  Service, 
  Booking, 
  LoyaltyRecord, 
  InstagramReel, 
  TimeSlot, 
  BookingStatus,
  SalonFeatureFlags,
  ProductInventory,
  AutopilotLog,
  PlanBilling,
  PlanTier,
  SuperAdminConfig,
  StaffDutyStatus,
  CashAuditEntry,
  StaffSalarySettlement,
  ConsentWaiverRecord,
  CustomerWallet,
  ArchitectSkin
} from '@/types';
import { mockStore } from './mockStore';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { normalizeSalon } from './normalize';

export interface PitchQueryParams {
  name?: string;
  city?: string;
  chairs?: number;
  color?: string;
  wa?: string;
  bmwa?: string;
  maps?: string;
  logo?: string;
}

export async function getSalonData(
  slugOrId?: string,
  fallbackParams?: PitchQueryParams
): Promise<Salon> {
  if (isSupabaseConfigured && supabase && slugOrId) {
    try {
      const { data, error } = await supabase
        .from('salons')
        .select('*')
        .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
        .maybeSingle();
      if (!error && data) {
        return mockStore.upsertLocalSalon(data as Salon);
      }
    } catch {
      // fallback to local mockStore
    }
  }
  return mockStore.getSalonBySlug(slugOrId, fallbackParams);
}

export async function getSalonDataStrict(
  slugOrId?: string,
  fallbackParams?: PitchQueryParams
): Promise<{ salon: Salon | null; inactive: boolean }> {
  const norm = slugOrId?.toLowerCase();

  // 1. Check Supabase FIRST if configured: Cloud source of truth overrides URL query params & local stale caches
  if (isSupabaseConfigured && supabase && slugOrId) {
    try {
      const { data, error } = await supabase
        .from('salons')
        .select('*')
        .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
        .maybeSingle();
      if (!error && data) {
        mockStore.clearDeletedTombstone(slugOrId);
        return { salon: mockStore.upsertLocalSalon(data as Salon), inactive: false };
      }
    } catch {
      // fallback to local mockStore check
    }
  }

  // 2. Check local mockStore: if active salon exists with this slug or id, it is alive!
  if (norm) {
    const localSalon = mockStore.getSalons().find(
      (s) => s.slug.toLowerCase() === norm || s.id.toLowerCase() === norm
    );
    if (localSalon) {
      mockStore.clearDeletedTombstone(norm);
      return { salon: localSalon, inactive: false };
    }
  }

  // 3. If tombstone exists or salon missing without fallback params, it's inactive
  if (slugOrId && mockStore.isSalonDeletedOrMissing(slugOrId, Boolean(fallbackParams?.name))) {
    return { salon: null, inactive: true };
  }

  return { salon: mockStore.getSalonBySlug(slugOrId, fallbackParams), inactive: false };
}

export interface CloudSyncStatus {
  ok: boolean;
  message: string;
}

let lastCloudSyncStatus: CloudSyncStatus = isSupabaseConfigured
  ? { ok: true, message: 'Cloud Synced to Supabase ✓' }
  : { ok: false, message: 'Saved to Local Vault (Supabase keys not configured)' };

export function getCloudSyncStatus(): CloudSyncStatus {
  return lastCloudSyncStatus;
}

export async function getAllSalons(): Promise<Salon[]> {
  const localSalons = mockStore.getSalons();
  // Any salon physically in localSalons is alive; clear any conflicting tombstone
  localSalons.forEach((s) => {
    mockStore.clearDeletedTombstone(s.slug);
    mockStore.clearDeletedTombstone(s.id);
  });
  const deletedSlugs = mockStore.getDeletedSlugs().map((s) => s.toLowerCase());

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('salons')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) {
        const mergedMap = new Map<string, Salon>();
        localSalons.forEach((s) => mergedMap.set(s.slug, normalizeSalon(s)));
        (data as Salon[]).forEach((s) => {
          const norm = normalizeSalon(s);
          if (!deletedSlugs.includes(norm.slug.toLowerCase())) {
            mergedMap.set(norm.slug, norm);
          }
        });
        return Array.from(mergedMap.values());
      }
    } catch {
      // fallback
    }
  }
  return localSalons;
}

export async function getSuperAdminConfig(): Promise<SuperAdminConfig> {
  return mockStore.getSuperAdminConfig();
}

export async function updateSuperAdminConfig(updates: Partial<SuperAdminConfig>): Promise<SuperAdminConfig> {
  return mockStore.updateSuperAdminConfig(updates);
}

export async function getSuperAdminLogs(): Promise<AutopilotLog[]> {
  return mockStore.getSuperAdminLogs();
}

export async function resetSalonOwnerPin(salonId: string, newPin?: string): Promise<Salon> {
  const updated = mockStore.resetSalonOwnerPin(salonId, newPin);
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('salons').update({ owner_pin: updated.owner_pin }).eq('id', salonId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export function exportFullBackupJson(): string {
  return mockStore.exportFullBackupJson();
}

export function importFullBackupJson(jsonText: string): { ok: boolean; count: number; error?: string } {
  return mockStore.importFullBackupJson(jsonText);
}

const CORE_SUPABASE_SALON_COLUMNS: (keyof Salon)[] = [
  'id',
  'slug',
  'name',
  'tagline',
  'city',
  'address',
  'phone',
  'whatsapp_number',
  'primary_color',
  'secondary_color',
  'logo_url',
  'hero_banner_url',
  'google_rating',
  'google_reviews_count',
  'total_chairs',
  'loyalty_target_visits',
  'loyalty_reward_text',
  'opening_time',
  'closing_time',
  'slot_interval_minutes',
  'feature_flags',
];

export function toSupabaseSalonPayload(salon: Partial<Salon>, coreOnly = false): Record<string, unknown> {
  const norm = normalizeSalon(salon as Salon);
  if (coreOnly) {
    const payload: Record<string, unknown> = {};
    for (const key of CORE_SUPABASE_SALON_COLUMNS) {
      if ((norm as unknown as Record<string, unknown>)[key] !== undefined) {
        payload[key] = (norm as unknown as Record<string, unknown>)[key];
      }
    }
    return payload;
  }
  const {
    gstin: _gstin,
    max_receptionist_discount_inr: _maxDisc,
    upi_id: _upiId,
    upi_payee_name: _upiPn,
    ...rest
  } = norm;
  return rest;
}

async function syncSalonToSupabase(salon: Salon): Promise<CloudSyncStatus> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Saved to Local Vault (Supabase keys not configured)' };
  }
  try {
    const fullPayload = toSupabaseSalonPayload(salon, false);
    const { error: fullError } = await supabase.from('salons').upsert([fullPayload], { onConflict: 'slug' });
    if (!fullError) {
      return { ok: true, message: 'Cloud Synced to Supabase ✓' };
    }
    // Schema mismatch fallback (e.g. older Supabase table missing newer columns)
    const corePayload = toSupabaseSalonPayload(salon, true);
    const { error: coreError } = await supabase.from('salons').upsert([corePayload], { onConflict: 'slug' });
    if (!coreError) {
      return { ok: true, message: 'Cloud Synced to Supabase ✓' };
    }
    return { ok: false, message: `Cloud sync failed (${coreError.message}) — Saved locally` };
  } catch (err) {
    return {
      ok: false,
      message: `Cloud unreachable (${(err as Error)?.message || 'Network'}) — Saved to Local Vault`,
    };
  }
}

function toSupabaseServiceRow(s: Service) {
  return {
    id: s.id,
    salon_id: s.salon_id,
    category: s.category,
    name: s.name,
    description: s.description,
    duration_minutes: s.duration_minutes,
    price: s.price ?? 0,
    image_url: s.image_url,
    required_product_tags: s.required_product_tags || [],
    linked_product_id: s.linked_product_id || null,
    is_popular: Boolean(s.is_popular),
    is_hidden: Boolean(s.is_hidden),
  };
}

export async function createCustomSalon(input: {
  name: string;
  city: string;
  whatsapp_number: string;
  total_chairs: number;
  primary_color: string;
  logo_url?: string;
  plan_tier?: PlanTier;
  plan_billing?: PlanBilling;
  plan_amount?: number;
  feature_flags?: SalonFeatureFlags;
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
  min_loyalty_bill_inr?: number;
  secondary_color?: string;
  shade_palette?: string;
  launch_mode?: 'demo' | 'production';
  custom_domain?: string;
  subscription_expires_at?: string;
  pinelabs_enabled?: boolean;
  pinelabs_payment_mode?: 'pay_at_salon' | 'booking_advance' | 'full_prepayment';
  pinelabs_advance_type?: 'flat' | 'percent';
  pinelabs_advance_amount?: number;
  pinelabs_fee_rule?: 'absorb' | 'convenience_fee';
  pinelabs_merchant_id?: string;
  pinelabs_client_id?: string;
  upi_id?: string;
  upi_payee_name?: string;
  services_override?: Omit<Service, 'id' | 'salon_id'>[];
  inventory_override?: Omit<ProductInventory, 'id' | 'salon_id'>[];
  owner_whatsapp?: string;
  branch_manager_whatsapp?: string;
  google_maps_url?: string;
  normal_chair_image_url?: string;
  vip_chair_image_url?: string;
  hide_stock_lookbook?: boolean;
  storefront_mode?: 'editorial_2d' | 'spatial_3d';
  interior_photo_url?: string;
  member_discount_percent?: number;
  gst_percent?: number;
  logo_is_dark_ink?: boolean;
  pwa_icon_url?: string;
  tagline?: string;
  google_rating?: number;
  google_reviews_count?: number;
  receptionist_pin?: string;
  owner_master_pin?: string;
  opening_time?: string;
  closing_time?: string;
  weekly_off_day?: string;
  address?: string;
  branch_label?: string;
  branch_email?: string;
  branch_pin?: string;
  architect_skin?: ArchitectSkin;
}): Promise<Salon> {
  const created = mockStore.createCustomSalon(input);
  mockStore.clearDeletedTombstone(created.slug);
  mockStore.clearDeletedTombstone(created.id);
  if (created.brand_id) mockStore.clearDeletedTombstone(created.brand_id);

  if (isSupabaseConfigured && supabase) {
    const services = mockStore.getServices(created.id);
    const staff = mockStore.getStaff(created.id);
    const inv = mockStore.getInventory(created.id);
    created.services_json = services;
    created.staff_json = staff;
    created.inventory_json = inv;
    lastCloudSyncStatus = await syncSalonToSupabase(created);
    try {
      await Promise.all([
        supabase.from('services').upsert(services.map(toSupabaseServiceRow), { onConflict: 'id' }),
        supabase.from('staff').upsert(staff, { onConflict: 'id' }),
        supabase.from('inventory').upsert(inv, { onConflict: 'id' }),
      ]);
    } catch {
      // Services/Staff fallback gracefully
    }
  } else {
    lastCloudSyncStatus = { ok: false, message: 'Saved to Local Vault (Supabase keys not configured)' };
  }

  return created;
}

export async function updateSalonConfig(salonId: string, updates: Partial<Salon>): Promise<Salon> {
  const updated = mockStore.updateSalonConfig(salonId, updates);
  lastCloudSyncStatus = await syncSalonToSupabase(updated);
  return updated;
}

export async function syncBranchFull(input: {
  salonId: string;
  services?: Service[];
  inventory?: ProductInventory[];
  staff?: Staff[];
  updates?: Partial<Salon>;
}): Promise<CloudSyncStatus> {
  const currentSalon = mockStore.getSalons().find(
    (s) =>
      s.id === input.salonId ||
      s.slug === input.salonId ||
      s.id.toLowerCase() === input.salonId.toLowerCase() ||
      s.slug.toLowerCase() === input.salonId.toLowerCase()
  );
  if (!currentSalon) {
    return { ok: false, message: 'Salon not found in local store' };
  }

  if (input.services && input.services.length > 0) {
    mockStore.setServices(currentSalon.id, input.services);
  }
  if (input.inventory && input.inventory.length > 0) {
    mockStore.setInventory(currentSalon.id, input.inventory);
  }
  if (input.staff && input.staff.length > 0) {
    mockStore.setStaff(currentSalon.id, input.staff);
  }

  const srv = mockStore.getServices(currentSalon.id);
  const inv = mockStore.getInventory(currentSalon.id);
  const stf = mockStore.getStaff(currentSalon.id);

  const mergedUpdates: Partial<Salon> = {
    ...(input.updates || {}),
    services_json: srv,
    inventory_json: inv,
    staff_json: stf,
  };

  const updatedSalon = mockStore.updateSalonConfig(currentSalon.id, mergedUpdates);

  if (isSupabaseConfigured && supabase) {
    try {
      const syncStatus = await syncSalonToSupabase(updatedSalon);
      await Promise.allSettled([
        supabase.from('services').upsert(srv.map(toSupabaseServiceRow), { onConflict: 'id' }),
        supabase.from('inventory').upsert(inv, { onConflict: 'id' }),
        supabase.from('staff').upsert(stf, { onConflict: 'id' }),
      ]);
      lastCloudSyncStatus = syncStatus;
      return syncStatus;
    } catch (err) {
      const errStatus: CloudSyncStatus = {
        ok: false,
        message: `Cloud sync error (${(err as Error)?.message || 'Network'}) — Saved locally`,
      };
      lastCloudSyncStatus = errStatus;
      return errStatus;
    }
  } else {
    const localStatus: CloudSyncStatus = {
      ok: true,
      message: 'Saved to Local Vault (Supabase keys not configured)',
    };
    lastCloudSyncStatus = localStatus;
    return localStatus;
  }
}

export async function deleteSalonBrand(brandIdOrSalonId: string): Promise<{
  deletedIds: string[];
  deletedSlugs: string[];
  brandName: string;
}> {
  const res = mockStore.deleteBrandOrSalon(brandIdOrSalonId);
  if (res.deletedIds.length > 0 && isSupabaseConfigured && supabase) {
    try {
      await Promise.allSettled([
        supabase.from('appointments').delete().in('salon_id', res.deletedIds),
        supabase.from('bookings').delete().in('salon_id', res.deletedIds),
        supabase.from('services').delete().in('salon_id', res.deletedIds),
        supabase.from('staff').delete().in('salon_id', res.deletedIds),
        supabase.from('inventory').delete().in('salon_id', res.deletedIds),
        supabase.from('customers').delete().in('salon_id', res.deletedIds),
        supabase.from('loyalty_wallets').delete().in('salon_id', res.deletedIds),
        supabase.from('coupons').delete().in('salon_id', res.deletedIds),
        supabase.from('audit_logs').delete().in('salon_id', res.deletedIds),
      ]);
      await supabase.from('salons').delete().in('id', res.deletedIds);
      if (res.deletedSlugs && res.deletedSlugs.length > 0) {
        await supabase.from('salons').delete().in('slug', res.deletedSlugs);
      }
    } catch {
      // fallback
    }
  }
  return res;
}

export async function deleteSalonBranch(branchId: string): Promise<{
  deletedId: string;
  deletedSlug: string;
  branchLabel: string;
}> {
  const res = mockStore.deleteBranch(branchId);
  if (res.deletedId && isSupabaseConfigured && supabase) {
    try {
      await Promise.allSettled([
        supabase.from('appointments').delete().eq('salon_id', res.deletedId),
        supabase.from('bookings').delete().eq('salon_id', res.deletedId),
        supabase.from('services').delete().eq('salon_id', res.deletedId),
        supabase.from('staff').delete().eq('salon_id', res.deletedId),
        supabase.from('inventory').delete().eq('salon_id', res.deletedId),
        supabase.from('customers').delete().eq('salon_id', res.deletedId),
        supabase.from('loyalty_wallets').delete().eq('salon_id', res.deletedId),
        supabase.from('coupons').delete().eq('salon_id', res.deletedId),
        supabase.from('audit_logs').delete().eq('salon_id', res.deletedId),
      ]);
      await supabase.from('salons').delete().eq('id', res.deletedId);
      if (res.deletedSlug) {
        await supabase.from('salons').delete().eq('slug', res.deletedSlug);
      }
    } catch {
      // fallback
    }
  }
  return res;
}

export async function renewSalonSubscription(salonId: string, billingCycle?: PlanBilling): Promise<Salon> {
  const updated = mockStore.renewSalonSubscription(salonId, billingCycle);
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase
        .from('salons')
        .update({
          plan_billing: updated.plan_billing,
          subscription_expires_at: updated.subscription_expires_at,
          renewal_date: updated.renewal_date,
          bookings_paused: false,
        })
        .eq('id', salonId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function updateSalonReels(salonId: string, reels: InstagramReel[]): Promise<InstagramReel[]> {
  return mockStore.updateSalonReels(salonId, reels);
}

export async function getSalonStaff(salonId: string): Promise<Staff[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('staff')
        .select('*')
        .eq('salon_id', salonId)
        .order('tier_surcharge', { ascending: false });
      if (!error && data && data.length > 0) return data as Staff[];
    } catch {
      // fallback
    }
  }
  return mockStore.getStaff(salonId);
}

export async function getSalonServices(salonId: string, category?: string): Promise<Service[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      let query = supabase.from('services').select('*').eq('salon_id', salonId);
      if (category && category !== 'All') {
        query = query.eq('category', category);
      }
      const { data, error } = await query;
      if (!error && data && data.length > 0) return data as Service[];
    } catch {
      // fallback
    }
  }
  return mockStore.getServices(salonId, category);
}

export async function getTimeSlots(salonId: string, date: string): Promise<TimeSlot[]> {
  return mockStore.getTimeSlots(salonId, date);
}

export async function createNewBooking(
  bookingData: Omit<Booking, 'id' | 'created_at' | 'chair_number'> & { chair_number?: number }
): Promise<Booking> {
  const newBooking = mockStore.createBooking(bookingData);

  if (isSupabaseConfigured && supabase) {
    try {
      const {
        service_prices: _sp,
        gross_service_total: _gst,
        service_finished: _sf,
        manual_discount_percent: _mdp,
        manual_discount_amount: _mda,
        calculated_total: _ct,
        final_billed_amount: _fba,
        promo_loyalty_id: _pli,
        ...supabaseRow
      } = newBooking;
      await Promise.race([
        supabase.from('appointments').insert([supabaseRow]),
        new Promise((resolve) => setTimeout(resolve, 800)),
      ]);
    } catch (err) {
      console.warn('Supabase appointment sync warning:', err);
    }
  }

  return newBooking;
}

export async function getCustomerBookings(
  salonId: string,
  lookup: { phone?: string; deviceId?: string }
): Promise<Booking[]> {
  const cleanPhone = (lookup.phone || '').replace(/\D/g, '').slice(-10);
  if (isSupabaseConfigured && supabase && cleanPhone.length === 10) {
    try {
      const { data, error } = await Promise.race([
        supabase
          .from('appointments')
          .select('*')
          .eq('salon_id', salonId)
          .order('created_at', { ascending: false }),
        new Promise<{ data: null; error: null }>((resolve) =>
          setTimeout(() => resolve({ data: null, error: null }), 4500)
        ),
      ]);
      if (!error && data && Array.isArray(data)) {
        mockStore.upsertLocalBookings(salonId, data as Booking[]);
      }
    } catch {
      // fallback to local
    }
  }

  const all = mockStore.getAllBookings(salonId);
  return all.filter((b) => {
    const bPhone = (b.customer_phone || '').replace(/\D/g, '').slice(-10);
    if (cleanPhone.length === 10 && bPhone === cleanPhone) return true;
    if (lookup.deviceId && b.device_id === lookup.deviceId) return true;
    return false;
  });
}

export async function rescheduleCustomerBooking(
  salon: Salon,
  bookingId: string,
  newDate: string,
  newTime: string
): Promise<Booking | null> {
  const updated = mockStore.rescheduleBooking(bookingId, newDate, newTime);
  if (!updated) return null;

  if (isSupabaseConfigured && supabase) {
    try {
      await Promise.race([
        supabase
          .from('appointments')
          .update({
            booking_date: updated.booking_date,
            booking_time: updated.booking_time,
            chair_number: updated.chair_number,
            rescheduled_from: updated.rescheduled_from,
            rescheduled_at: updated.rescheduled_at,
          })
          .eq('id', bookingId),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    } catch {
      // fallback
    }
  }

  // Non-blocking alert to Branch Manager & Salon Owner
  fetch('/api/cron/retention-nudges', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      salonId: salon.id,
      salonName: salon.name,
      eventType: 'client_rescheduled',
      customerName: updated.customer_name,
      customerPhone: updated.customer_phone,
      branchManagerWhatsapp: salon.branch_manager_whatsapp || salon.whatsapp_number,
      ownerWhatsapp: salon.owner_whatsapp || salon.owner_phone,
      feedbackNote: `Rescheduled from ${updated.rescheduled_from} to ${newDate} ${newTime} (Chair #${updated.chair_number})`,
      phoneNumberId: salon.whatsapp_phone_number_id,
      accessToken: salon.whatsapp_access_token_enc,
      n8nWebhookUrl: salon.n8n_retention_webhook_url,
    }),
  }).catch(() => {});

  return updated;
}

export async function performReceptionCheckIn(params: {
  salonId: string;
  phone?: string;
  bookingId?: string;
  deskCode?: string;
  customerPin?: string;
  method: 'google_lens' | 'in_app_scanner' | 'desk_code_pin' | 'reception_customer_pin';
}) {
  // Ensure latest bookings from Supabase are hydrated before validating 1-time burn lock
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await Promise.race([
        supabase
          .from('appointments')
          .select('*')
          .eq('salon_id', params.salonId)
          .order('created_at', { ascending: false }),
        new Promise<{ data: null; error: null }>((resolve) =>
          setTimeout(() => resolve({ data: null, error: null }), 1500)
        ),
      ]);
      if (!error && data && Array.isArray(data)) {
        mockStore.upsertLocalBookings(params.salonId, data as Booking[]);
      }
    } catch {
      // fallback to local
    }
  }

  const res = mockStore.verifyReceptionCheckIn(params);
  if (res.success && res.booking && isSupabaseConfigured && supabase) {
    try {
      await Promise.race([
        supabase
          .from('appointments')
          .update({
            status: res.booking.status,
            arrival_verified: true,
            arrived_at: res.booking.arrived_at,
            started_at: res.booking.started_at,
            timer_end_at: res.booking.timer_end_at,
          })
          .eq('id', res.booking.id),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
    } catch {
      // fallback
    }
  }
  return res;
}

export async function addMidServiceToChair(
  bookingId: string,
  serviceInput: string | { id: string; name: string; price: number; duration_minutes?: number }
): Promise<Booking | null> {
  const updated = mockStore.addMidServiceToBooking(bookingId, serviceInput);
  if (updated && isSupabaseConfigured && supabase) {
    try {
      await Promise.race([
        supabase
          .from('appointments')
          .update({
            service_ids: updated.service_ids,
            service_names: updated.service_names,
            duration_minutes: updated.duration_minutes,
            total_price: updated.total_price,
            timer_end_at: updated.timer_end_at,
          })
          .eq('id', updated.id),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function verifyBillingPromoCode(
  salonId: string,
  code: string,
  customerPhone: string,
  spendAmount: number,
  excludeBookingId?: string
) {
  await getAllLoyalty(salonId);
  return mockStore.validateUnifiedPromoCode(
    salonId,
    code,
    customerPhone,
    spendAmount,
    undefined,
    excludeBookingId
  );
}

export async function settleChairBilling(params: {
  bookingId: string;
  grossTotal: number;
  promoDiscount: number;
  promoCode?: string;
  promoLoyaltyId?: string;
  manualDiscountPercent?: number;
  manualDiscountAmount?: number;
  deskDiscount: number;
  deskDiscountReason?: string;
  gstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  calculatedTotal?: number;
  finalBilledAmount?: number;
  totalInvoiceValue: number;
  onlineAdvancePaid: number;
  netBalanceDue: number;
  customerGstin?: string;
  paymentSplit: Array<{ method: 'Cash' | 'UPI' | 'Card' | 'Shop UPI'; amount: number }>;
  ownerPinAuthorized?: boolean;
}) {
  const res = mockStore.settleChairInvoice(params);
  if (res.success && res.booking && isSupabaseConfigured && supabase) {
    try {
      await Promise.race([
        Promise.allSettled([
          supabase
            .from('appointments')
            .update({
              status: 'completed',
              total_price: res.booking.total_price,
              discount_amount: res.booking.discount_amount,
              payment_status: 'paid_full',
              completed_at: res.booking.completed_at,
              timer_end_at: res.booking.timer_end_at,
              price_override_reason: res.booking.price_override_reason,
            })
            .eq('id', res.booking.id),
          ...(params.promoLoyaltyId
            ? [
                supabase
                  .from('loyalty_wallets')
                  .update({ coupon_redeemed: true })
                  .eq('id', params.promoLoyaltyId),
              ]
            : []),
        ]),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
    } catch {
      // fallback
    }
  }
  return res;
}

export async function getReceiptByInvoiceId(invoiceId: string): Promise<{
  booking: Booking | null;
  salon: Salon | null;
  services: Service[];
  loyalty: LoyaltyRecord | null;
}> {
  const cleanId = decodeURIComponent(invoiceId).trim();
  const allLocalBookings = mockStore.getSalons().flatMap((s) => mockStore.getAllBookings(s.id));
  let booking =
    allLocalBookings.find(
      (b) => b.invoice_number === cleanId || b.id === cleanId
    ) || null;

  if (!booking && isSupabaseConfigured && supabase) {
    try {
      const { data } = await Promise.race([
        supabase
          .from('appointments')
          .select('*')
          .or(`id.eq.${cleanId},price_override_reason.ilike.%Invoice:${cleanId}%`)
          .limit(1),
        new Promise<{ data: null }>((resolve) => setTimeout(() => resolve({ data: null }), 2000)),
      ]);
      if (data && Array.isArray(data) && data.length > 0) {
        booking = data[0] as Booking;
      }
    } catch {
      // fallback
    }
  }

  if (!booking) {
    return { booking: null, salon: null, services: [], loyalty: null };
  }

  const localSalonSnapshot = mockStore.getSalons().find((s) => s.id === booking!.salon_id);
  const allSalons = await getAllSalons();
  const remoteSalon = allSalons.find((s) => s.id === booking!.salon_id);
  const salon = remoteSalon
    ? {
        ...remoteSalon,
        gstin: remoteSalon.gstin || localSalonSnapshot?.gstin || '',
        max_receptionist_discount_inr:
          remoteSalon.max_receptionist_discount_inr ?? localSalonSnapshot?.max_receptionist_discount_inr ?? 150,
      }
    : localSalonSnapshot || null;
  const services = salon ? await getSalonServices(salon.id) : [];
  const loyalty = salon ? mockStore.checkLoyalty(salon.id, booking.customer_phone) : null;

  return { booking, salon, services, loyalty };
}

export async function getSalonBookings(salonId: string, date?: string): Promise<Booking[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      let query = supabase.from('appointments').select('*').eq('salon_id', salonId);
      if (date) query = query.eq('booking_date', date);
      const { data, error } = await query.order('created_at', { ascending: false });
      if (!error && data && data.length > 0) {
        const merged = mockStore.upsertLocalBookings(salonId, data as Booking[]);
        return date ? merged.filter((b) => b.booking_date === date) : merged;
      }
    } catch {
      // fallback
    }
  }
  return mockStore.getBookings(salonId, date);
}

export async function getAllSalonBookings(salonId: string): Promise<Booking[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq('salon_id', salonId)
        .order('created_at', { ascending: false });
      if (!error && data && data.length > 0) {
        return mockStore.upsertLocalBookings(salonId, data as Booking[]);
      }
    } catch {
      // fallback
    }
  }
  return mockStore.getAllBookings(salonId);
}

export async function updateBookingStatus(bookingId: string, status: BookingStatus): Promise<Booking | null> {
  const updated = mockStore.updateBookingStatus(bookingId, status);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      await supabase.from('appointments').update({ status: updated.status }).eq('id', bookingId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function verifyArrivalAndStartChair(bookingId: string): Promise<Booking | null> {
  const updated = mockStore.verifyArrivalAndStartChair(bookingId);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      await supabase
        .from('appointments')
        .update({
          status: updated.status,
          arrival_verified: true,
          started_at: updated.started_at,
          timer_end_at: updated.timer_end_at,
        })
        .eq('id', bookingId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function verifyMirrorQR(
  salonId: string,
  chairNumber: number,
  bookingIdOrPhone?: string
): Promise<Booking | null> {
  const updated = mockStore.verifyMirrorQR(salonId, chairNumber, bookingIdOrPhone);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      await supabase
        .from('appointments')
        .update({
          status: updated.status,
          arrival_verified: true,
          started_at: updated.started_at,
          timer_end_at: updated.timer_end_at,
        })
        .eq('id', updated.id);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function fastForwardChairTimer(bookingId: string): Promise<Booking | null> {
  const updated = mockStore.fastForwardChairTimer(bookingId);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      await supabase
        .from('appointments')
        .update({
          status: updated.status,
          arrival_verified: true,
          started_at: updated.started_at,
          timer_end_at: updated.timer_end_at,
        })
        .eq('id', bookingId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function markServiceFinishedPending(bookingId: string): Promise<Booking | null> {
  return fastForwardChairTimer(bookingId);
}

export async function completeChairAutopilot(bookingId: string): Promise<Booking | null> {
  const updated = mockStore.completeChairAutopilot(bookingId);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      const cleanPhone = updated.customer_phone.replace(/\D/g, '').slice(-10);
      const loyaltyRec = mockStore
        .getAllLoyalty(updated.salon_id)
        .find((l) => l.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone);
      const invList = mockStore.getInventory(updated.salon_id);
      await Promise.allSettled([
        supabase
          .from('appointments')
          .update({
            status: 'completed',
            completed_at: updated.completed_at,
            timer_end_at: updated.timer_end_at,
          })
          .eq('id', bookingId),
        ...(loyaltyRec
          ? [supabase.from('customers').upsert([loyaltyRec], { onConflict: 'id' })]
          : []),
        ...(invList.length > 0
          ? [supabase.from('inventory').upsert(invList, { onConflict: 'id' })]
          : []),
      ]);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function getInventory(salonId: string): Promise<ProductInventory[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.from('inventory').select('*').eq('salon_id', salonId);
      if (!error && data && data.length > 0) return data as ProductInventory[];
    } catch {
      // fallback
    }
  }
  return mockStore.getInventory(salonId);
}

export async function restockProduct(productId: string, addUnits = 5): Promise<ProductInventory | null> {
  const updated = mockStore.restockProduct(productId, addUnits);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      await supabase
        .from('inventory')
        .update({ stock_units: updated.stock_units })
        .eq('id', productId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function getAutopilotLogs(salonId: string): Promise<AutopilotLog[]> {
  return mockStore.getAutopilotLogs(salonId);
}

export async function getAllLoyalty(salonId: string): Promise<LoyaltyRecord[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.from('customers').select('*').eq('salon_id', salonId);
      if (!error && data && data.length > 0) return data as LoyaltyRecord[];
    } catch {
      // fallback
    }
  }
  return mockStore.getAllLoyalty(salonId);
}

export async function redeemLoyaltyCoupon(loyaltyId: string): Promise<LoyaltyRecord | null> {
  const updated = mockStore.redeemLoyaltyCoupon(loyaltyId);
  if (isSupabaseConfigured && supabase && updated?.coupon_code) {
    try {
      await supabase
        .from('coupons')
        .update({ is_redeemed: true, redeemed_at: updated.coupon_redeemed_at })
        .eq('coupon_code', updated.coupon_code);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function lookupLoyalty(salonId: string, phone: string): Promise<LoyaltyRecord | null> {
  if (isSupabaseConfigured && supabase) {
    try {
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('salon_id', salonId)
        .eq('customer_phone', cleanPhone)
        .maybeSingle();
      if (!error && data) return data as LoyaltyRecord;
    } catch {
      // fallback
    }
  }
  return mockStore.checkLoyalty(salonId, phone);
}

export async function getInstagramReels(salonId: string): Promise<InstagramReel[]> {
  return mockStore.getReels(salonId);
}

export async function updateFeatureFlags(salonId: string, flags: Partial<SalonFeatureFlags>): Promise<Salon> {
  const updated = mockStore.updateSalonFeatureFlags(salonId, flags);
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase
        .from('salons')
        .update({ feature_flags: updated.feature_flags })
        .eq('id', salonId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function addService(
  salonId: string,
  srvData: Omit<Service, 'id' | 'salon_id'>
): Promise<Service> {
  const created = mockStore.addService(salonId, srvData);
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('services').insert([toSupabaseServiceRow(created)]);
    } catch {
      // fallback
    }
  }
  return created;
}

export async function updateService(serviceId: string, updates: Partial<Service>): Promise<Service | null> {
  const updated = mockStore.updateService(serviceId, updates);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      await supabase.from('services').update(updates).eq('id', serviceId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function deleteService(serviceId: string): Promise<boolean> {
  const ok = mockStore.deleteService(serviceId);
  if (isSupabaseConfigured && supabase && ok) {
    try {
      await supabase.from('services').delete().eq('id', serviceId);
    } catch {
      // fallback
    }
  }
  return ok;
}

export async function addProduct(
  salonId: string,
  prodData: Omit<ProductInventory, 'id' | 'salon_id'>
): Promise<ProductInventory> {
  const created = mockStore.addProduct(salonId, prodData);
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('inventory').insert([created]);
    } catch {
      // fallback
    }
  }
  return created;
}

export async function updateProduct(
  productId: string,
  updates: Partial<ProductInventory>
): Promise<ProductInventory | null> {
  const updated = mockStore.updateProduct(productId, updates);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      await supabase.from('inventory').update(updates).eq('id', productId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function deleteProduct(productId: string): Promise<boolean> {
  const ok = mockStore.deleteProduct(productId);
  if (isSupabaseConfigured && supabase && ok) {
    try {
      await supabase.from('services').update({ linked_product_id: null }).eq('linked_product_id', productId);
      await supabase.from('inventory').delete().eq('id', productId);
    } catch {
      // fallback
    }
  }
  return ok;
}

export async function toggleStaffAvailability(staffId: string, isAvailable: boolean): Promise<Staff | null> {
  const updated = mockStore.toggleStaffAvailability(staffId, isAvailable);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      await supabase
        .from('staff')
        .update({ is_available: isAvailable, duty_status: updated.duty_status })
        .eq('id', staffId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function updateStaffDuty(
  staffId: string,
  duty_status: StaffDutyStatus,
  holiday_note?: string,
  half_day_cutoff?: string
): Promise<Staff | null> {
  const updated = mockStore.updateStaffDuty(staffId, duty_status, holiday_note, half_day_cutoff);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      await supabase
        .from('staff')
        .update({
          duty_status,
          is_available: updated.is_available,
          holiday_note: updated.holiday_note,
          half_day_cutoff: updated.half_day_cutoff,
        })
        .eq('id', staffId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function getBranchesForBrand(brandIdOrSlug: string): Promise<Salon[]> {
  return mockStore.getBranchesForBrand(brandIdOrSlug);
}

export async function updateBrandSubscription(
  brandId: string,
  updates: Partial<Salon>
): Promise<Salon[]> {
  const updatedList = mockStore.updateBrandSubscription(brandId, updates);
  if (isSupabaseConfigured && supabase && updatedList.length > 0) {
    try {
      await Promise.all(
        updatedList.map((b) => supabase!.from('salons').update(updates).eq('id', b.id))
      );
    } catch {
      // fallback
    }
  }
  return updatedList;
}

export async function addBranchToBrand(
  parentSalonId: string,
  branchInput: {
    branch_label: string;
    city: string;
    address: string;
    total_chairs: number;
    normal_chairs_count?: number;
    vip_chairs_count?: number;
    whatsapp_number?: string;
    branch_manager_whatsapp?: string;
    branch_email?: string;
    branch_pin?: string;
    opening_time?: string;
    closing_time?: string;
    weekly_off_day?: string;
    google_maps_url?: string;
    clone_parent_menu?: boolean;
  }
): Promise<{ salon?: Salon; upgradeRequired?: { nextTier: PlanTier; reason: string } }> {
  const res = mockStore.addBranchToBrand(parentSalonId, branchInput);
  if (res.salon && isSupabaseConfigured && supabase) {
    try {
      await syncSalonToSupabase(res.salon);
      if (branchInput.clone_parent_menu !== false) {
        const services = mockStore.getServices(res.salon.id);
        const staff = mockStore.getStaff(res.salon.id);
        const inv = mockStore.getInventory(res.salon.id);
        await Promise.all([
          supabase.from('services').upsert(services.map(toSupabaseServiceRow), { onConflict: 'id' }),
          supabase.from('staff').upsert(staff, { onConflict: 'id' }),
          supabase.from('inventory').upsert(inv, { onConflict: 'id' }),
        ]);
      }
    } catch {
      // fallback
    }
  }
  return res;
}

export async function applySupplierToAllProducts(
  salonId: string,
  supplierName: string,
  supplierWhatsapp: string
): Promise<ProductInventory[]> {
  const updated = mockStore.applySupplierToAllProducts(salonId, supplierName, supplierWhatsapp);
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase
        .from('inventory')
        .update({ supplier_name: supplierName, supplier_whatsapp: supplierWhatsapp })
        .eq('salon_id', salonId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function addStaff(
  salonId: string,
  staffData: Omit<Staff, 'id' | 'salon_id' | 'rating' | 'experience_years' | 'avatar_url' | 'specialties' | 'is_available' | 'employment_status'>
): Promise<Staff> {
  const created = mockStore.addStaff(salonId, staffData);
  const salon = mockStore.getSalons().find((s) => s.id === salonId);
  if (salon) {
    lastCloudSyncStatus = await syncSalonToSupabase(salon);
  }
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('staff').insert([created]);
    } catch {
      // fallback
    }
  }
  return created;
}

export async function updateStaffMember(staffId: string, updates: Partial<Staff>): Promise<Staff | null> {
  const updated = mockStore.updateStaffMember(staffId, updates);
  if (updated) {
    const salon = mockStore.getSalons().find((s) => s.id === updated.salon_id);
    if (salon) {
      lastCloudSyncStatus = await syncSalonToSupabase(salon);
    }
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('staff').update(updates).eq('id', staffId);
      } catch {
        // fallback
      }
    }
  }
  return updated;
}

export async function markStaffLeft(staffId: string): Promise<Staff | null> {
  const updated = mockStore.markStaffLeft(staffId);
  if (isSupabaseConfigured && supabase && updated) {
    try {
      await supabase
        .from('staff')
        .update({ employment_status: 'left', is_available: false })
        .eq('id', staffId);
    } catch {
      // fallback
    }
  }
  return updated;
}

export async function cloneSalonBlueprint(sourceSalonId: string, newName: string, newCity?: string): Promise<Salon | null> {
  const cloned = mockStore.cloneSalon(sourceSalonId, newName, newCity);
  if (!cloned) return null;
  lastCloudSyncStatus = await syncSalonToSupabase(cloned);
  return cloned;
}

export async function bulkImportMenuAndStock(
  salonId: string,
  services: Omit<Service, 'id' | 'salon_id'>[],
  inventory: Omit<ProductInventory, 'id' | 'salon_id'>[],
  replaceExisting = false
): Promise<{ servicesCount: number; inventoryCount: number }> {
  const res = mockStore.bulkImportMenuAndStock(salonId, services, inventory, replaceExisting);
  const salon = mockStore.getSalons().find((s) => s.id === salonId);
  if (salon) {
    const updatedServices = mockStore.getServices(salonId);
    const updatedInv = mockStore.getInventory(salonId);
    salon.services_json = updatedServices;
    salon.inventory_json = updatedInv;
    lastCloudSyncStatus = await syncSalonToSupabase(salon);
    if (isSupabaseConfigured && supabase) {
      try {
        await Promise.all([
          supabase.from('services').upsert(updatedServices.map(toSupabaseServiceRow), { onConflict: 'id' }),
          supabase.from('inventory').upsert(updatedInv, { onConflict: 'id' }),
        ]);
      } catch {
        // fallback
      }
    }
  }
  return res;
}

export async function addCashAuditEntry(
  salonId: string,
  entry: Omit<CashAuditEntry, 'id' | 'salon_id' | 'timestamp'>
): Promise<CashAuditEntry> {
  const rec = mockStore.addCashAuditEntry(salonId, entry);
  const salon = mockStore.getSalons().find((s) => s.id === salonId);
  if (salon) await syncSalonToSupabase(salon);
  return rec;
}

export async function settleStaffSalary(
  salonId: string,
  settlement: Omit<StaffSalarySettlement, 'id' | 'salon_id' | 'settled_at'>
): Promise<StaffSalarySettlement> {
  const rec = mockStore.settleStaffSalary(salonId, settlement);
  const salon = mockStore.getSalons().find((s) => s.id === salonId);
  if (salon) await syncSalonToSupabase(salon);
  return rec;
}

export async function purchaseSalonPackage(
  salonId: string,
  pkgId: string,
  customerName: string,
  customerPhone: string
): Promise<CustomerWallet | null> {
  const rec = mockStore.purchaseSalonPackage(salonId, pkgId, customerName, customerPhone);
  const salon = mockStore.getSalons().find((s) => s.id === salonId);
  if (salon) await syncSalonToSupabase(salon);
  return rec;
}

export async function redeemPackageSession(salonId: string, walletId: string): Promise<CustomerWallet | null> {
  const rec = mockStore.redeemPackageSession(salonId, walletId);
  const salon = mockStore.getSalons().find((s) => s.id === salonId);
  if (salon) await syncSalonToSupabase(salon);
  return rec;
}

export async function recordConsentWaiver(
  salonId: string,
  waiver: Omit<ConsentWaiverRecord, 'id' | 'salon_id' | 'signed_at'>
): Promise<ConsentWaiverRecord> {
  const rec = mockStore.recordConsentWaiver(salonId, waiver);
  const salon = mockStore.getSalons().find((s) => s.id === salonId);
  if (salon) await syncSalonToSupabase(salon);
  return rec;
}

export function countActiveUnpaidBookings(salonId: string, phone: string, deviceId?: string): number {
  return mockStore.countActiveUnpaidBookings(salonId, phone, deviceId);
}
