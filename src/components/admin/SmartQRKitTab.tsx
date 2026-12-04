'use client';

import React, { useEffect, useState } from 'react';
import { Salon } from '@/types';
import { QRCodeSVG } from 'qrcode.react';
import { SalonMonogram } from '@/components/LogoUploader';
import { motion } from 'framer-motion';
import { QrCode, Printer, ExternalLink, Armchair, UserCheck, Crown, KeyRound } from 'lucide-react';
import { getDailyDeskCode, getISTDateString } from '@/lib/utils';

interface SmartQRKitTabProps {
  salon: Salon;
}

export const SmartQRKitTab: React.FC<SmartQRKitTabProps> = ({ salon }) => {
  const [origin, setOrigin] = useState('https://salonos.app');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  const normalChairs = salon.normal_chairs_count ?? salon.total_chairs ?? 5;
  const vipChairs = salon.vip_chairs_count ?? 0;
  const vipLabel = salon.vip_chair_label || 'VIP Chair';
  const todayIST = getISTDateString();
  const dailyDeskCode = getDailyDeskCode(salon.id, todayIST);
  const receptionQrUrl = `${origin}/?salon=${encodeURIComponent(salon.slug)}&branch=${encodeURIComponent(salon.id)}&view=my-bookings&checkin=reception&desk_code=${dailyDeskCode}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
            <QrCode className="w-5 h-5 text-indigo-600" />
            <span>Smart QR Code Kit (Mirror &amp; Walk-In)</span>
          </h2>
          <p className="text-xs text-slate-600">
            Zero external APIs • Print-ready SVG QR cards for every chair mirror and reception desk
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Printer className="w-4 h-4" />
          <span>Print All QR Cards</span>
        </button>
      </div>

      {/* Reception Walk-In Queue QR Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-6"
      >
        <div className="space-y-2 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2.5">
            <SalonMonogram
              salon={salon}
              sizeClass="w-9 h-9"
              logoHeightClass="h-10 w-auto max-w-[150px]"
            />
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold border border-emerald-200">
              <UserCheck className="w-3.5 h-3.5" />
              Reception Desk Standee
            </span>
          </div>
          <h3 className="text-xl font-bold text-slate-900">Reception Desk Check-In QR (Google Lens &amp; In-App)</h3>
          <p className="text-xs text-slate-600 max-w-md">
            Place this single standee at reception. Customers scan with Google Lens, phone camera, or the in-app scanner in <strong>My Bookings</strong> to start their chair timer (1-time verified).
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2 print:hidden">
            <a
              href={receptionQrUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <span>Preview Google Lens Check-In</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col items-center text-center">
          <QRCodeSVG
            value={receptionQrUrl}
            size={140}
            fgColor="#0f172a"
            bgColor="#f8fafc"
            level="M"
          />
          <span className="text-[10px] font-bold text-slate-900 mt-2 tracking-wide uppercase">
            Scan at Reception Desk
          </span>
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-white border border-slate-300 shadow-xs">
            <span className="text-[10px] text-slate-500 font-semibold uppercase block">
              Daily Desk Code ({todayIST})
            </span>
            <span className="text-lg font-black font-mono tracking-[0.25em] text-indigo-700 flex items-center justify-center gap-1">
              <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
              {dailyDeskCode}
            </span>
          </div>
        </div>
      </motion.div>

      {/* Chair Mirror QR Cards */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
          Chair Mirror QR Stickers ({normalChairs} Normal{vipChairs > 0 ? ` + ${vipChairs} ${vipLabel}` : ''})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: normalChairs }).map((_, idx) => {
            const chairNum = idx + 1;
            const chairUrl = `${origin}/?salon=${salon.slug}&chair=${chairNum}`;

            return (
              <motion.div
                key={chairNum}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col items-center text-center break-inside-avoid"
              >
                <div className="w-full flex items-center justify-between mb-3">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-900 text-xs font-bold border border-slate-200 flex items-center gap-1">
                    <Armchair className="w-3.5 h-3.5 text-indigo-600" />
                    Chair #{chairNum}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">Mirror Card</span>
                </div>

                <div className="p-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 mb-3">
                  <QRCodeSVG
                    value={chairUrl}
                    size={136}
                    fgColor={salon.primary_color}
                    bgColor="#f8fafc"
                    level="M"
                  />
                </div>

                <div className="flex items-center justify-center gap-2 mb-1">
                  <SalonMonogram
                    salon={salon}
                    sizeClass="w-7 h-7"
                    logoHeightClass="h-9 w-auto max-w-[130px]"
                    textClass="text-[10px]"
                  />
                  {!salon.logo_url && <h4 className="font-bold text-sm text-slate-900">{salon.name}</h4>}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5 mb-3">
                  Scan for Live Timer, 5-Visit Loyalty &amp; 1-Tap Add-Ons
                </p>

                <a
                  href={chairUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 print:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <span>Test Chair #{chairNum} Mirror</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </motion.div>
            );
          })}

          {Array.from({ length: vipChairs }).map((_, idx) => {
            const vipNum = idx + 1;
            const vipUrl = `${origin}/?salon=${salon.slug}&chair=vip-${vipNum}`;

            return (
              <motion.div
                key={`vip-${vipNum}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-5 rounded-2xl bg-amber-50/30 border-2 border-amber-400 shadow-sm flex flex-col items-center text-center break-inside-avoid"
              >
                <div className="w-full flex items-center justify-between mb-3">
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold border border-amber-300 flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-amber-600" />
                    {vipLabel} #{vipNum}
                  </span>
                  <span className="text-[11px] font-bold text-amber-700">VIP Suite QR</span>
                </div>

                <div className="p-3 rounded-2xl border border-dashed border-amber-300 bg-white mb-3">
                  <QRCodeSVG
                    value={vipUrl}
                    size={136}
                    fgColor="#b45309"
                    bgColor="#ffffff"
                    level="M"
                  />
                </div>

                <div className="flex items-center justify-center gap-2 mb-1">
                  <SalonMonogram
                    salon={salon}
                    sizeClass="w-7 h-7"
                    logoHeightClass="h-9 w-auto max-w-[130px]"
                    textClass="text-[10px]"
                  />
                  {!salon.logo_url && <h4 className="font-bold text-sm text-slate-900">{salon.name}</h4>}
                </div>
                <p className="text-[11px] text-amber-900/80 mt-0.5 mb-3">
                  VIP Suite Concierge • Priority Timer &amp; Loyalty
                </p>

                <a
                  href={vipUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 print:hidden"
                >
                  <span>Test {vipLabel} #{vipNum} Mirror</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
