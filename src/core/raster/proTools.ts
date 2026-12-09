import {
  createPixelBuffer,
  getPixel,
  isWithinBounds,
  mergeDirtyRects,
  setPixel,
  type DirtyRect,
  type PixelBuffer,
} from './pixelBuffer';
import { hsvToRgba, rgbaToHsv } from '../palettes/defaultPalettes';
import type { Point2D, RGBA } from '../types';

export type BrushInkMode =
  | 'normal'
  | 'shade_lighten'
  | 'shade_darken'
  | 'dither_50'
  | 'dither_25'
  | 'dither_75';

const BAYER_4X4: readonly (readonly number[])[] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function colorLuma(c: RGBA): number {
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

/**
 * Pincel de Luz & Sombra por Rampa (Shading Brush com Hue-Shifting):
 * - Clareia (deslocando matiz suavemente para quente) ou escurece (matiz frio).
 * - Se houver cor compatível na paleta ativa em degrau adjacente, aproxima pela rampa da paleta.
 */
export function computeShadedColor(
  pixel: RGBA,
  direction: 'lighten' | 'darken',
  palette: readonly RGBA[] = [],
  usePaletteRamp = true
): RGBA {
  if (pixel.a === 0) return pixel;
  const srcLuma = colorLuma(pixel);

  if (usePaletteRamp && palette.length >= 2) {
    let best: RGBA | null = null;
    let bestScore = Infinity;
    for (const cand of palette) {
      if (cand.a === 0) continue;
      const cLuma = colorLuma(cand);
      const deltaLuma = direction === 'lighten' ? cLuma - srcLuma : srcLuma - cLuma;
      if (deltaLuma < 10 || deltaLuma > 95) continue;
      const dr = cand.r - pixel.r;
      const dg = cand.g - pixel.g;
      const db = cand.b - pixel.b;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist < 130 && dist < bestScore) {
        bestScore = dist;
        best = { r: cand.r, g: cand.g, b: cand.b, a: pixel.a };
      }
    }
    if (best) return best;
  }

  // Fallback artístico com Hue-Shifting (luzes mais quentes rumo a 60°, sombras mais frias rumo a 250°)
  const hsv = rgbaToHsv(pixel);
  let nextH = hsv.h;
  if (direction === 'lighten') {
    const targetH = 60;
    const diff = ((targetH - hsv.h + 540) % 360) - 180;
    nextH = (hsv.h + Math.max(-10, Math.min(10, diff * 0.22)) + 360) % 360;
    return hsvToRgba(nextH, Math.max(0.04, hsv.s - 0.05), Math.min(1, hsv.v + 0.14), pixel.a);
  } else {
    const targetH = 250;
    const diff = ((targetH - hsv.h + 540) % 360) - 180;
    nextH = (hsv.h + Math.max(-10, Math.min(10, diff * 0.22)) + 360) % 360;
    return hsvToRgba(nextH, Math.min(1, hsv.s + 0.06), Math.max(0.05, hsv.v - 0.14), pixel.a);
  }
}

/**
 * Decide se o pixel (x, y) recebe a Cor Primária (true) ou Secundária (false)
 * segundo o padrão de Dithering escolhido (25%, 50% xadrez ou 75%).
 */
export function shouldPaintDitherPixel(
  x: number,
  y: number,
  mode: 'dither_50' | 'dither_25' | 'dither_75'
): boolean {
  const ix = ((Math.floor(x) % 4) + 4) % 4;
  const iy = ((Math.floor(y) % 4) + 4) % 4;
  if (mode === 'dither_50') {
    return ((ix + iy) & 1) === 0;
  }
  const threshold = BAYER_4X4[iy]?.[ix] ?? 0;
  if (mode === 'dither_25') return threshold < 4;
  return threshold < 12;
}

/**
 * Carimba um Pincel Customizado (Custom Brush) centralizado em (centerX, centerY),
 * respeitando transparência do carimbo.
 */
export function stampCustomBrush(
  dest: PixelBuffer,
  brush: PixelBuffer,
  centerX: number,
  centerY: number
): DirtyRect | null {
  const startX = Math.floor(centerX) - Math.floor(brush.width / 2);
  const startY = Math.floor(centerY) - Math.floor(brush.height / 2);
  let dirty: DirtyRect | null = null;

  for (let by = 0; by < brush.height; by++) {
    const dy = startY + by;
    for (let bx = 0; bx < brush.width; bx++) {
      const dx = startX + bx;
      if (!isWithinBounds(dest, dx, dy)) continue;
      const px = getPixel(brush, bx, by);
      if (px.a === 0) continue;
      const r = setPixel(dest, dx, dy, px);
      dirty = mergeDirtyRects(dirty, r);
    }
  }
  return dirty;
}

/**
 * Carimba o buffer de referência em posição/escala livres (Modo Carimbo Livre / Stamp & Fit).
 */
export function blitReferenceStampedOntoTarget(
  source: PixelBuffer,
  dest: PixelBuffer,
  options: {
    scalePercent?: number; // 25..100
    offsetXPercent?: number; // 0..100 (0=esquerda, 50=centro, 100=direita)
    offsetYPercent?: number; // 0..100 (0=topo, 50=centro, 100=base)
    merge: boolean;
  }
): DirtyRect | null {
  const scalePct = Math.max(20, Math.min(100, Math.round(options.scalePercent ?? 100)));
  const offXPct = Math.max(0, Math.min(100, Math.round(options.offsetXPercent ?? 50)));
  const offYPct = Math.max(0, Math.min(100, Math.round(options.offsetYPercent ?? 50)));

  const targetW = Math.max(1, Math.round((dest.width * scalePct) / 100));
  const targetH = Math.max(1, Math.round((dest.height * scalePct) / 100));
  const startX = Math.round(((dest.width - targetW) * offXPct) / 100);
  const startY = Math.round(((dest.height - targetH) * offYPct) / 100);

  if (!options.merge) {
    dest.data.fill(0);
  }

  let dirty: DirtyRect | null = null;
  for (let y = 0; y < targetH; y++) {
    const dy = startY + y;
    const sy = Math.min(source.height - 1, Math.floor((y * source.height) / targetH));
    for (let x = 0; x < targetW; x++) {
      const dx = startX + x;
      if (!isWithinBounds(dest, dx, dy)) continue;
      const sx = Math.min(source.width - 1, Math.floor((x * source.width) / targetW));
      const px = getPixel(source, sx, sy);
      if (!options.merge || px.a > 0) {
        const r = setPixel(dest, dx, dy, px);
        dirty = mergeDirtyRects(dirty, r);
      }
    }
  }
  return dirty;
}

/**
 * Fatia uma imagem PNG de Spritesheet em frames individuais usando (cols × rows).
 */
export function sliceSpritesheetToFrames(
  sheet: PixelBuffer,
  cols: number,
  rows: number
): PixelBuffer[] {
  const safeCols = Math.max(1, Math.min(64, Math.floor(cols)));
  const safeRows = Math.max(1, Math.min(64, Math.floor(rows)));
  const frameW = Math.max(1, Math.floor(sheet.width / safeCols));
  const frameH = Math.max(1, Math.floor(sheet.height / safeRows));

  const frames: PixelBuffer[] = [];
  for (let r = 0; r < safeRows; r++) {
    for (let c = 0; c < safeCols; c++) {
      const buf = createPixelBuffer(frameW, frameH);
      for (let y = 0; y < frameH; y++) {
        for (let x = 0; x < frameW; x++) {
          const px = getPixel(sheet, c * frameW + x, r * frameH + y);
          if (px.a > 0) setPixel(buf, x, y, px);
        }
      }
      frames.push(buf);
    }
  }
  return frames;
}

export const ALLOWED_EXPORT_SCALES = [1, 2, 4, 8, 16] as const;
export type ExportScaleFactor = (typeof ALLOWED_EXPORT_SCALES)[number];

/**
 * Gera todos os pontos inteiros de Bresenham entre (x0, y0) e (x1, y1).
 */
export function sampleLinePoints(x0: number, y0: number, x1: number, y1: number): Point2D[] {
  const pts: Point2D[] = [];
  let cx = Math.floor(x0);
  let cy = Math.floor(y0);
  const tx = Math.floor(x1);
  const ty = Math.floor(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;

  while (true) {
    pts.push({ x: cx, y: cy });
    if (cx === tx && cy === ty) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return pts;
}

/**
 * Remove automaticamente "pixels duplos em L" (L-corners) de um traço livre de 1px,
 * mantendo curvas e diagonais limpas no estilo clássico Pixel Perfect (Aseprite).
 */
export function filterPixelPerfectPath(rawPoints: readonly Point2D[]): Point2D[] {
  if (rawPoints.length <= 2) {
    return rawPoints.map((p) => ({ x: p.x, y: p.y }));
  }

  // Remove duplicatas consecutivas
  const deduped: Point2D[] = [];
  for (const pt of rawPoints) {
    const prev = deduped[deduped.length - 1];
    if (!prev || prev.x !== pt.x || prev.y !== pt.y) {
      deduped.push({ x: pt.x, y: pt.y });
    }
  }

  if (deduped.length <= 2) return deduped;

  const result: Point2D[] = [deduped[0]!];
  let i = 1;
  while (i < deduped.length) {
    const p0 = result[result.length - 1]!;
    const p1 = deduped[i]!;
    const p2 = i + 1 < deduped.length ? deduped[i + 1]! : null;

    if (p2) {
      const d01 = Math.abs(p1.x - p0.x) + Math.abs(p1.y - p0.y);
      const d12 = Math.abs(p2.x - p1.x) + Math.abs(p2.y - p1.y);
      const diag02 = Math.abs(p2.x - p0.x) === 1 && Math.abs(p2.y - p0.y) === 1;

      if (d01 === 1 && d12 === 1 && diag02) {
        // p1 é um canto "L" redundante entre p0 e p2 -> pula p1 e avança para p2
        result.push(p2);
        i += 2;
        continue;
      }
    }

    result.push(p1);
    i += 1;
  }

  return result;
}

/**
 * Aplica fundo sólido opcional (alpha-over) e escala Nearest-Neighbor (1x..16x)
 * garantindo pixels 100% nítidos para PNG/GIF em WhatsApp, Discord e redes sociais.
 */
export function prepareBufferForScaledExport(
  source: PixelBuffer,
  scale: number = 1,
  backgroundColor?: RGBA | null
): PixelBuffer {
  const safeScale = Math.max(1, Math.min(16, Math.round(scale)));
  const outW = source.width * safeScale;
  const outH = source.height * safeScale;
  const out = createPixelBuffer(outW, outH);

  for (let sy = 0; sy < source.height; sy++) {
    for (let sx = 0; sx < source.width; sx++) {
      const src = getPixel(source, sx, sy);
      let finalPx: RGBA = src;

      if (backgroundColor) {
        if (src.a === 0) {
          finalPx = { r: backgroundColor.r, g: backgroundColor.g, b: backgroundColor.b, a: 255 };
        } else if (src.a < 255) {
          const alpha = src.a / 255;
          finalPx = {
            r: Math.round(src.r * alpha + backgroundColor.r * (1 - alpha)),
            g: Math.round(src.g * alpha + backgroundColor.g * (1 - alpha)),
            b: Math.round(src.b * alpha + backgroundColor.b * (1 - alpha)),
            a: 255,
          };
        } else {
          finalPx = { r: src.r, g: src.g, b: src.b, a: 255 };
        }
      }

      if (finalPx.a === 0) continue;

      if (safeScale === 1) {
        setPixel(out, sx, sy, finalPx);
      } else {
        const baseY = sy * safeScale;
        const baseX = sx * safeScale;
        for (let dy = 0; dy < safeScale; dy++) {
          for (let dx = 0; dx < safeScale; dx++) {
            setPixel(out, baseX + dx, baseY + dy, finalPx);
          }
        }
      }
    }
  }

  return out;
}
