'use client';

import React, { useState, useEffect } from 'react';
import { Salon, Booking, BookingStatus } from '@/types';
import { formatCurrency, formatPhoneIndian } from '@/lib/utils';
import { updateBookingStatus } from '@/lib/storage';
import { X, Search, Calendar, User, Armchair, CheckCircle2, Clock, Ban } from 'lucide-react';

interface BookingsDeskModalProps {
  isOpen: boolean;
  onClose: () => void;
  salon: Salon;
  bookings: Booking[];
  onRefresh: () => void;
}

export const BookingsDeskModal: React.FC<BookingsDeskModalProps> = ({
  isOpen,
  onClose,
  salon,
  bookings,
  onRefresh,
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filtered = bookings.filter((b) => {
    const matchesStatus = filterStatus === 'all' || b.status === filterStatus;
    const matchesSearch =
      b.customer_name.toLowerCase().includes(search.toLowerCase()) ||
      b.customer_phone.includes(search) ||
      b.id.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const handleStatusChange = async (id: string, newStatus: BookingStatus) => {
    await updateBookingStatus(id, newStatus);
    onRefresh();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-stone-200 flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-stone-900 text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base">Salon Appointments Desk</h3>
            <p className="text-xs text-stone-400">
              Manage client appointments, chair allocation &amp; check-in status
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-stone-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 bg-stone-50 border-b border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
            {['all', 'confirmed', 'in_chair', 'completed', 'cancelled'].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize whitespace-nowrap transition-colors ${
                  filterStatus === st
                    ? 'bg-stone-900 text-white'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client, phone, ID..."
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-stone-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-stone-400"
            />
          </div>
        </div>

        {/* Table / List */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-stone-400 text-xs">
              No bookings found matching current filters.
            </div>
          ) : (
            filtered.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-2xl border border-stone-200 bg-white hover:border-stone-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs bg-stone-100 text-stone-800 px-2 py-0.5 rounded">
                      {b.id}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                        b.status === 'confirmed'
                          ? 'bg-blue-100 text-blue-800'
                          : b.status === 'in_chair'
                          ? 'bg-amber-100 text-amber-800'
                          : b.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {b.status.replace('_', ' ')}
                    </span>
                  </div>

                  <h4 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                    {b.customer_name}
                    <span className="text-xs font-normal text-stone-500">
                      ({formatPhoneIndian(b.customer_phone)})
                    </span>
                  </h4>

                  <p className="text-xs text-stone-600">
                    {b.service_names.join(', ')}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500 pt-1">
                    <span className="flex items-center gap-1 font-semibold text-stone-700">
                      <Armchair className="w-3.5 h-3.5 text-amber-600" />
                      Chair #{b.chair_number}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-stone-400" />
                      {b.booking_date} at {b.booking_time}
                    </span>
                    <span>•</span>
                    <span>Stylist: {b.staff_name || 'Any Available'}</span>
                  </div>
                </div>

                {/* Right Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 border-t md:border-t-0 pt-3 md:pt-0">
                  <div className="text-left md:text-right pr-3">
                    <span className="text-xs text-stone-400 block">Total</span>
                    <span className="text-base font-black text-stone-900">
                      {formatCurrency(b.total_price, salon)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {b.status === 'confirmed' && (
                      <button
                        onClick={() => handleStatusChange(b.id, 'in_chair')}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>Seat in Chair</span>
                      </button>
                    )}

                    {b.status === 'in_chair' && (
                      <button
                        onClick={() => handleStatusChange(b.id, 'completed')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Complete</span>
                      </button>
                    )}

                    {b.status !== 'cancelled' && b.status !== 'completed' && (
                      <button
                        onClick={() => handleStatusChange(b.id, 'cancelled')}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Cancel Booking"
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
