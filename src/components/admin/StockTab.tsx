'use client';

import React from 'react';
import { Salon, ProductInventory } from '@/types';
import { restockProduct } from '@/lib/storage';
import { formatINR, buildWhatsAppUrl } from '@/lib/utils';
import { motion } from 'framer-motion';
import { Package, AlertTriangle, MessageCircle, Plus, Sparkles } from 'lucide-react';

interface StockTabProps {
  salon: Salon;
  inventory: ProductInventory[];
  searchQuery?: string;
  onRefresh: () => void;
}

export const StockTab: React.FC<StockTabProps> = ({
  salon,
  inventory,
  searchQuery = '',
  onRefresh,
}) => {
  const handleRestock = async (id: string) => {
    await restockProduct(id, 5);
    onRefresh();
  };

  const q = searchQuery.trim().toLowerCase();
  const filtered = inventory.filter(
    (i) =>
      !q ||
      i.name.toLowerCase().includes(q) ||
      i.brand.toLowerCase().includes(q) ||
      i.category.toLowerCase().includes(q)
  );

  const lowStockCount = inventory.filter((i) => i.stock_units <= i.low_stock_threshold).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-indigo-600" />
            <span>Auto-Deducting Product Inventory</span>
          </h2>
          <p className="text-xs text-slate-600">
            Automatically deducts 1 unit when linked chair services complete
          </p>
        </div>

        {lowStockCount > 0 && (
          <span className="px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center gap-1.5 self-start">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            {lowStockCount} Low-Stock Alert{lowStockCount > 1 ? 's' : ''}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((item, idx) => {
          const isLow = item.stock_units <= item.low_stock_threshold;
          const pct = Math.min(100, (item.stock_units / item.max_units) * 100);

          const reorderMsg = [
            `Hello! Urgent restock order from *${salon.name}* (${salon.city}):`,
            `📦 *Product:* ${item.name} (${item.brand})`,
            `📉 *Current Stock:* ${item.stock_units} units left`,
            `🛒 *Order Quantity:* 10 units`,
            `Please confirm delivery timeline & invoice.`,
          ].join('\n');

          const waReorderHref = buildWhatsAppUrl(item.supplier_whatsapp, reorderMsg);

          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className={`p-5 rounded-2xl border bg-white shadow-sm space-y-3 ${
                isLow ? 'border-rose-200 ring-1 ring-rose-500/15' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {item.brand} • {item.category}
                  </span>
                  <h3 className="font-bold text-sm text-slate-900">{item.name}</h3>
                </div>

                {isLow ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold flex items-center gap-1 flex-shrink-0">
                    <AlertTriangle className="w-3 h-3" />
                    LOW STOCK
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold flex items-center gap-1 flex-shrink-0">
                    <Sparkles className="w-3 h-3" />
                    Auto-Sync
                  </span>
                )}
              </div>

              {/* Animated Stock Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className={isLow ? 'text-rose-700' : 'text-slate-700'}>
                    {item.stock_units} / {item.max_units} units remaining
                  </span>
                  <span className="text-slate-500">
                    Unit Cost: {formatINR(item.unit_cost_inr)}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.6 }}
                    className={`h-full rounded-full ${
                      isLow ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center gap-2">
                {isLow && (
                  <a
                    href={waReorderHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <MessageCircle className="w-3.5 h-3.5 fill-white" />
                    <span>Reorder on WhatsApp</span>
                  </a>
                )}

                <button
                  onClick={() => handleRestock(item.id)}
                  className={`py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isLow ? '' : 'w-full'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+5 Restock</span>
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
