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
import { DEFAULT_LOOKBOOK_ITEMS, DEFAULT_SALON_PACKAGES } from './palettes';
import { 
  SEED_SALONS, 
  SEED_STAFF, 
  SEED_SERVICES, 
  SEED_BOOKINGS, 
  SEED_LOYALTY_RECORDS, 
  SEED_REELS,
  SEED_INVENTORY,
  SEED_AUTOPILOT_LOGS
} from './seedData';
import { REGIONAL_PRESETS } from './regionalPresets';
import { getISTDateString, getDailyDeskCode, getCustomerCheckinPin } from './utils';
import { normalizeSalon, safeArray, normalizeIndianPhone10, migratePlanTier } from './normalize';

const STORAGE_KEY = 'salon_white_label_state_v3';

interface StoreState {
  salons: Salon[];
  staff: Staff[];
  services: Service[];
  bookings: Booking[];
  loyalty: LoyaltyRecord[];
  reels: InstagramReel[];
  inventory: ProductInventory[];
  logs: AutopilotLog[];
  superAdminConfig: SuperAdminConfig;
  superAdminLogs: AutopilotLog[];
  deleted_salon_slugs: string[];
}

function getDefaultState(): StoreState {
  return {
    salons: (JSON.parse(JSON.stringify(SEED_SALONS)) as Salon[]).map((s) => normalizeSalon(s)),
    staff: JSON.parse(JSON.stringify(SEED_STAFF)),
    services: JSON.parse(JSON.stringify(SEED_SERVICES)),
    bookings: JSON.parse(JSON.stringify(SEED_BOOKINGS)),
    loyalty: JSON.parse(JSON.stringify(SEED_LOYALTY_RECORDS)),
    reels: JSON.parse(JSON.stringify(SEED_REELS)),
    inventory: JSON.parse(JSON.stringify(SEED_INVENTORY)),
    logs: JSON.parse(JSON.stringify(SEED_AUTOPILOT_LOGS)),
    superAdminConfig: {
      super_admin_phone: '9876543210',
      super_admin_pin: '9999',
    },
    superAdminLogs: [
      {
        id: 'salog-1',
        salon_id: 'hq',
        timestamp: new Date('2026-11-26T15:30:00+05:30').toISOString(),
        message: 'Master Super-Admin HQ initialized with multi-tenant isolation',
        type: 'security',
      },
    ],
    deleted_salon_slugs: [],
  };
}

class MockStore {
  private state: StoreState;

  constructor() {
    this.state = getDefaultState();
    if (typeof window !== 'undefined') {
      this.loadFromLocalStorage();
    }
  }

  private loadFromLocalStorage(): void {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        const def = getDefaultState();
        if (parsed && Array.isArray(parsed.salons)) {
          const rawDeletedSlugs = safeArray<string>(parsed.deleted_salon_slugs).map((s) => s.toLowerCase());
          
          // Auto-heal: Any salon currently saved in parsed.salons must NEVER be blocked by deleted_salon_slugs
          const parsedSlugs = new Set<string>();
          parsed.salons.forEach((s: Partial<Salon>) => {
            if (s.slug) parsedSlugs.add(s.slug.toLowerCase());
            if (s.id) parsedSlugs.add(s.id.toLowerCase());
          });
          const activeDeletedSlugs = rawDeletedSlugs.filter((sl) => !parsedSlugs.has(sl));

          // Merge seed salons + localStorage salons by unique slug (excluding permanently deleted slugs)
          const mergedMap = new Map<string, Salon>();
          def.salons.forEach((s) => {
            if (!activeDeletedSlugs.includes(s.slug.toLowerCase())) {
              mergedMap.set(s.slug, normalizeSalon(s));
            }
          });
          parsed.salons.forEach((s: Partial<Salon>) => {
            const norm = normalizeSalon(s);
            if (!activeDeletedSlugs.includes(norm.slug.toLowerCase())) {
              mergedMap.set(norm.slug, norm);
            }
          });

          this.state = {
            salons: Array.from(mergedMap.values()),
            staff: safeArray<Staff>(parsed.staff).length > 0 ? safeArray<Staff>(parsed.staff) : def.staff,
            services: safeArray<Service>(parsed.services).length > 0 ? safeArray<Service>(parsed.services) : def.services,
            bookings: safeArray<Booking>(parsed.bookings),
            loyalty: safeArray<LoyaltyRecord>(parsed.loyalty),
            reels: safeArray<InstagramReel>(parsed.reels).length > 0 ? safeArray<InstagramReel>(parsed.reels) : def.reels,
            inventory: safeArray<ProductInventory>(parsed.inventory).length > 0 ? safeArray<ProductInventory>(parsed.inventory) : def.inventory,
            logs: safeArray<AutopilotLog>(parsed.logs),
            superAdminConfig: parsed.superAdminConfig?.super_admin_pin
              ? {
                  super_admin_phone: normalizeIndianPhone10(parsed.superAdminConfig.super_admin_phone),
                  super_admin_pin: parsed.superAdminConfig.super_admin_pin,
                }
              : def.superAdminConfig,
            superAdminLogs: safeArray<AutopilotLog>(parsed.superAdminLogs).length > 0
              ? safeArray<AutopilotLog>(parsed.superAdminLogs)
              : def.superAdminLogs,
            deleted_salon_slugs: activeDeletedSlugs,
          };
          return;
        }
      }
    } catch {
      // ignore corrupted storage and fall back to defaults
    }
    this.saveToLocalStorage();
  }

  private saveToLocalStorage(): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch (err) {
        console.warn('localStorage quota tight, pruning non-essential logs & records...', err);
        try {
          // 1. Prune logs to last 30 entries
          this.state.logs = (this.state.logs || []).slice(0, 30);
          this.state.superAdminLogs = (this.state.superAdminLogs || []).slice(0, 30);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
        } catch {
          try {
            // 2. Prune old bookings and loyalty records to last 50
            this.state.bookings = (this.state.bookings || []).slice(0, 50);
            this.state.loyalty = (this.state.loyalty || []).slice(0, 50);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
          } catch (criticalErr) {
            console.error('Critical: localStorage quota exceeded even after pruning:', criticalErr);
          }
        }
      }
    }
  }

  private addLog(
    salonId: string,
    message: string,
    type: AutopilotLog['type'],
    chairNumber?: number
  ) {
    const log: AutopilotLog = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      salon_id: salonId,
      timestamp: new Date().toISOString(),
      message,
      type,
      chair_number: chairNumber,
    };
    this.state.logs.unshift(log);
    if (this.state.logs.length > 60) {
      this.state.logs = this.state.logs.slice(0, 60);
    }
  }

  private addSuperAdminLog(message: string, type: AutopilotLog['type'] = 'security') {
    const log: AutopilotLog = {
      id: `salog-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      salon_id: 'hq',
      timestamp: new Date().toISOString(),
      message,
      type,
    };
    this.state.superAdminLogs = [log, ...safeArray<AutopilotLog>(this.state.superAdminLogs)].slice(0, 60);
  }

  public getSuperAdminConfig(): SuperAdminConfig {
    return this.state.superAdminConfig || { super_admin_phone: '9876543210', super_admin_pin: '9999' };
  }

  public updateSuperAdminConfig(updates: Partial<SuperAdminConfig>): SuperAdminConfig {
    const current = this.getSuperAdminConfig();
    this.state.superAdminConfig = {
      super_admin_phone: updates.super_admin_phone
        ? normalizeIndianPhone10(updates.super_admin_phone)
        : current.super_admin_phone,
      super_admin_pin:
        updates.super_admin_pin && /^\d{4}$/.test(updates.super_admin_pin)
          ? updates.super_admin_pin
          : current.super_admin_pin,
    };
    this.addSuperAdminLog(
      `Updated Super-Admin security profile (Phone: +91 ${this.state.superAdminConfig.super_admin_phone})`,
      'security'
    );
    this.saveToLocalStorage();
    return this.state.superAdminConfig;
  }

  public getSuperAdminLogs(): AutopilotLog[] {
    return safeArray<AutopilotLog>(this.state.superAdminLogs);
  }

  public resetSalonOwnerPin(salonId: string, newPin?: string): Salon {
    const salon = this.state.salons.find((s) => s.id === salonId);
    const pin = newPin && /^\d{4}$/.test(newPin) ? newPin : String(Math.floor(1000 + Math.random() * 9000));
    if (salon) {
      salon.owner_pin = pin;
      this.addLog(salon.id, `Owner PIN reset via OTP/Admin`, 'security');
      this.addSuperAdminLog(`Reset Owner PIN for ${salon.name} (${salon.city})`, 'security');
      this.saveToLocalStorage();
      return normalizeSalon(salon);
    }
    return normalizeSalon(this.state.salons[0]);
  }

  public exportFullBackupJson(): string {
    return JSON.stringify(
      {
        exported_at: new Date().toISOString(),
        version: 'SalonOS-v3',
        data: this.state,
      },
      null,
      2
    );
  }

  public importFullBackupJson(jsonText: string): { ok: boolean; count: number; error?: string } {
    try {
      const parsed = JSON.parse(jsonText);
      const data = parsed?.data || parsed;
      if (!data || !Array.isArray(data.salons)) {
        return { ok: false, count: 0, error: 'Invalid backup JSON: missing salons array' };
      }
      const mergedMap = new Map<string, Salon>();
      this.state.salons.forEach((s) => mergedMap.set(s.slug, normalizeSalon(s)));
      data.salons.forEach((s: Partial<Salon>) => {
        const norm = normalizeSalon(s);
        mergedMap.set(norm.slug, norm);
      });
      this.state.salons = Array.from(mergedMap.values());
      if (Array.isArray(data.services)) this.state.services = data.services;
      if (Array.isArray(data.staff)) this.state.staff = data.staff;
      if (Array.isArray(data.inventory)) this.state.inventory = data.inventory;
      if (Array.isArray(data.bookings)) this.state.bookings = data.bookings;
      if (Array.isArray(data.loyalty)) this.state.loyalty = data.loyalty;
      if (data.superAdminConfig) this.state.superAdminConfig = data.superAdminConfig;
      this.addSuperAdminLog(`Imported backup JSON (${data.salons.length} salons restored)`, 'security');
      this.saveToLocalStorage();
      return { ok: true, count: data.salons.length };
    } catch (err) {
      return { ok: false, count: 0, error: (err as Error)?.message || 'Failed to parse JSON' };
    }
  }

  public getSalons(): Salon[] {
    return this.state.salons.map((s) => normalizeSalon(s));
  }

  public getSalonBySlug(
    slug?: string,
    fallbackParams?: {
      name?: string;
      city?: string;
      chairs?: number;
      color?: string;
      wa?: string;
      bmwa?: string;
      maps?: string;
      logo?: string;
    }
  ): Salon {
    if (!slug) return normalizeSalon(this.state.salons[0]);
    const normalized = slug.toLowerCase().trim();
    const found = this.state.salons.find(
      (s) => s.slug === normalized || s.id === normalized || (normalized === 'demo' && s.slug === 'aura')
    );
    if (found) {
      let changed = false;
      if (fallbackParams?.logo && (!found.logo_url || found.logo_url === '')) {
        found.logo_url = fallbackParams.logo;
        changed = true;
      }
      if (fallbackParams?.bmwa && !found.branch_manager_whatsapp) {
        found.branch_manager_whatsapp = fallbackParams.bmwa;
        changed = true;
      }
      if (fallbackParams?.maps && !found.google_maps_url) {
        found.google_maps_url = fallbackParams.maps;
        changed = true;
      }
      if (changed) this.saveToLocalStorage();
      return normalizeSalon(found);
    }

    if (normalized === 'hyderabad-luxe') {
      return this.createCustomSalon({
        name: fallbackParams?.name || 'Hyderabad Luxe Salon & Spa',
        city: fallbackParams?.city || 'Hyderabad',
        whatsapp_number: fallbackParams?.bmwa || fallbackParams?.wa || '',
        branch_manager_whatsapp: fallbackParams?.bmwa || fallbackParams?.wa || '',
        google_maps_url: fallbackParams?.maps || '',
        total_chairs: fallbackParams?.chairs || 6,
        primary_color: fallbackParams?.color || '#9333ea',
        logo_url: fallbackParams?.logo || (fallbackParams?.name ? undefined : ''),
        forcedSlug: 'hyderabad-luxe',
      });
    }

    if (normalized === 'vizag-studio') {
      return this.createCustomSalon({
        name: fallbackParams?.name || 'Vizag Glow & Mane Studio',
        city: fallbackParams?.city || 'Visakhapatnam',
        whatsapp_number: fallbackParams?.bmwa || fallbackParams?.wa || '',
        branch_manager_whatsapp: fallbackParams?.bmwa || fallbackParams?.wa || '',
        google_maps_url: fallbackParams?.maps || '',
        total_chairs: fallbackParams?.chairs || 5,
        primary_color: fallbackParams?.color || '#0284c7',
        logo_url: fallbackParams?.logo || (fallbackParams?.name ? undefined : ''),
        forcedSlug: 'vizag-studio',
      });
    }

    if (fallbackParams?.name) {
      return this.createCustomSalon({
        name: fallbackParams.name,
        city: fallbackParams.city || 'Hyderabad',
        whatsapp_number: fallbackParams.bmwa || fallbackParams.wa || '',
        branch_manager_whatsapp: fallbackParams.bmwa || fallbackParams.wa || '',
        google_maps_url: fallbackParams.maps || '',
        total_chairs: fallbackParams.chairs || 5,
        primary_color: fallbackParams.color || '#9333ea',
        logo_url: fallbackParams.logo || '',
        forcedSlug: normalized,
      });
    }

    return this.state.salons[0];
  }

  public getDeletedSlugs(): string[] {
    return this.state.deleted_salon_slugs || [];
  }

  public clearDeletedTombstone(slugOrId?: string): void {
    if (!slugOrId) return;
    const norm = slugOrId.toLowerCase();
    this.state.deleted_salon_slugs = (this.state.deleted_salon_slugs || []).filter(
      (s) => s.toLowerCase() !== norm
    );
    // Also remove matching slugs for any salon with this id or brand_id
    const matching = (this.state.salons || []).filter(
      (s) =>
        s.slug.toLowerCase() === norm ||
        s.id.toLowerCase() === norm ||
        (s.brand_id && s.brand_id.toLowerCase() === norm)
    );
    matching.forEach((s) => {
      this.state.deleted_salon_slugs = this.state.deleted_salon_slugs.filter(
        (del) => del.toLowerCase() !== s.slug.toLowerCase() && del.toLowerCase() !== s.id.toLowerCase()
      );
    });
  }

  public isSalonDeletedOrMissing(slugOrId?: string, hasFallbackParams = false): boolean {
    if (!slugOrId) return false;
    const norm = slugOrId.toLowerCase();

    // 1. If salon actually exists in state, it is alive!
    const found = this.state.salons.find(
      (s) => s.slug.toLowerCase() === norm || s.id.toLowerCase() === norm
    );
    if (found) {
      if ((this.state.deleted_salon_slugs || []).includes(norm)) {
        this.clearDeletedTombstone(norm);
      }
      return false;
    }

    // 2. If it is tombstoned, it is deleted
    if ((this.state.deleted_salon_slugs || []).includes(norm)) return true;

    // 3. Demo presets or explicitly passed query parameters
    if (norm === 'hyderabad-luxe' || norm === 'vizag-studio' || hasFallbackParams) return false;
    return true;
  }

  public upsertLocalSalon(salon: Salon): Salon {
    const norm = normalizeSalon(salon);
    this.clearDeletedTombstone(norm.slug);
    this.clearDeletedTombstone(norm.id);
    if (norm.brand_id) this.clearDeletedTombstone(norm.brand_id);
    const idx = this.state.salons.findIndex((s) => s.id === norm.id || s.slug === norm.slug);
    if (idx >= 0) {
      this.state.salons[idx] = norm;
    } else {
      this.state.salons.unshift(norm);
    }
    if (norm.services_json && Array.isArray(norm.services_json) && norm.services_json.length > 0) {
      this.setServices(norm.id, norm.services_json);
    }
    if (norm.inventory_json && Array.isArray(norm.inventory_json) && norm.inventory_json.length > 0) {
      this.setInventory(norm.id, norm.inventory_json);
    }
    if (norm.staff_json && Array.isArray(norm.staff_json) && norm.staff_json.length > 0) {
      this.setStaff(norm.id, norm.staff_json);
    }
    this.saveToLocalStorage();
    return norm;
  }

  public setServices(salonId: string, services: Service[]): void {
    const others = this.state.services.filter((s) => s.salon_id !== salonId);
    this.state.services = [...others, ...services.map((srv) => ({ ...srv, salon_id: salonId }))];
    this.saveToLocalStorage();
  }

  public setInventory(salonId: string, inventory: ProductInventory[]): void {
    const others = this.state.inventory.filter((i) => i.salon_id !== salonId);
    this.state.inventory = [...others, ...inventory.map((inv) => ({ ...inv, salon_id: salonId }))];
    this.saveToLocalStorage();
  }

  public setStaff(salonId: string, staff: Staff[]): void {
    const others = this.state.staff.filter((st) => st.salon_id !== salonId);
    this.state.staff = [...others, ...staff.map((st) => ({ ...st, salon_id: salonId }))];
    this.saveToLocalStorage();
  }

  public deleteBrandOrSalon(brandIdOrSalonId: string): {
    deletedIds: string[];
    deletedSlugs: string[];
    brandName: string;
  } {
    const targetBranches = this.state.salons.filter(
      (s) =>
        (s.brand_id || s.id) === brandIdOrSalonId ||
        s.id === brandIdOrSalonId ||
        s.slug.toLowerCase() === brandIdOrSalonId.toLowerCase()
    );
    const deletedIds = targetBranches.map((s) => s.id);
    const deletedSlugs = targetBranches.map((s) => s.slug.toLowerCase());
    const brandName = targetBranches[0]?.name || 'Salon';

    if (deletedIds.length === 0) {
      return { deletedIds: [], deletedSlugs: [], brandName };
    }

    this.state.salons = this.state.salons.filter((s) => !deletedIds.includes(s.id));
    this.state.staff = this.state.staff.filter((s) => !deletedIds.includes(s.salon_id));
    this.state.services = this.state.services.filter((s) => !deletedIds.includes(s.salon_id));
    this.state.bookings = this.state.bookings.filter((b) => !deletedIds.includes(b.salon_id));
    this.state.loyalty = this.state.loyalty.filter((l) => !deletedIds.includes(l.salon_id));
    this.state.inventory = this.state.inventory.filter((i) => !deletedIds.includes(i.salon_id));
    this.state.reels = this.state.reels.filter((r) => !deletedIds.includes(r.salon_id));
    this.state.logs = this.state.logs.filter((lg) => !deletedIds.includes(lg.salon_id));

    const prevDeleted = new Set(this.state.deleted_salon_slugs || []);
    deletedSlugs.forEach((sl) => prevDeleted.add(sl));
    this.state.deleted_salon_slugs = Array.from(prevDeleted);

    this.addSuperAdminLog(
      `Permanently deleted ${brandName} (${deletedIds.length} branch${deletedIds.length === 1 ? '' : 'es'})`,
      'security'
    );
    if (typeof window !== 'undefined') {
      try {
        deletedIds.forEach((id) => {
          localStorage.removeItem(`salon_logo_${id}`);
          localStorage.removeItem(`admin_unlocked_${id}`);
        });
        deletedSlugs.forEach((sl) => {
          localStorage.removeItem(`salon_logo_${sl}`);
          localStorage.removeItem(`active_salon_${sl}`);
        });
      } catch {
        // ignore
      }
    }
    this.saveToLocalStorage();
    return { deletedIds, deletedSlugs, brandName };
  }

  public deleteBranch(branchId: string): {
    deletedId: string;
    deletedSlug: string;
    branchLabel: string;
  } {
    const branch = this.state.salons.find((s) => s.id === branchId);
    if (!branch) return { deletedId: '', deletedSlug: '', branchLabel: '' };
    const deletedId = branch.id;
    const deletedSlug = branch.slug.toLowerCase();
    const branchLabel = branch.branch_label || branch.name;

    this.state.salons = this.state.salons.filter((s) => s.id !== deletedId);
    this.state.staff = this.state.staff.filter((s) => s.salon_id !== deletedId);
    this.state.services = this.state.services.filter((s) => s.salon_id !== deletedId);
    this.state.bookings = this.state.bookings.filter((b) => b.salon_id !== deletedId);
    this.state.loyalty = this.state.loyalty.filter((l) => l.salon_id !== deletedId);
    this.state.inventory = this.state.inventory.filter((i) => i.salon_id !== deletedId);
    this.state.reels = this.state.reels.filter((r) => r.salon_id !== deletedId);
    this.state.logs = this.state.logs.filter((lg) => lg.salon_id !== deletedId);

    const prevDeleted = new Set(this.state.deleted_salon_slugs || []);
    prevDeleted.add(deletedSlug);
    this.state.deleted_salon_slugs = Array.from(prevDeleted);

    this.addSuperAdminLog(`Deleted branch ${branchLabel}`, 'security');
    this.saveToLocalStorage();
    return { deletedId, deletedSlug, branchLabel };
  }

  public updateSalonFeatureFlags(salonId: string, flags: Partial<SalonFeatureFlags>): Salon {
    const salon = this.state.salons.find((s) => s.id === salonId);
    if (salon) {
      salon.feature_flags = { ...salon.feature_flags, ...flags };
      const changed = Object.entries(flags).map(([k, v]) => `${k.replace('enable_', '')}=${v ? 'ON' : 'OFF'}`).join(', ');
      this.addSuperAdminLog(`Toggled feature for ${salon.name}: ${changed}`, 'completion');
      this.saveToLocalStorage();
      return normalizeSalon(salon);
    }
    return normalizeSalon(this.state.salons[0]);
  }

  public updateSalonConfig(salonId: string, updates: Partial<Salon>): Salon {
    const salon = this.state.salons.find(
      (s) =>
        s.id === salonId ||
        s.slug === salonId ||
        s.id.toLowerCase() === salonId.toLowerCase() ||
        s.slug.toLowerCase() === salonId.toLowerCase()
    );
    if (salon) {
      Object.assign(salon, updates);
      this.saveToLocalStorage();
      return normalizeSalon(salon);
    }
    return normalizeSalon(this.state.salons[0]);
  }

  public renewSalonSubscription(salonId: string, billingCycle?: PlanBilling): Salon {
    const salon = this.state.salons.find((s) => s.id === salonId);
    if (!salon) return normalizeSalon(this.state.salons[0]);

    const cycle = billingCycle || salon.plan_billing || 'Quarterly';
    const addDays = cycle === 'Monthly' ? 30 : cycle === 'Yearly' ? 365 : 90;
    const todayMs = new Date(`${getISTDateString()}T00:00:00`).getTime();
    const currentExpMs = salon.subscription_expires_at
      ? new Date(`${salon.subscription_expires_at}T00:00:00`).getTime()
      : todayMs;

    const baseMs = Math.max(todayMs, currentExpMs);
    const nextExpiry = getISTDateString(new Date(baseMs + addDays * 86400000));

    const brandId = salon.brand_id || salon.id;
    this.state.salons.forEach((b) => {
      if ((b.brand_id || b.id) === brandId) {
        b.plan_billing = cycle;
        b.subscription_expires_at = nextExpiry;
        b.renewal_date = nextExpiry;
        b.bookings_paused = false;
      }
    });

    this.addLog(
      salon.id,
      `Subscription renewed (${cycle}) until ${nextExpiry} — All Brand Branches Active`,
      'completion'
    );
    this.addSuperAdminLog(
      `Renewed ${salon.name} (${cycle}) until ${nextExpiry}`,
      'completion'
    );
    this.saveToLocalStorage();
    return normalizeSalon(salon);
  }

  public getBranchesForBrand(brandIdOrSlug: string): Salon[] {
    const target = this.state.salons.find(
      (s) => s.brand_id === brandIdOrSlug || s.parent_slug === brandIdOrSlug || s.id === brandIdOrSlug || s.slug === brandIdOrSlug
    );
    const resolvedBrandId = target ? (target.brand_id || target.id) : brandIdOrSlug;
    return this.state.salons
      .filter((s) => (s.brand_id || s.id) === resolvedBrandId)
      .map((s) => normalizeSalon(s))
      .sort((a, b) => (a.branch_number || 1) - (b.branch_number || 1));
  }

  public updateBrandSubscription(brandId: string, updates: Partial<Salon>): Salon[] {
    const updated: Salon[] = [];
    this.state.salons.forEach((s) => {
      if ((s.brand_id || s.id) === brandId) {
        Object.assign(s, updates);
        updated.push(normalizeSalon(s));
      }
    });
    this.saveToLocalStorage();
    return updated;
  }

  public addBranchToBrand(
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
  ): { salon?: Salon; upgradeRequired?: { nextTier: PlanTier; reason: string } } {
    const parent = this.state.salons.find((s) => s.id === parentSalonId);
    if (!parent) return {};
    const brandId = parent.brand_id || parent.id;
    const existingBranches = this.getBranchesForBrand(brandId);
    const tier = migratePlanTier(normalizeSalon(parent).plan_tier);

    if (tier === 'Autopilot Growth Partner' && existingBranches.length >= 3) {
      return {
        upgradeRequired: {
          nextTier: 'Brand Empire Partner',
          reason: 'Autopilot Growth Partner supports 1–3 Branches. Upgrade to Brand Empire Partner (₹64,999/yr) for 4+ branches.',
        },
      };
    }

    const nextNum = Math.max(...existingBranches.map((b) => b.branch_number || 1), 0) + 1;
    const parentSlug = parent.parent_slug || parent.slug;
    const slug = `${parentSlug}-b${nextNum}`;
    const branchId = `${brandId}-b${nextNum}-${Date.now().toString().slice(-3)}`;
    this.clearDeletedTombstone(slug);
    this.clearDeletedTombstone(branchId);
    const callingCode = parent.calling_code || '91';
    const rawBranchPhone = (branchInput.branch_manager_whatsapp || branchInput.whatsapp_number || parent.branch_manager_whatsapp || parent.whatsapp_number || '')
      .replace(/\D/g, '')
      .replace(/^0+/, '');
    const fullBranchWa = rawBranchPhone
      ? (rawBranchPhone.length > 10 && rawBranchPhone.startsWith(callingCode)
          ? rawBranchPhone
          : `${callingCode}${rawBranchPhone.slice(-10)}`)
      : '';
    const cleanPhone = rawBranchPhone.slice(-10);
    const normParent = normalizeSalon(parent);
    const normalChairs = branchInput.normal_chairs_count ?? branchInput.total_chairs ?? normParent.normal_chairs_count ?? 5;
    const vipChairs = branchInput.vip_chairs_count ?? normParent.vip_chairs_count ?? 1;

    const newBranch: Salon = {
      ...normParent,
      id: branchId,
      tenant_uuid:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `tn-${branchId}-${Math.random().toString(36).slice(2, 8)}`,
      slug,
      brand_id: brandId,
      parent_slug: parentSlug,
      branch_number: nextNum,
      branch_label: branchInput.branch_label.trim() || `Branch ${nextNum} • ${branchInput.city}`,
      city: branchInput.city.trim() || parent.city,
      address: branchInput.address.trim() || `${branchInput.branch_label}, ${branchInput.city}`,
      normal_chairs_count: normalChairs,
      vip_chairs_count: vipChairs,
      total_chairs: normalChairs + vipChairs,
      whatsapp_number: fullBranchWa,
      branch_manager_whatsapp: fullBranchWa,
      branch_email: branchInput.branch_email?.trim() || '',
      phone: cleanPhone ? `+${callingCode} ${cleanPhone.slice(0, 5)} ${cleanPhone.slice(5)}` : '',
      opening_time: branchInput.opening_time || normParent.opening_time || '09:30',
      closing_time: branchInput.closing_time || normParent.closing_time || '21:00',
      weekly_off_day: branchInput.weekly_off_day !== undefined ? branchInput.weekly_off_day : normParent.weekly_off_day,
      google_maps_url: branchInput.google_maps_url !== undefined ? branchInput.google_maps_url : normParent.google_maps_url,
      branch_pin: branchInput.branch_pin && /^\d{4}$/.test(branchInput.branch_pin) ? branchInput.branch_pin : '1234',
      owner_pin: branchInput.branch_pin && /^\d{4}$/.test(branchInput.branch_pin) ? branchInput.branch_pin : '1234',
      owner_master_pin: normParent.owner_master_pin || '9999',
      domain: `${slug.replace(/-/g, '')}.in`,
    };

    this.state.salons.push(newBranch);

    if (branchInput.clone_parent_menu !== false) {
      // Clone parent's services, staff & inventory so the new branch works out-of-the-box
      const parentServices = this.getServices(parent.id);
      parentServices.forEach((srv, idx) => {
        this.state.services.push({
          ...srv,
          id: `${branchId}-srv-${idx}-${Date.now().toString().slice(-3)}`,
          salon_id: branchId,
        });
      });

      const parentStaff = this.getStaff(parent.id).filter((st) => st.employment_status !== 'left');
      parentStaff.forEach((st, idx) => {
        this.state.staff.push({
          ...st,
          id: `${branchId}-st-${idx}-${Date.now().toString().slice(-3)}`,
          salon_id: branchId,
        });
      });

      const parentInv = this.getInventory(parent.id);
      parentInv.forEach((inv, idx) => {
        this.state.inventory.push({
          ...inv,
          id: `${branchId}-inv-${idx}-${Date.now().toString().slice(-3)}`,
          salon_id: branchId,
        });
      });
    }

    this.addSuperAdminLog(
      `Added ${newBranch.branch_label} to ${parent.name} (${tier})`,
      'completion'
    );
    this.saveToLocalStorage();
    return { salon: normalizeSalon(newBranch) };
  }

  public updateSalonReels(salonId: string, reels: InstagramReel[]): InstagramReel[] {
    this.state.reels = this.state.reels.filter((r) => r.salon_id !== salonId);
    this.state.reels.push(...reels);
    this.saveToLocalStorage();
    return reels;
  }

  /**
   * Super-Admin Pitch Mode: Instant Live Demo Generator with TS & AP Regional Presets
   */
  public createCustomSalon(input: {
    name: string;
    city: string;
    whatsapp_number: string;
    total_chairs: number;
    primary_color: string;
    logo_url?: string;
    forcedSlug?: string;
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
    opening_time?: string;
    closing_time?: string;
    weekly_off_day?: string;
    address?: string;
    branch_label?: string;
    branch_email?: string;
    branch_pin?: string;
    architect_skin?: ArchitectSkin;
    tagline?: string;
    google_rating?: number;
    google_reviews_count?: number;
    receptionist_pin?: string;
    owner_master_pin?: string;
  }): Salon {
    const slug =
      input.forcedSlug ||
      input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') ||
      `salon-${Date.now()}`;

    // Clear any tombstone so recreated salons persist across reloads
    this.clearDeletedTombstone(slug);
    if (input.name) {
      const nameSlug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      this.clearDeletedTombstone(nameSlug);
    }

    const preset = REGIONAL_PRESETS[input.city] || REGIONAL_PRESETS['Hyderabad'];
    const callingCode = input.calling_code || '91';
    const cleanBranchDigits = (input.branch_manager_whatsapp || input.whatsapp_number || '').replace(/\D/g, '').replace(/^0+/, '');
    const cleanOwnerDigits = (input.owner_whatsapp || '').replace(/\D/g, '').replace(/^0+/, '');
    const fullBranchWa = cleanBranchDigits
      ? (cleanBranchDigits.length > 10 && cleanBranchDigits.startsWith(callingCode)
          ? cleanBranchDigits
          : `${callingCode}${cleanBranchDigits.slice(-10)}`)
      : '';
    const fullOwnerWa = cleanOwnerDigits
      ? (cleanOwnerDigits.length > 10 && cleanOwnerDigits.startsWith(callingCode)
          ? cleanOwnerDigits
          : `${callingCode}${cleanOwnerDigits.slice(-10)}`)
      : '';
    const clean10 = cleanBranchDigits.slice(-10);
    const salonId = `salon-${slug}-${Date.now().toString().slice(-4)}`;
    this.clearDeletedTombstone(salonId);
    const normalChairs = input.normal_chairs_count ?? input.total_chairs ?? 5;
    const vipChairs = input.vip_chairs_count ?? 1;

    // Check if slug already exists; update or create
    const existing = this.state.salons.find((s) => s.slug === slug);
    if (existing) {
      this.clearDeletedTombstone(existing.slug);
      this.clearDeletedTombstone(existing.id);
      if (existing.brand_id) this.clearDeletedTombstone(existing.brand_id);
      existing.name = input.name;
      existing.city = input.city.trim() || preset.city;
      existing.address = input.address?.trim() || '';
      if (input.tagline !== undefined) existing.tagline = input.tagline.trim();
      if (input.branch_label !== undefined) existing.branch_label = input.branch_label;
      if (input.branch_pin !== undefined) existing.branch_pin = input.branch_pin;
      existing.whatsapp_number = fullBranchWa;
      existing.branch_manager_whatsapp = fullBranchWa;
      if (fullOwnerWa) existing.owner_whatsapp = fullOwnerWa;
      if (input.google_maps_url !== undefined) existing.google_maps_url = input.google_maps_url;
      if (input.normal_chair_image_url !== undefined) existing.normal_chair_image_url = input.normal_chair_image_url;
      if (input.vip_chair_image_url !== undefined) existing.vip_chair_image_url = input.vip_chair_image_url;
      if (input.storefront_mode !== undefined) existing.storefront_mode = input.storefront_mode;
      if (input.interior_photo_url !== undefined) existing.interior_photo_url = input.interior_photo_url;
      if (input.member_discount_percent !== undefined) existing.member_discount_percent = input.member_discount_percent;
      if (input.gst_percent !== undefined) existing.gst_percent = input.gst_percent;
      if (input.logo_is_dark_ink !== undefined) existing.logo_is_dark_ink = input.logo_is_dark_ink;
      if (input.pwa_icon_url !== undefined) existing.pwa_icon_url = input.pwa_icon_url;
      if (input.opening_time !== undefined) existing.opening_time = input.opening_time;
      if (input.closing_time !== undefined) existing.closing_time = input.closing_time;
      if (input.weekly_off_day !== undefined) existing.weekly_off_day = input.weekly_off_day;
      existing.phone = clean10 ? `+${callingCode} ${clean10.slice(0, 5)} ${clean10.slice(5)}` : '';
      existing.normal_chairs_count = normalChairs;
      existing.vip_chairs_count = vipChairs;
      existing.total_chairs = normalChairs + vipChairs;
      existing.vip_chair_label = input.vip_chair_label || 'VIP Chair';
      existing.vip_chair_surcharge = input.vip_chair_surcharge ?? 200;
      existing.primary_color = input.primary_color;
      if (input.logo_url !== undefined && input.logo_url !== '') {
        existing.logo_url = input.logo_url;
      }
      this.saveToLocalStorage();
      return existing;
    }

    const newSalon: Salon = {
      id: salonId,
      tenant_uuid:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `tn-${salonId}-${Math.random().toString(36).slice(2, 8)}`,
      slug,
      name: input.name,
      tagline: input.tagline?.trim() || `Premier Hair, Skin & Wellness Studio in ${input.city.trim() || preset.city}`,
      city: input.city.trim() || preset.city,
      address: input.address?.trim() || '',
      branch_label: input.branch_label?.trim() || `Flagship Studio • ${input.city.trim() || preset.city}`,
      branch_email: input.branch_email?.trim() || '',
      branch_pin: input.branch_pin || '1234',
      receptionist_pin: input.receptionist_pin || '1234',
      owner_master_pin: input.owner_master_pin || '9999',
      owner_pin: input.owner_master_pin || '9999',
      phone: clean10 ? `+${callingCode} ${clean10.slice(0, 5)} ${clean10.slice(5)}` : '',
      whatsapp_number: fullBranchWa,
      branch_manager_whatsapp: fullBranchWa,
      owner_whatsapp: fullOwnerWa,
      google_maps_url: input.google_maps_url || '',
      normal_chair_image_url: input.normal_chair_image_url || '',
      vip_chair_image_url: input.vip_chair_image_url || '',
      hide_stock_lookbook: Boolean(input.hide_stock_lookbook),
      storefront_mode: input.storefront_mode || 'editorial_2d',
      interior_photo_url: input.interior_photo_url || '',
      member_discount_percent: input.member_discount_percent ?? 0,
      gst_percent: input.gst_percent ?? 0,
      logo_is_dark_ink: input.logo_is_dark_ink ?? false,
      pwa_icon_url: input.pwa_icon_url || '',
      primary_color: input.primary_color || preset.defaultColor,
      secondary_color: input.secondary_color || '#d97706',
      shade_palette: input.shade_palette || 'obsidian-gold',
      architect_skin: input.architect_skin || 'editorial_vogue',
      launch_mode: input.launch_mode || 'demo',
      custom_domain: input.custom_domain || '',
      ssl_status: input.custom_domain ? 'Active' : 'Custom',
      pinelabs_enabled: Boolean(input.pinelabs_enabled),
      pinelabs_payment_mode: input.pinelabs_payment_mode || 'pay_at_salon',
      pinelabs_advance_type: input.pinelabs_advance_type || 'flat',
      pinelabs_advance_amount: input.pinelabs_advance_amount ?? 199,
      pinelabs_fee_rule: input.pinelabs_fee_rule || 'absorb',
      pinelabs_merchant_id: input.pinelabs_merchant_id || '',
      pinelabs_client_id: input.pinelabs_client_id || '',
      upi_id: input.upi_id || '',
      upi_payee_name: input.upi_payee_name || '',
      lookbook_json: JSON.parse(JSON.stringify(DEFAULT_LOOKBOOK_ITEMS)),
      packages_json: JSON.parse(JSON.stringify(DEFAULT_SALON_PACKAGES)),
      audit_logs_json: [],
      staff_salary_json: [],
      consent_waivers_json: [],
      wallet_balances_json: [],
      logo_url: input.logo_url || '',
      hero_banner_url: SEED_SALONS[0].hero_banner_url,
      google_rating: input.google_rating ?? 4.9,
      google_reviews_count: input.google_reviews_count ?? 0,
      total_chairs: normalChairs + vipChairs,
      normal_chairs_count: normalChairs,
      vip_chairs_count: vipChairs,
      vip_chair_label: input.vip_chair_label || 'VIP Chair',
      vip_chair_surcharge: input.vip_chair_surcharge ?? 200,
      country_code: input.country_code || 'IN',
      currency_code: input.currency_code || 'INR',
      currency_symbol: input.currency_symbol || '₹',
      calling_code: callingCode,
      timezone: input.timezone || 'Asia/Kolkata',
      tax_label: input.tax_label || 'Includes GST',
      loyalty_target_visits: 5,
      loyalty_reward_text: '1 Free Hair Spa or Hydra Clean-Up',
      min_loyalty_bill_inr: input.min_loyalty_bill_inr ?? 499,
      opening_time: input.opening_time || '09:30',
      closing_time: input.closing_time || '21:00',
      weekly_off_day: input.weekly_off_day || '',
      slot_interval_minutes: 30,
      domain: `${slug.replace(/-/g, '')}.in`,
      plan_tier: input.plan_tier || 'Autopilot Growth Partner',
      plan_billing: input.plan_billing || 'Yearly',
      plan_amount: input.plan_amount ?? 42999,
      subscription_expires_at:
        input.subscription_expires_at || getISTDateString(new Date(Date.now() + 90 * 86400000)),
      grace_buffer_days: 5,
      agency_whatsapp: '',
      renewal_date:
        input.subscription_expires_at || getISTDateString(new Date(Date.now() + 90 * 86400000)),
      logo_blend_white: true,
      meta_title: REGIONAL_PRESETS[input.city]
        ? preset.metaTitleTemplate.replace('{name}', input.name)
        : `${input.name} | Luxury Salon & Spa in ${input.city.trim()}`,
      meta_description: REGIONAL_PRESETS[input.city]
        ? preset.metaDescTemplate.replace('{name}', input.name)
        : `Book signature hair, skin, nails, and VIP lounge treatments at ${input.name} in ${input.city.trim()}.`,
      google_review_url: `https://g.page/r/${slug}/review`,
      feature_flags: input.feature_flags || {
        enable_chairs: true,
        enable_staff_tiers: true,
        enable_inventory: true,
        enable_loyalty: true,
        enable_instagram: true,
        enable_ai_advisor: true,
      },
    };

    this.state.salons.unshift(newSalon);

    // Purge any stale child data for this slug or salonId before re-populating
    this.state.services = this.state.services.filter((s) => s.salon_id !== salonId && !s.id.startsWith(`srv-${slug}-`));
    this.state.staff = this.state.staff.filter((s) => s.salon_id !== salonId && !s.id.startsWith(`staff-${slug}-`));
    this.state.inventory = this.state.inventory.filter((i) => i.salon_id !== salonId && !i.id.startsWith(`inv-${slug}-`));
    this.state.bookings = this.state.bookings.filter((b) => b.salon_id !== salonId);

    // Populate regional TS/AP services or custom/bulk starter services for this salon
    const sourceServices =
      input.services_override && input.services_override.length > 0
        ? input.services_override
        : preset.services;
    const newServices: Service[] = sourceServices.map((srv, idx) => ({
      ...srv,
      id: `srv-${slug}-${idx + 1}`,
      salon_id: salonId,
    }));
    this.state.services.push(...newServices);
    newSalon.services_json = newServices;

    // Clone & bind permanent stylists across all chairs (Regular + VIP)
    const desiredStaffCount = Math.max(3, normalChairs + vipChairs);
    const newStaff: Staff[] = Array.from({ length: desiredStaffCount }, (_, idx) => {
      const st = SEED_STAFF[idx % SEED_STAFF.length];
      return {
        ...st,
        id: `staff-${slug}-${idx + 1}`,
        salon_id: salonId,
        name: idx < SEED_STAFF.length ? st.name : `${st.name.split(' ')[0]} ${idx + 1}`,
        chair_number: idx + 1,
        is_available: true,
        duty_status: 'full_present',
        pay_model: st.pay_model || 'salary',
        base_salary_monthly: st.base_salary_monthly || (st.tier === 'Senior Expert' ? 32000 : st.tier === 'Intermediate' ? 22000 : 15000),
        incentive_percent: st.incentive_percent || 0,
        leave_deduction_per_day: st.leave_deduction_per_day || 600,
      };
    });
    this.state.staff.push(...newStaff);
    newSalon.staff_json = newStaff;

    // Clone inventory or bulk/niche starter inventory
    const sourceInv =
      input.inventory_override && input.inventory_override.length > 0
        ? input.inventory_override
        : SEED_INVENTORY;
    const newInv: ProductInventory[] = sourceInv.map((inv, idx) => ({
      ...inv,
      id: `inv-${slug}-${idx + 1}`,
      salon_id: salonId,
    }));
    this.state.inventory.push(...newInv);
    newSalon.inventory_json = newInv;

    // Clone reels
    const newReels: InstagramReel[] = SEED_REELS.map((r, idx) => ({
      ...r,
      id: `reel-${slug}-${idx + 1}`,
      salon_id: salonId,
    }));
    this.state.reels.push(...newReels);

    this.addLog(
      salonId,
      `Launched white-label demo for ${input.name} (${input.address?.trim() || input.city}) with ${newServices.length} regional services`,
      'completion'
    );
    this.addSuperAdminLog(
      `Created custom salon demo: ${input.name} (${preset.city}, ${input.total_chairs} chairs)`,
      'completion'
    );

    this.saveToLocalStorage();
    return normalizeSalon(newSalon);
  }

  public getStaff(salonId: string): Staff[] {
    const list = this.state.staff.filter((s) => s.salon_id === salonId);
    return list.length > 0 ? list : this.state.staff.filter((s) => s.salon_id === SEED_SALONS[0].id);
  }

  public getServices(salonId: string, category?: string): Service[] {
    let list = this.state.services.filter((s) => s.salon_id === salonId);
    if (list.length === 0) {
      list = this.state.services.filter((s) => s.salon_id === SEED_SALONS[0].id);
    }
    if (category && category !== 'All') {
      list = list.filter((s) => s.category === category);
    }
    return list;
  }

  public getBookings(salonId: string, date?: string): Booking[] {
    return this.state.bookings.filter((b) => {
      const matchesSalon = b.salon_id === salonId;
      const matchesDate = date ? b.booking_date === date : true;
      return matchesSalon && matchesDate;
    });
  }

  public getAllBookings(salonId: string): Booking[] {
    return this.state.bookings.filter((b) => b.salon_id === salonId);
  }

  public getInventory(salonId: string): ProductInventory[] {
    const list = this.state.inventory.filter((i) => i.salon_id === salonId);
    return list.length > 0 ? list : this.state.inventory.filter((i) => i.salon_id === SEED_SALONS[0].id);
  }

  public getAutopilotLogs(salonId: string): AutopilotLog[] {
    return this.state.logs.filter((l) => l.salon_id === salonId || !l.salon_id);
  }

  private getBrandSalonIds(salonId: string): string[] {
    const salon = this.state.salons.find((s) => s.id === salonId);
    if (!salon) return [salonId];
    const brandId = salon.brand_id || salon.id;
    return this.state.salons
      .filter((s) => (s.brand_id || s.id) === brandId)
      .map((s) => s.id);
  }

  public getAllLoyalty(salonId: string): LoyaltyRecord[] {
    const brandIds = this.getBrandSalonIds(salonId);
    return this.state.loyalty.filter((l) => brandIds.includes(l.salon_id));
  }

  public addService(
    salonId: string,
    srvData: Omit<Service, 'id' | 'salon_id'>
  ): Service {
    const newSrv: Service = {
      ...srvData,
      id: `srv-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      salon_id: salonId,
      is_hidden: false,
    };
    this.state.services.unshift(newSrv);
    this.addLog(salonId, `Added new service: ${newSrv.name} (₹${newSrv.price})`, 'completion');
    this.saveToLocalStorage();
    return newSrv;
  }

  public updateService(serviceId: string, updates: Partial<Service>): Service | null {
    const srv = this.state.services.find((s) => s.id === serviceId);
    if (!srv) return null;
    Object.assign(srv, updates);
    this.saveToLocalStorage();
    return srv;
  }

  public deleteService(serviceId: string): boolean {
    const idx = this.state.services.findIndex((s) => s.id === serviceId);
    if (idx === -1) return false;
    const removed = this.state.services[idx];
    this.state.services.splice(idx, 1);
    this.addLog(removed.salon_id, `Removed service from menu: ${removed.name}`, 'completion');
    this.saveToLocalStorage();
    return true;
  }

  public addProduct(
    salonId: string,
    prodData: Omit<ProductInventory, 'id' | 'salon_id'>
  ): ProductInventory {
    const newProd: ProductInventory = {
      ...prodData,
      id: `inv-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      salon_id: salonId,
      is_hidden: false,
    };
    this.state.inventory.unshift(newProd);
    this.addLog(salonId, `Added new inventory item: ${newProd.name} (${newProd.stock_units} units)`, 'stock');
    this.saveToLocalStorage();
    return newProd;
  }

  public updateProduct(productId: string, updates: Partial<ProductInventory>): ProductInventory | null {
    const prod = this.state.inventory.find((p) => p.id === productId);
    if (!prod) return null;
    Object.assign(prod, updates);
    this.saveToLocalStorage();
    return prod;
  }

  public applySupplierToAllProducts(
    salonId: string,
    supplierName: string,
    supplierWhatsapp: string
  ): ProductInventory[] {
    const updated: ProductInventory[] = [];
    this.state.inventory.forEach((p) => {
      if (p.salon_id === salonId) {
        p.supplier_name = supplierName;
        p.supplier_whatsapp = supplierWhatsapp;
        updated.push(p);
      }
    });
    this.addLog(
      salonId,
      `Applied supplier ${supplierName || 'contact'} to all ${updated.length} products`,
      'stock'
    );
    this.saveToLocalStorage();
    return updated;
  }

  /**
   * Safe Unlink Integrity:
   * Deleting a product automatically unlinks it from any service (`linked_product_id = undefined`)
   * so chair auto-completion never crashes.
   */
  public deleteProduct(productId: string): boolean {
    const idx = this.state.inventory.findIndex((p) => p.id === productId);
    if (idx === -1) return false;
    const removed = this.state.inventory[idx];
    this.state.inventory.splice(idx, 1);

    this.state.services.forEach((srv) => {
      if (srv.linked_product_id === productId) {
        srv.linked_product_id = undefined;
      }
    });

    this.addLog(
      removed.salon_id,
      `Deleted product ${removed.name} & safely unlinked from services`,
      'stock'
    );
    this.saveToLocalStorage();
    return true;
  }

  public toggleStaffAvailability(staffId: string, isAvailable: boolean): Staff | null {
    const member = this.state.staff.find((s) => s.id === staffId);
    if (!member) return null;
    member.is_available = isAvailable;
    member.duty_status = isAvailable ? 'full_present' : 'full_holiday';
    this.addLog(
      member.salon_id,
      `${member.name} marked as ${isAvailable ? 'Full Day Present' : 'Full Day Holiday'}`,
      'completion'
    );
    this.saveToLocalStorage();
    return member;
  }

  public updateStaffDuty(
    staffId: string,
    duty_status: StaffDutyStatus,
    holiday_note?: string,
    half_day_cutoff?: string
  ): Staff | null {
    const member = this.state.staff.find((s) => s.id === staffId);
    if (!member) return null;
    member.duty_status = duty_status;
    member.is_available = duty_status !== 'full_holiday';
    if (holiday_note !== undefined) member.holiday_note = holiday_note;
    if (half_day_cutoff) member.half_day_cutoff = half_day_cutoff;
    const labels: Record<StaffDutyStatus, string> = {
      full_present: 'Full Day Present',
      first_half_present: '1st Half Only',
      second_half_present: '2nd Half Only',
      full_holiday: 'Full Day Holiday',
    };
    this.addLog(
      member.salon_id,
      `${member.name} duty updated to ${labels[duty_status]}`,
      'completion'
    );
    this.saveToLocalStorage();
    return member;
  }

  public addStaff(
    salonId: string,
    staffData: Omit<Staff, 'id' | 'salon_id' | 'rating' | 'experience_years' | 'avatar_url' | 'specialties' | 'is_available' | 'employment_status'>
  ): Staff {
    const surcharge =
      staffData.tier === 'Senior Expert' ? 250 : staffData.tier === 'Intermediate' ? 100 : 0;
    const newMember: Staff = {
      ...staffData,
      id: `staff-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      salon_id: salonId,
      rating: 4.8,
      experience_years: staffData.tier === 'Senior Expert' ? 7 : staffData.tier === 'Intermediate' ? 4 : 1,
      avatar_url:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80',
      specialties: ['Precision Styling', 'Client Consultation'],
      tier_surcharge: staffData.tier_surcharge ?? surcharge,
      is_available: true,
      employment_status: 'active',
      joined_date: staffData.joined_date || getISTDateString(),
      salary_amount: staffData.salary_amount ?? staffData.base_salary_monthly ?? 18000,
      base_salary_monthly: staffData.salary_amount ?? staffData.base_salary_monthly ?? 18000,
      pay_cycle: staffData.pay_cycle || 'Monthly',
      payout_day: staffData.payout_day || '5th',
    };
    this.state.staff.unshift(newMember);
    const parentSalon = this.state.salons.find((s) => s.id === salonId);
    if (parentSalon) {
      parentSalon.staff_json = this.getStaff(salonId);
    }
    this.addLog(salonId, `New staff joined: ${newMember.name} (${newMember.tier})`, 'completion');
    this.saveToLocalStorage();
    return newMember;
  }

  public updateStaffMember(staffId: string, updates: Partial<Staff>): Staff | null {
    const member = this.state.staff.find((s) => s.id === staffId);
    if (!member) return null;
    Object.assign(member, updates);
    if (typeof updates.salary_amount === 'number') {
      member.base_salary_monthly = updates.salary_amount;
    } else if (typeof updates.base_salary_monthly === 'number') {
      member.salary_amount = updates.base_salary_monthly;
    }
    const parentSalon = this.state.salons.find((s) => s.id === member.salon_id);
    if (parentSalon) {
      parentSalon.staff_json = this.getStaff(member.salon_id);
    }
    this.saveToLocalStorage();
    return member;
  }

  public markStaffLeft(staffId: string): Staff | null {
    const member = this.state.staff.find((s) => s.id === staffId);
    if (!member) return null;
    member.employment_status = 'left';
    member.is_available = false;
    this.addLog(
      member.salon_id,
      `${member.name} archived to Ex-Staff Archive (historical logs preserved)`,
      'completion'
    );
    this.saveToLocalStorage();
    return member;
  }

  /**
   * 1-Tap Verify Arrival & Start Chair Timer (Anti-Fraud Gate for Online Bookings)
   */
  public verifyArrivalAndStartChair(bookingId: string): Booking | null {
    const booking = this.state.bookings.find((b) => b.id === bookingId);
    if (!booking) return null;

    const now = Date.now();
    const isoNow = new Date(now).toISOString();
    booking.arrival_verified = true;
    booking.status = 'in_chair';
    booking.started_at = isoNow;
    booking.arrived_at = booking.arrived_at || isoNow;
    booking.timer_end_at = new Date(now + booking.duration_minutes * 60000).toISOString();

    this.addLog(
      booking.salon_id,
      `Verified arrival for ${booking.customer_name} • Started Chair #${booking.chair_number} (${booking.duration_minutes}m)`,
      'completion',
      booking.chair_number
    );

    this.saveToLocalStorage();
    return booking;
  }

  /**
   * Auto-verify arrival when customer scans Chair Mirror QR (?chair=X)
   */
  public verifyMirrorQR(salonId: string, chairNumber: number, bookingIdOrPhone?: string): Booking | null {
    const today = getISTDateString();
    const cleanQuery = (bookingIdOrPhone || '').trim();
    const cleanPhone = cleanQuery.replace(/\D/g, '').slice(-10);

    const pending =
      (cleanQuery
        ? this.state.bookings.find(
            (b) =>
              b.salon_id === salonId &&
              b.status === 'confirmed' &&
              (b.id === cleanQuery || (cleanPhone.length === 10 && b.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone))
          )
        : undefined) ||
      this.state.bookings.find(
        (b) =>
          b.salon_id === salonId &&
          b.chair_number === chairNumber &&
          b.booking_date === today &&
          b.status === 'confirmed'
      );
    if (pending) {
      pending.chair_number = chairNumber;
      return this.verifyArrivalAndStartChair(pending.id);
    }
    return null;
  }

  /**
   * Inverted Reception QR & Dual 4-Digit Backup PIN Check-In with Strict 1-Time Anti-Fraud Shields
   */
  public verifyReceptionCheckIn(params: {
    salonId: string;
    phone?: string;
    bookingId?: string;
    deskCode?: string;
    customerPin?: string;
    method: 'google_lens' | 'in_app_scanner' | 'desk_code_pin' | 'reception_customer_pin';
  }): {
    success: boolean;
    booking?: Booking;
    onTimeEarned?: boolean;
    alreadyCheckedIn?: boolean;
    windowBlocked?: boolean;
    message: string;
  } {
    const today = getISTDateString();
    const cleanPhone = (params.phone || '').replace(/\D/g, '').slice(-10);

    // 1. Validate Daily Rotating Desk Code for QR / Desk Code check-ins
    if (
      params.method === 'google_lens' ||
      params.method === 'in_app_scanner' ||
      params.method === 'desk_code_pin'
    ) {
      const expectedDeskCode = getDailyDeskCode(params.salonId, today);
      if (!params.deskCode || params.deskCode.trim() !== expectedDeskCode) {
        return {
          success: false,
          message: 'Invalid or expired Reception Desk Code. Please scan today\'s Reception Desk QR.',
        };
      }
    }

    const matchesBooking = (b: Booking) => {
      if (b.salon_id !== params.salonId) return false;
      if (params.bookingId && b.id === params.bookingId) return true;
      if (cleanPhone.length === 10 && b.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone) {
        return true;
      }
      return false;
    };

    // 2. Today's Active Booking Lock + One-Time Burn Check
    const confirmedToday = this.state.bookings.find(
      (b) => matchesBooking(b) && b.booking_date === today && b.status === 'confirmed' && !b.arrival_verified
    );

    if (!confirmedToday) {
      const burnedToday = this.state.bookings.find(
        (b) =>
          matchesBooking(b) &&
          b.booking_date === today &&
          (b.status === 'in_chair' || b.status === 'completed' || b.arrival_verified)
      );
      if (burnedToday) {
        return {
          success: false,
          alreadyCheckedIn: true,
          booking: burnedToday,
          message: 'Already Checked In (1-Time Scan Burned): Your chair timer is already active or completed.',
        };
      }
      return {
        success: false,
        message: 'No active booking found for today at this branch for that mobile number.',
      };
    }

    // 3. Personal 4-Digit Customer PIN verification (when Reception verifies customer PIN)
    if (params.method === 'reception_customer_pin') {
      const expectedPin = getCustomerCheckinPin(confirmedToday.id, confirmedToday.customer_phone);
      if (!params.customerPin || params.customerPin.trim() !== expectedPin) {
        return {
          success: false,
          message: 'Invalid 4-digit Customer Check-In PIN.',
        };
      }
    }

    // 4. Arrival Window (-45 mins to +30 mins) & On-Time Bonus Lock (<= slot time)
    const [hh = '00', mm = '00'] = (confirmedToday.booking_time || '00:00').split(':');
    const slotMs = new Date(`${confirmedToday.booking_date}T${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:00+05:30`).getTime();
    const diffMins = (Date.now() - slotMs) / 60000;

    if (!Number.isNaN(diffMins)) {
      if (diffMins < -45) {
        return {
          success: false,
          windowBlocked: true,
          message: `Too early to check in. Check-in opens 45 mins before your ${confirmedToday.booking_time} slot.`,
        };
      }
      if (diffMins > 30) {
        return {
          success: false,
          windowBlocked: true,
          message: `Arrival window (+30 mins) passed for ${confirmedToday.booking_time}. Please ask Reception to reschedule.`,
        };
      }
    }

    const onTimeEarned = !Number.isNaN(diffMins) ? diffMins <= 0 : true;
    const started = this.verifyArrivalAndStartChair(confirmedToday.id);
    if (!started) {
      return {
        success: false,
        message: 'Could not start chair session. Please ask Reception.',
      };
    }

    started.checkin_method = params.method;
    started.on_time_bonus_earned = onTimeEarned;
    this.addLog(
      params.salonId,
      `Verified Check-In (${params.method.replace(/_/g, ' ')}): ${started.customer_name} seated at Chair #${started.chair_number}${onTimeEarned ? ' • On-Time Bonus Unlocked' : ''}`,
      'walkin',
      started.chair_number
    );
    this.saveToLocalStorage();

    return {
      success: true,
      booking: started,
      onTimeEarned,
      message: `Checked in to Chair #${started.chair_number}!${onTimeEarned ? ' On-Time Arrival Bonus unlocked.' : ''}`,
    };
  }

  public rescheduleBooking(bookingId: string, newDate: string, newTime: string): Booking | null {
    const booking = this.state.bookings.find((b) => b.id === bookingId);
    if (!booking || booking.status === 'completed' || booking.status === 'cancelled') return null;

    const oldSlot = `${booking.booking_date} ${booking.booking_time}`;
    const occ = this.getSlotOccupancy(booking.salon_id, newDate, newTime);
    const assignedChair = occ.availableChairs[0] ?? booking.chair_number;

    booking.rescheduled_from = oldSlot;
    booking.rescheduled_at = new Date().toISOString();
    booking.booking_date = newDate;
    booking.booking_time = newTime;
    booking.chair_number = assignedChair;
    booking.status = 'confirmed';

    this.addLog(
      booking.salon_id,
      `Rescheduled by Client: ${booking.customer_name} (${oldSlot} -> ${newDate} ${newTime}, Chair #${assignedChair})`,
      'completion',
      assignedChair
    );
    this.saveToLocalStorage();
    return booking;
  }

  public updateBookingStatus(bookingId: string, status: BookingStatus): Booking | null {
    const booking = this.state.bookings.find((b) => b.id === bookingId);
    if (!booking) return null;

    if (status === 'in_chair' && booking.status !== 'in_chair') {
      return this.verifyArrivalAndStartChair(bookingId);
    }

    if (status === 'completed' && booking.status !== 'completed') {
      return this.completeChairAutopilot(bookingId);
    }

    booking.status = status;
    this.saveToLocalStorage();
    return booking;
  }

  public addMidServiceToBooking(
    bookingId: string,
    serviceInput: string | { id: string; name: string; price: number; duration_minutes?: number }
  ): Booking | null {
    const booking = this.state.bookings.find((b) => b.id === bookingId);
    if (!booking || booking.invoice_locked || booking.status === 'completed') return null;

    const srv =
      typeof serviceInput === 'string'
        ? this.state.services.find((s) => s.id === serviceInput)
        : this.state.services.find((s) => s.id === serviceInput.id) || serviceInput;
    if (!srv) return null;

    const salon = this.state.salons.find((s) => s.id === booking.salon_id) || this.state.salons[0];
    const gstPct = salon.gst_percent ?? 0;

    // Lock exact unit prices of existing services before appending add-on
    let existingPrices =
      booking.service_prices && booking.service_prices.length === booking.service_ids.length
        ? [...booking.service_prices]
        : booking.service_ids.map((id, idx) => {
            const match =
              this.state.services.find((s) => s.id === id) ||
              this.state.services.find((s) => s.name === booking.service_names[idx]);
            return match?.price ?? 0;
          });

    // Fallback if existing services were newly created & not yet in mockStore.state.services
    const existingSum = existingPrices.reduce((sum, p) => sum + p, 0);
    if (existingSum === 0 && (booking.gross_service_total || booking.total_price) > 0 && existingPrices.length > 0) {
      const baseGross =
        booking.gross_service_total && booking.gross_service_total > 0
          ? booking.gross_service_total
          : gstPct > 0
          ? Math.round(booking.total_price / (1 + gstPct / 100))
          : booking.total_price;
      existingPrices = existingPrices.map((_, i) => (i === 0 ? baseGross : 0));
    }

    booking.service_ids = [...booking.service_ids, srv.id];
    booking.service_names = [...booking.service_names, srv.name];
    const nextPrices = [...existingPrices, srv.price ?? 0];
    booking.service_prices = nextPrices;
    booking.added_service_ids = [...(booking.added_service_ids || []), srv.id];
    booking.duration_minutes = (booking.duration_minutes || 0) + (srv.duration_minutes || 15);

    const grossTotal = nextPrices.reduce((sum, p) => sum + p, 0);
    booking.gross_service_total = grossTotal;
    const promoDisc = booking.discount_amount || 0;
    const taxable = Math.max(0, grossTotal - promoDisc);
    const gstAmount = Math.round((taxable * gstPct) / 100);
    booking.total_price = taxable + gstAmount;

    if (booking.status === 'in_chair' && !booking.service_finished && booking.timer_end_at) {
      const currentEnd = new Date(booking.timer_end_at).getTime();
      const base = Math.max(Date.now(), Number.isNaN(currentEnd) ? Date.now() : currentEnd);
      booking.timer_end_at = new Date(base + (srv.duration_minutes || 15) * 60000).toISOString();
    }

    this.addLog(
      booking.salon_id,
      `Mid-Service Add-On: +${srv.name} (₹${srv.price}) added to ${booking.customer_name} on Chair #${booking.chair_number}`,
      'completion',
      booking.chair_number
    );
    this.saveToLocalStorage();
    return booking;
  }

  public settleChairInvoice(params: {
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
  }): { success: boolean; booking?: Booking; loyaltyRecord?: LoyaltyRecord | null; message: string } {
    const booking = this.state.bookings.find((b) => b.id === params.bookingId);
    if (!booking) return { success: false, message: 'Booking not found.' };
    if (booking.invoice_locked) {
      return { success: false, booking, message: 'Invoice is SETTLED_LOCKED and cannot be modified.' };
    }

    const splitSum = params.paymentSplit.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    if (params.netBalanceDue > 0 && Math.abs(splitSum - params.netBalanceDue) > 1) {
      return {
        success: false,
        message: `Counter payment split (₹${splitSum}) must equal Net Payable Amount (₹${params.netBalanceDue}).`,
      };
    }

    const manualDisc = params.manualDiscountAmount || 0;
    const finalTotal = params.finalBilledAmount ?? params.totalInvoiceValue;

    booking.gross_service_total = params.grossTotal;
    booking.discount_amount = params.promoDiscount + manualDisc + params.deskDiscount;
    booking.promo_code_applied = params.promoCode || booking.promo_code_applied;
    booking.promo_loyalty_id = params.promoLoyaltyId;
    booking.manual_discount_percent = params.manualDiscountPercent || 0;
    booking.manual_discount_amount = manualDisc;
    booking.desk_discount_amount = params.deskDiscount;
    booking.desk_discount_reason = params.deskDiscountReason;
    booking.gst_amount = params.gstAmount;
    booking.cgst_amount = params.cgstAmount;
    booking.sgst_amount = params.sgstAmount;
    booking.calculated_total = params.calculatedTotal ?? params.totalInvoiceValue;
    booking.final_billed_amount = finalTotal;
    booking.total_price = finalTotal;
    booking.customer_gstin = params.customerGstin?.trim().toUpperCase() || undefined;
    booking.payment_split = params.paymentSplit.filter((p) => p.amount > 0);
    booking.invoice_locked = true;
    const settledCount = this.state.bookings.filter(
      (b) => b.salon_id === booking.salon_id && b.invoice_locked
    ).length;
    booking.invoice_number = `INV-${new Date().getFullYear()}-${String(1001 + settledCount).padStart(4, '0')}`;
    booking.settled_at = new Date().toISOString();
    booking.service_finished = true;
    booking.payment_status = 'paid_full';
    booking.price_override_reason = `Invoice:${booking.invoice_number}${
      params.calculatedTotal !== undefined && finalTotal !== params.calculatedTotal
        ? ` | Calc:${params.calculatedTotal} -> Final:${finalTotal}`
        : ''
    }`;

    if (params.promoLoyaltyId) {
      this.redeemLoyaltyCoupon(params.promoLoyaltyId);
    }

    const completed = this.completeChairAutopilot(booking.id);
    if (!completed) {
      return { success: false, message: 'Failed to finalize chair session.' };
    }

    const loyaltyRecord = this.checkLoyalty(completed.salon_id, completed.customer_phone);
    this.saveToLocalStorage();

    return {
      success: true,
      booking: completed,
      loyaltyRecord,
      message: `Invoice ${completed.invoice_number} settled & locked (SETTLED_LOCKED).`,
    };
  }

  public fastForwardChairTimer(bookingId: string): Booking | null {
    const booking = this.state.bookings.find((b) => b.id === bookingId);
    if (!booking) return null;
    const now = Date.now();
    const isoNow = new Date(now).toISOString();
    booking.arrival_verified = true;
    booking.status = 'in_chair';
    booking.service_finished = true;
    if (!booking.started_at) {
      booking.started_at = new Date(now - 60000).toISOString();
    }
    booking.timer_end_at = isoNow;
    this.addLog(
      booking.salon_id,
      `Service Finished — Payment Pending on Chair #${booking.chair_number} (${booking.customer_name})`,
      'completion',
      booking.chair_number
    );
    this.saveToLocalStorage();
    return booking;
  }

  public markServiceFinishedPendingPayment(bookingId: string): Booking | null {
    return this.fastForwardChairTimer(bookingId);
  }

  /**
   * AI Autopilot Engine with Dual Online + Walk-In Anti-Fraud Shield
   */
  public completeChairAutopilot(bookingId: string): Booking | null {
    const booking = this.state.bookings.find((b) => b.id === bookingId);
    if (!booking || booking.status === 'completed') return booking || null;

    const completedIso = new Date().toISOString();
    booking.status = 'completed';
    booking.timer_end_at = completedIso;
    booking.completed_at = completedIso;
    if (!booking.arrived_at) {
      booking.arrived_at = booking.started_at || booking.created_at || completedIso;
    }

    const salon = this.state.salons.find((s) => s.id === booking.salon_id) || this.state.salons[0];

    // 1. Deduct linked consumable products
    const deductedNames: string[] = [];
    const lowStockAlerts: string[] = [];

    booking.service_ids.forEach((srvId) => {
      const srv = this.state.services.find((s) => s.id === srvId);
      const inv = this.state.inventory.find(
        (item) =>
          (item.salon_id === salon.id) &&
          (item.id === srv?.linked_product_id || item.linked_service_ids.includes(srvId))
      );
      if (inv && inv.stock_units > 0) {
        inv.stock_units -= 1;
        deductedNames.push(`1x ${inv.name}`);
        if (inv.stock_units <= inv.low_stock_threshold) {
          lowStockAlerts.push(`${inv.name} (${inv.stock_units} left)`);
        }
      }
    });

    const stockMsg =
      deductedNames.length > 0 ? ` • Deducted ${deductedNames.join(', ')}` : '';

    // 2. Anti-Fraud Loyalty Gate: ONLY credit if arrival_verified === true
    if (!booking.arrival_verified && !booking.is_walkin) {
      this.addLog(
        booking.salon_id,
        `Completed ${booking.customer_name} (Unverified online booking — Loyalty +1 blocked by Anti-Fraud Shield)${stockMsg}`,
        'fraud',
        booking.chair_number
      );
      this.saveToLocalStorage();
      return booking;
    }

    // 3. Record qualifying loyalty visit (checks ₹499 min bill & 24h cooldown)
    const minBill = salon.min_loyalty_bill_inr ?? 499;
    const loyaltyRes = this.recordLoyaltyVisit(
      booking.salon_id,
      booking.customer_phone,
      booking.customer_name,
      booking.total_price,
      salon.loyalty_target_visits,
      minBill,
      booking.id,
      booking.service_names.join(', ')
    );

    let loyaltyMsg = '';
    if (loyaltyRes.blockedReason) {
      loyaltyMsg = ` • 🛡️ Anti-Fraud Shield: ${loyaltyRes.blockedReason}`;
    } else if (loyaltyRes.unlockedNewCoupon) {
      loyaltyMsg = ` • 🎉 Unlocked 5th-Visit Free Coupon (${loyaltyRes.record.coupon_code})!`;
    } else {
      loyaltyMsg = ` • +1 Loyalty Visit (${loyaltyRes.record.total_visits}/${salon.loyalty_target_visits})`;
    }

    this.addLog(
      booking.salon_id,
      `Auto-completed ${booking.customer_name}'s ${booking.service_names[0]}${stockMsg}${loyaltyMsg}`,
      loyaltyRes.blockedReason ? 'fraud' : loyaltyRes.unlockedNewCoupon ? 'coupon' : 'completion',
      booking.chair_number
    );

    if (lowStockAlerts.length > 0) {
      this.addLog(
        booking.salon_id,
        `Low Stock Alert: ${lowStockAlerts.join(', ')} — Reorder recommended`,
        'stock'
      );
    }

    this.saveToLocalStorage();
    return booking;
  }

  public validateUnifiedPromoCode(
    salonId: string,
    code: string,
    customerPhone: string,
    spendAmount: number,
    deviceId?: string,
    excludeBookingId?: string
  ): { valid: boolean; type?: 'vip_coupon' | 'referral'; discount: number; loyaltyId?: string; reason?: string } {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return { valid: false, discount: 0, reason: 'Please enter a VIP Coupon or Referral Code.' };
    const brandIds = this.getBrandSalonIds(salonId);
    const salon = this.state.salons.find((s) => s.id === salonId);
    const targetVisits = salon?.loyalty_target_visits || 5;

    // 1. Check VIP Loyalty Coupon first
    const vipMatch = this.state.loyalty.find(
      (l) => brandIds.includes(l.salon_id) && (l.coupon_code || '').toUpperCase() === cleanCode
    );
    if (vipMatch) {
      if (vipMatch.coupon_redeemed) {
        return { valid: false, discount: 0, reason: 'This VIP coupon has already been redeemed.' };
      }
      if ((vipMatch.total_visits || 0) < targetVisits) {
        return { valid: false, discount: 0, reason: 'VIP coupon is not unlocked yet.' };
      }
      if (vipMatch.coupon_expires_at && vipMatch.coupon_expires_at < getISTDateString()) {
        return { valid: false, discount: 0, reason: 'This VIP coupon has expired.' };
      }
      const cap = Math.max(200, Math.round((vipMatch.total_spend || 0) * 0.2));
      const discount = Math.min(cap, Math.max(0, spendAmount));
      return { valid: true, type: 'vip_coupon', discount, loyaltyId: vipMatch.id };
    }

    // 2. Otherwise validate Friend Referral Code (Anti-Scam Gates 1 & 2)
    const refRes = this.validateReferralCode(
      salonId,
      cleanCode,
      customerPhone,
      spendAmount,
      deviceId,
      excludeBookingId
    );
    return {
      ...refRes,
      type: refRes.valid ? 'referral' : undefined,
    };
  }

  public validateReferralCode(
    salonId: string,
    code: string,
    customerPhone: string,
    spendAmount: number,
    deviceId?: string,
    excludeBookingId?: string
  ): { valid: boolean; discount: number; reason?: string } {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return { valid: false, discount: 0, reason: 'Enter a referral code' };
    const cleanPhone = customerPhone.replace(/\D/g, '').slice(-10);
    const brandIds = this.getBrandSalonIds(salonId);
    const salon = this.state.salons.find((s) => s.id === salonId);
    const minRefBill = salon?.min_referral_bill_inr ?? 799;

    const referrerExists =
      cleanCode.startsWith('REF-') &&
      (this.state.loyalty.some((l) => brandIds.includes(l.salon_id) && l.referral_code === cleanCode) ||
        cleanCode.length >= 8);
    if (!referrerExists) {
      return { valid: false, discount: 0, reason: 'Invalid referral pass code.' };
    }

    // Gate 1: First-time visitor lock (no prior visits or non-cancelled bookings on phone or device)
    const hasPriorLoyalty = this.state.loyalty.some(
      (l) => brandIds.includes(l.salon_id) && l.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone && l.total_visits > 0
    );
    const hasPriorBooking = this.state.bookings.some(
      (b) =>
        b.id !== excludeBookingId &&
        brandIds.includes(b.salon_id) &&
        b.status !== 'cancelled' &&
        (b.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone || (deviceId && b.device_id === deviceId))
    );
    if (hasPriorLoyalty || hasPriorBooking) {
      return {
        valid: false,
        discount: 0,
        reason: 'Anti-Scam Gate 1: Referral passes are valid for first-time clients/devices only.',
      };
    }

    // Gate 2: Minimum Referral Bill (default ₹799+)
    if (spendAmount < minRefBill) {
      return {
        valid: false,
        discount: 0,
        reason: `Anti-Scam Gate 2: Minimum bill of ₹${minRefBill} required for ₹200 Referral Pass.`,
      };
    }

    return { valid: true, discount: 200 };
  }

  public recordLoyaltyVisit(
    salonId: string,
    phone: string,
    name: string,
    spendAmount = 0,
    targetVisits = 5,
    minBillThreshold = 499,
    bookingId = `BK-${Date.now()}`,
    treatmentName = 'Salon Service'
  ): { record: LoyaltyRecord; unlockedNewCoupon: boolean; blockedReason?: string } {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const todayIST = getISTDateString();
    const tLower = treatmentName.toLowerCase();
    const regrowthDays = /(keratin|color|botox|smoothen|balayage)/i.test(tLower)
      ? 60
      : /(facial|wax|clean)/i.test(tLower)
      ? 28
      : 18;
    const nextNudgeDate = getISTDateString(new Date(Date.now() + regrowthDays * 86400000));

    const brandIds = this.getBrandSalonIds(salonId);
    let record = this.state.loyalty.find(
      (l) => brandIds.includes(l.salon_id) && l.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone
    );

    // Check Minimum Bill Threshold (default ₹300)
    if (spendAmount < minBillThreshold) {
      if (!record) {
        record = {
          id: `loy-${Date.now()}`,
          salon_id: salonId,
          customer_phone: cleanPhone,
          customer_name: name,
          total_visits: 0,
          total_spend: spendAmount,
          last_visit_date: todayIST,
          rewards_claimed: 0,
          qualifying_visits_audit: [],
        };
        this.state.loyalty.push(record);
      } else {
        record.total_spend += spendAmount;
      }
      this.saveToLocalStorage();
      return {
        record,
        unlockedNewCoupon: false,
        blockedReason: `Bill ₹${spendAmount} below ₹${minBillThreshold} minimum threshold`,
      };
    }

    // Check 24-Hour Per-Phone Cooldown Lock
    if (record?.last_qualifying_visit_at) {
      const hrsSince =
        (Date.now() - new Date(record.last_qualifying_visit_at).getTime()) / (1000 * 60 * 60);
      if (hrsSince < 24) {
        record.total_spend += spendAmount;
        record.fraud_flag = 'Audit Check: 24h Repeat Visit Attempt';
        this.saveToLocalStorage();
        return {
          record,
          unlockedNewCoupon: false,
          blockedReason: 'Max 1 qualifying visit per phone per 24 hours',
        };
      }
    }

    let unlockedNewCoupon = false;
    const auditEntry = { date: todayIST, amount: spendAmount, booking_id: bookingId };

    if (record) {
      record.total_visits += 1;
      record.total_spend = (record.total_spend || 0) + spendAmount;
      record.last_visit_date = todayIST;
      record.last_qualifying_visit_at = new Date().toISOString();
      record.last_treatment = treatmentName;
      record.next_nudge_date = nextNudgeDate;
      record.nudge_status = 'Scheduled';
      record.referral_code = record.referral_code || `REF-${cleanPhone.slice(-4)}`;
      record.qualifying_visits_audit = [...(record.qualifying_visits_audit || []), auditEntry].slice(-5);

      if (record.total_visits >= targetVisits && !record.coupon_code) {
        const rand = Math.floor(100 + Math.random() * 900);
        const token = `TOK-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
        const expiresAt = getISTDateString(new Date(Date.now() + 30 * 86400000));
        record.coupon_code = `VIP-FREE-${rand}`;
        record.coupon_token = token;
        record.coupon_expires_at = expiresAt;
        record.coupon_redeemed = false;
        unlockedNewCoupon = true;
      }
    } else {
      record = {
        id: `loy-${Date.now()}`,
        salon_id: salonId,
        customer_phone: cleanPhone,
        customer_name: name,
        total_visits: 1,
        total_spend: spendAmount,
        last_visit_date: todayIST,
        last_qualifying_visit_at: new Date().toISOString(),
        last_treatment: treatmentName,
        next_nudge_date: nextNudgeDate,
        nudge_status: 'Scheduled',
        referral_code: `REF-${cleanPhone.slice(-4)}`,
        rewards_claimed: 0,
        qualifying_visits_audit: [auditEntry],
      };
      this.state.loyalty.push(record);
    }

    this.saveToLocalStorage();
    return { record, unlockedNewCoupon };
  }

  /**
   * Single-Use Coupon Verification: permanently locks coupon to REDEEMED
   */
  public redeemLoyaltyCoupon(loyaltyId: string): LoyaltyRecord | null {
    const record = this.state.loyalty.find((l) => l.id === loyaltyId);
    if (!record || record.coupon_redeemed) return record || null;

    record.coupon_redeemed = true;
    record.coupon_redeemed_at = new Date().toISOString();
    record.rewards_claimed += 1;

    this.addLog(
      record.salon_id,
      `Verified & Permanently Locked Coupon ${record.coupon_code} (${record.coupon_token || 'SINGLE-USE'}) as REDEEMED for ${record.customer_name}`,
      'loyalty'
    );
    this.saveToLocalStorage();
    return record;
  }

  public restockProduct(productId: string, addUnits = 5): ProductInventory | null {
    const item = this.state.inventory.find((i) => i.id === productId);
    if (!item) return null;
    item.stock_units = Math.min(item.max_units, item.stock_units + addUnits);
    this.addLog(
      item.salon_id,
      `Restocked +${addUnits} units of ${item.name} (Now ${item.stock_units}/${item.max_units})`,
      'stock'
    );
    this.saveToLocalStorage();
    return item;
  }

  public getSlotOccupancy(salonId: string, date: string, time: string): {
    bookedCount: number;
    maxChairs: number;
    isFull: boolean;
    occupiedChairs: number[];
    availableChairs: number[];
  } {
    const salon = this.state.salons.find((s) => s.id === salonId) || this.state.salons[0];
    const maxChairs = salon.total_chairs || 5;

    const activeBookings = this.state.bookings.filter(
      (b) =>
        b.salon_id === salonId &&
        b.booking_date === date &&
        b.booking_time === time &&
        b.status !== 'cancelled' &&
        b.status !== 'completed'
    );

    const occupiedChairs = activeBookings.map((b) => b.chair_number).filter(Boolean);
    const bookedCount = activeBookings.length;
    const isFull = bookedCount >= maxChairs;

    const availableChairs: number[] = [];
    for (let c = 1; c <= maxChairs; c++) {
      if (!occupiedChairs.includes(c)) {
        availableChairs.push(c);
      }
    }

    return {
      bookedCount,
      maxChairs,
      isFull,
      occupiedChairs,
      availableChairs,
    };
  }

  public getTimeSlots(salonId: string, date: string): TimeSlot[] {
    const salon = this.state.salons.find((s) => s.id === salonId) || this.state.salons[0];
    const totalChairs = salon.total_chairs || 5;

    const [openH, openM = 0] = salon.opening_time.split(':').map(Number);
    const [closeH, closeM = 0] = salon.closing_time.split(':').map(Number);
    const startTotalMins = openH * 60 + openM;
    const endTotalMins = closeH * 60 + closeM;
    const step = salon.slot_interval_minutes || 30;
    const slots: TimeSlot[] = [];

    for (let total = startTotalMins; total < endTotalMins; total += step) {
      const hour = Math.floor(total / 60);
      const minute = total % 60;
      const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
      const period = hour >= 12 ? 'PM' : 'AM';
      const displayH = hour % 12 === 0 ? 12 : hour % 12;
      const displayTime = `${displayH}:${minute.toString().padStart(2, '0')} ${period}`;

      const occupancy = this.getSlotOccupancy(salonId, date, timeStr);

      slots.push({
        time: timeStr,
        displayTime,
        availableChairs: occupancy.availableChairs.length,
        totalChairs,
        isFull: occupancy.isFull,
      });
    }

    return slots;
  }

  public upsertLocalBookings(salonId: string, remoteBookings: Booking[]): Booking[] {
    const existingMap = new Map<string, Booking>();
    this.state.bookings.forEach((b) => existingMap.set(b.id, b));
    remoteBookings.forEach((rb) => {
      const prev = existingMap.get(rb.id);
      if (!prev) {
        existingMap.set(rb.id, rb);
      } else {
        const keepLocalCompleted = prev.status === 'completed' && rb.status !== 'completed';
        const keepLocalFastForward =
          prev.status === 'in_chair' &&
          prev.timer_end_at &&
          rb.timer_end_at &&
          new Date(prev.timer_end_at).getTime() < new Date(rb.timer_end_at).getTime();
        existingMap.set(rb.id, {
          ...prev,
          ...rb,
          ...(keepLocalCompleted ? { status: 'completed', completed_at: prev.completed_at } : {}),
          ...(keepLocalFastForward ? { timer_end_at: prev.timer_end_at } : {}),
        });
      }
    });
    this.state.bookings = Array.from(existingMap.values());
    this.saveToLocalStorage();
    return this.getAllBookings(salonId);
  }

  public createBooking(
    bookingData: Omit<Booking, 'id' | 'created_at' | 'chair_number'> & { chair_number?: number }
  ): Booking {
    const salon = this.state.salons.find((s) => s.id === bookingData.salon_id) || this.state.salons[0];
    const occupancy = this.getSlotOccupancy(
      bookingData.salon_id,
      bookingData.booking_date,
      bookingData.booking_time
    );
    const liveInChairNumbers = new Set(
      this.state.bookings
        .filter((b) => b.salon_id === bookingData.salon_id && b.status === 'in_chair')
        .map((b) => b.chair_number)
    );
    const slotOccupiedSet = new Set([...occupancy.occupiedChairs, ...Array.from(liveInChairNumbers)]);
    const totalChairs = salon.total_chairs || 5;
    const normalChairsCount = salon.normal_chairs_count ?? totalChairs;

    let assignedChair: number = bookingData.chair_number ?? 0;
    const isRequestedUnavailable =
      !assignedChair || assignedChair < 1 || slotOccupiedSet.has(assignedChair);

    if (isRequestedUnavailable) {
      const allChairs = Array.from({ length: totalChairs }, (_, i) => i + 1);
      const freeChairs = allChairs.filter((c) => !slotOccupiedSet.has(c));
      if (bookingData.chair_tier === 'vip') {
        const freeVip = freeChairs.filter((c) => c > normalChairsCount);
        assignedChair = freeVip[0] ?? freeChairs[0] ?? occupancy.availableChairs[0] ?? 1;
      } else {
        const freeNormal = freeChairs.filter((c) => c <= normalChairsCount);
        assignedChair = freeNormal[0] ?? freeChairs[0] ?? occupancy.availableChairs[0] ?? 1;
      }
    }

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const prefix = salon.name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 3).toUpperCase() || 'SAL';
    const now = Date.now();
    const cleanPhone = bookingData.customer_phone.replace(/\D/g, '').slice(-10);

    // Anti-Fraud Anomaly Detection:
    // 1. Rapid duplicate booking from same phone within 15 minutes
    const rapidDup = this.state.bookings.find(
      (b) =>
        b.salon_id === salon.id &&
        b.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone &&
        now - new Date(b.created_at).getTime() < 15 * 60000
    );

    // 2. Same-device multiple phone numbers attempt
    const sameDeviceOtherPhone =
      bookingData.device_id &&
      this.state.bookings.find(
        (b) =>
          b.salon_id === salon.id &&
          b.device_id === bookingData.device_id &&
          b.customer_phone.replace(/\D/g, '').slice(-10) !== cleanPhone
      );

    let fraudFlag: string | undefined;
    if (rapidDup) {
      fraudFlag = 'Audit Check: Rapid Duplicate Booking';
    } else if (sameDeviceOtherPhone) {
      fraudFlag = 'Audit Check: Multi-Phone on Same Device';
    }

    const activeStaffList = this.getStaff(salon.id).filter(
      (st) => st.employment_status !== 'left' && st.duty_status !== 'full_holiday'
    );
    const resolvedStaff =
      (bookingData.staff_id
        ? activeStaffList.find((st) => st.id === bookingData.staff_id)
        : undefined) ||
      activeStaffList.find((st) => st.chair_number === assignedChair) ||
      activeStaffList[0];

    const resolvedPrices =
      bookingData.service_prices && bookingData.service_prices.length === bookingData.service_ids.length
        ? bookingData.service_prices
        : bookingData.service_ids.map((id, idx) => {
            const match =
              this.state.services.find((s) => s.id === id) ||
              this.state.services.find((s) => s.name === bookingData.service_names[idx]);
            return match?.price ?? 0;
          });
    const resolvedGross = resolvedPrices.reduce((sum, p) => sum + p, 0);

    const newBooking: Booking = {
      ...bookingData,
      id: `BK-${prefix}-${randomSuffix}`,
      chair_number: assignedChair,
      staff_id: bookingData.staff_id || resolvedStaff?.id,
      staff_name: bookingData.staff_name || resolvedStaff?.name,
      staff_tier: bookingData.staff_tier || resolvedStaff?.tier,
      service_prices: resolvedPrices,
      gross_service_total: resolvedGross > 0 ? resolvedGross : bookingData.gross_service_total,
      arrival_verified: bookingData.is_walkin ? true : false,
      fraud_flag: fraudFlag,
      created_at: new Date(now).toISOString(),
    };

    if (newBooking.status === 'in_chair') {
      const isoNow = new Date(now).toISOString();
      newBooking.arrival_verified = true;
      newBooking.started_at = isoNow;
      newBooking.arrived_at = isoNow;
      newBooking.timer_end_at = new Date(now + newBooking.duration_minutes * 60000).toISOString();
    }

    this.state.bookings.unshift(newBooking);

    if (fraudFlag) {
      this.addLog(
        salon.id,
        `🛡️ ${fraudFlag} detected for ${newBooking.customer_name} (+91 ${cleanPhone})`,
        'fraud',
        assignedChair
      );
    }

    if (newBooking.is_walkin) {
      this.addLog(
        salon.id,
        `Walk-in Check-in: ${newBooking.customer_name} verified & assigned to Chair #${assignedChair}`,
        'walkin',
        assignedChair
      );
    }

    this.saveToLocalStorage();
    return newBooking;
  }

  public checkLoyalty(salonId: string, phone: string): LoyaltyRecord | null {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!cleanPhone) return null;

    const brandIds = this.getBrandSalonIds(salonId);
    const record = this.state.loyalty.find(
      (l) =>
        brandIds.includes(l.salon_id) && l.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone
    );

    return record || null;
  }

  public getReels(salonId: string): InstagramReel[] {
    const list = this.state.reels.filter((r) => r.salon_id === salonId);
    return list.length > 0 ? list : this.state.reels.filter((r) => r.salon_id === SEED_SALONS[0].id);
  }

  public cloneSalon(sourceSalonId: string, newName: string, newCity?: string): Salon | null {
    const src = this.state.salons.find((s) => s.id === sourceSalonId || s.slug === sourceSalonId);
    if (!src) return null;
    const srcServices = this.getServices(src.id).map((s) => ({
      category: s.category,
      name: s.name,
      description: s.description,
      duration_minutes: s.duration_minutes,
      price: s.price,
      image_url: s.image_url,
      required_product_tags: s.required_product_tags || [],
      is_popular: s.is_popular,
    }));
    const srcInv = this.getInventory(src.id).map((i) => ({
      name: i.name,
      brand: i.brand,
      category: i.category,
      stock_units: i.stock_units,
      max_units: i.max_units,
      low_stock_threshold: i.low_stock_threshold,
      unit_cost_inr: i.unit_cost_inr,
      supplier_name: i.supplier_name,
      supplier_whatsapp: i.supplier_whatsapp,
      linked_service_ids: [],
    }));
    const cloned = this.createCustomSalon({
      name: newName,
      city: newCity || src.city,
      whatsapp_number: src.whatsapp_number,
      total_chairs: src.total_chairs,
      normal_chairs_count: src.normal_chairs_count,
      vip_chairs_count: src.vip_chairs_count,
      vip_chair_label: src.vip_chair_label,
      vip_chair_surcharge: src.vip_chair_surcharge,
      primary_color: src.primary_color,
      secondary_color: src.secondary_color,
      shade_palette: src.shade_palette,
      plan_tier: src.plan_tier,
      plan_billing: src.plan_billing,
      plan_amount: src.plan_amount,
      feature_flags: { ...src.feature_flags },
      country_code: src.country_code,
      currency_code: src.currency_code,
      currency_symbol: src.currency_symbol,
      calling_code: src.calling_code,
      timezone: src.timezone,
      tax_label: src.tax_label,
      min_loyalty_bill_inr: src.min_loyalty_bill_inr,
      services_override: srcServices,
      inventory_override: srcInv,
    });
    this.addSuperAdminLog(`Cloned blueprint from ${src.name} -> ${cloned.name}`, 'completion');
    return cloned;
  }

  public bulkImportMenuAndStock(
    salonId: string,
    services: Omit<Service, 'id' | 'salon_id'>[],
    inventory: Omit<ProductInventory, 'id' | 'salon_id'>[],
    replaceExisting = false
  ): { servicesCount: number; inventoryCount: number } {
    const salon = this.state.salons.find((s) => s.id === salonId);
    if (!salon) return { servicesCount: 0, inventoryCount: 0 };

    if (replaceExisting) {
      if (services.length > 0) {
        this.state.services = this.state.services.filter((s) => s.salon_id !== salonId);
      }
      if (inventory.length > 0) {
        this.state.inventory = this.state.inventory.filter((i) => i.salon_id !== salonId);
      }
    }

    const addedInv: ProductInventory[] = inventory.map((inv, idx) => ({
      ...inv,
      id: `inv-${salon.slug}-imp-${Date.now()}-${idx}`,
      salon_id: salonId,
    }));
    this.state.inventory.unshift(...addedInv);

    const addedSrv: Service[] = services.map((srv, idx) => ({
      ...srv,
      id: `srv-${salon.slug}-imp-${Date.now()}-${idx}`,
      salon_id: salonId,
    }));
    this.state.services.unshift(...addedSrv);

    salon.services_json = this.getServices(salonId);
    salon.inventory_json = this.getInventory(salonId);
    this.addLog(
      salonId,
      `Bulk imported ${addedSrv.length} services & ${addedInv.length} stock items`,
      'completion'
    );
    this.saveToLocalStorage();
    return { servicesCount: addedSrv.length, inventoryCount: addedInv.length };
  }

  public addCashAuditEntry(
    salonId: string,
    entry: Omit<CashAuditEntry, 'id' | 'salon_id' | 'timestamp'>
  ): CashAuditEntry {
    const record: CashAuditEntry = {
      ...entry,
      id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      salon_id: salonId,
      timestamp: new Date().toISOString(),
    };
    const salon = this.state.salons.find((s) => s.id === salonId);
    if (salon) {
      salon.audit_logs_json = [record, ...(salon.audit_logs_json || [])].slice(0, 200);
    }
    this.addLog(salonId, `[${entry.actor_role.toUpperCase()}] ${entry.details}`, 'security');
    this.saveToLocalStorage();
    return record;
  }

  public settleStaffSalary(
    salonId: string,
    settlement: Omit<StaffSalarySettlement, 'id' | 'salon_id' | 'settled_at'>
  ): StaffSalarySettlement {
    const record: StaffSalarySettlement = {
      ...settlement,
      id: `sal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      salon_id: salonId,
      settled_at: new Date().toISOString(),
    };
    const salon = this.state.salons.find((s) => s.id === salonId);
    if (salon) {
      salon.staff_salary_json = [record, ...(salon.staff_salary_json || [])];
      this.addCashAuditEntry(salonId, {
        actor_role: 'master',
        action_type: 'salary_settled',
        details: `Manual salary settled for ${settlement.staff_name} (${settlement.month_label}) via ${settlement.payment_method}: ₹${settlement.net_paid}`,
        amount_delta: -settlement.net_paid,
      });
    }
    this.saveToLocalStorage();
    return record;
  }

  public purchaseSalonPackage(
    salonId: string,
    pkgId: string,
    customerName: string,
    customerPhone: string
  ): CustomerWallet | null {
    const salon = this.state.salons.find((s) => s.id === salonId);
    if (!salon) return null;
    const pkgs = salon.packages_json || DEFAULT_SALON_PACKAGES;
    const pkg = pkgs.find((p) => p.id === pkgId);
    if (!pkg) return null;
    const expires = new Date(Date.now() + pkg.valid_days * 86400000);
    const wallet: CustomerWallet = {
      id: `wal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      salon_id: salonId,
      customer_phone: customerPhone.replace(/\D/g, '').slice(-10),
      customer_name: customerName,
      package_id: pkg.id,
      package_title: pkg.title,
      sessions_remaining: pkg.sessions_count,
      total_sessions: pkg.sessions_count,
      purchased_at: getISTDateString(),
      expires_at: getISTDateString(expires),
    };
    salon.wallet_balances_json = [wallet, ...(salon.wallet_balances_json || [])];
    this.addLog(salonId, `Membership Wallet issued: ${customerName} (${pkg.title})`, 'loyalty');
    this.saveToLocalStorage();
    return wallet;
  }

  public redeemPackageSession(salonId: string, walletId: string): CustomerWallet | null {
    const salon = this.state.salons.find((s) => s.id === salonId);
    if (!salon) return null;
    const w = (salon.wallet_balances_json || []).find((item) => item.id === walletId);
    if (!w || w.sessions_remaining <= 0) return null;
    w.sessions_remaining -= 1;
    this.addLog(
      salonId,
      `Redeemed 1 session from ${w.customer_name}'s ${w.package_title} (${w.sessions_remaining} left)`,
      'loyalty'
    );
    this.saveToLocalStorage();
    return w;
  }

  public recordConsentWaiver(
    salonId: string,
    waiver: Omit<ConsentWaiverRecord, 'id' | 'salon_id' | 'signed_at'>
  ): ConsentWaiverRecord {
    const record: ConsentWaiverRecord = {
      ...waiver,
      id: `waiver-${Date.now()}`,
      salon_id: salonId,
      signed_at: new Date().toISOString(),
    };
    const salon = this.state.salons.find((s) => s.id === salonId);
    if (salon) {
      salon.consent_waivers_json = [record, ...(salon.consent_waivers_json || [])].slice(0, 150);
    }
    this.saveToLocalStorage();
    return record;
  }

  public countActiveUnpaidBookings(salonId: string, phone: string, deviceId?: string): number {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    return this.state.bookings.filter((b) => {
      if (b.salon_id !== salonId) return false;
      if (b.status !== 'confirmed') return false;
      if (b.payment_status === 'advance_paid' || b.payment_status === 'paid_full') return false;
      const samePhone = cleanPhone && b.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone;
      const sameDev = deviceId && b.device_id === deviceId;
      return Boolean(samePhone || sameDev);
    }).length;
  }

  public resetToDefaults(): void {
    this.state = getDefaultState();
    this.saveToLocalStorage();
  }
}

export const mockStore = new MockStore();
