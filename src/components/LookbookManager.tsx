'use client';

import React, { useState, useRef } from 'react';
import { Salon, Service, LookbookItem } from '@/types';
import { Sparkles, Upload, Trash2, Plus, Image as ImageIcon, EyeOff } from 'lucide-react';

interface LookbookManagerProps {
  salon: Salon;
  services: Service[];
  onSaveLookbook: (
    lookbook: LookbookItem[],
    hideStock: boolean
  ) => Promise<void> | void;
}

async function compressLookbookPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 600;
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
          dataUrl = canvas.toDataURL('image/webp', 0.6);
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

export const LookbookManager: React.FC<LookbookManagerProps> = ({
  salon,
  services,
  onSaveLookbook,
}) => {
  const customLooks = salon.lookbook_json || [];
  const hideStock = Boolean(salon.hide_stock_lookbook);

  const [title, setTitle] = useState('');
  const [stylistName, setStylistName] = useState('');
  const [linkedServiceId, setLinkedServiceId] = useState(services[0]?.id || '');
  const [beforeUrl, setBeforeUrl] = useState('');
  const [afterUrl, setAfterUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const beforeRef = useRef<HTMLInputElement>(null);
  const afterRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (file: File, target: 'before' | 'after') => {
    if (!file.type.startsWith('image/')) return;
    const compressed = await compressLookbookPhoto(file);
    if (target === 'before') setBeforeUrl(compressed);
    else setAfterUrl(compressed);
  };

  const handleAddLook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || (!afterUrl && !beforeUrl)) return;
    setSaving(true);
    try {
      const linked = services.find((s) => s.id === linkedServiceId) || services[0];
      const newLook: LookbookItem = {
        id: `look-real-${Date.now()}`,
        title: title.trim(),
        category: linked?.category || 'Haircuts & Styling',
        before_image_url: beforeUrl || afterUrl,
        after_image_url: afterUrl || beforeUrl,
        stylist_name: stylistName.trim() || 'Senior Stylist',
        service_id: linked?.id,
        price_label: linked ? `${salon.currency_symbol || '₹'}${linked.price}` : 'Custom Quote',
      };
      const next = [newLook, ...customLooks.filter((l) => !l.id.startsWith('look-1') && !l.id.startsWith('look-2') && !l.id.startsWith('look-3') || customLooks.length > 0)];
      await onSaveLookbook(next, hideStock);
      setTitle('');
      setStylistName('');
      setBeforeUrl('');
      setAfterUrl('');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLook = async (id: string) => {
    const next = customLooks.filter((l) => l.id !== id);
    await onSaveLookbook(next, hideStock);
  };

  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-600" />
            <span>Before &amp; After Lookbook Photo Manager</span>
          </h4>
          <p className="text-[11px] text-slate-500">
            Upload real client transformations (compressed ≤ 45 KB) linked to your menu services.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={hideStock}
            onChange={(e) => onSaveLookbook(customLooks, e.target.checked)}
            className="rounded border-slate-300 text-indigo-600"
          />
          <EyeOff className="w-3.5 h-3.5 text-slate-500" />
          <span>Show Only Real Uploaded Looks (Hide Stock Placeholders)</span>
        </label>
      </div>

      {/* Add Real Look Form */}
      <form onSubmit={handleAddLook} className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Look Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Balayage & Gloss Transformation"
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Stylist Name
            </label>
            <input
              type="text"
              value={stylistName}
              onChange={(e) => setStylistName(e.target.value)}
              placeholder="e.g. Vikram Joshi"
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Linked Menu Service
            </label>
            <select
              value={linkedServiceId}
              onChange={(e) => setLinkedServiceId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
            >
              {services.map((srv) => (
                <option key={srv.id} value={srv.id}>
                  {srv.name} ({salon.currency_symbol || '₹'}{srv.price})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {beforeUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={beforeUrl} alt="Before" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-slate-200 flex items-center justify-center text-slate-500">
                  <ImageIcon className="w-4 h-4" />
                </div>
              )}
              <div className="text-[11px] truncate">
                <div className="font-bold text-slate-800">Before Photo</div>
                <div className="text-slate-500">{beforeUrl ? 'Compressed Ready' : 'Optional'}</div>
              </div>
            </div>
            <input
              ref={beforeRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUpload(f, 'before');
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => beforeRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[11px] font-semibold flex items-center gap-1"
            >
              <Upload className="w-3 h-3" />
              <span>Upload</span>
            </button>
          </div>

          <div className="p-2.5 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {afterUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={afterUrl} alt="After" className="w-10 h-10 rounded-lg object-cover border border-indigo-200" />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
                  <ImageIcon className="w-4 h-4" />
                </div>
              )}
              <div className="text-[11px] truncate">
                <div className="font-bold text-slate-800">After / Transformation *</div>
                <div className="text-slate-500">{afterUrl ? 'Compressed Ready' : 'Required'}</div>
              </div>
            </div>
            <input
              ref={afterRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUpload(f, 'after');
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => afterRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center gap-1"
            >
              <Upload className="w-3 h-3" />
              <span>Upload</span>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || !title.trim() || (!afterUrl && !beforeUrl)}
          className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving Look...' : 'Add Transformation to Lookbook'}</span>
        </button>
      </form>

      {/* Current Looks List */}
      {customLooks.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {customLooks.map((l) => (
            <div
              key={l.id}
              className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={l.after_image_url}
                  alt={l.title}
                  className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-slate-200"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-slate-900 truncate">{l.title}</div>
                  <div className="text-[10px] text-slate-500 truncate">{l.stylist_name} • {l.price_label}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteLook(l.id)}
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                title="Remove Look"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
