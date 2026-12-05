'use client';

import React, { useState, useEffect } from 'react';
import { Salon, Booking, AutopilotLog, Staff, Service } from '@/types';
import { 
  fastForwardChairTimer, 
  completeChairAutopilot, 
  verifyArrivalAndStartChair,
  updateBookingStatus,
  addCashAuditEntry,
  addMidServiceToChair
} from '@/lib/storage';
import { QuickCheckoutDrawer } from './QuickCheckoutDrawer';
import { formatCurrency, formatISTDateTime, maskIndianPhone, buildWhatsAppUrl, getCustomerCheckinPin } from '@/lib/utils';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { 
  Armchair, 
  FastForward, 
  CheckCircle2, 
  Sparkles, 
  Activity, 
  Clock, 
  User, 
  Scissors,
  Bot,
  ShieldAlert,
  ShieldCheck,
  Phone,
  Eye,
  EyeOff,
  Crown,
  KeyRound,
  MessageCircle,
  Ban,
  Receipt,
  Plus,
  Lock
} from 'lucide-react';

interface LiveFloorTabProps {
  salon: Salon;
  bookings: Booking[];
  staff?: Staff[];
  services?: Service[];
  logs: AutopilotLog[];
  searchQuery?: string;
  actorRole?: 'master' | 'branch' | 'receptionist';
  onRefresh: () => void;
}

export const LiveFloorTab: React.FC<LiveFloorTabProps> = ({
  salon,
  bookings,
  staff = [],
  services = [],
  logs,
  searchQuery = '',
  actorRole = 'master',
  onRefresh,
}) => {
  const [mounted, setMounted] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);
  const [autoCompletingIds, setAutoCompletingIds] = useState<string[]>([]);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, boolean>>({});
  const [checkoutBooking, setCheckoutBooking] = useState<Booking | null>(null);
  const [cardAddServiceIds, setCardAddServiceIds] = useState<Record<string, string>>({});

  const toggleRevealPhone = (bookingId: string) => {
    setRevealedPhones((prev) => ({ ...prev, [bookingId]: !prev[bookingId] }));
  };

  useEffect(() => {
    setMounted(true);
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!mounted || nowMs === 0) return;
    const expired = bookings.filter(
      (b) =>
        b.status === 'in_chair' &&
        b.timer_end_at &&
        new Date(b.timer_end_at).getTime() <= nowMs &&
        !autoCompletingIds.includes(b.id)
    );

    if (expired.length > 0) {
      expired.forEach(async (b) => {
        setAutoCompletingIds((prev) => [...prev, b.id]);
        await completeChairAutopilot(b.id);
        try {
          confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } catch {
          // ignore
        }
        onRefresh();
      });
    }
  }, [mounted, nowMs, bookings, autoCompletingIds, onRefresh]);

  const handleFastForward = async (bookingId: string) => {
    await fastForwardChairTimer(bookingId);
    onRefresh();
  };

  const handleSeatConfirmed = async (bookingId: string) => {
    await verifyArrivalAndStartChair(bookingId);
    onRefresh();
  };

  const q = searchQuery.trim().toLowerCase();
  const totalChairs = salon.total_chairs || 5;
  const activeInChair = bookings.filter((b) => b.status === 'in_chair');
  const upcomingConfirmed = bookings.filter(
    (b) =>
      b.status === 'confirmed' &&
      (!q ||
        b.customer_name.toLowerCase().includes(q) ||
        b.customer_phone.includes(q) ||
        b.service_names.some((s) => s.toLowerCase().includes(q)))
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left 8 cols: Live Chair Floor Radar */}
      <div className="lg:col-span-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
              <Armchair className="w-5 h-5 text-indigo-600" />
              <span>Live Salon Floor Radar</span>
            </h2>
            <p className="text-xs text-slate-600">
              Timers auto-complete at 00:00, deduct inventory, &amp; credit verified customer loyalty.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
            {activeInChair.length} / {totalChairs} Active
          </span>
        </div>

        {/* Chair Cards Grid (Normal Chairs + VIP Chairs) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: totalChairs }).map((_, idx) => {
            const chairNum = idx + 1;
            const normalCount = salon.normal_chairs_count ?? totalChairs;
            const isVip = chairNum > normalCount;
            const vipIdx = chairNum - normalCount;
            const chairTitle = isVip
              ? `${salon.vip_chair_label || 'VIP Chair'} #${vipIdx}`
              : `Chair #${chairNum}`;
            const active = activeInChair.find((b) => b.chair_number === chairNum);

            let secsLeft = 0;
            let totalSecs = 1;
            let progressPct = 0;

            if (mounted && active?.timer_end_at) {
              secsLeft = Math.max(
                0,
                Math.floor((new Date(active.timer_end_at).getTime() - nowMs) / 1000)
              );
              totalSecs = Math.max(1, (active.duration_minutes || 40) * 60);
              progressPct = Math.min(100, Math.max(0, ((totalSecs - secsLeft) / totalSecs) * 100));
            }

            const mm = mounted ? String(Math.floor(secsLeft / 60)).padStart(2, '0') : '--';
            const ss = mounted ? String(secsLeft % 60).padStart(2, '0') : '--';
            const assignedStylist = staff.find(
              (st) => st.chair_number === chairNum && st.employment_status !== 'left'
            );

            return (
              <motion.div
                key={chairNum}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className={`p-4 rounded-2xl border shadow-sm flex flex-col justify-between transition-all ${
                  isVip
                    ? 'border-amber-400 ring-1 ring-amber-400/25 bg-amber-50/20'
                    : active
                    ? 'border-amber-200 ring-1 ring-amber-500/10 bg-white'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-lg border flex items-center gap-1 ${
                        isVip
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'text-slate-900 bg-slate-100 border-slate-200'
                      }`}
                    >
                      {isVip && <Crown className="w-3.5 h-3.5 text-amber-600" />}
                      {chairTitle}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        active
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {active ? 'In Service' : 'Available'}
                    </span>
                  </div>
                  {assignedStylist && (
                    <div className="mb-2 text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                      <Scissors className="w-3 h-3 text-indigo-500" />
                      <span>Stylist: {assignedStylist.name}</span>
                    </div>
                  )}

                  {active ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="relative w-14 h-14 flex-shrink-0 flex items-center justify-center">
                          <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                            <circle
                              cx="28"
                              cy="28"
                              r="24"
                              stroke="#f1f5f9"
                              strokeWidth="4.5"
                              fill="none"
                            />
                            <circle
                              cx="28"
                              cy="28"
                              r="24"
                              stroke={secsLeft <= 5 && mounted ? '#10b981' : '#f59e0b'}
                              strokeWidth="4.5"
                              fill="none"
                              strokeLinecap="round"
                              strokeDasharray={150.8}
                              strokeDashoffset={150.8 - (150.8 * progressPct) / 100}
                              className="transition-all duration-500"
                            />
                          </svg>
                          <span className="absolute text-[11px] font-mono font-bold text-slate-900">
                            {mm}:{ss}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <h4 className="font-bold text-sm text-slate-900 truncate flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            {active.customer_name}
                          </h4>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                            <Phone className="w-3 h-3 text-slate-400 flex-shrink-0" />
                            <span className="font-mono">
                              {maskIndianPhone(
                                active.customer_phone,
                                Boolean(salon.privacy_mask_phones) && !revealedPhones[active.id]
                              )}
                            </span>
                            {salon.privacy_mask_phones && (
                              <button
                                type="button"
                                onClick={() => toggleRevealPhone(active.id)}
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 hover:text-indigo-800 ml-0.5"
                              >
                                {revealedPhones[active.id] ? (
                                  <>
                                    <EyeOff className="w-2.5 h-2.5" /> Hide
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-2.5 h-2.5" /> Reveal
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 truncate mt-0.5">
                            {active.service_names.join(', ')}
                          </p>
                          <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <Scissors className="w-3 h-3" />
                            {active.staff_name || 'Expert'} • {formatCurrency(active.total_price, salon)}
                          </p>
                        {active.arrival_verified && (
                          <span className="inline-flex items-center gap-1 mt-1 mr-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                            ARRIVED • In Chair #{chairNum}
                          </span>
                        )}
                        {(active.payment_status === 'verified_paid' || active.payment_status === 'advance_paid' || active.payment_status === 'paid_full') ? (
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                              <ShieldCheck className="w-3 h-3" />
                              VERIFIED PAID (Pine Labs){active.transaction_id || active.pine_payment_id ? ` • Txn: ${active.transaction_id || active.pine_payment_id}` : ''}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                              <Clock className="w-3 h-3" />
                              Pay at Salon (Due at Desk)
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 1-Tap Mid-Service Add-On directly on Chair Card */}
                      {services.length > 0 && !active.invoice_locked && (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={cardAddServiceIds[active.id] || ''}
                            onChange={(e) =>
                              setCardAddServiceIds((prev) => ({ ...prev, [active.id]: e.target.value }))
                            }
                            aria-label="Add Mid-Service Upsell"
                            className="flex-1 min-w-0 min-h-[38px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-800"
                          >
                            <option value="">+ Add Service...</option>
                            {services.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name} ({formatCurrency(s.price, salon)})
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            disabled={!cardAddServiceIds[active.id]}
                            onClick={async () => {
                              const sid = cardAddServiceIds[active.id];
                              if (!sid) return;
                              await addMidServiceToChair(active.id, sid);
                              setCardAddServiceIds((prev) => ({ ...prev, [active.id]: '' }));
                              onRefresh();
                            }}
                            className="min-h-[38px] px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-[11px] font-bold flex items-center gap-0.5 flex-shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add</span>
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-1.5">
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          onClick={() => setCheckoutBooking(active)}
                          className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>Quick Checkout &amp; GST Bill</span>
                        </motion.button>
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          onClick={() => handleFastForward(active.id)}
                          className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          <FastForward className="w-3.5 h-3.5 text-amber-400" />
                          <span>Fast-Forward Timer (Demo 2s)</span>
                        </motion.button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-center">
                      <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1 opacity-80" />
                      <p className="text-xs font-semibold text-slate-700">Station Ready</p>
                      <p className="text-[11px] text-slate-500">Available for booking</p>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Confirmed Queue Ready to Seat */}
        {upcomingConfirmed.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-600" />
              Booked Online — Awaiting Arrival ({upcomingConfirmed.length})
            </h3>
            <div className="space-y-2.5">
              {upcomingConfirmed.map((b) => (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-sm text-slate-900">{b.customer_name}</span>
                      <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full">
                        Chair #{b.chair_number} • {b.booking_time}
                      </span>
                      <span className="text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
                        Awaiting Arrival
                      </span>
                      {(b.payment_status === 'verified_paid' || b.payment_status === 'advance_paid' || b.payment_status === 'paid_full') ? (
                        <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" />
                          VERIFIED PAID (Pine Labs){b.transaction_id || b.pine_payment_id ? ` • Txn: ${b.transaction_id || b.pine_payment_id}` : ''}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Pay at Salon (Due at Desk)
                        </span>
                      )}
                      {b.rescheduled_from && (
                        <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full">
                          Rescheduled by Client ({b.rescheduled_from} → {b.booking_time})
                        </span>
                      )}
                      {b.fraud_flag && (
                        <span
                          title={b.fraud_flag}
                          className="text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full flex items-center gap-1"
                        >
                          <ShieldAlert className="w-3 h-3" />
                          Audit Check
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {b.service_names.join(', ')} ({b.duration_minutes}m) • {formatCurrency(b.total_price, salon)}
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span className="font-mono">
                        {maskIndianPhone(
                          b.customer_phone,
                          Boolean(salon.privacy_mask_phones) && !revealedPhones[b.id]
                        )}
                      </span>
                      {salon.privacy_mask_phones && (
                        <button
                          type="button"
                          onClick={() => toggleRevealPhone(b.id)}
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 hover:text-indigo-800 ml-1"
                        >
                          {revealedPhones[b.id] ? (
                            <>
                              <EyeOff className="w-2.5 h-2.5" /> Hide
                            </>
                          ) : (
                            <>
                              <Eye className="w-2.5 h-2.5" /> Reveal
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    <a
                      href={buildWhatsAppUrl(
                        b.customer_phone,
                        `Hi ${b.customer_name}! Friendly 2-hour reminder for your appointment at *${salon.name}* (${salon.city}) today at *${b.booking_time}* (Chair #${b.chair_number}). See you soon!`,
                        salon.calling_code || '91'
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>2h Reminder</span>
                    </a>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={() => handleSeatConfirmed(b.id)}
                      className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Verify Customer PIN ({getCustomerCheckinPin(b.id, b.customer_phone)}) &amp; Start Chair</span>
                    </motion.button>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateBookingStatus(b.id, 'cancelled');
                        await addCashAuditEntry(salon.id, {
                          actor_role: actorRole,
                          action_type: 'void_session',
                          details: `Voided appointment ${b.id} (${b.customer_name}, ${formatCurrency(b.total_price, salon)})`,
                          amount_delta: -b.total_price,
                        });
                        onRefresh();
                      }}
                      title="Void & Log Audit Entry"
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recently Settled & Locked GST Invoices */}
        {bookings.some((b) => b.invoice_locked) && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
              Settled &amp; Locked GST Invoices
            </h3>
            <div className="space-y-2">
              {bookings
                .filter((b) => b.invoice_locked)
                .slice(0, 5)
                .map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-900">{b.invoice_number || b.id}</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                          SETTLED_LOCKED
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        {b.customer_name} • {b.service_names.join(', ')} • {formatCurrency(b.total_price, salon)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCheckoutBooking(b)}
                      className="min-h-[40px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>View GST Invoice</span>
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Right 4 cols: AI Autopilot Activity Feed */}
      <div className="lg:col-span-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm sticky top-24">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">AI Autopilot Feed</h3>
                <p className="text-[11px] text-slate-500">Real-time background actions</p>
              </div>
            </div>
            <Activity className="w-4 h-4 text-emerald-600 animate-pulse" />
          </div>

          <div className="space-y-2.5 max-h-[58vh] overflow-y-auto pr-1">
            {logs.map((log) => {
              const badgeColor =
                log.type === 'coupon'
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                  : log.type === 'stock' || log.type === 'fraud'
                  ? 'border-rose-200 bg-rose-50/70 text-rose-900'
                  : 'border-slate-200 bg-slate-50 text-slate-800';

              const timeStr = mounted ? formatISTDateTime(log.timestamp) : '';

              return (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`p-3 rounded-xl border text-xs leading-relaxed ${badgeColor}`}
                >
                  <div className="flex items-center justify-between text-[10px] opacity-75 mb-1 font-semibold">
                    <span className="uppercase tracking-wider flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" />
                      {log.type}
                    </span>
                    <span>{timeStr}</span>
                  </div>
                  <p className="font-medium">{log.message}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
      <QuickCheckoutDrawer
        isOpen={Boolean(checkoutBooking)}
        onClose={() => setCheckoutBooking(null)}
        booking={checkoutBooking}
        salon={salon}
        services={services}
        onSettled={onRefresh}
      />
    </div>
  );
};
