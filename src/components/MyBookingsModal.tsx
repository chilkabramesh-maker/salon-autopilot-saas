'use client';

import React, { useState, useEffect } from 'react';
import { Booking, Salon, TimeSlot } from '@/types';
import { getCustomerBookings, getTimeSlots, rescheduleCustomerBooking, performReceptionCheckIn } from '@/lib/storage';
import { formatCurrency, getISTDateString, getOrCreateDeviceId, getCustomerCheckinPin } from '@/lib/utils';
import { ReceptionQRScannerModal } from './ReceptionQRScannerModal';
import {
  X,
  Calendar,
  Clock,
  Armchair,
  Camera,
  KeyRound,
  Search,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  History,
} from 'lucide-react';

interface MyBookingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  salon: Salon;
  onBookingUpdated?: () => void;
  receptionDeepLink?: { deskCode?: string; branchId?: string } | null;
}

export const MyBookingsModal: React.FC<MyBookingsModalProps> = ({
  isOpen,
  onClose,
  salon,
  onBookingUpdated,
  receptionDeepLink,
}) => {
  const [phoneInput, setPhoneInput] = useState('');
  const [bookingsList, setBookingsList] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<Booking | null>(null);
  const [deskCodeInputs, setDeskCodeInputs] = useState<Record<string, string>>({});
  const [checkinBanner, setCheckinBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [deepLinkBurned, setDeepLinkBurned] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [newDate, setNewDate] = useState(getISTDateString());
  const [newSlots, setNewSlots] = useState<TimeSlot[]>([]);
  const [selectedNewTime, setSelectedNewTime] = useState('');
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleToast, setRescheduleToast] = useState('');

  const executeCheckIn = async (opts: {
    booking?: Booking;
    phone?: string;
    deskCode: string;
    method: 'google_lens' | 'in_app_scanner' | 'desk_code_pin';
  }) => {
    const res = await performReceptionCheckIn({
      salonId: salon.id,
      bookingId: opts.booking?.id,
      phone: opts.phone || opts.booking?.customer_phone,
      deskCode: opts.deskCode,
      method: opts.method,
    });
    setScannerTarget(null);
    setCheckinBanner({ ok: res.success, text: res.message });
    if (res.success) {
      await loadBookings(opts.phone || phoneInput);
      onBookingUpdated?.();
    }
    return res;
  };

  const loadBookings = async (overridePhone?: string, tryDeepLinkCheckin = false) => {
    setLoading(true);
    try {
      const devId = getOrCreateDeviceId();
      const targetPhone = overridePhone ?? phoneInput;
      const res = await getCustomerBookings(salon.id, {
        phone: targetPhone,
        deviceId: devId,
      });
      setBookingsList(res);

      if (tryDeepLinkCheckin && receptionDeepLink?.deskCode && !deepLinkBurned) {
        const cleanTargetPhone = targetPhone.replace(/\D/g, '').slice(-10);
        const hasTodayCandidate = res.some(
          (b) => b.booking_date === getISTDateString() && b.status === 'confirmed'
        );
        const hasAlreadyCheckedInToday = res.some(
          (b) => b.booking_date === getISTDateString() && (b.status === 'in_chair' || b.arrival_verified)
        );
        if (hasTodayCandidate || hasAlreadyCheckedInToday || cleanTargetPhone.length === 10) {
          setDeepLinkBurned(true);
          const checkRes = await performReceptionCheckIn({
            salonId: salon.id,
            phone: cleanTargetPhone.length === 10 ? cleanTargetPhone : res[0]?.customer_phone,
            deskCode: receptionDeepLink.deskCode,
            method: 'google_lens',
          });
          setCheckinBanner({ ok: checkRes.success, text: checkRes.message });
          if (checkRes.success) {
            const refreshed = await getCustomerBookings(salon.id, {
              phone: targetPhone,
              deviceId: devId,
            });
            setBookingsList(refreshed);
            onBookingUpdated?.();
          }
        } else {
          setCheckinBanner({
            ok: true,
            text: `Reception QR Verified (Desk Code ${receptionDeepLink.deskCode}). Enter your 10-digit registered mobile number above and tap Find to complete 1-tap check-in.`,
          });
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setDeepLinkBurned(false);
    loadBookings('', Boolean(receptionDeepLink?.deskCode));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !scannerTarget) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, salon.id]);

  useEffect(() => {
    if (rescheduleTarget && newDate) {
      getTimeSlots(salon.id, newDate).then((slots) => {
        setNewSlots(slots);
        const firstOpen = slots.find((s) => s.availableChairs > 0);
        setSelectedNewTime(firstOpen?.time || '');
      });
    }
  }, [rescheduleTarget, newDate, salon.id]);

  if (!isOpen) return null;

  const activeBookings = bookingsList.filter(
    (b) => b.status === 'confirmed' || b.status === 'in_chair'
  );
  const pastBookings = bookingsList.filter(
    (b) => b.status === 'completed' || b.status === 'cancelled'
  );

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !newDate || !selectedNewTime) return;
    setRescheduling(true);
    try {
      const updated = await rescheduleCustomerBooking(salon, rescheduleTarget.id, newDate, selectedNewTime);
      if (updated) {
        setRescheduleToast(`Rescheduled ${updated.id} to ${newDate} at ${selectedNewTime} — Salon Owner & Branch Manager notified!`);
        setTimeout(() => setRescheduleToast(''), 5000);
        setRescheduleTarget(null);
        await loadBookings();
        onBookingUpdated?.();
      }
    } finally {
      setRescheduling(false);
    }
  };

  const renderPaymentBadge = (b: Booking) => {
    const isVerified =
      b.payment_status === 'verified_paid' ||
      b.payment_status === 'paid_full' ||
      b.payment_status === 'advance_paid';
    if (isVerified) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
          <ShieldCheck className="w-3 h-3" />
          VERIFIED PAID (Pine Labs){b.transaction_id ? ` • ${b.transaction_id}` : ''}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">
        <Clock className="w-3 h-3" />
        Pay at Salon (Due at Desk)
      </span>
    );
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-sm">
        <div className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200 flex flex-col max-h-[92vh] overflow-hidden">
          {/* Header */}
          <div
            className="px-5 py-4 text-white flex items-center justify-between flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${salon.primary_color} 0%, #0f172a 100%)` }}
          >
            <div>
              <span className="text-[10px] uppercase tracking-widest font-bold text-amber-300 block">
                Order Tracker &amp; History
              </span>
              <h2 className="font-bold text-lg">My Bookings • {salon.name}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close My Bookings"
              className="min-w-[44px] min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cross-Device Phone Lookup Bar */}
          <div className="p-4 bg-stone-50 border-b border-stone-200 flex-shrink-0 space-y-2">
            <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider">
              Cross-Device Booking Lookup (10-Digit Mobile)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  maxLength={10}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, ''))}
                  onKeyDown={(e) => e.key === 'Enter' && loadBookings(phoneInput, Boolean(receptionDeepLink?.deskCode))}
                  placeholder="Enter 10-digit mobile to sync from cloud..."
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-white border border-stone-200 text-sm font-semibold text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>
              <button
                type="button"
                onClick={() => loadBookings(phoneInput, Boolean(receptionDeepLink?.deskCode))}
                disabled={loading}
                className="min-h-[44px] px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center gap-1.5 flex-shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Find</span>
              </button>
            </div>
            {checkinBanner && (
              <div
                className={`p-2.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 ${
                  checkinBanner.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{checkinBanner.text}</span>
              </div>
            )}
            {rescheduleToast && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{rescheduleToast}</span>
              </div>
            )}
          </div>

          {/* Scrollable Body */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-6 flex-1">
            {/* 1. Active / Upcoming Appointments */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <span>Active &amp; Upcoming Appointments ({activeBookings.length})</span>
              </h3>

              {activeBookings.length === 0 ? (
                <div className="p-5 rounded-2xl bg-stone-50 border border-dashed border-stone-300 text-center text-xs text-stone-500">
                  No active appointments found on this device. Enter your 10-digit mobile number above to retrieve bookings from another phone.
                </div>
              ) : (
                <div className="space-y-3">
                  {activeBookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-2xl bg-white border border-stone-200 shadow-sm space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-stone-100 text-stone-800">
                              {b.id}
                            </span>
                            {b.status === 'in_chair' && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold animate-pulse">
                                In Chair #{b.chair_number} • Live
                              </span>
                            )}
                            {b.rescheduled_from && (
                              <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold">
                                Rescheduled
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-bold text-stone-900 mt-1">
                            {salon.name} {salon.branch_label ? `(${salon.branch_label})` : ''}
                          </p>
                          <p className="text-xs text-stone-600">{b.service_names.join(', ')}</p>
                        </div>
                        <div className="text-right">
                          <div className="text-base font-black text-stone-900">
                            {formatCurrency(b.total_price, salon)}
                          </div>
                          <div className="mt-1">{renderPaymentBadge(b)}</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-stone-700 bg-stone-50 p-2.5 rounded-xl border border-stone-200/70">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-stone-400" />
                          <span className="font-semibold">{b.booking_date}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-stone-400" />
                          <span className="font-semibold">{b.booking_time}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Armchair className="w-3.5 h-3.5 text-amber-600" />
                          <span className="font-bold">
                            {b.chair_label || `Chair #${b.chair_number}`}
                          </span>
                        </div>
                      </div>

                      {salon.on_time_bonus_enabled && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                          <span>
                            Arrive on time for your slot to enjoy:{' '}
                            <strong>{salon.on_time_bonus_text || 'Complimentary 10-Min Scalp Massage'}</strong>
                          </span>
                        </div>
                      )}

                      {/* Reschedule Inline Picker */}
                      {rescheduleTarget?.id === b.id ? (
                        <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                          <div className="text-xs font-bold text-indigo-950">
                            Select New Date &amp; Available Slot
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="date"
                              min={getISTDateString()}
                              value={newDate}
                              onChange={(e) => setNewDate(e.target.value)}
                              className="min-h-[44px] px-3 rounded-xl bg-white border border-indigo-200 text-xs font-semibold text-stone-900"
                            />
                            <select
                              value={selectedNewTime}
                              onChange={(e) => setSelectedNewTime(e.target.value)}
                              className="min-h-[44px] px-3 rounded-xl bg-white border border-indigo-200 text-xs font-semibold text-stone-900"
                            >
                              {newSlots
                                .filter((s) => s.availableChairs > 0)
                                .map((s) => (
                                  <option key={s.time} value={s.time}>
                                    {s.displayTime} ({s.availableChairs} chairs free)
                                  </option>
                                ))}
                            </select>
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setRescheduleTarget(null)}
                              className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-stone-600"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={rescheduling || !selectedNewTime}
                              onClick={handleConfirmReschedule}
                              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                            >
                              {rescheduling ? 'Updating...' : 'Confirm Reschedule'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-1">
                          {b.status === 'in_chair' || b.arrival_verified ? (
                            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2.5 rounded-xl">
                              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                              <span>ARRIVED • In Chair #{b.chair_number} (Timer Active)</span>
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setScannerTarget(b)}
                                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                                >
                                  <Camera className="w-4 h-4 text-emerald-400" />
                                  <span>📷 Scan Reception QR at Salon</span>
                                </button>
                                {b.status === 'confirmed' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRescheduleTarget(b);
                                      setNewDate(b.booking_date || getISTDateString());
                                    }}
                                    className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 text-xs font-bold flex items-center justify-center gap-1.5"
                                  >
                                    <Calendar className="w-3.5 h-3.5" />
                                    <span>Reschedule Slot</span>
                                  </button>
                                )}
                              </div>

                              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-[11px] font-bold text-stone-700 flex items-center gap-1">
                                    <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                                    <span>Camera not scanning? Use 4-Digit Check-In PIN</span>
                                  </span>
                                  <span className="font-mono font-black text-sm tracking-[0.18em] text-indigo-700">
                                    PIN: {getCustomerCheckinPin(b.id, b.customer_phone)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={4}
                                    value={deskCodeInputs[b.id] || ''}
                                    onChange={(e) =>
                                      setDeskCodeInputs((prev) => ({
                                        ...prev,
                                        [b.id]: e.target.value.replace(/\D/g, '').slice(0, 4),
                                      }))
                                    }
                                    placeholder="Enter 4-digit Desk Code"
                                    className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-white border border-stone-300 text-xs font-mono font-bold text-stone-900"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      executeCheckIn({
                                        booking: b,
                                        deskCode: deskCodeInputs[b.id] || '',
                                        method: 'desk_code_pin',
                                      })
                                    }
                                    className="min-h-[44px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex-shrink-0"
                                  >
                                    Check In
                                  </button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Previous Visits / Order History */}
            <div className="space-y-3 pt-2 border-t border-stone-200">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-stone-500" />
                <span>Previous Visits &amp; Order History ({pastBookings.length})</span>
              </h3>

              {pastBookings.length === 0 ? (
                <p className="text-xs text-stone-400">No completed or cancelled visits yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {pastBookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[11px] text-stone-700">{b.id}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              b.status === 'completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {b.status}
                          </span>
                        </div>
                        <p className="font-semibold text-stone-900 truncate">{b.service_names.join(', ')}</p>
                        <p className="text-[11px] text-stone-500">
                          {b.booking_date} • {b.booking_time} • Stylist: {b.staff_name || 'Salon Team'}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-stone-900">{formatCurrency(b.total_price, salon)}</div>
                        <div className="mt-1">{renderPaymentBadge(b)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ReceptionQRScannerModal
        isOpen={Boolean(scannerTarget)}
        onClose={() => setScannerTarget(null)}
        salonName={salon.name}
        primaryColor={salon.primary_color}
        onQrScanned={({ deskCode, method }) =>
          executeCheckIn({
            booking: scannerTarget || undefined,
            deskCode,
            method,
          })
        }
      />
    </>
  );
};
