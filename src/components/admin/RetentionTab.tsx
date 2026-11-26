'use client';

import React, { useState, useEffect } from 'react';
import { Salon, LoyaltyRecord } from '@/types';
import { redeemLoyaltyCoupon } from '@/lib/storage';
import { formatINR, formatPhoneIndian, buildWhatsAppUrl } from '@/lib/utils';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { 
  Gift, 
  MessageCircle, 
  CheckCircle2, 
  Trophy, 
  Clock, 
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  Lock,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface RetentionTabProps {
  salon: Salon;
  records: LoyaltyRecord[];
  searchQuery?: string;
  onRefresh: () => void;
}

export const RetentionTab: React.FC<RetentionTabProps> = ({
  salon,
  records,
  searchQuery = '',
  onRefresh,
}) => {
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);

  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  const target = salon.loyalty_target_visits || 5;
  const minBill = salon.min_loyalty_bill_inr ?? 300;

  const handleRedeem = async (id: string) => {
    await redeemLoyaltyCoupon(id);
    try {
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
    } catch {
      // ignore
    }
    onRefresh();
  };

  const getStatusBadge = (rec: LoyaltyRecord) => {
    const daysSince = nowMs
      ? Math.floor((nowMs - new Date(rec.last_visit_date).getTime()) / (1000 * 60 * 60 * 24))
      : 0;
    if (rec.coupon_redeemed) {
      return {
        label: 'REDEEMED (Locked)',
        cls: 'bg-slate-100 text-slate-700 border-slate-300',
      };
    }
    if (rec.total_visits >= target) {
      return {
        label: '5-Visit VIP Unlocked',
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    }
    if (daysSince >= 30) {
      return {
        label: '30-Day Rebook Due',
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    }
    if (rec.total_visits >= 2) {
      return {
        label: 'Regular',
        cls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      };
    }
    return {
      label: 'New',
      cls: 'bg-slate-100 text-slate-700 border-slate-200',
    };
  };

  const q = searchQuery.trim().toLowerCase();
  const filtered = records.filter(
    (r) =>
      !q ||
      r.customer_name.toLowerCase().includes(q) ||
      r.customer_phone.includes(q) ||
      (r.coupon_code && r.coupon_code.toLowerCase().includes(q))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
            <Gift className="w-5 h-5 text-indigo-600" />
            <span>5-Visit Loyalty &amp; Anti-Fraud Shield</span>
          </h2>
          <p className="text-xs text-slate-600">
            Min Bill {formatINR(minBill)} • 24h per-phone lock • Single-use tokens with 30-day expiry
          </p>
        </div>

        <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5 self-start">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          Anti-Scheme Shield Active
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((rec, idx) => {
          const badge = getStatusBadge(rec);
          const pct = Math.min(100, (rec.total_visits / target) * 100);
          const isUnlocked = rec.total_visits >= target;
          const isRedeemed = Boolean(rec.coupon_redeemed);
          const coupon = rec.coupon_code || `VIP-FREE-${rec.customer_phone.slice(-3)}`;
          const token = rec.coupon_token || `TOK-${rec.customer_phone.slice(-4)}XY`;
          const expiresAt = rec.coupon_expires_at || '30 days from unlock';
          const auditOpen = expandedAuditId === rec.id;

          const waVipMessage = [
            `🎉 *CONGRATULATIONS ${rec.customer_name.toUpperCase()}!*`,
            `You just unlocked your *5-Visit VIP Reward* at *${salon.name}*!`,
            `🎁 *Reward:* ${salon.loyalty_reward_text}`,
            `🎟️ *Single-Use Coupon:* ${coupon} (Token: ${token})`,
            `⏳ *Valid Until:* ${expiresAt}`,
            `Show this message at the desk to verify & redeem (single-use only).`,
          ].join('\n');

          const waRebookMessage = [
            `Hi ${rec.customer_name}! 👋 We miss you at *${salon.name}*.`,
            `You are at *${rec.total_visits}/${target} visits* toward your *${salon.loyalty_reward_text}*!`,
            `Book your next session online to reserve your chair.`,
          ].join('\n');

          const waHref = buildWhatsAppUrl(
            rec.customer_phone,
            isUnlocked && !isRedeemed ? waVipMessage : waRebookMessage
          );

          return (
            <motion.div
              key={rec.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className={`p-5 rounded-2xl border bg-white shadow-sm flex flex-col justify-between gap-4 ${
                isRedeemed
                  ? 'border-slate-200 opacity-90'
                  : isUnlocked
                  ? 'border-emerald-200 ring-1 ring-emerald-500/15'
                  : 'border-slate-200'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-base text-slate-900">{rec.customer_name}</h3>
                      {rec.fraud_flag && (
                        <span
                          title={rec.fraud_flag}
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1"
                        >
                          <ShieldAlert className="w-3 h-3" />
                          Audit Check
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 font-medium">
                      {formatPhoneIndian(rec.customer_phone)} • Last visit: {rec.last_visit_date}
                    </p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>

                {/* Animated Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700 flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5 text-amber-500" />
                      {rec.total_visits} / {target} Verified Visits
                    </span>
                    <span className="text-slate-900 font-bold">
                      Total Spend: {formatINR(rec.total_spend || 0)}
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.7, ease: 'easeOut' }}
                      className={`h-full rounded-full ${
                        isRedeemed
                          ? 'bg-slate-400'
                          : isUnlocked
                          ? 'bg-emerald-500'
                          : 'bg-amber-500'
                      }`}
                    />
                  </div>
                </div>

                {/* Single-Use Coupon Box */}
                {isUnlocked && (
                  <div
                    className={`p-3 rounded-xl border space-y-2 ${
                      isRedeemed
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-emerald-50/70 border-emerald-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {isRedeemed ? (
                          <Lock className="w-4 h-4 text-slate-500" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-emerald-600" />
                        )}
                        <div>
                          <span className="text-[10px] font-semibold uppercase text-slate-600 block">
                            {isRedeemed
                              ? 'Permanently Locked (Used)'
                              : `Token: ${token} • Exp: ${expiresAt}`}
                          </span>
                          <span
                            className={`font-mono font-bold text-sm ${
                              isRedeemed ? 'line-through text-slate-500' : 'text-emerald-900'
                            }`}
                          >
                            {coupon}
                          </span>
                        </div>
                      </div>

                      {isRedeemed ? (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold uppercase">
                          REDEEMED
                        </span>
                      ) : (
                        <button
                          onClick={() => handleRedeem(rec.id)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1 flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Verify &amp; Redeem</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* 5-Visit Audit Log Toggle */}
                {rec.qualifying_visits_audit && rec.qualifying_visits_audit.length > 0 && (
                  <div>
                    <button
                      onClick={() => setExpandedAuditId(auditOpen ? null : rec.id)}
                      className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded px-1"
                    >
                      {auditOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>View {rec.qualifying_visits_audit.length} Qualifying Visit Audit Log</span>
                    </button>
                    {auditOpen && (
                      <div className="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-[11px]">
                        {rec.qualifying_visits_audit.map((a, i) => (
                          <div key={i} className="flex items-center justify-between text-slate-600">
                            <span>
                              #{i + 1} • {a.date} ({a.booking_id})
                            </span>
                            <span className="font-bold text-slate-900">{formatINR(a.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                {isUnlocked && !isRedeemed ? (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <MessageCircle className="w-4 h-4 fill-white" />
                    <span>Send Free Service Coupon on WhatsApp</span>
                  </a>
                ) : (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Send WhatsApp Rebook Nudge</span>
                  </a>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
