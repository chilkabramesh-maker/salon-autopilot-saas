'use client';

import React from 'react';
import { Salon } from '@/types';
import { Star, Calendar, Gift, Armchair, Award, CheckCircle2, MapPin } from 'lucide-react';

interface HeroSectionProps {
  salon: Salon;
  onBookClick: () => void;
  onLoyaltyClick: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  salon,
  onBookClick,
  onLoyaltyClick,
}) => {
  return (
    <section className="relative overflow-hidden bg-stone-900 text-white">
      {/* Background with Darkened Luxe Gradient */}
      <div 
        className="absolute inset-0 bg-cover bg-center opacity-30 mix-blend-overlay scale-105 transition-transform duration-1000"
        style={{ backgroundImage: `url(${salon.hero_banner_url})` }}
      />
      <div 
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to bottom, rgba(15, 23, 42, 0.75) 0%, rgba(15, 23, 42, 0.92) 80%, #fafaf9 100%)`
        }}
      />

      <div className="relative max-w-4xl mx-auto px-4 pt-10 pb-16 sm:pt-16 sm:pb-20 text-center">
        {/* Google Rating Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white text-xs font-medium mb-5 shadow-lg animate-pulse-subtle">
          <div className="flex items-center text-amber-400">
            <Star className="w-4 h-4 fill-amber-400" />
            <span className="ml-1 font-bold text-sm text-white">{salon.google_rating}</span>
          </div>
          <span className="text-white/60">•</span>
          <span className="text-white/90 font-medium">Google Rating</span>
          <span className="text-white/60">({salon.google_reviews_count}+ reviews)</span>
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
        </div>

        {/* Salon Headline & Tagline */}
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-3 leading-tight">
          {salon.name}
        </h1>

        {/* Locality SEO Subtitle */}
        <p className="text-base sm:text-xl font-light text-stone-200 max-w-2xl mx-auto mb-2">
          {salon.tagline}
        </p>
        <p className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-stone-300 mb-8">
          <MapPin className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>{salon.address}</span>
        </p>

        {/* CTA Buttons - Mobile-First Stack */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 max-w-md mx-auto mb-8">
          <button
            onClick={onBookClick}
            className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl font-bold text-base shadow-xl text-white transition-all transform hover:-translate-y-0.5 active:translate-y-0 active:scale-95"
            style={{ 
              backgroundColor: salon.primary_color,
              boxShadow: `0 10px 25px -5px ${salon.primary_color}80`
            }}
          >
            <Calendar className="w-5 h-5" />
            <span>Book Appointment</span>
          </button>

          {salon.feature_flags.enable_loyalty && (
            <button
              onClick={onLoyaltyClick}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-semibold text-sm bg-white/10 hover:bg-white/20 text-white backdrop-blur-md border border-white/25 transition-all active:scale-95"
            >
              <Gift className="w-4 h-4 text-amber-400" />
              <span>Check My Loyalty Rewards</span>
            </button>
          )}
        </div>

        {/* Quick Highlights / Trust Pillars */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4 max-w-xl mx-auto pt-4 border-t border-white/10 text-stone-300 text-xs">
          <div className="flex flex-col items-center p-2 rounded-lg bg-white/5 backdrop-blur-xs">
            <Armchair className="w-4 h-4 text-amber-400 mb-1" />
            <span className="font-semibold text-white">
              {(salon.normal_chairs_count ?? salon.total_chairs)} Styling Chairs
              {(salon.vip_chairs_count ?? 0) > 0
                ? ` + ${salon.vip_chairs_count} ${salon.vip_chair_label || 'VIP Chair'}${(salon.vip_chairs_count ?? 0) > 1 ? 's' : ''}`
                : ''}
            </span>
            <span className="text-[10px] text-stone-400">Zero Wait Priority</span>
          </div>
          <div className="flex flex-col items-center p-2 rounded-lg bg-white/5 backdrop-blur-xs">
            <Award className="w-4 h-4 text-amber-400 mb-1" />
            <span className="font-semibold text-white">Tiered Stylists</span>
            <span className="text-[10px] text-stone-400">Certified Experts</span>
          </div>
          <div className="flex flex-col items-center p-2 rounded-lg bg-white/5 backdrop-blur-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 mb-1" />
            <span className="font-semibold text-white">Premium Products</span>
            <span className="text-[10px] text-stone-400">100% Genuine Care</span>
          </div>
        </div>
      </div>
    </section>
  );
};
