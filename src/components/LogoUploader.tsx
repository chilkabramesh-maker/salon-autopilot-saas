'use client';

import React, { useState, useRef } from 'react';
import { Salon } from '@/types';
import { Upload, Trash2, Link as LinkIcon, Clipboard, CheckCircle2, Image as ImageIcon } from 'lucide-react';

interface LogoUploaderProps {
  logoUrl: string;
  salonName: string;
  primaryColor: string;
  blendWhite?: boolean;
  onToggleBlendWhite?: (val: boolean) => void;
  onChange: (newLogoUrl: string) => void;
  compact?: boolean;
}

/**
 * Optimizes raster image files via HTML5 Canvas preserving natural aspect ratio
 * (maxHeight: 200px, maxWidth: 200px) ensuring lightweight storage (under ~25-30 KB)
 * to eliminate localStorage QuotaExceededError and keep mobile load times instant.
 */
async function optimizeImageToDataUrl(file: File): Promise<string> {
  if (file.type === 'image/svg+xml') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxHeight = 200;
        const maxWidth = 200;
        let width = img.width;
        let height = img.height;

        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        // Auto-trim empty white/transparent margins on upload
        const rawCanvas = document.createElement('canvas');
        rawCanvas.width = img.width;
        rawCanvas.height = img.height;
        const rawCtx = rawCanvas.getContext('2d');
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (rawCtx) {
          rawCtx.drawImage(img, 0, 0);
          try {
            const imgData = rawCtx.getImageData(0, 0, img.width, img.height).data;
            let minX = img.width, minY = img.height, maxX = 0, maxY = 0;
            for (let y = 0; y < img.height; y++) {
              for (let x = 0; x < img.width; x++) {
                const idx = (y * img.width + x) * 4;
                const r = imgData[idx], g = imgData[idx + 1], b = imgData[idx + 2], a = imgData[idx + 3];
                const isNearWhite = r > 246 && g > 246 && b > 246;
                if (a > 12 && !isNearWhite) {
                  if (x < minX) minX = x;
                  if (x > maxX) maxX = x;
                  if (y < minY) minY = y;
                  if (y > maxY) maxY = y;
                }
              }
            }
            if (maxX > minX && maxY > minY) {
              const pad = 4;
              sx = Math.max(0, minX - pad);
              sy = Math.max(0, minY - pad);
              sw = Math.min(img.width - sx, maxX - minX + 1 + pad * 2);
              sh = Math.min(img.height - sy, maxY - minY + 1 + pad * 2);
              width = sw;
              height = sh;
              if (height > maxHeight) {
                width = Math.round((width * maxHeight) / height);
                height = maxHeight;
              }
              if (width > maxWidth) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
              }
            }
          } catch {
            // ignore tainted canvas errors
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
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/webp', 0.82);
        if (dataUrl.length > 32000) {
          dataUrl = canvas.toDataURL('image/webp', 0.65);
        }
        if (dataUrl.length > 32000) {
          const scaleCanvas = document.createElement('canvas');
          scaleCanvas.width = Math.round(width * 0.75);
          scaleCanvas.height = Math.round(height * 0.75);
          const sCtx = scaleCanvas.getContext('2d');
          if (sCtx) {
            sCtx.drawImage(canvas, 0, 0, scaleCanvas.width, scaleCanvas.height);
            dataUrl = scaleCanvas.toDataURL('image/webp', 0.65);
          }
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

export const SalonMonogram: React.FC<{
  salon: Pick<Salon, 'name' | 'logo_url' | 'primary_color' | 'logo_blend_white'>;
  sizeClass?: string;
  logoHeightClass?: string;
  textClass?: string;
  onDarkBg?: boolean;
}> = ({
  salon,
  sizeClass = 'w-10 h-10',
  logoHeightClass = 'h-11 sm:h-12 w-auto max-w-[180px]',
  textClass = 'text-sm',
  onDarkBg = false,
}) => {
  const [logoError, setLogoError] = React.useState(false);

  React.useEffect(() => {
    setLogoError(false);
  }, [salon.logo_url]);

  const initials =
    salon.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'SL';

  if (salon.logo_url && !logoError) {
    const shouldBlend = !onDarkBg && salon.logo_blend_white !== false;
    return (
      <div className="flex items-center flex-shrink-0 py-0.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={salon.logo_url}
          alt={salon.name}
          onError={() => setLogoError(true)}
          className={`${logoHeightClass} object-contain ${
            shouldBlend ? 'mix-blend-multiply dark:mix-blend-normal dark:bg-white/95 dark:p-1 dark:rounded-lg' : 'rounded-lg'
          }`}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl flex items-center justify-center text-white font-bold shadow-sm flex-shrink-0`}
      style={{ backgroundColor: salon.primary_color }}
    >
      <span className={`${textClass} font-serif tracking-wider`}>{initials}</span>
    </div>
  );
};

export const LogoUploader: React.FC<LogoUploaderProps> = ({
  logoUrl,
  salonName,
  primaryColor,
  blendWhite = true,
  onToggleBlendWhite,
  onChange,
  compact = false,
}) => {
  const [dragging, setDragging] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    try {
      const optimized = await optimizeImageToDataUrl(file);
      onChange(optimized);
      setStatusMsg('Logo optimized & applied!');
      setTimeout(() => setStatusMsg(''), 2500);
    } catch {
      setStatusMsg('Could not process image.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            processFile(file);
            return;
          }
        }
      }
    }
    const text = e.clipboardData?.getData('text/plain')?.trim();
    if (
      text &&
      (text.startsWith('http://') || text.startsWith('https://') || text.startsWith('data:image/'))
    ) {
      e.preventDefault();
      onChange(text);
      setStatusMsg('Pasted logo URL applied!');
      setTimeout(() => setStatusMsg(''), 2500);
    }
  };

  const handleApplyUrl = () => {
    if (!urlInput.trim()) return;
    onChange(urlInput.trim());
    setUrlInput('');
    setStatusMsg('Logo URL applied!');
    setTimeout(() => setStatusMsg(''), 2500);
  };

  return (
    <div className="space-y-3">
      <div
        tabIndex={0}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onPaste={handlePaste}
        className={`rounded-2xl border-2 border-dashed transition-all p-4 flex flex-col sm:flex-row items-center gap-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
          dragging
            ? 'border-indigo-500 bg-indigo-50/50'
            : 'border-slate-300 bg-white hover:border-slate-400'
        }`}
      >
        <div className="px-2 py-1 flex items-center justify-center min-w-[64px]">
          <SalonMonogram
            salon={{
              name: salonName || 'Salon',
              logo_url: logoUrl,
              primary_color: primaryColor,
              logo_blend_white: blendWhite,
            }}
            sizeClass={compact ? 'w-14 h-14' : 'w-16 h-16'}
            logoHeightClass="h-14 w-auto max-w-[170px]"
            textClass="text-lg"
          />
        </div>

        <div className="flex-1 text-center sm:text-left space-y-1">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
              Salon Brand Logo (Max 480×220px)
            </span>
            {statusMsg && (
              <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {statusMsg}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-600">
            Drag &amp; drop, upload PNG/JPG/WebP/SVG, or press{' '}
            <kbd className="px-1 py-0.5 bg-slate-100 border border-slate-300 rounded text-[10px] font-mono">
              Ctrl+V
            </kbd>{' '}
            to paste!
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.svg,image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) processFile(file);
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload File</span>
            </button>

            <span className="text-[11px] text-slate-500 flex items-center gap-1">
              <Clipboard className="w-3 h-3" />
              Paste ready
            </span>

            {onToggleBlendWhite && (
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer ml-1">
                <input
                  type="checkbox"
                  checked={blendWhite}
                  onChange={(e) => onToggleBlendWhite(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Auto-Blend White Background</span>
              </label>
            )}

            {logoUrl && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Logo</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Paste Image URL Input */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleApplyUrl())}
            placeholder="Or paste logo image URL (https://...)"
            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <button
          type="button"
          onClick={handleApplyUrl}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold"
        >
          Apply URL
        </button>
      </div>
    </div>
  );
};
