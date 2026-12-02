'use client';

import React, { useState } from 'react';
import { Salon, Service, SalonPackage, CustomerWallet } from '@/types';
import { DEFAULT_LOOKBOOK_ITEMS, DEFAULT_SALON_PACKAGES } from '@/lib/palettes';
import { purchaseSalonPackage } from '@/lib/storage';
import { formatCurrency, handleImageFallback } from '@/lib/utils';
import { Sparkles, Wallet, CheckCircle2, ArrowRight, Eye } from 'lucide-react';

interface LookbookAndPackagesProps {
  salon: Salon;
  services: Service[];
  onBookLook: (categoryOrServiceName: string) => void;
  onRefreshSalon?: () => void;
}

export const LookbookAndPackages: React.FC<LookbookAndPackagesProps> = ({
  salon,
  onBookLook,
  onRefreshSalon,
}) => {
  const realLooks = (salon.lookbook_json || []).filter(
    (l) => !l.id.startsWith('look-1') && !l.id.startsWith('look-2') && !l.id.startsWith('look-3')
  );
  const lookbook = salon.hide_stock_lookbook
    ? realLooks
    : salon.lookbook_json && salon.lookbook_json.length > 0
    ? salon.lookbook_json
    : DEFAULT_LOOKBOOK_ITEMS;
  const packages: SalonPackage[] = salon.packages_json && salon.packages_json.length > 0
    ? salon.packages_json
    : DEFAULT_SALON_PACKAGES;

  const [buyingPkg, setBuyingPkg] = useState<SalonPackage | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [purchasedWallet, setPurchasedWallet] = useState<CustomerWallet | null>(null);
  const [showBeforeId, setShowBeforeId] = useState<Record<string, boolean>>({});

  const matchedWallets = (salon.wallet_balances_json || []).filter(
    (w) =>
      lookupPhone.replace(/\D/g, '').length >= 4 &&
      w.customer_phone.includes(lookupPhone.replace(/\D/g, '').slice(-10))
  );

  const handleBuyPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyingPkg || !buyerName.trim() || buyerPhone.replace(/\D/g, '').length < 10) return;
    const w = await purchaseSalonPackage(salon.id, buyingPkg.id, buyerName.trim(), buyerPhone);
    if (w) {
      setPurchasedWallet(w);
      setBuyingPkg(null);
      setBuyerName('');
      setBuyerPhone('');
      onRefreshSalon?.();
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      {/* Before & After Lookbook Gallery */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span
              className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-stone-100"
              style={{ color: salon.primary_color }}
            >
              Real Transformations
            </span>
            <h2 className="text-2xl font-bold text-stone-900 mt-2">
              Before &amp; After Lookbook
            </h2>
            <p className="text-xs text-stone-500">
              Tap &quot;Compare Before&quot; or book the exact transformation in 1 click.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {lookbook.map((item) => {
            const showingBefore = Boolean(showBeforeId[item.id]);
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden flex flex-col justify-between"
              >
                <div className="relative h-52 bg-stone-100 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={showingBefore ? item.before_image_url : item.after_image_url}
                    alt={item.title}
                    onError={handleImageFallback}
                    className="w-full h-full object-cover transition-all duration-300"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-bold uppercase tracking-wider">
                    {showingBefore ? 'BEFORE' : 'AFTER GLOW'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setShowBeforeId((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-white/90 hover:bg-white text-stone-900 text-[10px] font-bold flex items-center gap-1 shadow-sm"
                  >
                    <Eye className="w-3 h-3" />
                    <span>{showingBefore ? 'Show After' : 'Compare Before'}</span>
                  </button>
                </div>

                <div className="p-4 space-y-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      {item.category} • {item.stylist_name}
                    </div>
                    <h3 className="font-bold text-sm text-stone-900 mt-0.5">{item.title}</h3>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                    <span className="font-black text-base text-stone-900">{item.price_label}</span>
                    <button
                      type="button"
                      onClick={() => onBookLook(item.service_id || item.category)}
                      className="px-3.5 py-1.5 rounded-xl text-white text-xs font-bold flex items-center gap-1 shadow-xs"
                      style={{ backgroundColor: salon.primary_color }}
                    >
                      <span>Book This Look</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Prepaid Salon Packages & Membership Wallets */}
      <section className="p-6 rounded-3xl bg-stone-900 text-white space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
              <Wallet className="w-3.5 h-3.5" />
              Prepaid Membership Wallets
            </span>
            <h2 className="text-xl sm:text-2xl font-bold mt-2">
              Save up to 25% with Multi-Session Salon Passes
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Sessions are tracked automatically by your mobile number across visits.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="tel"
              maxLength={10}
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="Check wallet by mobile..."
              className="px-3 py-2 rounded-xl bg-stone-800 border border-stone-700 text-xs text-white placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
        </div>

        {matchedWallets.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {matchedWallets.map((w) => (
              <div
                key={w.id}
                className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-700 flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-300">{w.package_title}</div>
                  <div className="text-[11px] text-stone-300">
                    {w.customer_name} • Expires {w.expires_at}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-black text-white">
                    {w.sessions_remaining}/{w.total_sessions}
                  </div>
                  <div className="text-[10px] text-emerald-400 font-bold">Sessions Left</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {purchasedWallet && (
          <div className="p-3.5 rounded-2xl bg-emerald-900/60 border border-emerald-500 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>
              <strong>{purchasedWallet.package_title}</strong> activated for{' '}
              <strong>{purchasedWallet.customer_name}</strong> ({purchasedWallet.sessions_remaining} sessions ready)!
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className="p-4 rounded-2xl bg-stone-800/90 border border-stone-700 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    {pkg.sessions_count} Sessions • {pkg.valid_days} Days
                  </span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <h3 className="font-bold text-sm text-white mt-1.5">{pkg.title}</h3>
                <p className="text-xs text-stone-400 mt-1">{pkg.description}</p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-stone-700">
                <span className="text-lg font-black text-white">
                  {formatCurrency(pkg.price, salon)}
                </span>
                <button
                  type="button"
                  onClick={() => setBuyingPkg(pkg)}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold"
                >
                  Activate Pass
                </button>
              </div>
            </div>
          ))}
        </div>

        {buyingPkg && (
          <form
            onSubmit={handleBuyPackage}
            className="p-4 rounded-2xl bg-stone-800 border border-amber-500/60 flex flex-col sm:flex-row items-center gap-3"
          >
            <div className="text-xs font-bold text-amber-300 flex-1">
              Activating: {buyingPkg.title} ({formatCurrency(buyingPkg.price, salon)})
            </div>
            <input
              type="text"
              required
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Your Full Name"
              className="w-full sm:w-44 px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white"
            />
            <input
              type="tel"
              required
              maxLength={10}
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="10-digit Mobile"
              className="w-full sm:w-40 px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-bold"
            >
              Confirm Wallet
            </button>
          </form>
        )}
      </section>
    </div>
  );
};
