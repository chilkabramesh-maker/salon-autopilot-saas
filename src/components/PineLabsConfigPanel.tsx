'use client';

import React, { useState } from 'react';
import { Salon } from '@/types';
import { ShieldCheck, Copy, Check, Landmark, KeyRound } from 'lucide-react';

interface PineLabsConfigPanelProps {
  salon: Partial<Salon>;
  onChange: (updates: Partial<Salon>) => void;
  originUrl?: string;
}

export const PineLabsConfigPanel: React.FC<PineLabsConfigPanelProps> = ({
  salon,
  onChange,
  originUrl = '',
}) => {
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [secretInput, setSecretInput] = useState('');
  const [webhookSecretInput, setWebhookSecretInput] = useState('');

  const webhookUrl = `${originUrl || (typeof window !== 'undefined' ? window.location.origin : '')}/api/webhooks/pinelabs`;
  const mode = salon.pinelabs_payment_mode || 'pay_at_salon';

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <Landmark className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900">
              Pine Labs Online (Plural) — Direct-to-Owner Bank
            </h4>
            <p className="text-[10px] text-slate-500">
              100% of funds settle T+1 directly into salon owner&apos;s bank account. Zero auto-splits.
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(salon.pinelabs_enabled)}
            onChange={(e) => onChange({ pinelabs_enabled: e.target.checked })}
            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
          <span className="text-xs font-bold text-slate-800">
            {salon.pinelabs_enabled ? 'Online Gateway ON' : 'Gateway OFF'}
          </span>
        </label>
      </div>

      {/* Collection Mode */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {[
          { id: 'pay_at_salon', label: 'Pay at Salon Only', desc: 'Zero online collection' },
          { id: 'booking_advance', label: 'Mandatory Booking Advance', desc: 'Flat ₹ or % deposit' },
          { id: 'full_prepayment', label: '100% Full Prepayment', desc: 'Full bill paid upfront' },
        ].map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() =>
              onChange({
                pinelabs_payment_mode: opt.id as Salon['pinelabs_payment_mode'],
                pinelabs_enabled: opt.id !== 'pay_at_salon' ? true : salon.pinelabs_enabled,
              })
            }
            className={`p-2.5 rounded-xl border text-left transition-all ${
              mode === opt.id
                ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="text-[11px] font-bold text-slate-900">{opt.label}</div>
            <div className="text-[10px] text-slate-500">{opt.desc}</div>
          </button>
        ))}
      </div>

      {mode === 'booking_advance' && (
        <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-white border border-slate-200">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Advance Type
            </label>
            <select
              value={salon.pinelabs_advance_type || 'flat'}
              onChange={(e) =>
                onChange({ pinelabs_advance_type: e.target.value as 'flat' | 'percent' })
              }
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
            >
              <option value="flat">Flat Amount ({salon.currency_symbol || '₹'})</option>
              <option value="percent">Percentage (%)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Advance Value ({salon.pinelabs_advance_type === 'percent' ? '%' : salon.currency_symbol || '₹'})
            </label>
            <input
              type="number"
              min={1}
              value={salon.pinelabs_advance_amount ?? 199}
              onChange={(e) => onChange({ pinelabs_advance_amount: Number(e.target.value) || 199 })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
            />
          </div>
        </div>
      )}

      {/* Gateway Fee Rule */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChange({ pinelabs_fee_rule: 'absorb' })}
          className={`p-2.5 rounded-xl border text-left text-xs ${
            (salon.pinelabs_fee_rule || 'absorb') === 'absorb'
              ? 'bg-indigo-50 border-indigo-400 font-bold text-indigo-900'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
        >
          Salon Absorbs Gateway Fee (UPI 0% MDR)
        </button>
        <button
          type="button"
          onClick={() => onChange({ pinelabs_fee_rule: 'convenience_fee' })}
          className={`p-2.5 rounded-xl border text-left text-xs ${
            salon.pinelabs_fee_rule === 'convenience_fee'
              ? 'bg-indigo-50 border-indigo-400 font-bold text-indigo-900'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
        >
          Add Platform Convenience Fee (+1.5% on Cards)
        </button>
      </div>

      {/* Merchant Credentials */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-white border border-slate-200">
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Pine Labs Merchant ID
          </label>
          <input
            type="text"
            value={salon.pinelabs_merchant_id || ''}
            onChange={(e) => onChange({ pinelabs_merchant_id: e.target.value })}
            placeholder="e.g. 104829 (blank = Sandbox)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Client ID / Access Code
          </label>
          <input
            type="text"
            value={salon.pinelabs_client_id || ''}
            onChange={(e) => onChange({ pinelabs_client_id: e.target.value })}
            placeholder="Plural Access Code"
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center gap-1">
            <KeyRound className="w-3 h-3 text-amber-600" />
            Client Secret (Server-Encrypted)
          </label>
          <input
            type="password"
            value={secretInput}
            onChange={(e) => {
              setSecretInput(e.target.value);
              if (e.target.value) onChange({ pinelabs_client_secret_enc: e.target.value });
            }}
            placeholder={salon.pinelabs_client_secret_enc ? '•••••••••••• (Stored)' : 'Enter Client Secret'}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            Webhook Secret (HMAC-SHA256)
          </label>
          <input
            type="password"
            value={webhookSecretInput}
            onChange={(e) => {
              setWebhookSecretInput(e.target.value);
              if (e.target.value) onChange({ pinelabs_webhook_secret_enc: e.target.value });
            }}
            placeholder={salon.pinelabs_webhook_secret_enc ? '•••••••••••• (Stored)' : 'Enter Webhook Secret'}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
        </div>
      </div>

      {/* Webhook URL Copy */}
      <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900 text-white text-[11px]">
        <div className="truncate font-mono">
          <span className="text-emerald-400 font-bold mr-1.5">WEBHOOK:</span>
          {webhookUrl}
        </div>
        <button
          type="button"
          onClick={handleCopyWebhook}
          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center gap-1 flex-shrink-0"
        >
          {copiedWebhook ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
    </div>
  );
};
