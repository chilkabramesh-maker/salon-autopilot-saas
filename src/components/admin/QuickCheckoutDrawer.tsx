'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Booking, LoyaltyRecord, Salon, Service } from '@/types';
import { addMidServiceToChair, settleChairBilling } from '@/lib/storage';
import { mockStore } from '@/lib/mockStore';
import { buildWhatsAppUrl, formatCurrency, formatINR } from '@/lib/utils';
import { SalonMonogram } from '@/components/LogoUploader';
import confetti from 'canvas-confetti';
import {
  X,
  Plus,
  Receipt,
  ShieldCheck,
  Lock,
  Printer,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  KeyRound,
  Scissors,
  Split,
} from 'lucide-react';

interface QuickCheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking | null;
  salon: Salon;
  services: Service[];
  onSettled: () => void;
}

type PayMethod = 'Cash' | 'Shop UPI' | 'Card';
type DiscountReason = 'Round-Off' | 'Regular Client' | 'Combo Adjustment';

export const QuickCheckoutDrawer: React.FC<QuickCheckoutDrawerProps> = ({
  isOpen,
  onClose,
  booking,
  salon,
  services,
  onSettled,
}) => {
  const [liveBooking, setLiveBooking] = useState<Booking | null>(booking);
  const [selectedAddServiceId, setSelectedAddServiceId] = useState('');
  const [addingService, setAddingService] = useState(false);

  const [deskDiscount, setDeskDiscount] = useState(0);
  const [discountReason, setDiscountReason] = useState<DiscountReason>('Round-Off');
  const [ownerPinInput, setOwnerPinInput] = useState('');
  const [ownerPinAuthorized, setOwnerPinAuthorized] = useState(false);
  const [pinError, setPinError] = useState('');

  const [showCustomerGstin, setShowCustomerGstin] = useState(false);
  const [customerGstin, setCustomerGstin] = useState('');

  const [splitMode, setSplitMode] = useState(false);
  const [singleMethod, setSingleMethod] = useState<PayMethod>('Cash');
  const [splitMethod1, setSplitMethod1] = useState<PayMethod>('Shop UPI');
  const [splitMethod2, setSplitMethod2] = useState<PayMethod>('Cash');
  const [splitAmount1, setSplitAmount1] = useState<number>(0);

  const [settling, setSettling] = useState(false);
  const [settleError, setSettleError] = useState('');
  const [settledInvoice, setSettledInvoice] = useState<{
    booking: Booking;
    loyalty: LoyaltyRecord | null;
  } | null>(null);
  const [snapshotSalonGstin, setSnapshotSalonGstin] = useState(salon.gstin || '');

  useEffect(() => {
    if (salon.gstin) setSnapshotSalonGstin(salon.gstin);
  }, [salon.gstin]);

  useEffect(() => {
    if (!isOpen || !booking) return;
    setLiveBooking(booking);
    setSelectedAddServiceId('');
    setDeskDiscount(booking.desk_discount_amount || 0);
    setDiscountReason((booking.desk_discount_reason as DiscountReason) || 'Round-Off');
    setOwnerPinInput('');
    setOwnerPinAuthorized(false);
    setPinError('');
    setShowCustomerGstin(Boolean(booking.customer_gstin));
    setCustomerGstin(booking.customer_gstin || '');
    setSplitMode(false);
    setSingleMethod('Cash');
    setSplitMethod1('Shop UPI');
    setSplitMethod2('Cash');
    setSplitAmount1(0);
    setSettleError('');
    if (salon.gstin) setSnapshotSalonGstin(salon.gstin);
    if (booking.invoice_locked) {
      const loy = mockStore.checkLoyalty(salon.id, booking.customer_phone);
      setSettledInvoice({ booking, loyalty: loy });
    } else {
      setSettledInvoice(null);
    }
  }, [isOpen, booking, salon.id, salon.gstin]);

  const itemizedServices = useMemo(() => {
    if (!liveBooking) return [];
    return liveBooking.service_ids.map((id, idx) => {
      const found = services.find((s) => s.id === id);
      return {
        id,
        name: found?.name || liveBooking.service_names[idx] || 'Salon Service',
        price: found?.price ?? 0,
        duration: found?.duration_minutes ?? 30,
      };
    });
  }, [liveBooking, services]);

  const gstPct = salon.gst_percent ?? 0;

  const grossServiceTotal = useMemo(() => {
    if (!liveBooking) return 0;
    const sumFromMenu = itemizedServices.reduce((sum, s) => sum + s.price, 0);
    if (sumFromMenu > 0) return sumFromMenu;
    // Fallback if services were imported with custom IDs not found in catalog
    const approxPreGst = gstPct > 0 ? Math.round(liveBooking.total_price / (1 + gstPct / 100)) : liveBooking.total_price;
    return approxPreGst + (liveBooking.discount_amount || 0);
  }, [liveBooking, itemizedServices, gstPct]);

  const promoDiscount = useMemo(() => {
    if (!liveBooking) return 0;
    if (liveBooking.desk_discount_amount) {
      return Math.max(0, (liveBooking.discount_amount || 0) - liveBooking.desk_discount_amount);
    }
    return liveBooking.discount_amount || 0;
  }, [liveBooking]);

  const maxReceptionistLimit = salon.max_receptionist_discount_inr ?? 150;
  const requiresOwnerPin = deskDiscount > maxReceptionistLimit && !ownerPinAuthorized;

  const taxableValue = Math.max(0, grossServiceTotal - promoDiscount - deskDiscount);
  const gstAmount = Math.round((taxableValue * gstPct) / 100);
  const cgstAmount = Math.round(gstAmount / 2);
  const sgstAmount = gstAmount - cgstAmount;
  const totalInvoiceValue = taxableValue + gstAmount;

  const hasVerifiedOnlineAdvance = Boolean(
    liveBooking &&
      (liveBooking.payment_status === 'verified_paid' ||
        liveBooking.payment_status === 'advance_paid' ||
        liveBooking.payment_status === 'paid_full') &&
      (liveBooking.amount_paid_online || liveBooking.pine_payment_id || liveBooking.transaction_id)
  );
  const onlineAdvancePaid = hasVerifiedOnlineAdvance
    ? Math.min(
        totalInvoiceValue,
        liveBooking?.amount_paid_online ?? liveBooking?.total_price ?? 0
      )
    : 0;
  const netBalanceDue = Math.max(0, totalInvoiceValue - onlineAdvancePaid);

  // Pre-calculate clean 1-tap downward Round-Off target
  const roundOffTarget = useMemo(() => {
    if (netBalanceDue <= 0) return null;
    if (netBalanceDue >= 100 && netBalanceDue % 100 !== 0) {
      return Math.floor(netBalanceDue / 100) * 100;
    }
    if (netBalanceDue % 10 !== 0) {
      return Math.floor(netBalanceDue / 10) * 10;
    }
    return null;
  }, [netBalanceDue]);

  useEffect(() => {
    if (splitMode && splitAmount1 > netBalanceDue) {
      setSplitAmount1(netBalanceDue);
    }
  }, [netBalanceDue, splitMode, splitAmount1]);

  if (!isOpen || !liveBooking) return null;

  const handleAddMidService = async (serviceId: string) => {
    if (!serviceId || liveBooking.invoice_locked) return;
    setAddingService(true);
    try {
      const updated = await addMidServiceToChair(liveBooking.id, serviceId);
      if (updated) {
        setLiveBooking({ ...updated });
        setSelectedAddServiceId('');
        onSettled();
      }
    } finally {
      setAddingService(false);
    }
  };

  const handleApplyRoundOff = () => {
    if (roundOffTarget === null) return;
    const preRoundTotal = Math.max(
      0,
      grossServiceTotal - promoDiscount + Math.round((Math.max(0, grossServiceTotal - promoDiscount) * gstPct) / 100) - onlineAdvancePaid
    );
    const delta = Math.max(0, preRoundTotal - roundOffTarget);
    // Adjust for GST so final netBalanceDue hits roundOffTarget closely
    const exactPreTaxDiscount = gstPct > 0 ? Math.round(delta / (1 + gstPct / 100)) : delta;
    setDeskDiscount(exactPreTaxDiscount);
    setDiscountReason('Round-Off');
    if (exactPreTaxDiscount <= maxReceptionistLimit) {
      setOwnerPinAuthorized(false);
    }
  };

  const handleVerifyOwnerPin = () => {
    const validBranchOwnerPin = salon.owner_pin || salon.branch_pin || '1234';
    const validMasterPin = salon.owner_master_pin || '9999';
    if (ownerPinInput === validBranchOwnerPin || ownerPinInput === validMasterPin) {
      setOwnerPinAuthorized(true);
      setPinError('');
    } else {
      setPinError('Invalid Owner PIN. Counter discount exceeds receptionist limit.');
    }
  };

  const splitAmount2 = Math.max(0, netBalanceDue - splitAmount1);

  const handleCompleteAndSend = async () => {
    if (requiresOwnerPin) {
      setSettleError(`Discount ₹${deskDiscount} exceeds limit (₹${maxReceptionistLimit}). Enter Owner PIN first.`);
      return;
    }
    setSettleError('');
    setSettling(true);
    try {
      const paymentSplit: Array<{ method: PayMethod; amount: number }> =
        netBalanceDue === 0
          ? []
          : splitMode
          ? [
              { method: splitMethod1, amount: splitAmount1 },
              { method: splitMethod2, amount: splitAmount2 },
            ].filter((p) => p.amount > 0)
          : [{ method: singleMethod, amount: netBalanceDue }];

      const res = await settleChairBilling({
        bookingId: liveBooking.id,
        grossTotal: grossServiceTotal,
        promoDiscount,
        deskDiscount,
        deskDiscountReason: deskDiscount > 0 ? discountReason : undefined,
        gstAmount,
        cgstAmount,
        sgstAmount,
        totalInvoiceValue,
        onlineAdvancePaid,
        netBalanceDue,
        customerGstin: showCustomerGstin ? customerGstin : undefined,
        paymentSplit,
        ownerPinAuthorized,
      });

      if (!res.success || !res.booking) {
        setSettleError(res.message);
        return;
      }

      setLiveBooking(res.booking);
      setSettledInvoice({
        booking: res.booking,
        loyalty: res.loyaltyRecord || null,
      });
      onSettled();
      try {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      } catch {
        // ignore
      }
    } finally {
      setSettling(false);
    }
  };

  const targetVisits = salon.loyalty_target_visits || 5;
  const currentVisits = settledInvoice?.loyalty?.total_visits ?? 0;

  const effectiveSalonGstin = salon.gstin || snapshotSalonGstin;
  const settledCgst = settledInvoice?.booking.cgst_amount ?? cgstAmount;
  const settledSgst = settledInvoice?.booking.sgst_amount ?? sgstAmount;
  const hasSettledGst = gstPct > 0 || settledCgst > 0 || settledSgst > 0;
  const effectiveGstPct =
    gstPct > 0
      ? gstPct
      : settledInvoice && (settledInvoice.booking.total_price - settledCgst - settledSgst) > 0
      ? Math.round(((settledCgst + settledSgst) / (settledInvoice.booking.total_price - settledCgst - settledSgst)) * 100)
      : 18;

  const whatsappReceiptUrl = settledInvoice
    ? buildWhatsAppUrl(
        settledInvoice.booking.customer_phone,
        [
          `🧾 *TAX INVOICE & RECEIPT — ${salon.name}*`,
          `Invoice No: *${settledInvoice.booking.invoice_number || settledInvoice.booking.id}*`,
          effectiveSalonGstin ? `Salon GSTIN: *${effectiveSalonGstin}*` : null,
          settledInvoice.booking.customer_gstin ? `Customer GSTIN: *${settledInvoice.booking.customer_gstin}*` : null,
          `Client: *${settledInvoice.booking.customer_name}*`,
          `Stylist: *${settledInvoice.booking.staff_name || 'Salon Expert'}* (Chair #${settledInvoice.booking.chair_number})`,
          `Services: ${settledInvoice.booking.service_names.join(', ')}`,
          `Gross Total: ${formatINR(settledInvoice.booking.gross_service_total ?? grossServiceTotal)}`,
          promoDiscount > 0 ? `Promo / VIP Discount: -${formatINR(promoDiscount)}` : null,
          (settledInvoice.booking.desk_discount_amount || 0) > 0
            ? `Desk ${settledInvoice.booking.desk_discount_reason || 'Round-Off'} Discount: -${formatINR(settledInvoice.booking.desk_discount_amount || 0)}`
            : null,
          hasSettledGst
            ? `CGST (${effectiveGstPct / 2}%): ${formatINR(settledCgst)} | SGST (${effectiveGstPct / 2}%): ${formatINR(settledSgst)}`
            : null,
          `Total Invoice: *${formatINR(settledInvoice.booking.total_price)}*`,
          onlineAdvancePaid > 0 ? `Paid Online (Pine Labs): -${formatINR(onlineAdvancePaid)}` : null,
          (settledInvoice.booking.payment_split || []).length > 0
            ? `Counter Settled: ${(settledInvoice.booking.payment_split || []).map((p) => `${p.method} ${formatINR(p.amount)}`).join(' + ')}`
            : null,
          `⭐ Loyalty Progress: *${currentVisits} / ${targetVisits} Visits*`,
          `Thank you for visiting ${salon.name}!`,
        ]
          .filter(Boolean)
          .join('\n'),
        salon.calling_code || '91'
      )
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/65 backdrop-blur-sm overflow-x-hidden">
      <div className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div
          className="px-5 py-4 text-white flex items-center justify-between flex-shrink-0 print:hidden"
          style={{ background: `linear-gradient(135deg, ${salon.primary_color} 0%, #0f172a 100%)` }}
        >
          <div className="min-w-0">
            <span className="text-[10px] uppercase tracking-widest font-bold text-amber-300 flex items-center gap-1">
              <Receipt className="w-3 h-3" />
              {settledInvoice ? 'SETTLED & LOCKED • GST TAX INVOICE' : `Express Chair-Close POS • Chair #${liveBooking.chair_number}`}
            </span>
            <h2 className="font-bold text-base sm:text-lg truncate">
              {liveBooking.customer_name} • {liveBooking.staff_name || 'Salon Expert'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Checkout"
            className="min-w-[44px] min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center flex-shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {settledInvoice ? (
            /* Printable / Downloadable PDF GST Tax Invoice View */
            <div className="space-y-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-white border-2 border-slate-900 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-3 min-w-0">
                    <SalonMonogram salon={salon} sizeClass="w-10 h-10" logoHeightClass="h-10 w-auto max-w-[140px]" />
                    <div className="min-w-0">
                      <h3 className="font-black text-base text-slate-900 truncate">{salon.name}</h3>
                      <p className="text-[11px] text-slate-600">{salon.address || salon.city}</p>
                      {effectiveSalonGstin && (
                        <p className="text-[11px] font-mono font-bold text-slate-800">GSTIN: {effectiveSalonGstin}</p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                      <Lock className="w-3 h-3" /> SETTLED_LOCKED
                    </span>
                    <div className="text-xs font-mono font-bold text-slate-900 mt-1">
                      {settledInvoice.booking.invoice_number}
                    </div>
                    <div className="text-[10px] text-slate-500">{settledInvoice.booking.booking_date}</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-bold">Billed To</span>
                    <span className="font-bold text-slate-900">{settledInvoice.booking.customer_name}</span>
                    {settledInvoice.booking.customer_gstin && (
                      <span className="block font-mono text-[11px] text-indigo-700">
                        Customer GSTIN: {settledInvoice.booking.customer_gstin}
                      </span>
                    )}
                  </div>
                  <div className="sm:text-right">
                    <span className="text-slate-500 block text-[10px] uppercase font-bold">Stylist &amp; Station</span>
                    <span className="font-bold text-slate-900">
                      {settledInvoice.booking.staff_name || 'Expert'} • Chair #{settledInvoice.booking.chair_number}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="font-bold text-[10px] uppercase text-slate-500 border-b border-slate-200 pb-1 flex justify-between">
                    <span>Itemized Services</span>
                    <span>Amount</span>
                  </div>
                  {itemizedServices.map((srv, i) => (
                    <div key={`${srv.id}-${i}`} className="flex justify-between text-slate-800">
                      <span>{srv.name}</span>
                      <span className="font-semibold">{formatCurrency(srv.price, salon)}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Gross Service Total</span>
                    <span>{formatCurrency(settledInvoice.booking.gross_service_total ?? grossServiceTotal, salon)}</span>
                  </div>
                  {promoDiscount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Less Verified Promo / VIP Discount</span>
                      <span>-{formatCurrency(promoDiscount, salon)}</span>
                    </div>
                  )}
                  {(settledInvoice.booking.desk_discount_amount || 0) > 0 && (
                    <div className="flex justify-between text-amber-800 font-semibold">
                      <span>Less Desk {settledInvoice.booking.desk_discount_reason || 'Round-Off'} Discount</span>
                      <span>-{formatCurrency(settledInvoice.booking.desk_discount_amount || 0, salon)}</span>
                    </div>
                  )}
                  {hasSettledGst && (
                    <>
                      <div className="flex justify-between text-slate-600">
                        <span>CGST ({effectiveGstPct / 2}%)</span>
                        <span>{formatCurrency(settledCgst, salon)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>SGST ({effectiveGstPct / 2}%)</span>
                        <span>{formatCurrency(settledSgst, salon)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between font-black text-sm text-slate-900 pt-1 border-t border-slate-200">
                    <span>Total Invoice Value</span>
                    <span>{formatCurrency(settledInvoice.booking.total_price, salon)}</span>
                  </div>
                  {onlineAdvancePaid > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>
                        Less Online Advance (Pine Labs{settledInvoice.booking.transaction_id ? ` • ${settledInvoice.booking.transaction_id}` : ''})
                      </span>
                      <span>-{formatCurrency(onlineAdvancePaid, salon)}</span>
                    </div>
                  )}
                  {(settledInvoice.booking.payment_split || []).length > 0 && (
                    <div className="flex justify-between font-bold text-indigo-800 pt-1">
                      <span>Counter Settled</span>
                      <span>
                        {(settledInvoice.booking.payment_split || [])
                          .map((p) => `${p.method}: ${formatCurrency(p.amount, salon)}`)
                          .join(' + ')}
                      </span>
                    </div>
                  )}
                </div>

                {/* Loyalty Progress Bar */}
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-amber-950">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      Loyalty Progress
                    </span>
                    <span>
                      {currentVisits} / {targetVisits} Visits
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-amber-200 overflow-hidden">
                    <div
                      className="h-full bg-amber-600 rounded-full transition-all"
                      style={{ width: `${Math.min(100, Math.round((currentVisits / targetVisits) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  <span>Download / Print PDF GST Invoice</span>
                </button>
                {whatsappReceiptUrl ? (
                  <a
                    href={whatsappReceiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Send WhatsApp Bill</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] px-4 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Express POS Billing View */
            <>
              {/* 1. Booked Services & 1-Tap Mid-Service Add-On */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                  <span className="flex items-center gap-1.5">
                    <Scissors className="w-3.5 h-3.5 text-indigo-600" />
                    Services ({itemizedServices.length})
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {liveBooking.duration_minutes} mins
                  </span>
                </div>
                <div className="space-y-1 text-xs">
                  {itemizedServices.map((srv, idx) => (
                    <div key={`${srv.id}-${idx}`} className="flex items-center justify-between text-slate-800">
                      <span>{srv.name}</span>
                      <span className="font-bold">{formatCurrency(srv.price, salon)}</span>
                    </div>
                  ))}
                </div>

                {/* + Add Service */}
                <div className="pt-2 border-t border-slate-200 flex items-center gap-2">
                  <select
                    value={selectedAddServiceId}
                    onChange={(e) => setSelectedAddServiceId(e.target.value)}
                    className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900"
                  >
                    <option value="">+ Add Mid-Service Upsell...</option>
                    {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({formatCurrency(s.price, salon)} • {s.duration_minutes}m)
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedAddServiceId || addingService}
                    onClick={() => handleAddMidService(selectedAddServiceId)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1 flex-shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Service</span>
                  </button>
                </div>
              </div>

              {/* 2. Automatic 3-Line Bill + GST + Advance Deduction */}
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between text-slate-700">
                  <span>1. Gross Service Total</span>
                  <span className="font-bold">{formatCurrency(grossServiceTotal, salon)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>2. Less Verified Promo / VIP Discount</span>
                  <span className="font-bold">-{formatCurrency(promoDiscount, salon)}</span>
                </div>
                <div className="flex justify-between text-amber-800">
                  <span>3. Less Desk Round-Off / Goodwill Discount</span>
                  <span className="font-bold">-{formatCurrency(deskDiscount, salon)}</span>
                </div>
                {gstPct > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>4. Tax / GST ({gstPct}% = CGST {gstPct / 2}% + SGST {gstPct / 2}%)</span>
                    <span className="font-bold">
                      {formatCurrency(gstAmount, salon)} ({formatCurrency(cgstAmount, salon)} + {formatCurrency(sgstAmount, salon)})
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-slate-900 pt-1.5 border-t border-slate-200">
                  <span>5. Total Invoice Value</span>
                  <span>{formatCurrency(totalInvoiceValue, salon)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>
                    6. Less Online Advance Paid (Pine Labs{liveBooking.transaction_id ? ` • ${liveBooking.transaction_id}` : ''})
                  </span>
                  <span className="font-bold">-{formatCurrency(onlineAdvancePaid, salon)}</span>
                </div>
                <div className="flex justify-between font-black text-base text-slate-900 pt-2 border-t border-slate-300">
                  <span>7. Net Balance Due at Desk</span>
                  <span>{formatCurrency(netBalanceDue, salon)}</span>
                </div>
              </div>

              {/* 3. 1-Tap Round-Off & Counter Goodwill Discount (with Owner PIN Limit) */}
              <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-950">
                    Counter Round-Off &amp; Goodwill Discount (Limit: {formatCurrency(maxReceptionistLimit, salon)})
                  </span>
                  {roundOffTarget !== null && (
                    <button
                      type="button"
                      onClick={handleApplyRoundOff}
                      className="min-h-[44px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                    >
                      Round Off to {formatCurrency(roundOffTarget, salon)}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">
                      Goodwill / Round-Off Amount (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={grossServiceTotal}
                      value={deskDiscount}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(grossServiceTotal, Number(e.target.value) || 0));
                        setDeskDiscount(val);
                        if (val <= maxReceptionistLimit) {
                          setOwnerPinAuthorized(false);
                          setPinError('');
                        }
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-amber-300 text-xs font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-1">
                      Quick Reason Tag
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {(['Round-Off', 'Regular Client', 'Combo Adjustment'] as DiscountReason[]).map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setDiscountReason(tag)}
                          className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold border ${
                            discountReason === tag
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {requiresOwnerPin && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                    <p className="text-[11px] font-bold text-rose-800 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5" />
                      Discount exceeds {formatCurrency(maxReceptionistLimit, salon)} limit — Enter Owner PIN to authorize:
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={ownerPinInput}
                        onChange={(e) => setOwnerPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="Owner PIN"
                        className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-white border border-rose-300 text-xs font-mono font-bold text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOwnerPin}
                        className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                      >
                        Authorize
                      </button>
                    </div>
                    {pinError && <p className="text-[11px] font-semibold text-rose-700">{pinError}</p>}
                  </div>
                )}

                {ownerPinAuthorized && deskDiscount > maxReceptionistLimit && (
                  <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Owner PIN authorized for {formatCurrency(deskDiscount, salon)} discount.
                  </p>
                )}
              </div>

              {/* Optional Customer GSTIN */}
              <div>
                {!showCustomerGstin ? (
                  <button
                    type="button"
                    onClick={() => setShowCustomerGstin(true)}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                  >
                    + Add Customer GSTIN (Corporate / Bridal Tax Bill)
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={15}
                      value={customerGstin}
                      onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                      placeholder="Customer 15-char GSTIN (e.g. 36AABCU9603R1ZM)"
                      className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs font-mono font-bold text-slate-900"
                    />
                  </div>
                )}
              </div>

              {/* 4. 10-Second Counter Settlement (Single or Split Payment) */}
              {netBalanceDue > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      Counter Settlement ({formatCurrency(netBalanceDue, salon)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !splitMode;
                        setSplitMode(next);
                        if (next) {
                          setSplitAmount1(Math.floor(netBalanceDue / 2));
                        }
                      }}
                      className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold border flex items-center gap-1 ${
                        splitMode
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      <Split className="w-3.5 h-3.5" />
                      <span>Split Payment</span>
                    </button>
                  </div>

                  {!splitMode ? (
                    <div className="grid grid-cols-3 gap-2">
                      {(['Cash', 'Shop UPI', 'Card'] as PayMethod[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setSingleMethod(m)}
                          className={`min-h-[44px] rounded-xl text-xs font-bold border transition-all ${
                            singleMethod === m
                              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Payment 1</label>
                        <select
                          value={splitMethod1}
                          onChange={(e) => setSplitMethod1(e.target.value as PayMethod)}
                          className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                        >
                          <option value="Shop UPI">Shop UPI</option>
                          <option value="Cash">Cash</option>
                          <option value="Card">Card</option>
                        </select>
                        <input
                          type="number"
                          min={0}
                          max={netBalanceDue}
                          value={splitAmount1}
                          onChange={(e) =>
                            setSplitAmount1(Math.max(0, Math.min(netBalanceDue, Number(e.target.value) || 0)))
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                        />
                      </div>
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Payment 2 (Auto Balance)</label>
                        <select
                          value={splitMethod2}
                          onChange={(e) => setSplitMethod2(e.target.value as PayMethod)}
                          className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                        >
                          <option value="Cash">Cash</option>
                          <option value="Shop UPI">Shop UPI</option>
                          <option value="Card">Card</option>
                        </select>
                        <div className="min-h-[40px] px-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-800 flex items-center">
                          {formatCurrency(splitAmount2, salon)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {settleError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {settleError}
                </div>
              )}

              <button
                type="button"
                disabled={settling || requiresOwnerPin}
                onClick={handleCompleteAndSend}
                className="w-full min-h-[48px] px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{settling ? 'Settling & Locking...' : 'Complete & Send WhatsApp Bill'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
