'use client';

import React, { useState, useEffect } from 'react';
import { Salon, Staff, Service, Booking, InstagramReel, SalonFeatureFlags } from '@/types';
import { 
  getSalonData,
  getSalonDataStrict, 
  getAllSalons, 
  getSalonStaff, 
  getSalonServices, 
  getSalonBookings, 
  getInstagramReels, 
  updateFeatureFlags 
} from '@/lib/storage';
import { SalonInactiveScreen } from '@/components/SalonInactiveScreen';
import { WhiteLabelHeader } from '@/components/WhiteLabelHeader';
import { HeroSection } from '@/components/HeroSection';
import { ServiceMenu } from '@/components/ServiceMenu';
import { InstagramShowcase } from '@/components/InstagramShowcase';
import { BookingModal } from '@/components/BookingModal';
import { LoyaltyModal } from '@/components/LoyaltyModal';
import { LiveChairsModal } from '@/components/LiveChairsModal';
import { BookingsDeskModal } from '@/components/BookingsDeskModal';
import { MyBookingsModal } from '@/components/MyBookingsModal';
import { SalonMonogram } from '@/components/LogoUploader';
import { formatCurrency } from '@/lib/utils';
import { buildWhatsAppUrl, getSubscriptionStatus } from '@/lib/utils';
import { AIStyleAdvisor } from '@/components/AIStyleAdvisor';
import { MirrorExperienceBanner } from '@/components/MirrorExperienceBanner';
import { WalkInModeBanner } from '@/components/WalkInModeBanner';
import { LookbookAndPackages } from '@/components/LookbookAndPackages';
import { 
  Phone, 
  MessageCircle, 
  MapPin, 
  Clock, 
  Award,
  Sparkles,
  Calendar,
  Gift,
  Scissors,
  PauseCircle,
  Armchair,
  Crown,
  ExternalLink,
  Mail,
  CalendarCheck
} from 'lucide-react';

interface SalonAppProps {
  initialSalon: Salon;
  initialStaff: Staff[];
  initialServices: Service[];
  initialReels: InstagramReel[];
  initialBookings: Booking[];
  initialChairNumber?: number;
  initialBookingId?: string;
  initialMode?: string;
}

export const SalonApp: React.FC<SalonAppProps> = ({
  initialSalon,
  initialStaff,
  initialServices,
  initialReels,
  initialBookings,
  initialChairNumber,
  initialBookingId,
  initialMode,
}) => {
  const [salon, setSalon] = useState<Salon>(initialSalon);
  const [isHydratingSalon, setIsHydratingSalon] = useState(false);
  const [salonInactive, setSalonInactive] = useState(false);
  const [inactiveSlug, setInactiveSlug] = useState('');
  const [allSalons, setAllSalons] = useState<Salon[]>([initialSalon]);
  const [staff, setStaff] = useState<Staff[]>(initialStaff);
  const [services, setServices] = useState<Service[]>(initialServices);
  const [bookings, setBookings] = useState<Booking[]>(initialBookings);
  const [reels, setReels] = useState<InstagramReel[]>(initialReels);

  // Selected services in menu before opening modal
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);

  // Modals state
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [isLoyaltyOpen, setIsLoyaltyOpen] = useState(false);
  const [isChairsOpen, setIsChairsOpen] = useState(false);
  const [isBookingsDeskOpen, setIsBookingsDeskOpen] = useState(false);
  const [isMyBookingsOpen, setIsMyBookingsOpen] = useState(false);
  const [receptionDeepLink, setReceptionDeepLink] = useState<{ deskCode?: string; branchId?: string } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync client storage, custom salons from /super-admin or Pitch URL params, and all salons
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const activeSlug = params.get('salon') || initialSalon.slug;
    if (activeSlug.toLowerCase() !== initialSalon.slug.toLowerCase()) {
      setIsHydratingSalon(true);
    }
    const pitchName = params.get('name');
    const pitchCity = params.get('city');
    const fallbackParams = pitchName || pitchCity
      ? {
          name: pitchName || undefined,
          city: pitchCity || undefined,
          chairs: params.get('chairs') ? parseInt(params.get('chairs')!, 10) : undefined,
          color: params.get('color') || undefined,
          wa: params.get('wa') || undefined,
          bmwa: params.get('bmwa') || undefined,
          maps: params.get('maps') || undefined,
          logo: params.get('logo') || undefined,
        }
      : undefined;

    Promise.all([
      getSalonDataStrict(activeSlug, fallbackParams),
      getAllSalons(),
    ]).then(async ([strictRes, list]) => {
      if (strictRes.inactive || !strictRes.salon) {
        setInactiveSlug(activeSlug);
        setSalonInactive(true);
        setIsHydratingSalon(false);
        return;
      }
      const current = strictRes.salon;
      setSalon(current);
      if (list && list.length > 0) setAllSalons(list);

      const viewParam = params.get('view');
      const checkinParam = params.get('checkin');
      const deskCodeParam = params.get('desk_code');
      const branchParam = params.get('branch');
      if (viewParam === 'my-bookings' || checkinParam === 'reception') {
        if (checkinParam === 'reception' && deskCodeParam) {
          setReceptionDeepLink({ deskCode: deskCodeParam, branchId: branchParam || current.id });
        }
        setIsMyBookingsOpen(true);
      }
      const [st, srv, bk, rl] = await Promise.all([
        getSalonStaff(current.id),
        getSalonServices(current.id),
        getSalonBookings(current.id),
        getInstagramReels(current.id),
      ]);
      setStaff(st);
      setServices(srv);
      setBookings(bk);
      setReels(rl);
      setIsHydratingSalon(false);
    });
  }, [initialSalon.slug]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--primary-color', salon.primary_color);
      document.documentElement.style.setProperty('--secondary-color', salon.secondary_color);
      document.title = `${salon.name} | Online Booking & VIP Rewards`;
      // Dynamic browser favicon & dynamic PWA manifest
      if (salon.logo_url) {
        let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = salon.logo_url;
      }
      let manifestLink = document.querySelector<HTMLLinkElement>("link[rel='manifest']");
      if (!manifestLink) {
        manifestLink = document.createElement('link');
        manifestLink.rel = 'manifest';
        document.head.appendChild(manifestLink);
      }
      const mParams = new URLSearchParams({
        salon: salon.slug,
        name: salon.name,
        color: salon.primary_color,
      });
      if (salon.pwa_icon_url && salon.pwa_icon_url.length < 3000) {
        mParams.set('pwa_icon', salon.pwa_icon_url);
      } else if (salon.logo_url && salon.logo_url.length < 2000) {
        mParams.set('logo', salon.logo_url);
      }
      manifestLink.href = `/api/manifest?${mParams.toString()}`;
    }
  }, [salon]);

  const visibleServices = services.filter((s) => !s.is_hidden);
  const availableStaff = staff.filter((m) => m.employment_status !== 'left');

  const handleToggleService = (service: Service) => {
    if (selectedServiceIds.includes(service.id)) {
      setSelectedServiceIds(selectedServiceIds.filter((id) => id !== service.id));
    } else {
      setSelectedServiceIds([...selectedServiceIds, service.id]);
    }
  };

  const handleToggleFeature = async (key: keyof SalonFeatureFlags, val: boolean) => {
    const updated = await updateFeatureFlags(salon.id, { [key]: val });
    setSalon({ ...updated });
  };

  const handleSelectSalon = async (slug: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('salon', slug);
    window.history.pushState({}, '', url.toString());

    const current = await getSalonData(slug);
    const staffList = await getSalonStaff(current.id);
    const servicesList = await getSalonServices(current.id);
    const bookingsList = await getSalonBookings(current.id);
    const reelsList = await getInstagramReels(current.id);

    setSalon(current);
    setStaff(staffList);
    setServices(servicesList);
    setBookings(bookingsList);
    setReels(reelsList);
  };

  const refreshData = async () => {
    const current = await getSalonData(salon.slug);
    const bookingsList = await getSalonBookings(current.id);
    setBookings(bookingsList);
  };

  const handleSwitchBranch = async (branch: Salon) => {
    setSalon(branch);
    setSelectedServiceIds([]);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('salon', branch.slug);
      window.history.replaceState({}, '', url.toString());
    }
    const [st, srv, bk, rl] = await Promise.all([
      getSalonStaff(branch.id),
      getSalonServices(branch.id),
      getSalonBookings(branch.id),
      getInstagramReels(branch.id),
    ]);
    setStaff(st);
    setServices(srv);
    setBookings(bk);
    setReels(rl);
  };

  const brandBranches = allSalons
    .filter((b) => (b.brand_id || b.id) === (salon.brand_id || salon.id))
    .sort((a, b) => (a.branch_number || 1) - (b.branch_number || 1));

  const subStatus = mounted ? getSubscriptionStatus(salon) : null;

  if (salonInactive) {
    return <SalonInactiveScreen slug={inactiveSlug} />;
  }

  if (isHydratingSalon) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4 animate-pulse">
          <div className="h-12 w-48 mx-auto rounded-xl bg-stone-200 dark:bg-slate-800" />
          <div className="h-40 w-full rounded-2xl bg-stone-200 dark:bg-slate-800" />
          <div className="h-24 w-full rounded-2xl bg-stone-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  // Auto-Pause Public Website after 5-Day Grace Buffer expires
  if (subStatus?.status === 'expired') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 text-center">
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-sm p-8 space-y-5">
          <div className="flex justify-center">
            <SalonMonogram
              salon={salon}
              sizeClass="w-16 h-16"
              logoHeightClass="h-14 w-auto max-w-[200px]"
            />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
            <PauseCircle className="w-4 h-4" />
            <span>Online Booking Temporarily Paused</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{salon.name}</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Online Booking Temporarily Paused — Please contact salon reception directly to schedule your appointment.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href={`tel:${salon.phone}`}
              className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <Phone className="w-4 h-4" />
              <span>Call {salon.phone}</span>
            </a>
            {(() => {
              const waRecUrl = buildWhatsAppUrl(
                salon.branch_manager_whatsapp || salon.whatsapp_number,
                `Hi ${salon.name}, I would like to book an appointment directly with reception.`,
                salon.calling_code || '91'
              );
              return waRecUrl ? (
                <a
                  href={waRecUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 fill-white" />
                  <span>WhatsApp Reception</span>
                </a>
              ) : (
                <span
                  title="Branch WhatsApp not configured yet"
                  className="px-5 py-3 rounded-xl bg-slate-200 text-slate-500 text-xs font-bold flex items-center justify-center gap-2 cursor-not-allowed"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Branch WhatsApp not configured yet</span>
                </span>
              );
            })()}
          </div>
        </div>
      </div>
    );
  }

  const formatTime12h = (hhmm?: string): string => {
    if (!hhmm || !hhmm.includes(':')) return hhmm || '09:30';
    const [hStr, mStr] = hhmm.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (Number.isNaN(h)) return hhmm;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(Number.isNaN(m) ? 0 : m).padStart(2, '0')} ${ampm}`;
  };

  const openClosePill = (() => {
    const openT = salon.opening_time || '09:30';
    const closeT = salon.closing_time || '21:00';
    const now = new Date();
    const weekday = now.toLocaleDateString('en-US', { weekday: 'long', timeZone: salon.timezone || 'Asia/Kolkata' });
    if (salon.weekly_off_day && salon.weekly_off_day.toLowerCase() !== 'none' && weekday.toLowerCase() === salon.weekly_off_day.toLowerCase()) {
      return { isOpen: false, label: `Closed Today (${salon.weekly_off_day})` };
    }
    const hhmmNow = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: salon.timezone || 'Asia/Kolkata' });
    const isOpen = hhmmNow >= openT && hhmmNow <= closeT;
    return {
      isOpen,
      label: isOpen ? `Open Now • Closes ${formatTime12h(closeT)}` : `Opens ${formatTime12h(openT)}`,
    };
  })();

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden bg-[#0B0D12] text-slate-100">
      {/* Top Branch Switcher & Live Hours Pill */}
      <div className="bg-stone-900 text-white px-4 py-2 border-b border-stone-800">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                openClosePill.isOpen
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${openClosePill.isOpen ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              {openClosePill.label}
            </span>
          </div>

          {brandBranches.length >= 2 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-stone-400 mr-1">
                Branch ({brandBranches.length}):
              </span>
              {brandBranches.map((b, idx) => {
                const active = b.id === salon.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSwitchBranch(b)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                      active
                        ? 'bg-white text-stone-900 shadow-sm'
                        : 'bg-stone-800 text-stone-300 hover:bg-stone-700 hover:text-white'
                    }`}
                  >
                    Branch {b.branch_number || idx + 1}: {b.branch_label?.replace(/^Branch \d+\s*•\s*/i, '') || b.city}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* White-Label Header */}
      <WhiteLabelHeader
        salon={salon}
        onBookClick={() => setIsBookingOpen(true)}
        onLoyaltyClick={() => setIsLoyaltyOpen(true)}
        onMyBookingsClick={() => setIsMyBookingsOpen(true)}
      />

      {/* Smart QR Modes: In-Chair Mirror or Reception Walk-In */}
      {initialChairNumber && initialChairNumber > 0 && (
        <MirrorExperienceBanner
          chairNumber={initialChairNumber}
          salon={salon}
          bookings={bookings}
          services={services}
          bookingIdHint={initialBookingId}
          onRefresh={refreshData}
        />
      )}

      {initialMode === 'walkin' && (
        <WalkInModeBanner
          salon={salon}
          bookings={bookings}
          services={services}
          onRefresh={refreshData}
        />
      )}

      {/* Main Content Sections */}
      <main className="flex-1">
        {/* Mobile-First Hero Section */}
        <HeroSection
          salon={salon}
          onBookClick={() => setIsBookingOpen(true)}
          onLoyaltyClick={() => setIsLoyaltyOpen(true)}
        />

        {/* Live Chair Floor Preview (Custom Client Chair Designs) */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Normal Styling Chairs Card */}
            <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-sm flex items-center gap-4">
              {salon.normal_chair_image_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={salon.normal_chair_image_url}
                  alt="Normal Styling Chairs"
                  className="w-20 h-20 rounded-xl object-cover border border-stone-200 flex-shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700 flex-shrink-0">
                  <Armchair className="w-8 h-8" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    Main Styling Floor
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    {salon.normal_chairs_count ?? salon.total_chairs ?? 5} Chairs Live
                  </span>
                </div>
                <h3 className="font-bold text-sm sm:text-base text-stone-900 mt-0.5">
                  Signature Styling Stations
                </h3>
                <p className="text-xs text-stone-500">
                  Standard Menu Pricing • Instant Slot Allocation
                </p>
              </div>
            </div>

            {/* VIP Chair / Private Suite Card */}
            {(salon.vip_chairs_count ?? 0) > 0 && (
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#231D10] via-[#171923] to-[#1D1609] border border-amber-400/50 text-white shadow-lg flex items-center gap-4">
                {salon.vip_chair_image_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={salon.vip_chair_image_url}
                    alt={salon.vip_chair_label || 'VIP Chair'}
                    className="w-20 h-20 rounded-xl object-cover border-2 border-amber-400 shadow-xs flex-shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 flex-shrink-0">
                    <Crown className="w-8 h-8" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                      <Crown className="w-3 h-3" />
                      {salon.vip_chair_label || 'VIP Chair'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/40 text-[10px] font-bold">
                      {salon.vip_chairs_count} Private {salon.vip_chairs_count === 1 ? 'Suite' : 'Suites'}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm sm:text-base text-white mt-0.5">
                    Luxury VIP Experience
                  </h3>
                  <p className="text-xs text-amber-200 font-semibold">
                    + {formatCurrency(salon.vip_chair_surcharge ?? 200, salon)} Suite Upgrade • Priority Service
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* AI Style & Skin Advisor */}
        {salon.feature_flags.enable_ai_advisor !== false && (
          <AIStyleAdvisor
            salon={salon}
            services={visibleServices}
            onAddComboToBooking={(ids) => {
              setSelectedServiceIds(ids);
              setIsBookingOpen(true);
            }}
          />
        )}

        {/* Categorized Service Menu with Indian Pricing */}
        <ServiceMenu
          salon={salon}
          services={visibleServices}
          selectedServiceIds={selectedServiceIds}
          onToggleService={handleToggleService}
          onProceedToBook={() => setIsBookingOpen(true)}
        />

        {/* Before & After Lookbook + Prepaid Membership Wallets */}
        <LookbookAndPackages
          salon={salon}
          services={visibleServices}
          onBookLook={(serviceIdOrCat) => {
            const match =
              visibleServices.find((s) => s.id === serviceIdOrCat) ||
              visibleServices.find((s) => s.category === serviceIdOrCat) ||
              visibleServices[0];
            if (match) setSelectedServiceIds([match.id]);
            setIsBookingOpen(true);
          }}
          onRefreshSalon={async () => {
            const updated = await getSalonData(salon.slug);
            setSalon(updated);
          }}
        />

        {/* Instagram Showcase (Reels) */}
        <InstagramShowcase salon={salon} reels={reels} />

        {/* Per-Branch Google Maps Location Pin Card */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-10">
          <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0"
                style={{ backgroundColor: salon.primary_color }}
              >
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  {salon.branch_label || `Branch • ${salon.city}`}
                </div>
                <h3 className="font-bold text-sm sm:text-base text-stone-900">
                  {salon.name} — {salon.city}
                </h3>
                <p className="text-xs text-stone-600 mt-0.5">{salon.address}</p>
              </div>
            </div>

            {(() => {
              const mapsHref =
                salon.google_maps_url?.trim() ||
                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${salon.name} ${salon.address} ${salon.city}`
                )}`;
              return (
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm flex-shrink-0"
                >
                  <span>📍 View Location &amp; Directions (Google Maps)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              );
            })()}
          </div>
        </section>
      </main>

      {/* Salon Footer */}
      <footer className="bg-stone-900 text-white border-t border-stone-800 pt-12 pb-24 sm:pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            {/* Salon Info (Single-Logo Rule: Logo ONLY when uploaded, Text Name ONLY when empty) */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                {salon.logo_url ? (
                  <SalonMonogram
                    salon={salon}
                    sizeClass="w-10 h-10"
                    logoHeightClass="h-11 w-auto max-w-[180px]"
                    onDarkBg
                  />
                ) : (
                  <h3 className="font-bold text-lg text-white">{salon.name}</h3>
                )}
              </div>
              <p className="text-xs text-stone-400 leading-relaxed">
                {salon.tagline ? `${salon.tagline} • ` : ''}{salon.city}
              </p>
              <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
                <Award className="w-4 h-4" />
                <span>Google Verified Partner • {salon.google_rating} ★</span>
              </div>
            </div>

            {/* Timings & Address (100% Real Branch Data — Hide Blank Optional Fields) */}
            <div className="space-y-2 text-xs text-stone-300">
              <h4 className="font-bold text-stone-100 text-sm mb-2">Location &amp; Hours</h4>
              {salon.address && (
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <span>{salon.address}</span>
                </p>
              )}
              {salon.opening_time && salon.closing_time && (
                <p className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <span>
                    {salon.weekly_off_day && salon.weekly_off_day.toLowerCase() !== 'none'
                      ? `Closed ${salon.weekly_off_day} • `
                      : 'Open All 7 Days: '}
                    {formatTime12h(salon.opening_time)} - {formatTime12h(salon.closing_time)}
                  </span>
                </p>
              )}
              {salon.phone && (
                <p className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <span>Direct Desk: {salon.phone}</span>
                </p>
              )}
              {salon.branch_email && (
                <p className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <a href={`mailto:${salon.branch_email}`} className="hover:underline">
                    {salon.branch_email}
                  </a>
                </p>
              )}
              {salon.google_maps_url && (
                <p className="pt-1">
                  <a
                    href={salon.google_maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 font-semibold underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>View Location &amp; Directions (Google Maps)</span>
                  </a>
                </p>
              )}
            </div>

            {/* Quick Actions & White-Label Note */}
            <div className="space-y-3">
              <h4 className="font-bold text-stone-100 text-sm">Direct Contact</h4>
              <div className="flex flex-col gap-2">
                {(() => {
                  const waFooterUrl = buildWhatsAppUrl(
                    salon.branch_manager_whatsapp || salon.whatsapp_number,
                    `Hi ${salon.name}, I would like to enquire about an appointment.`,
                    salon.calling_code || '91'
                  );
                  return waFooterUrl ? (
                    <a
                      href={waFooterUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600/90 hover:bg-emerald-600 text-white text-xs font-semibold"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>WhatsApp Concierge</span>
                    </a>
                  ) : (
                    <span
                      title="Branch WhatsApp not configured yet"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-stone-800 text-stone-500 text-xs font-semibold cursor-not-allowed"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Branch WhatsApp not configured yet</span>
                    </span>
                  );
                })()}

                <button
                  onClick={() => setIsLoyaltyOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold text-left"
                >
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Check VIP Loyalty Points</span>
                </button>
              </div>

              <div className="pt-2 text-[11px] text-stone-500">
                White-Label Multi-Tenant Engine • Zero-Password WhatsApp Fast Booking
              </div>
            </div>
          </div>

          <div className="border-t border-stone-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-stone-500 gap-2">
            <p>© {new Date().getFullYear()} {salon.name}. All rights reserved.</p>
            <p className="flex items-center gap-1.5 text-[11px] text-stone-400">
              <span className="font-medium text-stone-300">
                {salon.agency_attribution || 'Autopilot System by Bravik Labs'}
              </span>
            </p>
          </div>
        </div>
      </footer>

      {/* 4-Step Fast Booking Modal */}
      <BookingModal
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
        salon={salon}
        staff={availableStaff}
        services={visibleServices}
        initialSelectedServiceIds={selectedServiceIds}
        onBookingCreated={refreshData}
      />

      {/* Loyalty Reward Modal */}
      <LoyaltyModal
        isOpen={isLoyaltyOpen}
        onClose={() => setIsLoyaltyOpen(false)}
        salon={salon}
        onBookNextVisit={() => setIsBookingOpen(true)}
      />

      {/* Live Chairs Monitor Modal */}
      <LiveChairsModal
        isOpen={isChairsOpen}
        onClose={() => setIsChairsOpen(false)}
        salon={salon}
        bookings={bookings}
      />

      {/* Bookings Desk Admin Modal */}
      <BookingsDeskModal
        isOpen={isBookingsDeskOpen}
        onClose={() => setIsBookingsDeskOpen(false)}
        salon={salon}
        bookings={bookings}
        onRefresh={refreshData}
      />

      <MyBookingsModal
        isOpen={isMyBookingsOpen}
        onClose={() => {
          setIsMyBookingsOpen(false);
          setReceptionDeepLink(null);
        }}
        salon={salon}
        onBookingUpdated={refreshData}
        receptionDeepLink={receptionDeepLink}
      />

      {/* App-Like Mobile Bottom Navigation Bar (Customer-Only) */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#14171F]/95 backdrop-blur-md border-t border-white/10 px-3 py-2 flex items-center justify-around shadow-xl text-slate-200">
        <a
          href="#services-menu"
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-200"
        >
          <Scissors className="w-4 h-4 text-slate-300" />
          <span>Services</span>
        </a>
        <button
          onClick={() => setIsBookingOpen(true)}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-amber-300"
        >
          <Calendar className="w-4 h-4 text-amber-400" />
          <span>Book</span>
        </button>
        <button
          type="button"
          onClick={() => setIsMyBookingsOpen(true)}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-200"
        >
          <CalendarCheck className="w-4 h-4 text-indigo-400" />
          <span>My Bookings</span>
        </button>
        {salon.feature_flags.enable_loyalty && (
          <button
            onClick={() => setIsLoyaltyOpen(true)}
            className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-200"
          >
            <Gift className="w-4 h-4 text-amber-400" />
            <span>Rewards</span>
          </button>
        )}
        {(() => {
          const waBottomUrl = buildWhatsAppUrl(
            salon.branch_manager_whatsapp || salon.whatsapp_number,
            `Hi ${salon.name}, I would like to book an appointment.`,
            salon.calling_code || '91'
          );
          return waBottomUrl ? (
            <a
              href={waBottomUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-emerald-400"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
          ) : (
            <span
              title="Branch WhatsApp not configured yet"
              className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-stone-400 cursor-not-allowed"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </span>
          );
        })()}
      </nav>
    </div>
  );
};
