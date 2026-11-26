'use client';

import React, { useState, useEffect } from 'react';
import { Salon, Staff, Service, Booking, InstagramReel, SalonFeatureFlags } from '@/types';
import { 
  getSalonData, 
  getAllSalons, 
  getSalonStaff, 
  getSalonServices, 
  getSalonBookings, 
  getInstagramReels, 
  updateFeatureFlags 
} from '@/lib/storage';
import { WhiteLabelHeader } from '@/components/WhiteLabelHeader';
import { HeroSection } from '@/components/HeroSection';
import { ServiceMenu } from '@/components/ServiceMenu';
import { InstagramShowcase } from '@/components/InstagramShowcase';
import { BookingModal } from '@/components/BookingModal';
import { LoyaltyModal } from '@/components/LoyaltyModal';
import { LiveChairsModal } from '@/components/LiveChairsModal';
import { BookingsDeskModal } from '@/components/BookingsDeskModal';
import { AdminBar } from '@/components/AdminBar';
import { SalonMonogram } from '@/components/LogoUploader';
import { buildWhatsAppUrl } from '@/lib/utils';
import { AIStyleAdvisor } from '@/components/AIStyleAdvisor';
import { MirrorExperienceBanner } from '@/components/MirrorExperienceBanner';
import { WalkInModeBanner } from '@/components/WalkInModeBanner';
import Link from 'next/link';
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
  ShieldCheck
} from 'lucide-react';

interface SalonAppProps {
  initialSalon: Salon;
  initialStaff: Staff[];
  initialServices: Service[];
  initialReels: InstagramReel[];
  initialBookings: Booking[];
  initialChairNumber?: number;
  initialMode?: string;
}

export const SalonApp: React.FC<SalonAppProps> = ({
  initialSalon,
  initialStaff,
  initialServices,
  initialReels,
  initialBookings,
  initialChairNumber,
  initialMode,
}) => {
  const [salon, setSalon] = useState<Salon>(initialSalon);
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

  // Sync client storage, custom salons from /super-admin or Pitch URL params, and all salons
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const activeSlug = params.get('salon') || initialSalon.slug;
    const pitchName = params.get('name');
    const fallbackParams = pitchName
      ? {
          name: pitchName,
          city: params.get('city') || undefined,
          chairs: params.get('chairs') ? parseInt(params.get('chairs')!, 10) : undefined,
          color: params.get('color') || undefined,
          wa: params.get('wa') || undefined,
        }
      : undefined;

    Promise.all([
      getSalonData(activeSlug, fallbackParams),
      getAllSalons(),
    ]).then(async ([current, list]) => {
      setSalon(current);
      if (list && list.length > 0) setAllSalons(list);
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
    });
  }, [initialSalon.slug]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--primary-color', salon.primary_color);
      document.documentElement.style.setProperty('--secondary-color', salon.secondary_color);
      if (salon.meta_title) {
        document.title = salon.meta_title;
      }
      // Dynamic browser favicon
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
  }, [salon]);

  const visibleServices = services.filter((s) => !s.is_hidden);
  const availableStaff = staff.filter((m) => m.is_available !== false);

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

  return (
    <div className="relative min-h-screen flex flex-col pt-10 sm:pt-11">
      {/* Floating White-Label Switcher & Admin Bar */}
      <AdminBar
        currentSalon={salon}
        allSalons={allSalons}
        onSelectSalon={handleSelectSalon}
        onToggleFeature={handleToggleFeature}
        onOpenChairs={() => setIsChairsOpen(true)}
        onOpenBookings={() => setIsBookingsDeskOpen(true)}
        bookingCount={bookings.length}
      />

      {/* White-Label Header */}
      <WhiteLabelHeader
        salon={salon}
        onBookClick={() => setIsBookingOpen(true)}
        onLoyaltyClick={() => setIsLoyaltyOpen(true)}
      />

      {/* Smart QR Modes: In-Chair Mirror or Reception Walk-In */}
      {initialChairNumber && initialChairNumber > 0 && (
        <MirrorExperienceBanner
          chairNumber={initialChairNumber}
          salon={salon}
          bookings={bookings}
          services={services}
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

        {/* Instagram Showcase (Reels) */}
        <InstagramShowcase salon={salon} reels={reels} />
      </main>

      {/* Salon Footer */}
      <footer className="bg-stone-900 text-white border-t border-stone-800 pt-12 pb-24 sm:pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            {/* Salon Info */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <SalonMonogram salon={salon} sizeClass="w-9 h-9 rounded-full" />
                <h3 className="font-bold text-lg text-white">{salon.name}</h3>
              </div>
              <p className="text-xs text-stone-400 leading-relaxed">
                {salon.tagline}. High-end hair styling, facial therapies, and bridal couture in {salon.city}.
              </p>
              <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
                <Award className="w-4 h-4" />
                <span>Google Verified Partner • {salon.google_rating} ★</span>
              </div>
            </div>

            {/* Timings & Address */}
            <div className="space-y-2 text-xs text-stone-300">
              <h4 className="font-bold text-stone-100 text-sm mb-2">Location &amp; Hours</h4>
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <span>{salon.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span>Open All 7 Days: {salon.opening_time} AM - {salon.closing_time} PM</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span>Direct Desk: {salon.phone}</span>
              </p>
            </div>

            {/* Quick Actions & White-Label Note */}
            <div className="space-y-3">
              <h4 className="font-bold text-stone-100 text-sm">Direct Contact</h4>
              <div className="flex flex-col gap-2">
                <a
                  href={buildWhatsAppUrl(salon.whatsapp_number)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600/90 hover:bg-emerald-600 text-white text-xs font-semibold"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Concierge</span>
                </a>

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
            <p className="flex items-center gap-1">
              <span>Powered by</span>
              <span className="font-bold text-stone-300">WhiteLabel SalonOS</span>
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

      {/* App-Like Mobile Bottom Navigation Bar */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 px-3 py-2 flex items-center justify-around shadow-lg">
        <a
          href="#services-menu"
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-stone-600"
        >
          <Scissors className="w-4 h-4" />
          <span>Services</span>
        </a>
        <button
          onClick={() => setIsBookingOpen(true)}
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold"
          style={{ color: salon.primary_color }}
        >
          <Calendar className="w-4 h-4" />
          <span>Book</span>
        </button>
        <button
          onClick={() => setIsLoyaltyOpen(true)}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-stone-600"
        >
          <Gift className="w-4 h-4 text-amber-600" />
          <span>Rewards</span>
        </button>
        <Link
          href={`/admin?salon=${salon.slug}`}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-stone-600"
        >
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Owner</span>
        </Link>
      </nav>
    </div>
  );
};
