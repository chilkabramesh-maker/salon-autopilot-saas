'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Salon } from '@/types';
import { buildWhatsAppUrl } from '@/lib/utils';
import { normalizeIndianPhone10 } from '@/lib/normalize';
import { motion } from 'framer-motion';
import { 
  ShieldCheck, 
  Lock, 
  Sparkles, 
  ArrowLeft, 
  Delete, 
  KeyRound, 
  MessageCircle, 
  Eye, 
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import Link from 'next/link';
import { SalonMonogram } from '@/components/LogoUploader';

interface AdminPinGateProps {
  salon: Salon;
  onUnlock: () => void;
  onUnlockWithRole?: (role: 'branch' | 'master' | 'receptionist') => void;
  expectedPin?: string;
  masterPin?: string;
  receptionistPin?: string;
  registeredPhone?: string;
  onPinReset?: (newPin: string) => Promise<void> | void;
  title?: string;
  subtitle?: string;
  badgeText?: string;
  isSuperAdmin?: boolean;
}

type ForgotStep = 0 | 1 | 2 | 3;

export const AdminPinGate: React.FC<AdminPinGateProps> = ({
  salon,
  onUnlock,
  onUnlockWithRole,
  expectedPin = '1234',
  masterPin,
  receptionistPin,
  registeredPhone,
  onPinReset,
  title,
  subtitle = 'Enter 4-digit Owner PIN to access AI Autopilot',
  badgeText = 'Owner Autopilot OS',
  isSuperAdmin = false,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Forgot PIN (Mobile + 6-digit OTP) state
  const [forgotStep, setForgotStep] = useState<ForgotStep>(0);
  const [enteredMobile, setEnteredMobile] = useState('');
  const [mobileError, setMobileError] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpAttempts, setOtpAttempts] = useState(0);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [showInstantOtp, setShowInstantOtp] = useState(false);
  const [newPinInput, setNewPinInput] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const targetPhone10 = normalizeIndianPhone10(
    registeredPhone || salon.owner_phone || salon.whatsapp_number
  );

  useEffect(() => {
    if (forgotStep === 0) {
      inputRef.current?.focus();
    }
  }, [forgotStep]);

  // 30-second cooldown lockout timer after 5 wrong PIN attempts
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const t = setInterval(() => {
      setLockoutSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [lockoutSeconds]);

  // 3-minute (180s) OTP countdown timer
  useEffect(() => {
    if (otpSecondsLeft <= 0) return;
    const t = setInterval(() => {
      setOtpSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [otpSecondsLeft]);

  const verifyPin = (candidate: string) => {
    if (lockoutSeconds > 0) return;
    if (masterPin && !isSuperAdmin && candidate === masterPin) {
      setWrongAttempts(0);
      onUnlockWithRole?.('master');
      onUnlock();
    } else if (receptionistPin && !isSuperAdmin && candidate === receptionistPin) {
      setWrongAttempts(0);
      onUnlockWithRole?.('receptionist');
      onUnlock();
    } else if (candidate === expectedPin) {
      setWrongAttempts(0);
      onUnlockWithRole?.('branch');
      onUnlock();
    } else {
      const nextWrong = wrongAttempts + 1;
      setWrongAttempts(nextWrong);
      setError(true);
      if (nextWrong >= 5) {
        setLockoutSeconds(30);
        setWrongAttempts(0);
      }
      setTimeout(() => {
        setPin('');
        setError(false);
        inputRef.current?.focus();
      }, 600);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (lockoutSeconds > 0) return;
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
    if (lockoutSeconds > 0 || pin.length >= 4) return;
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

  // Step 1: Verify Registered Mobile
  const handleVerifyMobile = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = enteredMobile.replace(/\D/g, '');
    const normalized10 = digits.length >= 10 ? digits.slice(-10) : digits;
    if (normalized10.length !== 10 || normalized10 !== targetPhone10) {
      setMobileError(
        isSuperAdmin
          ? 'Mobile number does not match registered Super-Admin'
          : 'Mobile number does not match registered salon owner'
      );
      return;
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(otp);
    setEnteredOtp('');
    setOtpError('');
    setOtpAttempts(0);
    setOtpSecondsLeft(180); // 3 minutes
    setShowInstantOtp(false);
    setMobileError('');
    setForgotStep(2);
  };

  // Step 2: Verify 6-Digit OTP
  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpSecondsLeft <= 0) {
      setOtpError('OTP expired. Please request a new OTP.');
      return;
    }
    if (enteredOtp.trim() === generatedOtp) {
      setOtpError('');
      setNewPinInput('');
      setForgotStep(3);
    } else {
      const nextAtt = otpAttempts + 1;
      setOtpAttempts(nextAtt);
      if (nextAtt >= 3) {
        setOtpError('Max 3 attempts reached. Please restart OTP verification.');
        setGeneratedOtp('');
      } else {
        setOtpError(`Incorrect OTP (${3 - nextAtt} attempt${3 - nextAtt === 1 ? '' : 's'} left)`);
      }
    }
  };

  // Step 3: Save New 4-Digit PIN
  const handleSaveNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPinInput.replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) return;
    setSavingPin(true);
    try {
      await onPinReset?.(clean);
      setForgotStep(0);
      onUnlock();
    } finally {
      setSavingPin(false);
    }
  };

  const otpMins = String(Math.floor(otpSecondsLeft / 60)).padStart(2, '0');
  const otpSecs = String(otpSecondsLeft % 60).padStart(2, '0');

  const otpWaHref = buildWhatsAppUrl(
    targetPhone10,
    `🔐 *${isSuperAdmin ? 'Master Super-Admin' : salon.name} PIN Reset OTP*\n\nYour 6-digit verification code is: *${generatedOtp}*\nValid for 3 minutes. Do not share this code.`
  );

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-4"
      onClick={() => forgotStep === 0 && inputRef.current?.focus()}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={error ? { x: [-8, 8, -6, 6, 0] } : { opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 mb-6">
          <Link
            href={isSuperAdmin ? '/' : `/?salon=${salon.slug}`}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg px-1.5 py-1 truncate"
          >
            <ArrowLeft className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">
              {isSuperAdmin ? 'Public Site' : `Back to ${salon.name} Public Website`}
            </span>
          </Link>
          <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold uppercase tracking-wider flex-shrink-0">
            {badgeText}
          </span>
        </div>

        <div className="text-center mb-6">
          {!isSuperAdmin ? (
            <div className="flex justify-center mb-3">
              <SalonMonogram
                salon={salon}
                sizeClass="w-12 h-12"
                logoHeightClass="h-12 w-auto max-w-[180px]"
              />
            </div>
          ) : (
            <div
              className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center text-white shadow-sm"
              style={{ backgroundColor: salon.primary_color }}
            >
              {forgotStep === 0 ? <Lock className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
            </div>
          )}
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {title || salon.name}
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            {forgotStep === 0
              ? subtitle
              : forgotStep === 1
              ? 'Step 1: Verify your registered 10-digit mobile'
              : forgotStep === 2
              ? 'Step 2: Enter 6-digit WhatsApp OTP'
              : 'Step 3: Create New 4-Digit PIN'}
          </p>
        </div>

        {forgotStep === 0 ? (
          <>
            {lockoutSeconds > 0 && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>Too many wrong attempts. Locked for {lockoutSeconds}s.</span>
              </div>
            )}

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
                disabled={lockoutSeconds > 0}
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
                  disabled={lockoutSeconds > 0}
                  onClick={() => handleDigitButton(digit)}
                  className="py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-base font-semibold text-slate-900 border border-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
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
                disabled={lockoutSeconds > 0}
                onClick={() => handleDigitButton('0')}
                className="py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-base font-semibold text-slate-900 border border-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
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

            <button
              type="button"
              onClick={() => {
                setForgotStep(1);
                setMobileError('');
              }}
              className="w-full mt-3 py-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
            >
              {isSuperAdmin
                ? 'Forgot Super-Admin PIN? Reset via Mobile OTP'
                : 'Forgot PIN? Reset via Mobile OTP'}
            </button>

            <p className="text-center text-[11px] text-slate-500 mt-2 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Keyboard-first &amp; mobile keypad ready
            </p>
          </>
        ) : forgotStep === 1 ? (
          <form
            onSubmit={handleVerifyMobile}
            onKeyDown={(e) => e.key === 'Escape' && setForgotStep(0)}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registered 10-Digit Mobile Number *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                autoFocus
                required
                value={enteredMobile}
                onChange={(e) => {
                  setEnteredMobile(e.target.value);
                  setMobileError('');
                }}
                placeholder="e.g. 9823045678"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {mobileError && (
                <p className="text-xs text-rose-600 font-semibold mt-1.5">{mobileError}</p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm"
            >
              Generate 6-Digit OTP
            </button>

            <button
              type="button"
              onClick={() => setForgotStep(0)}
              className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Back to PIN Login (Esc)
            </button>
          </form>
        ) : forgotStep === 2 ? (
          <form
            onSubmit={handleVerifyOtp}
            onKeyDown={(e) => e.key === 'Escape' && setForgotStep(0)}
            className="space-y-4"
          >
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-800">
                <span>OTP Expires in: {otpMins}:{otpSecs}</span>
                <span>Max 3 attempts</span>
              </div>

              <a
                href={otpWaHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <MessageCircle className="w-4 h-4 fill-white" />
                <span>Send OTP to My WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => setShowInstantOtp(!showInstantOtp)}
                className="w-full py-1.5 text-[11px] font-semibold text-emerald-800 hover:underline flex items-center justify-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showInstantOtp ? 'Hide Verification Code' : 'Show Instant Verification Code'}</span>
              </button>

              {showInstantOtp && generatedOtp && (
                <div className="p-2 rounded-lg bg-white border border-emerald-300 text-center font-mono font-black text-lg tracking-widest text-slate-900">
                  {generatedOtp}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Enter 6-Digit OTP *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                required
                value={enteredOtp}
                onChange={(e) => {
                  setEnteredOtp(e.target.value.replace(/\D/g, ''));
                  setOtpError('');
                }}
                placeholder="6-digit code"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center font-mono text-base font-bold tracking-widest text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {otpError && (
                <p className="text-xs text-rose-600 font-semibold mt-1.5">{otpError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={!generatedOtp || enteredOtp.length < 6}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              Verify OTP &amp; Continue
            </button>

            <button
              type="button"
              onClick={() => setForgotStep(1)}
              className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Restart Mobile Verification
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleSaveNewPin}
            onKeyDown={(e) => e.key === 'Escape' && setForgotStep(0)}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Create New 4-Digit Admin PIN *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                required
                value={newPinInput}
                onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder="e.g. 4321"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center font-mono text-xl font-bold tracking-widest text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingPin || newPinInput.length !== 4}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{savingPin ? 'Saving PIN...' : 'Save New PIN & Unlock'}</span>
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
};
