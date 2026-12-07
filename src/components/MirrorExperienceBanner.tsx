'use client';

import React, { useState, useEffect } from 'react';
import { Salon, Booking, LoyaltyRecord, Service } from '@/types';
import { lookupLoyalty, createNewBooking, verifyMirrorQR } from '@/lib/storage';
import { formatCurrency } from '@/lib/utils';
import { motion } from 'framer-motion';
import { 
  Armchair, 
  Clock, 
  Star, 
  Sparkles, 
  Plus, 
  Check, 
  ExternalLink,
  Gift
} from 'lucide-react';

interface MirrorExperienceBannerProps {
  chairNumber: number;
  salon: Salon;
  bookings: Booking[];
  services: Service[];
  bookingIdHint?: string;
  onRefresh: () => void;
}

export const MirrorExperienceBanner: React.FC<MirrorExperienceBannerProps> = ({
  chairNumber,
  salon,
  bookings,
  services,
  bookingIdHint,
  onRefresh,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [loyalty, setLoyalty] = useState<LoyaltyRecord | null>(null);
  const [addonAdded, setAddonAdded] = useState(false);

  // Auto-verify arrival when Mirror QR or Chair Pass QR is scanned
  useEffect(() => {
    verifyMirrorQR(salon.id, chairNumber, bookingIdHint).then((verified) => {
      if (verified) onRefresh();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salon.id, chairNumber, bookingIdHint]);

  // Find active booking for this chair
  const activeBooking = bookings.find(
    (b) => b.chair_number === chairNumber && b.status === 'in_chair'
  );

  // Tick countdown every second
  useEffect(() => {
    if (!activeBooking?.timer_end_at) {
      setSecondsLeft(0);
      return;
    }

    const updateTick = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(activeBooking.timer_end_at!).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };

    updateTick();
    const interval = setInterval(updateTick, 1000);
    return () => clearInterval(interval);
  }, [activeBooking]);

  // Fetch customer's loyalty record
  useEffect(() => {
    if (activeBooking?.customer_phone) {
      lookupLoyalty(salon.id, activeBooking.customer_phone).then(setLoyalty);
    }
  }, [activeBooking, salon.id]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const totalSecs = (activeBooking?.duration_minutes || 40) * 60;
  const progressPct = activeBooking
    ? Math.min(100, Math.max(0, ((totalSecs - secondsLeft) / totalSecs) * 100))
    : 0;

  const addonService = services.find((s) => s.id === 'srv-13') || services[0];

  const handleQuickAddon = async () => {
    if (!addonService) return;
    setAddonAdded(true);
    await createNewBooking({
      salon_id: salon.id,
      customer_name: activeBooking?.customer_name || `Chair #${chairNumber} Guest`,
      customer_phone: activeBooking?.customer_phone || '9876543210',
      service_ids: [addonService.id],
      service_names: [addonService.name],
      booking_date: new Date().toISOString().split('T')[0],
      booking_time: new Date().toTimeString().slice(0, 5),
      duration_minutes: addonService.duration_minutes,
      total_price: addonService.price ?? 0,
      status: 'confirmed',
      chair_number: chairNumber,
    });
    onRefresh();
    setTimeout(() => setAddonAdded(false), 3000);
  };

  const targetVisits = salon.loyalty_target_visits || 5;
  const currentVisits = loyalty?.total_visits ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-stone-950 text-white border-b border-amber-500/30 shadow-2xl"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Left: Chair & Timer */}
          <div className="flex items-center gap-4">
            {/* Animated Circular Progress Ring */}
            <div className="relative w-16 h-16 flex-shrink-0 flex items-center justify-center">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r="28"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="5"
                  fill="none"
                />
                <motion.circle
                  cx="32"
                  cy="32"
                  r="28"
                  stroke="#f59e0b"
                  strokeWidth="5"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={175.9}
                  strokeDashoffset={175.9 - (175.9 * progressPct) / 100}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <Armchair className="w-4 h-4 text-amber-400" />
                <span className="text-[10px] font-black">#{chairNumber}</span>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold uppercase tracking-wider border border-amber-500/30">
                  In-Chair Mirror Mode
                </span>
                {activeBooking && (
                  <span className="flex items-center gap-1 text-xs font-mono font-bold text-emerald-400">
                    <Clock className="w-3.5 h-3.5" />
                    {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')} left
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-extrabold mt-0.5">
                {activeBooking
                  ? `Welcome, ${activeBooking.customer_name}!`
                  : `Chair #${chairNumber} Smart Mirror Ready`}
              </h2>
              <p className="text-xs text-stone-400">
                {activeBooking
                  ? `Active: ${activeBooking.service_names.join(', ')} • Stylist: ${activeBooking.staff_name || 'Expert'}`
                  : 'Scan & enjoy live service timer, quick add-ons, and loyalty rewards.'}
              </p>
            </div>
          </div>

          {/* Right: Loyalty Progress + Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {activeBooking && (
              <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2 text-xs">
                <Gift className="w-4 h-4 text-amber-400" />
                <div>
                  <span className="text-[10px] text-stone-300 block">Your Loyalty Card</span>
                  <span className="font-bold text-white">
                    {currentVisits} / {targetVisits} Visits
                  </span>
                </div>
              </div>
            )}

            {addonService && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleQuickAddon}
                className="px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 text-white shadow-md"
                style={{ backgroundColor: addonAdded ? '#059669' : salon.primary_color }}
              >
                {addonAdded ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Add-On Requested!</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>Add {addonService.name.split(' ')[0]} ({formatCurrency(addonService.price ?? 0, salon)})</span>
                  </>
                )}
              </motion.button>
            )}

            <a
              href={salon.google_review_url || `https://www.google.com/search?q=${encodeURIComponent(salon.name + ' ' + salon.city + ' reviews')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center gap-1.5 shadow-md"
            >
              <Star className="w-4 h-4 fill-stone-950" />
              <span>1-Tap Google Review</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
