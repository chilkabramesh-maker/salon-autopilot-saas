'use client';

import React, { useState, useEffect } from 'react';
import { Salon, LoyaltyRecord } from '@/types';
import { lookupLoyalty } from '@/lib/storage';
import { SalonMonogram } from './LogoUploader';
import { X, Gift, Sparkles, Check, ArrowRight, Award, Trophy, Lock } from 'lucide-react';
import confetti from 'canvas-confetti';

interface LoyaltyModalProps {
  isOpen: boolean;
  onClose: () => void;
  salon: Salon;
  onBookNextVisit: () => void;
}

export const LoyaltyModal: React.FC<LoyaltyModalProps> = ({
  isOpen,
  onClose,
  salon,
  onBookNextVisit,
}) => {
  const [phone, setPhone] = useState('');
  const [searched, setSearched] = useState(false);
  const [record, setRecord] = useState<LoyaltyRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [showTweakBox, setShowTweakBox] = useState(false);
  const [tweakNote, setTweakNote] = useState('');
  const [tweakSent, setTweakSent] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleLookup = async (inputPhone?: string) => {
    const query = inputPhone || phone;
    const clean = query.replace(/\D/g, '').slice(-10);
    if (clean.length < 10) return;

    setLoading(true);
    try {
      const res = await lookupLoyalty(salon.id, clean);
      setRecord(res);
      setSearched(true);

      const target = salon.loyalty_target_visits || 5;
      if (res && res.total_visits >= target) {
        // Trigger celebratory reward confetti!
        try {
          confetti({
            particleCount: 70,
            spread: 60,
            origin: { y: 0.6 },
          });
        } catch {
          // ignore
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const setDemoPhone = (num: string) => {
    setPhone(num);
    handleLookup(num);
  };

  const targetVisits = salon.loyalty_target_visits || 5;
  const currentVisits = record ? record.total_visits : 0;
  const isRedeemed = Boolean(record?.coupon_redeemed);
  const isRewardUnlocked = currentVisits >= targetVisits && !isRedeemed;
  const visitsLeft = Math.max(0, targetVisits - currentVisits);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-stone-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div 
          className="relative px-6 pt-6 pb-5 text-white flex items-start justify-between"
          style={{
            background: `linear-gradient(135deg, ${salon.primary_color} 0%, #1e293b 100%)`
          }}
        >
          <div className="flex items-center gap-3">
            <SalonMonogram
              salon={salon}
              sizeClass="w-12 h-12"
              logoHeightClass="h-11 w-auto max-w-[150px]"
              onDarkBg
            />
            <div>
              <div className="flex items-center gap-1.5 text-xs text-amber-200 font-semibold tracking-wider uppercase">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Loyalty Club</span>
              </div>
              <h2 className="text-xl font-bold">{salon.name}</h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Phone Lookup Form */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1.5">
              Enter 10-Digit WhatsApp Number
            </label>
            <div className="relative flex items-center">
              <div className="absolute left-3 flex items-center pointer-events-none text-stone-400 gap-1 text-sm font-semibold">
                <span>🇮🇳 +91</span>
              </div>
              <input
                type="tel"
                maxLength={10}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, ''));
                  setSearched(false);
                }}
                onKeyDown={(e) => e.key === 'Enter' && handleLookup()}
                placeholder="98765 43210"
                className="w-full pl-20 pr-24 py-3 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 font-semibold text-base focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-all"
              />
              <button
                type="button"
                onClick={() => handleLookup()}
                disabled={loading || phone.length < 10}
                className="absolute right-1.5 px-3.5 py-2 rounded-lg text-xs font-bold text-white transition-all disabled:opacity-50"
                style={{ backgroundColor: salon.primary_color }}
              >
                {loading ? 'Checking...' : 'Check'}
              </button>
            </div>

            {/* Demo Quick Pills */}
            <div className="flex items-center gap-2 mt-2.5">
              <span className="text-[11px] text-stone-400 font-medium">Demo Numbers:</span>
              <button
                type="button"
                onClick={() => setDemoPhone('9876543210')}
                className="px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors"
              >
                4 Visits
              </button>
              <button
                type="button"
                onClick={() => setDemoPhone('9123456780')}
                className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors"
              >
                5 Visits (Claim!)
              </button>
            </div>
          </div>

          {/* Reward Status Card */}
          {searched ? (
            <div className="space-y-4">
              {/* Stamp Card Card */}
              <div className="p-4 rounded-xl bg-gradient-to-br from-amber-50/70 to-orange-50/50 border border-amber-200/80">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-stone-900">
                      {record ? record.customer_name : 'New VIP Member'}
                    </h3>
                    <p className="text-xs text-stone-500">
                      {record ? `${record.total_visits} verified visits` : 'No prior visits recorded'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      <Trophy className="w-3 h-3 text-amber-600" />
                      {currentVisits} / {targetVisits} Stamps
                    </span>
                  </div>
                </div>

                {/* 5-Stamp Visual Circles */}
                <div className="grid grid-cols-5 gap-2 my-4">
                  {Array.from({ length: targetVisits }).map((_, index) => {
                    const isStamped = index < currentVisits;
                    const isLast = index === targetVisits - 1;

                    return (
                      <div
                        key={index}
                        className={`aspect-square rounded-xl flex flex-col items-center justify-center border-2 transition-all ${
                          isStamped
                            ? 'bg-amber-500 border-amber-600 text-white shadow-md scale-105'
                            : isLast
                            ? 'bg-amber-100/50 border-dashed border-amber-400 text-amber-700 animate-pulse'
                            : 'bg-white border-dashed border-stone-300 text-stone-300'
                        }`}
                      >
                        {isStamped ? (
                          <Check className="w-5 h-5 stroke-[3]" />
                        ) : isLast ? (
                          <Gift className="w-5 h-5" />
                        ) : (
                          <span className="text-xs font-bold text-stone-400">{index + 1}</span>
                        )}
                        <span className="text-[9px] font-bold mt-0.5">
                          {isLast ? 'Reward' : `Visit ${index + 1}`}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Milestone Message */}
                {isRedeemed ? (
                  <div className="p-3 rounded-lg bg-stone-100 border border-stone-300 text-stone-700 flex items-start gap-2.5">
                    <Lock className="w-5 h-5 text-stone-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-stone-800">
                        Coupon Already Redeemed
                      </h4>
                      <p className="text-xs mt-0.5">
                        Your 5-visit reward ({record?.coupon_code || 'VIP-FREE'}) has been verified and locked as REDEEMED.
                      </p>
                    </div>
                  </div>
                ) : isRewardUnlocked ? (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 flex items-start gap-2.5">
                    <Award className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                        🎉 Reward Unlocked!
                      </h4>
                      <p className="text-xs font-semibold mt-0.5">
                        You have earned: <span className="underline">{salon.loyalty_reward_text}</span>
                      </p>
                      <p className="text-[11px] text-emerald-700 mt-1">
                        Single-use coupon <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-emerald-300">{record?.coupon_code || `VIP-${phone.slice(-4)}`}</span> • Exp: {record?.coupon_expires_at || '30 days'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-white border border-amber-200 text-stone-700 text-xs">
                    <span className="font-bold text-amber-700">
                      {visitsLeft === 1 ? 'Just 1 more visit' : `${visitsLeft} more visits`}
                    </span>{' '}
                    to unlock: <span className="font-semibold text-stone-900">{salon.loyalty_reward_text}</span>.
                  </div>
                )}
              </div>

              {/* Touch 1: 2-Hour Check-In & Private Feedback Shield */}
              {record && record.total_visits > 0 && (
                <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-2.5">
                  <div className="text-xs font-bold text-stone-900">
                    How are you loving your look today?
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={
                        salon.google_review_url ||
                        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${salon.name} ${salon.city}`)}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold text-center shadow-2xs"
                    >
                      Loved It! ✨
                    </a>
                    <button
                      type="button"
                      onClick={() => setShowTweakBox((v) => !v)}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-amber-50 text-stone-800 border border-stone-200 text-xs font-bold text-center"
                    >
                      Needs Tweaking 💬
                    </button>
                  </div>
                  {showTweakBox && (
                    <div className="pt-1 space-y-2">
                      <textarea
                        rows={2}
                        value={tweakNote}
                        onChange={(e) => setTweakNote(e.target.value)}
                        placeholder="Tell our Branch Manager privately so we can fix it right away..."
                        className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900"
                      />
                      {tweakSent ? (
                        <p className="text-[11px] font-semibold text-emerald-700">
                          Private alert sent to {salon.name} Branch Manager. Thank you!
                        </p>
                      ) : (
                        <button
                          type="button"
                          disabled={!tweakNote.trim()}
                          onClick={async () => {
                            await fetch('/api/cron/retention-nudges', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                salonId: salon.id,
                                salonName: salon.name,
                                eventType: 'needs_tweaking',
                                customerName: record.customer_name,
                                customerPhone: record.customer_phone,
                                branchManagerWhatsapp: salon.branch_manager_whatsapp || salon.whatsapp_number,
                                feedbackNote: tweakNote.trim(),
                                phoneNumberId: salon.whatsapp_phone_number_id,
                                accessToken: salon.whatsapp_access_token_enc,
                                n8nWebhookUrl: salon.n8n_retention_webhook_url,
                              }),
                            });
                            setTweakSent(true);
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-bold disabled:opacity-40"
                        >
                          Send Private Alert to Manager
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Touch 3: Gift a Friend VIP Referral Pass */}
              {record && record.total_visits > 0 && (
                <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-indigo-950">Gift a Friend ₹200 VIP Pass</div>
                    <div className="text-[10px] text-indigo-700">
                      First-time visitors • Min bill ₹{salon.min_referral_bill_inr ?? 799}+
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const code = record.referral_code || `REF-${(record.customer_phone || '0000').slice(-4)}`;
                      navigator.clipboard?.writeText(code);
                      setCopiedRef(true);
                      setTimeout(() => setCopiedRef(false), 2000);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-mono font-bold"
                  >
                    {copiedRef ? 'Copied ✓' : record.referral_code || `REF-${(record.customer_phone || '0000').slice(-4)}`}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-stone-600 text-xs leading-relaxed">
              <h4 className="font-bold text-stone-800 mb-1 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                How the Loyalty Club Works:
              </h4>
              <ul className="space-y-1.5 list-disc list-inside text-stone-600">
                <li>Every visit booked via your WhatsApp number gets 1 stamp.</li>
                <li>Reach <span className="font-bold text-stone-900">{targetVisits} visits</span> to unlock <span className="font-bold text-amber-800">{salon.loyalty_reward_text}</span>.</li>
                <li>Zero membership fees, no passwords to remember.</li>
              </ul>
            </div>
          )}
        </div>

        {/* Footer Action */}
        <div className="p-4 bg-stone-50 border-t border-stone-100 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-stone-600 hover:text-stone-900 text-xs font-semibold"
          >
            Close
          </button>
          <button
            onClick={() => {
              onClose();
              onBookNextVisit();
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold shadow-md hover:opacity-95"
            style={{ backgroundColor: salon.primary_color }}
          >
            <span>Book Next Visit</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
