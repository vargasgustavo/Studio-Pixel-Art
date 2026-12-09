import {
  clearPixelBuffer,
  createPixelBuffer,
  getPixel,
  setPixel,
  type PixelBuffer,
} from './pixelBuffer';
import type { RGBA } from '../types';

export type ReferenceDrawTarget =
  | 'new_layer'
  | 'active_layer_merge'
  | 'active_layer_replace'
  | 'separated_layers';

export type ReferenceAutoDrawOrder = 'artistic' | 'by_color';

export interface ReferencePaletteSwatch {
  rgba: RGBA;
  hex: string;
  pixelCount: number;
  percentage: number;
}

export interface ReferenceDrawSettings {
  target: ReferenceDrawTarget;
  applyToAllFrames: boolean;
  hideUnderlayAfterDraw: boolean;
  autoDrawOnImport: boolean;
  extractPaletteOnDraw: boolean;
  animatedOrder: ReferenceAutoDrawOrder;
  stampScalePercent: number; // 25..100 (100 = quadro inteiro)
  stampOffsetXPercent: number; // 0..100 (50 = centro)
  stampOffsetYPercent: number; // 0..100 (50 = centro)
}

export interface ReferenceAutoDrawProgress {
  active: boolean;
  drawnPixels: number;
  totalPixels: number;
  currentHex: string;
  currentStageLabel: string;
  target: ReferenceDrawTarget;
}

export interface SmartSeparatedLayers {
  outline: PixelBuffer;
  shading: PixelBuffer;
  base: PixelBuffer;
  counts: {
    outline: number;
    shading: number;
    base: number;
    total: number;
  };
}

export interface AutoDrawPixelStep {
  x: number;
  y: number;
  rgba: RGBA;
  hex: string;
  bucket: 'outline' | 'base' | 'shading';
}

export const DEFAULT_REFERENCE_DRAW_SETTINGS: ReferenceDrawSettings = {
  target: 'new_layer',
  applyToAllFrames: false,
  hideUnderlayAfterDraw: true,
  autoDrawOnImport: false,
  extractPaletteOnDraw: false,
  animatedOrder: 'artistic',
  stampScalePercent: 100,
  stampOffsetXPercent: 50,
  stampOffsetYPercent: 50,
};

export const IDLE_REFERENCE_AUTO_DRAW_PROGRESS: ReferenceAutoDrawProgress = {
  active: false,
  drawnPixels: 0,
  totalPixels: 0,
  currentHex: '#000000',
  currentStageLabel: '',
  target: 'new_layer',
};

export function rgbaToHexUpper(c: RGBA): string {
  const r = Math.max(0, Math.min(255, Math.round(c.r)))
    .toString(16)
    .padStart(2, '0');
  const g = Math.max(0, Math.min(255, Math.round(c.g)))
    .toString(16)
    .padStart(2, '0');
  const b = Math.max(0, Math.min(255, Math.round(c.b)))
    .toString(16)
    .padStart(2, '0');
  return `#${r}${g}${b}`.toUpperCase();
}

function pixelLuminance(c: RGBA): number {
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

/**
 * Extrai a paleta real da imagem de referência com código #HEX,
 * contagem exata de pixels e porcentagem de cobertura.
 */
export function extractReferencePaletteBreakdown(
  buffer: PixelBuffer,
  maxEntries = 64
): ReferencePaletteSwatch[] {
  const counts = new Map<number, { rgba: RGBA; count: number }>();
  let totalOpaque = 0;

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const c = getPixel(buffer, x, y);
      if (c.a === 0) continue;
      totalOpaque++;
      const key = (c.r << 16) | (c.g << 8) | c.b;
      const existing = counts.get(key);
      if (existing) {
        existing.count++;
      } else {
        counts.set(key, { rgba: { r: c.r, g: c.g, b: c.b, a: 255 }, count: 1 });
      }
    }
  }

  if (totalOpaque === 0) return [];

  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, Math.max(1, maxEntries))
    .map((entry) => ({
      rgba: entry.rgba,
      hex: rgbaToHexUpper(entry.rgba),
      pixelCount: entry.count,
      percentage: Math.round((entry.count / totalOpaque) * 1000) / 10,
    }));
}

/**
 * Particiona determinísticamente 100% dos pixels opacos em 3 camadas editáveis:
 * - outline (Contorno / Lineart)
 * - shading (Sombras & Luzes)
 * - base (Cores Base)
 * A soma composta (outline sobre shading sobre base) reproduz fielmente o buffer original.
 */
export function decomposeBufferIntoSmartLayers(buffer: PixelBuffer): SmartSeparatedLayers {
  const outline = createPixelBuffer(buffer.width, buffer.height);
  const shading = createPixelBuffer(buffer.width, buffer.height);
  const base = createPixelBuffer(buffer.width, buffer.height);

  const lumas: number[] = [];
  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const c = getPixel(buffer, x, y);
      if (c.a > 0) {
        lumas.push(pixelLuminance(c));
      }
    }
  }

  if (lumas.length === 0) {
    return {
      outline,
      shading,
      base,
      counts: { outline: 0, shading: 0, base: 0, total: 0 },
    };
  }

  lumas.sort((a, b) => a - b);
  const p22 = lumas[Math.floor((lumas.length - 1) * 0.22)] ?? 60;
  const p80 = lumas[Math.floor((lumas.length - 1) * 0.8)] ?? 200;
  const hasDistinctLuminanceSpread = p80 - p22 >= 26;

  let outlineCount = 0;
  let shadingCount = 0;
  let baseCount = 0;

  const isBoundaryPixel = (x: number, y: number): boolean => {
    if (x === 0 || y === 0 || x === buffer.width - 1 || y === buffer.height - 1) {
      return true;
    }
    return (
      getPixel(buffer, x - 1, y).a === 0 ||
      getPixel(buffer, x + 1, y).a === 0 ||
      getPixel(buffer, x, y - 1).a === 0 ||
      getPixel(buffer, x, y + 1).a === 0
    );
  };

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const c = getPixel(buffer, x, y);
      if (c.a === 0) continue;
      const luma = pixelLuminance(c);
      const boundary = isBoundaryPixel(x, y);

      if (luma < 62 || (boundary && luma <= Math.min(125, p22 + 30))) {
        setPixel(outline, x, y, c);
        outlineCount++;
      } else if (
        hasDistinctLuminanceSpread &&
        (luma >= Math.max(190, p80) || luma <= Math.min(95, p22))
      ) {
        setPixel(shading, x, y, c);
        shadingCount++;
      } else {
        setPixel(base, x, y, c);
        baseCount++;
      }
    }
  }

  return {
    outline,
    shading,
    base,
    counts: {
      outline: outlineCount,
      shading: shadingCount,
      base: baseCount,
      total: outlineCount + shadingCount + baseCount,
    },
  };
}

/**
 * Gera a sequência ordenada de pixels para o Auto-Desenho Animado (Auto-Paint).
 * - 'artistic': Contorno -> Cores Base (por frequência) -> Sombras & Luzes
 * - 'by_color': Agrupado estritamente por cor dominante da paleta
 */
export function buildAutoDrawStrokeSequence(
  buffer: PixelBuffer,
  order: ReferenceAutoDrawOrder = 'artistic'
): AutoDrawPixelStep[] {
  const smart = decomposeBufferIntoSmartLayers(buffer);
  const colorRank = new Map<string, number>();
  const breakdown = extractReferencePaletteBreakdown(buffer, 256);
  breakdown.forEach((sw, idx) => colorRank.set(sw.hex, idx));

  const outlineSteps: AutoDrawPixelStep[] = [];
  const baseSteps: AutoDrawPixelStep[] = [];
  const shadingSteps: AutoDrawPixelStep[] = [];

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const cOut = getPixel(smart.outline, x, y);
      if (cOut.a > 0) {
        outlineSteps.push({ x, y, rgba: cOut, hex: rgbaToHexUpper(cOut), bucket: 'outline' });
        continue;
      }
      const cBase = getPixel(smart.base, x, y);
      if (cBase.a > 0) {
        baseSteps.push({ x, y, rgba: cBase, hex: rgbaToHexUpper(cBase), bucket: 'base' });
        continue;
      }
      const cShade = getPixel(smart.shading, x, y);
      if (cShade.a > 0) {
        shadingSteps.push({ x, y, rgba: cShade, hex: rgbaToHexUpper(cShade), bucket: 'shading' });
      }
    }
  }

  if (order === 'by_color') {
    const all = [...outlineSteps, ...baseSteps, ...shadingSteps];
    all.sort((a, b) => {
      const ra = colorRank.get(a.hex) ?? 9999;
      const rb = colorRank.get(b.hex) ?? 9999;
      if (ra !== rb) return ra - rb;
      if (a.y !== b.y) return a.y - b.y;
      return a.x - b.x;
    });
    return all;
  }

  // Ordem artística: 1) Contorno (varredura), 2) Cores Base (por cor dominante), 3) Sombras & Luzes (por luminância)
  baseSteps.sort((a, b) => {
    const ra = colorRank.get(a.hex) ?? 9999;
    const rb = colorRank.get(b.hex) ?? 9999;
    if (ra !== rb) return ra - rb;
    if (a.y !== b.y) return a.y - b.y;
    return a.x - b.x;
  });

  shadingSteps.sort((a, b) => {
    const la = Math.round(pixelLuminance(a.rgba) / 16);
    const lb = Math.round(pixelLuminance(b.rgba) / 16);
    if (la !== lb) return la - lb;
    if (a.y !== b.y) return a.y - b.y;
    return a.x - b.x;
  });

  return [...outlineSteps, ...baseSteps, ...shadingSteps];
}

/**
 * Copia o buffer de referência sobre um buffer destino preservando transparência no modo 'merge'
 * ou substituindo integralmente no modo 'replace'.
 */
export function blitReferenceBufferOntoTarget(
  source: PixelBuffer,
  dest: PixelBuffer,
  mode: 'merge' | 'replace'
): void {
  if (mode === 'replace') {
    clearPixelBuffer(dest);
  }
  const copyW = Math.min(source.width, dest.width);
  const copyH = Math.min(source.height, dest.height);
  for (let y = 0; y < copyH; y++) {
    for (let x = 0; x < copyW; x++) {
      const px = getPixel(source, x, y);
      if (mode === 'replace' || px.a > 0) {
        setPixel(dest, x, y, px);
      }
    }
  }
}
