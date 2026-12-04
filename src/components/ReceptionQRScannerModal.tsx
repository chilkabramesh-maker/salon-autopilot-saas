'use client';

import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, X, KeyRound, AlertCircle, ShieldCheck } from 'lucide-react';
import { parseReceptionQrUrl } from '@/lib/utils';

interface ReceptionQRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  salonName: string;
  primaryColor: string;
  onQrScanned: (payload: { deskCode: string; salonSlug?: string; branchId?: string; method: 'in_app_scanner' | 'desk_code_pin' }) => void;
}

export const ReceptionQRScannerModal: React.FC<ReceptionQRScannerModalProps> = ({
  isOpen,
  onClose,
  salonName,
  primaryColor,
  onQrScanned,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState('');
  const [manualDeskCode, setManualDeskCode] = useState('');
  const [codeError, setCodeError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    let timerId: number | undefined;

    const stopStream = () => {
      if (timerId) window.clearInterval(timerId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    const startCamera = async () => {
      setCameraError('');
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API is unavailable on this browser. Enter the 4-Digit Desk Code below.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> } }).BarcodeDetector;
        const detector = BarcodeDetectorCtor ? new BarcodeDetectorCtor({ formats: ['qr_code'] }) : null;

        timerId = window.setInterval(async () => {
          if (!active || !videoRef.current || videoRef.current.readyState < 2) return;
          try {
            let decodedText: string | undefined;
            if (detector) {
              const codes = await detector.detect(videoRef.current);
              decodedText = codes[0]?.rawValue;
            }
            if (!decodedText && canvasRef.current) {
              const vw = videoRef.current.videoWidth;
              const vh = videoRef.current.videoHeight;
              if (vw > 0 && vh > 0) {
                canvasRef.current.width = vw;
                canvasRef.current.height = vh;
                const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true });
                if (ctx) {
                  ctx.drawImage(videoRef.current, 0, 0, vw, vh);
                  const imgData = ctx.getImageData(0, 0, vw, vh);
                  const qr = jsQR(imgData.data, vw, vh);
                  if (qr?.data) decodedText = qr.data;
                }
              }
            }
            if (decodedText) {
              const parsed = parseReceptionQrUrl(decodedText);
              if (parsed.valid && parsed.deskCode) {
                stopStream();
                onQrScanned({
                  deskCode: parsed.deskCode,
                  salonSlug: parsed.salonSlug,
                  branchId: parsed.branchId,
                  method: 'in_app_scanner',
                });
              }
            }
          } catch {
            // ignore frame decode errors
          }
        }, 250);
      } catch {
        if (active) {
          setCameraError('Camera permission denied or no camera found. Use the 4-Digit Desk Code below.');
        }
      }
    };

    startCamera();
    return () => {
      active = false;
      stopStream();
    };
  }, [isOpen, onQrScanned]);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = manualDeskCode.replace(/\D/g, '').slice(0, 4);
    if (digits.length !== 4) {
      setCodeError('Enter the 4-digit Daily Reception Desk Code.');
      return;
    }
    setCodeError('');
    onQrScanned({ deskCode: digits, method: 'desk_code_pin' });
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-x-hidden">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden">
        <div
          className="px-5 py-4 text-white flex items-center justify-between"
          style={{ background: `linear-gradient(135deg, ${primaryColor} 0%, #0f172a 100%)` }}
        >
          <div className="min-w-0">
            <span className="text-[10px] uppercase tracking-widest font-bold text-amber-300 block">
              Reception QR Check-In
            </span>
            <h3 className="font-bold text-base truncate">{salonName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR Scanner"
            className="min-w-[44px] min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center flex-shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="relative w-full aspect-square max-h-64 rounded-2xl bg-stone-950 overflow-hidden flex items-center justify-center border border-stone-200">
            {cameraError ? (
              <div className="p-5 text-center space-y-2 text-stone-200">
                <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
                <p className="text-xs leading-relaxed">{cameraError}</p>
              </div>
            ) : (
              <>
                <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-44 h-44 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                </div>
                <div className="absolute bottom-2 inset-x-2 text-center">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-semibold">
                    <Camera className="w-3 h-3 text-emerald-400" />
                    Point camera at Reception Desk QR standee
                  </span>
                </div>
              </>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <form onSubmit={handleManualSubmit} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
              <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
              <span>Camera not scanning? Enter 4-Digit Desk Code</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={manualDeskCode}
                onChange={(e) => {
                  setManualDeskCode(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setCodeError('');
                }}
                placeholder="4-digit code"
                className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-white border border-stone-300 text-sm font-mono font-bold tracking-[0.2em] text-stone-900 text-center"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex-shrink-0"
              >
                Verify
              </button>
            </div>
            {codeError && <p className="text-[11px] font-semibold text-rose-600">{codeError}</p>}
          </form>

          <p className="text-[10px] text-stone-500 flex items-center justify-center gap-1 text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
            <span>1-time verified check-in • Works with Google Lens &amp; in-app camera</span>
          </p>
        </div>
      </div>
    </div>
  );
};
