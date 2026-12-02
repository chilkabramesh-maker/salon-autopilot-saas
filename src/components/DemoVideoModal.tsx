'use client';

import React, { useState, useEffect } from 'react';
import { Salon } from '@/types';
import { generateBrandedDemoVideo, GeneratedDemoVideo } from '@/utils/demoVideoGenerator';
import { buildWhatsAppUrl } from '@/lib/utils';
import { X, Film, Download, MessageCircle, Loader2, CheckCircle2, Play } from 'lucide-react';

interface DemoVideoModalProps {
  salon: Salon | null;
  demoUrl: string;
  onClose: () => void;
}

export const DemoVideoModal: React.FC<DemoVideoModalProps> = ({ salon, demoUrl, onClose }) => {
  const [progress, setProgress] = useState(0);
  const [sceneTitle, setSceneTitle] = useState('Initializing Studio Canvas...');
  const [generating, setGenerating] = useState(false);
  const [videoResult, setVideoResult] = useState<GeneratedDemoVideo | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!salon) return;
    let cancelled = false;
    setGenerating(true);
    setProgress(0);
    setVideoResult(null);
    setError('');

    generateBrandedDemoVideo(salon, (pct, title) => {
      if (!cancelled) {
        setProgress(pct);
        setSceneTitle(title);
      }
    })
      .then((res) => {
        if (!cancelled) {
          setVideoResult(res);
          setGenerating(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError((err as Error)?.message || 'Video rendering failed in this browser.');
          setGenerating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [salon]);

  if (!salon) return null;

  const waPitchMsg = [
    `🎬 *Custom 50-Sec Walkthrough Video for ${salon.name}* (${salon.city})`,
    ``,
    `See how *${salon.name}* gets:`,
    `• Clean 10-second WhatsApp Booking Pass (0% Commission)`,
    `• ${salon.normal_chairs_count ?? salon.total_chairs} Normal + ${salon.vip_chairs_count ?? 1} VIP Chair Live Floor Radar`,
    `• 5-Visit Automated Loyalty + Anti-Poaching Masked Numbers`,
    ``,
    `🔗 Try your live interactive demo: ${demoUrl}`,
    ``,
    `— *Bravik Labs Support Team* (braviklabs@gmail.com)`,
  ].join('\n');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="p-4 sm:p-5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base">
                Branded 50-Sec Demo Video Studio
              </h3>
              <p className="text-[11px] text-slate-300">
                {salon.name} • {salon.city} ({salon.normal_chairs_count ?? 5} Normal + {salon.vip_chairs_count ?? 1} VIP Chairs)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {generating && (
            <div className="py-10 text-center space-y-4">
              <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mx-auto" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-slate-900">
                  Rendering Personalized Video ({progress}%)
                </div>
                <div className="text-xs text-slate-500">{sceneTitle}</div>
              </div>
              <div className="w-full max-w-md mx-auto h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Synthesizing 5 animated scenes + Web Audio chimes via HTML5 Canvas &amp; MediaRecorder...
              </p>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}

          {videoResult && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  50-Second Branded Video Ready ({(videoResult.blob.size / (1024 * 1024)).toFixed(2)} MB)
                </span>
                <span className="flex items-center gap-1 text-slate-600">
                  <Play className="w-3.5 h-3.5" />
                  1280×720 HD
                </span>
              </div>

              <video
                src={videoResult.url}
                controls
                autoPlay
                className="w-full rounded-2xl border border-slate-200 bg-black aspect-video"
              />

              <div className="flex flex-col sm:flex-row gap-2.5">
                <a
                  href={videoResult.url}
                  download={videoResult.filename}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Video ({videoResult.filename})</span>
                </a>
                <a
                  href={buildWhatsAppUrl(
                    salon.whatsapp_number,
                    waPitchMsg,
                    salon.calling_code || '91'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 fill-white" />
                  <span>Send via WhatsApp</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
