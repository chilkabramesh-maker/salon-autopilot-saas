import { LUXURY_SHADE_PALETTES } from '@/lib/palettes';

export interface ProcessedLogoResult {
  dataUrl: string;
  pwaIconDataUrl: string;
  isDarkInk: boolean;
}

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

/**
 * Strips solid/near-solid background pixels via corner-sampling + anti-aliased edge feathering,
 * auto-trims empty margins, detects ink luminance, and produces both a transparent wordmark/emblem
 * (<= 35 KB WebP) and a centered 192x192 PWA app icon.
 */
export async function processTransparentLogo(source: File | string): Promise<ProcessedLogoResult> {
  const rawSrc =
    typeof source === 'string'
      ? source
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = reject;
          reader.readAsDataURL(source);
        });

  if (typeof source !== 'string' && source.type === 'image/svg+xml') {
    return { dataUrl: rawSrc, pwaIconDataUrl: rawSrc, isDarkInk: true };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const workW = Math.min(img.width, 480);
        const workH = Math.round((img.height * workW) / Math.max(1, img.width));
        const rawCanvas = document.createElement('canvas');
        rawCanvas.width = workW;
        rawCanvas.height = workH;
        const rawCtx = rawCanvas.getContext('2d');
        if (!rawCtx) {
          resolve({ dataUrl: rawSrc, pwaIconDataUrl: rawSrc, isDarkInk: true });
          return;
        }
        rawCtx.drawImage(img, 0, 0, workW, workH);

        const imageData = rawCtx.getImageData(0, 0, workW, workH);
        const d = imageData.data;

        // Sample 4 corners to detect solid background color
        const corners = [
          0,
          (workW - 1) * 4,
          (workH - 1) * workW * 4,
          ((workH - 1) * workW + (workW - 1)) * 4,
        ];
        let bgR = 0, bgG = 0, bgB = 0, opaqueCorners = 0;
        for (const idx of corners) {
          if (d[idx + 3] > 200) {
            bgR += d[idx];
            bgG += d[idx + 1];
            bgB += d[idx + 2];
            opaqueCorners++;
          }
        }

        if (opaqueCorners >= 3) {
          bgR = Math.round(bgR / opaqueCorners);
          bgG = Math.round(bgG / opaqueCorners);
          bgB = Math.round(bgB / opaqueCorners);
          const isNeutralBg =
            (bgR > 220 && bgG > 220 && bgB > 220) || // White/light bg
            (bgR < 40 && bgG < 40 && bgB < 40);     // Dark/black bg

          if (isNeutralBg) {
            for (let i = 0; i < d.length; i += 4) {
              if (d[i + 3] === 0) continue;
              const dist = colorDist(d[i], d[i + 1], d[i + 2], bgR, bgG, bgB);
              if (dist < 38) {
                d[i + 3] = 0;
              } else if (dist < 64) {
                d[i + 3] = Math.round(((dist - 38) / 26) * d[i + 3]);
              }
            }
            rawCtx.putImageData(imageData, 0, 0);
          }
        }

        // Tightly trim empty transparent margins & measure foreground luminance
        let minX = workW, minY = workH, maxX = 0, maxY = 0;
        let lumSum = 0, fgCount = 0;
        for (let y = 0; y < workH; y++) {
          for (let x = 0; x < workW; x++) {
            const idx = (y * workW + x) * 4;
            const alpha = d[idx + 3];
            if (alpha > 20) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              lumSum += 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
              fgCount++;
            }
          }
        }

        const isDarkInk = fgCount > 0 ? lumSum / fgCount < 135 : true;
        const pad = 2;
        const sx = maxX > minX ? Math.max(0, minX - pad) : 0;
        const sy = maxY > minY ? Math.max(0, minY - pad) : 0;
        const sw = maxX > minX ? Math.min(workW - sx, maxX - minX + 1 + pad * 2) : workW;
        const sh = maxY > minY ? Math.min(workH - sy, maxY - minY + 1 + pad * 2) : workH;

        let outW = sw;
        let outH = sh;
        if (outW > 240) {
          outH = Math.round((outH * 240) / outW);
          outW = 240;
        }
        if (outH > 140) {
          outW = Math.round((outW * 140) / outH);
          outH = 140;
        }

        const outCanvas = document.createElement('canvas');
        outCanvas.width = Math.max(1, outW);
        outCanvas.height = Math.max(1, outH);
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          resolve({ dataUrl: rawSrc, pwaIconDataUrl: rawSrc, isDarkInk });
          return;
        }
        outCtx.drawImage(rawCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

        let dataUrl = outCanvas.toDataURL('image/webp', 0.85);
        if (dataUrl.length > 35000) {
          dataUrl = outCanvas.toDataURL('image/webp', 0.65);
        }

        // Centered 192x192 PWA App Icon variant
        const pwaCanvas = document.createElement('canvas');
        pwaCanvas.width = 192;
        pwaCanvas.height = 192;
        const pwaCtx = pwaCanvas.getContext('2d');
        let pwaIconDataUrl = dataUrl;
        if (pwaCtx) {
          pwaCtx.fillStyle = isDarkInk ? '#ffffff' : '#18181b';
          pwaCtx.fillRect(0, 0, 192, 192);
          const scale = Math.min(144 / outW, 144 / outH);
          const drawW = outW * scale;
          const drawH = outH * scale;
          pwaCtx.drawImage(
            outCanvas,
            (192 - drawW) / 2,
            (192 - drawH) / 2,
            drawW,
            drawH
          );
          pwaIconDataUrl = pwaCanvas.toDataURL('image/webp', 0.82);
        }

        resolve({ dataUrl, pwaIconDataUrl, isDarkInk });
      } catch {
        resolve({ dataUrl: rawSrc, pwaIconDataUrl: rawSrc, isDarkInk: true });
      }
    };
    img.onerror = () => reject(new Error('Failed to load logo image'));
    img.src = rawSrc;
  });
}

/**
 * Extracts dominant luxury color palette from a 1-photo salon interior upload.
 */
export async function extractPaletteFromPhoto(file: File): Promise<{
  dataUrl: string;
  primary: string;
  secondary: string;
  paletteId: string;
  paletteName: string;
}> {
  const rawSrc = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxW = 900;
      const w = Math.min(img.width, maxW);
      const h = Math.round((img.height * w) / Math.max(1, img.width));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      let dataUrl = rawSrc;
      let rAvg = 30, gAvg = 30, bAvg = 35;

      if (ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        dataUrl = canvas.toDataURL('image/webp', 0.78);
        if (dataUrl.length > 60000) {
          dataUrl = canvas.toDataURL('image/webp', 0.58);
        }
        const sample = ctx.getImageData(0, 0, w, h).data;
        let rSum = 0, gSum = 0, bSum = 0, count = 0;
        for (let i = 0; i < sample.length; i += 40) {
          rSum += sample[i];
          gSum += sample[i + 1];
          bSum += sample[i + 2];
          count++;
        }
        if (count > 0) {
          rAvg = rSum / count;
          gAvg = gSum / count;
          bAvg = bSum / count;
        }
      }

      // Match dominant tone to closest Luxury Shade Palette
      let best = LUXURY_SHADE_PALETTES[0];
      if (gAvg > rAvg + 12 && gAvg > bAvg + 8) {
        best = LUXURY_SHADE_PALETTES.find((p) => p.id === 'emerald-botanical') || best;
      } else if (bAvg > rAvg + 15 && bAvg > gAvg + 8) {
        best = LUXURY_SHADE_PALETTES.find((p) => p.id === 'midnight-sapphire') || best;
      } else if (rAvg > gAvg + 25 && bAvg > 80) {
        best = LUXURY_SHADE_PALETTES.find((p) => p.id === 'royal-plum') || best;
      } else if (rAvg > gAvg + 25 && bAvg < 80) {
        best = LUXURY_SHADE_PALETTES.find((p) => p.id === 'terracotta-clay') || best;
      } else if (rAvg > 140 && gAvg > 110 && bAvg < 100) {
        best = LUXURY_SHADE_PALETTES.find((p) => p.id === 'espresso-mocha') || best;
      }

      resolve({
        dataUrl,
        primary: best.primary,
        secondary: best.secondary,
        paletteId: best.id,
        paletteName: best.name,
      });
    };
    img.onerror = () =>
      resolve({
        dataUrl: rawSrc,
        primary: LUXURY_SHADE_PALETTES[0].primary,
        secondary: LUXURY_SHADE_PALETTES[0].secondary,
        paletteId: LUXURY_SHADE_PALETTES[0].id,
        paletteName: LUXURY_SHADE_PALETTES[0].name,
      });
    img.src = rawSrc;
  });
}
