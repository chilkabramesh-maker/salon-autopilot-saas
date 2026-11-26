'use client';

import React, { useState, useEffect } from 'react';
import { Salon, ProductInventory } from '@/types';
import { updateProduct, applySupplierToAllProducts } from '@/lib/storage';
import { MessageCircle, Save, CheckCircle2, CopyCheck } from 'lucide-react';

interface ProductSuppliersPanelProps {
  salon: Salon;
  inventory: ProductInventory[];
  onRefresh: () => void;
}

export const ProductSuppliersPanel: React.FC<ProductSuppliersPanelProps> = ({
  salon,
  inventory,
  onRefresh,
}) => {
  const [rows, setRows] = useState<
    Record<string, { supplier_name: string; supplier_phone: string }>
  >({});
  const [savedId, setSavedId] = useState<string | null>(null);
  const [appliedAll, setAppliedAll] = useState(false);

  useEffect(() => {
    const next: Record<string, { supplier_name: string; supplier_phone: string }> = {};
    inventory.forEach((item) => {
      next[item.id] = {
        supplier_name: item.supplier_name || '',
        supplier_phone: (item.supplier_whatsapp || '').replace(/\D/g, '').slice(-10),
      };
    });
    setRows(next);
  }, [inventory]);

  const handleSaveRow = async (itemId: string) => {
    const row = rows[itemId];
    if (!row) return;
    const clean10 = row.supplier_phone.replace(/\D/g, '').slice(-10);
    await updateProduct(itemId, {
      supplier_name: row.supplier_name.trim(),
      supplier_whatsapp: clean10.length === 10 ? `91${clean10}` : '',
    });
    setSavedId(itemId);
    onRefresh();
    setTimeout(() => setSavedId(null), 2000);
  };

  const handleApplyToAll = async (itemId: string) => {
    const row = rows[itemId];
    if (!row) return;
    const clean10 = row.supplier_phone.replace(/\D/g, '').slice(-10);
    if (clean10.length !== 10) return;
    await applySupplierToAllProducts(salon.id, row.supplier_name.trim(), `91${clean10}`);
    setAppliedAll(true);
    onRefresh();
    setTimeout(() => setAppliedAll(false), 2500);
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            <span>Product Suppliers &amp; Reorder Contacts</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure distributor WhatsApp numbers per product (or apply one main supplier to all products).
          </p>
        </div>
        {appliedAll && (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Applied to all products!
          </span>
        )}
      </div>

      {inventory.length === 0 ? (
        <p className="text-xs text-slate-500 py-4">No inventory products added yet.</p>
      ) : (
        <div className="space-y-2.5">
          {inventory.map((item) => {
            const row = rows[item.id] || { supplier_name: '', supplier_phone: '' };
            const valid10 = row.supplier_phone.replace(/\D/g, '').length === 10;

            return (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center"
              >
                <div className="lg:col-span-4 min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.brand} • {item.stock_units} units left
                  </p>
                </div>

                <div className="lg:col-span-3">
                  <input
                    type="text"
                    value={row.supplier_name}
                    onChange={(e) =>
                      setRows((prev) => ({
                        ...prev,
                        [item.id]: { ...row, supplier_name: e.target.value },
                      }))
                    }
                    placeholder="Supplier / Distributor Name"
                    className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="lg:col-span-3">
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={row.supplier_phone}
                    onChange={(e) =>
                      setRows((prev) => ({
                        ...prev,
                        [item.id]: {
                          ...row,
                          supplier_phone: e.target.value.replace(/\D/g, ''),
                        },
                      }))
                    }
                    placeholder="10-digit WhatsApp"
                    className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSaveRow(item.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <Save className="w-3 h-3" />
                    <span>{savedId === item.id ? 'Saved' : 'Save'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!valid10}
                    onClick={() => handleApplyToAll(item.id)}
                    title="Apply this supplier to all products"
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold flex items-center gap-1 disabled:opacity-40"
                  >
                    <CopyCheck className="w-3 h-3" />
                    <span className="hidden xl:inline">Apply All</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
