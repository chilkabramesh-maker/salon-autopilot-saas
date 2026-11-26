'use client';

import React, { useEffect } from 'react';
import { Salon, Booking } from '@/types';
import { formatINR } from '@/lib/utils';
import { Armchair, X, CheckCircle, Clock, User, Scissors } from 'lucide-react';

interface LiveChairsModalProps {
  isOpen: boolean;
  onClose: () => void;
  salon: Salon;
  bookings: Booking[];
}

export const LiveChairsModal: React.FC<LiveChairsModalProps> = ({
  isOpen,
  onClose,
  salon,
  bookings,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totalChairs = salon.total_chairs || 5;
  const todayStr = new Date().toISOString().split('T')[0];

  // Active bookings for today
  const activeBookings = bookings.filter(
    (b) => b.booking_date === todayStr && (b.status === 'in_chair' || b.status === 'confirmed')
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-stone-200 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-stone-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center">
              <Armchair className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">Live Chair Floor Plan</h3>
              <p className="text-xs text-stone-400">
                {salon.name} • {totalChairs} Styling Stations
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-stone-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          <p className="text-xs text-stone-500">
            Real-time visual chair capacity monitor. Automatically blocks booking when all chairs are filled.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {Array.from({ length: totalChairs }).map((_, index) => {
              const chairNum = index + 1;
              const currentBooking = activeBookings.find((b) => b.chair_number === chairNum);
              const isOccupied = Boolean(currentBooking);

              return (
                <div
                  key={chairNum}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                    isOccupied
                      ? 'border-amber-300 bg-amber-50/50 shadow-xs'
                      : 'border-emerald-200 bg-emerald-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                          isOccupied ? 'bg-amber-500 text-white' : 'bg-emerald-600 text-white'
                        }`}
                      >
                        #{chairNum}
                      </div>
                      <span className="font-bold text-xs text-stone-800">
                        Station {chairNum}
                      </span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isOccupied
                          ? currentBooking?.status === 'in_chair'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-blue-100 text-blue-900 border border-blue-300'
                          : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      }`}
                    >
                      {isOccupied
                        ? currentBooking?.status === 'in_chair'
                          ? 'In Service'
                          : 'Booked Slot'
                        : 'Available'}
                    </span>
                  </div>

                  {isOccupied && currentBooking ? (
                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center gap-1.5 text-stone-900 font-bold">
                        <User className="w-3.5 h-3.5 text-stone-400" />
                        <span className="truncate">{currentBooking.customer_name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-stone-600 text-[11px]">
                        <Clock className="w-3 h-3 text-stone-400" />
                        <span>Slot: {currentBooking.booking_time} ({currentBooking.duration_minutes}m)</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-stone-600 text-[11px]">
                        <Scissors className="w-3 h-3 text-stone-400" />
                        <span className="truncate">{currentBooking.staff_name || 'Assigned Stylist'}</span>
                      </div>
                      <p className="text-[10px] text-stone-500 line-clamp-1 pt-1 border-t border-stone-200">
                        {currentBooking.service_names.join(', ')}
                      </p>
                    </div>
                  ) : (
                    <div className="py-3 text-center">
                      <CheckCircle className="w-5 h-5 text-emerald-600 mx-auto mb-1 opacity-70" />
                      <p className="text-[11px] font-semibold text-emerald-800">
                        Station Ready
                      </p>
                      <p className="text-[10px] text-stone-400">Available for next booking</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-stone-50 border-t border-stone-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold"
          >
            Close Floor Plan
          </button>
        </div>
      </div>
    </div>
  );
};
