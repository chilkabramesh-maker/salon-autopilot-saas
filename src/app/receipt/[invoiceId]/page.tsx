'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Booking, LoyaltyRecord, Salon, Service } from '@/types';
import { getReceiptByInvoiceId } from '@/lib/storage';
import { formatCurrency } from '@/lib/utils';
import { SalonMonogram } from '@/components/LogoUploader';
import { Printer, Lock, Scissors, Armchair, Sparkles, ArrowLeft, Receipt } from 'lucide-react';

export default function PublicReceiptPage() {
  const params = useParams<{ invoiceId: string }>();
  const invoiceId = params?.invoiceId || '';
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    booking: Booking | null;
    salon: Salon | null;
    services: Service[];
    loyalty: LoyaltyRecord | null;
  }>({ booking: null, salon: null, services: [], loyalty: null });

  useEffect(() => {
    if (!invoiceId) {
      setLoading(false);
      return;
    }
    getReceiptByInvoiceId(invoiceId)
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [invoiceId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white rounded-3xl border border-stone-200 p-8 text-center space-y-3 animate-pulse">
          <Receipt className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="text-sm font-semibold text-stone-600">Loading Official Tax Invoice...</p>
        </div>
      </div>
    );
  }

  const { booking, salon, services, loyalty } = data;

  if (!booking || !salon) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-3xl border border-stone-200 shadow-sm p-8 text-center space-y-4">
          <Receipt className="w-10 h-10 text-stone-300 mx-auto" />
          <h1 className="text-lg font-black text-stone-900">Receipt Not Found</h1>
          <p className="text-xs text-stone-500">
            Invoice <span className="font-mono font-bold">{decodeURIComponent(invoiceId)}</span> could not be located.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-stone-900 text-white text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    );
  }

  const itemized = booking.service_ids.map((id, idx) => {
    const found =
      services.find((s) => s.id === id) ||
      services.find((s) => s.name === booking.service_names[idx]);
    const lockedPrice = booking.service_prices?.[idx];
    return {
      name: found?.name || booking.service_names[idx] || 'Salon Service',
      duration: found?.duration_minutes ?? 30,
      price: typeof lockedPrice === 'number' && lockedPrice > 0 ? lockedPrice : found?.price ?? 0,
    };
  });

  const grossTotal =
    booking.gross_service_total ??
    (itemized.reduce((s, i) => s + i.price, 0) || booking.total_price);
  const gstPct = salon.gst_percent ?? 0;
  const cgst = booking.cgst_amount ?? 0;
  const sgst = booking.sgst_amount ?? 0;
  const totalDiscount = booking.discount_amount || 0;
  const finalBilled = booking.final_billed_amount ?? booking.total_price;
  const calculatedTotal = booking.calculated_total ?? finalBilled;
  const targetVisits = salon.loyalty_target_visits || 5;
  const currentVisits = loyalty?.total_visits ?? 0;

  const paymentSummary =
    (booking.payment_split || []).length > 1
      ? `Split (${(booking.payment_split || [])
          .map((p) => `${p.method} ${formatCurrency(p.amount, salon)}`)
          .join(' + ')})`
      : (booking.payment_split || []).length === 1
      ? `${booking.payment_split![0].method} (${formatCurrency(booking.payment_split![0].amount, salon)})`
      : 'Paid';

  return (
    <div className="min-h-screen bg-[#0B0D12] text-slate-100 py-6 px-3 sm:px-6 overflow-x-hidden print:bg-white print:text-black print:p-0">
      <div className="max-w-xl mx-auto space-y-4">
        {/* Top Action Bar (hidden when printing PDF) */}
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link
            href={`/?salon=${encodeURIComponent(salon.slug)}`}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#14171F] border border-white/15 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {salon.name}</span>
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Download / Print PDF Receipt</span>
          </button>
        </div>

        {/* Official Tax Invoice & Receipt Card */}
        <div className="bg-[#14171F] text-slate-100 rounded-3xl border border-white/10 shadow-2xl p-5 sm:p-7 space-y-5 print:bg-white print:text-black print:shadow-none print:border-0 print:rounded-none">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/10 print:border-stone-200">
            <div className="flex items-center gap-3 min-w-0">
              <div className={salon.logo_is_dark_ink ? 'bg-white/95 p-1.5 rounded-xl' : ''}>
                <SalonMonogram salon={salon} sizeClass="w-11 h-11" logoHeightClass="h-11 w-auto max-w-[150px]" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-black text-slate-100 print:text-stone-900 truncate">{salon.name}</h1>
                <p className="text-xs text-slate-300 print:text-stone-500">{salon.address || salon.city}</p>
                {salon.gstin && (
                  <p className="text-[11px] font-mono font-bold text-slate-200 print:text-stone-800">GSTIN: {salon.gstin}</p>
                )}
              </div>
            </div>
            <div className="text-left sm:text-right">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 print:bg-emerald-100 print:text-emerald-800 text-[10px] font-black uppercase">
                <Lock className="w-3 h-3" /> Official Tax Invoice
              </span>
              <div className="font-mono font-black text-sm text-slate-100 print:text-stone-900 mt-1">
                {booking.invoice_number || booking.id}
              </div>
              <div className="text-[11px] text-slate-400 print:text-stone-500 font-mono">
                Ref: {booking.id} • {booking.booking_date} {booking.booking_time}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-[#1C202B] border border-white/10 print:bg-stone-50 print:border-stone-200 text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 print:text-stone-500 block">Client</span>
              <span className="font-bold text-slate-100 print:text-stone-900">{booking.customer_name}</span>
              {booking.customer_gstin && (
                <span className="block font-mono text-[11px] text-indigo-300 print:text-indigo-700 mt-0.5">
                  GSTIN: {booking.customer_gstin}
                </span>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 print:text-stone-500 block">Stylist</span>
              <span className="font-bold text-slate-100 print:text-stone-900 flex items-center gap-1">
                <Scissors className="w-3.5 h-3.5 text-indigo-400 print:text-indigo-600" />
                {booking.staff_name || 'Salon Expert'}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 print:text-stone-500 block">Station</span>
              <span className="font-bold text-slate-100 print:text-stone-900 flex items-center gap-1">
                <Armchair className="w-3.5 h-3.5 text-amber-400 print:text-amber-600" />
                {booking.chair_label || `Chair #${booking.chair_number}`}
              </span>
            </div>
          </div>

          {/* Itemized Services */}
          <div className="border border-white/10 print:border-stone-200 rounded-2xl overflow-hidden">
            <div className="bg-[#1C202B] print:bg-stone-50 px-4 py-2.5 border-b border-white/10 print:border-stone-200 grid grid-cols-12 text-[10px] font-bold uppercase text-slate-400 print:text-stone-500">
              <span className="col-span-7">Service</span>
              <span className="col-span-2 text-center">Time</span>
              <span className="col-span-3 text-right">Amount</span>
            </div>
            <div className="divide-y divide-white/10 print:divide-stone-100 text-xs">
              {itemized.map((item, idx) => (
                <div key={idx} className="px-4 py-2.5 grid grid-cols-12 items-center">
                  <span className="col-span-7 font-semibold text-slate-100 print:text-stone-900">{item.name}</span>
                  <span className="col-span-2 text-center text-slate-400 print:text-stone-500">{item.duration}m</span>
                  <span className="col-span-3 text-right font-bold text-slate-100 print:text-stone-900">
                    {formatCurrency(item.price, salon)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Totals */}
          <div className="p-4 rounded-2xl bg-[#1C202B] border border-white/10 print:bg-stone-50 print:border-stone-200 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-300 print:text-stone-700">
              <span>Gross Service Total</span>
              <span className="font-bold">{formatCurrency(grossTotal, salon)}</span>
            </div>
            {totalDiscount > 0 && (
              <div className="flex justify-between text-emerald-400 print:text-emerald-700">
                <span>
                  Coupon / Manual Discount
                  {booking.manual_discount_percent ? ` (${booking.manual_discount_percent}%)` : ''}
                </span>
                <span className="font-bold">-{formatCurrency(totalDiscount, salon)}</span>
              </div>
            )}
            {(gstPct > 0 || cgst > 0 || sgst > 0) && (
              <div className="flex justify-between text-slate-300 print:text-stone-600">
                <span>GST (CGST + SGST)</span>
                <span className="font-bold">
                  {formatCurrency(cgst + sgst, salon)} ({formatCurrency(cgst, salon)} + {formatCurrency(sgst, salon)})
                </span>
              </div>
            )}
            {calculatedTotal !== finalBilled && (
              <div className="flex justify-between text-amber-300 print:text-amber-800">
                <span>Calculated Total (Before Manual Override)</span>
                <span className="font-semibold">{formatCurrency(calculatedTotal, salon)}</span>
              </div>
            )}
            <div className="flex justify-between font-black text-base text-slate-100 print:text-stone-900 pt-2 border-t border-white/15 print:border-stone-300">
              <span>Total Paid ({paymentSummary})</span>
              <span>{formatCurrency(finalBilled, salon)}</span>
            </div>
          </div>

          {/* Loyalty Bar */}
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/25 print:bg-amber-50 print:border-amber-200 text-xs space-y-1.5">
            <div className="flex items-center justify-between font-bold text-amber-200 print:text-amber-950">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400 print:text-amber-600" />
                VIP Loyalty Progress
              </span>
              <span>
                {currentVisits} / {targetVisits} Visits
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-amber-950/60 print:bg-amber-200 overflow-hidden">
              <div
                className="h-full bg-amber-400 print:bg-amber-600 rounded-full"
                style={{ width: `${Math.min(100, Math.round((currentVisits / targetVisits) * 100))}%` }}
              />
            </div>
          </div>

          <p className="text-center text-[11px] text-stone-400">
            Thank you for visiting {salon.name}! • {salon.agency_attribution || 'Autopilot System by Bravik Labs'}
          </p>
        </div>
      </div>
    </div>
  );
}
