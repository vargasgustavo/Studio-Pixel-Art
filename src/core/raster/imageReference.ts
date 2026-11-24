import { colorDistancePerceptual } from '../palettes/paletteFormats';
import { rgbaEquals } from '../palettes/defaultPalettes';
import type { RGBA } from '../types';
import { createPixelBuffer, getPixel, setPixel, type PixelBuffer } from './pixelBuffer';
import { applyAutoOutline } from './transforms';

export type ReferenceDisplayMode = 'off' | 'underlay' | 'side_by_side' | 'both';
export type ReferenceImageSourceMode = 'pixelated' | 'original';
export type ImageDownsampleMethod = 'area_average' | 'edge_aware' | 'dominant' | 'nearest';
export type ImageDitherMode = 'none' | 'bayer_2x2' | 'bayer_4x4' | 'atkinson';
export type BackgroundRemovalMode = 'none' | 'flood_corners' | 'chroma_key';
export type ImageConversionPresetId =
  | 'clean_sprite'
  | 'cutout_sprite'
  | 'retro_16bit'
  | 'classic_8bit'
  | 'lineart_guide';

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageToPixelArtOptions {
  presetId: ImageConversionPresetId;
  quantizeToActivePalette: boolean;
  maxColors: number; // 2..64
  dithering: boolean; // Mantido por compatibilidade com chamadas legadas
  ditherMode: ImageDitherMode;
  ditherStrength: number; // 0..100
  contrastBoost: number; // 0..60
  saturationBoost: number; // -100..100
  brightnessOffset: number; // -50..50
  edgeSharpness: number; // 0..100
  removeBackground: BackgroundRemovalMode;
  bgTolerance: number; // 5..90
  cleanupOrphans: boolean;
  hardAlpha: boolean;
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
  presetId: 'clean_sprite',
  quantizeToActivePalette: false,
  maxColors: 16,
  dithering: false,
  ditherMode: 'none',
  ditherStrength: 45,
  contrastBoost: 15,
  saturationBoost: 10,
  brightnessOffset: 0,
  edgeSharpness: 40,
  removeBackground: 'none',
  bgTolerance: 28,
  cleanupOrphans: true,
  hardAlpha: true,
  autoOutline: false,
  downsampleMethod: 'edge_aware',
  cropZoom: 1.0,
  cropCenterX: 0.5,
  cropCenterY: 0.5,
};

export interface ImageConversionPresetDefinition {
  id: ImageConversionPresetId;
  label: string;
  shortLabel: string;
  description: string;
  options: Partial<ImageToPixelArtOptions>;
}

export const IMAGE_CONVERSION_PRESETS: readonly ImageConversionPresetDefinition[] = [
  {
    id: 'clean_sprite',
    label: 'Sprite Limpo (Cel-Shaded)',
    shortLabel: 'Sprite Limpo',
    description:
      'Clusters de cor limpos (16 cores, sem ruído de dither, realce de traço e limpeza de pixels isolados). Ideal para personagens e objetos.',
    options: {
      presetId: 'clean_sprite',
      maxColors: 16,
      dithering: false,
      ditherMode: 'none',
      contrastBoost: 15,
      saturationBoost: 12,
      edgeSharpness: 45,
      removeBackground: 'none',
      cleanupOrphans: true,
      hardAlpha: true,
      autoOutline: false,
      downsampleMethod: 'edge_aware',
    },
  },
  {
    id: 'cutout_sprite',
    label: 'Recortar Fundo + Contorno 1px',
    shortLabel: 'Sem Fundo + Borda',
    description:
      'Remove automaticamente o fundo conectado às bordas, limpa ruídos e aplica contorno de 1px ao redor do personagem.',
    options: {
      presetId: 'cutout_sprite',
      maxColors: 16,
      dithering: false,
      ditherMode: 'none',
      contrastBoost: 18,
      saturationBoost: 15,
      edgeSharpness: 50,
      removeBackground: 'flood_corners',
      bgTolerance: 30,
      cleanupOrphans: true,
      hardAlpha: true,
      autoOutline: true,
      downsampleMethod: 'edge_aware',
    },
  },
  {
    id: 'retro_16bit',
    label: 'Retrô 16-Bit (Dither Atkinson)',
    shortLabel: '16-Bit Atkinson',
    description:
      '24 cores com difusão de erro de Atkinson que preserva áreas lisas limpas e suaviza apenas transições de luz.',
    options: {
      presetId: 'retro_16bit',
      maxColors: 24,
      dithering: true,
      ditherMode: 'atkinson',
      ditherStrength: 55,
      contrastBoost: 12,
      saturationBoost: 15,
      edgeSharpness: 30,
      removeBackground: 'none',
      cleanupOrphans: false,
      hardAlpha: true,
      autoOutline: false,
      downsampleMethod: 'area_average',
    },
  },
  {
    id: 'classic_8bit',
    label: 'Clássico 8-Bit (Bayer 4×4)',
    shortLabel: '8-Bit Retrô',
    description:
      'Paleta enxuta de 8 cores com textura reticulada Bayer 4×4 e cor dominante para estética clássica de console.',
    options: {
      presetId: 'classic_8bit',
      maxColors: 8,
      dithering: true,
      ditherMode: 'bayer_4x4',
      ditherStrength: 45,
      contrastBoost: 24,
      saturationBoost: 20,
      edgeSharpness: 60,
      removeBackground: 'none',
      cleanupOrphans: false,
      hardAlpha: true,
      autoOutline: false,
      downsampleMethod: 'dominant',
    },
  },
  {
    id: 'lineart_guide',
    label: 'Guia de Traço / Lineart (Tracing)',
    shortLabel: 'Guia de Traço',
    description:
      'Alto contraste e nitidez máxima de bordas com 8 tons para desenhar por cima no modo Por Baixo.',
    options: {
      presetId: 'lineart_guide',
      maxColors: 8,
      dithering: false,
      ditherMode: 'none',
      contrastBoost: 36,
      saturationBoost: -15,
      edgeSharpness: 85,
      removeBackground: 'none',
      cleanupOrphans: true,
      hardAlpha: true,
      autoOutline: false,
      downsampleMethod: 'edge_aware',
    },
  },
] as const;

const BAYER_2X2: readonly [readonly [number, number], readonly [number, number]] = [
  [-0.375, 0.125],
  [0.375, -0.125],
];

const BAYER_4X4: readonly (readonly number[])[] = [
  [-0.46875, 0.03125, -0.34375, 0.15625],
  [0.28125, -0.21875, 0.40625, -0.09375],
  [-0.28125, 0.21875, -0.40625, 0.09375],
  [0.46875, -0.03125, 0.34375, -0.15625],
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
    maxCropH = srcH;
    maxCropW = srcH * dstRatio;
  } else {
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

function findNearestPaletteColor(color: RGBA, palette: readonly RGBA[]): RGBA {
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

function applyTonalAdjustments(
  rIn: number,
  gIn: number,
  bIn: number,
  brightnessOffset: number,
  contrastBoost: number,
  saturationBoost: number
): { r: number; g: number; b: number } {
  // 1. Brilho
  let r = rIn + brightnessOffset;
  let g = gIn + brightnessOffset;
  let b = bIn + brightnessOffset;

  // 2. Contraste
  if (contrastBoost > 0) {
    const c = Math.min(60, contrastBoost);
    const factor = (259 * (c * 2 + 255)) / (255 * (259 - c * 2));
    r = factor * (r - 128) + 128;
    g = factor * (g - 128) + 128;
    b = factor * (b - 128) + 128;
  }

  // 3. Saturação perceptual (Rec. 709 luma)
  if (saturationBoost !== 0) {
    const satFactor = Math.max(0, 1 + saturationBoost / 100);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = luma + (r - luma) * satFactor;
    g = luma + (g - luma) * satFactor;
    b = luma + (b - luma) * satFactor;
  }

  return {
    r: Math.max(0, Math.min(255, Math.round(r))),
    g: Math.max(0, Math.min(255, Math.round(g))),
    b: Math.max(0, Math.min(255, Math.round(b))),
  };
}

/**
 * Amostra uma sub-região retangular [x0, x1) x [y0, y1) da imagem original usando
 * o método selecionado ('area_average', 'edge_aware', 'dominant' ou 'nearest').
 */
function sampleCropSubRegion(
  source: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  method: ImageDownsampleMethod,
  edgeSharpness = 40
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
  const stepsX = Math.min(6, spanX);
  const stepsY = Math.min(6, spanY);

  if (method === 'dominant') {
    const buckets = new Map<
      number,
      { count: number; rSum: number; gSum: number; bSum: number; aSum: number }
    >();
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

  // Coleta as amostras da sub-região para 'area_average' e 'edge_aware'
  const samples: { r: number; g: number; b: number; a: number; luma: number }[] = [];
  let lumaSum = 0;
  let aAcc = 0;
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
        const luma = 0.299 * px.r + 0.587 * px.g + 0.114 * px.b;
        samples.push({ r: px.r, g: px.g, b: px.b, a: px.a, luma });
        lumaSum += luma;
      }
    }
  }

  if (samples.length === 0 || totalSamples === 0) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }

  const meanLuma = lumaSum / samples.length;
  const sharpnessNorm =
    method === 'edge_aware' ? Math.max(0, Math.min(1, edgeSharpness / 100)) : 0;

  let rAcc = 0;
  let gAcc = 0;
  let bAcc = 0;
  let weightSum = 0;

  for (const s of samples) {
    let w = s.a / 255;
    if (sharpnessNorm > 0) {
      // Realça traços escuros e bordas de alto contraste local dentro da célula
      const contrastDelta = Math.abs(s.luma - meanLuma) / 128;
      const darkStrokeBonus = s.luma < meanLuma ? (meanLuma - s.luma) / 128 : 0;
      w *= 1 + sharpnessNorm * (contrastDelta * 2.2 + darkStrokeBonus * 2.8);
    }
    rAcc += s.r * w;
    gAcc += s.g * w;
    bAcc += s.b * w;
    weightSum += w;
  }

  if (weightSum <= 0) {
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
 * Remove o fundo da imagem convertida por Flood-Fill a partir das 4 bordas ('flood_corners')
 * ou por Chroma-Key global ('chroma_key'), preservando o interior do personagem.
 */
function applyBackgroundRemoval(
  buffer: PixelBuffer,
  mode: BackgroundRemovalMode,
  tolerance: number
): void {
  if (mode === 'none') return;
  const w = buffer.width;
  const h = buffer.height;
  if (w < 2 || h < 2) return;

  // Estima a cor de fundo a partir dos 4 cantos do recorte
  const corners = [
    getPixel(buffer, 0, 0),
    getPixel(buffer, w - 1, 0),
    getPixel(buffer, 0, h - 1),
    getPixel(buffer, w - 1, h - 1),
  ].filter((c) => c.a > 0);

  if (corners.length === 0) return;

  // Escolhe o canto mais representativo (menor distância média aos demais cantos)
  let bgKey = corners[0]!;
  let minTotalDist = Number.POSITIVE_INFINITY;
  for (const cA of corners) {
    let sum = 0;
    for (const cB of corners) {
      sum += colorDistancePerceptual(cA, cB);
    }
    if (sum < minTotalDist) {
      minTotalDist = sum;
      bgKey = cA;
    }
  }

  const maxDist = Math.max(8, tolerance * 2.4);

  if (mode === 'chroma_key') {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = getPixel(buffer, x, y);
        if (px.a === 0) continue;
        if (colorDistancePerceptual(px, bgKey) <= maxDist) {
          setPixel(buffer, x, y, { r: 0, g: 0, b: 0, a: 0 });
        }
      }
    }
    return;
  }

  // 'flood_corners': BFS 4-conectado iniciando em todas as células das bordas externas que batem com bgKey
  const visited = new Uint8Array(w * h);
  const queueX: number[] = [];
  const queueY: number[] = [];

  const tryEnqueue = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    const px = getPixel(buffer, x, y);
    if (px.a === 0 || colorDistancePerceptual(px, bgKey) <= maxDist) {
      queueX.push(x);
      queueY.push(y);
    }
  };

  for (let x = 0; x < w; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    tryEnqueue(0, y);
    tryEnqueue(w - 1, y);
  }

  let head = 0;
  while (head < queueX.length) {
    const cx = queueX[head]!;
    const cy = queueY[head]!;
    head++;

    setPixel(buffer, cx, cy, { r: 0, g: 0, b: 0, a: 0 });

    tryEnqueue(cx + 1, cy);
    tryEnqueue(cx - 1, cy);
    tryEnqueue(cx, cy + 1);
    tryEnqueue(cx, cy - 1);
  }
}

/**
 * Extrai até `maxColors` cores representativas de um PixelBuffer combinando
 * seleção farthest-point ponderada por frequência + 2 iterações de refinamento K-Means.
 */
export function extractPaletteFromReferenceBuffer(
  buffer: PixelBuffer,
  maxColors = 16
): RGBA[] {
  const targetCount = Math.max(2, Math.min(64, Math.floor(maxColors)));
  const colorFreq = new Map<number, { color: RGBA; count: number }>();

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const px = getPixel(buffer, x, y);
      if (px.a < 16) continue;
      // Agrupa tons muito próximos (5 bits por canal) para acelerar clustering
      const key = ((px.r >> 2) << 12) | ((px.g >> 2) << 6) | (px.b >> 2);
      const existing = colorFreq.get(key);
      if (existing) {
        existing.count++;
      } else {
        colorFreq.set(key, { color: { r: px.r, g: px.g, b: px.b, a: 255 }, count: 1 });
      }
    }
  }

  const entries = Array.from(colorFreq.values()).sort((a, b) => b.count - a.count);
  if (entries.length === 0) return [];
  if (entries.length <= targetCount) {
    return entries.map((e) => e.color);
  }

  // 1. Inicialização Farthest-Point Ponderada (K-Means++)
  const centroids: RGBA[] = [entries[0]!.color];
  const remaining = entries.slice(1);

  while (centroids.length < targetCount && remaining.length > 0) {
    let bestIdx = 0;
    let bestScore = -1;
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i]!;
      let minDist = Number.POSITIVE_INFINITY;
      for (const c of centroids) {
        const d = colorDistancePerceptual(cand.color, c);
        if (d < minDist) minDist = d;
      }
      const score = minDist * Math.pow(cand.count, 0.38);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    centroids.push(remaining[bestIdx]!.color);
    remaining.splice(bestIdx, 1);
  }

  // 2. Duas passadas de refinamento K-Means para estabilizar tons médios e destaques
  for (let iter = 0; iter < 2; iter++) {
    const sums = centroids.map(() => ({ r: 0, g: 0, b: 0, w: 0 }));
    for (const entry of entries) {
      let bestK = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      for (let k = 0; k < centroids.length; k++) {
        const d = colorDistancePerceptual(entry.color, centroids[k]!);
        if (d < bestDist) {
          bestDist = d;
          bestK = k;
        }
      }
      const bucket = sums[bestK]!;
      bucket.r += entry.color.r * entry.count;
      bucket.g += entry.color.g * entry.count;
      bucket.b += entry.color.b * entry.count;
      bucket.w += entry.count;
    }

    for (let k = 0; k < centroids.length; k++) {
      const b = sums[k]!;
      if (b.w > 0) {
        centroids[k] = {
          r: Math.round(b.r / b.w),
          g: Math.round(b.g / b.w),
          b: Math.round(b.b / b.w),
          a: 255,
        };
      }
    }
  }

  // Ordena a paleta extraída por luminância (do mais escuro ao mais claro)
  return centroids.sort(
    (a, b) => 0.299 * a.r + 0.587 * a.g + 0.114 * a.b - (0.299 * b.r + 0.587 * b.g + 0.114 * b.b)
  );
}

/**
 * Quantiza o buffer para a paleta-alvo aplicando o algoritmo de Dithering escolhido
 * ('none', 'bayer_2x2', 'bayer_4x4' ou 'atkinson').
 */
function applyQuantizationAndDither(
  buffer: PixelBuffer,
  palette: readonly RGBA[],
  ditherMode: ImageDitherMode,
  ditherStrength: number
): void {
  if (palette.length === 0) return;
  const w = buffer.width;
  const h = buffer.height;
  const strength = Math.max(0, Math.min(1, ditherStrength / 100));

  if (ditherMode === 'atkinson' && strength > 0) {
    // Buffer flutuante RGB para difusão de erro de Bill Atkinson (propaga 6/8 do erro)
    const errR = new Float32Array(w * h);
    const errG = new Float32Array(w * h);
    const errB = new Float32Array(w * h);

    const addErr = (x: number, y: number, dr: number, dg: number, db: number) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const i = y * w + x;
      errR[i] = (errR[i] ?? 0) + dr;
      errG[i] = (errG[i] ?? 0) + dg;
      errB[i] = (errB[i] ?? 0) + db;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = getPixel(buffer, x, y);
        if (px.a === 0) continue;
        const i = y * w + x;

        const r = Math.max(0, Math.min(255, Math.round(px.r + (errR[i] ?? 0))));
        const g = Math.max(0, Math.min(255, Math.round(px.g + (errG[i] ?? 0))));
        const b = Math.max(0, Math.min(255, Math.round(px.b + (errB[i] ?? 0))));

        const nearest = findNearestPaletteColor({ r, g, b, a: px.a }, palette);
        setPixel(buffer, x, y, nearest);

        const qErrR = ((r - nearest.r) * strength) / 8;
        const qErrG = ((g - nearest.g) * strength) / 8;
        const qErrB = ((b - nearest.b) * strength) / 8;

        addErr(x + 1, y, qErrR, qErrG, qErrB);
        addErr(x + 2, y, qErrR, qErrG, qErrB);
        addErr(x - 1, y + 1, qErrR, qErrG, qErrB);
        addErr(x, y + 1, qErrR, qErrG, qErrB);
        addErr(x + 1, y + 1, qErrR, qErrG, qErrB);
        addErr(x, y + 2, qErrR, qErrG, qErrB);
      }
    }
    return;
  }

  const amplitude = 42 * strength;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = getPixel(buffer, x, y);
      if (px.a === 0) continue;

      let r = px.r;
      let g = px.g;
      let b = px.b;

      if (ditherMode === 'bayer_2x2' && strength > 0) {
        const offset = Math.round(BAYER_2X2[y & 1]![x & 1]! * amplitude);
        r = Math.max(0, Math.min(255, r + offset));
        g = Math.max(0, Math.min(255, g + offset));
        b = Math.max(0, Math.min(255, b + offset));
      } else if (ditherMode === 'bayer_4x4' && strength > 0) {
        const offset = Math.round(BAYER_4X4[y & 3]![x & 3]! * amplitude);
        r = Math.max(0, Math.min(255, r + offset));
        g = Math.max(0, Math.min(255, g + offset));
        b = Math.max(0, Math.min(255, b + offset));
      }

      const nearest = findNearestPaletteColor({ r, g, b, a: px.a }, palette);
      setPixel(buffer, x, y, nearest);
    }
  }
}

/**
 * Remove pixels órfãos isolados (1px de ruído cercado por vizinhos ortogonais uniformes)
 * para formar clusters limpos de Pixel Art.
 */
function cleanupOrphanNoisePixels(buffer: PixelBuffer): void {
  const w = buffer.width;
  const h = buffer.height;
  if (w < 3 || h < 3) return;

  const snap = createPixelBuffer(w, h, new Uint8ClampedArray(buffer.data));

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const center = getPixel(snap, x, y);
      const nUp = getPixel(snap, x, y - 1);
      const nDown = getPixel(snap, x, y + 1);
      const nLeft = getPixel(snap, x - 1, y);
      const nRight = getPixel(snap, x + 1, y);

      if (center.a > 0) {
        // 1. Pixel totalmente isolado no vazio transparente
        if (nUp.a === 0 && nDown.a === 0 && nLeft.a === 0 && nRight.a === 0) {
          setPixel(buffer, x, y, { r: 0, g: 0, b: 0, a: 0 });
          continue;
        }

        // 2. Se o pixel central é diferente de todos os 4 vizinhos, mas 3 ou 4 vizinhos têm exatamente a mesma cor
        const sameAsAny =
          rgbaEquals(center, nUp) ||
          rgbaEquals(center, nDown) ||
          rgbaEquals(center, nLeft) ||
          rgbaEquals(center, nRight);

        if (!sameAsAny) {
          const neighbors = [nUp, nDown, nLeft, nRight].filter((n) => n.a > 0);
          for (const candidate of neighbors) {
            const count = neighbors.filter((n) => rgbaEquals(n, candidate)).length;
            if (count >= 3) {
              setPixel(buffer, x, y, candidate);
              break;
            }
          }
        }
      }
    }
  }
}

/**
 * Converte qualquer buffer de imagem real (de qualquer resolução e proporção, ex.: 1920x1080)
 * em Pixel Art nas dimensões exatas da grade selecionada (ex.: 40x56), executando o pipeline PDI completo:
 * 1. Recorte Proporcional Isótropo (CropRect)
 * 2. Amostragem Sensível a Bordas + Ajuste Tonal (Brilho, Contraste, Saturação) + Corte Alpha 1-Bit
 * 3. Remoção Inteligente de Fundo (Flood-Matte pelas Bordas ou Chroma-Key)
 * 4. Quantização Perceptual K-Means++ e Dithering Integrado (Sem Dither, Bayer 2x2, Bayer 4x4 ou Atkinson)
 * 5. Limpeza Pós-Conversão de Pixels Órfãos e Auto-Outline 1px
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

  // Sincroniza flag booleana legada `dithering` caso `ditherMode` não tenha sido passado explicitamente
  let effectiveDitherMode: ImageDitherMode = fullOpts.ditherMode;
  if (options.dithering === false && options.ditherMode === undefined) {
    effectiveDitherMode = 'none';
  } else if (
    options.dithering === true &&
    options.ditherMode === undefined &&
    effectiveDitherMode === 'none'
  ) {
    effectiveDitherMode = 'bayer_2x2';
  }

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

  // Etapa 1 & 2: Amostragem Isótropa Sensível a Bordas + Ajuste Tonal + Corte de Alpha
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
        fullOpts.downsampleMethod,
        fullOpts.edgeSharpness
      );

      const alphaThreshold = fullOpts.hardAlpha ? 96 : 16;
      if (raw.a < alphaThreshold) continue;

      const tonal = applyTonalAdjustments(
        raw.r,
        raw.g,
        raw.b,
        fullOpts.brightnessOffset,
        fullOpts.contrastBoost,
        fullOpts.saturationBoost
      );

      setPixel(out, tx, ty, {
        r: tonal.r,
        g: tonal.g,
        b: tonal.b,
        a: fullOpts.hardAlpha ? 255 : raw.a,
      });
    }
  }

  // Etapa 3: Remoção Automática de Fundo (antes da quantização para não gastar slots de paleta com o fundo)
  if (fullOpts.removeBackground !== 'none') {
    applyBackgroundRemoval(out, fullOpts.removeBackground, fullOpts.bgTolerance);
  }

  // Etapa 4: Quantização Perceptual + Dithering Integrado
  const shouldQuantizeToActive =
    fullOpts.quantizeToActivePalette && activePaletteColors.length > 0;
  const shouldQuantizeToMaxColors =
    !shouldQuantizeToActive &&
    fullOpts.maxColors >= 2 &&
    // Se uma chamada explícita desligou quantizeToActivePalette e não pediu maxColors customizado em modo nearest puro,
    // preserva cores exatas quando maxColors >= 256
    fullOpts.maxColors < 256;

  if (shouldQuantizeToActive) {
    applyQuantizationAndDither(
      out,
      activePaletteColors,
      effectiveDitherMode,
      fullOpts.ditherStrength
    );
  } else if (shouldQuantizeToMaxColors) {
    const extractedPalette = extractPaletteFromReferenceBuffer(out, fullOpts.maxColors);
    if (extractedPalette.length > 0) {
      applyQuantizationAndDither(
        out,
        extractedPalette,
        effectiveDitherMode,
        fullOpts.ditherStrength
      );
    }
  }

  // Etapa 5: Limpeza de Pixels Órfãos (apenas quando não está usando dither intencional)
  if (fullOpts.cleanupOrphans && effectiveDitherMode === 'none') {
    cleanupOrphanNoisePixels(out);
  }

  // Etapa 6: Contorno Automático de 1px ao redor da silhueta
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
      const bgGrad = Math.round(18 + (y / height) * 8);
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
