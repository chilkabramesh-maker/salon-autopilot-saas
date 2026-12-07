'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Booking, LoyaltyRecord, Salon, Service } from '@/types';
import { addMidServiceToChair, settleChairBilling, verifyBillingPromoCode } from '@/lib/storage';
import { mockStore } from '@/lib/mockStore';
import { buildBoutiqueWhatsAppReceipt, buildWhatsAppUrl, formatCurrency, getISTDateString, maskIndianPhone } from '@/lib/utils';
import { SalonMonogram } from '@/components/LogoUploader';
import { QRCodeSVG } from 'qrcode.react';
import * as XLSX from 'xlsx';
import confetti from 'canvas-confetti';
import Link from 'next/link';
import {
  Receipt,
  Plus,
  Lock,
  Printer,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  Scissors,
  Split,
  Clock,
  Armchair,
  Tag,
  ExternalLink,
  Download,
  ShieldCheck,
} from 'lucide-react';

interface BillingTabProps {
  salon: Salon;
  bookings: Booking[];
  services: Service[];
  selectedBookingId?: string | null;
  onSelectBookingId: (id: string | null) => void;
  onRefresh: () => void;
}

type PayMethod = 'UPI' | 'Card' | 'Cash';

export const BillingTab: React.FC<BillingTabProps> = ({
  salon,
  bookings,
  services,
  selectedBookingId,
  onSelectBookingId,
  onRefresh,
}) => {
  const pendingBills = useMemo(
    () =>
      bookings.filter(
        (b) => !b.invoice_locked && b.status !== 'cancelled' && b.status !== 'completed'
      ),
    [bookings]
  );

  const settledBills = useMemo(
    () => bookings.filter((b) => b.invoice_locked),
    [bookings]
  );

  const activeBooking = useMemo(() => {
    if (selectedBookingId) {
      const found = bookings.find((b) => b.id === selectedBookingId);
      if (found) return found;
    }
    return pendingBills[0] || settledBills[0] || null;
  }, [selectedBookingId, bookings, pendingBills, settledBills]);

  const [selectedAddServiceId, setSelectedAddServiceId] = useState('');
  const [addingService, setAddingService] = useState(false);

  const [showCustomerGstin, setShowCustomerGstin] = useState(false);
  const [customerGstin, setCustomerGstin] = useState('');

  const [splitMode, setSplitMode] = useState(false);
  const [singleMethod, setSingleMethod] = useState<PayMethod>('UPI');
  const [splitMethod1, setSplitMethod1] = useState<PayMethod>('UPI');
  const [splitMethod2, setSplitMethod2] = useState<PayMethod>('Cash');
  const [splitAmount1, setSplitAmount1] = useState<number>(0);

  const [settling, setSettling] = useState(false);
  const [settleError, setSettleError] = useState('');
  const [lastSettledLoyalty, setLastSettledLoyalty] = useState<LoyaltyRecord | null>(null);

  // 1. Live VIP / Referral Coupon Code Cross-Check
  const [couponInput, setCouponInput] = useState('');
  const [verifyingCoupon, setVerifyingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    type?: 'vip_coupon' | 'referral';
    discount: number;
    loyaltyId?: string;
    label: string;
  } | null>(null);
  const [couponError, setCouponError] = useState('');

  // 2. Manual Percentage Discount & Manual Final Amount Override
  const [manualPctInput, setManualPctInput] = useState<number>(0);
  const [manualFinalOverride, setManualFinalOverride] = useState<string>('');

  // 3. Daily Excel Export Date + Dynamic UPI QR Verification + Cash Collect Gate
  const [excelDate, setExcelDate] = useState<string>(getISTDateString());
  const [upiUtrInput, setUpiUtrInput] = useState('');
  const [upiConfirmed, setUpiConfirmed] = useState(false);
  const [cashCollectInput, setCashCollectInput] = useState('');

  useEffect(() => {
    setSelectedAddServiceId('');
    setShowCustomerGstin(Boolean(activeBooking?.customer_gstin));
    setCustomerGstin(activeBooking?.customer_gstin || '');
    setSplitMode(false);
    setSingleMethod('UPI');
    setSplitMethod1('UPI');
    setSplitMethod2('Cash');
    setSplitAmount1(0);
    setSettleError('');
    setCouponInput(activeBooking?.promo_code_applied || '');
    setAppliedCoupon(null);
    setCouponError('');
    setManualPctInput(activeBooking?.manual_discount_percent || 0);
    setManualFinalOverride(
      activeBooking?.invoice_locked && typeof activeBooking.final_billed_amount === 'number'
        ? String(activeBooking.final_billed_amount)
        : ''
    );
    setUpiUtrInput('');
    setUpiConfirmed(false);
    setCashCollectInput('');
    if (activeBooking?.invoice_locked) {
      setLastSettledLoyalty(mockStore.checkLoyalty(salon.id, activeBooking.customer_phone));
    } else {
      setLastSettledLoyalty(null);
    }
  }, [
    activeBooking?.id,
    activeBooking?.invoice_locked,
    activeBooking?.customer_gstin,
    activeBooking?.customer_phone,
    activeBooking?.promo_code_applied,
    activeBooking?.manual_discount_percent,
    activeBooking?.final_billed_amount,
    salon.id,
  ]);

  // Single Source of Truth: exact locked service unit prices
  const itemizedServices = useMemo(() => {
    if (!activeBooking) return [];
    return activeBooking.service_ids.map((id, idx) => {
      const found =
        services.find((s) => s.id === id) ||
        services.find((s) => s.name === activeBooking.service_names[idx]);
      const lockedPrice = activeBooking.service_prices?.[idx];
      return {
        id,
        name: found?.name || activeBooking.service_names[idx] || 'Salon Service',
        price: typeof lockedPrice === 'number' && lockedPrice > 0 ? lockedPrice : found?.price ?? 0,
        duration: found?.duration_minutes ?? 30,
      };
    });
  }, [activeBooking, services]);

  const gstPct = salon.gst_percent ?? 0;

  const grossServiceTotal = useMemo(() => {
    if (!activeBooking) return 0;
    const sumItems = itemizedServices.reduce((sum, s) => sum + s.price, 0);
    if (sumItems > 0) return sumItems;
    if (typeof activeBooking.gross_service_total === 'number' && activeBooking.gross_service_total > 0) {
      return activeBooking.gross_service_total;
    }
    return activeBooking.total_price || 0;
  }, [activeBooking, itemizedServices]);

  const existingBookingPromo =
    activeBooking?.invoice_locked
      ? Math.max(0, (activeBooking.discount_amount || 0) - (activeBooking.manual_discount_amount || 0))
      : activeBooking?.discount_amount || 0;
  const promoDiscount = appliedCoupon ? appliedCoupon.discount : existingBookingPromo;
  const manualDiscountPercent = activeBooking?.invoice_locked
    ? activeBooking.manual_discount_percent || 0
    : manualPctInput;
  const manualDiscountAmount = activeBooking?.invoice_locked
    ? activeBooking.manual_discount_amount || 0
    : Math.round((Math.max(0, grossServiceTotal - promoDiscount) * manualDiscountPercent) / 100);

  const taxableValue = Math.max(0, grossServiceTotal - promoDiscount - manualDiscountAmount);
  const gstAmount = activeBooking?.invoice_locked
    ? activeBooking.gst_amount ?? Math.round((taxableValue * gstPct) / 100)
    : Math.round((taxableValue * gstPct) / 100);
  const cgstAmount = activeBooking?.invoice_locked
    ? activeBooking.cgst_amount ?? Math.round(gstAmount / 2)
    : Math.round(gstAmount / 2);
  const sgstAmount = activeBooking?.invoice_locked
    ? activeBooking.sgst_amount ?? gstAmount - cgstAmount
    : gstAmount - cgstAmount;
  const totalBeforeAdvance = activeBooking?.invoice_locked
    ? activeBooking.calculated_total ?? activeBooking.total_price
    : taxableValue + gstAmount;

  const hasVerifiedOnlineAdvance = Boolean(
    activeBooking &&
      (activeBooking.payment_status === 'verified_paid' ||
        activeBooking.payment_status === 'advance_paid') &&
      (activeBooking.amount_paid_online || activeBooking.pine_payment_id || activeBooking.transaction_id)
  );
  const onlineAdvancePaid = hasVerifiedOnlineAdvance
    ? Math.min(totalBeforeAdvance, activeBooking?.amount_paid_online ?? activeBooking?.total_price ?? 0)
    : 0;
  const calculatedNetTotal = Math.max(0, totalBeforeAdvance - onlineAdvancePaid);
  const parsedManualFinal =
    manualFinalOverride.trim() !== '' ? Math.max(0, Number(manualFinalOverride) || 0) : null;
  const netPayableAmount = activeBooking?.invoice_locked
    ? Math.max(0, (activeBooking.final_billed_amount ?? activeBooking.total_price) - onlineAdvancePaid)
    : parsedManualFinal !== null
    ? parsedManualFinal
    : calculatedNetTotal;
  const manualAdjustmentDelta = netPayableAmount - calculatedNetTotal;

  const handleVerifyCoupon = async () => {
    if (!activeBooking || !couponInput.trim()) return;
    setVerifyingCoupon(true);
    setCouponError('');
    try {
      const res = await verifyBillingPromoCode(
        salon.id,
        couponInput.trim(),
        activeBooking.customer_phone,
        grossServiceTotal,
        activeBooking.id
      );
      if (!res.valid) {
        setAppliedCoupon(null);
        setCouponError(res.reason || 'Invalid or expired coupon code.');
        return;
      }
      const label =
        res.type === 'vip_coupon'
          ? `Verified VIP Coupon (-${formatCurrency(res.discount, salon)})`
          : `Verified Referral (-${formatCurrency(res.discount, salon)})`;
      setAppliedCoupon({
        code: couponInput.trim().toUpperCase(),
        type: res.type,
        discount: res.discount,
        loyaltyId: res.loyaltyId,
        label,
      });
    } finally {
      setVerifyingCoupon(false);
    }
  };

  useEffect(() => {
    if (splitMode && splitAmount1 > netPayableAmount) {
      setSplitAmount1(netPayableAmount);
    }
  }, [netPayableAmount, splitMode, splitAmount1]);

  const splitAmount2 = Math.max(0, netPayableAmount - splitAmount1);

  const handleAddMidService = async () => {
    if (!activeBooking || !selectedAddServiceId || activeBooking.invoice_locked) return;
    setAddingService(true);
    try {
      const targetSrv = services.find((s) => s.id === selectedAddServiceId);
      await addMidServiceToChair(
        activeBooking.id,
        targetSrv ? { ...targetSrv, price: targetSrv.price ?? 0 } : selectedAddServiceId
      );
      setSelectedAddServiceId('');
      onRefresh();
    } finally {
      setAddingService(false);
    }
  };

  const handleCompleteAndSend = async () => {
    if (!activeBooking || activeBooking.invoice_locked) return;
    setSettleError('');
    setSettling(true);
    try {
      const paymentSplit: Array<{ method: PayMethod; amount: number }> =
        netPayableAmount === 0
          ? []
          : splitMode
          ? [
              { method: splitMethod1, amount: splitAmount1 },
              { method: splitMethod2, amount: splitAmount2 },
            ].filter((p) => p.amount > 0)
          : [{ method: singleMethod, amount: netPayableAmount }];

      const res = await settleChairBilling({
        bookingId: activeBooking.id,
        grossTotal: grossServiceTotal,
        promoDiscount,
        promoCode: appliedCoupon?.code || activeBooking.promo_code_applied,
        promoLoyaltyId: appliedCoupon?.loyaltyId,
        manualDiscountPercent,
        manualDiscountAmount,
        deskDiscount: 0,
        gstAmount,
        cgstAmount,
        sgstAmount,
        calculatedTotal: calculatedNetTotal,
        finalBilledAmount: netPayableAmount,
        totalInvoiceValue: netPayableAmount + onlineAdvancePaid,
        onlineAdvancePaid,
        netBalanceDue: netPayableAmount,
        customerGstin: showCustomerGstin ? customerGstin : undefined,
        paymentSplit,
      });

      if (!res.success || !res.booking) {
        setSettleError(res.message);
        return;
      }

      setLastSettledLoyalty(res.loyaltyRecord || null);
      onRefresh();
      try {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      } catch {
        // ignore
      }
    } finally {
      setSettling(false);
    }
  };

  const previewInvoiceNo =
    activeBooking?.invoice_number ||
    `INV-${new Date().getFullYear()}-${String(1001 + settledBills.length).padStart(4, '0')}`;

  const targetVisits = salon.loyalty_target_visits || 5;
  const currentVisits = lastSettledLoyalty?.total_visits ?? 0;

  const formatPaymentModeSummary = (b: Booking) => {
    const split = b.payment_split || [];
    if (split.length > 1) {
      return `Split (${split.map((p) => `${p.method} ${formatCurrency(p.amount, salon)}`).join(' + ')})`;
    }
    if (split.length === 1) {
      return `${split[0].method} (${formatCurrency(split[0].amount, salon)})`;
    }
    if (b.payment_status === 'verified_paid' || b.payment_status === 'advance_paid') {
      return 'Online Advance Paid';
    }
    return 'Payment Pending';
  };

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://salon-autopilot-saas.vercel.app';
  const receiptPathId = activeBooking?.invoice_number || previewInvoiceNo;
  const receiptUrl = `${originUrl}/receipt/${encodeURIComponent(receiptPathId)}`;

  // Payment Gate Calculations (Dynamic Amount-Locked UPI QR + Cash Collect Verification)
  const activeUpiAmount =
    netPayableAmount === 0
      ? 0
      : !splitMode
      ? singleMethod === 'UPI'
        ? netPayableAmount
        : 0
      : (splitMethod1 === 'UPI' ? splitAmount1 : 0) + (splitMethod2 === 'UPI' ? splitAmount2 : 0);

  const activeCashAmount =
    netPayableAmount === 0
      ? 0
      : !splitMode
      ? singleMethod === 'Cash'
        ? netPayableAmount
        : 0
      : (splitMethod1 === 'Cash' ? splitAmount1 : 0) + (splitMethod2 === 'Cash' ? splitAmount2 : 0);

  const isUtr12Digits = /^\d{12}$/.test(upiUtrInput.trim());
  const isUpiVerified = activeUpiAmount === 0 || upiConfirmed || isUtr12Digits;
  const parsedCashCollect = cashCollectInput.trim() === '' ? NaN : Number(cashCollectInput);
  const isCashMatched = activeCashAmount === 0 || parsedCashCollect === activeCashAmount;
  const canSettlePayment = netPayableAmount === 0 || (isUpiVerified && isCashMatched);

  const salonUpiId = (salon.upi_id || '').trim() || `${salon.slug.replace(/[^a-z0-9]/gi, '')}@upi`;
  const salonPayeeName = (salon.upi_payee_name || salon.name).trim();
  const upiQrPayload = `upi://pay?pa=${encodeURIComponent(salonUpiId)}&pn=${encodeURIComponent(
    salonPayeeName
  )}&am=${activeUpiAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(previewInvoiceNo)}`;

  const handleDownloadDailyExcel = () => {
    const dailySettled = settledBills.filter((b) => !excelDate || b.booking_date === excelDate);
    const rows = dailySettled.map((b) => ({
      'Client Name': b.customer_name,
      'Phone / WhatsApp Number': b.customer_phone,
      'Stylist Name': b.staff_name || 'Salon Expert',
      'Paid Amount (₹)': `${formatCurrency(b.final_billed_amount ?? b.total_price, salon)} (${formatPaymentModeSummary(b)})`,
      'Invoice Link': `${originUrl}/receipt/${encodeURIComponent(b.invoice_number || b.id)}`,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(
      rows.length > 0
        ? rows
        : [
            {
              'Client Name': 'No settled bills for selected date',
              'Phone / WhatsApp Number': '',
              'Stylist Name': '',
              'Paid Amount (₹)': '',
              'Invoice Link': '',
            },
          ]
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Daily_Billing_Report');
    XLSX.writeFile(wb, `${salon.slug}-daily-billing-${excelDate || 'all'}.xlsx`);
  };

  const whatsappReceiptUrl =
    activeBooking && activeBooking.invoice_locked
      ? buildWhatsAppUrl(
          activeBooking.customer_phone,
          buildBoutiqueWhatsAppReceipt({
            salon,
            booking: activeBooking,
            items: itemizedServices,
            grossTotal: grossServiceTotal,
            promoDiscount,
            manualDiscountAmount,
            manualDiscountPercent,
            gstPct,
            cgstAmount,
            sgstAmount,
            calculatedTotal: activeBooking.calculated_total ?? calculatedNetTotal,
            finalBilledAmount: activeBooking.final_billed_amount ?? netPayableAmount,
            onlineAdvancePaid,
            paymentModeSummary: formatPaymentModeSummary(activeBooking),
            currentVisits,
            targetVisits,
            receiptUrl,
          }),
          salon.calling_code || '91'
        )
      : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left 4 cols: Pending Bills Queue & Settled Invoices */}
      <div className="lg:col-span-4 space-y-5 print:hidden">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>Pending Bills ({pendingBills.length})</span>
            </h2>
          </div>

          {pendingBills.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No pending bills right now.</p>
          ) : (
            <div className="space-y-2">
              {pendingBills.map((b) => {
                const isSelected = activeBooking?.id === b.id;
                const isFinishedPending = Boolean(b.service_finished);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectBookingId(b.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600/20'
                        : 'border-slate-200 bg-slate-50 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-slate-900 truncate">{b.customer_name}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex-shrink-0 ${
                          isFinishedPending
                            ? 'bg-rose-100 text-rose-800'
                            : b.status === 'in_chair'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {isFinishedPending ? 'Payment Pending' : b.status === 'in_chair' ? 'In Chair' : 'Confirmed'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate mt-0.5">
                      Chair #{b.chair_number} • {b.service_names.join(', ')}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Daily Excel Export Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            <span>Daily Excel Report</span>
          </h3>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={excelDate}
              onChange={(e) => setExcelDate(e.target.value)}
              aria-label="Daily Excel Date"
              className="flex-1 min-w-0 min-h-[40px] px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
            />
            <button
              type="button"
              onClick={handleDownloadDailyExcel}
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 flex-shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Daily Excel (.xlsx)</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            {settledBills.filter((b) => !excelDate || b.booking_date === excelDate).length} settled bill(s) ready for export.
          </p>
        </div>
      </div>

      {/* Right 8 cols: 4-Part Professional Closed-Loop Invoice */}
      <div className="lg:col-span-8">
        {!activeBooking ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-10 text-center space-y-2">
            <Receipt className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-900">No Active Bill Selected</h3>
            <p className="text-xs text-slate-500">
              Click Fast Forward on any occupied chair on Live Floor or select a pending bill to settle.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-5">
            {/* Part 1: Header & Traceability */}
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <SalonMonogram salon={salon} sizeClass="w-10 h-10" logoHeightClass="h-10 w-auto max-w-[140px]" />
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-black text-slate-900 truncate">{salon.name}</h2>
                  <p className="text-[11px] text-slate-500 truncate">{salon.address || salon.city}</p>
                  {salon.gstin && (
                    <p className="text-[11px] font-mono font-bold text-slate-800">Salon GSTIN: {salon.gstin}</p>
                  )}
                </div>
              </div>
              <div className="text-left sm:text-right space-y-0.5">
                <div className="flex sm:justify-end items-center gap-2">
                  <span className="font-mono font-black text-sm text-slate-900">{previewInvoiceNo}</span>
                  {activeBooking.invoice_locked ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                      <Lock className="w-3 h-3" /> SETTLED_LOCKED
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      Payment Pending
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 font-mono">
                  Ref: {activeBooking.id} • {activeBooking.booking_date} {activeBooking.booking_time}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Customer</span>
                <span className="font-bold text-slate-900 block">{activeBooking.customer_name}</span>
                <span className="font-mono text-[11px] text-slate-600">
                  {maskIndianPhone(activeBooking.customer_phone, Boolean(salon.privacy_mask_phones))}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Assigned Stylist</span>
                <span className="font-bold text-slate-900 flex items-center gap-1">
                  <Scissors className="w-3.5 h-3.5 text-indigo-600" />
                  {activeBooking.staff_name || 'Salon Expert'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Station</span>
                <span className="font-bold text-slate-900 flex items-center gap-1">
                  <Armchair className="w-3.5 h-3.5 text-amber-600" />
                  {activeBooking.chair_label || `Chair #${activeBooking.chair_number}`}
                </span>
              </div>
            </div>

            {/* Part 2: Itemized Service Table + 1-Tap Mid-Service Add-On */}
            <div className="space-y-3">
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 grid grid-cols-12 text-[10px] font-bold uppercase text-slate-500">
                  <span className="col-span-7">Service Description</span>
                  <span className="col-span-2 text-center">Duration</span>
                  <span className="col-span-3 text-right">Rate</span>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {itemizedServices.map((srv, idx) => (
                    <div key={`${srv.id}-${idx}`} className="px-3.5 py-2.5 grid grid-cols-12 items-center">
                      <span className="col-span-7 font-semibold text-slate-900">{srv.name}</span>
                      <span className="col-span-2 text-center text-slate-500">{srv.duration}m</span>
                      <span className="col-span-3 text-right font-bold text-slate-900">
                        {formatCurrency(srv.price, salon)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {!activeBooking.invoice_locked && (
                <div className="flex items-center gap-2 print:hidden">
                  <select
                    value={selectedAddServiceId}
                    onChange={(e) => setSelectedAddServiceId(e.target.value)}
                    aria-label="Add Mid-Service Upsell"
                    className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-900"
                  >
                    <option value="">+ Add Service (Mid-Service Upsell)...</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.is_consultation || s.price === null ? (s.price_label || 'Consult') : formatCurrency(s.price, salon)} • {s.duration_minutes}m)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedAddServiceId || addingService}
                    onClick={handleAddMidService}
                    className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 flex-shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Service</span>
                  </button>
                </div>
              )}
            </div>

            {/* Live VIP / Referral Coupon Code & Manual Desk Adjustment */}
            {!activeBooking.invoice_locked && (
              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-4 print:hidden">
                {/* 1. VIP / Referral Coupon Code Cross-Check */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-indigo-600" />
                    <span>VIP / Referral Coupon Code</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      disabled={Boolean(appliedCoupon)}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        setCouponError('');
                      }}
                      placeholder="Enter VIP or Referral code..."
                      className="flex-1 min-w-[160px] min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs font-mono font-bold text-slate-900 uppercase"
                    />
                    {!appliedCoupon ? (
                      <button
                        type="button"
                        disabled={!couponInput.trim() || verifyingCoupon}
                        onClick={handleVerifyCoupon}
                        className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold"
                      >
                        {verifyingCoupon ? 'Checking...' : 'Verify & Apply'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponInput('');
                          setCouponError('');
                        }}
                        className="min-h-[44px] px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {appliedCoupon && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {appliedCoupon.label}
                    </span>
                  )}
                  {couponError && <p className="text-[11px] font-semibold text-rose-600">{couponError}</p>}
                </div>

                {/* 2. Manual Desk Adjustment (Manual Numeric Inputs Only — Zero 1-Tap Presets) */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      Manual Desk Discount (%)
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          aria-label="Custom Percentage Discount"
                          value={manualPctInput}
                          onChange={(e) => {
                            setManualPctInput(Math.max(0, Math.min(100, Number(e.target.value) || 0)));
                            setManualFinalOverride('');
                          }}
                          placeholder="Custom %"
                          className="w-24 min-h-[40px] px-2.5 rounded-lg bg-slate-50 border border-slate-300 text-xs font-bold text-slate-900 text-center"
                        />
                        <span className="text-xs font-bold text-slate-500">%</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setManualPctInput(0);
                          setManualFinalOverride('');
                        }}
                        className="min-h-[40px] px-3 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold hover:bg-slate-200"
                      >
                        0% / Clear
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">
                        Calculated Total
                      </span>
                      <span className="text-sm font-black text-slate-900">
                        {formatCurrency(calculatedNetTotal, salon)}
                      </span>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Manual Final Payable Amount ({(salon.currency_symbol || '₹').trim()})
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={manualFinalOverride !== '' ? manualFinalOverride : calculatedNetTotal}
                        onChange={(e) => setManualFinalOverride(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-indigo-300 text-sm font-black text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Part 3: Transparent Tax & Advance Summary (Strict 1..5 sequential numbering) */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between text-slate-800">
                <span>1. Gross Service Total</span>
                <span className="font-bold">{formatCurrency(grossServiceTotal, salon)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>2. Less Verified Promo / VIP Coupon</span>
                <span className="font-bold">-{formatCurrency(promoDiscount, salon)}</span>
              </div>
              {manualDiscountAmount > 0 && (
                <div className="flex justify-between text-indigo-700">
                  <span>Manual Percentage Discount ({manualDiscountPercent}%)</span>
                  <span className="font-bold">-{formatCurrency(manualDiscountAmount, salon)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-700">
                <span>
                  3. Plus {salon.currency_code && salon.currency_code !== 'INR' ? 'VAT / Tax' : 'GST'} ({gstPct}%{gstPct > 0 ? ` = CGST ${gstPct / 2}% (${formatCurrency(cgstAmount, salon)}) + SGST ${gstPct / 2}% (${formatCurrency(sgstAmount, salon)})` : ''})
                </span>
                <span className="font-bold">{formatCurrency(gstAmount, salon)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>4. Less Online Advance Paid</span>
                <span className="font-bold">-{formatCurrency(onlineAdvancePaid, salon)}</span>
              </div>
              {manualAdjustmentDelta !== 0 && (
                <div className="flex justify-between text-amber-800 font-semibold">
                  <span>Manual Final Amount Adjustment (vs {formatCurrency(calculatedNetTotal, salon)})</span>
                  <span>
                    {manualAdjustmentDelta > 0 ? '+' : '-'}
                    {formatCurrency(Math.abs(manualAdjustmentDelta), salon)}
                  </span>
                </div>
              )}
              <div className="flex justify-between font-black text-base text-slate-900 pt-2 border-t border-slate-300">
                <span>5. Net Payable Amount</span>
                <span>{formatCurrency(netPayableAmount, salon)}</span>
              </div>

              {!activeBooking.invoice_locked ? (
                <div className="pt-2 print:hidden">
                  {!showCustomerGstin ? (
                    <button
                      type="button"
                      onClick={() => setShowCustomerGstin(true)}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      + Add Customer GSTIN
                    </button>
                  ) : (
                    <input
                      type="text"
                      maxLength={15}
                      value={customerGstin}
                      onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                      placeholder="Customer 15-char GSTIN (Optional)"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-xs font-mono font-bold text-slate-900"
                    />
                  )}
                </div>
              ) : (
                activeBooking.customer_gstin && (
                  <div className="text-[11px] font-mono font-bold text-indigo-700 pt-1">
                    Customer GSTIN: {activeBooking.customer_gstin}
                  </div>
                )
              )}
            </div>

            {/* Part 4: Payment Settlement Block OR Settled Receipt Actions */}
            {activeBooking.invoice_locked ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-emerald-900">
                    Settled via: {formatPaymentModeSummary(activeBooking)}
                  </span>
                  <span className="font-bold text-amber-900 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    Loyalty: {currentVisits} / {targetVisits} Visits
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 print:hidden">
                  <Link
                    href={`/receipt/${encodeURIComponent(receiptPathId)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Digital Receipt</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print PDF Invoice</span>
                  </button>
                  {whatsappReceiptUrl && (
                    <a
                      href={whatsappReceiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Send WhatsApp Bill</span>
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4 print:hidden">
                {netPayableAmount > 0 && (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        Collect Payment ({formatCurrency(netPayableAmount, salon)})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !splitMode;
                          setSplitMode(next);
                          if (next) setSplitAmount1(Math.floor(netPayableAmount / 2));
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
                        {(['UPI', 'Card', 'Cash'] as PayMethod[]).map((m) => (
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
                            <option value="UPI">UPI</option>
                            <option value="Card">Card</option>
                            <option value="Cash">Cash</option>
                          </select>
                          <input
                            type="number"
                            min={0}
                            max={netPayableAmount}
                            value={splitAmount1}
                            onChange={(e) =>
                              setSplitAmount1(Math.max(0, Math.min(netPayableAmount, Number(e.target.value) || 0)))
                            }
                            className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                          />
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Payment 2 (Remaining)</label>
                          <select
                            value={splitMethod2}
                            onChange={(e) => setSplitMethod2(e.target.value as PayMethod)}
                            className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                          >
                            <option value="Cash">Cash</option>
                            <option value="UPI">UPI</option>
                            <option value="Card">Card</option>
                          </select>
                          <div className="min-h-[40px] px-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-800 flex items-center">
                            {formatCurrency(splitAmount2, salon)}
                          </div>
                        </div>
                      </div>
                    )}
                  {/* Dynamic Amount-Locked UPI QR Code & UTR Verification */}
                  {activeUpiAmount > 0 && (
                    <div className="p-3.5 rounded-xl bg-white border border-indigo-200 space-y-3">
                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        <div className="p-2.5 rounded-xl bg-white border-2 border-slate-900 flex-shrink-0">
                          <QRCodeSVG value={upiQrPayload} size={132} level="M" includeMargin={false} />
                        </div>
                        <div className="space-y-1.5 text-center sm:text-left flex-1 min-w-0">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 text-[10px] font-bold border border-indigo-200">
                            Amount-Locked Dynamic UPI QR
                          </span>
                          <p className="text-xs font-bold text-slate-900">
                            Scan with PhonePe / GPay / Paytm • Exact Amount {formatCurrency(activeUpiAmount, salon)} Locked
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 truncate">
                            UPI ID: {salonUpiId}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={12}
                          value={upiUtrInput}
                          onChange={(e) => {
                            setUpiUtrInput(e.target.value.replace(/\D/g, '').slice(0, 12));
                            setUpiConfirmed(false);
                          }}
                          placeholder="12-Digit UPI Ref / UTR (optional if confirmed)"
                          className="flex-1 min-w-[180px] min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs font-mono font-bold text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => setUpiConfirmed(true)}
                          className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                            isUpiVerified
                              ? 'bg-emerald-600 text-white'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>{isUpiVerified ? 'Payment Verified ✓' : 'Confirm UPI Received'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Strict Cash Collect Verification Gate */}
                  {activeCashAmount > 0 && (
                    <div className="p-3.5 rounded-xl bg-white border border-amber-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="cash-collect-input"
                          className="text-xs font-bold text-slate-900"
                        >
                          Cash Collect
                        </label>
                        {isCashMatched ? (
                          <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Exact Cash Matched ✓
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-amber-800">
                            Enter exact {formatCurrency(activeCashAmount, salon)} in Cash Collect to complete
                          </span>
                        )}
                      </div>
                      <input
                        id="cash-collect-input"
                        type="number"
                        min={0}
                        value={cashCollectInput}
                        onChange={(e) => setCashCollectInput(e.target.value)}
                        placeholder={`Enter cash amount received (${(salon.currency_symbol || '₹').trim()})`}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-sm font-black text-slate-900"
                      />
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
                  disabled={settling || !canSettlePayment}
                  onClick={handleCompleteAndSend}
                  className="w-full min-h-[48px] px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>{settling ? 'Settling & Locking...' : 'Complete & Send WhatsApp Bill'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
