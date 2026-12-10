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
  | 'dither_75'
  | 'spray'
  | 'live_outline'
  | 'color_eraser';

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

export type GradientMode = 'linear' | 'radial';

export type TweenAnimationPreset =
  | 'float'
  | 'bounce'
  | 'pulse'
  | 'spin_shimmer'
  | 'smoke';

export type PreviewBackdropMode = 'checker' | 'day' | 'night' | 'dungeon';

/**
 * Verifica se o pixel (x, y) pertence à seleção ativa (suportando Inverter Seleção).
 */
export function isPointInSelection(
  x: number,
  y: number,
  selectionRect?: DirtyRect | null,
  selectionInverted = false
): boolean {
  if (!selectionRect) return true;
  const inside =
    x >= selectionRect.x &&
    x < selectionRect.x + selectionRect.width &&
    y >= selectionRect.y &&
    y < selectionRect.y + selectionRect.height;
  return selectionInverted ? !inside : inside;
}

/**
 * Aplica a máscara de Alpha Lock (Trava de Transparência):
 * qualquer pixel que era transparente (a === 0) em `beforeBuffer` volta a ficar transparente em `targetBuffer`.
 */
export function applyAlphaLockMask(beforeBuffer: PixelBuffer, targetBuffer: PixelBuffer): void {
  const len = Math.min(beforeBuffer.data.length, targetBuffer.data.length);
  for (let i = 0; i < len; i += 4) {
    if (beforeBuffer.data[i + 3] === 0) {
      targetBuffer.data[i] = 0;
      targetBuffer.data[i + 1] = 0;
      targetBuffer.data[i + 2] = 0;
      targetBuffer.data[i + 3] = 0;
    }
  }
}

/**
 * Desenha um Gradiente Pixel Art (Linear ou Radial) entre (x0, y0) e (x1, y1),
 * com opção de Dithering ordenado Bayer 4×4 ou transição suave quantizada.
 */
export function drawPixelGradient(
  buffer: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  startColor: RGBA,
  endColor: RGBA,
  options: {
    mode: GradientMode;
    dither: boolean;
    selectionRect?: DirtyRect | null;
    selectionInverted?: boolean;
    alphaLockSource?: PixelBuffer | null;
  }
): DirtyRect | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const distSq = dx * dx + dy * dy;
  const radius = Math.max(1, Math.sqrt(distSq));
  let dirty: DirtyRect | null = null;

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      if (!isPointInSelection(x, y, options.selectionRect, options.selectionInverted)) {
        continue;
      }
      if (options.alphaLockSource && getPixel(options.alphaLockSource, x, y).a === 0) {
        continue;
      }

      let t = 0;
      if (options.mode === 'radial') {
        t = Math.hypot(x - x0, y - y0) / radius;
      } else {
        t = distSq > 0 ? ((x - x0) * dx + (y - y0) * dy) / distSq : 0;
      }
      t = Math.max(0, Math.min(1, t));

      let color: RGBA;
      if (options.dither) {
        const threshold = ((BAYER_4X4[y & 3]?.[x & 3] ?? 0) + 0.5) / 16;
        color = t >= threshold ? endColor : startColor;
      } else {
        color = {
          r: Math.round(startColor.r + (endColor.r - startColor.r) * t),
          g: Math.round(startColor.g + (endColor.g - startColor.g) * t),
          b: Math.round(startColor.b + (endColor.b - startColor.b) * t),
          a: Math.round(startColor.a + (endColor.a - startColor.a) * t),
        };
      }
      dirty = mergeDirtyRects(dirty, setPixel(buffer, x, y, color));
    }
  }
  return dirty;
}

/**
 * Ajuste de Matiz, Saturação e Brilho (HSL / HSV) para recolorir Skins & Palette Swaps.
 */
export function adjustBufferHsl(
  buffer: PixelBuffer,
  options: {
    hueShiftDeg: number; // -180..180
    satDelta: number; // -100..100
    lightDelta: number; // -100..100
    selectionRect?: DirtyRect | null;
    selectionInverted?: boolean;
  }
): number {
  let changed = 0;
  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      if (!isPointInSelection(x, y, options.selectionRect, options.selectionInverted)) {
        continue;
      }
      const px = getPixel(buffer, x, y);
      if (px.a === 0) continue;
      const hsv = rgbaToHsv(px);
      const nextH = (hsv.h + options.hueShiftDeg + 720) % 360;
      const nextS = Math.max(0, Math.min(1, hsv.s + options.satDelta / 100));
      const nextV = Math.max(0, Math.min(1, hsv.v + options.lightDelta / 100));
      const nextRgba = hsvToRgba(nextH, nextS, nextV, px.a);
      if (setPixel(buffer, x, y, nextRgba)) {
        changed++;
      }
    }
  }
  return changed;
}

/**
 * Gerador Automático de Rampas (Hue-Shifting Ramp Builder):
 * cria uma rampa de 5 ou 7 tons a partir de `baseColor` com sombras frias e luzes quentes.
 */
export function generateHueShiftedRamp(baseColor: RGBA, steps: 5 | 7 = 5): RGBA[] {
  const hsv = rgbaToHsv(baseColor);
  const mid = Math.floor(steps / 2);
  const ramp: RGBA[] = [];

  for (let i = 0; i < steps; i++) {
    const offset = i - mid; // negativo = sombra, 0 = base, positivo = destaque
    if (offset === 0) {
      ramp.push({ r: baseColor.r, g: baseColor.g, b: baseColor.b, a: 255 });
      continue;
    }
    const factor = Math.abs(offset) / mid;
    if (offset < 0) {
      // Sombra mais fria (rumo a 250°)
      const diff = ((250 - hsv.h + 540) % 360) - 180;
      const h = (hsv.h + Math.max(-28, Math.min(28, diff * 0.35 * factor)) + 360) % 360;
      const s = Math.min(1, hsv.s + 0.14 * factor);
      const v = Math.max(0.08, hsv.v * (1 - 0.62 * factor));
      ramp.push(hsvToRgba(h, s, v, 255));
    } else {
      // Luz mais quente (rumo a 55°)
      const diff = ((55 - hsv.h + 540) % 360) - 180;
      const h = (hsv.h + Math.max(-28, Math.min(28, diff * 0.35 * factor)) + 360) % 360;
      const s = Math.max(0.05, hsv.s * (1 - 0.45 * factor));
      const v = Math.min(1, hsv.v + (1 - hsv.v) * 0.75 * factor);
      ramp.push(hsvToRgba(h, s, v, 255));
    }
  }
  return ramp;
}

/**
 * Gerador de Tweening & Partículas (Flutuar, Quicar, Pulso, Brilho Metálico, Fumaça).
 */
export function generateTweenFrames(
  source: PixelBuffer,
  preset: TweenAnimationPreset,
  frameCount = 6
): PixelBuffer[] {
  const count = Math.max(2, Math.min(16, Math.round(frameCount)));
  const w = source.width;
  const h = source.height;
  const frames: PixelBuffer[] = [];

  for (let f = 0; f < count; f++) {
    const phase = (f / count) * Math.PI * 2;
    const out = createPixelBuffer(w, h);

    if (preset === 'float') {
      const dy = Math.round(Math.sin(phase) * Math.max(1, Math.min(3, Math.round(h / 12))));
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const px = getPixel(source, x, y);
          if (px.a > 0 && isWithinBounds(out, x, y + dy)) {
            setPixel(out, x, y + dy, px);
          }
        }
      }
    } else if (preset === 'bounce') {
      const lift = Math.round(Math.abs(Math.sin(phase)) * Math.max(1, Math.min(5, Math.round(h / 7))));
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const px = getPixel(source, x, y);
          if (px.a > 0 && isWithinBounds(out, x, y - lift)) {
            setPixel(out, x, y - lift, px);
          }
        }
      }
    } else if (preset === 'pulse') {
      const boost = Math.sin(phase) * 0.22;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const px = getPixel(source, x, y);
          if (px.a === 0) continue;
          const hsv = rgbaToHsv(px);
          const nextV = Math.max(0.05, Math.min(1, hsv.v + boost));
          setPixel(out, x, y, hsvToRgba(hsv.h, hsv.s, nextV, px.a));
        }
      }
    } else if (preset === 'spin_shimmer') {
      // Faixa diagonal de brilho metálico percorrendo o sprite
      const bandPos = Math.round(((f / count) * (w + h)) - 2);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const px = getPixel(source, x, y);
          if (px.a === 0) continue;
          const diag = x + y;
          if (Math.abs(diag - bandPos) <= 1) {
            setPixel(out, x, y, {
              r: Math.min(255, px.r + 75),
              g: Math.min(255, px.g + 75),
              b: Math.min(255, px.b + 65),
              a: px.a,
            });
          } else {
            setPixel(out, x, y, px);
          }
        }
      }
    } else {
      // smoke: preserva o sprite e adiciona partículas suaves subindo
      out.data.set(source.data);
      let topY = h - 1;
      let sumX = 0;
      let cnt = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (getPixel(source, x, y).a > 0) {
            if (y < topY) topY = y;
            sumX += x;
            cnt++;
          }
        }
      }
      const originX = cnt > 0 ? Math.round(sumX / cnt) : Math.floor(w / 2);
      const originY = Math.max(1, topY - 1);
      for (let p = 0; p < 3; p++) {
        const life = ((f + p * 2) % count) / count;
        const px = Math.round(originX + Math.sin(phase + p * 2.1) * 2);
        const py = Math.round(originY - life * Math.max(2, Math.min(6, Math.floor(h / 4))));
        const shade = Math.round(215 - life * 70);
        const alpha = Math.round(220 * (1 - life * 0.7));
        if (isWithinBounds(out, px, py)) {
          setPixel(out, px, py, { r: shade, g: shade, b: Math.min(255, shade + 12), a: alpha });
        }
      }
    }

    frames.push(out);
  }

  return frames;
}

/**
 * Renderiza uma grade do Editor de Mapa de Tiles (Tilemap Painter) para um PixelBuffer único.
 * Cada célula em `grid` guarda o índice do tile (`-1` = vazio).
 */
export function renderTilemapGridToBuffer(
  tiles: readonly PixelBuffer[],
  grid: readonly number[],
  cols: number,
  rows: number
): PixelBuffer {
  const safeCols = Math.max(1, Math.min(32, Math.floor(cols)));
  const safeRows = Math.max(1, Math.min(32, Math.floor(rows)));
  const tileW = tiles[0]?.width ?? 16;
  const tileH = tiles[0]?.height ?? 16;
  const out = createPixelBuffer(safeCols * tileW, safeRows * tileH);

  for (let r = 0; r < safeRows; r++) {
    for (let c = 0; c < safeCols; c++) {
      const tileIdx = grid[r * safeCols + c] ?? -1;
      if (tileIdx < 0 || tileIdx >= tiles.length) continue;
      const tile = tiles[tileIdx]!;
      const baseX = c * tileW;
      const baseY = r * tileH;
      for (let y = 0; y < tile.height; y++) {
        for (let x = 0; x < tile.width; x++) {
          const px = getPixel(tile, x, y);
          if (px.a > 0) {
            setPixel(out, baseX + x, baseY + y, px);
          }
        }
      }
    }
  }
  return out;
}
