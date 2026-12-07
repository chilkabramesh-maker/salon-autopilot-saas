'use client';

import React, { useState, useEffect } from 'react';
import { Salon, Service, Staff, Booking } from '@/types';
import { createNewBooking } from '@/lib/storage';
import { formatCurrency, getISTDateString, getISTTimeString, getStaffDutyDisplay } from '@/lib/utils';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { UserCheck, X, Search, Check, Plus, Scissors, Armchair } from 'lucide-react';

interface QuickWalkInModalProps {
  isOpen: boolean;
  onClose: () => void;
  salon: Salon;
  services: Service[];
  staff: Staff[];
  bookings: Booking[];
  onSuccess: () => void;
}

export const QuickWalkInModal: React.FC<QuickWalkInModalProps> = ({
  isOpen,
  onClose,
  salon,
  services,
  staff,
  bookings,
  onSuccess,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [search, setSearch] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);

  // Custom Service inline entry
  const [showCustom, setShowCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState(350);
  const [customDuration, setCustomDuration] = useState(30);

  // Staff & Chair assignment
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [selectedChair, setSelectedChair] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);

  const currentIstTime = getISTTimeString();
  const salonCutoff = salon.half_day_cutoff || '14:00';
  const activeNonHolidayStaff = staff.filter((m) => {
    if (m.employment_status === 'left') return false;
    const duty = getStaffDutyDisplay(m, currentIstTime, salonCutoff);
    return duty.status !== 'full_holiday';
  });
  const activeOnDutyStaff = activeNonHolidayStaff.filter(
    (m) => getStaffDutyDisplay(m, currentIstTime, salonCutoff).availableNow
  );

  // Compute next available chair
  useEffect(() => {
    if (!isOpen) return;
    const occupied = bookings.filter((b) => b.status === 'in_chair').map((b) => b.chair_number);
    let free = 1;
    for (let c = 1; c <= (salon.total_chairs || 5); c++) {
      if (!occupied.includes(c)) {
        free = c;
        break;
      }
    }
    setSelectedChair(free);
    if (selectedServiceIds.length === 0 && services.length > 0 && !showCustom) {
      setSelectedServiceIds([services[0].id]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const visibleServices = services.filter(
    (s) =>
      !s.is_hidden &&
      (!search.trim() ||
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.category.toLowerCase().includes(search.toLowerCase()))
  );

  const toggleService = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedMenuServices = services.filter((s) => selectedServiceIds.includes(s.id));
  const menuPrice = selectedMenuServices.reduce((sum, s) => sum + (s.price ?? 0), 0);
  const menuDuration = selectedMenuServices.reduce((sum, s) => sum + s.duration_minutes, 0);

  const hasCustomValid = showCustom && customName.trim().length > 0 && customPrice > 0;
  const totalPrice = menuPrice + (hasCustomValid ? Number(customPrice) : 0);
  const totalDuration = menuDuration + (hasCustomValid ? Number(customDuration) : 0);

  const assignedStaffObj = activeOnDutyStaff.find((s) => s.id === selectedStaffId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!name.trim() || cleanPhone.length !== 10) return;
    if (selectedMenuServices.length === 0 && !hasCustomValid) return;

    setSubmitting(true);
    try {
      const finalServiceIds = [
        ...selectedMenuServices.map((s) => s.id),
        ...(hasCustomValid ? [`custom-${Date.now()}`] : []),
      ];
      const finalServiceNames = [
        ...selectedMenuServices.map((s) => s.name),
        ...(hasCustomValid ? [`${customName.trim()} (Custom)`] : []),
      ];

      const finalServicePrices = [
        ...selectedMenuServices.map((s) => s.price ?? 0),
        ...(hasCustomValid ? [customPrice] : []),
      ];

      await createNewBooking({
        salon_id: salon.id,
        customer_name: name.trim(),
        customer_phone: cleanPhone,
        service_ids: finalServiceIds,
        service_names: finalServiceNames,
        service_prices: finalServicePrices,
        staff_id: assignedStaffObj?.id,
        staff_name: assignedStaffObj?.name,
        staff_tier: assignedStaffObj?.tier,
        booking_date: getISTDateString(),
        booking_time: getISTTimeString(),
        duration_minutes: Math.max(10, totalDuration || 30),
        total_price: totalPrice,
        status: 'in_chair',
        chair_number: selectedChair,
        is_walkin: true,
      });

      setName('');
      setPhone('');
      setSelectedServiceIds([]);
      setShowCustom(false);
      setCustomName('');
      onSuccess();
      onClose();
      try {
        confetti({ particleCount: 65, spread: 55, origin: { y: 0.6 } });
      } catch {
        // ignore
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="font-bold text-base text-slate-900">Quick Walk-In Check-In</h3>
              <p className="text-[11px] text-slate-500">
                Multi-service selection + custom entry + instant chair timer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Client Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Client Full Name *
              </label>
              <input
                type="text"
                autoFocus
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rohan Kulkarni"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                10-Digit WhatsApp Number *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="9876543210"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Multi-Service Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Select Services ({selectedMenuServices.length} selected)
              </label>
              <button
                type="button"
                onClick={() => setShowCustom(!showCustom)}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>{showCustom ? 'Hide Custom Entry' : '+ Custom Service / Entry'}</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter menu services..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
              {visibleServices.map((srv) => {
                const checked = selectedServiceIds.includes(srv.id);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => toggleService(srv.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                      checked
                        ? 'bg-indigo-50/70 border-indigo-400 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center border flex-shrink-0 ${
                          checked
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{srv.name}</p>
                        <p className="text-[10px] text-slate-500">{srv.duration_minutes}m</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-slate-900 flex-shrink-0">
                      {srv.is_consultation || srv.price === null ? (srv.price_label || 'Consult') : formatCurrency(srv.price, salon)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Service Inline Form */}
          {showCustom && (
            <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 block">
                Custom Service Entry
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Kids Trim"
                  className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-xs font-semibold text-slate-900"
                />
                <input
                  type="number"
                  min={0}
                  value={customPrice}
                  onChange={(e) => setCustomPrice(Number(e.target.value) || 0)}
                  placeholder="₹ Price"
                  title="Custom Price (₹)"
                  className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-xs font-semibold text-slate-900"
                />
                <input
                  type="number"
                  min={5}
                  step={5}
                  value={customDuration}
                  onChange={(e) => setCustomDuration(Number(e.target.value) || 15)}
                  placeholder="Mins"
                  title="Custom Duration (mins)"
                  className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-xs font-semibold text-slate-900"
                />
              </div>
            </div>
          )}

          {/* Stylist & Chair Assignment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Scissors className="w-3.5 h-3.5 text-slate-500" />
                Assign On-Duty Stylist
              </label>
              <select
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Any On-Duty Stylist</option>
                {activeNonHolidayStaff.map((m) => {
                  const duty = getStaffDutyDisplay(m, currentIstTime, salonCutoff);
                  return (
                    <option key={m.id} value={m.id} disabled={!duty.availableNow}>
                      {m.name} ({m.tier})
                      {!duty.availableNow && duty.walkInDisabledReason
                        ? ` — ${duty.walkInDisabledReason}`
                        : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Armchair className="w-3.5 h-3.5 text-slate-500" />
                Assign Chair #
              </label>
              <select
                value={selectedChair}
                onChange={(e) => setSelectedChair(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {Array.from({ length: salon.normal_chairs_count ?? salon.total_chairs ?? 5 }).map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    Chair #{i + 1} (Normal)
                  </option>
                ))}
                {Array.from({ length: salon.vip_chairs_count ?? 0 }).map((_, i) => {
                  const normalCount = salon.normal_chairs_count ?? salon.total_chairs ?? 5;
                  const chairVal = normalCount + i + 1;
                  return (
                    <option key={chairVal} value={chairVal}>
                      👑 {salon.vip_chair_label || 'VIP Chair'} #{i + 1}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Live Summary & Submit */}
          <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs">
              <span className="text-slate-500 block">
                Est. Duration: <strong className="text-slate-900">{totalDuration} mins</strong>
              </span>
              <span className="text-sm font-black text-slate-900">
                Total Bill: {formatCurrency(totalPrice, salon)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel (Esc)
              </button>
              <button
                type="submit"
                disabled={submitting || (selectedMenuServices.length === 0 && !hasCustomValid) || phone.length < 10 || !name.trim()}
                className="px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm disabled:opacity-50"
                style={{ backgroundColor: salon.primary_color }}
              >
                {submitting ? 'Starting...' : 'Seat & Start Timer'}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
