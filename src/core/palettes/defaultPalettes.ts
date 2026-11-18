import type { PalettePreset, RGBA } from '../types';

export function rgbaToHex(color: RGBA): string {
  const r = Math.max(0, Math.min(255, Math.round(color.r)))
    .toString(16)
    .padStart(2, '0');
  const g = Math.max(0, Math.min(255, Math.round(color.g)))
    .toString(16)
    .padStart(2, '0');
  const b = Math.max(0, Math.min(255, Math.round(color.b)))
    .toString(16)
    .padStart(2, '0');
  return `#${r}${g}${b}`.toUpperCase();
}

export function hexToRgba(hex: string, alpha = 255): RGBA | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) {
    return null;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = Math.max(0, Math.min(255, Math.round(alpha)));
  return { r, g, b, a };
}

export function rgbaToCss(color: RGBA): string {
  const alphaNormalized = Number((color.a / 255).toFixed(3));
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${alphaNormalized})`;
}

export function rgbaEquals(a: RGBA, b: RGBA): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;
}

function hexListToRgba(hexList: readonly string[]): RGBA[] {
  return hexList.map((hex) => {
    const parsed = hexToRgba(hex, 255);
    if (!parsed) {
      throw new Error(`Invalid hex color in preset palette: ${hex}`);
    }
    return parsed;
  });
}

export const DEFAULT_PALETTES: readonly PalettePreset[] = [
  {
    id: 'pf-forge-16',
    name: 'PixelForge Master 16',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#12131A',
      '#242838',
      '#3D4561',
      '#687599',
      '#A3B2D1',
      '#EDF2FA',
      '#F59E0B',
      '#FBBF24',
      '#EF4444',
      '#991B1B',
      '#10B981',
      '#065F46',
      '#38BDF8',
      '#1D4ED8',
      '#A855F7',
      '#78350F',
    ]),
  },
  {
    id: 'pf-medieval-16',
    name: 'Fantasia Medieval 16',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#1A1412',
      '#362A26',
      '#59453E',
      '#8C6E63',
      '#C4A492',
      '#EDE0D4',
      '#475569',
      '#94A3B8',
      '#E2E8F0',
      '#B45309',
      '#F59E0B',
      '#DC2626',
      '#15803D',
      '#4ADE80',
      '#2563EB',
      '#7C3AED',
    ]),
  },
  {
    id: 'pf-cyber-12',
    name: 'Cyber Neon 12',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#090A10',
      '#181B2C',
      '#2E3454',
      '#F8FAFC',
      '#00F5D4',
      '#00BBF9',
      '#FEE440',
      '#F15BB5',
      '#9B5DE5',
      '#FF0054',
      '#38B000',
      '#FF6D00',
    ]),
  },
  {
    id: 'pf-monochrome-4',
    name: 'Portátil Clássico 4',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba(['#0F380F', '#306230', '#8BAC0F', '#9BBC0F']),
  },
] as const;
