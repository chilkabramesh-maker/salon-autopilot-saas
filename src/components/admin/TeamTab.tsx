'use client';

import React from 'react';
import { Salon, Staff, Booking } from '@/types';
import { toggleStaffAvailability } from '@/lib/storage';
import { formatINR } from '@/lib/utils';
import { motion } from 'framer-motion';
import { Users, Star, Armchair, Briefcase } from 'lucide-react';

interface TeamTabProps {
  salon: Salon;
  staff: Staff[];
  bookings: Booking[];
  searchQuery?: string;
  onRefresh?: () => void;
}

export const TeamTab: React.FC<TeamTabProps> = ({
  staff,
  bookings,
  searchQuery = '',
  onRefresh,
}) => {
  const handleToggleLeave = async (member: Staff) => {
    await toggleStaffAvailability(member.id, !member.is_available);
    onRefresh?.();
  };
  const q = searchQuery.trim().toLowerCase();
  const filtered = staff.filter(
    (m) =>
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.tier.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
          <Users className="w-5 h-5 text-indigo-600" />
          <span>Staff Expertise Tiers &amp; Live Workload</span>
        </h2>
        <p className="text-xs text-slate-600">
          Transparent seniority pricing tiers with real-time station assignments
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((member, idx) => {
          const activeCount = bookings.filter(
            (b) => b.staff_id === member.id && (b.status === 'in_chair' || b.status === 'confirmed')
          ).length;
          const completedCount = bookings.filter(
            (b) => b.staff_id === member.id && b.status === 'completed'
          ).length;

          const tierBadge =
            member.tier === 'Senior Expert'
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
              : member.tier === 'Intermediate'
              ? 'bg-amber-50 text-amber-700 border-amber-200'
              : 'bg-slate-100 text-slate-700 border-slate-200';

          return (
            <motion.div
              key={member.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={member.avatar_url}
                    alt={member.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="font-bold text-sm text-slate-900 truncate">{member.name}</h3>
                    <span className="flex items-center gap-0.5 text-xs font-bold text-amber-600">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {member.rating}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 truncate">{member.role}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${tierBadge}`}>
                      {member.tier}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600">
                      {member.tier_surcharge > 0 ? `+${formatINR(member.tier_surcharge)}` : 'Standard ₹0'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleLeave(member)}
                      className={`ml-auto px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                        member.is_available !== false
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      {member.is_available !== false ? 'Available' : 'On Leave'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {member.specialties.map((sp) => (
                  <span
                    key={sp}
                    className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium"
                  >
                    {sp}
                  </span>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[10px] text-slate-500 block">Station</span>
                  <span className="font-bold text-slate-900 flex items-center justify-center gap-1">
                    <Armchair className="w-3 h-3 text-indigo-600" />
                    #{member.chair_number || '-'}
                  </span>
                </div>
                <div className="p-2 rounded-xl bg-amber-50 border border-amber-200/70">
                  <span className="text-[10px] text-amber-700 block">Queue</span>
                  <span className="font-bold text-amber-900 flex items-center justify-center gap-1">
                    <Briefcase className="w-3 h-3" />
                    {activeCount} Active
                  </span>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200/70">
                  <span className="text-[10px] text-emerald-700 block">Done</span>
                  <span className="font-bold text-emerald-900">{completedCount} Today</span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
