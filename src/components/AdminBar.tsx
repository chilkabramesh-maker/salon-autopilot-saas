'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Salon, SalonFeatureFlags } from '@/types';
import { 
  Sliders, 
  Armchair, 
  ClipboardList, 
  ChevronUp, 
  ChevronDown, 
  Sparkles,
  ShieldCheck
} from 'lucide-react';

interface AdminBarProps {
  currentSalon: Salon;
  allSalons: Salon[];
  onSelectSalon: (slug: string) => void;
  onToggleFeature: (key: keyof SalonFeatureFlags, val: boolean) => void;
  onOpenChairs: () => void;
  onOpenBookings: () => void;
  bookingCount: number;
}

export const AdminBar: React.FC<AdminBarProps> = ({
  currentSalon,
  allSalons,
  onSelectSalon,
  onToggleFeature,
  onOpenChairs,
  onOpenBookings,
  bookingCount,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="fixed top-16 left-0 right-0 z-30 pointer-events-none">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pointer-events-auto">
        <div className="bg-stone-900/95 backdrop-blur-md text-white rounded-2xl shadow-xl border border-stone-800 transition-all overflow-hidden">
          {/* Collapsed Bar */}
          <div className="px-4 py-2 flex items-center justify-between text-xs">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 font-bold text-amber-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">White-Label Demo:</span>
              </span>

              {/* Salon Switcher dropdown / pills */}
              <div className="flex items-center gap-1">
                {allSalons.map((s) => {
                  const isActive = s.id === currentSalon.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => onSelectSalon(s.slug)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-white text-stone-900 shadow-xs'
                          : 'text-stone-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {s.city}: {s.name.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2">
              <Link
                href={`/admin?salon=${currentSalon.slug}`}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 transition-colors text-[11px] font-black shadow-sm"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Owner /admin</span>
              </Link>

              <button
                onClick={onOpenChairs}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 transition-colors text-[11px] font-medium"
              >
                <Armchair className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Live Chairs</span> ({currentSalon.total_chairs})
              </button>

              <button
                onClick={onOpenBookings}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 transition-colors text-[11px] font-medium"
              >
                <ClipboardList className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Bookings Desk</span> ({bookingCount})
              </button>

              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-1 rounded-md text-stone-400 hover:text-white transition-colors"
                title="Toggle Feature Flags Panel"
              >
                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Expanded Feature Flags Drawer */}
          {isExpanded && (
            <div className="px-4 py-3 bg-stone-950/80 border-t border-stone-800/80 text-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-stone-300 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-amber-400" />
                  White-Label Feature Flags for &ldquo;{currentSalon.name}&rdquo;:
                </span>
                <span className="text-[10px] text-stone-400">
                  Toggle on/off to see instant UI adaptation
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {Object.entries(currentSalon.feature_flags).map(([key, val]) => {
                  const flagKey = key as keyof SalonFeatureFlags;
                  const label = key
                    .replace('enable_', '')
                    .replace('_', ' ')
                    .toUpperCase();

                  return (
                    <button
                      key={key}
                      onClick={() => onToggleFeature(flagKey, !val)}
                      className={`p-2 rounded-xl border text-left flex items-center justify-between transition-all ${
                        val
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-bold'
                          : 'bg-stone-900 border-stone-800 text-stone-500'
                      }`}
                    >
                      <span className="text-[10px] truncate">{label}</span>
                      <span
                        className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-black ${
                          val ? 'bg-amber-400 text-stone-950' : 'bg-stone-800 text-stone-600'
                        }`}
                      >
                        {val ? '✓' : '✕'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
