'use client';

import React, { useState } from 'react';
import { Salon, Service } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Clock, Wand2, PlusCircle, CheckCircle2 } from 'lucide-react';

interface AIStyleAdvisorProps {
  salon: Salon;
  services: Service[];
  onAddComboToBooking: (serviceIds: string[]) => void;
}

type Concern = 'Hair Frizz' | 'Skin Glow' | 'Bridal' | 'Quick Grooming';
type TimeBudget = '30-45 mins' | '60-90 mins' | '2+ hrs Luxury';

const CONCERNS: { id: Concern; label: string; emoji: string }[] = [
  { id: 'Hair Frizz', label: 'Hair Frizz', emoji: '✨' },
  { id: 'Skin Glow', label: 'Skin Glow', emoji: '💎' },
  { id: 'Bridal', label: 'Bridal & Events', emoji: '👑' },
  { id: 'Quick Grooming', label: 'Quick Grooming', emoji: '✂️' },
];

const TIME_BUDGETS: { id: TimeBudget; label: string }[] = [
  { id: '30-45 mins', label: '30–45 mins' },
  { id: '60-90 mins', label: '60–90 mins' },
  { id: '2+ hrs Luxury', label: '2+ hrs Luxury' },
];

export const AIStyleAdvisor: React.FC<AIStyleAdvisorProps> = ({
  salon,
  services,
  onAddComboToBooking,
}) => {
  const [selectedConcern, setSelectedConcern] = useState<Concern>('Hair Frizz');
  const [selectedTime, setSelectedTime] = useState<TimeBudget>('60-90 mins');
  const [added, setAdded] = useState(false);

  // Compute smart AI recommendation based on 2 chips
  const recommendation = React.useMemo(() => {
    let targetIds: string[] = [];
    let reason = '';

    if (selectedConcern === 'Hair Frizz') {
      if (selectedTime === '30-45 mins') {
        targetIds = ['srv-9']; // Anti-Dandruff & Scalp Detox 45m
        reason = 'Fast 45-min cryo scalp reset & conditioning to tame instant frizz.';
      } else if (selectedTime === '60-90 mins') {
        targetIds = ['srv-7', 'srv-1']; // Moroccan Argan Spa (50m) or Women's Cut (50m)
        targetIds = ['srv-2', 'srv-7'];
        reason = 'Moroccan Argan Steam Spa paired with a Couture Blow-Dry seals the cuticle for 3 weeks.';
      } else {
        targetIds = ['srv-8']; // Brazilian Keratin (120m)
        reason = 'Zero-formaldehyde Brazilian Keratin gives 95% frizz elimination and glass-hair shine for 4 months.';
      }
    } else if (selectedConcern === 'Skin Glow') {
      if (selectedTime === '30-45 mins') {
        targetIds = ['srv-5']; // Charcoal Detox 45m
        reason = 'Rapid deep-pore charcoal extraction & clarifying tonic for an instant fresh look.';
      } else if (selectedTime === '60-90 mins') {
        targetIds = ['srv-4']; // O3+ Diamond Facial 60m
        reason = 'Our #1 rated 6-step O3+ Diamond Facial delivers a visible 3-tone glow in 60 minutes.';
      } else {
        targetIds = ['srv-6', 'srv-13']; // 24K Gold Facial (70m) + Foot Reflexology (40m)
        reason = 'Ultimate 24K Gold Collagen Facial + Ayurvedic Kansa Foot Reflexology for head-to-toe radiance.';
      }
    } else if (selectedConcern === 'Bridal') {
      if (selectedTime === '30-45 mins') {
        targetIds = ['srv-5'];
        reason = 'Pre-event rapid skin polish & detox clean-up for camera-ready clarity.';
      } else if (selectedTime === '60-90 mins') {
        targetIds = ['srv-4', 'srv-7'];
        reason = 'Pre-bridal Radiance Combo: O3+ Diamond Glow Facial + Moroccan Argan Hair Spa.';
      } else {
        targetIds = ['srv-10'];
        reason = 'Complete Royal Bridal HD Airbrush Makeover with Kryolan & MAC waterproof finish.';
      }
    } else {
      // Quick Grooming
      if (selectedTime === '30-45 mins') {
        targetIds = ['srv-1'];
        reason = 'Precision Men’s Luxury Haircut & Hot-Towel Beard Sculpt in just 40 minutes.';
      } else if (selectedTime === '60-90 mins') {
        targetIds = ['srv-1', 'srv-5'];
        reason = 'Executive Sharp Combo: Luxury Haircut & Beard Sculpt + Charcoal Detox Clean-Up.';
      } else {
        targetIds = ['srv-11'];
        reason = "Groom's Royal Maharaja Package: Diamond De-tan, Beard Architecture, and Body Polish.";
      }
    }

    const matched = services.filter((s) => targetIds.includes(s.id));
    const fallback = matched.length > 0 ? matched : services.slice(0, 1);
    const totalPrice = fallback.reduce((acc, s) => acc + s.price, 0);
    const totalMins = fallback.reduce((acc, s) => acc + s.duration_minutes, 0);

    return {
      services: fallback,
      totalPrice,
      totalMins,
      reason,
    };
  }, [selectedConcern, selectedTime, services]);

  const handleAdd = () => {
    setAdded(true);
    onAddComboToBooking(recommendation.services.map((s) => s.id));
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 relative z-20 mb-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="bg-white rounded-3xl shadow-xl border border-stone-200/90 overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: 2-Chip Selector */}
          <div className="lg:col-span-7 p-5 sm:p-7 space-y-5">
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-sm"
                style={{ backgroundColor: salon.primary_color }}
              >
                <Wand2 className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">
                  AI Style &amp; Skin Advisor
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-stone-900">
                  Not sure what to book? Pick 2 chips for an instant combo
                </h3>
              </div>
            </div>

            {/* Chip Row 1: Concern */}
            <div>
              <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-2">
                1. Your Primary Goal
              </label>
              <div className="flex flex-wrap gap-2">
                {CONCERNS.map((c) => {
                  const active = selectedConcern === c.id;
                  return (
                    <motion.button
                      key={c.id}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setSelectedConcern(c.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                        active
                          ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      <span>{c.emoji}</span>
                      <span>{c.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Chip Row 2: Time Available */}
            <div>
              <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-2">
                2. Time Available
              </label>
              <div className="flex flex-wrap gap-2">
                {TIME_BUDGETS.map((t) => {
                  const active = selectedTime === t.id;
                  return (
                    <motion.button
                      key={t.id}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setSelectedTime(t.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                        active
                          ? 'text-white border-transparent shadow-sm'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                      style={{
                        backgroundColor: active ? salon.primary_color : undefined,
                      }}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Live AI Recommendation Card */}
          <div className="lg:col-span-5 bg-stone-900 text-white p-5 sm:p-7 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-amber-500/10 blur-2xl pointer-events-none" />

            <AnimatePresence mode="wait">
              <motion.div
                key={`${selectedConcern}-${selectedTime}`}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.25 }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold uppercase tracking-wider border border-amber-500/30">
                    <Sparkles className="w-3 h-3" />
                    AI Recommended Combo
                  </span>
                  <span className="text-xs font-semibold text-stone-400">
                    ⏱ {recommendation.totalMins} mins
                  </span>
                </div>

                <div className="space-y-1.5">
                  {recommendation.services.map((srv) => (
                    <div
                      key={srv.id}
                      className="flex items-center justify-between text-sm font-bold text-white bg-white/5 px-3 py-2 rounded-xl border border-white/10"
                    >
                      <span className="truncate pr-2">{srv.name}</span>
                      <span className="text-amber-300 flex-shrink-0">{formatCurrency(srv.price, salon)}</span>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  {recommendation.reason}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] text-stone-400 uppercase block">Combo Total</span>
                <span className="text-xl font-black text-white">
                  {formatCurrency(recommendation.totalPrice, salon)}
                </span>
              </div>

              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleAdd}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white shadow-lg transition-all"
                style={{ backgroundColor: added ? '#059669' : salon.primary_color }}
              >
                {added ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Added!</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4" />
                    <span>Add Combo to Booking</span>
                  </>
                )}
              </motion.button>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};
