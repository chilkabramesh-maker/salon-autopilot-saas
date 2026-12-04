'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import * as XLSX from 'xlsx';
import { 
  Salon, 
  Staff, 
  Service,
  Booking, 
  LoyaltyRecord, 
  ProductInventory, 
  AutopilotLog 
} from '@/types';
import { 
  getSalonDataStrict, 
  getSalonStaff, 
  getSalonServices,
  getSalonBookings, 
  getInventory, 
  getAutopilotLogs, 
  getAllLoyalty,
  getBranchesForBrand,
  updateSalonConfig,
  resetSalonOwnerPin,
  getCloudSyncStatus
} from '@/lib/storage';
import { SalonInactiveScreen } from '@/components/SalonInactiveScreen';
import { SEED_SALONS } from '@/lib/seedData';
import { normalizeSalon, safeArray } from '@/lib/normalize';
import { formatINR, formatCurrency, getISTDateString, getISTTimeString, buildWhatsAppUrl, getSubscriptionStatus, buildCrossDeviceQuery } from '@/lib/utils';
import { AdminPinGate } from '@/components/admin/AdminPinGate';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { LiveFloorTab } from '@/components/admin/LiveFloorTab';
import { RetentionTab } from '@/components/admin/RetentionTab';
import { SmartQRKitTab } from '@/components/admin/SmartQRKitTab';
import { TeamTab } from '@/components/admin/TeamTab';
import { StockTab } from '@/components/admin/StockTab';
import { ServiceManagerPanel } from '@/components/admin/ServiceManagerPanel';
import { ProductSuppliersPanel } from '@/components/admin/ProductSuppliersPanel';
import { QuickWalkInModal } from '@/components/admin/QuickWalkInModal';
import { LogoUploader, SalonMonogram } from '@/components/LogoUploader';
import { PineLabsConfigPanel } from '@/components/PineLabsConfigPanel';
import { LookbookManager } from '@/components/LookbookManager';
import { ChairPhotoUploader } from '@/components/ChairPhotoUploader';
import { PwaInstallButton } from '@/components/admin/PwaInstallButton';
import { ThemeSwitcher } from '@/components/ThemeProvider';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { 
  Armchair, 
  Gift, 
  QrCode, 
  Users, 
  Package, 
  ExternalLink, 
  LogOut,
  TrendingUp,
  Search,
  Plus,
  Keyboard,
  X,
  UserCheck,
  Settings,
  PauseCircle,
  PlayCircle,
  Clock,
  AlertTriangle,
  MessageCircle,
  Lock,
  Shield,
  EyeOff,
  Eye
} from 'lucide-react';

type AdminTab = 'floor' | 'retention' | 'qr' | 'team' | 'stock' | 'settings';

function AdminDashboardContent() {
  const searchParams = useSearchParams();
  const salonSlug = searchParams.get('salon') || 'aura';
  const saAccessParam = searchParams.get('sa_access') === '1';

  const [isSupportMode, setIsSupportMode] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [loginRole, setLoginRole] = useState<'branch' | 'master' | 'receptionist'>('branch');
  const [brandBranches, setBrandBranches] = useState<Salon[]>([]);
  const [branchScope, setBranchScope] = useState<string>('');
  const [activeTab, setActiveTab] = useState<AdminTab>('floor');
  const [searchQuery, setSearchQuery] = useState('');
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showQuickWalkIn, setShowQuickWalkIn] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const [salon, setSalon] = useState<Salon>(() => normalizeSalon(SEED_SALONS[0]));
  const [isLoadingSalon, setIsLoadingSalon] = useState(true);
  const [salonInactive, setSalonInactive] = useState(false);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [inventory, setInventory] = useState<ProductInventory[]>([]);
  const [logs, setLogs] = useState<AutopilotLog[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyRecord[]>([]);
  const [cloudSyncMsg, setCloudSyncMsg] = useState('');

  useEffect(() => {
    if (saAccessParam) {
      setIsSupportMode(true);
      setUnlocked(true);
      setLoginRole('master');
    } else {
      setIsSupportMode(false);
    }
  }, [saAccessParam]);

  const loadAll = async (overrideScope?: string) => {
    const pitchName = searchParams.get('name');
    const fallbackParams = pitchName
      ? {
          name: pitchName,
          city: searchParams.get('city') || undefined,
          chairs: searchParams.get('chairs') ? parseInt(searchParams.get('chairs')!, 10) : undefined,
          color: searchParams.get('color') || undefined,
          wa: searchParams.get('wa') || undefined,
          bmwa: searchParams.get('bmwa') || undefined,
          maps: searchParams.get('maps') || undefined,
          logo: searchParams.get('logo') || undefined,
        }
      : undefined;
    const strictRes = await getSalonDataStrict(salonSlug, fallbackParams);
    if (strictRes.inactive || !strictRes.salon) {
      setSalonInactive(true);
      setIsLoadingSalon(false);
      return;
    }
    setSalonInactive(false);
    const s = normalizeSalon(strictRes.salon);
    const branches = await getBranchesForBrand(s.brand_id || s.id);
    setBrandBranches(branches);
    const activeScope = overrideScope !== undefined ? overrideScope : (branchScope || s.id);
    if (!branchScope) setBranchScope(s.id);

    if (activeScope === 'all' && branches.length > 1) {
      const results = await Promise.all(
        branches.map((b) =>
          Promise.all([
            getSalonStaff(b.id),
            getSalonServices(b.id),
            getSalonBookings(b.id),
            getInventory(b.id),
            getAutopilotLogs(b.id),
          ])
        )
      );
      const loy = await getAllLoyalty(s.id);
      setSalon(s);
      setStaff(results.flatMap((r) => safeArray<Staff>(r[0])));
      setServices(safeArray<Service>(results[0]?.[1]));
      setBookings(results.flatMap((r) => safeArray<Booking>(r[2])));
      setInventory(results.flatMap((r) => safeArray<ProductInventory>(r[3])));
      setLogs(results.flatMap((r) => safeArray<AutopilotLog>(r[4])));
      setLoyalty(safeArray(loy));
      setIsLoadingSalon(false);
      return;
    }

    const targetBranch = branches.find((b) => b.id === activeScope) || s;
    const [st, srv, bk, inv, lg, loy] = await Promise.all([
      getSalonStaff(targetBranch.id),
      getSalonServices(targetBranch.id),
      getSalonBookings(targetBranch.id),
      getInventory(targetBranch.id),
      getAutopilotLogs(targetBranch.id),
      getAllLoyalty(targetBranch.id),
    ]);
    setSalon(targetBranch);
    setStaff(safeArray(st));
    const safeSrv = safeArray<Service>(srv);
    setServices(safeSrv);
    setBookings(safeArray(bk));
    setInventory(safeArray(inv));
    setLogs(safeArray(lg));
    setLoyalty(safeArray(loy));
    setIsLoadingSalon(false);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salonSlug]);

  // Live 5s Floor Radar sync from Supabase so mobile bookings appear without manual reload
  useEffect(() => {
    if (!unlocked || activeTab !== 'floor' || !salon.id || branchScope === 'all') return;
    const interval = setInterval(async () => {
      const latestBookings = await getSalonBookings(salon.id);
      setBookings(safeArray(latestBookings));
    }, 5000);
    return () => clearInterval(interval);
  }, [unlocked, activeTab, salon.id, branchScope]);

  // Dynamic title & favicon for /admin (MUST be before any early returns to prevent React #310)
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (salon?.name) {
        document.title = `${salon.name} — Owner Command Portal | Bravik Labs`;
      }
      if (salon.logo_url) {
        let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = salon.logo_url;
      }
    }
  }, [salon.logo_url, salon.name]);

  // Fallback to 'floor' if active tab's feature flag is turned OFF
  useEffect(() => {
    if (activeTab === 'retention' && !salon.feature_flags.enable_loyalty) setActiveTab('floor');
    if (activeTab === 'team' && !salon.feature_flags.enable_staff_tiers) setActiveTab('floor');
    if (activeTab === 'stock' && !salon.feature_flags.enable_inventory) setActiveTab('floor');
  }, [activeTab, salon.feature_flags]);

  // Global Keyboard Shortcuts (safely disabled inside inputs/textareas/selects)
  useEffect(() => {
    if (!unlocked) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

      // Escape always closes open modals/popovers or blurs search
      if (e.key === 'Escape') {
        if (showQuickWalkIn) {
          setShowQuickWalkIn(false);
          return;
        }
        if (showShortcuts) {
          setShowShortcuts(false);
          return;
        }
        if (isTyping) {
          (target as HTMLInputElement).blur();
        }
        return;
      }

      // Ctrl+K / Cmd+K works even when typing
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === '1') {
        setActiveTab('floor');
      } else if (e.key === '2') {
        setActiveTab('retention');
      } else if (e.key === '3') {
        setActiveTab('qr');
      } else if (e.key === '4') {
        setActiveTab('team');
      } else if (e.key === '5') {
        setActiveTab('stock');
      } else if (e.key === '6') {
        setActiveTab('settings');
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setShowQuickWalkIn(true);
      } else if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [unlocked, showQuickWalkIn, showShortcuts]);

  if (isLoadingSalon) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 space-y-4 animate-pulse">
          <div className="h-12 w-32 mx-auto rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-6 w-48 mx-auto rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="grid grid-cols-4 gap-3 pt-2">
            <div className="h-14 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-14 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-14 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-14 rounded-xl bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      </div>
    );
  }

  if (salonInactive) {
    return <SalonInactiveScreen slug={salonSlug} />;
  }

  if (!unlocked) {
    return (
      <AdminPinGate
        salon={salon}
        onUnlock={() => setUnlocked(true)}
        onUnlockWithRole={(role) => setLoginRole(role)}
        expectedPin={salon.branch_pin || salon.owner_pin || '1234'}
        masterPin={salon.owner_master_pin || '9999'}
        receptionistPin={salon.receptionist_pin || '5678'}
        registeredPhone={salon.owner_phone || salon.whatsapp_number}
        onPinReset={async (newPin) => {
          await resetSalonOwnerPin(salon.id, newPin);
          await loadAll();
        }}
        badgeText="Owner Autopilot OS"
      />
    );
  }

  const subStatus = getSubscriptionStatus(salon);
  const agencyWa = salon.agency_whatsapp || '919823045678';
  const planAmount = salon.plan_amount ?? 4999;
  const billingCycle = salon.plan_billing || 'Quarterly';
  const renewWaHref = buildWhatsAppUrl(
    agencyWa,
    `Hi! We want to renew/reactivate *${salon.name}* (${salon.city}) on WhiteLabel SalonOS.\n📌 Plan: ${billingCycle} (${formatINR(planAmount)})\n⏳ Status: ${subStatus.label}`
  );

  // Auto-Lock /admin after 5-Day Grace Buffer expires (unless Super-Admin Support Mode is active)
  if (subStatus.status === 'expired' && !isSupportMode) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl border border-rose-200 shadow-sm p-8 text-center space-y-5">
          <div className="flex justify-center">
            <SalonMonogram
              salon={salon}
              sizeClass="w-14 h-14"
              logoHeightClass="h-12 w-auto max-w-[180px]"
            />
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold uppercase tracking-wider">
              5-Day Grace Buffer Ended
            </span>
            <h1 className="text-xl font-bold text-slate-900 pt-2">
              Subscription Expired — Public Website Paused
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your {billingCycle} plan ({formatINR(planAmount)}) expired on {subStatus.expiresAt}. Public online bookings are paused until your subscription is renewed.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-left space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Salon:</span>
              <span className="font-bold text-slate-900">{salon.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Overdue Plan:</span>
              <span className="font-bold text-slate-900">{billingCycle} • {formatINR(planAmount)}</span>
            </div>
          </div>
          <a
            href={renewWaHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            <span>Pay &amp; Reactivate on WhatsApp</span>
          </a>
        </div>
      </div>
    );
  }

  const todayRevenue = bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + b.total_price, 0);
  const activeChairsCount = bookings.filter((b) => b.status === 'in_chair').length;
  const lowStockCount = inventory.filter((i) => i.stock_units <= i.low_stock_threshold).length;
  const vipReadyCount = loyalty.filter(
    (l) => l.total_visits >= salon.loyalty_target_visits && !l.coupon_redeemed
  ).length;

  const isReceptionist = loginRole === 'receptionist';
  const TABS: { id: AdminTab; keyHint: string; label: string; shortLabel: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'floor', keyHint: '1', label: 'Live Floor', shortLabel: 'Floor', icon: <Armchair className="w-4 h-4" />, badge: activeChairsCount },
    ...(!isReceptionist && salon.feature_flags.enable_loyalty ? [{ id: 'retention' as const, keyHint: '2', label: 'Retention CRM', shortLabel: 'Loyalty', icon: <Gift className="w-4 h-4" />, badge: vipReadyCount }] : []),
    ...(!isReceptionist ? [{ id: 'qr' as const, keyHint: '3', label: 'Smart QR Kit', shortLabel: 'QR Kit', icon: <QrCode className="w-4 h-4" /> }] : []),
    ...(salon.feature_flags.enable_staff_tiers ? [{ id: 'team' as const, keyHint: '4', label: isReceptionist ? 'Staff Attendance' : 'Team & Salary', shortLabel: 'Team', icon: <Users className="w-4 h-4" /> }] : []),
    ...(!isReceptionist && salon.feature_flags.enable_inventory ? [{ id: 'stock' as const, keyHint: '5', label: 'Stock & Auto-Deduct', shortLabel: 'Stock', icon: <Package className="w-4 h-4" />, badge: lowStockCount }] : []),
    ...(!isReceptionist ? [{ id: 'settings' as const, keyHint: '6', label: 'Menu & Settings', shortLabel: 'Settings', icon: <Settings className="w-4 h-4" /> }] : []),
  ];

  const handleTogglePauseBookings = async () => {
    await updateSalonConfig(salon.id, { bookings_paused: !salon.bookings_paused });
    await loadAll();
  };

  const handleTogglePrivacyMask = async () => {
    await updateSalonConfig(salon.id, { privacy_mask_phones: !salon.privacy_mask_phones });
    await loadAll();
  };

  const handleUpdateSalonSettings = async (updates: Partial<Salon>) => {
    await updateSalonConfig(salon.id, updates);
    const sync = getCloudSyncStatus();
    setCloudSyncMsg(sync.message);
    setTimeout(() => setCloudSyncMsg(''), 4000);
    await loadAll();
  };

  // Nightly Closing Report computation (IST Today)
  const todayStr = getISTDateString();
  const todayValidBookings = bookings.filter(
    (b) => b.booking_date === todayStr && b.status !== 'cancelled'
  );
  const todayClientsServed = todayValidBookings.length;
  const todayClosingRevenue = todayValidBookings.reduce((sum, b) => sum + b.total_price, 0);
  const todayWalkInCount = todayValidBookings.filter((b) => b.is_walkin).length;
  const todayOnlineCount = todayClientsServed - todayWalkInCount;

  const staffRevenueMap: Record<string, { name: string; count: number; revenue: number }> = {};
  todayValidBookings.forEach((b) => {
    const st = staff.find((s) => s.id === b.staff_id);
    const key = st ? st.id : 'unassigned';
    if (!staffRevenueMap[key]) {
      staffRevenueMap[key] = { name: st ? st.name : 'Unassigned', count: 0, revenue: 0 };
    }
    staffRevenueMap[key].count += 1;
    staffRevenueMap[key].revenue += b.total_price;
  });
  const topStaffEntry = Object.values(staffRevenueMap).sort((a, b) => b.revenue - a.revenue)[0];
  const topStaffSummary = topStaffEntry
    ? `${topStaffEntry.name} (${topStaffEntry.count} clients • ${formatINR(topStaffEntry.revenue)})`
    : 'No bookings recorded today';

  const lowStockList = inventory.filter((i) => i.stock_units <= i.low_stock_threshold);
  const lowStockSummary =
    lowStockList.length > 0
      ? lowStockList.map((i) => `${i.name} (${i.stock_units} left)`).join(', ')
      : 'All products stocked';

  const closingReportText = [
    `📊 *NIGHTLY CLOSING REPORT — ${salon.name}*`,
    `📅 Date: ${todayStr} (${salon.city})`,
    `━━━━━━━━━━━━━━━━━━`,
    `👥 Total Clients Served: *${todayClientsServed}*`,
    `💰 Total Revenue: *${formatINR(todayClosingRevenue)}*`,
    `🚶 Walk-Ins: *${todayWalkInCount}* | 📱 Online: *${todayOnlineCount}*`,
    `🏆 Top Performer: *${topStaffSummary}*`,
    `📦 Low Stock Alerts (${lowStockList.length}): ${lowStockSummary}`,
    `━━━━━━━━━━━━━━━━━━`,
    `_Generated via WhiteLabel SalonOS_`,
  ].join('\n');

  const closingReportHref = buildWhatsAppUrl(
    salon.owner_whatsapp || salon.owner_phone,
    closingReportText,
    salon.calling_code || '91'
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24 lg:pb-12">
      {/* Slim Super-Admin Support Mode Banner */}
      {isSupportMode && (
        <div className="bg-indigo-600 text-white px-4 py-1.5 text-xs font-semibold flex items-center justify-between print:hidden">
          <span>Super-Admin Support Mode • Viewing {salon.name}</span>
          <Link
            href="/super-admin"
            className="underline hover:text-indigo-100 font-bold"
          >
            Back to Super-Admin
          </Link>
        </div>
      )}

      {/* Light Enterprise Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-2xs print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {salon.logo_url ? (
              <SalonMonogram
                salon={salon}
                sizeClass="w-9 h-9"
                logoHeightClass="h-10 w-auto max-w-[160px]"
              />
            ) : (
              <h1 className="font-bold text-sm sm:text-base tracking-tight text-slate-900 truncate">
                {salon.name}
              </h1>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold border border-emerald-200">
                  AI Autopilot ON
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {branchScope === 'all'
                  ? `All ${brandBranches.length} Branches Combined`
                  : salon.branch_label || 'Owner Command Center'}
              </p>
            </div>
            {loginRole === 'master' && brandBranches.length >= 2 && (
              <select
                value={branchScope || salon.id}
                onChange={(e) => {
                  const next = e.target.value;
                  setBranchScope(next);
                  loadAll(next);
                }}
                className="ml-2 px-2.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {brandBranches.map((b, idx) => (
                  <option key={b.id} value={b.id}>
                    Branch {b.branch_number || idx + 1}: {b.city}
                  </option>
                ))}
                <option value="all">All Branches Combined ({brandBranches.length})</option>
              </select>
            )}
          </div>

          {/* Search Bar (/ or Ctrl+K) */}
          <div className="hidden md:flex items-center relative w-64 lg:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search clients, stock, team... (/)"
              className="w-full pl-8 pr-12 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <kbd className="absolute right-2 px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-500">
              Ctrl+K
            </kbd>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <PwaInstallButton compact />
            <ThemeSwitcher compact />
            <button
              onClick={handleTogglePrivacyMask}
              title="Staff Privacy Mode: Mask customer phone numbers on floor & logs"
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                salon.privacy_mask_phones
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                  : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
              }`}
            >
              {salon.privacy_mask_phones ? (
                <EyeOff className="w-3.5 h-3.5 text-indigo-600" />
              ) : (
                <Eye className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span className="hidden xl:inline">
                {salon.privacy_mask_phones ? 'Privacy: Masked' : 'Mask Phones'}
              </span>
            </button>

            <a
              href={closingReportHref}
              target="_blank"
              rel="noopener noreferrer"
              title="Send 1-Tap Nightly Closing Report on WhatsApp"
              className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden xl:inline">Closing Report</span>
            </a>

            <button
              onClick={() => setShowQuickWalkIn(true)}
              className="px-3 py-1.5 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              style={{ backgroundColor: salon.primary_color }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Walk-In (N)</span>
            </button>

            {/* Shortcuts [?] Pill */}
            <div className="relative hidden lg:block">
              <button
                onClick={() => setShowShortcuts(!showShortcuts)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Keyboard className="w-3.5 h-3.5 text-indigo-600" />
                <span>Shortcuts [?]</span>
              </button>

              {showShortcuts && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50 text-xs space-y-2">
                  <div className="flex items-center justify-between font-bold text-slate-900 pb-1.5 border-b border-slate-100">
                    <span>Keyboard Shortcuts</span>
                    <button onClick={() => setShowShortcuts(false)} className="text-slate-400 hover:text-slate-700">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Switch Tabs</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-mono text-[10px] font-bold">1 – 5</kbd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Quick Search</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-mono text-[10px] font-bold">/ or Ctrl+K</kbd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>New Walk-In</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-mono text-[10px] font-bold">N</kbd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Close Modal</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-mono text-[10px] font-bold">Esc</kbd>
                  </div>
                </div>
              )}
            </div>

            <Link
              href={`/${buildCrossDeviceQuery(salon)}`}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <span className="hidden sm:inline">Public Site</span>
              <span className="sm:hidden">Site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <button
              onClick={() => setUnlocked(false)}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              title="Lock Dashboard"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* 3-Day Advance Warning or 5-Day Grace Buffer Banner */}
        {subStatus.status === 'expiring_soon' && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900">
                <span className="font-bold block text-sm">
                  Subscription Reminder: Expires in {subStatus.daysRemaining} day{subStatus.daysRemaining === 1 ? '' : 's'}
                </span>
                Please recharge {formatINR(planAmount)} ({billingCycle}) for the next cycle to keep online bookings uninterrupted.
              </div>
            </div>
            <a
              href={renewWaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto flex-shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5 fill-white" />
              <span>Renew via WhatsApp</span>
            </a>
          </div>
        )}

        {subStatus.status === 'grace_buffer' && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-rose-900">
                <span className="font-bold block text-sm">
                  Grace Period Active: Public online bookings will automatically pause in {subStatus.bufferDaysLeft} day{subStatus.bufferDaysLeft === 1 ? '' : 's'}
                </span>
                Your subscription expired on {subStatus.expiresAt}. Renew now ({formatINR(planAmount)}) to avoid downtime.
              </div>
            </div>
            <a
              href={renewWaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto flex-shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5 fill-white" />
              <span>Renew via WhatsApp</span>
            </a>
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 print:hidden">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Live Chairs
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-bold text-slate-900">
                {activeChairsCount} / {salon.total_chairs}
              </span>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Ticking Live
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Today&apos;s Pipeline
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-bold text-slate-900">
                {isReceptionist ? '••• (Owner PIN)' : formatINR(todayRevenue)}
              </span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              VIP Coupons Ready
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-bold text-emerald-700">{vipReadyCount}</span>
              <span className="text-[11px] font-medium text-slate-500">5-Visit Target</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Low Stock Alerts
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className={`text-2xl font-bold ${lowStockCount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                {lowStockCount}
              </span>
              <span className="text-[11px] font-medium text-slate-500">≤ 3 units</span>
            </div>
          </div>
        </div>

        {/* Desktop / Laptop Widescreen Tabs */}
        <div className="hidden lg:flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm w-fit print:hidden">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <kbd
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
                    active ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {tab.keyHint}
                </kbd>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      active ? 'bg-amber-400 text-slate-950' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {activeTab === 'floor' && (
              <LiveFloorTab
                salon={salon}
                bookings={bookings}
                logs={logs}
                searchQuery={searchQuery}
                actorRole={loginRole}
                onRefresh={loadAll}
              />
            )}
            {activeTab === 'retention' && (
              <RetentionTab
                salon={salon}
                records={loyalty}
                searchQuery={searchQuery}
                onRefresh={loadAll}
              />
            )}
            {activeTab === 'qr' && <SmartQRKitTab salon={salon} />}
            {activeTab === 'team' && (
              <TeamTab
                salon={salon}
                staff={staff}
                bookings={bookings}
                searchQuery={searchQuery}
                isOwnerMaster={!isReceptionist}
                onRefresh={loadAll}
              />
            )}
            {activeTab === 'stock' && (
              <StockTab
                salon={salon}
                inventory={inventory}
                searchQuery={searchQuery}
                onRefresh={loadAll}
              />
            )}
            {activeTab === 'settings' && (
              <div className="space-y-6">
                {/* Emergency Pause Bookings & Hours Safeguards */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                          {salon.bookings_paused ? (
                            <PauseCircle className="w-4 h-4 text-rose-600" />
                          ) : (
                            <PlayCircle className="w-4 h-4 text-emerald-600" />
                          )}
                          <span>Online Booking Switch</span>
                        </h3>
                        <p className="text-xs text-slate-600">
                          Emergency toggle to pause online slot bookings today
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleTogglePauseBookings}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                          salon.bookings_paused
                            ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        {salon.bookings_paused ? 'Paused Today' : 'Accepting Bookings'}
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Pause Reason (shown to customers when paused)
                      </label>
                      <input
                        type="text"
                        value={salon.pause_reason || ''}
                        onChange={(e) => handleUpdateSalonSettings({ pause_reason: e.target.value })}
                        placeholder="e.g. Closed today for festival / maintenance"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                    </div>

                    <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Open Time
                        </label>
                        <input
                          type="time"
                          value={salon.opening_time}
                          onChange={(e) => handleUpdateSalonSettings({ opening_time: e.target.value })}
                          className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Close Time
                        </label>
                        <input
                          type="time"
                          value={salon.closing_time}
                          onChange={(e) => handleUpdateSalonSettings({ closing_time: e.target.value })}
                          className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Weekly Off-Day
                        </label>
                        <select
                          value={salon.weekly_off_day || 'None'}
                          onChange={(e) => handleUpdateSalonSettings({ weekly_off_day: e.target.value })}
                          className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                        >
                          {['None', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Storefront Mode, VIP Member Discount & GST */}
                    <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Storefront Mode
                        </label>
                        <select
                          value={salon.storefront_mode || 'editorial_2d'}
                          onChange={(e) =>
                            handleUpdateSalonSettings({
                              storefront_mode: e.target.value as 'editorial_2d' | 'spatial_3d',
                            })
                          }
                          className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
                        >
                          <option value="editorial_2d">Editorial Luxury (2D)</option>
                          <option value="spatial_3d">3D Spatial Interactive</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Member Discount (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={80}
                          value={salon.member_discount_percent ?? 0}
                          onChange={(e) =>
                            handleUpdateSalonSettings({
                              member_discount_percent: Math.max(0, Math.min(80, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Tax / GST (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={salon.gst_percent ?? 0}
                          onChange={(e) =>
                            handleUpdateSalonSettings({
                              gst_percent: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                        />
                      </div>
                    </div>

                    {/* Owner-Controlled On-Time Arrival Bonus (Zero Penalties) */}
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            On-Time Arrival Bonus (Owner-Controlled)
                          </div>
                          <p className="text-[11px] text-slate-500">
                            When ON, rewards punctual guests on their Chair Pass &amp; My Bookings (zero late penalties).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateSalonSettings({
                              on_time_bonus_enabled: !salon.on_time_bonus_enabled,
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex-shrink-0 ${
                            salon.on_time_bonus_enabled
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {salon.on_time_bonus_enabled ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      {salon.on_time_bonus_enabled && (
                        <input
                          type="text"
                          value={salon.on_time_bonus_text ?? 'Complimentary 10-Min Scalp Massage'}
                          onChange={(e) => handleUpdateSalonSettings({ on_time_bonus_text: e.target.value })}
                          placeholder="e.g. Complimentary 10-Min Scalp Massage"
                          className="w-full px-3 py-2 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs font-semibold text-slate-900"
                        />
                      )}
                    </div>

                    {/* Staff Privacy Mode (Anti-Poaching) */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                          <Shield className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Staff Privacy Mode (Mask Customer Numbers)</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Masks customer mobiles as 98XXXXXX42 across Floor &amp; Staff Logs to prevent poaching.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleTogglePrivacyMask}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex-shrink-0 ${
                          salon.privacy_mask_phones
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {salon.privacy_mask_phones ? 'ON (Masked)' : 'OFF'}
                      </button>
                    </div>

                    {/* Installable Mobile App (PWA) */}
                    <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">
                          Installable Mobile App (iPhone &amp; Android)
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Launch full-screen with zero browser bar on iOS Safari &amp; Android Chrome.
                        </span>
                      </div>
                      <PwaInstallButton />
                    </div>
                  </div>

                  {/* Salon Logo Uploader */}
                  <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2">
                    {cloudSyncMsg && (
                      <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
                        <span>{cloudSyncMsg}</span>
                        <span className="text-[10px] uppercase font-mono tracking-wider bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">SYNC</span>
                      </div>
                    )}
                    <LogoUploader
                      logoUrl={salon.logo_url}
                      salonName={salon.name}
                      primaryColor={salon.primary_color}
                      blendWhite={salon.logo_blend_white !== false}
                      onToggleBlendWhite={(val) => handleUpdateSalonSettings({ logo_blend_white: val })}
                      onChange={(newUrl, meta) =>
                        handleUpdateSalonSettings({
                          logo_url: newUrl,
                          ...(meta
                            ? {
                                logo_is_dark_ink: Boolean(meta.isDarkInk),
                                pwa_icon_url: meta.pwaIconUrl,
                              }
                            : {}),
                        })
                      }
                    />
                  </div>
                </div>

                {/* Branch WhatsApp, Owner Private WhatsApp, Google Maps Pin & Chair Photos */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Branch WhatsApp Routing, Google Maps Pin &amp; Storefront Media
                    </h3>
                    <p className="text-xs text-slate-500">
                      Strict role separation: Customers message the Branch Manager; Nightly Closing Reports send privately to the Owner.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-800 mb-1">
                        Branch Manager WhatsApp (Customer Bookings)
                      </label>
                      <input
                        type="tel"
                        value={salon.branch_manager_whatsapp || salon.whatsapp_number || ''}
                        onChange={(e) =>
                          handleUpdateSalonSettings({
                            branch_manager_whatsapp: e.target.value,
                            whatsapp_number: e.target.value,
                          })
                        }
                        placeholder="e.g. 9198XXXXXXXX"
                        className="w-full px-3 py-2 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs font-semibold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-indigo-800 mb-1">
                        Owner Private WhatsApp (Nightly Reports Only)
                      </label>
                      <input
                        type="tel"
                        value={salon.owner_whatsapp || salon.owner_phone || ''}
                        onChange={(e) =>
                          handleUpdateSalonSettings({
                            owner_whatsapp: e.target.value,
                            owner_phone: e.target.value,
                          })
                        }
                        placeholder="e.g. 9199XXXXXXXX"
                        className="w-full px-3 py-2 rounded-xl bg-indigo-50/50 border border-indigo-200 text-xs font-semibold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Google Maps Location Pin URL
                      </label>
                      <input
                        type="url"
                        value={salon.google_maps_url || ''}
                        onChange={(e) => handleUpdateSalonSettings({ google_maps_url: e.target.value })}
                        placeholder="https://maps.google.com/?q=..."
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Branch Email & Address */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Branch Email (Optional)
                      </label>
                      <input
                        type="email"
                        value={salon.branch_email || ''}
                        onChange={(e) => handleUpdateSalonSettings({ branch_email: e.target.value })}
                        placeholder="e.g. hello@yoursalon.com"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Branch Street Address
                      </label>
                      <input
                        type="text"
                        value={salon.address || ''}
                        onChange={(e) => handleUpdateSalonSettings({ address: e.target.value })}
                        placeholder="Exact branch address"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
                      />
                    </div>
                  </div>

                  {/* Hands-Free WhatsApp Business Automation Connection */}
                  <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-indigo-950">
                          WhatsApp Business Automation Connection (Hands-Free 3-Touch Retention)
                        </h4>
                        <p className="text-[11px] text-indigo-700">
                          Connect Meta WhatsApp Cloud API or n8n webhook so automated regrowth &amp; 7-day expiry nudges run daily via /api/cron/retention-nudges.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateSalonSettings({ retention_auto_enabled: !salon.retention_auto_enabled })
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                          salon.retention_auto_enabled
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        Automated WhatsApp Retention: {salon.retention_auto_enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-700 mb-0.5">
                          WhatsApp Business Number
                        </label>
                        <input
                          type="tel"
                          value={salon.whatsapp_business_number || ''}
                          onChange={(e) => handleUpdateSalonSettings({ whatsapp_business_number: e.target.value })}
                          placeholder="e.g. 9198XXXXXXXX"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-700 mb-0.5">
                          Meta Phone Number ID
                        </label>
                        <input
                          type="text"
                          value={salon.whatsapp_phone_number_id || ''}
                          onChange={(e) => handleUpdateSalonSettings({ whatsapp_phone_number_id: e.target.value })}
                          placeholder="e.g. 104298374615"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-700 mb-0.5">
                          Cloud API Access Token
                        </label>
                        <input
                          type="password"
                          value={salon.whatsapp_access_token_enc || ''}
                          onChange={(e) => handleUpdateSalonSettings({ whatsapp_access_token_enc: e.target.value })}
                          placeholder="EAA..."
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-700 mb-0.5">
                          n8n Retention Webhook URL
                        </label>
                        <input
                          type="url"
                          value={salon.n8n_retention_webhook_url || ''}
                          onChange={(e) => handleUpdateSalonSettings({ n8n_retention_webhook_url: e.target.value })}
                          placeholder="https://n8n.yourdomain.com/webhook/..."
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                        />
                      </div>
                    </div>
                  </div>

                  <ChairPhotoUploader
                    normalChairUrl={salon.normal_chair_image_url}
                    vipChairUrl={salon.vip_chair_image_url}
                    vipLabel={salon.vip_chair_label || 'VIP Chair'}
                    onChangeNormal={(url) => handleUpdateSalonSettings({ normal_chair_image_url: url })}
                    onChangeVip={(url) => handleUpdateSalonSettings({ vip_chair_image_url: url })}
                  />

                  <LookbookManager
                    salon={salon}
                    services={services}
                    onSaveLookbook={(lookbook, hideStock) =>
                      handleUpdateSalonSettings({ lookbook_json: lookbook, hide_stock_lookbook: hideStock })
                    }
                  />
                </div>

                {/* Service Menu Manager (Add / Cut / Toggle) */}
                <ServiceManagerPanel
                  salon={salon}
                  services={services}
                  inventory={inventory}
                  onRefresh={loadAll}
                />

                {/* Product Suppliers & Reorder Contacts */}
                <ProductSuppliersPanel
                  salon={salon}
                  inventory={inventory}
                  onRefresh={loadAll}
                />

                {/* Pine Labs Online (Plural) Gateway Settings */}
                <PineLabsConfigPanel
                  salon={salon}
                  onChange={(upd) => handleUpdateSalonSettings(upd)}
                />

                {/* Receptionist PIN, Excel Tax Export & Un-Deletable Cash Drawer Audit Log */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-indigo-600" />
                      <span>Two-Tier PIN Lock &amp; Excel Tax Export</span>
                    </h3>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Front-Desk Receptionist PIN (Floor &amp; Attendance Only)
                      </label>
                      <input
                        type="tel"
                        maxLength={4}
                        value={salon.receptionist_pin || '5678'}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, '').slice(0, 4);
                          if (d.length === 4) handleUpdateSalonSettings({ receptionist_pin: d });
                        }}
                        className="w-28 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono font-bold text-sm text-slate-900"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const wb = XLSX.utils.book_new();
                        const rows = bookings.map((b) => ({
                          Booking_ID: b.id,
                          Date: b.booking_date,
                          Time: b.booking_time,
                          Customer: b.customer_name,
                          Phone: b.customer_phone,
                          Services: b.service_names.join(', '),
                          Chair: b.chair_number,
                          Total_Amount: b.total_price,
                          Payment_Status: b.payment_status || 'pay_at_salon',
                          Status: b.status,
                        }));
                        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Bookings_Tax_Ledger');
                        XLSX.writeFile(wb, `${salon.slug}-bookings-tax-export.xlsx`);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <span>Export Bookings &amp; Tax Ledger (.xlsx)</span>
                    </button>
                  </div>

                  <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      Un-Deletable Cash Drawer &amp; Void Audit Log ({(salon.audit_logs_json || []).length})
                    </h3>
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs">
                      {(salon.audit_logs_json || []).length === 0 ? (
                        <p className="text-slate-400 py-4 text-center">
                          No voids, price overrides, or salary settlements logged yet.
                        </p>
                      ) : (
                        (salon.audit_logs_json || []).map((entry) => (
                          <div key={entry.id} className="py-2 flex items-start justify-between gap-2">
                            <div>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold mr-1.5">
                                {entry.actor_role.toUpperCase()}
                              </span>
                              <span className="text-slate-800 font-medium">{entry.details}</span>
                            </div>
                            <span className="text-[10px] text-slate-400 whitespace-nowrap">
                              {new Date(entry.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Quick Walk-In Modal (Shortcut: N) */}
      <QuickWalkInModal
        isOpen={showQuickWalkIn}
        onClose={() => setShowQuickWalkIn(false)}
        salon={salon}
        services={services}
        staff={staff}
        bookings={bookings}
        onSuccess={() => {
          setActiveTab('floor');
          loadAll();
        }}
      />

      {/* Mobile App-Like Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-2 flex items-center justify-around shadow-lg print:hidden">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-semibold transition-colors ${
                active ? 'text-slate-900' : 'text-slate-500'
              }`}
            >
              <div
                className={`p-1.5 rounded-xl ${active ? 'text-white shadow-sm' : ''}`}
                style={{ backgroundColor: active ? salon.primary_color : undefined }}
              >
                {tab.icon}
              </div>
              <span>{tab.shortLabel}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span className="absolute -top-0.5 right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[9px] font-bold flex items-center justify-center">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function AdminPage() {
  return (
    <ErrorBoundary title="Owner Admin Recovery">
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-50 text-slate-700 flex items-center justify-center text-xs">
            Loading AI Autopilot Dashboard...
          </div>
        }
      >
        <AdminDashboardContent />
      </Suspense>
    </ErrorBoundary>
  );
}
