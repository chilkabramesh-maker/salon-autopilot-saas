'use client';

import React, { useState, useMemo } from 'react';
import { Salon, Service } from '@/types';
import { formatCurrency } from '@/lib/utils';
import {
  Scissors,
  Sparkles,
  Clock,
  Plus,
  Check,
  Search,
  CheckCircle2,
  Users,
} from 'lucide-react';

interface ServiceMenuProps {
  salon: Salon;
  services: Service[];
  selectedServiceIds: string[];
  onToggleService: (service: Service) => void;
  onProceedToBook: () => void;
}

export const ServiceMenu: React.FC<ServiceMenuProps> = ({
  salon,
  services,
  selectedServiceIds,
  onToggleService,
  onProceedToBook,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [sectionFilter, setSectionFilter] = useState<'ALL' | 'WOMEN' | 'MEN'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const rawAccent = salon.primary_color || '#D4AF37';
  const accentColor = useMemo(() => {
    const hex = rawAccent.replace('#', '');
    if (hex.length !== 6) return '#D4AF37';
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return lum < 110 ? '#D4AF37' : rawAccent;
  }, [rawAccent]);

  const accentTextColor = useMemo(() => {
    const hex = accentColor.replace('#', '');
    if (hex.length !== 6) return '#FFFFFF';
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return lum > 165 ? '#111318' : '#FFFFFF';
  }, [accentColor]);

  const hasGenderSections = useMemo(
    () => services.some((s) => s.section === 'WOMEN' || s.section === 'MEN'),
    [services]
  );

  const sectionScopedServices = useMemo(() => {
    if (sectionFilter === 'ALL') return services;
    return services.filter((s) => (s.section || 'UNISEX').toUpperCase() === sectionFilter);
  }, [services, sectionFilter]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    sectionScopedServices.forEach((s) => {
      const cat = s.category || 'Signature Treatments';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    return [
      { label: 'All', count: sectionScopedServices.length },
      ...Array.from(counts.entries()).map(([label, count]) => ({ label, count })),
    ];
  }, [sectionScopedServices]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sectionScopedServices.filter((srv) => {
      const matchesCategory = activeCategory === 'All' || srv.category === activeCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        srv.name.toLowerCase().includes(q) ||
        (srv.description || '').toLowerCase().includes(q) ||
        (srv.notes || '').toLowerCase().includes(q) ||
        srv.category.toLowerCase().includes(q) ||
        (srv.sub_category || '').toLowerCase().includes(q) ||
        srv.required_product_tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [sectionScopedServices, activeCategory, searchQuery]);

  // Group filtered services by Category -> Sub-Category for structured high-density browsing
  const groupedSections = useMemo(() => {
    const catMap = new Map<string, Map<string, Service[]>>();
    filteredServices.forEach((srv) => {
      const cat = srv.category || 'Signature Treatments';
      const sub = srv.sub_category || '';
      if (!catMap.has(cat)) catMap.set(cat, new Map());
      const subMap = catMap.get(cat)!;
      if (!subMap.has(sub)) subMap.set(sub, []);
      subMap.get(sub)!.push(srv);
    });
    return Array.from(catMap.entries()).map(([category, subMap]) => ({
      category,
      totalCount: Array.from(subMap.values()).reduce((sum, arr) => sum + arr.length, 0),
      subGroups: Array.from(subMap.entries()).map(([subCategory, items]) => ({
        subCategory,
        items,
      })),
    }));
  }, [filteredServices]);

  const totalSelectedPrice = useMemo(
    () =>
      services
        .filter((s) => selectedServiceIds.includes(s.id))
        .reduce((sum, s) => sum + (typeof s.price === 'number' ? s.price : 0), 0),
    [services, selectedServiceIds]
  );

  const totalSelectedMinutes = useMemo(
    () =>
      services
        .filter((s) => selectedServiceIds.includes(s.id))
        .reduce((sum, s) => sum + s.duration_minutes, 0),
    [services, selectedServiceIds]
  );

  const taxBadgeText =
    salon.tax_label ||
    (salon.gst_percent && salon.gst_percent > 0 ? `+${salon.gst_percent}% Tax` : 'Direct Salon Pricing');

  return (
    <section id="services-menu" className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 gap-4">
        <div className="min-w-0">
          <span
            className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase px-3 py-1 rounded-full bg-white/5 border border-white/10"
            style={{ color: accentColor }}
          >
            <Sparkles className="w-3 h-3" />
            <span>Service Menu &amp; Pricing</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-100 mt-2">
            Signature Salon &amp; Spa Treatments
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Transparent {salon.currency_code || 'INR'} ({(salon.currency_symbol || '₹').trim()}) pricing •{' '}
            {taxBadgeText} • {services.length} Treatments
          </p>
        </div>

        {/* Quick Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search treatment, category, notes..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-[#14171F] border border-white/15 rounded-xl text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          />
        </div>
      </div>

      {/* Optional Women / Men / All Switcher */}
      {hasGenderSections && (
        <div className="flex items-center gap-2 mb-4 overflow-x-auto no-scrollbar">
          <div className="inline-flex rounded-xl bg-[#14171F] p-1 border border-white/10">
            {(
              [
                { id: 'ALL', label: `All (${services.length})` },
                { id: 'WOMEN', label: 'Women' },
                { id: 'MEN', label: 'Men' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSectionFilter(tab.id);
                  setActiveCategory('All');
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                  sectionFilter === tab.id
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Dynamic Dark-Luxury Category Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 no-scrollbar">
        {categories.map((cat) => {
          const isActive = activeCategory === cat.label;
          return (
            <button
              key={cat.label}
              type="button"
              onClick={() => setActiveCategory(cat.label)}
              className={`min-h-[44px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all border flex-shrink-0 ${
                isActive
                  ? 'border-transparent shadow-md'
                  : 'bg-[#14171F] text-slate-200 border-white/10 hover:border-white/25 hover:bg-white/5'
              }`}
              style={{
                backgroundColor: isActive ? accentColor : undefined,
                color: isActive ? accentTextColor : undefined,
              }}
            >
              <span>{cat.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  isActive ? 'bg-black/20' : 'bg-white/10 text-slate-300'
                }`}
                style={isActive ? { color: accentTextColor } : undefined}
              >
                {cat.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* High-Density Structured Categorized Treatment Menu */}
      {groupedSections.length > 0 ? (
        <div className="space-y-8">
          {groupedSections.map((group) => (
            <div key={group.category} className="space-y-4">
              {/* Category Header */}
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: accentColor }}
                  />
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-100 truncate">
                    {group.category}
                  </h3>
                </div>
                <span className="text-xs font-semibold text-slate-400 flex-shrink-0">
                  {group.totalCount} {group.totalCount === 1 ? 'treatment' : 'treatments'}
                </span>
              </div>

              {group.subGroups.map((subGroup) => (
                <div key={`${group.category}-${subGroup.subCategory}`} className="space-y-2.5">
                  {subGroup.subCategory && (
                    <div className="flex items-center gap-2 pl-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        {group.category} — {subGroup.subCategory}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {subGroup.items.map((service) => {
                      const isSelected = selectedServiceIds.includes(service.id);
                      const isConsultation =
                        Boolean(service.is_consultation) ||
                        service.pricing_type === 'variable' ||
                        service.price === null ||
                        service.price <= 0;
                      const displayPrice = isConsultation
                        ? service.price_label || 'Upon Consultation'
                        : formatCurrency(service.price as number, salon);
                      const detailsText = service.notes || service.description;

                      return (
                        <div
                          key={service.id}
                          className={`rounded-2xl p-4 bg-[#14171F] border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isSelected
                              ? 'border-emerald-400/70 ring-1 ring-emerald-400/40 bg-emerald-950/20'
                              : 'border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {service.sub_category && (
                                <span
                                  className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-white/10 text-slate-200 border border-white/10"
                                >
                                  {service.sub_category}
                                </span>
                              )}
                              {service.is_popular && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30 inline-flex items-center gap-1">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  Popular
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                                <Clock className="w-3 h-3 text-slate-500" />
                                {service.duration_minutes} mins
                              </span>
                              <span className="text-[10px] font-semibold text-slate-500">
                                • {taxBadgeText}
                              </span>
                            </div>

                            <h4 className="font-bold text-sm sm:text-base text-slate-100 leading-snug break-words">
                              {service.name}
                            </h4>

                            {detailsText && (
                              <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                                {detailsText}
                              </p>
                            )}
                          </div>

                          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10 flex-shrink-0">
                            <div
                              className={`font-black text-right ${
                                isConsultation
                                  ? 'text-xs px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-400/30'
                                  : 'text-base sm:text-lg text-white'
                              }`}
                            >
                              {displayPrice}
                            </div>

                            <button
                              type="button"
                              onClick={() => onToggleService(service)}
                              className={`min-h-[44px] min-w-[104px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                                isSelected
                                  ? 'bg-emerald-600 text-white shadow-sm'
                                  : 'border border-white/15 hover:opacity-90'
                              }`}
                              style={{
                                backgroundColor: isSelected ? undefined : accentColor,
                                color: isSelected ? undefined : accentTextColor,
                              }}
                            >
                              {isSelected ? (
                                <>
                                  <Check className="w-4 h-4 stroke-[3]" />
                                  <span>Added ✓</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-4 h-4" />
                                  <span>+ Add</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 bg-[#14171F] rounded-2xl border border-dashed border-white/15">
          <Scissors className="w-10 h-10 text-slate-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-300">No services match your search.</p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('All');
              setSearchQuery('');
            }}
            className="mt-3 min-h-[44px] px-4 text-xs font-bold text-amber-400 underline"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Floating Bottom Bar if Services are Selected */}
      {selectedServiceIds.length > 0 && (
        <div className="fixed bottom-16 sm:bottom-5 right-4 left-4 sm:left-auto z-30 sm:w-96">
          <div className="bg-[#14171F] text-white p-3.5 rounded-2xl shadow-2xl flex items-center justify-between border border-white/15 backdrop-blur-lg">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-white text-slate-950 text-xs font-black flex items-center justify-center">
                  {selectedServiceIds.length}
                </span>
                <span className="font-bold text-sm">
                  {formatCurrency(totalSelectedPrice, salon)}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Est. time: {totalSelectedMinutes} minutes
              </p>
            </div>

            <button
              type="button"
              onClick={onProceedToBook}
              className="min-h-[44px] flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md active:scale-95 transition-transform"
              style={{ backgroundColor: accentColor, color: accentTextColor }}
            >
              <span>Continue Booking</span>
              <CheckCircle2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
