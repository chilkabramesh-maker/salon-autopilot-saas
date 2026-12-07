'use client';

import React, { useState, useEffect } from 'react';
import { Salon, Staff, Service, Booking, TimeSlot } from '@/types';
import { formatINR, formatCurrency, getISTDateString, getISTTimeString, getOrCreateDeviceId, buildWhatsAppUrl, getStaffDutyDisplay, isStaffOnDutyAtTime, handleImageFallback } from '@/lib/utils';
import { createNewBooking, getTimeSlots, countActiveUnpaidBookings, recordConsentWaiver } from '@/lib/storage';
import { mockStore } from '@/lib/mockStore';
import { BookingPass } from './BookingPass';
import confetti from 'canvas-confetti';
import { 
  X, 
  Check, 
  ArrowRight, 
  ArrowLeft, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle,
  Armchair,
  Info,
  PauseCircle,
  MessageCircle,
  CalendarOff
} from 'lucide-react';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  salon: Salon;
  staff: Staff[];
  services: Service[];
  initialSelectedServiceIds?: string[];
  onBookingCreated?: () => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  salon,
  staff,
  services,
  initialSelectedServiceIds = [],
  onBookingCreated,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedServices, setSelectedServices] = useState<Service[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null); // null means "Any Available"
  const [chairTier, setChairTier] = useState<'normal' | 'vip'>('normal');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  // Step 4 customer inputs
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [consentAgreed, setConsentAgreed] = useState(false);
  const [allergyNote, setAllergyNote] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoMsg, setPromoMsg] = useState('');
  const [promoLoyaltyId, setPromoLoyaltyId] = useState<string | undefined>(undefined);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'pay_online' | 'pay_at_salon' | ''>('');

  // Booking result state
  const [completedBooking, setCompletedBooking] = useState<Booking | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize selected services from props
  useEffect(() => {
    if (initialSelectedServiceIds.length > 0) {
      const initial = services.filter((s) => initialSelectedServiceIds.includes(s.id));
      setSelectedServices(initial);
    } else if (services.length > 0 && selectedServices.length === 0) {
      setSelectedServices([services[0]]); // default to first popular service
    }
  }, [initialSelectedServiceIds, services]);

  // Generate next 7 days for date picker (marking weekly_off_day as Closed)
  const upcomingDays = React.useMemo(() => {
    const list: { dateStr: string; dayName: string; fullWeekday: string; monthDay: string; isToday: boolean; isClosed: boolean }[] = [];
    const today = new Date();
    const offDay = salon.weekly_off_day && salon.weekly_off_day !== 'None' ? salon.weekly_off_day.toLowerCase() : null;

    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(today.getDate() + i);
      const dateStr = getISTDateString(d);
      const fullWeekday = d.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Asia/Kolkata' });
      const dayName = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Asia/Kolkata' });
      const monthDay = d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
      const isClosed = Boolean(offDay && fullWeekday.toLowerCase() === offDay);
      list.push({ dateStr, dayName, fullWeekday, monthDay, isToday: i === 0, isClosed });
    }
    return list;
  }, [salon.weekly_off_day]);

  // Default to first open day if not set
  useEffect(() => {
    if (!selectedDate && upcomingDays.length > 0) {
      const firstOpen = upcomingDays.find((d) => !d.isClosed) || upcomingDays[0];
      setSelectedDate(firstOpen.dateStr);
    }
  }, [upcomingDays, selectedDate]);

  // Load time slots whenever date changes
  useEffect(() => {
    if (selectedDate && salon.id) {
      setSlotsLoading(true);
      getTimeSlots(salon.id, selectedDate).then((slots) => {
        setTimeSlots(slots);
        setSlotsLoading(false);
      });
    }
  }, [selectedDate, salon.id]);

  // Close modal on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Pricing calculations
  const servicesSubtotal = selectedServices.reduce((sum, s) => sum + (s.price ?? 0), 0);
  const staffSurcharge = selectedStaff?.tier_surcharge || 0;
  const vipChairsCount = salon.vip_chairs_count ?? 0;
  const hasVariablePrice = selectedServices.some((s) => Boolean(s.is_consultation) || s.pricing_type === 'variable' || s.price === null || s.price <= 0);
  const rawSubtotal = selectedServices.reduce((sum, s) => sum + (s.is_consultation || s.pricing_type === 'variable' || s.price === null ? 0 : s.price), 0);
  const gstPct = salon.gst_percent ?? 0;
  const vipChairLabel = salon.vip_chair_label || 'VIP Chair';
  const vipChairSurcharge = chairTier === 'vip' && vipChairsCount > 0 ? (salon.vip_chair_surcharge ?? 200) : 0;
  const discountedBase = Math.max(0, rawSubtotal - promoDiscount) + staffSurcharge + vipChairSurcharge;
  const gstAmount = gstPct > 0 ? Math.round((discountedBase * gstPct) / 100) : 0;
  const totalPrice = discountedBase + gstAmount;
  const totalDuration = selectedServices.reduce((sum, s) => sum + s.duration_minutes, 0);
  const requiresConsentWaiver = selectedServices.some((s) =>
    /(keratin|color|balayage|laser|peel|facial|chemical|smoothening)/i.test(
      `${s.name} ${s.category}`
    )
  );

  // Auto-highlight VIP Chair for Bridal or Keratin packages when VIP chairs exist (runs unconditionally)
  useEffect(() => {
    if (vipChairsCount > 0) {
      const hasLuxuryPkg = selectedServices.some(
        (s) =>
          s.category === 'Bridal & Grooming' ||
          s.name.toLowerCase().includes('keratin') ||
          s.name.toLowerCase().includes('bridal')
      );
      if (hasLuxuryPkg) {
        setChairTier('vip');
      }
    }
  }, [selectedServices, vipChairsCount]);

  if (!isOpen) return null;

  const toggleService = (srv: Service) => {
    if (selectedServices.some((s) => s.id === srv.id)) {
      if (selectedServices.length > 1) {
        setSelectedServices(selectedServices.filter((s) => s.id !== srv.id));
      }
    } else {
      setSelectedServices([...selectedServices, srv]);
    }
  };

  const handleConfirmBooking = async () => {
    const cleanPhone = customerPhone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      setPhoneError('Please enter a valid 10-digit Indian WhatsApp number');
      return;
    }
    if (!customerName.trim()) {
      setPhoneError('Please enter your full name');
      return;
    }

    if (!selectedSlot) return;
    if (!selectedPaymentMethod) {
      setPhoneError('Please select a payment method (Pay Online via Pine Labs or Pay at Salon).');
      return;
    }

    setIsSubmitting(true);
    setPhoneError('');

    try {
      const devId = getOrCreateDeviceId();

      // Anti-Spam Guard: max 2 active unpaid bookings per phone/device
      const isPineLabsReady = Boolean(salon.pinelabs_merchant_id?.trim() && salon.pinelabs_client_id?.trim());
      const isOnlinePaySelected = selectedPaymentMethod === 'pay_online' && isPineLabsReady;

      if (!isOnlinePaySelected && countActiveUnpaidBookings(salon.id, cleanPhone, devId) >= 2) {
        setPhoneError('Anti-Spam Guard: Max 2 active unpaid bookings allowed per mobile/device.');
        setIsSubmitting(false);
        return;
      }

      if (requiresConsentWaiver && !consentAgreed) {
        setPhoneError('Please tick the 10-second Digital Allergy & Patch-Test Consent Waiver.');
        setIsSubmitting(false);
        return;
      }

      if (requiresConsentWaiver && consentAgreed) {
        recordConsentWaiver(salon.id, {
          customer_name: customerName.trim(),
          customer_phone: cleanPhone,
          service_names: selectedServices.map((s) => s.name),
          allergies_noted: allergyNote.trim() || 'None declared',
          patch_test_agreed: true,
        }).catch(() => {});
      }

      let paymentMeta: Partial<Booking> = {
        payment_method: 'pay_at_salon',
        payment_status: 'pending_at_salon',
        payment_gateway: 'cash',
      };

      if (isOnlinePaySelected) {
        const orderRes = await fetch('/api/payments/pinelabs/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            salonId: salon.id,
            salonSlug: salon.slug,
            serviceIds: selectedServices.map((s) => s.id),
            chairTier,
            staffSurcharge,
            customerPhone: cleanPhone,
            customerName: customerName.trim(),
          }),
          signal: AbortSignal.timeout(5000),
        });
        const orderJson = await orderRes.json();
        if (!orderRes.ok || !orderJson.ok) {
          setPhoneError(orderJson.error || 'Could not initiate Pine Labs order.');
          setIsSubmitting(false);
          return;
        }

        const simPaymentId = `PLTXN-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 899)}`;
        const verifyRes = await fetch('/api/payments/pinelabs/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            salonId: salon.id,
            pine_order_id: orderJson.pine_order_id,
            pine_payment_id: simPaymentId,
            amount_paise: orderJson.amount_paise,
            order_token: orderJson.order_token,
            sandbox: true,
          }),
          signal: AbortSignal.timeout(5000),
        });
        const verifyJson = await verifyRes.json();
        if (!verifyRes.ok || !verifyJson.verified || !verifyJson.pine_payment_id) {
          setPhoneError(verifyJson.error || 'Payment signature verification failed.');
          setIsSubmitting(false);
          return;
        }

        paymentMeta = {
          payment_method: 'pay_online',
          payment_status: 'verified_paid',
          payment_gateway: 'pinelabs',
          pine_order_id: orderJson.pine_order_id,
          pine_payment_id: simPaymentId,
          transaction_id: simPaymentId,
          amount_paid_online: orderJson.final_charge_amount,
        };
      }

      const normalCount = salon.normal_chairs_count ?? salon.total_chairs ?? 5;
      const newBooking = await createNewBooking({
        salon_id: salon.id,
        customer_name: customerName.trim(),
        customer_phone: cleanPhone,
        service_ids: selectedServices.map((s) => s.id),
        service_names: selectedServices.map((s) => s.name),
        staff_id: selectedStaff?.id,
        staff_name: selectedStaff?.name,
        staff_tier: selectedStaff?.tier,
        booking_date: selectedDate,
        booking_time: selectedSlot.time,
        duration_minutes: totalDuration,
        chair_number:
          selectedStaff?.chair_number ||
          (chairTier === 'vip' && vipChairsCount > 0 ? normalCount + 1 : undefined),
        chair_tier: chairTier,
        chair_label: chairTier === 'vip' && vipChairsCount > 0 ? `${vipChairLabel} #1` : undefined,
        total_price: totalPrice,
        status: 'confirmed',
        device_id: devId,
        consent_signed: requiresConsentWaiver ? consentAgreed : undefined,
        consent_signed_at: requiresConsentWaiver && consentAgreed ? new Date().toISOString() : undefined,
        discount_amount: promoDiscount > 0 ? promoDiscount : undefined,
        promo_code_applied: promoDiscount > 0 ? promoCode.trim().toUpperCase() : undefined,
        ...paymentMeta,
      });

      if (promoLoyaltyId) {
        mockStore.redeemLoyaltyCoupon(promoLoyaltyId);
      }

      setCompletedBooking(newBooking);
      onBookingCreated?.();

      // Trigger Confetti effect on successful booking
      try {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore
      }
    } catch (err) {
      console.error('Failed to create booking', err);
      setPhoneError('Failed to confirm booking. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedDayObj = upcomingDays.find((d) => d.dateStr === selectedDate);
  const isSelectedDayClosed = Boolean(selectedDayObj?.isClosed);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-sm overflow-y-auto overflow-x-hidden">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-stone-200 flex flex-col my-auto max-h-[92vh]">
        {/* Emergency Pause Online Bookings Safeguard */}
        {salon.bookings_paused ? (
          <div className="p-6 sm:p-8 text-center space-y-4">
            <div className="flex justify-end">
              <button
                onClick={onClose}
                className="p-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <PauseCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-stone-900">
              Online Bookings Paused
            </h2>
            <p className="text-sm text-stone-600 max-w-md mx-auto">
              {salon.pause_reason || `${salon.name} has temporarily paused online slot bookings today.`}
            </p>
            {(() => {
              const waPauseUrl = buildWhatsAppUrl(
                salon.branch_manager_whatsapp || salon.whatsapp_number,
                `Hi ${salon.name}, I saw online bookings are paused today. Can I check availability directly?`,
                salon.calling_code || '91'
              );
              return waPauseUrl ? (
                <a
                  href={waPauseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md"
                >
                  <MessageCircle className="w-4 h-4 fill-white" />
                  <span>Message Salon on WhatsApp</span>
                </a>
              ) : (
                <span
                  title="Branch WhatsApp not configured yet"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-stone-200 text-stone-500 font-bold text-sm cursor-not-allowed"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Branch WhatsApp not configured yet</span>
                </span>
              );
            })()}
          </div>
        ) : completedBooking ? (
          <div className="p-4 sm:p-6 overflow-y-auto">
            <BookingPass
              booking={completedBooking}
              salon={salon}
              onDone={() => {
                setCompletedBooking(null);
                onClose();
              }}
            />
          </div>
        ) : (
          <>
            {/* Modal Header */}
            <div 
              className="px-5 py-4 text-white flex items-center justify-between"
              style={{
                background: `linear-gradient(135deg, ${salon.primary_color} 0%, #1e293b 100%)`
              }}
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  Fast Booking • Step {step} of 4
                </span>
                <h2 className="text-lg font-bold">
                  {step === 1 && 'Select Services'}
                  {step === 2 && 'Select Stylist Preference'}
                  {step === 3 && 'Choose Date & Time Slot'}
                  {step === 4 && 'Client Details & Confirm'}
                </h2>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Stepper Bar */}
            <div className="grid grid-cols-4 border-b border-stone-200 bg-stone-50 text-[11px] font-semibold text-stone-500">
              <div 
                className={`py-2 text-center border-b-2 ${
                  step >= 1 ? 'border-stone-900 text-stone-900 font-bold bg-white' : 'border-transparent'
                }`}
              >
                1. Services
              </div>
              <div 
                className={`py-2 text-center border-b-2 ${
                  step >= 2 ? 'border-stone-900 text-stone-900 font-bold bg-white' : 'border-transparent'
                }`}
              >
                2. Stylist
              </div>
              <div 
                className={`py-2 text-center border-b-2 ${
                  step >= 3 ? 'border-stone-900 text-stone-900 font-bold bg-white' : 'border-transparent'
                }`}
              >
                3. Date & Slot
              </div>
              <div 
                className={`py-2 text-center border-b-2 ${
                  step >= 4 ? 'border-stone-900 text-stone-900 font-bold bg-white' : 'border-transparent'
                }`}
              >
                4. Confirm
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
              {/* ================= STEP 1: SERVICES ================= */}
              {step === 1 && (
                <div className="space-y-3">
                  <p className="text-xs text-stone-500">
                    Pick 1 or more signature treatments. Subtotal updates instantly.
                  </p>

                  <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                    {services.map((srv) => {
                      const isSelected = selectedServices.some((s) => s.id === srv.id);

                      return (
                        <div
                          key={srv.id}
                          onClick={() => toggleService(srv)}
                          className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'border-stone-900 bg-stone-50/80 shadow-xs ring-1 ring-stone-900/10'
                              : 'border-stone-200 hover:border-stone-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                                isSelected
                                  ? 'bg-stone-900 border-stone-900 text-white'
                                  : 'border-stone-300 bg-white'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-bold text-stone-900">{srv.name}</h4>
                                <span className="text-[10px] text-stone-400 bg-stone-100 px-1.5 py-0.5 rounded">
                                  {srv.category}
                                </span>
                              </div>
                              <p className="text-[11px] text-stone-500 flex items-center gap-2 mt-0.5">
                                <span>⏱ {srv.duration_minutes} mins</span>
                                {srv.required_product_tags.length > 0 && (
                                  <span>• {srv.required_product_tags[0]}</span>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="font-bold text-stone-900 text-sm">
                              {srv.is_consultation || srv.pricing_type === 'variable' || srv.price === null || srv.price <= 0
                                ? srv.price_label || 'Upon Consultation'
                                : formatCurrency(srv.price, salon)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ================= STEP 2: STYLIST PREFERENCE ================= */}
              {step === 2 && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/90 text-xs text-amber-900 flex items-start gap-2">
                    <Info className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
                    <span>
                      <strong>Transparent Staff Tiers:</strong> You can choose Any Available stylist at standard pricing, or select a certified specialist with upfront tier rates.
                    </span>
                  </div>

                  {/* Chair Preference (Normal vs VIP) when vip_chairs_count > 0 */}
                  {vipChairsCount > 0 && (
                    <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 block">
                        Chair Preference
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setChairTier('normal')}
                          className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                            chairTier === 'normal'
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-white text-stone-800 border-stone-200'
                          }`}
                        >
                          {salon.normal_chair_image_url && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={salon.normal_chair_image_url}
                              alt="Normal Chair"
                              className="w-10 h-10 rounded-lg object-cover border border-white/20 flex-shrink-0"
                            />
                          )}
                          <div>
                            <span className="text-xs font-bold block">Normal Styling Chair</span>
                            <span className="text-[10px] opacity-80">Standard Rate</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setChairTier('vip')}
                          className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                            chairTier === 'vip'
                              ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                              : 'bg-white text-stone-800 border-amber-300'
                          }`}
                        >
                          {salon.vip_chair_image_url && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={salon.vip_chair_image_url}
                              alt={vipChairLabel}
                              className="w-10 h-10 rounded-lg object-cover border border-amber-300 flex-shrink-0"
                            />
                          )}
                          <div>
                            <span className="text-xs font-bold block">👑 {vipChairLabel}</span>
                            <span className="text-[10px] opacity-90">
                              {(salon.vip_chair_surcharge ?? 200) > 0
                                ? `+${formatCurrency(salon.vip_chair_surcharge ?? 200, salon)}`
                                : 'Complimentary'}
                            </span>
                          </div>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* "Any Available" Option */}
                  <div
                    onClick={() => setSelectedStaff(null)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                      selectedStaff === null
                        ? 'border-stone-900 bg-stone-50 ring-1 ring-stone-900/10'
                        : 'border-stone-200 hover:border-stone-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-stone-100 flex items-center justify-center text-stone-700 font-bold">
                        <Sparkles className="w-5 h-5 text-amber-500" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-stone-900">Any Available Stylist</h4>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Fastest Seat
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500">
                          Automatically assign the first free chair and qualified artist
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-emerald-700">{(salon.currency_symbol || '₹').trim()}0 extra</span>
                    </div>
                  </div>

                  {/* Staff List */}
                  <div className="space-y-2.5 max-h-[45vh] overflow-y-auto pr-1">
                    {staff.map((member) => {
                      const isSelected = selectedStaff?.id === member.id;
                      const duty = getStaffDutyDisplay(
                        member,
                        getISTTimeString(),
                        salon.half_day_cutoff || '14:00'
                      );
                      const isHoliday = duty.status === 'full_holiday';

                      const tierBadgeColor = 
                        member.tier === 'Senior Expert'
                          ? 'bg-purple-100 text-purple-900 border-purple-200'
                          : member.tier === 'Intermediate'
                          ? 'bg-blue-100 text-blue-900 border-blue-200'
                          : 'bg-stone-100 text-stone-800 border-stone-200';

                      const dutyBadgeColor =
                        duty.status === 'full_holiday'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : duty.status === 'full_present'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200';

                      return (
                        <div
                          key={member.id}
                          onClick={() => {
                            if (isHoliday) return;
                            setSelectedStaff(member);
                            setSelectedSlot(null);
                          }}
                          aria-disabled={isHoliday}
                          className={`p-3 rounded-2xl border transition-all flex items-center justify-between ${
                            isHoliday
                              ? 'border-rose-200 bg-rose-50/40 opacity-65 cursor-not-allowed'
                              : isSelected
                              ? 'border-stone-900 bg-stone-50 ring-1 ring-stone-900/10 cursor-pointer'
                              : 'border-stone-200 hover:border-stone-300 bg-white cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="relative w-11 h-11 rounded-full overflow-hidden bg-stone-200 border flex-shrink-0">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={member.avatar_url}
                                alt={member.name}
                                onError={handleImageFallback}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h4 className="text-sm font-bold text-stone-900">{member.name}</h4>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${tierBadgeColor}`}>
                                  {member.tier}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${dutyBadgeColor}`}>
                                  {duty.publicBadge}
                                </span>
                              </div>
                              <p className="text-[11px] text-stone-500">
                                {member.role} • {member.experience_years} yrs exp • ★ {member.rating}
                              </p>
                              <p className="text-[10px] text-stone-400 mt-0.5 truncate max-w-[200px] sm:max-w-xs">
                                {member.specialties.join(', ')}
                              </p>
                            </div>
                          </div>

                          <div className="text-right flex-shrink-0">
                            {member.tier_surcharge > 0 ? (
                              <span className="text-xs font-bold text-stone-900 block">
                                +{formatCurrency(member.tier_surcharge, salon)}
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-emerald-700 block">
                                Standard Rate
                              </span>
                            )}
                            <span className="text-[10px] text-stone-400">Chair #{member.chair_number}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ================= STEP 3: DATE & TIME SLOT ================= */}
              {step === 3 && (
                <div className="space-y-4">
                  {/* Date Selector Pills */}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wide mb-2">
                      Select Date (Next 7 Days)
                    </label>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                      {upcomingDays.map((day) => {
                        const isSelected = selectedDate === day.dateStr;
                        return (
                          <button
                            key={day.dateStr}
                            type="button"
                            onClick={() => {
                              setSelectedDate(day.dateStr);
                              setSelectedSlot(null);
                            }}
                            className={`flex flex-col items-center min-w-[78px] px-3 py-2.5 rounded-2xl border text-center transition-all ${
                              day.isClosed
                                ? isSelected
                                  ? 'bg-rose-50 text-rose-700 border-rose-300'
                                  : 'bg-stone-50 text-stone-400 border-stone-200'
                                : isSelected
                                ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                            }`}
                          >
                            <span className="text-[10px] uppercase font-bold tracking-wider opacity-80">
                              {day.dayName}
                            </span>
                            <span className="text-xs font-black mt-0.5">
                              {day.monthDay}
                            </span>
                            {day.isClosed && (
                              <span className="text-[9px] font-bold text-rose-600 mt-0.5">
                                Closed
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Chair Capacity Explanation */}
                  <div className="flex items-center justify-between text-xs text-stone-500 pt-1">
                    <div className="flex items-center gap-1.5 font-medium">
                      <Armchair className="w-4 h-4 text-amber-500" />
                      <span>Capacity: {salon.total_chairs} Styling Chairs</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" /> Available
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-rose-500" /> Full
                      </span>
                    </div>
                  </div>

                  {/* Time Slots Grid */}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wide mb-2">
                      Select Available Time Slot
                    </label>

                    {isSelectedDayClosed ? (
                      <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-2">
                        <CalendarOff className="w-7 h-7 text-rose-500 mx-auto" />
                        <h4 className="text-sm font-bold text-rose-900">
                          Salon Closed on {selectedDayObj?.fullWeekday}s
                        </h4>
                        <p className="text-xs text-rose-700">
                          {salon.name} observes its weekly off on {salon.weekly_off_day}. Please select another date above.
                        </p>
                      </div>
                    ) : slotsLoading ? (
                      <div className="text-center py-8 text-xs text-stone-400">
                        Checking chair availability...
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-[40vh] overflow-y-auto pr-1">
                        {timeSlots.map((slot) => {
                          const isSelected = selectedSlot?.time === slot.time;
                          const cutoff = salon.half_day_cutoff || '14:00';
                          const onDutyStaffCount = staff.filter((m) =>
                            isStaffOnDutyAtTime(m, slot.time, cutoff)
                          ).length;
                          const staffChairOccupied =
                            selectedStaff?.chair_number
                              ? mockStore
                                  .getSlotOccupancy(salon.id, selectedDate, slot.time)
                                  .occupiedChairs.includes(selectedStaff.chair_number)
                              : false;
                          const staffUnavailableForSlot = selectedStaff
                            ? !isStaffOnDutyAtTime(selectedStaff, slot.time, cutoff)
                            : staff.length > 0 && onDutyStaffCount === 0;
                          const effectiveChairs =
                            !selectedStaff && staff.length > 0
                              ? Math.min(slot.availableChairs, onDutyStaffCount)
                              : slot.availableChairs;
                          const isUnavailable = slot.isFull || staffUnavailableForSlot || staffChairOccupied || effectiveChairs <= 0;

                          return (
                            <button
                              key={slot.time}
                              type="button"
                              disabled={isUnavailable}
                              onClick={() => setSelectedSlot(slot)}
                              className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center relative ${
                                isUnavailable
                                  ? 'bg-rose-50/60 border-rose-200 text-rose-400 cursor-not-allowed opacity-70'
                                  : isSelected
                                  ? 'bg-stone-900 text-white border-stone-900 shadow-md ring-2 ring-stone-900/20'
                                  : 'bg-white text-stone-800 border-stone-200 hover:border-stone-400 hover:bg-stone-50'
                              }`}
                            >
                              <span className="text-xs font-bold">
                                {slot.displayTime}
                              </span>

                              {staffUnavailableForSlot ? (
                                <span className="text-[10px] font-bold text-amber-700 mt-0.5">
                                  Off Shift
                                </span>
                              ) : isUnavailable ? (
                                <span className="text-[10px] font-black text-rose-600 mt-0.5">
                                  FULL
                                </span>
                              ) : (
                                <span className={`text-[9px] mt-0.5 font-medium ${
                                  isSelected ? 'text-stone-300' : 'text-emerald-700'
                                }`}>
                                  {effectiveChairs} chair{effectiveChairs > 1 ? 's' : ''} left
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ================= STEP 4: CUSTOMER DETAILS & CONFIRM ================= */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-semibold text-stone-600">
                      <span>Appointment Time:</span>
                      <span className="text-stone-900 font-bold">
                        {selectedDate} at {selectedSlot?.displayTime}
                      </span>
                    </div>

                    <div className="flex items-center justify-between font-semibold text-stone-600">
                      <span>Stylist Assigned:</span>
                      <span className="text-stone-900 font-bold">
                        {selectedStaff ? `${selectedStaff.name} (${selectedStaff.tier})` : 'Any Available Expert'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between font-semibold text-stone-600">
                      <span>Services ({selectedServices.length}):</span>
                      <span className="text-stone-900 font-bold text-right truncate max-w-[200px]">
                        {selectedServices.map(s => s.name).join(', ')}
                      </span>
                    </div>

                    {gstPct > 0 && (
                      <div className="flex items-center justify-between font-medium text-stone-500">
                        <span>Tax / GST ({gstPct}%):</span>
                        <span className="font-semibold text-stone-700">+{formatCurrency(gstAmount, salon)}</span>
                      </div>
                    )}

                    {/* Single Unified VIP Coupon / Friend Referral Code Box */}
                    <div className="pt-2 border-t border-stone-200/70 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={promoCode}
                          onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                          placeholder="Enter VIP Coupon or Friend Referral Code"
                          className="flex-1 min-h-[44px] px-3 rounded-xl bg-white border border-stone-200 text-xs font-mono text-stone-900"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const res = mockStore.validateUnifiedPromoCode(
                              salon.id,
                              promoCode,
                              customerPhone,
                              rawSubtotal,
                              getOrCreateDeviceId()
                            );
                            if (res.valid) {
                              setPromoDiscount(res.discount);
                              setPromoLoyaltyId(res.loyaltyId);
                              setPromoMsg(
                                res.type === 'vip_coupon'
                                  ? `Applied -${formatCurrency(res.discount, salon)} VIP Loyalty Coupon!`
                                  : `Applied -${formatCurrency(res.discount, salon)} First-Time Friend Pass!`
                              );
                            } else {
                              setPromoDiscount(0);
                              setPromoLoyaltyId(undefined);
                              setPromoMsg(res.reason || 'Invalid or expired code.');
                            }
                          }}
                          className="min-h-[44px] px-4 rounded-xl bg-stone-900 text-white text-xs font-bold"
                        >
                          Apply
                        </button>
                      </div>
                      {promoMsg && (
                        <p className={`text-[10px] font-semibold ${promoDiscount > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {promoMsg}
                        </p>
                      )}
                      {promoDiscount > 0 && (
                        <div className="flex items-center justify-between text-xs font-bold text-emerald-700">
                          <span>Promo Discount ({promoCode}):</span>
                          <span>-{formatCurrency(promoDiscount, salon)}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-stone-200 flex items-center justify-between text-sm">
                      <span className="font-bold text-stone-700">
                        {hasVariablePrice ? 'Estimated Payable:' : 'Total Payable:'}
                      </span>
                      <span className="font-black text-stone-900 text-base">
                        {hasVariablePrice && totalPrice === 0
                          ? 'Quote on Consultation'
                          : `${formatCurrency(totalPrice, salon)}${hasVariablePrice ? ' + Quote' : ''}`}
                      </span>
                    </div>
                  </div>

                  {/* Required Payment Method Selector */}
                  {(() => {
                    const isPineLabsConfigured = Boolean(
                      salon.pinelabs_merchant_id?.trim() && salon.pinelabs_client_id?.trim()
                    );
                    if (!isPineLabsConfigured) {
                      console.warn(
                        `[PineLabs Guard] Online payment locked for "${salon.slug}": missing pinelabs_merchant_id or pinelabs_client_id.`
                      );
                    }
                    return (
                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-stone-700 uppercase tracking-wide">
                          Select Payment Method *
                        </label>
                        {!isPineLabsConfigured && (
                          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold">
                            Online payment not yet configured for this salon — Pay at Salon active
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={!isPineLabsConfigured}
                            onClick={() => {
                              if (isPineLabsConfigured) setSelectedPaymentMethod('pay_online');
                            }}
                            className={`min-h-[52px] p-3 rounded-2xl border text-left transition-all ${
                              !isPineLabsConfigured
                                ? 'bg-stone-100 border-stone-200 text-stone-400 cursor-not-allowed opacity-70'
                                : selectedPaymentMethod === 'pay_online'
                                ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/20 text-emerald-950'
                                : 'bg-white border-stone-200 hover:border-stone-300 text-stone-800'
                            }`}
                          >
                            <span className="text-xs font-bold block">Pay Online (UPI / Card via Pine Labs)</span>
                            <span className="text-[10px] text-stone-500">
                              {isPineLabsConfigured ? 'Instant verified digital receipt' : 'Unavailable until Pine Labs keys configured'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedPaymentMethod('pay_at_salon')}
                            className={`min-h-[52px] p-3 rounded-2xl border text-left transition-all ${
                              selectedPaymentMethod === 'pay_at_salon'
                                ? 'bg-amber-50 border-amber-600 ring-2 ring-amber-500/20 text-amber-950'
                                : 'bg-white border-stone-200 hover:border-stone-300 text-stone-800'
                            }`}
                          >
                            <span className="text-xs font-bold block">
                              {!salon.country_code || salon.country_code === 'IN'
                                ? 'Pay at Salon (Cash / UPI at Desk)'
                                : 'Pay at Reception Desk (Cash / Card)'}
                            </span>
                            <span className="text-[10px] text-stone-500">Settle directly after your session</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Customer Input Fields */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 uppercase tracking-wide mb-1">
                        Your Full Name *
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full px-3.5 py-2.5 bg-white border border-stone-200 rounded-xl text-sm font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 uppercase tracking-wide mb-1">
                        10-Digit WhatsApp Number *
                      </label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3 text-stone-400 text-xs font-semibold">
                          +{salon.calling_code || '91'}
                        </span>
                        <input
                          type="tel"
                          maxLength={10}
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, ''))}
                          placeholder="98765 43210"
                          className="w-full pl-16 pr-3.5 py-2.5 bg-white border border-stone-200 rounded-xl text-sm font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-400"
                        />
                      </div>
                      <p className="text-[10px] text-stone-400 mt-1">
                        No password needed! We will instantly send your Chair Pass to this WhatsApp number.
                      </p>
                    </div>

                    {requiresConsentWaiver && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                        <div className="text-[11px] font-bold text-amber-900">
                          10-Second Digital Allergy &amp; Patch-Test Consent Waiver
                        </div>
                        <input
                          type="text"
                          value={allergyNote}
                          onChange={(e) => setAllergyNote(e.target.value)}
                          placeholder="Any scalp/skin allergies? (leave blank if none)"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 text-xs text-stone-900"
                        />
                        <label className="flex items-start gap-2 text-[11px] text-amber-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={consentAgreed}
                            onChange={(e) => setConsentAgreed(e.target.checked)}
                            className="mt-0.5 rounded border-amber-400 text-amber-600"
                          />
                          <span>
                            I confirm I have no undisclosed chemical allergies and consent to patch-test guidelines.
                          </span>
                        </label>
                      </div>
                    )}

                    {phoneError && (
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        <span>{phoneError}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Bottom Actions Bar */}
            <div className="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s - 1) as any)}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              ) : (
                <div className="text-xs text-stone-500 font-medium">
                  Est. {totalDuration} mins • {formatCurrency(totalPrice, salon)}
                </div>
              )}

              {step < 4 ? (
                <button
                  type="button"
                  disabled={step === 3 && !selectedSlot}
                  onClick={() => setStep((s) => (s + 1) as any)}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white font-bold text-xs sm:text-sm shadow-md transition-all disabled:opacity-50"
                  style={{ backgroundColor: salon.primary_color }}
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting || customerPhone.length < 10 || !customerName.trim()}
                  onClick={handleConfirmBooking}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-white font-bold text-xs sm:text-sm shadow-lg transition-all disabled:opacity-50"
                  style={{ backgroundColor: salon.primary_color }}
                >
                  {isSubmitting ? (
                    <span>Reserving Chair...</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm &amp; Get Chair Pass</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
