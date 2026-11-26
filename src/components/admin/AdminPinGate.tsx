'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Salon } from '@/types';
import { motion } from 'framer-motion';
import { ShieldCheck, Lock, Sparkles, ArrowLeft, Delete } from 'lucide-react';
import Link from 'next/link';

interface AdminPinGateProps {
  salon: Salon;
  onUnlock: () => void;
  expectedPin?: string;
  title?: string;
  subtitle?: string;
  badgeText?: string;
}

export const AdminPinGate: React.FC<AdminPinGateProps> = ({
  salon,
  onUnlock,
  expectedPin = '1234',
  title,
  subtitle = 'Enter 4-digit Owner PIN to access AI Autopilot',
  badgeText = 'Owner Autopilot OS',
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus hidden/real numeric input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const verifyPin = (candidate: string) => {
    if (candidate === expectedPin) {
      onUnlock();
    } else {
      setError(true);
      setTimeout(() => {
        setPin('');
        setError(false);
        inputRef.current?.focus();
      }, 600);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
    setPin(digits);
    setError(false);
    if (digits.length === 4) {
      verifyPin(digits);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setPin('');
      setError(false);
    } else if (e.key === 'Enter' && pin.length === 4) {
      e.preventDefault();
      verifyPin(pin);
    }
  };

  const handleDigitButton = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError(false);
    inputRef.current?.focus();
    if (next.length === 4) {
      verifyPin(next);
    }
  };

  const handleBackspace = () => {
    setPin((p) => p.slice(0, -1));
    setError(false);
    inputRef.current?.focus();
  };

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-4"
      onClick={() => inputRef.current?.focus()}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={error ? { x: [-8, 8, -6, 6, 0] } : { opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <Link
            href={`/?salon=${salon.slug}`}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg px-1.5 py-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Public Site</span>
          </Link>
          <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold uppercase tracking-wider">
            {badgeText}
          </span>
        </div>

        <div className="text-center mb-6">
          <div
            className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center text-white shadow-sm"
            style={{ backgroundColor: salon.primary_color }}
          >
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {title || salon.name}
          </h1>
          <p className="text-xs text-slate-600 mt-1">{subtitle}</p>
        </div>

        {/* Real Input for Physical Keyboard + Mobile Numeric Keypad */}
        <div
          className="relative mb-6 cursor-text"
          onClick={() => inputRef.current?.focus()}
        >
          <input
            ref={inputRef}
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={4}
            value={pin}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            aria-label="4-digit PIN"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />

          <div className="grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((idx) => {
              const char = pin[idx];
              const isFocused = pin.length === idx;
              return (
                <div
                  key={idx}
                  className={`h-14 rounded-xl border-2 flex items-center justify-center text-xl font-bold transition-all ${
                    error
                      ? 'border-rose-400 bg-rose-50 text-rose-700'
                      : char
                      ? 'border-indigo-500 bg-indigo-50/40 text-slate-900'
                      : isFocused
                      ? 'border-indigo-400 bg-white ring-2 ring-indigo-500/20 text-slate-400'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
                  }`}
                >
                  {char ? '•' : ''}
                </div>
              );
            })}
          </div>
          <p className="text-center text-[11px] text-slate-500 mt-2">
            Type PIN on keyboard (Esc to clear) or tap below
          </p>
        </div>

        {/* Optional On-Screen Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigitButton(digit)}
              className="py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-base font-semibold text-slate-900 border border-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError(false);
              inputRef.current?.focus();
            }}
            className="py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-500 border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigitButton('0')}
            className="py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-base font-semibold text-slate-900 border border-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Demo Login */}
        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={onUnlock}
          className="w-full py-3 rounded-xl font-bold text-sm text-white shadow-sm flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          style={{ backgroundColor: salon.primary_color }}
        >
          <Sparkles className="w-4 h-4" />
          <span>Quick Demo Login (PIN: {expectedPin})</span>
        </motion.button>

        <p className="text-center text-[11px] text-slate-500 mt-3 flex items-center justify-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          Keyboard-first &amp; mobile keypad ready
        </p>
      </motion.div>
    </div>
  );
};
