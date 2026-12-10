import { encodePng } from '../io/pngCodec';
import {
  createPixelBuffer,
  getPixel,
  isWithinBounds,
  mergeDirtyRects,
  setPixel,
  type DirtyRect,
  type PixelBuffer,
} from './pixelBuffer';
import { stampPixelText } from './studioV33Engines';
import type { PalettePreset, RGBA } from '../types';

// ============================================================================
// 1. PINCEL DE CONTORNO AO VIVO (LIVE OUTLINE) & BORRACHA POR COR (COLOR ERASER)
// ============================================================================

export function paintLiveOutlinePoint(
  buffer: PixelBuffer,
  cx: number,
  cy: number,
  brushSize: number,
  fillColor: RGBA,
  outlineColor: RGBA
): DirtyRect | null {
  const half = Math.floor(brushSize / 2);
  let dirty: DirtyRect | null = null;
  const painted: { x: number; y: number }[] = [];

  for (let oy = -half; oy < brushSize - half; oy++) {
    for (let ox = -half; ox < brushSize - half; ox++) {
      const dx = cx + ox;
      const dy = cy + oy;
      if (!isWithinBounds(buffer, dx, dy)) continue;
      dirty = mergeDirtyRects(dirty, setPixel(buffer, dx, dy, fillColor));
      painted.push({ x: dx, y: dy });
    }
  }

  const dirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ] as const;

  for (const pt of painted) {
    for (const [ox, oy] of dirs) {
      const nx = pt.x + ox;
      const ny = pt.y + oy;
      if (!isWithinBounds(buffer, nx, ny)) continue;
      const cur = getPixel(buffer, nx, ny);
      // Só traça contorno em pixels vazios (ou que já eram do contorno), preservando o miolo
      if (cur.a === 0) {
        dirty = mergeDirtyRects(dirty, setPixel(buffer, nx, ny, outlineColor));
      }
    }
  }
  return dirty;
}

export function eraseMatchingColorPoint(
  buffer: PixelBuffer,
  cx: number,
  cy: number,
  brushSize: number,
  targetColor: RGBA,
  tolerance = 0
): DirtyRect | null {
  const half = Math.floor(brushSize / 2);
  const tol = Math.max(0, tolerance);
  let dirty: DirtyRect | null = null;
  for (let oy = -half; oy < brushSize - half; oy++) {
    for (let ox = -half; ox < brushSize - half; ox++) {
      const dx = cx + ox;
      const dy = cy + oy;
      if (!isWithinBounds(buffer, dx, dy)) continue;
      const cur = getPixel(buffer, dx, dy);
      if (cur.a === 0) continue;
      const dist =
        Math.abs(cur.r - targetColor.r) +
        Math.abs(cur.g - targetColor.g) +
        Math.abs(cur.b - targetColor.b);
      if (dist <= tol * 3) {
        dirty = mergeDirtyRects(dirty, setPixel(buffer, dx, dy, { r: 0, g: 0, b: 0, a: 0 }));
      }
    }
  }
  return dirty;
}

// ============================================================================
// 2. TRANSFORMAÇÕES DE CARIMBO & CARIMBOS SALVOS PELO USUÁRIO
// ============================================================================

export type CustomBrushTransformAction = 'rotate90' | 'flipH' | 'flipV' | 'scale2x';

export function transformCustomBrushBuffer(
  src: PixelBuffer,
  action: CustomBrushTransformAction
): PixelBuffer {
  if (action === 'flipH') {
    const out = createPixelBuffer(src.width, src.height);
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        setPixel(out, src.width - 1 - x, y, getPixel(src, x, y));
      }
    }
    return out;
  }
  if (action === 'flipV') {
    const out = createPixelBuffer(src.width, src.height);
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        setPixel(out, x, src.height - 1 - y, getPixel(src, x, y));
      }
    }
    return out;
  }
  if (action === 'rotate90') {
    const out = createPixelBuffer(src.height, src.width);
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        setPixel(out, src.height - 1 - y, x, getPixel(src, x, y));
      }
    }
    return out;
  }
  // scale2x (limita até 64px para manter carimbo rápido)
  if (src.width * 2 > 64 || src.height * 2 > 64) {
    const out = createPixelBuffer(src.width, src.height);
    out.data.set(src.data);
    return out;
  }
  const out = createPixelBuffer(src.width * 2, src.height * 2);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const c = getPixel(src, x, y);
      setPixel(out, x * 2, y * 2, c);
      setPixel(out, x * 2 + 1, y * 2, c);
      setPixel(out, x * 2, y * 2 + 1, c);
      setPixel(out, x * 2 + 1, y * 2 + 1, c);
    }
  }
  return out;
}

export interface SavedCustomStamp {
  id: string;
  name: string;
  width: number;
  height: number;
  rgbaBase64: string;
}

const SAVED_STAMPS_STORAGE_KEY = 'studio_pixel_art_saved_stamps_v1';

export function encodePixelBufferToBase64(buf: PixelBuffer): string {
  let bin = '';
  for (let i = 0; i < buf.data.length; i++) {
    bin += String.fromCharCode(buf.data[i]!);
  }
  return btoa(bin);
}

export function decodeBase64ToPixelBuffer(w: number, h: number, b64: string): PixelBuffer {
  const bin = atob(b64);
  const bytes = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < Math.min(bytes.length, bin.length); i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return createPixelBuffer(w, h, bytes);
}

export function loadSavedStampsFromStorage(): SavedCustomStamp[] {
  try {
    const raw = window.localStorage.getItem(SAVED_STAMPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 16) : [];
  } catch {
    return [];
  }
}

export function persistSavedStampsToStorage(stamps: SavedCustomStamp[]): void {
  try {
    window.localStorage.setItem(SAVED_STAMPS_STORAGE_KEY, JSON.stringify(stamps.slice(0, 16)));
  } catch {
    // Quota ou JSDOM
  }
}

// ============================================================================
// 3. INCLINAR (SHEAR) & ESTICAR/ESMAGAR (SQUASH & STRETCH) PIXEL-SAFE
// ============================================================================

export function shearPixelBufferRegion(
  buffer: PixelBuffer,
  shearXPercent: number,
  shearYPercent: number,
  region?: DirtyRect | null
): DirtyRect | null {
  const rx = region ? Math.max(0, region.x) : 0;
  const ry = region ? Math.max(0, region.y) : 0;
  const rw = region ? Math.min(buffer.width - rx, region.width) : buffer.width;
  const rh = region ? Math.min(buffer.height - ry, region.height) : buffer.height;
  if (rw <= 0 || rh <= 0) return null;

  const snap = createPixelBuffer(rw, rh);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      setPixel(snap, x, y, getPixel(buffer, rx + x, ry + y));
    }
  }

  const kx = Math.max(-1.0, Math.min(1.0, shearXPercent / 100));
  const ky = Math.max(-1.0, Math.min(1.0, shearYPercent / 100));
  const cx = (rw - 1) / 2;
  const cy = (rh - 1) / 2;
  let dirty: DirtyRect | null = null;

  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      // Mapeamento inverso nítido (nearest-neighbor)
      const dy = y - cy;
      const sx = Math.round(x - dy * kx);
      const dx = sx - cx;
      const sy = Math.round(y - dx * ky);
      const sampled =
        sx >= 0 && sy >= 0 && sx < rw && sy < rh
          ? getPixel(snap, sx, sy)
          : { r: 0, g: 0, b: 0, a: 0 };
      dirty = mergeDirtyRects(dirty, setPixel(buffer, rx + x, ry + y, sampled));
    }
  }
  return dirty;
}

export function squashStretchPixelBufferRegion(
  buffer: PixelBuffer,
  scaleXPercent: number,
  scaleYPercent: number,
  region?: DirtyRect | null
): DirtyRect | null {
  const rx = region ? Math.max(0, region.x) : 0;
  const ry = region ? Math.max(0, region.y) : 0;
  const rw = region ? Math.min(buffer.width - rx, region.width) : buffer.width;
  const rh = region ? Math.min(buffer.height - ry, region.height) : buffer.height;
  if (rw <= 0 || rh <= 0) return null;

  const fx = Math.max(0.4, Math.min(2.2, scaleXPercent / 100));
  const fy = Math.max(0.4, Math.min(2.2, scaleYPercent / 100));

  const snap = createPixelBuffer(rw, rh);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      setPixel(snap, x, y, getPixel(buffer, rx + x, ry + y));
    }
  }

  // Ancora no centro horizontal e na base inferior (pés no chão para squash & stretch!)
  const anchorX = (rw - 1) / 2;
  const anchorY = rh - 1;
  let dirty: DirtyRect | null = null;

  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const sx = Math.round(anchorX + (x - anchorX) / fx);
      const sy = Math.round(anchorY + (y - anchorY) / fy);
      const sampled =
        sx >= 0 && sy >= 0 && sx < rw && sy < rh
          ? getPixel(snap, sx, sy)
          : { r: 0, g: 0, b: 0, a: 0 };
      dirty = mergeDirtyRects(dirty, setPixel(buffer, rx + x, ry + y, sampled));
    }
  }
  return dirty;
}

// ============================================================================
// 4. GRADES DE COMPOSIÇÃO & PERSPECTIVA
// ============================================================================

export type TileGridOverlaySize = 0 | 8 | 16 | 32;
export type PerspectiveGuideMode = 'none' | 'one_point' | 'two_point';

// ============================================================================
// 5. GERADOR DE EFEITOS DE CLIMA & AMBIENTE EM LOOP (TIMELINE VFX)
// ============================================================================

export type AmbientVfxPresetId = 'rain' | 'snow' | 'magic_dust' | 'water_wave';

export interface AmbientVfxFrame {
  buffer: PixelBuffer;
  durationMs: number;
}

export function generateAmbientVfxFrames(
  width: number,
  height: number,
  preset: AmbientVfxPresetId,
  accentColor: RGBA,
  sourceBuffer?: PixelBuffer | null,
  frameCount = 6
): AmbientVfxFrame[] {
  const count = Math.max(4, Math.min(12, frameCount));
  const out: AmbientVfxFrame[] = [];

  if (preset === 'water_wave' && sourceBuffer) {
    for (let f = 0; f < count; f++) {
      const phase = (f / count) * Math.PI * 2;
      const buf = createPixelBuffer(width, height);
      for (let y = 0; y < height; y++) {
        const shift = Math.round(Math.sin(phase + y * 0.55) * 1.35);
        for (let x = 0; x < width; x++) {
          const sx = (x - shift + width) % width;
          const px = getPixel(sourceBuffer, sx, y);
          if (px.a > 0) setPixel(buf, x, y, px);
        }
      }
      out.push({ buffer: buf, durationMs: 110 });
    }
    return out;
  }

  // Partículas determinísticas em loop perfeito (wrap-around toroidal)
  const particleCount = Math.max(6, Math.min(48, Math.round((width * height) / 48)));
  const particles: { x0: number; y0: number; speed: number; bright: boolean }[] = [];
  let seed = 0x51a7c3;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < particleCount; i++) {
    particles.push({
      x0: Math.floor(rand() * width),
      y0: Math.floor(rand() * height),
      speed: rand() > 0.45 ? 1 : 2,
      bright: rand() > 0.5,
    });
  }

  for (let f = 0; f < count; f++) {
    const buf = createPixelBuffer(width, height);
    const t = f / count;

    if (preset === 'rain') {
      const dropMain: RGBA = { r: 125, g: 211, b: 252, a: 210 };
      const dropTail: RGBA = { r: 56, g: 189, b: 248, a: 120 };
      for (const p of particles) {
        const y = Math.floor(p.y0 + t * height * p.speed) % height;
        const x = (p.x0 - Math.floor(t * width * 0.25) + width) % width;
        setPixel(buf, x, y, dropMain);
        if (y - 1 >= 0) setPixel(buf, (x + 1) % width, y - 1, dropTail);
      }
      out.push({ buffer: buf, durationMs: 75 });
    } else if (preset === 'snow') {
      const flakeBright: RGBA = { r: 248, g: 250, b: 252, a: 235 };
      const flakeSoft: RGBA = { r: 203, g: 213, b: 225, a: 180 };
      for (const p of particles) {
        const y = Math.floor(p.y0 + t * height) % height;
        const sway = Math.round(Math.sin(t * Math.PI * 2 + p.x0) * 1.4);
        const x = (p.x0 + sway + width) % width;
        setPixel(buf, x, y, p.bright ? flakeBright : flakeSoft);
      }
      out.push({ buffer: buf, durationMs: 130 });
    } else {
      // magic_dust
      const core: RGBA = { r: 255, g: 251, b: 235, a: 245 };
      const glow: RGBA = { r: accentColor.r, g: accentColor.g, b: accentColor.b, a: 165 };
      for (const p of particles) {
        const y = (p.y0 - Math.floor(t * height) + height) % height;
        const sway = Math.round(Math.cos(t * Math.PI * 2 + p.y0) * 1.2);
        const x = (p.x0 + sway + width) % width;
        const pulse = (f + p.x0) % 3 === 0;
        setPixel(buf, x, y, pulse ? core : glow);
        if (pulse && x + 1 < width) setPixel(buf, x + 1, y, glow);
      }
      out.push({ buffer: buf, durationMs: 115 });
    }
  }
  return out;
}

// ============================================================================
// 6. EXPORTADOR DE FICHA DE APRESENTAÇÃO (SHOWCASE CARD / PORTFOLIO SHEET)
// ============================================================================

export function buildShowcaseCardPng(params: {
  projectName: string;
  mainBuffer: PixelBuffer;
  frameBuffers: PixelBuffer[];
}): { pngBytes: Uint8Array; width: number; height: number } {
  const { projectName, mainBuffer, frameBuffers } = params;
  const cardW = 540;
  const cardH = 380;
  const card = createPixelBuffer(cardW, cardH);

  // Fundo escuro degradê estilo Studio Pixel Art
  for (let y = 0; y < cardH; y++) {
    const ty = y / cardH;
    const r = Math.round(15 + ty * 12);
    const g = Math.round(12 + ty * 10);
    const b = Math.round(28 + ty * 20);
    for (let x = 0; x < cardW; x++) {
      setPixel(card, x, y, { r, g, b, a: 255 });
    }
  }

  // Moldura sutil
  const borderCol: RGBA = { r: 99, g: 102, b: 241, a: 255 };
  for (let x = 8; x < cardW - 8; x++) {
    setPixel(card, x, 8, borderCol);
    setPixel(card, x, cardH - 9, borderCol);
  }
  for (let y = 8; y < cardH - 8; y++) {
    setPixel(card, 8, y, borderCol);
    setPixel(card, cardW - 9, y, borderCol);
  }

  // Título & subtítulo em texto bitmap nítido (5x7 / 3x5)
  const titleText = (projectName || 'STUDIO PIXEL ART').slice(0, 22).toUpperCase();
  stampPixelText(card, titleText, 22, 22, { r: 248, g: 250, b: 252, a: 255 }, {
    font: '5x7',
    outlineColor: { r: 15, g: 23, b: 42, a: 255 },
  });
  const metaText = `${mainBuffer.width}X${mainBuffer.height}PX - ${frameBuffers.length}F - STUDIO PIXEL ART`;
  stampPixelText(card, metaText, 22, 36, { r: 148, g: 163, b: 184, a: 255 }, { font: '3x5' });

  // Palco principal do sprite (esquerda)
  const stageX = 24;
  const stageY = 56;
  const stageSize = 220;
  for (let y = 0; y < stageSize; y++) {
    for (let x = 0; x < stageSize; x++) {
      const chk = ((x >> 3) + (y >> 3)) % 2 === 0;
      setPixel(card, stageX + x, stageY + y, chk ? { r: 30, g: 27, b: 46, a: 255 } : { r: 24, g: 21, b: 38, a: 255 });
    }
  }
  const scale = Math.max(
    1,
    Math.min(12, Math.floor((stageSize - 20) / Math.max(1, Math.max(mainBuffer.width, mainBuffer.height))))
  );
  const drawW = mainBuffer.width * scale;
  const drawH = mainBuffer.height * scale;
  const offX = stageX + Math.floor((stageSize - drawW) / 2);
  const offY = stageY + Math.floor((stageSize - drawH) / 2);
  for (let sy = 0; sy < mainBuffer.height; sy++) {
    for (let sx = 0; sx < mainBuffer.width; sx++) {
      const px = getPixel(mainBuffer, sx, sy);
      if (px.a === 0) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          setPixel(card, offX + sx * scale + dx, offY + sy * scale + dy, px);
        }
      }
    }
  }

  // Paleta de cores usadas (direita superior)
  const used = analyzeUsedCanvasColors(mainBuffer).slice(0, 12);
  stampPixelText(card, `PALETA (${used.length} CORES)`, 264, 58, { r: 244, g: 63, b: 94, a: 255 }, {
    font: '3x5',
  });
  for (let i = 0; i < used.length; i++) {
    const col = used[i]!;
    const cx = 264 + (i % 2) * 128;
    const cy = 72 + Math.floor(i / 2) * 24;
    for (let py = 0; py < 16; py++) {
      for (let px = 0; px < 16; px++) {
        setPixel(card, cx + px, cy + py, col.rgba);
      }
    }
    stampPixelText(card, col.hex, cx + 22, cy + 5, { r: 226, g: 232, b: 240, a: 255 }, {
      font: '3x5',
    });
  }

  // Tira de animação na base (até 6 quadros)
  const stripFrames = frameBuffers.slice(0, 6);
  stampPixelText(
    card,
    `QUADROS (${frameBuffers.length})`,
    24,
    290,
    { r: 56, g: 189, b: 248, a: 255 },
    { font: '3x5' }
  );
  const thumbBox = 56;
  for (let f = 0; f < stripFrames.length; f++) {
    const fb = stripFrames[f]!;
    const tx = 24 + f * (thumbBox + 12);
    const ty = 304;
    for (let y = 0; y < thumbBox; y++) {
      for (let x = 0; x < thumbBox; x++) {
        setPixel(card, tx + x, ty + y, { r: 22, g: 20, b: 36, a: 255 });
      }
    }
    const ts = Math.max(1, Math.floor((thumbBox - 8) / Math.max(1, Math.max(fb.width, fb.height))));
    const ox = tx + Math.floor((thumbBox - fb.width * ts) / 2);
    const oy = ty + Math.floor((thumbBox - fb.height * ts) / 2);
    for (let sy = 0; sy < fb.height; sy++) {
      for (let sx = 0; sx < fb.width; sx++) {
        const px = getPixel(fb, sx, sy);
        if (px.a === 0) continue;
        for (let dy = 0; dy < ts; dy++) {
          for (let dx = 0; dx < ts; dx++) {
            setPixel(card, ox + sx * ts + dx, oy + sy * ts + dy, px);
          }
        }
      }
    }
  }

  return { pngBytes: encodePng(card, 1), width: cardW, height: cardH };
}

// ============================================================================
// 8. HARMONIA CROMÁTICA & MISTURADOR DE CORES (COLOR MIXER)
// ============================================================================

export type ColorHarmonyMode = 'complementary' | 'analogous' | 'triadic' | 'pastel' | 'retro';

function rgbToHslV36(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgbaV36(h: number, s: number, l: number): RGBA {
  const hue = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(1, s));
  const ll = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = ll - c / 2;
  let r1 = 0,
    g1 = 0,
    b1 = 0;
  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return {
    r: Math.max(0, Math.min(255, Math.round((r1 + m) * 255))),
    g: Math.max(0, Math.min(255, Math.round((g1 + m) * 255))),
    b: Math.max(0, Math.min(255, Math.round((b1 + m) * 255))),
    a: 255,
  };
}

export function generateHarmonyPalette(baseColor: RGBA, mode: ColorHarmonyMode): PalettePreset {
  const [h, sRaw, lRaw] = rgbToHslV36(baseColor.r, baseColor.g, baseColor.b);
  const s = Math.max(0.32, Math.min(0.88, sRaw));
  const l = Math.max(0.32, Math.min(0.68, lRaw));

  let colors: RGBA[];
  let namePt = '';
  switch (mode) {
    case 'complementary':
      namePt = 'Harmonia Complementar';
      colors = [
        hslToRgbaV36(h, s, 0.16),
        hslToRgbaV36(h, s, 0.34),
        hslToRgbaV36(h, s, l),
        hslToRgbaV36(h + 10, s * 0.85, 0.78),
        hslToRgbaV36(h + 180, s, 0.2),
        hslToRgbaV36(h + 180, s, 0.42),
        hslToRgbaV36(h + 180, s, 0.62),
        hslToRgbaV36(h + 190, s * 0.7, 0.86),
      ];
      break;
    case 'analogous':
      namePt = 'Harmonia Análoga';
      colors = [
        hslToRgbaV36(h - 38, s, 0.22),
        hslToRgbaV36(h - 24, s, 0.44),
        hslToRgbaV36(h - 12, s, 0.62),
        hslToRgbaV36(h, s, l),
        hslToRgbaV36(h + 15, s, 0.56),
        hslToRgbaV36(h + 30, s, 0.72),
        hslToRgbaV36(h + 44, s * 0.85, 0.84),
        hslToRgbaV36(h - 45, s * 0.6, 0.12),
      ];
      break;
    case 'triadic':
      namePt = 'Harmonia Tríade';
      colors = [
        hslToRgbaV36(h, s, 0.16),
        hslToRgbaV36(h, s, l),
        hslToRgbaV36(h, s * 0.8, 0.78),
        hslToRgbaV36(h + 120, s, 0.36),
        hslToRgbaV36(h + 120, s, 0.62),
        hslToRgbaV36(h + 240, s, 0.34),
        hslToRgbaV36(h + 240, s, 0.6),
        hslToRgbaV36(h + 60, 0.25, 0.92),
      ];
      break;
    case 'pastel':
      namePt = 'Harmonia Pastel';
      colors = [
        hslToRgbaV36(h, 0.35, 0.28),
        hslToRgbaV36(h, 0.48, 0.68),
        hslToRgbaV36(h, 0.55, 0.84),
        hslToRgbaV36(h + 50, 0.5, 0.78),
        hslToRgbaV36(h + 120, 0.44, 0.76),
        hslToRgbaV36(h + 190, 0.48, 0.78),
        hslToRgbaV36(h + 270, 0.46, 0.8),
        hslToRgbaV36(h + 320, 0.52, 0.88),
      ];
      break;
    case 'retro':
      namePt = 'Harmonia Retrô 8-Bit';
      colors = [
        hslToRgbaV36(h - 20, 0.55, 0.1),
        hslToRgbaV36(h - 10, 0.65, 0.26),
        hslToRgbaV36(h, 0.72, 0.48),
        hslToRgbaV36(h + 18, 0.75, 0.7),
        hslToRgbaV36(h + 36, 0.6, 0.88),
        hslToRgbaV36(h + 160, 0.7, 0.42),
        hslToRgbaV36(h + 210, 0.65, 0.56),
        hslToRgbaV36(h + 300, 0.68, 0.6),
      ];
      break;
  }

  return {
    id: `harmony-${mode}-${Date.now()}`,
    name: namePt,
    author: 'Studio Pixel Art',
    license: 'CC0',
    colors,
  };
}

export function mixColorsRgb(a: RGBA, b: RGBA, ratioB: number): RGBA {
  const t = Math.max(0, Math.min(1, ratioB));
  return {
    r: Math.round(a.r * (1 - t) + b.r * t),
    g: Math.round(a.g * (1 - t) + b.g * t),
    b: Math.round(a.b * (1 - t) + b.b * t),
    a: 255,
  };
}

// ============================================================================
// 9. INSPETOR DE CORES USADAS NO CANVAS (COLOR USAGE INSPECTOR)
// ============================================================================

export interface UsedCanvasColorEntry {
  rgba: RGBA;
  hex: string;
  count: number;
  percent: number;
}

export function analyzeUsedCanvasColors(buffer: PixelBuffer): UsedCanvasColorEntry[] {
  const counts = new Map<number, number>();
  let totalOpaque = 0;
  const data = buffer.data;
  for (let i = 0; i < data.length; i += 4) {
    if ((data[i + 3] ?? 0) === 0) continue;
    totalOpaque++;
    const key = ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (totalOpaque === 0) return [];
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => {
      const r = (key >> 16) & 0xff;
      const g = (key >> 8) & 0xff;
      const b = key & 0xff;
      const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
      return {
        rgba: { r, g, b, a: 255 },
        hex,
        count,
        percent: Math.round((count / totalOpaque) * 1000) / 10,
      };
    });
}

export function findNearestOtherColor(
  target: RGBA,
  entries: readonly UsedCanvasColorEntry[]
): RGBA | null {
  let best: RGBA | null = null;
  let bestDist = Infinity;
  for (const e of entries) {
    if (e.rgba.r === target.r && e.rgba.g === target.g && e.rgba.b === target.b) continue;
    const dr = e.rgba.r - target.r;
    const dg = e.rgba.g - target.g;
    const db = e.rgba.b - target.b;
    const d = dr * dr + dg * dg + db * db;
    if (d < bestDist) {
      bestDist = d;
      best = e.rgba;
    }
  }
  return best;
}

// ============================================================================
// 10. SIMULADOR DE DALTONISMO (ACESSIBILIDADE VISUAL NÃO-DESTRUTIVA)
// ============================================================================

export type ColorBlindnessMode = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';

const DALTONISM_MATRICES: Record<Exclude<ColorBlindnessMode, 'none'>, readonly number[]> = {
  protanopia: [0.567, 0.433, 0.0, 0.558, 0.442, 0.0, 0.0, 0.242, 0.758],
  deuteranopia: [0.625, 0.375, 0.0, 0.7, 0.3, 0.0, 0.0, 0.3, 0.7],
  tritanopia: [0.95, 0.05, 0.0, 0.0, 0.433, 0.567, 0.0, 0.475, 0.525],
};

export function simulateColorBlindnessBuffer(
  source: PixelBuffer,
  mode: ColorBlindnessMode
): PixelBuffer {
  if (mode === 'none') return source;
  const m = DALTONISM_MATRICES[mode];
  const out = createPixelBuffer(source.width, source.height);
  const src = source.data;
  const dst = out.data;
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3] ?? 0;
    if (a === 0) continue;
    const r = src[i] ?? 0;
    const g = src[i + 1] ?? 0;
    const b = src[i + 2] ?? 0;
    dst[i] = Math.max(0, Math.min(255, Math.round(r * m[0]! + g * m[1]! + b * m[2]!)));
    dst[i + 1] = Math.max(0, Math.min(255, Math.round(r * m[3]! + g * m[4]! + b * m[5]!)));
    dst[i + 2] = Math.max(0, Math.min(255, Math.round(r * m[6]! + g * m[7]! + b * m[8]!)));
    dst[i + 3] = a;
  }
  return out;
}
