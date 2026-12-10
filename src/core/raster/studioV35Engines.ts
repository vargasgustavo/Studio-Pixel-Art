import { encodePng } from '../io/pngCodec';
import {
  clonePixelBuffer,
  createPixelBuffer,
  getPixel,
  setPixel,
  type PixelBuffer,
} from './pixelBuffer';
import { rotateBufferRotSprite } from './studioV33Engines';
import type { RGBA } from '../types';

// ============================================================================
// 1. CONTORNO COLORIDO INTELIGENTE (SELOUT / HUE-SHIFTED OUTLINE)
// ============================================================================

function rgbToHslLocal(r: number, g: number, b: number): [number, number, number] {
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
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgbLocal(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return [
    Math.max(0, Math.min(255, Math.round((r1 + m) * 255))),
    Math.max(0, Math.min(255, Math.round((g1 + m) * 255))),
    Math.max(0, Math.min(255, Math.round((b1 + m) * 255))),
  ];
}

export function applySelectiveColoredOutline(source: PixelBuffer): PixelBuffer {
  const out = clonePixelBuffer(source);
  const dirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];

  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      if (getPixel(source, x, y).a > 0) continue;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let count = 0;
      for (const [dx, dy] of dirs) {
        const nx = x + dx!;
        const ny = y + dy!;
        if (nx < 0 || ny < 0 || nx >= source.width || ny >= source.height) continue;
        const np = getPixel(source, nx, ny);
        if (np.a > 0) {
          sumR += np.r;
          sumG += np.g;
          sumB += np.b;
          count++;
        }
      }
      if (count === 0) continue;
      const avgR = Math.round(sumR / count);
      const avgG = Math.round(sumG / count);
      const avgB = Math.round(sumB / count);
      const [h, s, l] = rgbToHslLocal(avgR, avgG, avgB);
      // Hue-shift rumo ao azul/violeta frio na sombra (técnica clássica GBA/SNES/Celeste)
      const shiftedHue = h >= 30 && h <= 210 ? h + 18 : h - 18;
      const nextSat = Math.min(1, s * 1.12 + 0.08);
      const nextLight = Math.max(0.08, l * 0.42);
      const [rr, gg, bb] = hslToRgbLocal(shiftedHue, nextSat, nextLight);
      setPixel(out, x, y, { r: rr, g: gg, b: bb, a: 255 });
    }
  }
  return out;
}

// ============================================================================
// 2. PINCEL SPRAY / AERÓGRAFO PIXEL + BIBLIOTECA DE CARIMBOS PRONTOS
// ============================================================================

export function computePixelSprayPoints(
  cx: number,
  cy: number,
  radius: number,
  densityPercent: number,
  seed: number
): { x: number; y: number }[] {
  const r = Math.max(2, Math.min(12, Math.round(radius)));
  const density = Math.max(5, Math.min(90, densityPercent)) / 100;
  const pts: { x: number; y: number }[] = [];
  let state = (seed ^ (cx * 73856093) ^ (cy * 19349663)) >>> 0;
  if (state === 0) state = 0x9e3779b9;

  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      // Xorshift32 determinístico
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      const roll = (state >>> 0) / 0xffffffff;
      if (roll <= density) {
        pts.push({ x: cx + dx, y: cy + dy });
      }
    }
  }
  if (pts.length === 0) {
    pts.push({ x: cx, y: cy });
  }
  return pts;
}

export type BuiltinStampCategory = 'rpg' | 'nature' | 'ui';

export interface BuiltinStampPreset {
  id: string;
  category: BuiltinStampCategory;
  labelPt: string;
  labelEn: string;
  /**
   * Mapa de cores naturais em estilo 16-bit:
   * o = contorno selout, s = sombra profunda, m = meio-tom sombreado,
   * b = base, h = luz/realce, w = brilho especular, a = acento, d = sombra do acento
   */
  palette: Record<string, string>;
  pattern: string[];
}

function parseHexRgba(hex: string): RGBA {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
    a: 255,
  };
}

function buildTintedStampPalette(primary: RGBA, secondary: RGBA): Record<string, RGBA> {
  const [h, s, l] = rgbToHslLocal(primary.r, primary.g, primary.b);
  const [sh, ss, sl] = rgbToHslLocal(secondary.r, secondary.g, secondary.b);
  const shiftTowards = (hue: number, target: number, maxDeg: number) => {
    const diff = ((target - hue + 540) % 360) - 180;
    return (hue + Math.max(-maxDeg, Math.min(maxDeg, diff)) + 360) % 360;
  };
  const make = (hh: number, ss2: number, ll: number): RGBA => {
    const [r, g, b] = hslToRgbLocal(hh, ss2, ll);
    return { r, g, b, a: 255 };
  };
  return {
    o: make(shiftTowards(h, 255, 24), Math.min(0.9, s + 0.14), Math.max(0.1, l * 0.3)),
    s: make(shiftTowards(h, 250, 18), Math.min(0.92, s + 0.1), Math.max(0.18, l * 0.52)),
    m: make(shiftTowards(h, 245, 10), Math.min(0.92, s + 0.05), Math.max(0.26, l * 0.74)),
    b: { ...primary, a: 255 },
    h: make(shiftTowards(h, 52, 16), Math.max(0.15, s - 0.06), Math.min(0.84, l + 0.18)),
    w: make(shiftTowards(h, 55, 20), Math.max(0.08, s * 0.35), Math.min(0.97, Math.max(0.9, l + 0.35))),
    a: { ...secondary, a: 255 },
    d: make(shiftTowards(sh, 250, 16), Math.min(0.9, ss + 0.08), Math.max(0.16, sl * 0.55)),
  };
}

export const BUILTIN_STAMP_LIBRARY: readonly BuiltinStampPreset[] = [
  {
    id: 'heart',
    category: 'rpg',
    labelPt: 'Coração RPG',
    labelEn: 'RPG Heart',
    palette: {
      o: '#3B0A18',
      s: '#881337',
      m: '#BE123C',
      b: '#F43F5E',
      h: '#FB7185',
      w: '#FFF1F2',
    },
    pattern: [
      '..oooo...oooo..',
      '.obbbbo.obbbbo.',
      'obwhhhbobbbbbbo',
      'obwhhhbbhbbbbbo',
      'obhbbbbbbbbbbso',
      'obbbbbbbbbbbmso',
      '.obbbbbbbbbmso.',
      '..obbbbbbbmso..',
      '...obbbbbmso...',
      '....obbbmso....',
      '.....obmso.....',
      '......oso......',
      '.......o.......',
    ],
  },
  {
    id: 'sword',
    category: 'rpg',
    labelPt: 'Espada Heroica',
    labelEn: 'Hero Sword',
    palette: {
      o: '#1E1B2E',
      s: '#475569',
      m: '#64748B',
      b: '#94A3B8',
      h: '#CBD5E1',
      w: '#F8FAFC',
      a: '#F59E0B',
      d: '#78350F',
    },
    pattern: [
      '...........ooo.',
      '..........owhbo',
      '.........owhbmo',
      '........owhbmo.',
      '.......owhbmo..',
      '......owhbmo...',
      '..oo.owhbmo....',
      '..oaowhbmo.....',
      '...oahbmo......',
      '....oamo.......',
      '...odaao.......',
      '..odao.oao.....',
      '.odao...oo.....',
      '.oao...........',
      '.oo............',
    ],
  },
  {
    id: 'potion',
    category: 'rpg',
    labelPt: 'Poção Mágica',
    labelEn: 'Magic Potion',
    palette: {
      o: '#1E1B4B',
      s: '#4C1D95',
      m: '#6D28D9',
      b: '#8B5CF6',
      h: '#C4B5FD',
      w: '#FFFFFF',
      a: '#BAE6FD',
      d: '#B45309',
    },
    pattern: [
      '....ooooo....',
      '....odddo....',
      '...ooaaaoo...',
      '....oaaoo....',
      '....oaaao....',
      '...oawaaao...',
      '..oawbbbaao..',
      '.oawhhbbbbao.',
      '.oawhbbbbmso.',
      '.oabbbbbbmso.',
      '.oabbbbbmsso.',
      '..obbbbmssao.',
      '...obmmssao..',
      '....osssao...',
      '.....oooo....',
    ],
  },
  {
    id: 'flame',
    category: 'nature',
    labelPt: 'Chama / Fogo',
    labelEn: 'Flame / Fire',
    palette: {
      o: '#450A0A',
      s: '#B91C1C',
      m: '#EA580C',
      b: '#F97316',
      h: '#FACC15',
      w: '#FEF9C3',
    },
    pattern: [
      '......o......',
      '.....oso.....',
      '.....osmo....',
      '....osmmbo...',
      '...osmbbbo...',
      '..osmbbhbbo..',
      '..osmbhhbbo..',
      '.osmbhwhhbmo.',
      '.osmhhwwhbmo.',
      '.osbhwwwwbmo.',
      '.osbhwwwwbso.',
      '..osbhhhbso..',
      '...osbbbso...',
      '....ossso....',
      '.....ooo.....',
    ],
  },
  {
    id: 'foliage',
    category: 'nature',
    labelPt: 'Copa / Folhagem',
    labelEn: 'Lush Foliage',
    palette: {
      o: '#0B261C',
      s: '#14532D',
      m: '#15803D',
      b: '#22C55E',
      h: '#86EFAC',
      w: '#DCFCE7',
    },
    pattern: [
      '.....oooooo.....',
      '...oohhhhbbbo...',
      '..ohhwhhhbbbbo..',
      '.ohhbbbbhbbbbmo.',
      'oohbbbbhhhbbbbmo',
      'ohhhbbbhbbbbbmso',
      'ohbbbbbbbbbbmsso',
      'obbbbhbbbbbbmsso',
      'obbbmmbbbbmmssso',
      '.ommmbmmmmsssso.',
      '..osssmmssssso..',
      '...ooosssssoo...',
      '......ooooo.....',
    ],
  },
  {
    id: 'cloud',
    category: 'nature',
    labelPt: 'Nuvem Fofa',
    labelEn: 'Fluffy Cloud',
    palette: {
      o: '#475569',
      s: '#94A3B8',
      m: '#CBD5E1',
      b: '#E2E8F0',
      h: '#F1F5F9',
      w: '#FFFFFF',
    },
    pattern: [
      '.....ooooo......',
      '....owwwhho.....',
      '..oowwwwwhhoo...',
      '.owwwwwwwwhhho..',
      '.owwwwwwwwwhhbo.',
      'owwwwwwwwwwhbbbo',
      'owwhhwwwwwbbbbmo',
      'ohbbbbbbbbbbmmmo',
      'obbbmmmmmmmmssso',
      '.osssssssssssso.',
      '..oooooooooooo..',
    ],
  },
  {
    id: 'stone',
    category: 'nature',
    labelPt: 'Tijolo Medieval',
    labelEn: 'Medieval Brick',
    palette: {
      o: '#1E293B',
      s: '#475569',
      m: '#64748B',
      b: '#94A3B8',
      h: '#CBD5E1',
      w: '#F1F5F9',
    },
    pattern: [
      'oooooooooooooooo',
      'owhhhhhhoowhhhho',
      'ohbbbbbmsohbbbmo',
      'ohbbbbbmsohbbmmo',
      'obbbmmmssobbmmso',
      'ossssssssossssso',
      'oooooooooooooooo',
      'owhhhoowhhhhhhho',
      'ohbbmsohbbbbbbmo',
      'ohbbmsohbbmmbbmo',
      'obmmsssobbmmmsso',
      'oooooooooooooooo',
    ],
  },
  {
    id: 'sparkle',
    category: 'ui',
    labelPt: 'Estrela Brilho',
    labelEn: 'Star Sparkle',
    palette: {
      o: '#78350F',
      s: '#B45309',
      m: '#D97706',
      b: '#F59E0B',
      h: '#FDE047',
      w: '#FEFCE8',
    },
    pattern: [
      '.......o.......',
      '......oho......',
      '......oho......',
      '.....ohwho.....',
      '..o..obwbo..o..',
      '...o.obwbo.o...',
      '.ooobbbwbbbooo.',
      'ohhhwwwwwwwhhho',
      '.ooobbbwbbbooo.',
      '...o.obwbo.o...',
      '..o..obwbo..o..',
      '.....ohwho.....',
      '......oho......',
      '......oho......',
      '.......o.......',
    ],
  },
  {
    id: 'shield',
    category: 'rpg',
    labelPt: 'Escudo Real',
    labelEn: 'Royal Shield',
    palette: {
      o: '#1E1B4B',
      s: '#1D4ED8',
      m: '#2563EB',
      b: '#3B82F6',
      h: '#93C5FD',
      w: '#FFFFFF',
      a: '#F59E0B',
      d: '#B45309',
    },
    pattern: [
      '..ooooooooooo..',
      '.oaaaaaaaaaaao.',
      '.oahbbbbbbbmmo.',
      '.oabwhbbbbbmdo.',
      '.oabwbbabbbmdo.',
      '.oabbbbaabbmdo.',
      '.oabbbbaabbmdo.',
      '..oabbbabbsdo..',
      '..oabbbbbbsdo..',
      '...oabbbbsdo...',
      '....oabbsdo....',
      '.....oasdo.....',
      '......odo......',
      '.......o.......',
    ],
  },
  {
    id: 'coin',
    category: 'ui',
    labelPt: 'Moeda Ouro',
    labelEn: 'Gold Coin',
    palette: {
      o: '#451A03',
      s: '#B45309',
      m: '#D97706',
      b: '#F59E0B',
      h: '#FDE047',
      w: '#FEF9C3',
    },
    pattern: [
      '....ooooo....',
      '..oohhhbbmo..',
      '.ohwhbbbbmso.',
      '.owhbbmbbmso.',
      'ohbbbmhbbmmso',
      'ohbbbmhbbmmso',
      'obbbbmhbbmmso',
      'obbbbmhbbmmso',
      'obbbbbbbbmsso',
      '.obbbbbbmsso.',
      '.ommmmmsssso.',
      '..oosssssoo..',
      '....ooooo....',
    ],
  },
  {
    id: 'key',
    category: 'ui',
    labelPt: 'Chave Mestra',
    labelEn: 'Master Key',
    palette: {
      o: '#422006',
      s: '#A16207',
      m: '#CA8A04',
      b: '#EAB308',
      h: '#FEF08A',
      w: '#FEFCE8',
    },
    pattern: [
      '....ooooo....',
      '...ohwhbmo...',
      '..ohwobbbmo..',
      '..ohboobmmo..',
      '..obboobmso..',
      '...obbbmso...',
      '....obmso....',
      '.....omo.....',
      '.....obmo....',
      '.....obhmo...',
      '.....obmo....',
      '.....obhmo...',
      '.....obmo....',
      '.....ooo.....',
    ],
  },
  {
    id: 'gem',
    category: 'ui',
    labelPt: 'Gema Diamante',
    labelEn: 'Diamond Gem',
    palette: {
      o: '#082F49',
      s: '#0369A1',
      m: '#0284C7',
      b: '#0EA5E9',
      h: '#7DD3FC',
      w: '#F0F9FF',
    },
    pattern: [
      '...ooooooo...',
      '..owwhhhbbo..',
      '.owwhhbbbbmo.',
      'owwhhbbbbbmso',
      'ohhhbbbbbbmso',
      '.ohbbbbbbmso.',
      '..obbbbbmso..',
      '...obbbmso...',
      '....obmso....',
      '.....oso.....',
      '......o......',
    ],
  },
];

export function renderBuiltinStampBuffer(
  stampId: string,
  primary: RGBA,
  secondary: RGBA,
  useActiveColorTint = false
): PixelBuffer {
  const preset =
    BUILTIN_STAMP_LIBRARY.find((s) => s.id === stampId) ?? BUILTIN_STAMP_LIBRARY[0]!;
  const h = preset.pattern.length;
  const w = preset.pattern[0]?.length ?? 1;
  const buf = createPixelBuffer(w, h);
  const tintMap = useActiveColorTint ? buildTintedStampPalette(primary, secondary) : null;
  const naturalMap: Record<string, RGBA> = {};
  if (!tintMap) {
    for (const [k, hex] of Object.entries(preset.palette)) {
      naturalMap[k] = parseHexRgba(hex);
    }
  }
  for (let y = 0; y < h; y++) {
    const row = preset.pattern[y] ?? '';
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const col = tintMap ? tintMap[ch] : naturalMap[ch];
      if (col) setPixel(buf, x, y, col);
    }
  }
  return buf;
}

// ============================================================================
// 3. VERIFICADOR DE CONTRASTE / VALORES (VALUE CHECK — LUMINÂNCIA REC.709)
// ============================================================================

export function convertBufferToGrayscaleLuminance(source: PixelBuffer): PixelBuffer {
  const out = createPixelBuffer(source.width, source.height);
  const src = source.data;
  const dst = out.data;
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3] ?? 0;
    if (a === 0) continue;
    const lum = Math.round(
      0.2126 * (src[i] ?? 0) + 0.7152 * (src[i + 1] ?? 0) + 0.0722 * (src[i + 2] ?? 0)
    );
    dst[i] = lum;
    dst[i + 1] = lum;
    dst[i + 2] = lum;
    dst[i + 3] = a;
  }
  return out;
}

// ============================================================================
// 4. GERADOR DE EFEITOS DE COMBATE (HIT-FLASH, DASH AFTERIMAGE, SHAKE, SMEAR)
// ============================================================================

export type CombatFxPresetId = 'hit_flash' | 'dash_afterimage' | 'impact_shake' | 'sword_smear';

export function generateCombatFxFrames(
  source: PixelBuffer,
  preset: CombatFxPresetId,
  accentColor: RGBA = { r: 56, g: 189, b: 248, a: 255 }
): { buffer: PixelBuffer; durationMs: number }[] {
  const w = source.width;
  const h = source.height;

  const shiftCopy = (dx: number, dy: number, tint?: RGBA, alphaScale = 1): PixelBuffer => {
    const out = createPixelBuffer(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = getPixel(source, x, y);
        if (px.a === 0) continue;
        const tx = x + dx;
        const ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
        const a = Math.max(1, Math.min(255, Math.round(px.a * alphaScale)));
        if (tint) {
          setPixel(out, tx, ty, {
            r: Math.round((px.r + tint.r * 2) / 3),
            g: Math.round((px.g + tint.g * 2) / 3),
            b: Math.round((px.b + tint.b * 2) / 3),
            a,
          });
        } else {
          setPixel(out, tx, ty, { ...px, a });
        }
      }
    }
    return out;
  };

  const compositeOver = (base: PixelBuffer, top: PixelBuffer): PixelBuffer => {
    const out = clonePixelBuffer(base);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tp = getPixel(top, x, y);
        if (tp.a === 0) continue;
        if (tp.a === 255) {
          setPixel(out, x, y, tp);
        } else {
          const bp = getPixel(out, x, y);
          const sa = tp.a / 255;
          const ba = bp.a / 255;
          const oa = sa + ba * (1 - sa);
          if (oa > 0) {
            setPixel(out, x, y, {
              r: Math.round((tp.r * sa + bp.r * ba * (1 - sa)) / oa),
              g: Math.round((tp.g * sa + bp.g * ba * (1 - sa)) / oa),
              b: Math.round((tp.b * sa + bp.b * ba * (1 - sa)) / oa),
              a: Math.round(oa * 255),
            });
          }
        }
      }
    }
    return out;
  };

  if (preset === 'hit_flash') {
    const white = shiftCopy(0, 0, { r: 255, g: 255, b: 255, a: 255 });
    const red = shiftCopy(1, 0, { r: 244, g: 63, b: 94, a: 255 });
    const recoil = shiftCopy(-1, 0);
    return [
      { buffer: clonePixelBuffer(source), durationMs: 80 },
      { buffer: white, durationMs: 65 },
      { buffer: red, durationMs: 75 },
      { buffer: recoil, durationMs: 75 },
    ];
  }

  if (preset === 'dash_afterimage') {
    const frames: { buffer: PixelBuffer; durationMs: number }[] = [];
    const offsets = [-3, -1, 1, 3, 0];
    for (let i = 0; i < offsets.length; i++) {
      const curDx = offsets[i]!;
      const ghost2 = shiftCopy(curDx - 3, 0, accentColor, 0.32);
      const ghost1 = shiftCopy(curDx - 1, 0, accentColor, 0.58);
      const main = shiftCopy(curDx, 0);
      frames.push({
        buffer: compositeOver(compositeOver(ghost2, ghost1), main),
        durationMs: 65,
      });
    }
    return frames;
  }

  if (preset === 'impact_shake') {
    const deltas = [
      [0, 0],
      [-2, 1],
      [2, -1],
      [-1, -1],
      [1, 0],
    ];
    return deltas.map(([dx, dy]) => ({
      buffer: shiftCopy(dx!, dy!),
      durationMs: 55,
    }));
  }

  // sword_smear: borrão de movimento horizontal + snap final
  const smear = createPixelBuffer(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = getPixel(source, x, y);
      if (px.a === 0) continue;
      for (let s = 0; s <= 3; s++) {
        const tx = x + s;
        if (tx >= w) continue;
        const alpha = s === 3 ? 255 : Math.round(255 * (0.45 + s * 0.16));
        setPixel(smear, tx, y, {
          r: s === 3 ? px.r : Math.min(255, Math.round((px.r + accentColor.r) / 2)),
          g: s === 3 ? px.g : Math.min(255, Math.round((px.g + accentColor.g) / 2)),
          b: s === 3 ? px.b : Math.min(255, Math.round((px.b + accentColor.b) / 2)),
          a: alpha,
        });
      }
    }
  }
  return [
    { buffer: shiftCopy(-2, 0), durationMs: 85 },
    { buffer: smear, durationMs: 55 },
    { buffer: shiftCopy(2, 0), durationMs: 75 },
    { buffer: clonePixelBuffer(source), durationMs: 95 },
  ];
}

// ============================================================================
// 5. VELOCIDADE DA PRÉVIA & ONION SKIN COLORIDO PERSONALIZÁVEL
// ============================================================================

export type PlaybackSpeedRate = 0.25 | 0.5 | 1 | 2;
export type OnionSkinTintPresetId = 'classic' | 'green_purple' | 'amber_cyan';

export const ONION_SKIN_TINT_PRESETS: Record<
  OnionSkinTintPresetId,
  { prevTint: RGBA; nextTint: RGBA; labelPt: string; labelEn: string }
> = {
  classic: {
    prevTint: { r: 239, g: 68, b: 68, a: 255 },
    nextTint: { r: 59, g: 130, b: 246, a: 255 },
    labelPt: 'Vermelho / Azul',
    labelEn: 'Red / Blue',
  },
  green_purple: {
    prevTint: { r: 34, g: 197, b: 94, a: 255 },
    nextTint: { r: 192, g: 132, b: 252, a: 255 },
    labelPt: 'Verde / Roxo',
    labelEn: 'Green / Purple',
  },
  amber_cyan: {
    prevTint: { r: 245, g: 158, b: 11, a: 255 },
    nextTint: { r: 56, g: 189, b: 248, a: 255 },
    labelPt: 'Âmbar / Ciano',
    labelEn: 'Amber / Cyan',
  },
};

// ============================================================================
// 6. PIVÔ POR CAMADA (RIGGING 2D SIMPLES + ROTSPRITE NO PIVÔ)
// ============================================================================

export function rotateBufferAroundPivot(
  source: PixelBuffer,
  angleDeg: number,
  pivotX: number,
  pivotY: number
): PixelBuffer {
  const norm = ((angleDeg % 360) + 360) % 360;
  if (norm === 0) return clonePixelBuffer(source);

  const w = source.width;
  const h = source.height;
  // Para centralizar o pivô num canvas expandido, aplica RotSprite limpo e recorta de volta!
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const px = Math.max(0, Math.min(w - 1, Math.round(pivotX)));
  const py = Math.max(0, Math.min(h - 1, Math.round(pivotY)));
  if (px === cx && py === cy) {
    const direct = clonePixelBuffer(source);
    rotateBufferRotSprite(direct, angleDeg);
    return direct;
  }

  const maxDistX = Math.max(px, w - 1 - px);
  const maxDistY = Math.max(py, h - 1 - py);
  const padW = Math.max(w, maxDistX * 2 + 2);
  const padH = Math.max(h, maxDistY * 2 + 2);
  const padCx = Math.floor(padW / 2);
  const padCy = Math.floor(padH / 2);
  const offX = padCx - px;
  const offY = padCy - py;

  const padded = createPixelBuffer(padW, padH);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = getPixel(source, x, y);
      if (c.a > 0) setPixel(padded, x + offX, y + offY, c);
    }
  }
  rotateBufferRotSprite(padded, angleDeg);
  const out = createPixelBuffer(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const rx = x + offX;
      const ry = y + offY;
      if (rx >= 0 && ry >= 0 && rx < padW && ry < padH) {
        const c = getPixel(padded, rx, ry);
        if (c.a > 0) setPixel(out, x, y, c);
      }
    }
  }
  return out;
}

// ============================================================================
// 8. MODO DESAFIO RETRÔ (LIMITADOR DE CONSOLE EM TEMPO REAL)
// ============================================================================

export type RetroConsoleProfileId = 'none' | 'gameboy' | 'nes' | 'pico8' | 'snes';

export interface RetroConsoleProfile {
  id: RetroConsoleProfileId;
  labelPt: string;
  labelEn: string;
  shortLabel: string;
  maxColors: number;
}

export const RETRO_CONSOLE_PROFILES: readonly RetroConsoleProfile[] = [
  { id: 'none', labelPt: 'Livre (Sem Limite)', labelEn: 'Free (Unlimited)', shortLabel: 'Off', maxColors: 0 },
  { id: 'gameboy', labelPt: 'Game Boy (4 cores)', labelEn: 'Game Boy (4 colors)', shortLabel: 'GB 4', maxColors: 4 },
  { id: 'nes', labelPt: 'NES 8-Bit (16 cores)', labelEn: 'NES 8-Bit (16 colors)', shortLabel: 'NES 16', maxColors: 16 },
  { id: 'pico8', labelPt: 'PICO-8 (16 cores)', labelEn: 'PICO-8 (16 colors)', shortLabel: 'PICO 16', maxColors: 16 },
  { id: 'snes', labelPt: 'SNES 16-Bit (32 cores)', labelEn: 'SNES 16-Bit (32 colors)', shortLabel: 'SNES 32', maxColors: 32 },
];

export interface RetroConsoleEvaluation {
  profile: RetroConsoleProfile;
  uniqueColors: number;
  exceeded: boolean;
}

export function evaluateRetroConsoleLimit(
  buffer: PixelBuffer,
  profileId: RetroConsoleProfileId
): RetroConsoleEvaluation {
  const profile =
    RETRO_CONSOLE_PROFILES.find((p) => p.id === profileId) ?? RETRO_CONSOLE_PROFILES[0]!;
  const colors = new Set<number>();
  const data = buffer.data;
  for (let i = 0; i < data.length; i += 4) {
    if ((data[i + 3] ?? 0) === 0) continue;
    colors.add(((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
  }
  return {
    profile,
    uniqueColors: colors.size,
    exceeded: profile.maxColors > 0 && colors.size > profile.maxColors,
  };
}

// ============================================================================
// 9. TEMPLATES PRONTOS DE INÍCIO RÁPIDO
// ============================================================================

export interface ProjectStarterTemplate {
  id: string;
  namePt: string;
  nameEn: string;
  descPt: string;
  descEn: string;
  width: number;
  height: number;
  defaultProjectName: string;
  enableTilemap?: boolean;
  paletteId?: string;
}

export const PROJECT_STARTER_TEMPLATES: readonly ProjectStarterTemplate[] = [
  {
    id: 'rpg_hero',
    namePt: 'Personagem RPG (32×32)',
    nameEn: 'RPG Character (32×32)',
    descPt: 'Top-Down pronto para ciclos de caminhada e combate',
    descEn: 'Top-Down ready for walk & combat cycles',
    width: 32,
    height: 32,
    defaultProjectName: 'Heroi_RPG_32x32',
    paletteId: 'classic-sweetie16',
  },
  {
    id: 'inventory_icon',
    namePt: 'Ícone Inventário (16×16)',
    nameEn: 'Inventory Icon (16×16)',
    descPt: 'Poções, espadas, gemas e itens de RPG 16-bit',
    descEn: 'Potions, swords, gems & 16-bit RPG items',
    width: 16,
    height: 16,
    defaultProjectName: 'Item_Inventario_16x16',
    paletteId: 'classic-pico8-16',
  },
  {
    id: 'emote_twitch',
    namePt: 'Emote Twitch/Discord (32×32)',
    nameEn: 'Twitch/Discord Emote (32×32)',
    descPt: 'Enquadramento nítido para kit 28/56/112/512px',
    descEn: 'Crisp framing for 28/56/112/512px emote kit',
    width: 32,
    height: 32,
    defaultProjectName: 'Emote_Canal_32x32',
    paletteId: 'classic-endesga32',
  },
  {
    id: 'platform_tile',
    namePt: 'Tileset Plataforma (16×16)',
    nameEn: 'Platformer Tile (16×16)',
    descPt: 'Abre já com Mosaico 3×3 contínuo ativado',
    descEn: 'Starts with live seamless 3×3 Tilemap enabled',
    width: 16,
    height: 16,
    defaultProjectName: 'Tile_Plataforma_16x16',
    enableTilemap: true,
    paletteId: 'classic-apollo',
  },
  {
    id: 'portrait_64',
    namePt: 'Retrato / Avatar (64×64)',
    nameEn: 'Portrait / Avatar (64×64)',
    descPt: 'Alta definição retrô para diálogos e perfis',
    descEn: 'Detailed retro canvas for dialogues & avatars',
    width: 64,
    height: 64,
    defaultProjectName: 'Retrato_Personagem_64x64',
    paletteId: 'classic-resurrect32',
  },
];

// ============================================================================
// 10. EXPORTADOR .ICO MULTI-RES (WINDOWS) & KIT EMOTES (28/56/112/512px)
// ============================================================================

export function scaleBufferNearestToSize(
  source: PixelBuffer,
  targetW: number,
  targetH: number
): PixelBuffer {
  const out = createPixelBuffer(targetW, targetH);
  for (let y = 0; y < targetH; y++) {
    const sy = Math.min(source.height - 1, Math.floor((y * source.height) / targetH));
    for (let x = 0; x < targetW; x++) {
      const sx = Math.min(source.width - 1, Math.floor((x * source.width) / targetW));
      const px = getPixel(source, sx, sy);
      if (px.a > 0) setPixel(out, x, y, px);
    }
  }
  return out;
}

export function encodeMultiResIco(
  source: PixelBuffer,
  sizes: readonly number[] = [16, 32, 48, 64, 256]
): Uint8Array {
  const entries = sizes.map((sz) => {
    const scaled = scaleBufferNearestToSize(source, sz, sz);
    const png = encodePng(scaled, 1);
    return { size: sz, png };
  });

  const headerSize = 6;
  const dirEntrySize = 16;
  const dirSize = entries.length * dirEntrySize;
  const totalPngBytes = entries.reduce((acc, e) => acc + e.png.byteLength, 0);
  const out = new Uint8Array(headerSize + dirSize + totalPngBytes);
  const view = new DataView(out.buffer);

  // ICONDIR header: reserved=0, type=1 (ICO), count=entries.length
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, entries.length, true);

  let dataOffset = headerSize + dirSize;
  entries.forEach((entry, idx) => {
    const pos = headerSize + idx * dirEntrySize;
    const dimByte = entry.size >= 256 ? 0 : entry.size;
    out[pos] = dimByte; // width
    out[pos + 1] = dimByte; // height
    out[pos + 2] = 0; // color count
    out[pos + 3] = 0; // reserved
    view.setUint16(pos + 4, 1, true); // color planes
    view.setUint16(pos + 6, 32, true); // bits per pixel
    view.setUint32(pos + 8, entry.png.byteLength, true);
    view.setUint32(pos + 12, dataOffset, true);
    out.set(entry.png, dataOffset);
    dataOffset += entry.png.byteLength;
  });

  return out;
}

export interface EmoteExportItem {
  size: number;
  fileName: string;
  pngBytes: Uint8Array;
}

export function buildEmotesExportKit(
  source: PixelBuffer,
  projectName: string
): EmoteExportItem[] {
  const slug = projectName.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'emote';
  return [28, 56, 112, 512].map((sz) => ({
    size: sz,
    fileName: `${slug}_emote_${sz}x${sz}.png`,
    pngBytes: encodePng(scaleBufferNearestToSize(source, sz, sz), 1),
  }));
}

// ============================================================================
// 11. EXPORTADOR SVG PIXEL-PERFECT, CSS BOX-SHADOW & CÓDIGO (C/ARDUINO/PYTHON/PICO-8)
// ============================================================================

export function exportSpriteToSvg(source: PixelBuffer, scale = 8): string {
  const sc = Math.max(1, Math.round(scale));
  const rects: string[] = [];
  for (let y = 0; y < source.height; y++) {
    let x = 0;
    while (x < source.width) {
      const px = getPixel(source, x, y);
      if (px.a === 0) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < source.width) {
        const nx = getPixel(source, x + run, y);
        if (nx.r === px.r && nx.g === px.g && nx.b === px.b && nx.a === px.a) {
          run++;
        } else {
          break;
        }
      }
      const hex =
        '#' +
        px.r.toString(16).padStart(2, '0') +
        px.g.toString(16).padStart(2, '0') +
        px.b.toString(16).padStart(2, '0');
      const opacityAttr = px.a < 255 ? ` fill-opacity="${(px.a / 255).toFixed(3)}"` : '';
      rects.push(
        `  <rect x="${x}" y="${y}" width="${run}" height="1" fill="${hex}"${opacityAttr}/>`
      );
      x += run;
    }
  }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${source.width} ${source.height}" width="${source.width * sc}" height="${source.height * sc}" shape-rendering="crispEdges">`,
    ...rects,
    '</svg>',
  ].join('\n');
}

export function exportSpriteToCssBoxShadow(source: PixelBuffer, pixelSize = 4): string {
  const ps = Math.max(1, Math.round(pixelSize));
  const shadows: string[] = [];
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const px = getPixel(source, x, y);
      if (px.a === 0) continue;
      const color =
        px.a === 255
          ? `#${px.r.toString(16).padStart(2, '0')}${px.g.toString(16).padStart(2, '0')}${px.b.toString(16).padStart(2, '0')}`
          : `rgba(${px.r},${px.g},${px.b},${(px.a / 255).toFixed(2)})`;
      shadows.push(`${(x + 1) * ps}px ${(y + 1) * ps}px 0 ${color}`);
    }
  }
  return [
    `.pixel-sprite {`,
    `  width: ${ps}px;`,
    `  height: ${ps}px;`,
    `  background: transparent;`,
    `  box-shadow: ${shadows.length > 0 ? shadows.join(', ') : 'none'};`,
    `}`,
  ].join('\n');
}

export type SpriteCodeFormat = 'c_array' | 'arduino_oled' | 'micropython' | 'pico8';

const PICO8_RGB: readonly [number, number, number][] = [
  [0, 0, 0], [29, 43, 83], [126, 37, 83], [0, 135, 81],
  [171, 82, 54], [95, 87, 79], [194, 195, 199], [255, 241, 232],
  [255, 0, 77], [255, 163, 0], [255, 236, 39], [0, 228, 54],
  [41, 173, 255], [131, 118, 156], [255, 119, 168], [255, 204, 170],
];

export function exportSpriteToCode(
  source: PixelBuffer,
  format: SpriteCodeFormat,
  varName = 'sprite_art'
): string {
  const safeVar = varName.replace(/[^a-zA-Z0-9_]/g, '_') || 'sprite_art';
  if (format === 'c_array') {
    const vals: string[] = [];
    for (let y = 0; y < source.height; y++) {
      for (let x = 0; x < source.width; x++) {
        const p = getPixel(source, x, y);
        const packed = (((p.a << 24) | (p.r << 16) | (p.g << 8) | p.b) >>> 0)
          .toString(16)
          .padStart(8, '0');
        vals.push(`0x${packed}`);
      }
    }
    return `// Studio Pixel Art — C ARGB8888 (${source.width}x${source.height})\nconst unsigned int ${safeVar}_w = ${source.width}, ${safeVar}_h = ${source.height};\nconst unsigned int ${safeVar}[${vals.length}] = {\n  ${vals.join(', ')}\n};`;
  }

  if (format === 'arduino_oled') {
    const bytesPerRow = Math.ceil(source.width / 8);
    const bytes: string[] = [];
    for (let y = 0; y < source.height; y++) {
      for (let bx = 0; bx < bytesPerRow; bx++) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = bx * 8 + bit;
          if (x < source.width) {
            const p = getPixel(source, x, y);
            const lum = 0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b;
            if (p.a > 127 && lum > 64) {
              byte |= 1 << (7 - bit);
            }
          }
        }
        bytes.push(`0x${byte.toString(16).padStart(2, '0')}`);
      }
    }
    return `// Studio Pixel Art — Arduino OLED 1-bit PROGMEM (${source.width}x${source.height})\nconst uint8_t ${safeVar}[] PROGMEM = {\n  ${bytes.join(', ')}\n};`;
  }

  if (format === 'micropython') {
    const bytesPerRow = Math.ceil(source.width / 8);
    const hexBytes: string[] = [];
    for (let y = 0; y < source.height; y++) {
      for (let bx = 0; bx < bytesPerRow; bx++) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = bx * 8 + bit;
          if (x < source.width && getPixel(source, x, y).a > 127) {
            byte |= 1 << (7 - bit);
          }
        }
        hexBytes.push(`\\x${byte.toString(16).padStart(2, '0')}`);
      }
    }
    return `# Studio Pixel Art — MicroPython FrameBuffer 1-bit (${source.width}x${source.height})\n${safeVar}_w, ${safeVar}_h = ${source.width}, ${source.height}\n${safeVar} = bytearray(b"${hexBytes.join('')}")`;
  }

  // pico8 (16-color hex rows)
  const rows: string[] = [];
  for (let y = 0; y < source.height; y++) {
    let row = '';
    for (let x = 0; x < source.width; x++) {
      const p = getPixel(source, x, y);
      if (p.a === 0) {
        row += '0';
        continue;
      }
      let best = 0;
      let bestDist = Infinity;
      for (let idx = 0; idx < PICO8_RGB.length; idx++) {
        const [pr, pg, pb] = PICO8_RGB[idx]!;
        const d = (p.r - pr) ** 2 + (p.g - pg) ** 2 + (p.b - pb) ** 2;
        if (d < bestDist) {
          bestDist = d;
          best = idx;
        }
      }
      row += best.toString(16);
    }
    rows.push(row);
  }
  return `-- Studio Pixel Art — PICO-8 Sprite Hex (${source.width}x${source.height})\n-- ${safeVar}\n${rows.join('\n')}`;
}

// ============================================================================
// 12. AUTO-TILING INTELIGENTE (9-SLICE / WANG 4-BIT BITMASK)
// ============================================================================

/**
 * Calcula automaticamente qual índice de tile (0..8 em um tileset 3×3:
 * 0=TL, 1=Top, 2=TR, 3=Left, 4=Center, 5=Right, 6=BL, 7=Bottom, 8=BR)
 * usar para uma célula preenchida, com base nos 4 vizinhos cardinais (N, E, S, W).
 */
export function resolveAutoTile9SliceIndex(
  occupiedGrid: readonly boolean[],
  cols: number,
  rows: number,
  col: number,
  row: number,
  availableTileCount: number
): number {
  const isFilled = (c: number, r: number) =>
    c >= 0 && r >= 0 && c < cols && r < rows && Boolean(occupiedGrid[r * cols + c]);

  const hasN = isFilled(col, row - 1);
  const hasS = isFilled(col, row + 1);
  const hasW = isFilled(col - 1, row);
  const hasE = isFilled(col + 1, row);

  let sliceRow = 1; // middle
  if (!hasN && hasS) sliceRow = 0; // top edge
  else if (hasN && !hasS) sliceRow = 2; // bottom edge
  else if (!hasN && !hasS) sliceRow = 0;

  let sliceCol = 1; // middle
  if (!hasW && hasE) sliceCol = 0; // left edge
  else if (hasW && !hasE) sliceCol = 2; // right edge
  else if (!hasW && !hasE) sliceCol = 1;

  const idx9 = sliceRow * 3 + sliceCol;
  if (availableTileCount <= 0) return 0;
  return idx9 % availableTileCount;
}

export function applyAutoTiling9Slice(
  gridCells: readonly number[],
  cols: number,
  rows: number,
  availableTileCount: number
): number[] {
  const occupied = gridCells.map((v) => v >= 0);
  const out = [...gridCells];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (!occupied[idx]) {
        out[idx] = -1;
      } else {
        out[idx] = resolveAutoTile9SliceIndex(occupied, cols, rows, c, r, availableTileCount);
      }
    }
  }
  return out;
}
