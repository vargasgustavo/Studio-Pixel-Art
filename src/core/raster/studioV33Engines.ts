import { drawBresenhamLine } from './algorithms';
import {
  clonePixelBuffer,
  createPixelBuffer,
  getPixel,
  isWithinBounds,
  mergeDirtyRects,
  setPixel,
  type DirtyRect,
  type PixelBuffer,
} from './pixelBuffer';
import { encodePng } from '../io/pngCodec';
import { encodeAnimatedGif } from '../io/gifCodec';
import {
  generateSpritesheet,
  type EngineExportPreset,
} from '../io/spritesheetExporter';
import { prepareBufferForScaledExport } from './proTools';
import {
  compositeFrameLayers,
  type SpriteDocument,
} from '../document/spriteDocument';
import type { ProjectGalleryItem } from '../recovery/projectGallery';
import type { PalettePreset, Point2D, RGBA } from '../types';

// ============================================================================
// 1. TEXTO PIXEL ART (FONTES BITMAP 3x5 e 5x7 EMBUTIDAS)
// ============================================================================

export type PixelFontId = '3x5' | '5x7';

const FONT_3X5: Record<string, string[]> = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['111', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '011', '001'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['110', '001', '010', '100', '111'],
  '3': ['110', '001', '010', '001', '110'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '110', '001', '110'],
  '6': ['011', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '110'],
  '!': ['010', '010', '010', '000', '010'],
  '?': ['110', '001', '010', '000', '010'],
  '.': ['000', '000', '000', '000', '010'],
  ',': ['000', '000', '000', '010', '100'],
  ':': ['000', '010', '000', '010', '000'],
  '-': ['000', '000', '111', '000', '000'],
  '+': ['000', '010', '111', '010', '000'],
  '/': ['001', '001', '010', '100', '100'],
  ' ': ['000', '000', '000', '000', '000'],
};

const FONT_5X7: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00010', '00100', '00100', '00000', '00100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '00100', '00100', '01000'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function normalizePixelText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

export function stampPixelText(
  buffer: PixelBuffer,
  text: string,
  startX: number,
  startY: number,
  color: RGBA,
  options?: {
    font?: PixelFontId;
    scale?: number;
    outlineColor?: RGBA | null;
    shadowColor?: RGBA | null;
  }
): DirtyRect | null {
  const fontId = options?.font ?? '5x7';
  const fontMap = fontId === '3x5' ? FONT_3X5 : FONT_5X7;
  const glyphW = fontId === '3x5' ? 3 : 5;
  const glyphH = fontId === '3x5' ? 5 : 7;
  const sc = Math.max(1, Math.min(4, Math.round(options?.scale ?? 1)));
  const clean = normalizePixelText(text);
  if (!clean.trim()) return null;

  const glyphPixels: Point2D[] = [];
  let cursorX = Math.floor(startX);
  let cursorY = Math.floor(startY);

  for (const ch of clean) {
    if (ch === '\n') {
      cursorX = Math.floor(startX);
      cursorY += (glyphH + 2) * sc;
      continue;
    }
    const glyph = fontMap[ch] ?? fontMap[' ']!;
    for (let gy = 0; gy < glyph.length; gy++) {
      const row = glyph[gy]!;
      for (let gx = 0; gx < row.length; gx++) {
        if (row[gx] === '1') {
          for (let sy = 0; sy < sc; sy++) {
            for (let sx = 0; sx < sc; sx++) {
              glyphPixels.push({ x: cursorX + gx * sc + sx, y: cursorY + gy * sc + sy });
            }
          }
        }
      }
    }
    cursorX += (glyphW + 1) * sc;
  }

  let dirty: DirtyRect | null = null;
  const glyphSet = new Set(glyphPixels.map((p) => `${p.x},${p.y}`));

  if (options?.shadowColor) {
    for (const pt of glyphPixels) {
      const sx = pt.x + sc;
      const sy = pt.y + sc;
      if (!glyphSet.has(`${sx},${sy}`) && isWithinBounds(buffer, sx, sy)) {
        dirty = mergeDirtyRects(dirty, setPixel(buffer, sx, sy, options.shadowColor));
      }
    }
  }

  if (options?.outlineColor) {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const pt of glyphPixels) {
      for (const [dx, dy] of dirs) {
        const ox = pt.x + dx!;
        const oy = pt.y + dy!;
        if (!glyphSet.has(`${ox},${oy}`) && isWithinBounds(buffer, ox, oy)) {
          dirty = mergeDirtyRects(dirty, setPixel(buffer, ox, oy, options.outlineColor));
        }
      }
    }
  }

  for (const pt of glyphPixels) {
    if (isWithinBounds(buffer, pt.x, pt.y)) {
      dirty = mergeDirtyRects(dirty, setPixel(buffer, pt.x, pt.y, color));
    }
  }

  return dirty;
}

// ============================================================================
// 2. LAÇO LIVRE (LASSO SELECT) & POLÍGONO LIVRE
// ============================================================================

export function buildPolygonMask(
  width: number,
  height: number,
  vertices: readonly Point2D[]
): Uint8Array {
  const mask = new Uint8Array(width * height);
  if (vertices.length < 3) {
    for (const v of vertices) {
      const vx = Math.floor(v.x);
      const vy = Math.floor(v.y);
      if (vx >= 0 && vy >= 0 && vx < width && vy < height) {
        mask[vy * width + vx] = 1;
      }
    }
    return mask;
  }

  // Scanline Ray-Casting (Even-Odd rule) + vértices
  for (let y = 0; y < height; y++) {
    const py = y + 0.5;
    const nodes: number[] = [];
    let j = vertices.length - 1;
    for (let i = 0; i < vertices.length; i++) {
      const vi = vertices[i]!;
      const vj = vertices[j]!;
      if ((vi.y < py && vj.y >= py) || (vj.y < py && vi.y >= py)) {
        nodes.push(vi.x + ((py - vi.y) / (vj.y - vi.y)) * (vj.x - vi.x));
      }
      j = i;
    }
    nodes.sort((a, b) => a - b);
    for (let k = 0; k < nodes.length - 1; k += 2) {
      const xStart = Math.max(0, Math.floor(nodes[k]!));
      const xEnd = Math.min(width - 1, Math.ceil(nodes[k + 1]!));
      for (let x = xStart; x <= xEnd; x++) {
        mask[y * width + x] = 1;
      }
    }
  }
  return mask;
}

export function computeLassoSelectionBounds(
  points: readonly Point2D[],
  width: number,
  height: number
): DirtyRect | null {
  if (points.length === 0) return null;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (const p of points) {
    const x = Math.max(0, Math.min(width - 1, Math.floor(p.x)));
    const y = Math.max(0, Math.min(height - 1, Math.floor(p.y)));
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (maxX < minX || maxY < minY) return null;
  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

export function drawPolygonOnBuffer(
  buffer: PixelBuffer,
  vertices: readonly Point2D[],
  color: RGBA,
  filled = false,
  brushSize = 1
): DirtyRect | null {
  if (vertices.length < 2) return null;
  let dirty: DirtyRect | null = null;

  if (filled && vertices.length >= 3) {
    const mask = buildPolygonMask(buffer.width, buffer.height, vertices);
    for (let y = 0; y < buffer.height; y++) {
      for (let x = 0; x < buffer.width; x++) {
        if (mask[y * buffer.width + x] === 1) {
          dirty = mergeDirtyRects(dirty, setPixel(buffer, x, y, color));
        }
      }
    }
  }

  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i]!;
    const b = vertices[(i + 1) % vertices.length]!;
    dirty = mergeDirtyRects(
      dirty,
      drawBresenhamLine(buffer, a.x, a.y, b.x, b.y, color, brushSize)
    );
  }
  return dirty;
}

// ============================================================================
// 3. ROTAÇÃO LIVRE ROTSPRITE (-180°..+180°) & REDIMENSIONAMENTO DE SELEÇÃO
// ============================================================================

function scale2xEPX(src: PixelBuffer): PixelBuffer {
  const out = createPixelBuffer(src.width * 2, src.height * 2);
  const eq = (a: RGBA, b: RGBA) =>
    a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;

  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const p = getPixel(src, x, y);
      const a = y > 0 ? getPixel(src, x, y - 1) : p;
      const b = x + 1 < src.width ? getPixel(src, x + 1, y) : p;
      const c = x > 0 ? getPixel(src, x - 1, y) : p;
      const d = y + 1 < src.height ? getPixel(src, x, y + 1) : p;

      let p1 = p;
      let p2 = p;
      let p3 = p;
      let p4 = p;
      if (!eq(c, b) && !eq(a, d)) {
        if (eq(c, a)) p1 = a;
        if (eq(a, b)) p2 = b;
        if (eq(d, c)) p3 = c;
        if (eq(b, d)) p4 = d;
      }
      setPixel(out, x * 2, y * 2, p1);
      setPixel(out, x * 2 + 1, y * 2, p2);
      setPixel(out, x * 2, y * 2 + 1, p3);
      setPixel(out, x * 2 + 1, y * 2 + 1, p4);
    }
  }
  return out;
}

/**
 * Algoritmo clássico RotSprite:
 * 1) Upscale EPX (Scale2x × 2 = 4×) preservando diagonais e cantos nítidos;
 * 2) Rotação nearest-neighbor de alta precisão ao redor do centro;
 * 3) Downsample centralizado de volta para 1× sem borrar nem abrir buracos.
 */
export function rotateBufferRotSprite(
  buffer: PixelBuffer,
  angleDeg: number,
  region?: DirtyRect | null
): DirtyRect | null {
  const rx = region ? Math.max(0, region.x) : 0;
  const ry = region ? Math.max(0, region.y) : 0;
  const rw = region ? Math.min(buffer.width - rx, region.width) : buffer.width;
  const rh = region ? Math.min(buffer.height - ry, region.height) : buffer.height;
  if (rw <= 0 || rh <= 0) return null;

  const sub = createPixelBuffer(rw, rh);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      setPixel(sub, x, y, getPixel(buffer, rx + x, ry + y));
    }
  }

  // 4× EPX upscale (limitado para sprites muito grandes para manter 60fps)
  const factor = rw * rh <= 4096 ? 4 : 2;
  const up = factor === 4 ? scale2xEPX(scale2xEPX(sub)) : scale2xEPX(sub);

  const rad = (-angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const cx = (rw - 1) / 2;
  const cy = (rh - 1) / 2;
  const upCx = (up.width - 1) / 2;
  const upCy = (up.height - 1) / 2;

  let dirty: DirtyRect | null = null;
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const sx = Math.round(upCx + (dx * cosA - dy * sinA) * factor);
      const sy = Math.round(upCy + (dx * sinA + dy * cosA) * factor);
      const sampled = isWithinBounds(up, sx, sy)
        ? getPixel(up, sx, sy)
        : { r: 0, g: 0, b: 0, a: 0 };
      dirty = mergeDirtyRects(dirty, setPixel(buffer, rx + x, ry + y, sampled));
    }
  }
  return dirty;
}

export function scaleBufferRegion(
  buffer: PixelBuffer,
  scalePercent: number,
  region?: DirtyRect | null
): DirtyRect | null {
  const factor = Math.max(0.25, Math.min(3.0, scalePercent / 100));
  const rx = region ? Math.max(0, region.x) : 0;
  const ry = region ? Math.max(0, region.y) : 0;
  const rw = region ? Math.min(buffer.width - rx, region.width) : buffer.width;
  const rh = region ? Math.min(buffer.height - ry, region.height) : buffer.height;
  if (rw <= 0 || rh <= 0) return null;

  const sub = createPixelBuffer(rw, rh);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      setPixel(sub, x, y, getPixel(buffer, rx + x, ry + y));
      setPixel(buffer, rx + x, ry + y, { r: 0, g: 0, b: 0, a: 0 });
    }
  }

  const newW = Math.max(1, Math.round(rw * factor));
  const newH = Math.max(1, Math.round(rh * factor));
  const dstX0 = Math.round(rx + (rw - newW) / 2);
  const dstY0 = Math.round(ry + (rh - newH) / 2);

  let dirty: DirtyRect | null = { x: rx, y: ry, width: rw, height: rh };
  for (let y = 0; y < newH; y++) {
    const sy = Math.min(rh - 1, Math.floor((y * rh) / newH));
    for (let x = 0; x < newW; x++) {
      const sx = Math.min(rw - 1, Math.floor((x * rw) / newW));
      const px = getPixel(sub, sx, sy);
      if (px.a > 0 && isWithinBounds(buffer, dstX0 + x, dstY0 + y)) {
        dirty = mergeDirtyRects(dirty, setPixel(buffer, dstX0 + x, dstY0 + y, px));
      }
    }
  }
  return dirty;
}

// ============================================================================
// 4. FILTROS RÁPIDOS DE ACABAMENTO (DROP SHADOW, GLOW, BORDA DUPLA)
// ============================================================================

export function applyDropShadow(
  buffer: PixelBuffer,
  options?: { offsetX?: number; offsetY?: number; color?: RGBA }
): DirtyRect | null {
  const ox = Math.round(options?.offsetX ?? 1);
  const oy = Math.round(options?.offsetY ?? 2);
  const shadow = options?.color ?? { r: 12, g: 10, b: 22, a: 175 };
  const copy = clonePixelBuffer(buffer);
  let dirty: DirtyRect | null = null;

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      if (getPixel(copy, x, y).a === 0) continue;
      const tx = x + ox;
      const ty = y + oy;
      if (!isWithinBounds(buffer, tx, ty)) continue;
      if (getPixel(copy, tx, ty).a > 0) continue;
      dirty = mergeDirtyRects(dirty, setPixel(buffer, tx, ty, shadow));
    }
  }
  return dirty;
}

export function applyOuterGlow(
  buffer: PixelBuffer,
  options?: { radius?: number; color?: RGBA }
): DirtyRect | null {
  const rad = Math.max(1, Math.min(4, Math.round(options?.radius ?? 2)));
  const glowColor = options?.color ?? { r: 56, g: 189, b: 248, a: 255 };
  const copy = clonePixelBuffer(buffer);
  let dirty: DirtyRect | null = null;

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      if (getPixel(copy, x, y).a > 0) continue;
      let minDist = Infinity;
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > rad + 0.25) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (isWithinBounds(copy, nx, ny) && getPixel(copy, nx, ny).a > 0) {
            if (d < minDist) minDist = d;
          }
        }
      }
      if (minDist <= rad + 0.25) {
        const falloff = Math.max(0.2, 1 - (minDist - 1) / (rad + 0.5));
        const a = Math.round(190 * falloff);
        dirty = mergeDirtyRects(
          dirty,
          setPixel(buffer, x, y, { r: glowColor.r, g: glowColor.g, b: glowColor.b, a })
        );
      }
    }
  }
  return dirty;
}

export function applyDoubleOutline(
  buffer: PixelBuffer,
  innerColor: RGBA,
  outerColor: RGBA
): DirtyRect | null {
  const addPass = (color: RGBA): DirtyRect | null => {
    const snap = clonePixelBuffer(buffer);
    let d: DirtyRect | null = null;
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (let y = 0; y < buffer.height; y++) {
      for (let x = 0; x < buffer.width; x++) {
        if (getPixel(snap, x, y).a > 0) continue;
        for (const [dx, dy] of dirs) {
          const nx = x + dx!;
          const ny = y + dy!;
          if (isWithinBounds(snap, nx, ny) && getPixel(snap, nx, ny).a > 0) {
            d = mergeDirtyRects(d, setPixel(buffer, x, y, color));
            break;
          }
        }
      }
    }
    return d;
  };
  const d1 = addPass(innerColor);
  const d2 = addPass(outerColor);
  return mergeDirtyRects(d1, d2);
}

// ============================================================================
// 5. NORMAL MAP 2D AUTOMÁTICO & PREVIEW COM LUZ DINÂMICA
// ============================================================================

export function generateNormalMapBuffer(
  source: PixelBuffer,
  strength = 2.4
): PixelBuffer {
  const w = source.width;
  const h = source.height;
  const out = createPixelBuffer(w, h);
  const heightMap = new Float32Array(w * h);

  // Altura combinando distância até borda transparente + luminância
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = getPixel(source, x, y);
      if (px.a === 0) {
        heightMap[y * w + x] = 0;
      } else {
        const luma = (0.299 * px.r + 0.587 * px.g + 0.114 * px.b) / 255;
        heightMap[y * w + x] = 0.45 + 0.55 * luma;
      }
    }
  }

  const sampleH = (x: number, y: number): number => {
    const cx = Math.max(0, Math.min(w - 1, x));
    const cy = Math.max(0, Math.min(h - 1, y));
    return heightMap[cy * w + cx] ?? 0;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = getPixel(source, x, y);
      if (px.a === 0) continue;

      const tl = sampleH(x - 1, y - 1);
      const tc = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const ml = sampleH(x - 1, y);
      const mr = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const bc = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const gx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const gy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
      let nx = -gx;
      let ny = -gy;
      let nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      setPixel(out, x, y, {
        r: Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255))),
        g: Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255))),
        b: Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255))),
        a: px.a,
      });
    }
  }
  return out;
}

export function renderDynamicLitPreview(
  albedo: PixelBuffer,
  normalMap: PixelBuffer,
  lightXNorm: number,
  lightYNorm: number,
  lightZ = 0.65
): PixelBuffer {
  const w = albedo.width;
  const h = albedo.height;
  const out = createPixelBuffer(w, h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const base = getPixel(albedo, x, y);
      if (base.a === 0) continue;
      const nPx = getPixel(normalMap, x, y);
      const nx = (nPx.r / 255) * 2 - 1;
      const ny = (nPx.g / 255) * 2 - 1;
      const nz = (nPx.b / 255) * 2 - 1;

      const lx = lightXNorm - (x + 0.5) / w;
      const ly = lightYNorm - (y + 0.5) / h;
      const lz = lightZ;
      const lLen = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
      const ndotl = Math.max(0, (nx * lx + ny * ly + nz * lz) / lLen);
      const lit = 0.32 + ndotl * 0.95;

      setPixel(out, x, y, {
        r: Math.max(0, Math.min(255, Math.round(base.r * lit))),
        g: Math.max(0, Math.min(255, Math.round(base.g * lit))),
        b: Math.max(0, Math.min(255, Math.round(base.b * lit))),
        a: base.a,
      });
    }
  }
  return out;
}

// ============================================================================
// 6. LIMPEZA AUTOMÁTICA DE ORPHANS & JAGGIES (PIXEL ART CLEANER)
// ============================================================================

export function cleanPixelArtOrphansAndJaggies(buffer: PixelBuffer): {
  orphansRemoved: number;
  jaggiesFixed: number;
  dirty: DirtyRect | null;
} {
  const snap = clonePixelBuffer(buffer);
  let orphansRemoved = 0;
  let jaggiesFixed = 0;
  let dirty: DirtyRect | null = null;
  const eq = (a: RGBA, b: RGBA) =>
    a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;

  // Passo 1: remove pixels órfãos isolados (0 vizinhos opacos nos 8 lados)
  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const p = getPixel(snap, x, y);
      if (p.a === 0) continue;
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          if (isWithinBounds(snap, x + dx, y + dy) && getPixel(snap, x + dx, y + dy).a > 0) {
            neighbors++;
          }
        }
      }
      if (neighbors === 0) {
        dirty = mergeDirtyRects(dirty, setPixel(buffer, x, y, { r: 0, g: 0, b: 0, a: 0 }));
        orphansRemoved++;
      }
    }
  }

  // Passo 2: suaviza cantos duplos em "L" (jaggies de 1px em traços finos)
  const snap2 = clonePixelBuffer(buffer);
  for (let y = 1; y < buffer.height - 1; y++) {
    for (let x = 1; x < buffer.width - 1; x++) {
      const p = getPixel(snap2, x, y);
      if (p.a === 0) continue;
      const u = getPixel(snap2, x, y - 1);
      const d = getPixel(snap2, x, y + 1);
      const l = getPixel(snap2, x - 1, y);
      const r = getPixel(snap2, x + 1, y);
      const sameOrtho =
        (eq(u, p) ? 1 : 0) +
        (eq(d, p) ? 1 : 0) +
        (eq(l, p) ? 1 : 0) +
        (eq(r, p) ? 1 : 0);
      if (sameOrtho !== 2) continue;

      // É um canto em L se dois vizinhos perpendiculares têm a mesma cor e o oposto diagonal é vazio
      const isUL = eq(u, p) && eq(l, p) && d.a === 0 && r.a === 0 && getPixel(snap2, x - 1, y - 1).a === 0;
      const isUR = eq(u, p) && eq(r, p) && d.a === 0 && l.a === 0 && getPixel(snap2, x + 1, y - 1).a === 0;
      const isDL = eq(d, p) && eq(l, p) && u.a === 0 && r.a === 0 && getPixel(snap2, x - 1, y + 1).a === 0;
      const isDR = eq(d, p) && eq(r, p) && u.a === 0 && l.a === 0 && getPixel(snap2, x + 1, y + 1).a === 0;

      if (isUL || isUR || isDL || isDR) {
        dirty = mergeDirtyRects(dirty, setPixel(buffer, x, y, { r: 0, g: 0, b: 0, a: 0 }));
        jaggiesFixed++;
      }
    }
  }

  return { orphansRemoved, jaggiesFixed, dirty };
}

// ============================================================================
// 7. EXTRATOR DE WAVEFORM DE ÁUDIO (.WAV PCM + FALLBACK)
// ============================================================================

export function extractAudioWaveformPeaks(
  bytes: Uint8Array,
  bucketCount = 48
): { peaks: number[]; durationMs: number; sampleRate: number } {
  const buckets = Math.max(8, Math.min(256, Math.floor(bucketCount)));
  if (bytes.length < 44) {
    return { peaks: new Array(buckets).fill(0.15), durationMs: 1000, sampleRate: 44100 };
  }

  const sig = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
  const wave = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);

  if (sig === 'RIFF' && wave === 'WAVE') {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const channels = Math.max(1, view.getUint16(22, true));
    const sampleRate = Math.max(8000, view.getUint32(24, true));
    const bitsPerSample = view.getUint16(34, true) || 16;

    // Localiza chunk "data"
    let offset = 12;
    let dataStart = 44;
    let dataSize = bytes.length - 44;
    while (offset + 8 <= bytes.length) {
      const id = String.fromCharCode(
        bytes[offset]!,
        bytes[offset + 1]!,
        bytes[offset + 2]!,
        bytes[offset + 3]!
      );
      const sz = view.getUint32(offset + 4, true);
      if (id === 'data') {
        dataStart = offset + 8;
        dataSize = Math.min(sz, bytes.length - dataStart);
        break;
      }
      offset += 8 + sz + (sz & 1);
    }

    const bytesPerSample = Math.max(1, Math.floor(bitsPerSample / 8));
    const totalSamples = Math.max(1, Math.floor(dataSize / (bytesPerSample * channels)));
    const durationMs = Math.max(100, Math.round((totalSamples / sampleRate) * 1000));
    const peaks: number[] = [];

    for (let b = 0; b < buckets; b++) {
      const s0 = Math.floor((b * totalSamples) / buckets);
      const s1 = Math.max(s0 + 1, Math.floor(((b + 1) * totalSamples) / buckets));
      let maxAmp = 0;
      const step = Math.max(1, Math.floor((s1 - s0) / 64));
      for (let s = s0; s < s1; s += step) {
        const byteOff = dataStart + s * bytesPerSample * channels;
        if (byteOff + bytesPerSample > bytes.length) break;
        let amp = 0;
        if (bitsPerSample === 16) {
          amp = Math.abs(view.getInt16(byteOff, true)) / 32768;
        } else {
          amp = Math.abs((bytes[byteOff]! - 128) / 128);
        }
        if (amp > maxAmp) maxAmp = amp;
      }
      peaks.push(Number(Math.max(0.06, Math.min(1, maxAmp)).toFixed(3)));
    }
    return { peaks, durationMs, sampleRate };
  }

  // Fallback genérico para MP3/OGG: gera envelope determinístico dos bytes
  const peaks: number[] = [];
  for (let b = 0; b < buckets; b++) {
    const start = Math.floor((b * bytes.length) / buckets);
    const end = Math.max(start + 1, Math.floor(((b + 1) * bytes.length) / buckets));
    let sum = 0;
    const count = Math.min(64, end - start);
    for (let i = 0; i < count; i++) {
      sum += Math.abs((bytes[start + i]! - 128) / 128);
    }
    peaks.push(Number(Math.max(0.08, Math.min(1, sum / Math.max(1, count))).toFixed(3)));
  }
  return { peaks, durationMs: Math.max(500, Math.round(bytes.length / 16)), sampleRate: 44100 };
}

// ============================================================================
// 8. BACKUP PORTÁTIL PC <-> CELULAR (.pxbackup)
// ============================================================================

export interface StudioBackupPayload {
  magic: 'STUDIO_PIXEL_ART_BACKUP';
  schema: 'studio-pixel-art-backup-v1';
  app: 'Studio Pixel Art';
  exportedAt: string;
  galleryProjects: ProjectGalleryItem[];
  palettes: PalettePreset[];
}

export function serializeStudioBackup(
  galleryProjects: readonly ProjectGalleryItem[],
  palettes: readonly PalettePreset[]
): string {
  const payload: StudioBackupPayload = {
    magic: 'STUDIO_PIXEL_ART_BACKUP',
    schema: 'studio-pixel-art-backup-v1',
    app: 'Studio Pixel Art',
    exportedAt: new Date().toISOString(),
    galleryProjects: [...galleryProjects],
    palettes: palettes.map((p) => ({ ...p, colors: [...p.colors] })),
  };
  return JSON.stringify(payload, null, 2);
}

export function deserializeStudioBackup(rawJson: string): StudioBackupPayload {
  const parsed = JSON.parse(rawJson) as Partial<StudioBackupPayload>;
  if (
    !parsed ||
    (parsed.schema !== 'studio-pixel-art-backup-v1' &&
      parsed.magic !== 'STUDIO_PIXEL_ART_BACKUP')
  ) {
    throw new Error('Arquivo .pxbackup inválido ou esquema não suportado.');
  }
  return {
    magic: 'STUDIO_PIXEL_ART_BACKUP',
    schema: 'studio-pixel-art-backup-v1',
    app: 'Studio Pixel Art',
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    galleryProjects: Array.isArray(parsed.galleryProjects) ? parsed.galleryProjects : [],
    palettes: Array.isArray(parsed.palettes) ? parsed.palettes : [],
  };
}

// ============================================================================
// 9. PACOTE DE EXPORTAÇÃO GAME DEV 1-CLIQUE
// ============================================================================

export interface GameDevExportBundle {
  spritesheetPng: Uint8Array;
  spritesheetJson: string;
  normalMapPng: Uint8Array;
  previewGif: Uint8Array;
  manifestJson: string;
  files: { name: string; bytes: Uint8Array }[];
}

export function buildGameDevBundle(
  doc: SpriteDocument,
  options?: {
    enginePreset?: EngineExportPreset;
    gifScale?: number;
  }
): GameDevExportBundle {
  const preset = options?.enginePreset ?? 'godot_spriteframes';
  const gifScale = Math.max(1, Math.min(8, Math.round(options?.gifScale ?? 4)));
  const slug = doc.name.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'studio_pixel_art';

  // 1. Trimmed Spritesheet + Engine JSON
  const sheet = generateSpritesheet(doc, {
    layoutMode: 'grid',
    columns: Math.max(1, Math.ceil(Math.sqrt(doc.frames.length))),
    padding: 1,
    spacing: 1,
    scale: 1,
    enginePreset: preset,
    trimTransparent: true,
    imageFileName: `${slug}_sheet.png`,
  });

  // 2. Normal Map 2D da folha completa
  const normalBuf = generateNormalMapBuffer(sheet.sheetBuffer, 2.4);
  const normalMapPng = encodePng(normalBuf, 1);

  // 3. GIF Animado 4×
  const gifFrames = doc.frames.map((f) => {
    const comp = createPixelBuffer(doc.width, doc.height);
    compositeFrameLayers(doc, f.id, comp);
    return {
      buffer: prepareBufferForScaledExport(comp, gifScale, null),
      durationMs: f.durationMs,
    };
  });
  const previewGif = encodeAnimatedGif(gifFrames, true);

  // 4. Manifesto consolidado
  const manifestJson = JSON.stringify(
    {
      app: 'Studio Pixel Art',
      project: doc.name,
      enginePreset: preset,
      dimensions: { width: doc.width, height: doc.height },
      frameCount: doc.frames.length,
      files: [
        `${slug}_sheet.png`,
        `${slug}_sheet.json`,
        `${slug}_sheet_normal.png`,
        `${slug}_preview_${gifScale}x.gif`,
      ],
    },
    null,
    2
  );

  const enc = new TextEncoder();
  return {
    spritesheetPng: sheet.pngBytes,
    spritesheetJson: sheet.metadataJson,
    normalMapPng,
    previewGif,
    manifestJson,
    files: [
      { name: `${slug}_sheet.png`, bytes: sheet.pngBytes },
      { name: `${slug}_sheet.json`, bytes: enc.encode(sheet.metadataJson) },
      { name: `${slug}_sheet_normal.png`, bytes: normalMapPng },
      { name: `${slug}_preview_${gifScale}x.gif`, bytes: previewGif },
      { name: `${slug}_bundle_manifest.json`, bytes: enc.encode(manifestJson) },
    ],
  };
}
