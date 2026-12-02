'use client';

import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { Service, ProductInventory, ServiceCategory } from '@/types';
import { NICHE_STARTER_PACKS, NicheStarterPack } from '@/lib/palettes';
import {
  FileSpreadsheet,
  Download,
  Upload,
  ClipboardPaste,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface BulkImporterPanelProps {
  onApplyImport: (
    services: Omit<Service, 'id' | 'salon_id'>[],
    inventory: Omit<ProductInventory, 'id' | 'salon_id'>[],
    replaceExisting: boolean,
    starterPaletteId?: string
  ) => Promise<void> | void;
  title?: string;
}

const VALID_CATEGORIES: ServiceCategory[] = [
  'Haircuts & Styling',
  'Facials & Skin',
  'Hair Spa & Keratin',
  'Bridal & Grooming',
  'Massage',
];

function normalizeCategory(raw?: string): ServiceCategory {
  if (!raw) return 'Haircuts & Styling';
  const lower = raw.toLowerCase();
  if (lower.includes('facial') || lower.includes('skin') || lower.includes('laser')) return 'Facials & Skin';
  if (lower.includes('spa') || lower.includes('keratin') || lower.includes('color')) return 'Hair Spa & Keratin';
  if (lower.includes('bridal') || lower.includes('groom') || lower.includes('makeup')) return 'Bridal & Grooming';
  if (lower.includes('massage') || lower.includes('reflex')) return 'Massage';
  const exact = VALID_CATEGORIES.find((c) => c.toLowerCase() === lower);
  return exact || 'Haircuts & Styling';
}

export const BulkImporterPanel: React.FC<BulkImporterPanelProps> = ({
  onApplyImport,
  title = 'Bulk Services & Stock Sheet Importer (.xlsx / .csv / Paste)',
}) => {
  const [previewServices, setPreviewServices] = useState<Omit<Service, 'id' | 'salon_id'>[]>([]);
  const [previewStock, setPreviewStock] = useState<Omit<ProductInventory, 'id' | 'salon_id'>[]>([]);
  const [pasteText, setPasteText] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDownloadSampleXlsx = () => {
    const wb = XLSX.utils.book_new();
    const servicesRows = [
      {
        'Service Name': 'Signature Precision Haircut',
        Category: 'Haircuts & Styling',
        Price: 799,
        Duration_Mins: 45,
        Popular: 'Yes',
        Linked_Stock_Item: 'Brazilian Keratin Protein',
        Units_Deducted: 1,
      },
      {
        'Service Name': '7-Step Glass Skin Hydra Facial',
        Category: 'Facials & Skin',
        Price: 2199,
        Duration_Mins: 60,
        Popular: 'Yes',
        Linked_Stock_Item: 'Hyaluronic Hydra Serum',
        Units_Deducted: 1,
      },
    ];
    const stockRows = [
      {
        Item_Name: 'Brazilian Keratin Protein',
        Brand: 'GK Hair',
        Opening_Qty: 20,
        Low_Stock_Alert: 5,
        Unit_Cost: 650,
        Supplier_WhatsApp: '919823045678',
      },
      {
        Item_Name: 'Hyaluronic Hydra Serum',
        Brand: 'O3+ Pro',
        Opening_Qty: 24,
        Low_Stock_Alert: 6,
        Unit_Cost: 420,
        Supplier_WhatsApp: '919823045678',
      },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(servicesRows), 'Services');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stockRows), 'Stock');
    XLSX.writeFile(wb, 'Salon_Autopilot_Menu_Stock_Template.xlsx');
    setStatusMsg('Sample .xlsx template downloaded!');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const parseServiceRows = (rows: Record<string, unknown>[]): Omit<Service, 'id' | 'salon_id'>[] => {
    return rows
      .filter((r) => Boolean(r['Service Name'] || r['name'] || r['Service']))
      .map((r) => {
        const name = String(r['Service Name'] || r['name'] || r['Service'] || '').trim();
        const cat = normalizeCategory(String(r['Category'] || r['category'] || ''));
        const price = Math.max(0, Number(r['Price'] || r['price'] || 499) || 499);
        const duration = Math.max(10, Number(r['Duration_Mins'] || r['duration_minutes'] || 45) || 45);
        const popRaw = String(r['Popular'] || r['is_popular'] || '').toLowerCase();
        const linkedItem = String(r['Linked_Stock_Item'] || '').trim();
        return {
          category: cat,
          name,
          description: `${cat} treatment (${duration} mins)`,
          duration_minutes: duration,
          price,
          image_url: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=600&q=80',
          required_product_tags: linkedItem ? [linkedItem.toLowerCase()] : [],
          is_popular: popRaw === 'yes' || popRaw === 'true' || popRaw === '1',
        };
      });
  };

  const parseStockRows = (rows: Record<string, unknown>[]): Omit<ProductInventory, 'id' | 'salon_id'>[] => {
    return rows
      .filter((r) => Boolean(r['Item_Name'] || r['name'] || r['Product']))
      .map((r) => {
        const name = String(r['Item_Name'] || r['name'] || r['Product'] || '').trim();
        const qty = Math.max(0, Number(r['Opening_Qty'] || r['stock_units'] || 15) || 15);
        return {
          name,
          brand: String(r['Brand'] || r['brand'] || 'Salon Pro').trim(),
          category: 'Salon Consumables',
          stock_units: qty,
          max_units: Math.max(qty + 10, 30),
          low_stock_threshold: Math.max(1, Number(r['Low_Stock_Alert'] || 5) || 5),
          unit_cost_inr: Math.max(0, Number(r['Unit_Cost'] || 350) || 350),
          supplier_whatsapp: String(r['Supplier_WhatsApp'] || '919823045678').replace(/\D/g, '') || '919823045678',
          linked_service_ids: [],
        };
      });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const servicesSheet = wb.Sheets['Services'] || wb.Sheets[wb.SheetNames[0]];
      const stockSheet = wb.Sheets['Stock'];
      const srvRows = servicesSheet ? XLSX.utils.sheet_to_json<Record<string, unknown>>(servicesSheet) : [];
      const stkRows = stockSheet ? XLSX.utils.sheet_to_json<Record<string, unknown>>(stockSheet) : [];
      const parsedSrv = parseServiceRows(srvRows);
      const parsedStk = parseStockRows(stkRows);
      if (parsedSrv.length === 0 && parsedStk.length === 0) {
        setErrorMsg('No valid Services or Stock rows detected. Check column headers.');
        return;
      }
      setPreviewServices(parsedSrv);
      setPreviewStock(parsedStk);
      setStatusMsg(`Loaded ${parsedSrv.length} services & ${parsedStk.length} stock items for preview.`);
    } catch {
      setErrorMsg('Failed to read spreadsheet file. Try downloading the sample .xlsx template.');
    }
  };

  const handleParsePaste = () => {
    setErrorMsg('');
    if (!pasteText.trim()) return;
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: Omit<Service, 'id' | 'salon_id'>[] = [];
    lines.forEach((line, idx) => {
      const cols = line.includes('\t') ? line.split('\t') : line.split(',');
      if (idx === 0 && cols[0]?.toLowerCase().includes('service')) return;
      if (!cols[0]?.trim()) return;
      const price = Math.max(0, Number((cols[2] || cols[1] || '499').replace(/[^\d.]/g, '')) || 499);
      const duration = Math.max(10, Number((cols[3] || '45').replace(/[^\d]/g, '')) || 45);
      parsed.push({
        category: normalizeCategory(cols[1]),
        name: cols[0].trim(),
        description: `${normalizeCategory(cols[1])} treatment (${duration} mins)`,
        duration_minutes: duration,
        price,
        image_url: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=600&q=80',
        required_product_tags: [],
        is_popular: String(cols[4] || '').toLowerCase().includes('yes'),
      });
    });
    if (parsed.length === 0) {
      setErrorMsg('Could not parse pasted rows. Use Format: Service Name [Tab/Comma] Category [Tab/Comma] Price [Tab/Comma] Duration');
      return;
    }
    setPreviewServices(parsed);
    setStatusMsg(`Parsed ${parsed.length} pasted service rows.`);
  };

  const handleSelectPack = async (pack: NicheStarterPack) => {
    setPreviewServices(pack.services);
    setPreviewStock(pack.inventory);
    await onApplyImport(pack.services, pack.inventory, true, pack.defaultPaletteId);
    setStatusMsg(`Applied "${pack.label}" starter pack (${pack.services.length} services, ${pack.inventory.length} stock items)!`);
    setTimeout(() => setStatusMsg(''), 4000);
  };

  const handleApplyPreview = async () => {
    if (previewServices.length === 0 && previewStock.length === 0) return;
    await onApplyImport(previewServices, previewStock, replaceExisting);
    setStatusMsg(`Imported ${previewServices.length} services & ${previewStock.length} stock items!`);
    setPreviewServices([]);
    setPreviewStock([]);
    setPasteText('');
    setTimeout(() => setStatusMsg(''), 4000);
  };

  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
          <h4 className="text-xs font-bold text-slate-900">{title}</h4>
        </div>
        <button
          type="button"
          onClick={handleDownloadSampleXlsx}
          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-[11px] font-semibold flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5 text-emerald-600" />
          <span>Download Sample Template (.xlsx)</span>
        </button>
      </div>

      {/* 1-Click Niche Starter Packs */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-amber-500" />
          1-Click Niche Starter Packs
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {NICHE_STARTER_PACKS.map((pack) => (
            <button
              key={pack.id}
              type="button"
              onClick={() => handleSelectPack(pack)}
              className="p-2.5 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-left transition-all"
            >
              <div className="text-[11px] font-bold text-slate-900">{pack.label}</div>
              <div className="text-[10px] text-slate-500 line-clamp-1">{pack.tagline}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Upload .xlsx/.csv + Paste from Google Sheets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
          <div className="text-[11px] font-bold text-slate-800">Upload .xlsx or .csv File</div>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Choose Excel / CSV File</span>
          </button>
        </div>

        <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
          <div className="text-[11px] font-bold text-slate-800 flex items-center justify-between">
            <span>Paste from Google Sheets / Excel</span>
            <button
              type="button"
              onClick={handleParsePaste}
              className="text-[10px] font-bold text-indigo-600 hover:underline flex items-center gap-0.5"
            >
              <ClipboardPaste className="w-3 h-3" />
              Preview Paste
            </button>
          </div>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={2}
            placeholder={'Haircut\tHaircuts & Styling\t699\t45\tYes'}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-800"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Live Preview Table */}
      {(previewServices.length > 0 || previewStock.length > 0) && (
        <div className="p-3 rounded-xl bg-white border border-indigo-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-indigo-900">
              Live Import Preview: {previewServices.length} Services, {previewStock.length} Stock Items
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>Replace existing menu/stock</span>
            </label>
          </div>

          <div className="max-h-36 overflow-y-auto border border-slate-100 rounded-lg divide-y divide-slate-100 text-[11px]">
            {previewServices.slice(0, 8).map((s, i) => (
              <div key={i} className="px-2.5 py-1.5 flex items-center justify-between">
                <span className="font-semibold text-slate-800">{s.name}</span>
                <span className="text-slate-500">
                  {s.category} • {s.duration_minutes}m • ₹{s.price}
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleApplyPreview}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            Apply {previewServices.length} Services &amp; {previewStock.length} Stock Items
          </button>
        </div>
      )}
    </div>
  );
};
