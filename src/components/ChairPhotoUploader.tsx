'use client';

import React, { useRef } from 'react';
import { Armchair, Crown, Upload, Trash2 } from 'lucide-react';

interface ChairPhotoUploaderProps {
  normalChairUrl?: string;
  vipChairUrl?: string;
  vipLabel?: string;
  onChangeNormal: (url: string) => void;
  onChangeVip: (url: string) => void;
}

async function compressChairPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 500;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(e.target?.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/webp', 0.8);
        if (dataUrl.length > 45000) {
          dataUrl = canvas.toDataURL('image/webp', 0.62);
        }
        if (dataUrl.length > 45000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        }
        resolve(dataUrl);
      };
      img.onerror = reject;
      img.src = String(e.target?.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const ChairPhotoUploader: React.FC<ChairPhotoUploaderProps> = ({
  normalChairUrl = '',
  vipChairUrl = '',
  vipLabel = 'VIP Chair / Private Suite',
  onChangeNormal,
  onChangeVip,
}) => {
  const normalRef = useRef<HTMLInputElement>(null);
  const vipRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File, slot: 'normal' | 'vip') => {
    if (!file.type.startsWith('image/')) return;
    const compressed = await compressChairPhoto(file);
    if (slot === 'normal') onChangeNormal(compressed);
    else onChangeVip(compressed);
  };

  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
      <div>
        <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
          <Armchair className="w-4 h-4 text-indigo-600" />
          <span>Custom Chair Designs (Live Home Screen UI)</span>
        </h4>
        <p className="text-[11px] text-slate-500">
          Upload actual salon chair &amp; VIP suite photos (≤ 45 KB) to render live on the home screen &amp; chair picker.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Normal Styling Chair */}
        <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {normalChairUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={normalChairUrl}
                alt="Normal Styling Chair"
                className="w-12 h-12 rounded-xl object-cover border border-slate-200 flex-shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 flex-shrink-0">
                <Armchair className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">Normal Styling Chair Photo</div>
              <div className="text-[10px] text-slate-500">
                {normalChairUrl ? 'Custom Photo Active' : 'Vector Card Fallback'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <input
              ref={normalRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f, 'normal');
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => normalRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center gap-1"
            >
              <Upload className="w-3 h-3" />
              <span>Upload</span>
            </button>
            {normalChairUrl && (
              <button
                type="button"
                onClick={() => onChangeNormal('')}
                className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                title="Remove Normal Chair Photo"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* VIP Chair / Private Suite */}
        <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {vipChairUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={vipChairUrl}
                alt="VIP Chair"
                className="w-12 h-12 rounded-xl object-cover border border-amber-300 flex-shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700 flex-shrink-0">
                <Crown className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold text-amber-950 truncate">{vipLabel} Photo</div>
              <div className="text-[10px] text-amber-700">
                {vipChairUrl ? 'Custom VIP Photo Active' : 'VIP Crown Fallback'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <input
              ref={vipRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f, 'vip');
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => vipRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold flex items-center gap-1"
            >
              <Upload className="w-3 h-3" />
              <span>Upload</span>
            </button>
            {vipChairUrl && (
              <button
                type="button"
                onClick={() => onChangeVip('')}
                className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                title="Remove VIP Chair Photo"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
