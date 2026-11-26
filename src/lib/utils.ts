import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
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
 * Normalizes any phone number to 91XXXXXXXXXX for wa.me links
 */
export function buildWhatsAppUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits.startsWith('91') ? digits : `91${digits.slice(-10)}`;
  const base = `https://wa.me/${normalized}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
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
