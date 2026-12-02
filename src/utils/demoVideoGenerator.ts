import { Salon } from '@/types';

export interface GeneratedDemoVideo {
  blob: Blob;
  url: string;
  mimeType: string;
  durationSeconds: number;
  filename: string;
}

const SCENES = [
  {
    title: 'Clean Storefront & Service Menu',
    caption: '1. Clean Storefront — Zero clutter. Why simple converts 3x better than bloated sites.',
    badge: 'STOREFRONT',
  },
  {
    title: 'AI Style & Skin Advisor + VIP Chairs',
    caption: '2. AI Advisor recommends treatments & lets guests pick Normal or VIP Chairs.',
    badge: 'AI + CHAIRS',
  },
  {
    title: '10-Second WhatsApp Pass (0% Commission)',
    caption: '3. Instant WhatsApp Booking Pass — 0% aggregator commission, 100% direct.',
    badge: '0% COMMISSION',
  },
  {
    title: 'Owner Live Chair Radar & Timers',
    caption: '4. Live Chair Floor Radar with auto-countdown timers & instant walk-in check-in.',
    badge: 'FLOOR RADAR',
  },
  {
    title: '5-Visit Loyalty & Anti-Poaching Shield',
    caption: '5. Automated 5-Visit WhatsApp Loyalty + Masked Staff Numbers (98XXXXXX42).',
    badge: 'ANTI-POACHING',
  },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadLogoImage(logoUrl?: string): Promise<HTMLImageElement | null> {
  if (!logoUrl) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = logoUrl;
  });
}

function triggerSoftChime(audioCtx: AudioContext, dest: MediaStreamAudioDestinationNode, freq: number) {
  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.18);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.46);
  } catch {
    // ignore audio errors on restricted environments
  }
}

export async function generateBrandedDemoVideo(
  salon: Salon,
  onProgress?: (percent: number, sceneTitle: string) => void
): Promise<GeneratedDemoVideo> {
  const width = 1280;
  const height = 720;
  const totalDurationMs = 50000; // 50 seconds across 5 scenes (10s each)
  const sceneDurationMs = 10000;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('HTML5 Canvas 2D context unavailable');
  }

  const logoImg = await loadLogoImage(salon.logo_url);
  const canvasStream = canvas.captureStream(30);

  // Synthesized Web Audio warm pulse + scene chimes
  let audioCtx: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  let pulseOsc: OscillatorNode | null = null;
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  try {
    const AudioCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor) {
      audioCtx = new AudioCtor();
      audioDest = audioCtx.createMediaStreamDestination();
      pulseOsc = audioCtx.createOscillator();
      const pulseGain = audioCtx.createGain();
      pulseOsc.type = 'triangle';
      pulseOsc.frequency.setValueAtTime(110, audioCtx.currentTime);
      pulseGain.gain.setValueAtTime(0.015, audioCtx.currentTime);
      pulseOsc.connect(pulseGain);
      pulseGain.connect(audioDest);
      pulseOsc.start();
      const audioTracks = audioDest.stream.getAudioTracks();
      if (audioTracks.length > 0) {
        tracks.push(audioTracks[0]);
      }
    }
  } catch {
    // Fallback to video-only stream if Web Audio is blocked
  }

  const combinedStream = new MediaStream(tracks);
  const preferredTypes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 2_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const primary = salon.primary_color || '#4f46e5';
  const secondary = salon.secondary_color || '#d4af37';
  const curr = salon.currency_symbol || '₹';
  const normalChairs = salon.normal_chairs_count ?? salon.total_chairs ?? 5;
  const vipChairs = salon.vip_chairs_count ?? 1;
  const initials =
    salon.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'SL';

  return new Promise((resolve, reject) => {
    recorder.onerror = () => reject(new Error('MediaRecorder failed while encoding video.'));
    recorder.onstop = () => {
      try {
        pulseOsc?.stop();
        audioCtx?.close();
      } catch {
        // ignore
      }
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const filename = `${salon.slug}-autopilot-demo.webm`;
      resolve({ blob, url, mimeType, durationSeconds: 50, filename });
    };

    recorder.start(250);
    const startTime = performance.now();
    let lastSceneIdx = -1;

    const renderFrame = (now: number) => {
      const elapsed = Math.max(0, now - startTime);
      const clamped = Math.max(0, Math.min(elapsed, totalDurationMs));
      const sceneIdx = Math.max(
        0,
        Math.min(SCENES.length - 1, Math.floor(clamped / sceneDurationMs))
      );
      const sceneProgress = (clamped % sceneDurationMs) / sceneDurationMs;
      const overallProgress = Math.max(0, Math.min(100, Math.round((clamped / totalDurationMs) * 100)));

      if (sceneIdx !== lastSceneIdx) {
        lastSceneIdx = sceneIdx;
        if (audioCtx && audioDest) {
          triggerSoftChime(audioCtx, audioDest, 520 + sceneIdx * 90);
        }
        onProgress?.(overallProgress, SCENES[sceneIdx].title);
      } else if (Math.random() < 0.15) {
        onProgress?.(overallProgress, SCENES[sceneIdx].title);
      }

      // 1. Luxury Dark Gradient Background
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#09090b');
      bgGrad.addColorStop(0.55, '#18181b');
      bgGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Ambient brand glow
      const glow = ctx.createRadialGradient(width * 0.78, height * 0.25, 20, width * 0.78, height * 0.25, 420);
      glow.addColorStop(0, `${primary}55`);
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // 2. Top Header Strip (Salon Brand + Logo + City + Scene Pill)
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      drawRoundedRect(ctx, 48, 34, width - 96, 86, 20);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (logoImg) {
        ctx.save();
        drawRoundedRect(ctx, 68, 49, 56, 56, 14);
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(68, 49, 56, 56);
        ctx.drawImage(logoImg, 70, 51, 52, 52);
        ctx.restore();
      } else {
        ctx.fillStyle = primary;
        drawRoundedRect(ctx, 68, 49, 56, 56, 14);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(initials, 96, 85);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
      ctx.fillText(salon.name, 142, 74);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `${salon.city} • ${normalChairs} Normal + ${vipChairs} VIP Chairs • ${salon.currency_code || 'INR'}`,
        142,
        99
      );

      // Scene Badge
      ctx.fillStyle = primary;
      drawRoundedRect(ctx, width - 290, 54, 218, 44, 22);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`SCENE ${sceneIdx + 1}/5 • ${SCENES[sceneIdx].badge}`, width - 181, 81);

      // 3. Central Interactive Scene Stage
      const stageX = 48;
      const stageY = 148;
      const stageW = width - 96;
      const stageH = 420;
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      drawRoundedRect(ctx, stageX, stageY, stageW, stageH, 28);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.stroke();

      const slideOffset = Math.max(0, (1 - Math.min(1, sceneProgress * 4)) * 28);

      ctx.textAlign = 'left';
      if (sceneIdx === 0) {
        // Scene 1: Clean Storefront & Service Menu
        ctx.fillStyle = secondary;
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.fillText('LIVE CLIENT BOOKING WEBSITE', stageX + 42, stageY + 56);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px system-ui, sans-serif';
        ctx.fillText(`Welcome to ${salon.name}`, stageX + 42, stageY + 102 + slideOffset * 0.4);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '18px system-ui, sans-serif';
        ctx.fillText('Clean, luxury 1-tap service menu — zero bloated popups or slow clutter.', stageX + 42, stageY + 136);

        const sampleCards = [
          { title: 'Signature Precision Haircut', price: `${curr}799`, time: '45 mins' },
          { title: 'Zero-Formaldehyde Keratin', price: `${curr}3,999`, time: '120 mins' },
          { title: '7-Step Glass Skin Hydra Facial', price: `${curr}2,199`, time: '60 mins' },
        ];
        sampleCards.forEach((c, idx) => {
          const cx = stageX + 42 + idx * 365;
          const cy = stageY + 178;
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          drawRoundedRect(ctx, cx, cy, 340, 196, 18);
          ctx.fill();
          ctx.fillStyle = primary;
          drawRoundedRect(ctx, cx + 20, cy + 20, 96, 28, 14);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.fillText('POPULAR', cx + 38, cy + 39);
          ctx.font = 'bold 20px system-ui, sans-serif';
          ctx.fillText(c.title, cx + 20, cy + 84);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '15px system-ui, sans-serif';
          ctx.fillText(c.time, cx + 20, cy + 114);
          ctx.fillStyle = secondary;
          ctx.font = 'bold 26px system-ui, sans-serif';
          ctx.fillText(c.price, cx + 20, cy + 162);
        });
      } else if (sceneIdx === 1) {
        // Scene 2: AI Style & Skin Advisor + Normal/VIP Chairs
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.fillText('AI STYLE ADVISOR & CHAIR SELECTION', stageX + 42, stageY + 56);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px system-ui, sans-serif';
        ctx.fillText(`${normalChairs} Normal Chairs + ${vipChairs} ${salon.vip_chair_label || 'VIP Chair'}`, stageX + 42, stageY + 102);

        // Normal box
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        drawRoundedRect(ctx, stageX + 42, stageY + 148, 520, 220, 20);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.fillText(`Standard Styling Chairs (${normalChairs})`, stageX + 70, stageY + 196);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '16px system-ui, sans-serif';
        ctx.fillText('• AI matches hair/skin concern to best stylist', stageX + 70, stageY + 240);
        ctx.fillText('• Zero double-booking slot engine', stageX + 70, stageY + 272);
        ctx.fillText('• Transparent pricing included', stageX + 70, stageY + 304);

        // VIP box
        ctx.fillStyle = 'rgba(217, 119, 6, 0.16)';
        drawRoundedRect(ctx, stageX + 590, stageY + 148, 530, 220, 20);
        ctx.fill();
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = secondary;
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.fillText(`${salon.vip_chair_label || 'VIP Chair'} Suites (${vipChairs})`, stageX + 618, stageY + 196);
        ctx.fillStyle = '#fef3c7';
        ctx.font = '16px system-ui, sans-serif';
        ctx.fillText(`• Private Suite Upgrade (+${curr}${salon.vip_chair_surcharge ?? 200})`, stageX + 618, stageY + 240);
        ctx.fillText('• Auto-suggested for Bridal & Keratin packages', stageX + 618, stageY + 272);
        ctx.fillText('• Boosts average ticket value by +28%', stageX + 618, stageY + 304);
      } else if (sceneIdx === 2) {
        // Scene 3: Instant 10-Second WhatsApp Booking Pass
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.fillText('INSTANT WHATSAPP PASS • 0% COMMISSION', stageX + 42, stageY + 56);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px system-ui, sans-serif';
        ctx.fillText('Booked in 10 Seconds — Direct to Salon', stageX + 42, stageY + 102);

        ctx.fillStyle = '#064e3b';
        drawRoundedRect(ctx, stageX + 42, stageY + 146, 1080, 224, 22);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 24px system-ui, sans-serif';
        ctx.fillText(`✓ Confirmed Pass #BK-${salon.slug.slice(0, 3).toUpperCase()}-4092`, stageX + 76, stageY + 198);
        ctx.fillStyle = '#a7f3d0';
        ctx.font = '18px system-ui, sans-serif';
        ctx.fillText(`Salon: ${salon.name} (${salon.city})`, stageX + 76, stageY + 240);
        ctx.fillText('Payment: 100% Direct to Owner Bank (0% Aggregator Fee)', stageX + 76, stageY + 276);
        ctx.fillText('WhatsApp Ticket & 2-Hour Auto-Reminder dispatched automatically!', stageX + 76, stageY + 312);
      } else if (sceneIdx === 3) {
        // Scene 4: Owner Live Chair Floor Radar
        ctx.fillStyle = '#c084fc';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.fillText('OWNER COMMAND PORTAL • LIVE FLOOR RADAR', stageX + 42, stageY + 56);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px system-ui, sans-serif';
        ctx.fillText('Real-Time Chair Occupancy & Countdown Timers', stageX + 42, stageY + 102);

        const totalPreview = Math.min(6, normalChairs + vipChairs);
        for (let i = 0; i < totalPreview; i++) {
          const cx = stageX + 42 + (i % 3) * 365;
          const cy = stageY + 144 + Math.floor(i / 3) * 122;
          const isBusy = i % 2 === 0;
          ctx.fillStyle = isBusy ? 'rgba(16, 185, 129, 0.16)' : 'rgba(255,255,255,0.06)';
          drawRoundedRect(ctx, cx, cy, 340, 104, 16);
          ctx.fill();
          ctx.fillStyle = isBusy ? '#34d399' : '#94a3b8';
          ctx.font = 'bold 16px system-ui, sans-serif';
          const isVip = i >= normalChairs;
          ctx.fillText(
            isVip ? `${salon.vip_chair_label || 'VIP Chair'} #${i - normalChairs + 1}` : `Chair #${i + 1}`,
            cx + 20,
            cy + 36
          );
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 20px system-ui, sans-serif';
          ctx.fillText(isBusy ? 'IN CHAIR • 24m left' : 'AVAILABLE NOW', cx + 20, cy + 74);
        }
      } else {
        // Scene 5: 5-Visit Loyalty + Anti-Poaching
        ctx.fillStyle = secondary;
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.fillText('RETENTION ENGINE + ANTI-POACHING SECURITY', stageX + 42, stageY + 56);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px system-ui, sans-serif';
        ctx.fillText('5-Visit Loyalty + Masked Client Numbers', stageX + 42, stageY + 102);

        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        drawRoundedRect(ctx, stageX + 42, stageY + 148, 530, 218, 20);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.fillText('5-Visit WhatsApp Loyalty Wallet', stageX + 70, stageY + 196);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '17px system-ui, sans-serif';
        ctx.fillText('Visit 1 → Visit 2 → Visit 3 → Visit 4 → FREE REWARD', stageX + 70, stageY + 244);
        ctx.fillText('Auto-validates min spend & stops fraud claims.', stageX + 70, stageY + 282);

        ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
        drawRoundedRect(ctx, stageX + 600, stageY + 148, 520, 218, 20);
        ctx.fill();
        ctx.fillStyle = '#fda4af';
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.fillText('Anti-Poaching Phone Masking', stageX + 628, stageY + 196);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px monospace';
        ctx.fillText('Client: 98XXXXXX42', stageX + 628, stageY + 248);
        ctx.fillStyle = '#fecdd3';
        ctx.font = '16px system-ui, sans-serif';
        ctx.fillText('Staff see masked digits only — Owner Master PIN', stageX + 628, stageY + 290);
        ctx.fillText('unlocks full ledger & Excel tax exports.', stageX + 628, stageY + 318);
      }

      // 4. Lower-Third Burned-In Caption Bar & Progress Bar
      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      drawRoundedRect(ctx, 48, height - 118, width - 96, 82, 18);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(SCENES[sceneIdx].caption, 74, height - 74);

      // Progress track
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      drawRoundedRect(ctx, 74, height - 52, width - 148, 6, 3);
      ctx.fill();
      ctx.fillStyle = secondary;
      drawRoundedRect(ctx, 74, height - 52, Math.max(12, ((width - 148) * clamped) / totalDurationMs), 6, 3);
      ctx.fill();

      if (elapsed < totalDurationMs) {
        requestAnimationFrame(renderFrame);
      } else {
        onProgress?.(100, 'Finalizing Video...');
        recorder.stop();
      }
    };

    requestAnimationFrame(renderFrame);
  });
}
