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

/**
 * Converte coordenadas HSV (h: 0..360, s: 0..1, v: 0..1) para RGBA (0..255).
 */
export function hsvToRgba(h: number, s: number, v: number, alpha = 255): RGBA {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));

  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;

  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;

  if (hue < 60) {
    rPrime = c;
    gPrime = x;
  } else if (hue < 120) {
    rPrime = x;
    gPrime = c;
  } else if (hue < 180) {
    gPrime = c;
    bPrime = x;
  } else if (hue < 240) {
    gPrime = x;
    bPrime = c;
  } else if (hue < 300) {
    rPrime = x;
    bPrime = c;
  } else {
    rPrime = c;
    bPrime = x;
  }

  return {
    r: Math.max(0, Math.min(255, Math.round((rPrime + m) * 255))),
    g: Math.max(0, Math.min(255, Math.round((gPrime + m) * 255))),
    b: Math.max(0, Math.min(255, Math.round((bPrime + m) * 255))),
    a: Math.max(0, Math.min(255, Math.round(alpha))),
  };
}

/**
 * Converte uma cor RGBA (0..255) para HSV (h: 0..360, s: 0..1, v: 0..1).
 */
export function rgbaToHsv(color: RGBA): { h: number; s: number; v: number } {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta > 0.00001) {
    if (max === r) {
      h = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      h = 60 * ((b - r) / delta + 2);
    } else {
      h = 60 * ((r - g) / delta + 4);
    }
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : delta / max;
  const v = max;

  return { h, s, v };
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
  {
    id: 'pf-studio-32',
    name: 'PixelForge Studio 32 (Completa)',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#0B0C10',
      '#1C202B',
      '#323B4F',
      '#52607D',
      '#8293B5',
      '#BDD0F0',
      '#F8FAFC',
      '#4A2511',
      '#7C3F1D',
      '#B86535',
      '#E39864',
      '#F7C59F',
      '#FFE5D0',
      '#6E1019',
      '#B81D2A',
      '#EF4444',
      '#F97316',
      '#F59E0B',
      '#FACC15',
      '#FEF08A',
      '#064E3B',
      '#047857',
      '#10B981',
      '#6EE7B7',
      '#A3E635',
      '#1E3A8A',
      '#1D4ED8',
      '#3B82F6',
      '#38BDF8',
      '#A5F3FC',
      '#581C87',
      '#9333EA',
    ]),
  },
  {
    id: 'pf-arcade-24',
    name: 'Arcade 16-Bit Vibrante 24',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#140C1C',
      '#2E222F',
      '#442434',
      '#623C4C',
      '#854C30',
      '#D27D2C',
      '#DAD45E',
      '#DEEED6',
      '#30346D',
      '#4E4A4E',
      '#8595A1',
      '#597DCE',
      '#6DC2CA',
      '#D2AA99',
      '#853131',
      '#D04648',
      '#E06F8B',
      '#F6A9A9',
      '#346524',
      '#6DAA2C',
      '#A2D240',
      '#5B318D',
      '#8C52D2',
      '#F5B700',
    ]),
  },
  {
    id: 'pf-skin-portraits-16',
    name: 'Tons de Pele & Retratos 16',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#1C1311',
      '#33201B',
      '#4F3128',
      '#6E4537',
      '#8D5B49',
      '#AD755E',
      '#C89077',
      '#E0AD93',
      '#F2C8B0',
      '#FCE0CE',
      '#FFF3EB',
      '#D96B70',
      '#9E2A2B',
      '#3B5998',
      '#3D8B6E',
      '#E6B84D',
    ]),
  },
  {
    id: 'pf-nature-forest-16',
    name: 'Natureza & Floresta 16',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#0D1B14',
      '#183324',
      '#245235',
      '#367847',
      '#52A35B',
      '#7BCE72',
      '#B5E887',
      '#E6F7B0',
      '#291C16',
      '#4D3326',
      '#78513B',
      '#A67658',
      '#1E4E68',
      '#3282A6',
      '#6EC1E4',
      '#F4D35E',
    ]),
  },
  {
    id: 'pf-fire-lava-16',
    name: 'Fogo, Lava & Magia 16',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#0F080C',
      '#241018',
      '#421622',
      '#6E1B26',
      '#A12224',
      '#D63826',
      '#F26419',
      '#F6921E',
      '#FBBF24',
      '#FEF08A',
      '#FFFFFF',
      '#281642',
      '#4E247F',
      '#8038C9',
      '#C06CF5',
      '#38BDF8',
    ]),
  },
  {
    id: 'pf-ocean-ice-16',
    name: 'Oceano & Gelo Cristalino 16',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#07111E',
      '#0E2238',
      '#163859',
      '#1E5280',
      '#2871A8',
      '#3895D3',
      '#58B8F2',
      '#8CDCFF',
      '#C4F0FF',
      '#F0FBFF',
      '#0F3B3C',
      '#1B6B69',
      '#2BA39B',
      '#5CE0D2',
      '#A5F7E8',
      '#F59E0B',
    ]),
  },
  {
    id: 'pf-pastel-cozy-16',
    name: 'Pastel Cozy & Kawaii 16',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#2B2333',
      '#524661',
      '#867899',
      '#C8BED9',
      '#FFF9FB',
      '#FFB5C2',
      '#FF85A1',
      '#FFC999',
      '#FFE699',
      '#C1F0B2',
      '#82D9A0',
      '#99E6FF',
      '#80BFFF',
      '#C4A8FF',
      '#E8A8FF',
      '#B88B72',
    ]),
  },
  {
    id: 'pf-gothic-dark-16',
    name: 'Terror Gótico & Dark Fantasy 16',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#08070A',
      '#16141C',
      '#272430',
      '#3E394A',
      '#5C566B',
      '#857E96',
      '#B8B2C7',
      '#E6E1F0',
      '#3B0A11',
      '#6E131E',
      '#A8202E',
      '#2B1D16',
      '#543B2C',
      '#8F6A4E',
      '#C79F69',
      '#4A6B5D',
    ]),
  },
  {
    id: 'pf-retro-8bit-16',
    name: 'Console Retrô 8-Bit 16',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#000000',
      '#1D2B53',
      '#7E2553',
      '#008751',
      '#AB5236',
      '#5F574F',
      '#C2C3C7',
      '#FFF1E8',
      '#FF004D',
      '#FFA300',
      '#FFEC27',
      '#00E436',
      '#29ADFF',
      '#83769C',
      '#FF77A8',
      '#FFCCAA',
    ]),
  },
  {
    id: 'pf-grayscale-12',
    name: 'Escala de Cinzas & Valores 12',
    author: 'PixelForge Studio',
    license: 'CC0-1.0 (Original)',
    colors: hexListToRgba([
      '#050608',
      '#14171F',
      '#262B38',
      '#3A4254',
      '#515B70',
      '#6A758C',
      '#8591A8',
      '#A1ADC2',
      '#BDC7D9',
      '#D7DFEC',
      '#EDF2F8',
      '#FFFFFF',
    ]),
  },
  {
    id: 'classic-pico8-16',
    name: 'PICO-8 Clássica (16)',
    author: 'Lexaloffle / Comunidade',
    license: 'CC0-1.0',
    colors: hexListToRgba([
      '#000000', '#1D2B53', '#7E2553', '#008751',
      '#AB5236', '#5F574F', '#C2C3C7', '#FFF1E8',
      '#FF004D', '#FFA300', '#FFEC27', '#00E436',
      '#29ADFF', '#83769C', '#FF77A8', '#FFCCAA',
    ]),
  },
  {
    id: 'classic-sweetie16',
    name: 'Sweetie 16 (Clássica)',
    author: 'GrafxKid / Lospec',
    license: 'CC0-1.0',
    colors: hexListToRgba([
      '#1A1C2C', '#5D275D', '#B13E53', '#EF7D57',
      '#FFCD75', '#A7F070', '#38B764', '#257179',
      '#29366F', '#3B5DC9', '#41A6F6', '#73EFF7',
      '#F4F4F4', '#94B0C2', '#566C86', '#333C57',
    ]),
  },
  {
    id: 'classic-endesga32',
    name: 'Endesga 32 (Lospec)',
    author: 'ENDESGA',
    license: 'CC0-1.0',
    colors: hexListToRgba([
      '#BE4A2F', '#D77643', '#EAD4AA', '#E4A672',
      '#B86F50', '#733E39', '#3E2731', '#A22633',
      '#E43B44', '#F77622', '#FEAE34', '#FEE761',
      '#63C74D', '#3E8948', '#265C42', '#193C3E',
      '#124E89', '#0099DB', '#2CE8F5', '#FFFFFF',
      '#C0CBDC', '#8B9BB4', '#5A6988', '#3A4466',
      '#262B44', '#181425', '#FF0044', '#68386C',
      '#B55088', '#F6757A', '#E8B796', '#C28569',
    ]),
  },
  {
    id: 'classic-apollo',
    name: 'Apollo 24 (Rampas)',
    author: 'AdamCYounis',
    license: 'CC0-1.0',
    colors: hexListToRgba([
      '#172038', '#253A5E', '#3C5E8B', '#4F8FBA', '#73BED3', '#A4DDDB',
      '#19332D', '#25562E', '#468232', '#75A743', '#A8CA58', '#D0DA91',
      '#4D2B32', '#7A4841', '#AD7757', '#C09473', '#D7B594', '#E7D5B3',
      '#341C27', '#602C2C', '#884B2B', '#BE772B', '#DE9E41', '#E8C170',
    ]),
  },
  {
    id: 'classic-gb-pocket',
    name: 'GameBoy Pocket (4)',
    author: 'Retrô Clássico',
    license: 'CC0-1.0',
    colors: hexListToRgba([
      '#1B2620', '#4A5D52', '#8FA093', '#D5E0D5',
    ]),
  },
  {
    id: 'classic-resurrect32',
    name: 'Resurrect 32 (Indie)',
    author: 'Kerrie Lake',
    license: 'CC0-1.0',
    colors: hexListToRgba([
      '#2E222F', '#3E3546', '#625565', '#966C6C',
      '#AB947A', '#694F62', '#7F708A', '#9BABB2',
      '#C7DCD0', '#FFFFFF', '#6E2727', '#B33831',
      '#EA4F36', '#F57D4A', '#AE2334', '#E83B3B',
      '#FB6B1D', '#F79617', '#F9C22B', '#7A3045',
      '#9E4539', '#CD683D', '#E6904E', '#FBB954',
      '#4C3E24', '#676633', '#A2A947', '#D5E04B',
      '#1EBC73', '#91DB69', '#4D65B4', '#4D9BE6',
    ]),
  },
] as const;
