'use client';

import React, { useState } from 'react';
import { Salon, Service, ServiceCategory, ProductInventory } from '@/types';
import { addService, updateService, deleteService } from '@/lib/storage';
import { formatINR } from '@/lib/utils';
import { Scissors, Plus, Eye, EyeOff, Trash2, X, Clock } from 'lucide-react';

interface ServiceManagerPanelProps {
  salon: Salon;
  services: Service[];
  inventory: ProductInventory[];
  onRefresh: () => void;
}

const CATEGORIES: ServiceCategory[] = [
  'Haircuts & Styling',
  'Facials & Skin',
  'Hair Spa & Keratin',
  'Bridal & Grooming',
  'Massage',
];

export const ServiceManagerPanel: React.FC<ServiceManagerPanelProps> = ({
  salon,
  services,
  inventory,
  onRefresh,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ServiceCategory>('Haircuts & Styling');
  const [price, setPrice] = useState(499);
  const [duration, setDuration] = useState(40);
  const [linkedProductId, setLinkedProductId] = useState('');

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const prod = inventory.find((p) => p.id === linkedProductId);
    await addService(salon.id, {
      category,
      name: name.trim(),
      description: `${name.trim()} performed by certified ${salon.name} specialists.`,
      duration_minutes: duration || 30,
      price: price || 299,
      image_url:
        'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80',
      required_product_tags: prod ? [prod.brand] : [],
      linked_product_id: linkedProductId || undefined,
      is_popular: false,
    });
    setName('');
    setShowAdd(false);
    onRefresh();
  };

  const handleToggleHidden = async (srv: Service) => {
    await updateService(srv.id, { is_hidden: !srv.is_hidden });
    onRefresh();
  };

  const handleDelete = async (id: string) => {
    await deleteService(id);
    setConfirmDeleteId(null);
    onRefresh();
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Scissors className="w-4 h-4 text-indigo-600" />
            <span>Service Menu Manager (Add / Cut / Toggle)</span>
          </h3>
          <p className="text-xs text-slate-600">
            Hide services temporarily or permanently cut them from {salon.name}&apos;s menu
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="px-3.5 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 self-start shadow-sm"
          style={{ backgroundColor: salon.primary_color }}
        >
          {showAdd ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{showAdd ? 'Cancel' : 'Add New Service'}</span>
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddService}
          className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Service Name *"
            className="lg:col-span-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-900"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ServiceCategory)}
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-900"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={50}
              value={price}
              onChange={(e) => setPrice(Number(e.target.value) || 0)}
              placeholder="₹ Price"
              className="w-1/2 px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-900"
            />
            <input
              type="number"
              min={10}
              step={5}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value) || 30)}
              placeholder="Mins"
              className="w-1/2 px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-900"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={linkedProductId}
              onChange={(e) => setLinkedProductId(e.target.value)}
              className="flex-1 px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-800"
            >
              <option value="">No Linked Product</option>
              {inventory.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name.slice(0, 20)}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold flex-shrink-0"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {/* Services List */}
      <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto pr-1">
        {services.map((srv) => (
          <div
            key={srv.id}
            className={`py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              srv.is_hidden ? 'opacity-55' : ''
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-xs sm:text-sm text-slate-900 truncate">
                  {srv.name}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-medium">
                  {srv.category}
                </span>
                {srv.is_hidden && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                    Hidden
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                <span className="font-bold text-slate-800">{srv.is_consultation || srv.price === null ? (srv.price_label || 'Upon Consultation') : formatINR(srv.price)}</span>
                <span>•</span>
                <span className="flex items-center gap-0.5">
                  <Clock className="w-3 h-3" /> {srv.duration_minutes}m
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => handleToggleHidden(srv)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 ${
                  srv.is_hidden
                    ? 'bg-slate-100 text-slate-700 border-slate-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                {srv.is_hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{srv.is_hidden ? 'Hidden' : 'Active'}</span>
              </button>

              {confirmDeleteId === srv.id ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleDelete(srv.id)}
                    className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                  >
                    Confirm Cut
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(srv.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                  title="Cut / Delete Service"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
