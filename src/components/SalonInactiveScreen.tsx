'use client';

import React, { useEffect } from 'react';
import { AlertCircle, MessageCircle, ShieldOff } from 'lucide-react';
import { mockStore } from '@/lib/mockStore';
import { buildCrossDeviceQuery } from '@/lib/utils';

interface SalonInactiveScreenProps {
  slug?: string;
}

export const SalonInactiveScreen: React.FC<SalonInactiveScreenProps> = ({ slug }) => {
  useEffect(() => {
    if (typeof window !== 'undefined' && slug) {
      const norm = slug.toLowerCase();
      const local = mockStore.getSalons().find(
        (s) => s.slug.toLowerCase() === norm || s.id.toLowerCase() === norm
      );
      if (local) {
        mockStore.clearDeletedTombstone(norm);
        const query = buildCrossDeviceQuery(local);
        const isOwnerAdmin = window.location.pathname.startsWith('/admin');
        const target = isOwnerAdmin ? `/admin${query}&sa_access=1` : `/${query}`;
        window.location.replace(target);
      }
    }
  }, [slug]);

  const waHref = `https://wa.me/919823045678?text=${encodeURIComponent(
    `Hi Bravik Labs Support, I need assistance regarding salon portal${slug ? ` (${slug})` : ''}.`
  )}`;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4 text-center">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-8 space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldOff className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold uppercase tracking-wider">
            <AlertCircle className="w-3.5 h-3.5" />
            Portal Deactivated
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Salon Portal Inactive or Removed
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            This salon website or owner portal{slug ? ` (${slug})` : ''} is no longer active or has been permanently removed by the administrator.
          </p>
        </div>

        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Contact Bravik Labs</span>
        </a>

        <p className="text-[10px] text-slate-400 font-medium">
          Powered by Bravik Labs • Salon Autopilot OS
        </p>
      </div>
    </div>
  );
};
