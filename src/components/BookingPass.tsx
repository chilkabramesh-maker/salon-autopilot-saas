'use client';

import React, { useState } from 'react';
import { Booking, Salon } from '@/types';
import { formatCurrency, formatPhoneIndian, buildWhatsAppUrl, getCustomerCheckinPin } from '@/lib/utils';
import { performReceptionCheckIn } from '@/lib/storage';
import { SalonMonogram } from './LogoUploader';
import { ReceptionQRScannerModal } from './ReceptionQRScannerModal';
import { 
  CheckCircle2, 
  MessageCircle, 
  Armchair, 
  Calendar, 
  Clock, 
  User, 
  Scissors, 
  Share2, 
  Printer, 
  ArrowLeft,
  Camera,
  KeyRound,
  Sparkles,
  ShieldCheck
} from 'lucide-react';

interface BookingPassProps {
  booking: Booking;
  salon: Salon;
  onDone: () => void;
}

export const BookingPass: React.FC<BookingPassProps> = ({
  booking,
  salon,
  onDone,
}) => {
  const [activeBooking, setActiveBooking] = useState<Booking>(booking);
  const [showScanner, setShowScanner] = useState(false);
  const [deskCodeInput, setDeskCodeInput] = useState('');
  const [checkinMsg, setCheckinMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const customerPin = getCustomerCheckinPin(activeBooking.id, activeBooking.customer_phone);

  const handleDeskCheckIn = async (
    deskCode: string,
    method: 'in_app_scanner' | 'desk_code_pin'
  ) => {
    const res = await performReceptionCheckIn({
      salonId: salon.id,
      bookingId: activeBooking.id,
      phone: activeBooking.customer_phone,
      deskCode,
      method,
    });
    setShowScanner(false);
    setCheckinMsg({ ok: res.success, text: res.message });
    if (res.success && res.booking) {
      setActiveBooking(res.booking);
    }
  };
  const isVerifiedPaid =
    booking.payment_status === 'verified_paid' ||
    booking.payment_status === 'paid_full' ||
    booking.payment_status === 'advance_paid';
  // Format WhatsApp confirmation text
  const whatsappMessage = [
    `✨ *SALON APPOINTMENT CONFIRMATION* ✨`,
    `🏢 *Salon:* ${salon.name}`,
    `📌 *Booking Ref:* ${booking.id}`,
    `👤 *Client:* ${booking.customer_name}`,
    `📞 *WhatsApp:* +${salon.calling_code || '91'} ${booking.customer_phone.slice(-10)}`,
    `📅 *Date:* ${booking.booking_date}`,
    `⏰ *Time Slot:* ${booking.booking_time}`,
    `🪑 *Assigned Chair:* ${booking.chair_label || `Chair #${booking.chair_number}`}`,
    booking.staff_name ? `✂️ *Stylist:* ${booking.staff_name} (${booking.staff_tier || 'Stylist'})` : '✂️ *Stylist:* Any Available Expert',
    `💇 *Services:* ${booking.service_names.join(', ')}`,
    `💰 *Total Amount:* ${formatCurrency(booking.total_price, salon)}`,
    `📍 *Address:* ${salon.address}`,
    `\nHello! I have booked my appointment through your online portal. Looking forward to my visit!`,
  ].join('\n');

  const waLink = buildWhatsAppUrl(
    salon.branch_manager_whatsapp || salon.whatsapp_number,
    whatsappMessage,
    salon.calling_code || '91'
  );

  return (
    <div className="w-full max-w-md mx-auto my-2 animate-fadeIn">
      {/* Boarding Pass Container */}
      <div className="bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden relative">
        {/* Pass Top Header */}
        <div 
          className="p-6 text-white text-center relative"
          style={{
            background: `linear-gradient(135deg, ${salon.primary_color} 0%, #0f172a 100%)`
          }}
        >
          <div className="flex items-center justify-center gap-2.5 mb-2">
            <SalonMonogram
              salon={salon}
              sizeClass="w-10 h-10"
              logoHeightClass="h-10 w-auto max-w-[150px]"
              onDarkBg
            />
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/20 backdrop-blur-md border border-white/30">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            </div>
          </div>
          <h2 className="text-xl font-black tracking-tight">Appointment Confirmed!</h2>
          <p className="text-xs text-stone-200 mt-0.5">
            Your chair is reserved at {salon.name}
          </p>

          <div className="mt-3 inline-block px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-mono font-bold tracking-widest text-amber-300">
            {booking.id}
          </div>
        </div>

        {/* Perforated Divider */}
        <div className="relative flex items-center justify-between px-2 bg-stone-50">
          <div className="w-5 h-5 rounded-full bg-stone-900 -ml-4" />
          <div className="flex-1 border-b-2 border-dashed border-stone-300 mx-2" />
          <div className="w-5 h-5 rounded-full bg-stone-900 -mr-4" />
        </div>

        {/* Pass Details Body */}
        <div className="p-6 space-y-5 bg-stone-50/50">
          {/* Chair Highlight Card */}
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/90 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md">
                <Armchair className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
                  Reserved Station
                </span>
                <span className="text-xl font-black text-stone-900">
                  {booking.chair_label || `Chair #${booking.chair_number}`}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                Ready for Service
              </span>
            </div>
          </div>

          {/* Grid of Key Info */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-white border border-stone-200 shadow-2xs">
              <span className="text-stone-400 font-semibold flex items-center gap-1 mb-1">
                <Calendar className="w-3.5 h-3.5 text-stone-500" />
                Date
              </span>
              <p className="font-bold text-stone-900">{booking.booking_date}</p>
            </div>

            <div className="p-3 rounded-xl bg-white border border-stone-200 shadow-2xs">
              <span className="text-stone-400 font-semibold flex items-center gap-1 mb-1">
                <Clock className="w-3.5 h-3.5 text-stone-500" />
                Slot Time
              </span>
              <p className="font-bold text-stone-900">{booking.booking_time}</p>
            </div>

            <div className="p-3 rounded-xl bg-white border border-stone-200 shadow-2xs">
              <span className="text-stone-400 font-semibold flex items-center gap-1 mb-1">
                <User className="w-3.5 h-3.5 text-stone-500" />
                Client
              </span>
              <p className="font-bold text-stone-900 truncate">{booking.customer_name}</p>
              <p className="text-[10px] text-stone-500">{formatPhoneIndian(booking.customer_phone)}</p>
            </div>

            <div className="p-3 rounded-xl bg-white border border-stone-200 shadow-2xs">
              <span className="text-stone-400 font-semibold flex items-center gap-1 mb-1">
                <Scissors className="w-3.5 h-3.5 text-stone-500" />
                Stylist
              </span>
              <p className="font-bold text-stone-900 truncate">
                {booking.staff_name || 'Any Available'}
              </p>
              <p className="text-[10px] text-amber-700 font-semibold">
                {booking.staff_tier || 'Standard Tier'}
              </p>
            </div>
          </div>

          {/* Services List */}
          <div className="p-4 rounded-xl bg-white border border-stone-200 shadow-2xs">
            <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block mb-2">
              Booked Services ({booking.service_names.length})
            </span>
            <ul className="space-y-1.5 text-xs">
              {booking.service_names.map((name, i) => (
                <li key={i} className="flex items-center justify-between text-stone-800">
                  <span className="flex items-center gap-1.5 truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-stone-400" />
                    {name}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between text-sm">
              <span className="font-semibold text-stone-600">Total Payable</span>
              <span className="text-lg font-black text-stone-900">
                {formatCurrency(booking.total_price, salon)}
              </span>
            </div>
            <div className="mt-2 flex justify-end">
              {isVerifiedPaid ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  VERIFIED PAID (Pine Labs){booking.transaction_id ? ` • Txn: ${booking.transaction_id}` : ''}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                  <Clock className="w-3 h-3" />
                  Pay at Salon (Due at Desk)
                </span>
              )}
            </div>
          </div>

          {/* Owner-Controlled On-Time Arrival Bonus */}
          {salon.on_time_bonus_enabled && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block text-emerald-950">On-Time Arrival Bonus</span>
                <span>
                  Arrive on time for your slot to enjoy:{' '}
                  <strong>{salon.on_time_bonus_text || 'Complimentary 10-Min Scalp Massage'}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Inverted Reception QR Check-In & Dual 4-Digit Backup PINs */}
          <div className="p-3.5 rounded-2xl bg-stone-100 border border-stone-200 space-y-3">
            {activeBooking.status === 'in_chair' || activeBooking.arrival_verified ? (
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2.5 rounded-xl">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>ARRIVED • In Chair #{activeBooking.chair_number} (Timer Active)</span>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowScanner(true)}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>📷 Scan Reception QR at Salon</span>
                </button>

                <div className="pt-2 border-t border-stone-200/80 space-y-2">
                  <p className="text-[11px] font-bold text-stone-700 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Camera not scanning? Use 4-Digit Check-In PIN</span>
                  </p>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs">
                    <span className="text-stone-600 font-medium">Your Personal Check-In PIN:</span>
                    <span className="font-mono font-black text-base tracking-[0.2em] text-indigo-700">
                      {customerPin}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={deskCodeInput}
                      onChange={(e) => setDeskCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="Or enter 4-digit Desk Code"
                      className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-white border border-stone-300 text-xs font-mono font-bold text-stone-900"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeskCheckIn(deskCodeInput, 'desk_code_pin')}
                      className="min-h-[44px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex-shrink-0"
                    >
                      Check In
                    </button>
                  </div>
                </div>
              </>
            )}

            {checkinMsg && (
              <div
                className={`p-2.5 rounded-xl text-xs font-semibold border ${
                  checkinMsg.ok
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {checkinMsg.text}
              </div>
            )}
          </div>

          {/* 1-Tap Send Confirmation on WhatsApp Button */}
          {waLink ? (
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2.5 px-5 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold text-sm sm:text-base shadow-lg shadow-emerald-600/30 transition-all text-center"
            >
              <MessageCircle className="w-5 h-5 fill-white text-white" />
              <span>Send Confirmation on WhatsApp</span>
            </a>
          ) : (
            <div
              title="Branch WhatsApp not configured yet"
              className="w-full flex items-center justify-center gap-2.5 px-5 py-4 rounded-2xl bg-stone-200 text-stone-500 font-bold text-sm cursor-not-allowed text-center"
            >
              <MessageCircle className="w-5 h-5" />
              <span>Branch WhatsApp not configured yet</span>
            </div>
          )}

          <p className="text-center text-[11px] text-stone-400">
            Pre-fills full appointment slip to {salon.name}&apos;s verified number
          </p>
          <p className="text-center text-[10px] text-stone-400/90 font-medium pt-1">
            {salon.agency_attribution || 'Autopilot System by Bravik Labs'}
          </p>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-stone-100 border-t border-stone-200 flex items-center justify-between">
          <button
            onClick={onDone}
            className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 px-3 py-2 rounded-lg hover:bg-stone-200/60 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-stone-900 px-2.5 py-1.5 rounded-lg border border-stone-300 hover:bg-white transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Save / Print</span>
          </button>
        </div>
      </div>

      <ReceptionQRScannerModal
        isOpen={showScanner}
        onClose={() => setShowScanner(false)}
        salonName={salon.name}
        primaryColor={salon.primary_color}
        onQrScanned={({ deskCode, method }) => handleDeskCheckIn(deskCode, method)}
      />
    </div>
  );
};
