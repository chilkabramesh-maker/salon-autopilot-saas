'use client';

import React, { useEffect, useState } from 'react';
import { Booking, Salon } from '@/types';
import { QRCodeSVG } from 'qrcode.react';
import { X, Armchair, Calendar, Clock, Sparkles, ShieldCheck } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface ChairPassQRModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking | null;
  salon: Salon;
}

export const ChairPassQRModal: React.FC<ChairPassQRModalProps> = ({
  isOpen,
  onClose,
  booking,
  salon,
}) => {
  const [origin, setOrigin] = useState('https://salon-autopilot-saas.vercel.app');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !booking) return null;

  const qrPayloadUrl = `${origin}/?salon=${encodeURIComponent(salon.slug)}&chair=${booking.chair_number}&bookingId=${encodeURIComponent(booking.id)}`;
  const isVerifiedPaid = booking.payment_status === 'verified_paid' || booking.payment_status === 'paid_full' || booking.payment_status === 'advance_paid';

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-x-hidden">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden">
        <div
          className="px-5 py-4 text-white flex items-center justify-between"
          style={{ background: `linear-gradient(135deg, ${salon.primary_color} 0%, #0f172a 100%)` }}
        >
          <div>
            <span className="text-[10px] uppercase tracking-widest font-bold text-amber-300 block">
              Digital Chair Pass QR
            </span>
            <h3 className="font-bold text-base truncate">{salon.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR Modal"
            className="min-w-[44px] min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-center">
          <div className="inline-flex p-4 rounded-2xl bg-white border-2 border-stone-900 shadow-sm">
            <QRCodeSVG value={qrPayloadUrl} size={200} level="M" includeMargin={false} />
          </div>

          <div className="space-y-1">
            <div className="text-xs font-mono font-bold text-stone-900 bg-stone-100 inline-block px-3 py-1 rounded-full">
              {booking.id}
            </div>
            <p className="text-xs text-stone-600">
              Scan at reception or Chair #{booking.chair_number} mirror to start service timer
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-left text-xs">
            <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
              <span className="text-[10px] text-stone-500 flex items-center gap-1">
                <Armchair className="w-3 h-3 text-amber-600" /> Chair
              </span>
              <span className="font-bold text-stone-900">
                {booking.chair_label || `Chair #${booking.chair_number}`}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
              <span className="text-[10px] text-stone-500 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-stone-500" /> Slot
              </span>
              <span className="font-bold text-stone-900">
                {booking.booking_date} • {booking.booking_time}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs">
            <span className="font-semibold text-stone-600">
              {formatCurrency(booking.total_price, salon)}
            </span>
            {isVerifiedPaid ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                <ShieldCheck className="w-3 h-3" />
                VERIFIED PAID{booking.transaction_id ? ` • ${booking.transaction_id}` : ''}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                <Clock className="w-3 h-3" />
                Pay at Salon (Due at Desk)
              </span>
            )}
          </div>

          {salon.on_time_bonus_enabled && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs text-left flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>
                Arrive on time for your slot to enjoy:{' '}
                <strong>{salon.on_time_bonus_text || 'Complimentary 10-Min Scalp Massage'}</strong>
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
