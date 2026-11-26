'use client';

import React from 'react';
import { Salon } from '@/types';
import { buildWhatsAppUrl } from '@/lib/utils';
import { Phone, MessageCircle, MapPin, Sparkles, ShieldCheck } from 'lucide-react';

interface WhiteLabelHeaderProps {
  salon: Salon;
  onBookClick: () => void;
  onLoyaltyClick: () => void;
}

export const WhiteLabelHeader: React.FC<WhiteLabelHeaderProps> = ({
  salon,
  onBookClick,
  onLoyaltyClick,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 shadow-sm transition-all">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Salon Identity */}
        <div className="flex items-center gap-3">
          <div 
            className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-sm overflow-hidden flex-shrink-0"
            style={{ backgroundColor: salon.primary_color }}
          >
            {salon.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img 
                src={salon.logo_url} 
                alt={salon.name} 
                className="w-full h-full object-cover" 
              />
            ) : (
              salon.name.slice(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-stone-900 text-sm sm:text-base tracking-tight truncate max-w-[170px] sm:max-w-none">
                {salon.name}
              </span>
              <span title="Verified White-Label Partner">
                <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-stone-500">
              <MapPin className="w-3 h-3 text-stone-400" />
              <span>{salon.city}</span>
              <span className="text-stone-300">•</span>
              <span className="text-emerald-700 font-medium">Open Now</span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {salon.feature_flags.enable_loyalty && (
            <button
              onClick={onLoyaltyClick}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Loyalty Rewards</span>
            </button>
          )}

          <a
            href={buildWhatsAppUrl(salon.whatsapp_number, `Hi ${salon.name}, I would like to enquire about appointment availability.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 sm:px-3 sm:py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors flex items-center gap-1.5 text-xs font-medium"
            title="Chat on WhatsApp"
          >
            <MessageCircle className="w-4 h-4 fill-emerald-600 text-emerald-600" />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>

          <a
            href={`tel:${salon.phone}`}
            className="p-2 rounded-full text-stone-600 hover:bg-stone-100 border border-stone-200 transition-colors"
            title="Call Salon"
          >
            <Phone className="w-4 h-4" />
          </a>

          <button
            onClick={onBookClick}
            className="px-3.5 py-1.5 rounded-full text-white text-xs sm:text-sm font-semibold shadow-sm hover:opacity-95 transition-transform active:scale-95"
            style={{ backgroundColor: salon.primary_color }}
          >
            Book Now
          </button>
        </div>
      </div>
    </header>
  );
};
