'use client';

import React, { useState } from 'react';
import jsQR from 'jsqr';
import { QrCode, Upload, CheckCircle2, AlertCircle } from 'lucide-react';

interface UpiConfigPanelProps {
  upiId?: string;
  upiPayeeName?: string;
  defaultPayeeName?: string;
  onChange: (updates: { upi_id?: string; upi_payee_name?: string }) => void;
}

export const UpiConfigPanel: React.FC<UpiConfigPanelProps> = ({
  upiId = '',
  upiPayeeName = '',
  defaultPayeeName = '',
  onChange,
}) => {
  const [scanMsg, setScanMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleQrFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanMsg(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setScanMsg({ ok: false, text: 'Could not read image canvas.' });
            return;
          }
          ctx.drawImage(img, 0, 0);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, canvas.width, canvas.height);
          if (!code?.data) {
            setScanMsg({ ok: false, text: 'No QR code detected in this image. Enter UPI ID manually.' });
            return;
          }
          const raw = code.data.trim();
          if (!raw.toLowerCase().startsWith('upi://pay')) {
            setScanMsg({ ok: false, text: 'QR is not a standard upi://pay Bank QR. Enter UPI ID manually.' });
            return;
          }
          const url = new URL(raw);
          const pa = url.searchParams.get('pa') || '';
          const pn = url.searchParams.get('pn') || upiPayeeName || defaultPayeeName;
          if (!pa) {
            setScanMsg({ ok: false, text: 'UPI ID (pa) missing in QR payload.' });
            return;
          }
          onChange({ upi_id: pa, upi_payee_name: pn });
          setScanMsg({ ok: true, text: `Extracted UPI ID: ${pa}` });
        } catch {
          setScanMsg({ ok: false, text: 'Failed to parse Bank QR image.' });
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
            <QrCode className="w-4 h-4 text-emerald-600" />
            <span>Direct Counter UPI QR Setup (Amount-Locked Dynamic QR)</span>
          </h4>
          <p className="text-[11px] text-emerald-800/80">
            Enter the salon owner&apos;s UPI ID or upload their Bank QR image to auto-extract it.
          </p>
        </div>
        <label className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Bank QR</span>
          <input type="file" accept="image/*" onChange={handleQrFileUpload} className="hidden" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Owner UPI ID (pa)
          </label>
          <input
            type="text"
            value={upiId}
            onChange={(e) => onChange({ upi_id: e.target.value.trim(), upi_payee_name: upiPayeeName })}
            placeholder="e.g. salon@okaxis"
            className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-mono font-bold text-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Payee Name (pn)
          </label>
          <input
            type="text"
            value={upiPayeeName}
            onChange={(e) => onChange({ upi_id: upiId, upi_payee_name: e.target.value })}
            placeholder={defaultPayeeName || 'e.g. Aura Unisex Salon'}
            className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900"
          />
        </div>
      </div>

      {scanMsg && (
        <div
          className={`p-2 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 ${
            scanMsg.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-800'
          }`}
        >
          {scanMsg.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
          <span>{scanMsg.text}</span>
        </div>
      )}
    </div>
  );
};
