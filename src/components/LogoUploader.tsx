'use client';

import React, { useState, useRef } from 'react';
import { Salon } from '@/types';
import { processTransparentLogo } from '@/utils/logoProcessor';
import { Upload, Trash2, Link as LinkIcon, Clipboard, CheckCircle2, Image as ImageIcon } from 'lucide-react';

interface LogoUploaderProps {
  logoUrl: string;
  salonName: string;
  primaryColor: string;
  blendWhite?: boolean;
  onToggleBlendWhite?: (val: boolean) => void;
  onChange: (newLogoUrl: string, meta?: { pwaIconUrl?: string; isDarkInk?: boolean }) => void;
  compact?: boolean;
}

export const IntegratedSalonLogo: React.FC<{
  salon: Pick<Salon, 'name' | 'logo_url' | 'primary_color' | 'logo_blend_white'> & {
    logo_is_dark_ink?: boolean;
  };
  sizeClass?: string;
  logoHeightClass?: string;
  textClass?: string;
  onDarkBg?: boolean;
}> = ({
  salon,
  sizeClass = 'w-10 h-10',
  logoHeightClass = 'h-10 sm:h-11 w-auto max-w-[180px]',
  textClass = 'text-sm',
  onDarkBg = false,
}) => {
  const [logoError, setLogoError] = React.useState(false);
  const [processedSrc, setProcessedSrc] = React.useState<string | null>(null);
  const [darkFilterStyle, setDarkFilterStyle] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    setLogoError(false);
    setProcessedSrc(null);
    setDarkFilterStyle(undefined);

    const src = salon.logo_url;
    if (!src || typeof window === 'undefined') return;

    let cancelled = false;
    const corsFallbackFilter =
      'drop-shadow(0 0 1px rgba(255, 255, 255, 0.65)) drop-shadow(0 2px 8px rgba(255, 255, 255, 0.2))';

    const img = new Image();
    const isInline = src.startsWith('data:') || src.startsWith('blob:');
    if (!isInline) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      if (cancelled) return;
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      if (!natW || !natH) return;

      const maxDim = 512;
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      const w = Math.max(1, Math.round(natW * scale));
      const h = Math.max(1, Math.round(natH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(img, 0, 0, w, h);

      try {
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        const isOpaqueWhite = (idx: number) =>
          data[idx + 3] > 240 && data[idx] > 235 && data[idx + 1] > 235 && data[idx + 2] > 235;
        const isNearWhite = (idx: number) =>
          data[idx + 3] > 200 && data[idx] > 230 && data[idx + 1] > 230 && data[idx + 2] > 230;

        // Step A: Inspect outer edge/corner pixels; strip contiguous opaque white box if present
        let edgeTotal = 0;
        let edgeWhite = 0;
        const seedQueue: number[] = [];
        const visited = new Uint8Array(w * h);

        const trySeed = (x: number, y: number) => {
          const p = y * w + x;
          const idx = p * 4;
          edgeTotal++;
          if (isOpaqueWhite(idx)) {
            edgeWhite++;
            if (!visited[p]) {
              visited[p] = 1;
              seedQueue.push(p);
            }
          }
        };

        for (let x = 0; x < w; x++) {
          trySeed(x, 0);
          if (h > 1) trySeed(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
          trySeed(0, y);
          if (w > 1) trySeed(w - 1, y);
        }

        let strippedAny = false;
        if (edgeTotal > 0 && edgeWhite / edgeTotal >= 0.55 && seedQueue.length > 0) {
          let head = 0;
          while (head < seedQueue.length) {
            const p = seedQueue[head++];
            const idx = p * 4;
            data[idx + 3] = 0;
            strippedAny = true;

            const x = p % w;
            const y = (p - x) / w;
            if (x > 0) {
              const np = p - 1;
              if (!visited[np] && isNearWhite(np * 4)) {
                visited[np] = 1;
                seedQueue.push(np);
              }
            }
            if (x + 1 < w) {
              const np = p + 1;
              if (!visited[np] && isNearWhite(np * 4)) {
                visited[np] = 1;
                seedQueue.push(np);
              }
            }
            if (y > 0) {
              const np = p - w;
              if (!visited[np] && isNearWhite(np * 4)) {
                visited[np] = 1;
                seedQueue.push(np);
              }
            }
            if (y + 1 < h) {
              const np = p + w;
              if (!visited[np] && isNearWhite(np * 4)) {
                visited[np] = 1;
                seedQueue.push(np);
              }
            }
          }
        }

        if (strippedAny) {
          ctx.putImageData(imageData, 0, 0);
          setProcessedSrc(canvas.toDataURL('image/png'));
        }

        // Step B: Measure average perceived luminance across remaining visible pixels (alpha > 40)
        let totalLuminance = 0;
        let visibleCount = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] > 40) {
            totalLuminance += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            visibleCount++;
          }
        }

        if (onDarkBg) {
          const avgL = visibleCount > 0 ? totalLuminance / visibleCount : 128;
          if (avgL < 115) {
            setDarkFilterStyle('invert(1) hue-rotate(180deg) brightness(1.1) contrast(1.06)');
          } else if (avgL < 165) {
            setDarkFilterStyle('brightness(1.35) contrast(1.1) drop-shadow(0 0 10px rgba(255, 255, 255, 0.22))');
          } else {
            setDarkFilterStyle('drop-shadow(0 2px 8px rgba(0, 0, 0, 0.55))');
          }
        }
      } catch {
        // CORS tainted canvas fallback
        if (!cancelled && onDarkBg) {
          setDarkFilterStyle(corsFallbackFilter);
        }
      }
    };

    img.onerror = () => {
      if (!cancelled && onDarkBg && !isInline) {
        setDarkFilterStyle(corsFallbackFilter);
      }
    };

    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [salon.logo_url, onDarkBg]);

  const initials =
    salon.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'SL';

  if (salon.logo_url && !logoError) {
    const shouldBlend = !onDarkBg && !processedSrc && salon.logo_blend_white !== false;
    return (
      <div className="inline-flex items-center flex-shrink-0 bg-transparent border-0 p-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={processedSrc || salon.logo_url}
          alt={salon.name}
          onError={() => setLogoError(true)}
          style={onDarkBg && darkFilterStyle ? { filter: darkFilterStyle } : undefined}
          className={`${logoHeightClass} object-contain bg-transparent border-0 shadow-none transition-[filter] duration-200 ${
            onDarkBg ? 'print:[filter:none]' : ''
          } ${shouldBlend ? 'mix-blend-multiply dark:brightness-0 dark:invert' : ''}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl flex items-center justify-center text-white font-bold flex-shrink-0`}
      style={{ backgroundColor: salon.primary_color }}
    >
      <span className={`${textClass} font-serif tracking-wider`}>{initials}</span>
    </div>
  );
};

export const SalonMonogram = IntegratedSalonLogo;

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
      const processed = await processTransparentLogo(file);
      onChange(processed.dataUrl, {
        pwaIconUrl: processed.pwaIconDataUrl,
        isDarkInk: processed.isDarkInk,
      });
      setStatusMsg('Background removed & logo integrated!');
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
        <div className="flex items-center gap-2.5 flex-shrink-0">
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
          <div className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-slate-800 flex flex-col items-center justify-center min-w-[96px] gap-1">
            <SalonMonogram
              salon={{
                name: salonName || 'Salon',
                logo_url: logoUrl,
                primary_color: primaryColor,
                logo_blend_white: blendWhite,
              }}
              sizeClass={compact ? 'w-10 h-10' : 'w-12 h-12'}
              logoHeightClass="h-10 w-auto max-w-[140px]"
              textClass="text-sm"
              onDarkBg
            />
            <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
              Dark Header
            </span>
          </div>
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
