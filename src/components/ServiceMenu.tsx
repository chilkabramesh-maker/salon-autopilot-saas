'use client';

import React, { useState, useMemo } from 'react';
import { Salon, Service } from '@/types';
import { formatINR, formatCurrency, handleImageFallback } from '@/lib/utils';
import { getCategoryVisualUrl } from '@/lib/categoryVisuals';
import { motion } from 'framer-motion';
import { 
  Scissors, 
  Sparkles, 
  Flame, 
  Heart, 
  Clock, 
  Plus, 
  Check, 
  Tag, 
  Search,
  CheckCircle2,
  Users
} from 'lucide-react';

interface ServiceMenuProps {
  salon: Salon;
  services: Service[];
  selectedServiceIds: string[];
  onToggleService: (service: Service) => void;
  onProceedToBook: () => void;
}

const BASE_CATEGORY_ICONS: Record<string, React.ReactNode> = {
  All: <Sparkles className="w-4 h-4" />,
  'Haircuts & Styling': <Scissors className="w-4 h-4" />,
  'Facials & Skin': <Sparkles className="w-4 h-4" />,
  'Hair Spa & Keratin': <Flame className="w-4 h-4" />,
  'Bridal & Grooming': <Heart className="w-4 h-4" />,
  Massage: <Sparkles className="w-4 h-4" />,
};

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
  const [page, setPage] = useState(1);

  const isMegaMenu = services.length >= 121;
  const isCompactCards = services.length >= 36 && services.length <= 120;
  const PAGE_SIZE = 24;

  const hasGenderSections =
    services.length >= 40 ||
    services.some((s) => s.section === 'WOMEN' || s.section === 'MEN');

  const sectionScopedServices = useMemo(() => {
    if (sectionFilter === 'ALL') return services;
    return services.filter((s) => (s.section || 'UNISEX').toUpperCase() === sectionFilter);
  }, [services, sectionFilter]);

  const categories = useMemo(() => {
    const seen = new Set<string>(['All']);
    sectionScopedServices.forEach((s) => {
      if (s.category && !seen.has(s.category)) seen.add(s.category);
    });
    return Array.from(seen).map((label) => ({
      label,
      icon: BASE_CATEGORY_ICONS[label] || <Sparkles className="w-4 h-4" />,
    }));
  }, [sectionScopedServices]);

  const filteredServices = useMemo(() => {
    return sectionScopedServices.filter((srv) => {
      const matchesCategory = activeCategory === 'All' || srv.category === activeCategory;
      const matchesSearch = 
        srv.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        srv.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        srv.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        srv.required_product_tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [sectionScopedServices, activeCategory, searchQuery]);

  const totalSelectedPrice = services
    .filter((s) => selectedServiceIds.includes(s.id))
    .reduce((sum, s) => sum + s.price, 0);

  const totalSelectedMinutes = services
    .filter((s) => selectedServiceIds.includes(s.id))
    .reduce((sum, s) => sum + s.duration_minutes, 0);

  return (
    <section id="services-menu" className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 gap-4">
        <div>
          <span 
            className="text-xs font-bold tracking-wider uppercase px-2.5 py-1 rounded-full bg-stone-100"
            style={{ color: salon.primary_color }}
          >
            Service Menu & Pricing
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 mt-2">
            Signature Salon & Spa Treatments
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Transparent {salon.currency_code || 'INR'} ({salon.currency_symbol || '₹'}) pricing • {salon.tax_label || '100% genuine salon-grade cosmetics'}
          </p>
        </div>

        {/* Quick Search */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search haircut, facial, O3+, Keratin..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-stone-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
          />
        </div>
      </div>

      {/* Women / Men / All Switcher for large unisex menus */}
      {hasGenderSections && (
        <div className="flex items-center gap-2 mb-4">
          <div className="inline-flex rounded-xl bg-stone-100 p-1 border border-stone-200">
            {([
              { id: 'ALL', label: `All (${services.length})` },
              { id: 'WOMEN', label: 'Women' },
              { id: 'MEN', label: 'Men' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSectionFilter(tab.id);
                  setActiveCategory('All');
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                  sectionFilter === tab.id
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Category Pills (Full-color visual Carousel in Mega-Menu mode, clean pills otherwise) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6 no-scrollbar">
        {categories.map((cat, cIdx) => {
          const isActive = activeCategory === cat.label;
          return (
            <button
              key={cat.label}
              onClick={() => {
                setActiveCategory(cat.label);
                setPage(1);
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all border ${
                isActive
                  ? 'text-white border-transparent shadow-sm'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
              }`}
              style={{
                backgroundColor: isActive ? salon.primary_color : undefined,
              }}
            >
              {isMegaMenu && cat.label !== 'All' ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={getCategoryVisualUrl(cat.label, sectionFilter === 'ALL' ? 'UNISEX' : sectionFilter, cIdx)}
                  alt={cat.label}
                  className="w-5 h-5 rounded-full object-cover border border-white/50"
                />
              ) : (
                cat.icon
              )}
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Services Rendering: Mega-Menu (121-500+ paginated compact rows) vs Card Grid (1-120) */}
      {isMegaMenu ? (
        <div className="space-y-4">
          {(() => {
            const totalPages = Math.max(1, Math.ceil(filteredServices.length / PAGE_SIZE));
            const safePage = Math.min(page, totalPages);
            const slice = filteredServices.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
            return (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {slice.map((service, idx) => {
                    const isSelected = selectedServiceIds.includes(service.id);
                    const cardImg =
                      service.image_url ||
                      getCategoryVisualUrl(service.category, service.section || 'UNISEX', (safePage - 1) * PAGE_SIZE + idx);
                    const isVariablePrice = service.pricing_type === 'variable' || service.price <= 0;
                    const displayPrice = isVariablePrice
                      ? service.price_label || 'Quote on Consultation'
                      : formatCurrency(service.price, salon);

                    return (
                      <div
                        key={service.id}
                        className={`flex items-center gap-3 p-3 rounded-2xl bg-white border transition-all ${
                          isSelected
                            ? 'border-stone-900 ring-2 ring-stone-900/10 shadow-sm'
                            : 'border-stone-200 hover:border-stone-300'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cardImg}
                          alt={service.name}
                          onError={handleImageFallback}
                          className="w-16 h-16 rounded-xl object-cover flex-shrink-0 bg-stone-100"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                              {service.category}
                            </span>
                            <span className="text-[10px] text-stone-400">• {service.duration_minutes}m</span>
                          </div>
                          <h3 className="font-bold text-sm text-stone-900 truncate">{service.name}</h3>
                          <p className="text-[11px] text-stone-500 truncate">{service.description}</p>
                        </div>
                        <div className="text-right flex-shrink-0 space-y-1">
                          <div className={`font-black ${isVariablePrice ? 'text-[11px] text-amber-700' : 'text-sm text-stone-900'}`}>
                            {displayPrice}
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleService(service)}
                            className={`px-3 py-1 rounded-lg text-[11px] font-bold ${
                              isSelected ? 'bg-emerald-600 text-white' : 'bg-stone-900 text-white hover:bg-stone-800'
                            }`}
                          >
                            {isSelected ? 'Selected' : '+ Add'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center justify-between pt-2 text-xs text-stone-600">
                    <span>
                      Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredServices.length)} of {filteredServices.length} services
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 font-semibold disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <span className="font-bold">Page {safePage} / {totalPages}</span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 font-semibold disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      ) : (
      <div className={`grid grid-cols-1 md:grid-cols-2 ${isCompactCards ? 'lg:grid-cols-4 gap-3.5' : 'lg:grid-cols-3 gap-4 sm:gap-6'}`}>
        {filteredServices.map((service, idx) => {
          const isSelected = selectedServiceIds.includes(service.id);
          const cardImg = service.image_url || getCategoryVisualUrl(service.category, service.section || 'UNISEX', idx);
          const isVariablePrice = service.pricing_type === 'variable' || service.price <= 0;
          const displayPrice = isVariablePrice
            ? service.price_label || 'Quote on Consultation'
            : formatCurrency(service.price, salon);

          return (
            <motion.div
              key={service.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-30px' }}
              whileHover={{ y: -4, scale: 1.01 }}
              transition={{ duration: 0.25 }}
              className={`group relative bg-white rounded-2xl border transition-shadow duration-200 overflow-hidden flex flex-col justify-between ${
                isSelected
                  ? 'border-stone-900 shadow-lg ring-2 ring-stone-900/10'
                  : 'border-stone-200 hover:border-stone-300 hover:shadow-md'
              }`}
            >
              {/* Image & Top Badges */}
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-stone-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cardImg}
                  alt={service.name}
                  onError={handleImageFallback}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                {/* Badges on Image */}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/90 text-stone-800 backdrop-blur-md">
                    {service.category}
                  </span>
                  {service.is_popular && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white shadow-sm flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" />
                      Popular
                    </span>
                  )}
                </div>

                {/* Duration Badge */}
                <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 text-[11px] font-semibold text-white/90 bg-black/40 backdrop-blur-md px-2 py-0.5 rounded-md">
                  <Clock className="w-3 h-3 text-amber-300" />
                  <span>{service.duration_minutes} mins</span>
                </div>

                {/* Direct Price on photo */}
                <div className="absolute bottom-2.5 right-2.5 text-right">
                  <span
                    className={`font-black text-white drop-shadow-md ${
                      isVariablePrice
                        ? 'text-[11px] px-2.5 py-1 rounded-full bg-amber-600/90 backdrop-blur-md'
                        : 'text-lg'
                    }`}
                  >
                    {displayPrice}
                  </span>
                </div>
              </div>

              {/* Content Body */}
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-stone-900 text-base leading-snug group-hover:text-stone-800">
                    {service.name}
                  </h3>
                  <p className="text-xs text-stone-500 mt-1 line-clamp-2 leading-relaxed">
                    {service.description}
                  </p>

                  {/* Required Product Tags */}
                  {salon.feature_flags.enable_inventory && service.required_product_tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1">
                      <span className="text-[10px] text-stone-400 font-medium flex items-center gap-0.5 mr-0.5">
                        <Tag className="w-2.5 h-2.5" />
                        Products:
                      </span>
                      {service.required_product_tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 text-[10px] font-medium border border-stone-200/60"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Select / Add Button */}
                <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
                  <div className="text-xs text-stone-500">
                    <span>
                      {salon.gst_percent && salon.gst_percent > 0
                        ? `+${salon.gst_percent}% GST`
                        : salon.tax_label || 'Direct Salon Pricing'}
                    </span>
                  </div>

                  <button
                    onClick={() => onToggleService(service)}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-stone-900 text-white hover:bg-stone-800 active:scale-95'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>Selected</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Service</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
      )}

      {filteredServices.length === 0 && (
        <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-stone-300">
          <Scissors className="w-10 h-10 text-stone-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-stone-600">No services match your search.</p>
          <button
            onClick={() => {
              setActiveCategory('All');
              setSearchQuery('');
            }}
            className="mt-3 text-xs font-bold text-amber-700 underline"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Floating Bottom Bar if Services are Selected */}
      {selectedServiceIds.length > 0 && (
        <div className="fixed bottom-16 sm:bottom-5 right-4 left-4 sm:left-auto z-30 sm:w-96">
          <div className="bg-stone-900 text-white p-3.5 rounded-2xl shadow-2xl flex items-center justify-between border border-stone-700 backdrop-blur-lg animate-bounce-short">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-white text-stone-900 text-xs font-black flex items-center justify-center">
                  {selectedServiceIds.length}
                </span>
                <span className="font-bold text-sm">
                  {formatCurrency(totalSelectedPrice, salon)}
                </span>
              </div>
              <p className="text-[11px] text-stone-400">
                Est. time: {totalSelectedMinutes} minutes
              </p>
            </div>

            <button
              onClick={onProceedToBook}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white shadow-md active:scale-95 transition-transform"
              style={{ backgroundColor: salon.primary_color }}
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
