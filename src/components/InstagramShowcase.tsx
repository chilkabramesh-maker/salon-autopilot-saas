'use client';

import React, { useState, useEffect } from 'react';
import { Salon, InstagramReel } from '@/types';
import { Instagram, Play, Heart, Eye, ExternalLink, X } from 'lucide-react';

interface InstagramShowcaseProps {
  salon: Salon;
  reels: InstagramReel[];
}

export const InstagramShowcase: React.FC<InstagramShowcaseProps> = ({
  salon,
  reels,
}) => {
  const [activeReel, setActiveReel] = useState<InstagramReel | null>(null);

  useEffect(() => {
    if (!activeReel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveReel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeReel]);

  if (!salon.feature_flags.enable_instagram || reels.length === 0) {
    return null;
  }

  return (
    <section className="bg-stone-100/70 border-t border-stone-200/80 py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="text-center max-w-xl mx-auto mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-100 text-pink-700 text-xs font-bold mb-2">
            <Instagram className="w-3.5 h-3.5" />
            <span>@aurasalon.solapur</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-900">
            Instagram Spotlight & Client Transformations
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Real clients, zero filters. Follow our trending reels & before-after artistry.
          </p>
        </div>

        {/* 3 Reel Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {reels.map((reel) => (
            <div
              key={reel.id}
              onClick={() => setActiveReel(reel)}
              className="group relative bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-stone-200 cursor-pointer flex flex-col"
            >
              {/* Aspect Ratio for Vertical Reel (9:16 approx or 4:5 for card) */}
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-stone-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={reel.thumbnail_url}
                  alt={reel.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30" />

                {/* Top Badge */}
                <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[11px] font-bold text-white bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-full">
                  <Instagram className="w-3 h-3 text-pink-400" />
                  <span>Reel</span>
                </div>

                {/* Center Play Button Overlay */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-white/30 backdrop-blur-md border border-white/50 text-white flex items-center justify-center group-hover:scale-110 group-hover:bg-white/40 transition-all shadow-lg">
                    <Play className="w-5 h-5 fill-white ml-0.5" />
                  </div>
                </div>

                {/* Bottom Metrics */}
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <div className="flex items-center justify-between text-xs font-semibold mb-1 text-stone-300">
                    <span className="flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5 text-amber-300" />
                      {reel.views_count} views
                    </span>
                    <span className="flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                      {reel.likes_count}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm leading-snug line-clamp-2 text-white">
                    {reel.title}
                  </h3>
                </div>
              </div>

              {/* Stylist & Tag Footer */}
              <div className="p-3 bg-white border-t border-stone-100 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-stone-700 truncate max-w-[160px]">
                  ✂️ {reel.stylist_name}
                </span>
                <span className="text-pink-600 font-bold bg-pink-50 px-2 py-0.5 rounded-full">
                  {reel.service_tag}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reel Preview Modal */}
      {activeReel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-sm bg-stone-900 rounded-2xl overflow-hidden shadow-2xl border border-stone-800 text-white">
            {/* Modal Header */}
            <div className="p-3 flex items-center justify-between border-b border-stone-800">
              <div className="flex items-center gap-2">
                <Instagram className="w-4 h-4 text-pink-400" />
                <span className="text-xs font-bold">{salon.name}</span>
              </div>
              <button
                onClick={() => setActiveReel(null)}
                className="p-1 rounded-full text-stone-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Simulated Reel Display */}
            <div className="relative aspect-[9/16] w-full bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeReel.thumbnail_url}
                alt={activeReel.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/30" />

              <div className="absolute bottom-4 left-4 right-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-full bg-amber-500 text-white font-bold text-xs flex items-center justify-center">
                    A
                  </div>
                  <span className="text-xs font-bold text-white">aurasalon.solapur</span>
                </div>
                <p className="text-xs text-stone-200 mb-2 leading-relaxed">
                  {activeReel.title}
                </p>
                <p className="text-[11px] text-amber-300 font-semibold mb-4">
                  Artist: {activeReel.stylist_name}
                </p>
                <a
                  href={`https://instagram.com`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold text-xs shadow-lg"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Reel on Instagram</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
