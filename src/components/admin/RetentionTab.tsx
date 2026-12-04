'use client';

import React, { useState, useEffect } from 'react';
import { Salon, LoyaltyRecord } from '@/types';
import { redeemLoyaltyCoupon } from '@/lib/storage';
import { formatINR, formatPhoneIndian, maskIndianPhone } from '@/lib/utils';
import confetti from 'canvas-confetti';
import {
  Gift,
  CheckCircle2,
  Trophy,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  Lock,
  ChevronDown,
  ChevronUp,
  Bot,
  CalendarClock,
  Share2,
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
  const minBill = salon.min_loyalty_bill_inr ?? 499;
  const isAutoEnabled = Boolean(salon.retention_auto_enabled);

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
    const lastMs = rec.last_visit_date ? new Date(rec.last_visit_date).getTime() : 0;
    const daysSince = nowMs && lastMs ? Math.floor((nowMs - lastMs) / 86400000) : 0;
    if (rec.coupon_redeemed) {
      return {
        label: 'REDEEMED (Locked)',
        cls: 'bg-slate-100 text-slate-700 border-slate-300',
      };
    }
    if ((rec.total_visits || 0) >= target) {
      return {
        label: '5-Visit VIP Unlocked',
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    }
    if (daysSince >= 35) {
      return {
        label: '35+ Day Referral Eligible',
        cls: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    }
    if (daysSince >= 28) {
      return {
        label: 'Regrowth Nudge Due',
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    }
    if ((rec.total_visits || 0) >= 2) {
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
  const safeRecords = Array.isArray(records) ? records : [];
  const filtered = safeRecords.filter((r) => {
    const name = (r.customer_name || 'Guest').toLowerCase();
    const phone = r.customer_phone || '';
    const coupon = (r.coupon_code || '').toLowerCase();
    return !q || name.includes(q) || phone.includes(q) || coupon.includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Header & Hands-Free Automation Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
            <Gift className="w-5 h-5 text-indigo-600" />
            <span>Retention CRM &amp; Automated WhatsApp Business Loop</span>
          </h2>
          <p className="text-xs text-slate-600">
            Min Stamp Spend {formatINR(minBill)} • 20% Reward Cap • 24h Cooldown • Min Referral Bill {formatINR(salon.min_referral_bill_inr ?? 799)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${
              isAutoEnabled
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>
              Automated WhatsApp Retention: {isAutoEnabled ? 'ON (Hands-Free)' : 'OFF (Configure in Settings)'}
            </span>
          </span>
          <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>4 Anti-Scam Gates Active</span>
          </span>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-2">
          <Gift className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">
            {safeRecords.length === 0
              ? 'No customer loyalty records yet'
              : 'No clients match your search'}
          </p>
          <p className="text-xs text-slate-500">
            Loyalty stamps and automated 3-Touch WhatsApp regrowth schedules appear here automatically after completed chair sessions.
          </p>
        </div>
      ) : (
        <>
          {/* Full Retention CRM Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Client &amp; Phone</th>
                  <th className="py-3 px-4">Verified Visits</th>
                  <th className="py-3 px-4">Last Treatment &amp; Date</th>
                  <th className="py-3 px-4">Next Auto WhatsApp</th>
                  <th className="py-3 px-4">Delivery Status</th>
                  <th className="py-3 px-4">VIP Coupon (20% Cap)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((rec) => {
                  const visits = rec.total_visits || 0;
                  const spend = rec.total_spend || 0;
                  const rewardCap = Math.round(spend * 0.2);
                  const isUnlocked = visits >= target;
                  const isRedeemed = Boolean(rec.coupon_redeemed);
                  const displayPhone = salon.privacy_mask_phones
                    ? maskIndianPhone(rec.customer_phone || '', true)
                    : formatPhoneIndian(rec.customer_phone || '');
                  const nextDate = rec.next_nudge_date || 'Auto-Scheduled (+28d)';
                  const deliveryStatus =
                    rec.nudge_status || (isAutoEnabled ? 'Scheduled' : 'Pending Automation');

                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{rec.customer_name || 'Guest'}</div>
                        <div className="font-mono text-[11px] text-slate-500">{displayPhone || '—'}</div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {visits} / {target}
                        <div className="text-[10px] font-medium text-slate-500">
                          Spend: {formatINR(spend)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <div className="font-semibold">{rec.last_treatment || 'Salon Treatment'}</div>
                        <div className="text-[10px] text-slate-500">{rec.last_visit_date || '—'}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="w-3.5 h-3.5 text-indigo-500" />
                          {nextDate}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            deliveryStatus.includes('Auto-Sent') || deliveryStatus === 'Delivered'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          }`}
                        >
                          {deliveryStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {isUnlocked ? (
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono font-bold text-[11px] ${
                                isRedeemed ? 'line-through text-slate-400' : 'text-emerald-700'
                              }`}
                            >
                              {rec.coupon_code || `VIP-${(rec.customer_phone || '000').slice(-3)}`}
                            </span>
                            {!isRedeemed && (
                              <span className="text-[10px] text-slate-500">(Cap {formatINR(rewardCap)})</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {Math.max(0, target - visits)} visits left
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Detailed Loyalty & Audit Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((rec) => {
              const badge = getStatusBadge(rec);
              const visits = rec.total_visits || 0;
              const spend = rec.total_spend || 0;
              const rewardCap = Math.round(spend * 0.2);
              const pct = Math.min(100, (visits / target) * 100);
              const isUnlocked = visits >= target;
              const isRedeemed = Boolean(rec.coupon_redeemed);
              const coupon = rec.coupon_code || `VIP-FREE-${(rec.customer_phone || '000').slice(-3)}`;
              const token = rec.coupon_token || `TOK-${(rec.customer_phone || '0000').slice(-4)}XY`;
              const expiresAt = rec.coupon_expires_at || '30 days from unlock';
              const auditOpen = expandedAuditId === rec.id;

              return (
                <div
                  key={rec.id}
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
                          <h3 className="font-bold text-base text-slate-900">
                            {rec.customer_name || 'Guest'}
                          </h3>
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
                          {salon.privacy_mask_phones
                            ? maskIndianPhone(rec.customer_phone || '', true)
                            : formatPhoneIndian(rec.customer_phone || '')}{' '}
                          • Last visit: {rec.last_visit_date || '—'}
                        </p>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-700 flex items-center gap-1">
                          <Trophy className="w-3.5 h-3.5 text-amber-500" />
                          {visits} / {target} Verified Visits
                        </span>
                        <span className="text-slate-900 font-bold">
                          Total Spend: {formatINR(spend)}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full transition-all duration-500 ${
                            isRedeemed
                              ? 'bg-slate-400'
                              : isUnlocked
                              ? 'bg-emerald-500'
                              : 'bg-amber-500'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Single-Use Coupon Box (with 20% Reward Cap) */}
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
                                  : `Token: ${token} • Exp: ${expiresAt} • 20% Cap: ${formatINR(rewardCap)}`}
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
                              type="button"
                              onClick={() => handleRedeem(rec.id)}
                              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1 flex-shrink-0"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Verify &amp; Redeem</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Referral Pass & Audit Log */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Share2 className="w-3 h-3 text-indigo-500" />
                        Referral Code: <strong className="font-mono text-slate-800">{rec.referral_code || `REF-${(rec.customer_phone || '0000').slice(-4)}`}</strong>
                      </span>
                      <span>
                        Next Auto Msg: <strong>{rec.next_nudge_date || 'Scheduled'}</strong>
                      </span>
                    </div>

                    {rec.qualifying_visits_audit && rec.qualifying_visits_audit.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setExpandedAuditId(auditOpen ? null : rec.id)}
                          className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 rounded px-1"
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
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
