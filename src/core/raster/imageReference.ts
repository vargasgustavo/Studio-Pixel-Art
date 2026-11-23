import { quantizeBufferToCount } from '../palettes/paletteFormats';
import type { RGBA } from '../types';
import { createPixelBuffer, getPixel, setPixel, type PixelBuffer } from './pixelBuffer';
import { applyAutoOutline } from './transforms';

export type ReferenceDisplayMode = 'off' | 'underlay' | 'side_by_side' | 'both';
export type ReferenceImageSourceMode = 'pixelated' | 'original';
export type ImageDownsampleMethod = 'area_average' | 'dominant' | 'nearest';

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageToPixelArtOptions {
  quantizeToActivePalette: boolean;
  maxColors: number;
  dithering: boolean;
  contrastBoost: number; // 0..50
  autoOutline: boolean;
  downsampleMethod: ImageDownsampleMethod;
  cropZoom: number; // 1.0..4.0
  cropCenterX: number; // 0.0..1.0
  cropCenterY: number; // 0.0..1.0
}

export interface ReferenceImageState {
  hasReference: boolean;
  name: string;
  originalBuffer: PixelBuffer | null;
  pixelatedBuffer: PixelBuffer | null;
  effectiveCropRect: CropRect | null;
  hasAspectMismatch: boolean;
  isCropDialogOpen: boolean;
  displayMode: ReferenceDisplayMode;
  sourceMode: ReferenceImageSourceMode;
  opacity: number; // 10..100
  options: ImageToPixelArtOptions;
}

export const DEFAULT_IMAGE_TO_PIXEL_OPTIONS: ImageToPixelArtOptions = {
  quantizeToActivePalette: false,
  maxColors: 16,
  dithering: true,
  contrastBoost: 15,
  autoOutline: false,
  downsampleMethod: 'area_average',
  cropZoom: 1.0,
  cropCenterX: 0.5,
  cropCenterY: 0.5,
};

const BAYER_2X2: readonly [readonly [number, number], readonly [number, number]] = [
  [-12, 12],
  [20, -20],
];

/**
 * Verifica se a proporção da imagem original difere significativamente (> 1%)
 * da proporção da grade de destino.
 */
export function hasAspectRatioMismatch(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number
): boolean {
  if (sourceWidth <= 0 || sourceHeight <= 0 || targetWidth <= 0 || targetHeight <= 0) {
    return false;
  }
  const srcRatio = sourceWidth / sourceHeight;
  const dstRatio = targetWidth / targetHeight;
  return Math.abs(srcRatio - dstRatio) / dstRatio > 0.01;
}

/**
 * Calcula o retângulo de recorte (CropRect) dentro da imagem original que preserva
 * rigorosamente a proporção (targetWidth : targetHeight) da grade selecionada,
 * aplicando zoom (1.0..4.0) e centro normalizado (0.0..1.0) sem permitir deformação.
 */
export function computeAspectLockedCropRect(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  zoom = 1.0,
  normCenterX = 0.5,
  normCenterY = 0.5
): CropRect {
  const srcW = Math.max(1, Math.floor(sourceWidth));
  const srcH = Math.max(1, Math.floor(sourceHeight));
  const dstW = Math.max(1, Math.floor(targetWidth));
  const dstH = Math.max(1, Math.floor(targetHeight));

  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;

  let maxCropW: number;
  let maxCropH: number;

  if (srcRatio > dstRatio) {
    // Imagem original mais larga que a grade (ex.: 1920x1080 -> 40x56)
    maxCropH = srcH;
    maxCropW = srcH * dstRatio;
  } else {
    // Imagem original mais alta (ou igual) à grade (ex.: 1080x1920 -> 56x40)
    maxCropW = srcW;
    maxCropH = srcW / dstRatio;
  }

  const clampedZoom = Math.max(1.0, Math.min(8.0, Number.isFinite(zoom) ? zoom : 1.0));
  const cropW = Math.max(1, Math.min(srcW, Math.round(maxCropW / clampedZoom)));
  const cropH = Math.max(1, Math.min(srcH, Math.round(maxCropH / clampedZoom)));

  const cx = Math.max(0, Math.min(1, Number.isFinite(normCenterX) ? normCenterX : 0.5)) * srcW;
  const cy = Math.max(0, Math.min(1, Number.isFinite(normCenterY) ? normCenterY : 0.5)) * srcH;

  const rawX = Math.round(cx - cropW / 2);
  const rawY = Math.round(cy - cropH / 2);

  const x = Math.max(0, Math.min(srcW - cropW, rawX));
  const y = Math.max(0, Math.min(srcH - cropH, rawY));

  return {
    x,
    y,
    width: cropW,
    height: cropH,
  };
}

function findNearestPaletteColor(color: RGBA, palette: RGBA[]): RGBA {
  if (palette.length === 0) return color;
  let best = palette[0]!;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const sw of palette) {
    const rMean = (color.r + sw.r) / 2;
    const dr = color.r - sw.r;
    const dg = color.g - sw.g;
    const db = color.b - sw.b;
    const dist =
      (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = sw;
    }
  }
  return { r: best.r, g: best.g, b: best.b, a: color.a };
}

function applyContrastChannel(value: number, boost: number): number {
  if (boost <= 0) return value;
  const factor = (259 * (boost * 2 + 255)) / (255 * (259 - boost * 2));
  return Math.max(0, Math.min(255, Math.round(factor * (value - 128) + 128)));
}

/**
 * Amostra uma sub-região retangular [x0, x1) x [y0, y1) da imagem original usando
 * o método selecionado ('area_average', 'dominant' ou 'nearest').
 */
function sampleCropSubRegion(
  source: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  method: ImageDownsampleMethod
): RGBA {
  const startX = Math.max(0, Math.min(source.width - 1, Math.floor(x0)));
  const startY = Math.max(0, Math.min(source.height - 1, Math.floor(y0)));
  const endX = Math.max(startX + 1, Math.min(source.width, Math.ceil(x1)));
  const endY = Math.max(startY + 1, Math.min(source.height, Math.ceil(y1)));

  if (method === 'nearest' || (endX - startX <= 1 && endY - startY <= 1)) {
    const cx = Math.min(source.width - 1, Math.floor((x0 + x1) * 0.5));
    const cy = Math.min(source.height - 1, Math.floor((y0 + y1) * 0.5));
    return getPixel(source, cx, cy);
  }

  const spanX = endX - startX;
  const spanY = endY - startY;
  // Limita a grade de amostragem por célula a no máximo 6x6 (36 amostras) para desempenho O(1) em 1920x1080
  const stepsX = Math.min(6, spanX);
  const stepsY = Math.min(6, spanY);

  if (method === 'dominant') {
    const buckets = new Map<number, { count: number; rSum: number; gSum: number; bSum: number; aSum: number }>();
    let bestKey = -1;
    let bestCount = 0;
    let opaqueSamples = 0;

    for (let iy = 0; iy < stepsY; iy++) {
      const sy = Math.min(
        source.height - 1,
        startY + Math.floor(((iy + 0.5) * spanY) / stepsY)
      );
      for (let ix = 0; ix < stepsX; ix++) {
        const sx = Math.min(
          source.width - 1,
          startX + Math.floor(((ix + 0.5) * spanX) / stepsX)
        );
        const px = getPixel(source, sx, sy);
        if (px.a < 16) continue;
        opaqueSamples++;
        // Quantiza em 4 bits por canal para agrupar tons dominantes
        const key = ((px.r >> 4) << 8) | ((px.g >> 4) << 4) | (px.b >> 4);
        const entry = buckets.get(key);
        if (entry) {
          entry.count++;
          entry.rSum += px.r;
          entry.gSum += px.g;
          entry.bSum += px.b;
          entry.aSum += px.a;
          if (entry.count > bestCount) {
            bestCount = entry.count;
            bestKey = key;
          }
        } else {
          buckets.set(key, { count: 1, rSum: px.r, gSum: px.g, bSum: px.b, aSum: px.a });
          if (1 > bestCount) {
            bestCount = 1;
            bestKey = key;
          }
        }
      }
    }

    if (opaqueSamples === 0 || bestKey === -1) {
      return { r: 0, g: 0, b: 0, a: 0 };
    }
    const win = buckets.get(bestKey)!;
    return {
      r: Math.round(win.rSum / win.count),
      g: Math.round(win.gSum / win.count),
      b: Math.round(win.bSum / win.count),
      a: Math.round(win.aSum / win.count),
    };
  }

  // 'area_average' (Box / Area Averaging ponderado por alpha)
  let rAcc = 0;
  let gAcc = 0;
  let bAcc = 0;
  let aAcc = 0;
  let weightSum = 0;
  let totalSamples = 0;

  for (let iy = 0; iy < stepsY; iy++) {
    const sy = Math.min(
      source.height - 1,
      startY + Math.floor(((iy + 0.5) * spanY) / stepsY)
    );
    for (let ix = 0; ix < stepsX; ix++) {
      const sx = Math.min(
        source.width - 1,
        startX + Math.floor(((ix + 0.5) * spanX) / stepsX)
      );
      const px = getPixel(source, sx, sy);
      totalSamples++;
      aAcc += px.a;
      if (px.a > 0) {
        const w = px.a / 255;
        rAcc += px.r * w;
        gAcc += px.g * w;
        bAcc += px.b * w;
        weightSum += w;
      }
    }
  }

  if (weightSum <= 0 || totalSamples === 0) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }

  return {
    r: Math.max(0, Math.min(255, Math.round(rAcc / weightSum))),
    g: Math.max(0, Math.min(255, Math.round(gAcc / weightSum))),
    b: Math.max(0, Math.min(255, Math.round(bAcc / weightSum))),
    a: Math.max(0, Math.min(255, Math.round(aAcc / totalSamples))),
  };
}

/**
 * Converte qualquer buffer de imagem real (de qualquer resolução e proporção, ex.: 1920x1080)
 * em Pixel Art nas dimensões exatas da grade selecionada (ex.: 40x56), recortando primeiro
 * a janela proporcional (CropRect) para garantir isotropia 1:1 (zero deformação).
 */
export function convertImageBufferToPixelArt(
  source: PixelBuffer,
  targetWidth: number,
  targetHeight: number,
  options: Partial<ImageToPixelArtOptions> = {},
  activePaletteColors: RGBA[] = [],
  explicitCropRect?: CropRect | null
): PixelBuffer {
  const fullOpts: ImageToPixelArtOptions = {
    ...DEFAULT_IMAGE_TO_PIXEL_OPTIONS,
    ...options,
  };

  const dstW = Math.max(1, Math.floor(targetWidth));
  const dstH = Math.max(1, Math.floor(targetHeight));
  const out = createPixelBuffer(dstW, dstH);

  const crop =
    explicitCropRect ??
    computeAspectLockedCropRect(
      source.width,
      source.height,
      dstW,
      dstH,
      fullOpts.cropZoom,
      fullOpts.cropCenterX,
      fullOpts.cropCenterY
    );

  const cellSpanX = crop.width / dstW;
  const cellSpanY = crop.height / dstH;

  for (let ty = 0; ty < dstH; ty++) {
    const y0 = crop.y + ty * cellSpanY;
    const y1 = crop.y + (ty + 1) * cellSpanY;

    for (let tx = 0; tx < dstW; tx++) {
      const x0 = crop.x + tx * cellSpanX;
      const x1 = crop.x + (tx + 1) * cellSpanX;

      const raw = sampleCropSubRegion(
        source,
        x0,
        y0,
        x1,
        y1,
        fullOpts.downsampleMethod
      );
      if (raw.a < 16) continue;

      let r = applyContrastChannel(raw.r, fullOpts.contrastBoost);
      let g = applyContrastChannel(raw.g, fullOpts.contrastBoost);
      let b = applyContrastChannel(raw.b, fullOpts.contrastBoost);

      if (fullOpts.dithering) {
        const ditherOffset = BAYER_2X2[ty & 1]![tx & 1]!;
        r = Math.max(0, Math.min(255, r + ditherOffset));
        g = Math.max(0, Math.min(255, g + ditherOffset));
        b = Math.max(0, Math.min(255, b + ditherOffset));
      }

      const candidate: RGBA = { r, g, b, a: raw.a };
      if (fullOpts.quantizeToActivePalette && activePaletteColors.length > 0) {
        setPixel(out, tx, ty, findNearestPaletteColor(candidate, activePaletteColors));
      } else {
        setPixel(out, tx, ty, candidate);
      }
    }
  }

  if (!fullOpts.quantizeToActivePalette && fullOpts.maxColors >= 2) {
    quantizeBufferToCount(out, fullOpts.maxColors);
  }

  if (fullOpts.autoOutline) {
    const darkColor = activePaletteColors[0] ?? { r: 18, g: 19, b: 26, a: 255 };
    applyAutoOutline(out, darkColor, 4);
  }

  return out;
}

/**
 * Extrai um novo PixelBuffer correspondente exatamente ao CropRect (em resolução original recortada)
 * para exibição sem distorção quando o usuário escolhe visualizar a "Imagem Original" como guia.
 */
export function extractCroppedReferenceBuffer(
  source: PixelBuffer,
  crop: CropRect
): PixelBuffer {
  const w = Math.max(1, Math.min(source.width - crop.x, Math.round(crop.width)));
  const h = Math.max(1, Math.min(source.height - crop.y, Math.round(crop.height)));
  const out = createPixelBuffer(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      setPixel(out, x, y, getPixel(source, crop.x + x, crop.y + y));
    }
  }
  return out;
}

/**
 * Gera uma imagem real sintética de alta definição com gradientes contínuos
 * de iluminação fotográfica (suportando proporções widescreen 16:9, retrato ou quadrada)
 * para permitir testar instantaneamente a conversão Imagem -> Pixel Art e o recorte proporcional.
 */
export function generateSampleRealImage(
  preset: 'portrait' | 'landscape' | 'crystal' = 'portrait',
  width = 160,
  height = 90
): PixelBuffer {
  const buf = createPixelBuffer(width, height);
  const cx = width / 2;
  const cy = height / 2;
  const minDim = Math.min(width, height);

  if (preset === 'landscape') {
    for (let y = 0; y < height; y++) {
      const t = y / height;
      for (let x = 0; x < width; x++) {
        let r = Math.round(35 + t * 210);
        let g = Math.round(25 + t * 110);
        let b = Math.round(90 + (1 - t) * 120);

        const sunDist = Math.hypot(x - cx, y - height * 0.36);
        if (sunDist < minDim * 0.18) {
          const glow = 1 - sunDist / (minDim * 0.18);
          r = Math.min(255, Math.round(r + glow * 90));
          g = Math.min(255, Math.round(g + glow * 120));
          b = Math.min(255, Math.round(b + glow * 60));
        }

        const mountainHeight =
          height * 0.62 -
          Math.sin((x / width) * Math.PI * 2.2) * (height * 0.14) -
          Math.cos((x / width) * Math.PI * 5) * (height * 0.05);
        if (y >= mountainHeight) {
          const depth = (y - mountainHeight) / (height * 0.38);
          const shade = x < cx ? 1.15 : 0.75;
          r = Math.max(15, Math.min(255, Math.round((55 - depth * 30) * shade)));
          g = Math.max(18, Math.min(255, Math.round((48 - depth * 25) * shade)));
          b = Math.max(30, Math.min(255, Math.round((82 - depth * 35) * shade)));
        }

        setPixel(buf, x, y, { r, g, b, a: 255 });
      }
    }
    return buf;
  }

  if (preset === 'crystal') {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dx = (x - cx) / (minDim * 0.34);
        const dy = (y - cy) / (minDim * 0.42);
        const diamond = Math.abs(dx) + Math.abs(dy);
        if (diamond <= 1.0) {
          const light = Math.max(0.2, 1.1 - (dx * 0.5 + dy * 0.5));
          const r = Math.max(0, Math.min(255, Math.round(40 * light + (1 - diamond) * 80)));
          const g = Math.max(0, Math.min(255, Math.round(175 * light + (1 - diamond) * 60)));
          const b = Math.max(0, Math.min(255, Math.round(245 * light)));
          setPixel(buf, x, y, { r, g, b, a: 255 });
        }
      }
    }
    return buf;
  }

  // Preset padrão: 'portrait' (Elmo/Rosto de Cavaleiro com iluminação esférica isotrópica usando minDim)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Fundo gradiente escuro cinematográfico nas laterais widescreen
      const bgGrad = Math.round(18 + (y / height) * 16);
      setPixel(buf, x, y, { r: bgGrad, g: bgGrad + 4, b: bgGrad + 14, a: 255 });

      const nx = (x - cx) / (minDim * 0.36);
      const ny = (y - cy) / (minDim * 0.4);
      const distSq = nx * nx + ny * ny;
      if (distSq <= 1.0) {
        const nz = Math.sqrt(Math.max(0, 1 - distSq));
        const lambert = Math.max(0.18, -0.55 * nx - 0.55 * ny + 0.62 * nz);

        const isVisor = Math.abs(ny + 0.05) < 0.16 && Math.abs(nx) < 0.65;
        const isPlume = ny < -0.55 && Math.abs(nx) < 0.35;

        let baseR = 95;
        let baseG = 115;
        let baseB = 148;
        if (isVisor) {
          baseR = 245;
          baseG = 170;
          baseB = 35;
        } else if (isPlume) {
          baseR = 230;
          baseG = 55;
          baseB = 65;
        }

        setPixel(buf, x, y, {
          r: Math.max(0, Math.min(255, Math.round(baseR * lambert))),
          g: Math.max(0, Math.min(255, Math.round(baseG * lambert))),
          b: Math.max(0, Math.min(255, Math.round(baseB * lambert))),
          a: 255,
        });
      }
    }
  }
  return buf;
}
