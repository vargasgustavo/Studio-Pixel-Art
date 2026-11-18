import { quantizeBufferToCount } from '../palettes/paletteFormats';
import type { RGBA } from '../types';
import { createPixelBuffer, getPixel, setPixel, type PixelBuffer } from './pixelBuffer';
import { applyAutoOutline } from './transforms';

export type ReferenceDisplayMode = 'off' | 'underlay' | 'side_by_side' | 'both';
export type ReferenceImageSourceMode = 'pixelated' | 'original';

export interface ImageToPixelArtOptions {
  quantizeToActivePalette: boolean;
  maxColors: number;
  dithering: boolean;
  contrastBoost: number; // 0..50
  autoOutline: boolean;
}

export interface ReferenceImageState {
  hasReference: boolean;
  name: string;
  originalBuffer: PixelBuffer | null;
  pixelatedBuffer: PixelBuffer | null;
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
};

const BAYER_2X2: readonly [readonly [number, number], readonly [number, number]] = [
  [-12, 12],
  [20, -20],
];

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
 * Converte qualquer buffer de imagem real (de qualquer resolução) em Pixel Art
 * nas dimensões exatas (targetWidth x targetHeight), aplicando amostragem por área,
 * realce de contraste, dithering Bayer 2x2 opcional e quantização de paleta.
 */
export function convertImageBufferToPixelArt(
  source: PixelBuffer,
  targetWidth: number,
  targetHeight: number,
  options: ImageToPixelArtOptions,
  activePaletteColors: RGBA[] = []
): PixelBuffer {
  const out = createPixelBuffer(targetWidth, targetHeight);
  const scaleX = source.width / targetWidth;
  const scaleY = source.height / targetHeight;

  for (let ty = 0; ty < targetHeight; ty++) {
    for (let tx = 0; tx < targetWidth; tx++) {
      // Amostragem do centro do bloco correspondente na imagem original
      const sx = Math.min(source.width - 1, Math.floor((tx + 0.5) * scaleX));
      const sy = Math.min(source.height - 1, Math.floor((ty + 0.5) * scaleY));
      const raw = getPixel(source, sx, sy);
      if (raw.a < 16) continue;

      let r = applyContrastChannel(raw.r, options.contrastBoost);
      let g = applyContrastChannel(raw.g, options.contrastBoost);
      let b = applyContrastChannel(raw.b, options.contrastBoost);

      if (options.dithering) {
        const ditherOffset = BAYER_2X2[ty & 1]![tx & 1]!;
        r = Math.max(0, Math.min(255, r + ditherOffset));
        g = Math.max(0, Math.min(255, g + ditherOffset));
        b = Math.max(0, Math.min(255, b + ditherOffset));
      }

      const candidate: RGBA = { r, g, b, a: raw.a };
      if (options.quantizeToActivePalette && activePaletteColors.length > 0) {
        setPixel(out, tx, ty, findNearestPaletteColor(candidate, activePaletteColors));
      } else {
        setPixel(out, tx, ty, candidate);
      }
    }
  }

  if (!options.quantizeToActivePalette && options.maxColors >= 2) {
    quantizeBufferToCount(out, options.maxColors);
  }

  if (options.autoOutline) {
    const darkColor =
      activePaletteColors[0] ?? { r: 18, g: 19, b: 26, a: 255 };
    applyAutoOutline(out, darkColor, 4);
  }

  return out;
}

/**
 * Gera uma imagem real sintética de alta definição (128x128 com gradientes contínuos
 * de iluminação fotográfica) para permitir testar instantaneamente a conversão Imagem -> Pixel Art
 * e os modos de referência (Do Lado / Por Baixo).
 */
export function generateSampleRealImage(
  preset: 'portrait' | 'landscape' | 'crystal' = 'portrait',
  size = 96
): PixelBuffer {
  const buf = createPixelBuffer(size, size);
  const cx = size / 2;
  const cy = size / 2;

  if (preset === 'landscape') {
    for (let y = 0; y < size; y++) {
      const t = y / size;
      for (let x = 0; x < size; x++) {
        // Céu crepuscular com gradiente contínuo
        let r = Math.round(35 + t * 210);
        let g = Math.round(25 + t * 110);
        let b = Math.round(90 + (1 - t) * 120);

        // Sol no centro-topo
        const sunDist = Math.hypot(x - cx, y - size * 0.36);
        if (sunDist < size * 0.18) {
          const glow = 1 - sunDist / (size * 0.18);
          r = Math.min(255, Math.round(r + glow * 90));
          g = Math.min(255, Math.round(g + glow * 120));
          b = Math.min(255, Math.round(b + glow * 60));
        }

        // Silhueta de montanhas com iluminação lateral
        const mountainHeight =
          size * 0.62 -
          Math.sin((x / size) * Math.PI * 2.2) * (size * 0.14) -
          Math.cos((x / size) * Math.PI * 5) * (size * 0.05);
        if (y >= mountainHeight) {
          const depth = (y - mountainHeight) / (size * 0.38);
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
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x - cx) / (size * 0.34);
        const dy = (y - cy) / (size * 0.42);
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

  // Preset padrão: 'portrait' (Elmo/Rosto de Cavaleiro com iluminação suave esférica)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - cx) / (size * 0.36);
      const ny = (y - cy) / (size * 0.4);
      const distSq = nx * nx + ny * ny;
      if (distSq <= 1.0) {
        const nz = Math.sqrt(Math.max(0, 1 - distSq));
        // Luz vinda do topo-esquerda
        const lambert = Math.max(0.18, -0.55 * nx - 0.55 * ny + 0.62 * nz);

        // Visor dourado no centro e aço azulado ao redor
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
