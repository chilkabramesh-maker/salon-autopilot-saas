import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { StaffDutyStatus, Salon, Booking } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function buildCrossDeviceQuery(s: {
  slug: string;
  name: string;
  city: string;
  total_chairs: number;
  primary_color: string;
  logo_url?: string;
  branch_manager_whatsapp?: string;
  google_maps_url?: string;
}): string {
  const params = new URLSearchParams({
    salon: s.slug,
    name: s.name,
    city: s.city,
    chairs: String(s.total_chairs),
    color: s.primary_color,
  });
  if (s.logo_url && s.logo_url.length < 2000) {
    params.set('logo', s.logo_url);
  }
  if (s.branch_manager_whatsapp) {
    params.set('bmwa', s.branch_manager_whatsapp);
  }
  if (s.google_maps_url) {
    params.set('maps', s.google_maps_url);
  }
  return `?${params.toString()}`;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCurrency(
  amount: number,
  salon?: { currency_code?: string; currency_symbol?: string }
): string {
  if (!salon?.currency_code || salon.currency_code === 'INR') {
    return formatINR(amount);
  }
  const sym = salon.currency_symbol || `${salon.currency_code} `;
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(amount);
  return `${sym}${formatted}`;
}

export const FALLBACK_SALON_IMAGE =
  'https://images.unsplash.com/photo-1560750588-73207b1ef5b8?auto=format&fit=crop&w=600&q=80';

export function handleImageFallback(e: { currentTarget: HTMLImageElement }) {
  const img = e.currentTarget;
  if (img.dataset.fallbackApplied === '1') return;
  img.dataset.fallbackApplied = '1';
  img.src = FALLBACK_SALON_IMAGE;
}

export function formatPhoneIndian(phone: string): string {
  const clean = phone.replace(/\D/g, '').slice(-10);
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return phone;
}

/**
 * Masks customer mobile as 98XXXXXX42 when Staff Privacy Mode is active
 */
export function maskIndianPhone(phone: string, mask: boolean): string {
  const clean = phone.replace(/\D/g, '').slice(-10);
  if (!mask) return formatPhoneIndian(phone);
  if (clean.length === 10) {
    return `${clean.slice(0, 2)}XXXXXX${clean.slice(8)}`;
  }
  return 'XXXXXXXXXX';
}

/**
 * Formats ISO timestamp as IST time only (e.g. "04:15 PM")
 */
export function formatISTTimeOnly(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return '—';
  }
}

/**
 * Strips +, spaces, dashes, and leading 0s, prepending callingCode if not present.
 * Returns '' if rawPhone is empty (never falls back to a hardcoded stranger number).
 */
export function formatWhatsAppDigits(
  rawPhone?: string | null,
  callingCode: string = '91'
): string {
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/\D/g, '').replace(/^0+/, '');
  if (!digits || digits.length < 7) return '';
  const code = (callingCode || '91').replace(/\D/g, '') || '91';
  if (digits.startsWith(code) && digits.length > 10) {
    return digits;
  }
  if (digits.length <= 10) {
    return `${code}${digits}`;
  }
  return digits;
}

export function sanitizeWhatsAppText(text: string): string {
  // Remove replacement characters (\uFFFD) and lone UTF-16 surrogates that cause diamond question marks
  return text
    .replace(/\uFFFD/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/g, (m) =>
      m.length > 1 ? m[0] : ''
    );
}

/**
 * Builds a wa.me link using formatWhatsAppDigits.
 * Returns '' if phone is empty so UI can cleanly disable/hide the button.
 */
export function buildWhatsAppUrl(
  phone?: string | null,
  text?: string,
  callingCode: string = '91'
): string {
  const normalized = formatWhatsAppDigits(phone, callingCode);
  if (!normalized) return '';
  const base = `https://wa.me/${normalized}`;
  return text ? `${base}?text=${encodeURIComponent(sanitizeWhatsAppText(text))}` : base;
}

/**
 * Returns YYYY-MM-DD in Indian Standard Time (Asia/Kolkata)
 */
export function getISTDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Returns HH:mm in Indian Standard Time (Asia/Kolkata)
 */
export function getISTTimeString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Formats ISO timestamp cleanly for IST display
 */
export function formatISTDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Generates or retrieves a persistent browser device ID for anti-fraud multi-phone detection
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'ssr-device';
  const key = 'salonos_device_fingerprint_v1';
  try {
    let id = localStorage.getItem(key);
    if (!id) {
      id = `DEV-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return 'private-device';
  }
}

export type SubscriptionHealth = 'active' | 'expiring_soon' | 'grace_buffer' | 'expired';

export interface SubscriptionStatusInfo {
  status: SubscriptionHealth;
  daysRemaining: number;
  bufferDaysLeft: number;
  graceBufferDays: number;
  expiresAt: string;
  label: string;
}

export function getSubscriptionStatus(salon: {
  subscription_expires_at?: string;
  renewal_date?: string;
  grace_buffer_days?: number;
}): SubscriptionStatusInfo {
  const graceBufferDays = salon.grace_buffer_days ?? 5;
  const expiresAt = salon.subscription_expires_at || salon.renewal_date || '2027-02-15';
  const todayIST = getISTDateString();

  const expMs = new Date(`${expiresAt}T00:00:00`).getTime();
  const todayMs = new Date(`${todayIST}T00:00:00`).getTime();
  const diffDays = Math.round((expMs - todayMs) / 86400000);

  if (diffDays > 3) {
    return {
      status: 'active',
      daysRemaining: diffDays,
      bufferDaysLeft: graceBufferDays,
      graceBufferDays,
      expiresAt,
      label: `Active (${diffDays} days left)`,
    };
  }

  if (diffDays >= 1 && diffDays <= 3) {
    return {
      status: 'expiring_soon',
      daysRemaining: diffDays,
      bufferDaysLeft: graceBufferDays,
      graceBufferDays,
      expiresAt,
      label: `Expiring Soon (${diffDays} day${diffDays === 1 ? '' : 's'} left)`,
    };
  }

  const daysPast = Math.abs(diffDays);
  if (daysPast <= graceBufferDays) {
    const bufferDaysLeft = Math.max(0, graceBufferDays - daysPast);
    return {
      status: 'grace_buffer',
      daysRemaining: diffDays,
      bufferDaysLeft,
      graceBufferDays,
      expiresAt,
      label: `Grace Buffer (${bufferDaysLeft}/${graceBufferDays} buffer days left)`,
    };
  }

  return {
    status: 'expired',
    daysRemaining: diffDays,
    bufferDaysLeft: 0,
    graceBufferDays,
    expiresAt,
    label: 'Paused / Expired',
  };
}

export function format24hTo12h(time24: string = '14:00'): string {
  const [hStr, mStr] = (time24 || '14:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr || 0);
  if (Number.isNaN(h)) return '2:00 PM';
  const period = h >= 12 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${m.toString().padStart(2, '0')} ${period}`;
}

export function getStaffDutyStatus(member: {
  duty_status?: StaffDutyStatus;
  is_available?: boolean;
}): StaffDutyStatus {
  if (member.duty_status) return member.duty_status;
  return member.is_available === false ? 'full_holiday' : 'full_present';
}

export function isStaffOnDutyAtTime(
  member: {
    duty_status?: StaffDutyStatus;
    is_available?: boolean;
    employment_status?: string;
    half_day_cutoff?: string;
  },
  time24: string,
  salonCutoff: string = '14:00'
): boolean {
  if (member.employment_status === 'left') return false;
  const status = getStaffDutyStatus(member);
  const cutoff = salonCutoff || member.half_day_cutoff || '14:00';
  if (status === 'full_present') return true;
  if (status === 'full_holiday') return false;
  if (status === 'first_half_present') return time24 < cutoff;
  if (status === 'second_half_present') return time24 >= cutoff;
  return true;
}

export function getStaffDutyDisplay(
  member: {
    duty_status?: StaffDutyStatus;
    is_available?: boolean;
    employment_status?: string;
    half_day_cutoff?: string;
    holiday_note?: string;
  },
  currentTime24: string = getISTTimeString(),
  salonCutoff: string = '14:00'
): {
  status: StaffDutyStatus;
  availableNow: boolean;
  cutoff: string;
  cutoffLabel: string;
  publicBadge: string;
  walkInDisabledReason?: string;
} {
  const status = getStaffDutyStatus(member);
  const cutoff = salonCutoff || member.half_day_cutoff || '14:00';
  const cutoffLabel = format24hTo12h(cutoff);
  const availableNow = isStaffOnDutyAtTime(member, currentTime24, cutoff);

  if (status === 'full_holiday') {
    return {
      status,
      availableNow: false,
      cutoff,
      cutoffLabel,
      publicBadge: member.holiday_note
        ? `Not Available (${member.holiday_note})`
        : 'Not Available (On Holiday)',
      walkInDisabledReason: 'Full Day Holiday',
    };
  }
  if (status === 'first_half_present') {
    return {
      status,
      availableNow,
      cutoff,
      cutoffLabel,
      publicBadge: `1st Half Only • Available till ${cutoffLabel}`,
      walkInDisabledReason: availableNow ? undefined : 'On Holiday (2nd Half)',
    };
  }
  if (status === 'second_half_present') {
    return {
      status,
      availableNow,
      cutoff,
      cutoffLabel,
      publicBadge: `2nd Half Only • Available from ${cutoffLabel}`,
      walkInDisabledReason: availableNow ? undefined : `Available from ${cutoffLabel}`,
    };
  }
  return {
    status: 'full_present',
    availableNow: true,
    cutoff,
    cutoffLabel,
    publicBadge: 'Available Today',
  };
}

function deterministic4DigitPin(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = (Math.abs(hash) % 9000) + 1000;
  return String(num);
}

/**
 * Daily rotating 4-digit Reception Desk Code (rotates every day at midnight IST)
 */
export function getDailyDeskCode(salonId: string, dateStr?: string): string {
  const day = dateStr || getISTDateString();
  return deterministic4DigitPin(`bravik-desk:${salonId}:${day}`);
}

/**
 * Unique 4-digit personal customer Check-In PIN tied strictly to Booking ID & mobile number
 */
export function getCustomerCheckinPin(bookingId: string, phone: string): string {
  const cleanPhone = (phone || '').replace(/\D/g, '').slice(-10);
  return deterministic4DigitPin(`bravik-pin:${bookingId}:${cleanPhone}`);
}

/**
 * Parses a Reception Desk QR deep-link URL (scanned via Google Lens or in-app camera)
 */
export function buildBoutiqueWhatsAppReceipt(params: {
  salon: Salon;
  booking: Booking;
  items: Array<{ name: string; duration: number; price: number }>;
  grossTotal: number;
  promoDiscount: number;
  manualDiscountAmount: number;
  manualDiscountPercent: number;
  gstPct: number;
  cgstAmount: number;
  sgstAmount: number;
  calculatedTotal: number;
  finalBilledAmount: number;
  onlineAdvancePaid: number;
  paymentModeSummary: string;
  currentVisits: number;
  targetVisits: number;
  receiptUrl: string;
}): string {
  const {
    salon,
    booking,
    items,
    grossTotal,
    promoDiscount,
    manualDiscountAmount,
    manualDiscountPercent,
    gstPct,
    cgstAmount,
    sgstAmount,
    calculatedTotal,
    finalBilledAmount,
    onlineAdvancePaid,
    paymentModeSummary,
    currentVisits,
    targetVisits,
    receiptUrl,
  } = params;

  const filledBlocks = Math.min(targetVisits, Math.max(0, currentVisits));
  const emptyBlocks = Math.max(0, targetVisits - filledBlocks);
  const progressBar = `[${'■'.repeat(filledBlocks)}${'□'.repeat(emptyBlocks)}]`;
  const visitsLeft = Math.max(0, targetVisits - filledBlocks);

  const padRow = (svc: string, time: string, amt: string) => {
    const sCol = svc.slice(0, 18).padEnd(18, ' ');
    const tCol = time.slice(0, 5).padStart(5, ' ');
    const aCol = amt.padStart(8, ' ');
    return `${sCol} ${tCol} ${aCol}`;
  };

  const tableRows = items.map((item) =>
    padRow(item.name, `${item.duration}m`, `Rs.${item.price.toLocaleString('en-IN')}`)
  );

  const totalDiscount = promoDiscount + manualDiscountAmount;
  const isManualOverride = Math.abs(finalBilledAmount - calculatedTotal) > 0;

  const tableLines = [
    padRow('SERVICE', 'TIME', 'AMOUNT'),
    '-'.repeat(33),
    ...tableRows,
    '-'.repeat(33),
    `Gross Service Total : Rs.${grossTotal.toLocaleString('en-IN')}`,
    ...(totalDiscount > 0
      ? [
          `Coupon/Manual Disc. : -Rs.${totalDiscount.toLocaleString('en-IN')}${
            manualDiscountPercent > 0 ? ` (${manualDiscountPercent}%)` : ''
          }`,
        ]
      : []),
    ...(gstPct > 0
      ? [
          `GST ${gstPct}% (CGST+SGST) : Rs.${(cgstAmount + sgstAmount).toLocaleString('en-IN')} (${cgstAmount}+${sgstAmount})`,
        ]
      : []),
    ...(onlineAdvancePaid > 0
      ? [`Online Advance Paid : -Rs.${onlineAdvancePaid.toLocaleString('en-IN')}`]
      : []),
    ...(isManualOverride
      ? [
          `Calculated Total    : Rs.${calculatedTotal.toLocaleString('en-IN')}`,
          `Final Billed Amount : Rs.${finalBilledAmount.toLocaleString('en-IN')}`,
        ]
      : []),
    `TOTAL PAID (${paymentModeSummary}) : Rs.${finalBilledAmount.toLocaleString('en-IN')}`,
  ];

  const lines = [
    `*${salon.name.toUpperCase()} — TAX INVOICE & RECEIPT*`,
    salon.address || salon.city,
    salon.gstin ? `Salon GSTIN: ${salon.gstin}` : null,
    `Invoice: ${booking.invoice_number || booking.id} | Ref: ${booking.id}`,
    `Date & Time: ${booking.booking_date} • ${booking.booking_time}`,
    `Client: ${booking.customer_name}`,
    `Stylist: ${booking.staff_name || 'Salon Expert'} (Chair #${booking.chair_number})`,
    booking.customer_gstin ? `Customer GSTIN: ${booking.customer_gstin}` : null,
    '',
    '```',
    ...tableLines,
    '```',
    '',
    `VIP Loyalty Progress: ${progressBar} ${filledBlocks} / ${targetVisits} Visits`,
    visitsLeft > 0
      ? `${visitsLeft} more visit${visitsLeft === 1 ? '' : 's'} to unlock your VIP reward!`
      : 'VIP Reward Unlocked on your next visit!',
    '',
    `Official Digital & PDF Receipt:`,
    receiptUrl,
  ].filter((x): x is string => x !== null);

  return sanitizeWhatsAppText(lines.join('\n'));
}

export function parseReceptionQrUrl(rawText: string): {
  valid: boolean;
  salonSlug?: string;
  branchId?: string;
  deskCode?: string;
  checkin?: string;
} {
  try {
    const trimmed = rawText.trim();
    const url = trimmed.startsWith('http')
      ? new URL(trimmed)
      : new URL(trimmed, 'https://salon-autopilot-saas.vercel.app');
    const salonSlug = url.searchParams.get('salon') || undefined;
    const branchId = url.searchParams.get('branch') || undefined;
    const checkin = url.searchParams.get('checkin') || undefined;
    const deskCode = url.searchParams.get('desk_code') || undefined;
    if (checkin === 'reception' && deskCode && /^\d{4}$/.test(deskCode)) {
      return { valid: true, salonSlug, branchId, deskCode, checkin };
    }
    return { valid: false };
  } catch {
    return { valid: false };
  }
}
