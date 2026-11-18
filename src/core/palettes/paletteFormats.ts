import {
  getPixel,
  mergeDirtyRects,
  setPixel,
  type DirtyRect,
  type PixelBuffer,
} from '../raster/pixelBuffer';
import type { PalettePreset, RGBA } from '../types';
import { hexToRgba, rgbaEquals, rgbaToHex } from './defaultPalettes';

export interface SimilarColorPair {
  indexA: number;
  indexB: number;
  colorA: RGBA;
  colorB: RGBA;
  distance: number;
}

/**
 * Distância perceptual ponderada (Redmean RGB) entre duas cores RGBA.
 */
export function colorDistancePerceptual(a: RGBA, b: RGBA): number {
  const rMean = (a.r + b.r) / 2;
  const dR = a.r - b.r;
  const dG = a.g - b.g;
  const dB = a.b - b.b;
  const dA = a.a - b.a;

  const weightR = 2 + rMean / 256;
  const weightG = 4.0;
  const weightB = 2 + (255 - rMean) / 256;

  return Math.sqrt(weightR * dR * dR + weightG * dG * dG + weightB * dB * dB + dA * dA);
}

/**
 * Detecta pares de cores muito semelhantes dentro de uma lista de cores (RF-060).
 */
export function detectSimilarColorsInPalette(
  colors: readonly RGBA[],
  threshold = 28
): SimilarColorPair[] {
  const pairs: SimilarColorPair[] = [];
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      const cA = colors[i]!;
      const cB = colors[j]!;
      const dist = colorDistancePerceptual(cA, cB);
      if (dist <= threshold) {
        pairs.push({
          indexA: i,
          indexB: j,
          colorA: cA,
          colorB: cB,
          distance: Number(dist.toFixed(2)),
        });
      }
    }
  }
  return pairs.sort((x, y) => x.distance - y.distance);
}

/**
 * Substitui todas as ocorrências exatas de `fromColor` por `toColor` em um PixelBuffer (RF-059).
 */
export function replaceColorInBuffer(
  buffer: PixelBuffer,
  fromColor: RGBA,
  toColor: RGBA
): DirtyRect | null {
  if (rgbaEquals(fromColor, toColor)) return null;

  let dirty: DirtyRect | null = null;
  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const current = getPixel(buffer, x, y);
      if (rgbaEquals(current, fromColor)) {
        const r = setPixel(buffer, x, y, toColor);
        dirty = mergeDirtyRects(dirty, r);
      }
    }
  }
  return dirty;
}

/**
 * Reduz (quantiza) o número de cores opacas de um PixelBuffer para no máximo `maxColors`,
 * selecionando os centroides mais representativos (farthest-point / frequência) e remapeando
 * cada pixel pela menor distância perceptual sem criar suavização/blur (RF-061).
 */
export function quantizeBufferToCount(
  buffer: PixelBuffer,
  maxColors: number
): { dirty: DirtyRect | null; resultingPalette: RGBA[] } {
  const targetCount = Math.max(1, Math.min(256, Math.floor(maxColors)));
  const colorFreq = new Map<string, { color: RGBA; count: number }>();

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const px = getPixel(buffer, x, y);
      if (px.a === 0) continue;
      const key = `${px.r},${px.g},${px.b},${px.a}`;
      const existing = colorFreq.get(key);
      if (existing) {
        existing.count++;
      } else {
        colorFreq.set(key, { color: px, count: 1 });
      }
    }
  }

  const uniqueEntries = Array.from(colorFreq.values()).sort((a, b) => b.count - a.count);
  if (uniqueEntries.length <= targetCount) {
    return {
      dirty: null,
      resultingPalette: uniqueEntries.map((e) => e.color),
    };
  }

  // Seleciona a cor mais frequente primeiro e depois maximiza cobertura perceptual/frequência
  const chosen: RGBA[] = [uniqueEntries[0]!.color];
  const remaining = uniqueEntries.slice(1);

  while (chosen.length < targetCount && remaining.length > 0) {
    let bestIdx = 0;
    let bestScore = -1;
    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i]!;
      let minDist = Infinity;
      for (const c of chosen) {
        const d = colorDistancePerceptual(candidate.color, c);
        if (d < minDist) minDist = d;
      }
      const score = minDist * Math.log2(candidate.count + 1);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    chosen.push(remaining[bestIdx]!.color);
    remaining.splice(bestIdx, 1);
  }

  let dirty: DirtyRect | null = null;
  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const px = getPixel(buffer, x, y);
      if (px.a === 0) continue;

      let nearest = chosen[0]!;
      let bestDist = colorDistancePerceptual(px, nearest);
      for (let i = 1; i < chosen.length; i++) {
        const d = colorDistancePerceptual(px, chosen[i]!);
        if (d < bestDist) {
          bestDist = d;
          nearest = chosen[i]!;
        }
      }

      if (!rgbaEquals(px, nearest)) {
        const r = setPixel(buffer, x, y, nearest);
        dirty = mergeDirtyRects(dirty, r);
      }
    }
  }

  return {
    dirty,
    resultingPalette: chosen,
  };
}

/**
 * Exporta uma paleta para os formatos abertos `.gpl` (GIMP Palette), `.pal` (JASC-PAL) ou `.hex` (RF-057).
 */
export function exportPaletteToText(
  palette: PalettePreset,
  format: 'gpl' | 'pal' | 'hex'
): string {
  if (format === 'hex') {
    return palette.colors.map((c) => rgbaToHex(c).replace('#', '')).join('\n');
  }

  if (format === 'pal') {
    const lines = ['JASC-PAL', '0100', String(palette.colors.length)];
    for (const c of palette.colors) {
      lines.push(`${c.r} ${c.g} ${c.b}`);
    }
    return lines.join('\n');
  }

  // Formato 'gpl' (GIMP Palette)
  const lines = [
    'GIMP Palette',
    `Name: ${palette.name}`,
    'Columns: 8',
    '# Exported by PixelForge Studio',
  ];
  for (const c of palette.colors) {
    const r = String(c.r).padStart(3, ' ');
    const g = String(c.g).padStart(3, ' ');
    const b = String(c.b).padStart(3, ' ');
    lines.push(`${r} ${g} ${b}\t${rgbaToHex(c)}`);
  }
  return lines.join('\n');
}

/**
 * Importa uma paleta a partir de conteúdo texto nos formatos `.gpl`, `.pal` ou `.hex` (RF-057).
 */
export function parsePaletteFromText(
  rawText: string,
  fallbackName = 'Paleta Importada'
): PalettePreset {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    throw new Error('Arquivo de paleta vazio.');
  }

  let name = fallbackName;
  const colors: RGBA[] = [];

  // 1. Formato JASC-PAL
  if (lines[0] === 'JASC-PAL') {
    for (let i = 3; i < lines.length; i++) {
      const parts = lines[i]!.split(/\s+/).map(Number);
      if (parts.length >= 3 && parts.every((n) => Number.isFinite(n) && n >= 0 && n <= 255)) {
        colors.push({
          r: Math.round(parts[0]!),
          g: Math.round(parts[1]!),
          b: Math.round(parts[2]!),
          a: 255,
        });
      }
    }
  } else if (lines[0]?.startsWith('GIMP Palette')) {
    // 2. Formato GIMP Palette (.gpl)
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i]!;
      if (line.startsWith('Name:')) {
        name = line.slice(5).trim() || fallbackName;
        continue;
      }
      if (line.startsWith('Columns:') || line.startsWith('#')) {
        continue;
      }
      const match = line.match(/^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})/);
      if (match) {
        const r = Number(match[1]);
        const g = Number(match[2]);
        const b = Number(match[3]);
        if (r <= 255 && g <= 255 && b <= 255) {
          colors.push({ r, g, b, a: 255 });
        }
      }
    }
  } else {
    // 3. Formato HEX (.hex — uma cor hexadecimal por linha)
    for (const line of lines) {
      if (line.startsWith('#') && line.length !== 7) continue;
      if (line.startsWith('//') || line.startsWith(';')) continue;
      const parsed = hexToRgba(line, 255);
      if (parsed) {
        colors.push(parsed);
      }
    }
  }

  if (colors.length === 0) {
    throw new Error(
      'Nenhuma cor válida encontrada. Formatos suportados: GIMP (.gpl), JASC-PAL (.pal) e lista HEX (.hex).'
    );
  }

  return {
    id: `pal-${Date.now()}`,
    name,
    author: 'Usuário',
    license: 'Custom',
    colors,
  };
}
