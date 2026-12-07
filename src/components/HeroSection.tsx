'use client';

import React, { useState } from 'react';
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
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const isSpatial3D = salon.storefront_mode === 'spatial_3d';
  const heroBg = salon.interior_photo_url || salon.hero_banner_url;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSpatial3D) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Number((-y * 10).toFixed(2)), ry: Number((x * 12).toFixed(2)) });
  };

  return (
    <section
      className="relative overflow-hidden bg-stone-900 text-white"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
    >
      {/* Background with Darkened Luxe Gradient */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-35 mix-blend-overlay scale-105 transition-transform duration-1000"
        style={{ backgroundImage: `url(${heroBg})` }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: isSpatial3D
            ? `radial-gradient(circle at 50% 20%, ${salon.primary_color}45 0%, rgba(11, 13, 18, 0.88) 55%, #0B0D12 100%)`
            : `linear-gradient(to bottom, rgba(11, 13, 18, 0.78) 0%, rgba(11, 13, 18, 0.94) 80%, #0B0D12 100%)`,
        }}
      />

      <div className="relative max-w-5xl mx-auto px-4 pt-10 pb-16 sm:pt-16 sm:pb-20 text-center">
        {/* Google Rating Badge */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-5">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white text-xs font-medium shadow-lg animate-pulse-subtle">
            <div className="flex items-center text-amber-400">
              <Star className="w-4 h-4 fill-amber-400" />
              <span className="ml-1 font-bold text-sm text-white">{salon.google_rating}</span>
            </div>
            <span className="text-white/60">•</span>
            <span className="text-white/90 font-medium">Google Rating</span>
            {(salon.google_reviews_count ?? 0) > 0 && (
              <span className="text-white/60">({salon.google_reviews_count}+ reviews)</span>
            )}
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
          </div>
        </div>

        {/* Salon Headline & Tagline */}
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-3 leading-tight">
          {salon.name}
        </h1>

        {/* Locality SEO Subtitle (deduplicated from street address) */}
        <p className="text-base sm:text-xl font-light text-stone-200 max-w-2xl mx-auto mb-2">
          {salon.address && salon.tagline && salon.tagline.toLowerCase().includes(salon.address.toLowerCase()) && salon.city
            ? `Premier Hair, Skin & Wellness Studio in ${salon.city}`
            : salon.tagline}
        </p>
        {salon.address && salon.address.trim() !== salon.tagline.trim() && (
          <p className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-stone-300 mb-8">
            <MapPin className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>{salon.address}</span>
          </p>
        )}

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

        {isSpatial3D && (
          <div className="max-w-2xl mx-auto mb-8" style={{ perspective: '1200px' }}>
            <div
              className="relative rounded-2xl overflow-hidden border border-white/20 shadow-2xl transition-transform duration-300 ease-out bg-stone-950/60 backdrop-blur-md"
              style={{
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(8px)`,
                transformStyle: 'preserve-3d',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={heroBg}
                alt={`${salon.name} Interior Showcase`}
                className="w-full h-44 sm:h-60 object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-950/20 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-left">
                <div>
                  <p className="text-[10px] uppercase tracking-widest font-bold text-amber-300">
                    Live Floor &amp; Priority Suites
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-white">
                    {(() => {
                      const cleanBranch = (salon.branch_label || '')
                        .replace(/^branch\s*\d+\s*[•-]?\s*/i, '')
                        .trim();
                      const loc =
                        cleanBranch &&
                        salon.city &&
                        !cleanBranch.toLowerCase().includes(salon.city.toLowerCase()) &&
                        cleanBranch.toLowerCase() !== salon.city.toLowerCase()
                          ? `${cleanBranch} • ${salon.city}`
                          : cleanBranch || salon.city || 'Flagship Studio';
                      return `${loc} • ${salon.normal_chairs_count ?? salon.total_chairs} Styling + ${salon.vip_chairs_count ?? 0} VIP`;
                    })()}
                  </p>
                </div>
                {(salon.member_discount_percent ?? 0) > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/90 text-white text-[10px] font-extrabold shadow-md">
                    {salon.member_discount_percent}% Member Off
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Quick Highlights / Trust Pillars */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4 max-w-xl mx-auto pt-4 border-t border-white/10 text-slate-200 text-xs">
          <div className="flex flex-col items-center p-2.5 rounded-xl bg-[#14171F] border border-white/10 backdrop-blur-xs">
            <Armchair className="w-4 h-4 text-amber-400 mb-1" />
            <span className="font-semibold text-slate-100">
              {(salon.normal_chairs_count ?? salon.total_chairs)} Styling Chairs
              {(salon.vip_chairs_count ?? 0) > 0
                ? ` + ${salon.vip_chairs_count} ${salon.vip_chair_label || 'VIP Chair'}${(salon.vip_chairs_count ?? 0) > 1 ? 's' : ''}`
                : ''}
            </span>
            <span className="text-[10px] text-slate-300">Zero Wait Priority</span>
          </div>
          <div className="flex flex-col items-center p-2.5 rounded-xl bg-[#14171F] border border-white/10 backdrop-blur-xs">
            <Award className="w-4 h-4 text-amber-400 mb-1" />
            <span className="font-semibold text-slate-100">Tiered Stylists</span>
            <span className="text-[10px] text-slate-300">Certified Experts</span>
          </div>
          <div className="flex flex-col items-center p-2.5 rounded-xl bg-[#14171F] border border-white/10 backdrop-blur-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 mb-1" />
            <span className="font-semibold text-slate-100">Premium Products</span>
            <span className="text-[10px] text-slate-300">100% Genuine Care</span>
          </div>
        </div>
      </div>
    </section>
  );
};
