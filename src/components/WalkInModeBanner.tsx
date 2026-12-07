'use client';

import React, { useState } from 'react';
import { Salon, Booking, Service } from '@/types';
import { createNewBooking } from '@/lib/storage';
import { formatCurrency } from '@/lib/utils';
import { motion } from 'framer-motion';
import { Armchair, UserCheck, Clock, CheckCircle2, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';

interface WalkInModeBannerProps {
  salon: Salon;
  bookings: Booking[];
  services: Service[];
  onRefresh: () => void;
}

export const WalkInModeBanner: React.FC<WalkInModeBannerProps> = ({
  salon,
  bookings,
  services,
  onRefresh,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceId, setServiceId] = useState(services[0]?.id || 'srv-1');
  const [checkedInBooking, setCheckedInBooking] = useState<Booking | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const inChairBookings = bookings.filter((b) => b.status === 'in_chair');
  const occupiedChairs = inChairBookings.map((b) => b.chair_number);
  const freeChairs: number[] = [];
  for (let i = 1; i <= salon.total_chairs; i++) {
    if (!occupiedChairs.includes(i)) freeChairs.push(i);
  }

  const estWaitMins = freeChairs.length > 0 ? 0 : 12;

  const handleWalkInCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!name.trim() || cleanPhone.length !== 10) return;

    setSubmitting(true);
    const srv = services.find((s) => s.id === serviceId) || services[0];
    const assignedChair = freeChairs[0] || 1;

    const created = await createNewBooking({
      salon_id: salon.id,
      customer_name: name.trim(),
      customer_phone: cleanPhone,
      service_ids: [srv.id],
      service_names: [srv.name],
      booking_date: new Date().toISOString().split('T')[0],
      booking_time: new Date().toTimeString().slice(0, 5),
      duration_minutes: srv.duration_minutes,
      total_price: srv.price ?? 0,
      status: freeChairs.length > 0 ? 'in_chair' : 'confirmed',
      chair_number: assignedChair,
      is_walkin: true,
    });

    setCheckedInBooking(created);
    setSubmitting(false);
    onRefresh();
    try {
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.4 } });
    } catch {
      // ignore
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-r from-stone-950 via-stone-900 to-stone-950 text-white border-b border-emerald-500/30 shadow-2xl"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left: Live Wait Status */}
          <div className="lg:col-span-5 space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase tracking-wider border border-emerald-500/30">
              <Sparkles className="w-3 h-3" />
              Reception Walk-In Kiosk Mode
            </div>
            <h2 className="text-xl font-black">
              {freeChairs.length > 0
                ? `${freeChairs.length} of ${salon.total_chairs} Chairs Free Now!`
                : 'All Chairs Currently Busy'}
            </h2>
            <div className="flex items-center gap-4 text-xs text-stone-300">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-400">
                <Clock className="w-4 h-4" />
                Est. Wait: {estWaitMins} mins
              </span>
              <span className="flex items-center gap-1.5">
                <Armchair className="w-4 h-4 text-amber-400" />
                Free: {freeChairs.length > 0 ? freeChairs.map((c) => `#${c}`).join(', ') : 'Next in 12m'}
              </span>
            </div>
          </div>

          {/* Right: Instant Self Check-in Form */}
          <div className="lg:col-span-7">
            {checkedInBooking ? (
              <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 flex-shrink-0" />
                  <div>
                    <h3 className="font-bold text-sm text-white">
                      Checked In! Please proceed to Chair #{checkedInBooking.chair_number}
                    </h3>
                    <p className="text-xs text-emerald-200">
                      Pass ID: {checkedInBooking.id} • {checkedInBooking.service_names[0]}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setCheckedInBooking(null);
                    setName('');
                    setPhone('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-bold hover:bg-white/20"
                >
                  Next Guest
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleWalkInCheckIn}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-white/5 p-3 rounded-2xl border border-white/10"
              >
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name"
                  className="px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit WhatsApp"
                  className="px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <select
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name.slice(0, 22)} ({s.is_consultation || s.price === null ? (s.price_label || 'Consult') : formatCurrency(s.price, salon)})
                    </option>
                  ))}
                </select>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="submit"
                  disabled={submitting || phone.length < 10 || !name.trim()}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-1.5 shadow-lg disabled:opacity-50"
                  style={{ backgroundColor: salon.primary_color }}
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{submitting ? 'Checking In...' : 'Self Check-In'}</span>
                </motion.button>
              </form>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
