'use client';

import React, { useState } from 'react';
import { Salon, ProductInventory } from '@/types';
import { restockProduct, addProduct, updateProduct, deleteProduct } from '@/lib/storage';
import { formatINR, buildWhatsAppUrl } from '@/lib/utils';
import { motion } from 'framer-motion';
import { Package, AlertTriangle, MessageCircle, Plus, Sparkles, Eye, EyeOff, Trash2, X } from 'lucide-react';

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
  const [showAdd, setShowAdd] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState("L'Oréal Professionnel");
  const [prodCategory, setProdCategory] = useState('Hair Care');
  const [openingStock, setOpeningStock] = useState(12);
  const [threshold, setThreshold] = useState(3);
  const [supplierWa, setSupplierWa] = useState('9823099887');

  const handleRestock = async (id: string) => {
    await restockProduct(id, 5);
    onRefresh();
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim()) return;
    const cleanWa = supplierWa.replace(/\D/g, '').slice(-10) || '9823099887';
    await addProduct(salon.id, {
      name: prodName.trim(),
      brand: prodBrand.trim() || 'Salon Pro',
      category: prodCategory.trim() || 'Consumable',
      stock_units: openingStock,
      max_units: Math.max(20, openingStock),
      low_stock_threshold: threshold,
      unit_cost_inr: 450,
      supplier_whatsapp: `91${cleanWa}`,
      linked_service_ids: [],
    });
    setProdName('');
    setShowAdd(false);
    onRefresh();
  };

  const handleToggleHidden = async (item: ProductInventory) => {
    await updateProduct(item.id, { is_hidden: !item.is_hidden });
    onRefresh();
  };

  const handleDelete = async (id: string) => {
    await deleteProduct(id);
    setConfirmDeleteId(null);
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

  const lowStockCount = inventory.filter(
    (i) => !i.is_hidden && i.stock_units <= i.low_stock_threshold
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-indigo-600" />
            <span>Auto-Deducting Product Inventory (Add / Cut)</span>
          </h2>
          <p className="text-xs text-slate-600">
            Deducts 1 unit on chair completion • Deleting a product safely unlinks services
          </p>
        </div>

        <div className="flex items-center gap-2">
          {lowStockCount > 0 && (
            <span className="px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              {lowStockCount} Low-Stock
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="px-3.5 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
            style={{ backgroundColor: salon.primary_color }}
          >
            {showAdd ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showAdd ? 'Cancel' : 'Add Product'}</span>
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddProduct}
          className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
        >
          <input
            type="text"
            required
            value={prodName}
            onChange={(e) => setProdName(e.target.value)}
            placeholder="Product Name *"
            className="lg:col-span-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
          />
          <input
            type="text"
            value={prodBrand}
            onChange={(e) => setProdBrand(e.target.value)}
            placeholder="Brand"
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={openingStock}
              onChange={(e) => setOpeningStock(Number(e.target.value) || 0)}
              placeholder="Stock"
              title="Opening Stock Units"
              className="w-1/2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
            />
            <input
              type="number"
              min={1}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value) || 3)}
              placeholder="Alert ≤"
              title="Low-Stock Threshold"
              className="w-1/2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
            />
          </div>
          <input
            type="tel"
            maxLength={10}
            value={supplierWa}
            onChange={(e) => setSupplierWa(e.target.value.replace(/\D/g, ''))}
            placeholder="Distributor WhatsApp"
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            Save Product
          </button>
        </form>
      )}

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
                item.is_hidden
                  ? 'border-slate-200 opacity-60'
                  : isLow
                  ? 'border-rose-200 ring-1 ring-rose-500/15'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {item.brand} • {item.category}
                  </span>
                  <h3 className="font-bold text-sm text-slate-900">{item.name}</h3>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {isLow ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      LOW STOCK
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      Auto-Sync
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleHidden(item)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                    title={item.is_hidden ? 'Show Product' : 'Hide Product'}
                  >
                    {item.is_hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>

                  {confirmDeleteId === item.id ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold"
                    >
                      Cut?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete Product"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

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
