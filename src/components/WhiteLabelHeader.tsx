'use client';

import React from 'react';
import { Salon } from '@/types';
import { buildWhatsAppUrl } from '@/lib/utils';
import { SalonMonogram } from './LogoUploader';
import { ThemeSwitcher } from './ThemeProvider';
import { Phone, MessageCircle, MapPin, Sparkles, ShieldCheck, CalendarCheck } from 'lucide-react';

interface WhiteLabelHeaderProps {
  salon: Salon;
  onBookClick: () => void;
  onLoyaltyClick: () => void;
  onMyBookingsClick?: () => void;
}

export const WhiteLabelHeader: React.FC<WhiteLabelHeaderProps> = ({
  salon,
  onBookClick,
  onLoyaltyClick,
  onMyBookingsClick,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 shadow-sm transition-all">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Salon Identity (Single-Logo Rule: Logo ONLY when uploaded, Text Name ONLY when empty) */}
        <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
          {salon.logo_url ? (
            <div className="flex items-center gap-2 min-w-0">
              <SalonMonogram
                salon={salon}
                sizeClass="w-10 h-10"
                logoHeightClass="h-11 sm:h-12 w-auto max-w-[180px]"
              />
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-stone-500">
                <MapPin className="w-3 h-3 text-stone-400" />
                <span>{salon.city}</span>
              </span>
            </div>
          ) : (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-bold text-stone-900 text-sm sm:text-base tracking-tight truncate max-w-[160px] sm:max-w-[200px] lg:max-w-none">
                  {salon.name}
                </span>
                <span title="Verified White-Label Partner">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                </span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-stone-500">
                <MapPin className="w-3 h-3 text-stone-400" />
                <span>{salon.city}</span>
              </div>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <div className="hidden md:inline-flex">
            <ThemeSwitcher compact />
          </div>
          {onMyBookingsClick && (
            <button
              type="button"
              onClick={onMyBookingsClick}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-stone-100 text-stone-800 border border-stone-200 hover:bg-stone-200 transition-colors"
            >
              <CalendarCheck className="w-3.5 h-3.5 text-stone-700" />
              <span>My Bookings</span>
            </button>
          )}
          {salon.feature_flags.enable_loyalty && (
            <button
              onClick={onLoyaltyClick}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Loyalty Rewards</span>
            </button>
          )}

          {(() => {
            const waUrl = buildWhatsAppUrl(
              salon.branch_manager_whatsapp || salon.whatsapp_number,
              `Hi ${salon.name}, I would like to enquire about appointment availability.`,
              salon.calling_code || '91'
            );
            return waUrl ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 sm:px-3 sm:py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors flex items-center gap-1.5 text-xs font-medium"
                title="Chat on WhatsApp"
              >
                <MessageCircle className="w-4 h-4 fill-emerald-600 text-emerald-600" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            ) : (
              <span
                title="Branch WhatsApp not configured yet"
                className="p-1.5 sm:px-3 sm:py-1.5 rounded-full bg-stone-100 text-stone-400 border border-stone-200 flex items-center gap-1.5 text-xs font-medium cursor-not-allowed"
              >
                <MessageCircle className="w-4 h-4" />
                <span className="hidden sm:inline">WhatsApp</span>
              </span>
            );
          })()}

          <a
            href={`tel:${salon.phone}`}
            className="p-1.5 sm:p-2 rounded-full text-stone-600 hover:bg-stone-100 border border-stone-200 transition-colors"
            title="Call Salon"
          >
            <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </a>

          <button
            onClick={onBookClick}
            className="px-3 py-1.5 sm:px-3.5 rounded-full text-white text-xs sm:text-sm font-semibold whitespace-nowrap shadow-sm hover:opacity-95 transition-transform active:scale-95"
            style={{ backgroundColor: salon.primary_color }}
          >
            Book Now
          </button>
        </div>
      </div>
    </header>
  );
};
