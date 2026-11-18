import { rgbaEquals } from '../palettes/defaultPalettes';
import type { Point2D, RGBA } from '../types';
import {
  clampDirtyRect,
  createPixelBuffer,
  getPixel,
  isWithinBounds,
  mergeDirtyRects,
  setPixel,
  type DirtyRect,
  type PixelBuffer,
} from './pixelBuffer';

export type SymmetryMode = 'none' | 'horizontal' | 'vertical' | 'both';

/**
 * Calcula todos os pontos espelhados segundo o modo de simetria ativo (RF-036).
 */
export function computeSymmetryPoints(
  x: number,
  y: number,
  width: number,
  height: number,
  mode: SymmetryMode
): Point2D[] {
  const px = Math.floor(x);
  const py = Math.floor(y);
  const mirrorX = width - 1 - px;
  const mirrorY = height - 1 - py;

  const candidates: Point2D[] = [{ x: px, y: py }];
  if (mode === 'horizontal' || mode === 'both') {
    candidates.push({ x: mirrorX, y: py });
  }
  if (mode === 'vertical' || mode === 'both') {
    candidates.push({ x: px, y: mirrorY });
  }
  if (mode === 'both') {
    candidates.push({ x: mirrorX, y: mirrorY });
  }

  const seen = new Set<string>();
  const unique: Point2D[] = [];
  for (const pt of candidates) {
    const key = `${pt.x},${pt.y}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(pt);
    }
  }
  return unique;
}

function resolveTargetRegion(buffer: PixelBuffer, region?: DirtyRect | null): DirtyRect {
  if (region) {
    const clamped = clampDirtyRect(buffer, region);
    if (clamped) return clamped;
  }
  return { x: 0, y: 0, width: buffer.width, height: buffer.height };
}

/**
 * Espelha horizontalmente (eixo X) o buffer inteiro ou a região selecionada (RF-034).
 */
export function flipBufferHorizontal(
  buffer: PixelBuffer,
  region?: DirtyRect | null
): DirtyRect | null {
  const target = resolveTargetRegion(buffer, region);
  const temp = createPixelBuffer(target.width, target.height);

  for (let ry = 0; ry < target.height; ry++) {
    for (let rx = 0; rx < target.width; rx++) {
      const px = getPixel(buffer, target.x + rx, target.y + ry);
      setPixel(temp, target.width - 1 - rx, ry, px);
    }
  }

  let dirty: DirtyRect | null = null;
  for (let ry = 0; ry < target.height; ry++) {
    for (let rx = 0; rx < target.width; rx++) {
      const r = setPixel(
        buffer,
        target.x + rx,
        target.y + ry,
        getPixel(temp, rx, ry)
      );
      dirty = mergeDirtyRects(dirty, r);
    }
  }

  return dirty ?? target;
}

/**
 * Espelha verticalmente (eixo Y) o buffer inteiro ou a região selecionada (RF-034).
 */
export function flipBufferVertical(
  buffer: PixelBuffer,
  region?: DirtyRect | null
): DirtyRect | null {
  const target = resolveTargetRegion(buffer, region);
  const temp = createPixelBuffer(target.width, target.height);

  for (let ry = 0; ry < target.height; ry++) {
    for (let rx = 0; rx < target.width; rx++) {
      const px = getPixel(buffer, target.x + rx, target.y + ry);
      setPixel(temp, rx, target.height - 1 - ry, px);
    }
  }

  let dirty: DirtyRect | null = null;
  for (let ry = 0; ry < target.height; ry++) {
    for (let rx = 0; rx < target.width; rx++) {
      const r = setPixel(
        buffer,
        target.x + rx,
        target.y + ry,
        getPixel(temp, rx, ry)
      );
      dirty = mergeDirtyRects(dirty, r);
    }
  }

  return dirty ?? target;
}

/**
 * Rotaciona em 90 graus (horário 'cw' ou anti-horário 'ccw') a região selecionada ou o buffer (RF-035).
 */
export function rotateBuffer90(
  buffer: PixelBuffer,
  direction: 'cw' | 'ccw',
  region?: DirtyRect | null
): DirtyRect | null {
  const target = resolveTargetRegion(buffer, region);
  const srcCopy = createPixelBuffer(target.width, target.height);

  // Copia e limpa a região original
  for (let ry = 0; ry < target.height; ry++) {
    for (let rx = 0; rx < target.width; rx++) {
      setPixel(srcCopy, rx, ry, getPixel(buffer, target.x + rx, target.y + ry));
      setPixel(buffer, target.x + rx, target.y + ry, { r: 0, g: 0, b: 0, a: 0 });
    }
  }

  let dirty: DirtyRect | null = target;
  for (let ry = 0; ry < target.height; ry++) {
    for (let rx = 0; rx < target.width; rx++) {
      const color = getPixel(srcCopy, rx, ry);
      const dstX =
        direction === 'cw'
          ? target.x + (target.height - 1 - ry)
          : target.x + ry;
      const dstY =
        direction === 'cw'
          ? target.y + rx
          : target.y + (target.width - 1 - rx);

      if (isWithinBounds(buffer, dstX, dstY)) {
        const r = setPixel(buffer, dstX, dstY, color);
        dirty = mergeDirtyRects(dirty, r);
      }
    }
  }

  return dirty;
}

/**
 * Move (translada) os pixels de uma região por um deslocamento inteiro (dx, dy) (RF-032).
 */
export function translateBufferRegion(
  buffer: PixelBuffer,
  dx: number,
  dy: number,
  region?: DirtyRect | null
): DirtyRect | null {
  const shiftX = Math.round(dx);
  const shiftY = Math.round(dy);
  if (shiftX === 0 && shiftY === 0) return null;

  const target = resolveTargetRegion(buffer, region);
  const srcCopy = createPixelBuffer(target.width, target.height);

  for (let ry = 0; ry < target.height; ry++) {
    for (let rx = 0; rx < target.width; rx++) {
      setPixel(srcCopy, rx, ry, getPixel(buffer, target.x + rx, target.y + ry));
      setPixel(buffer, target.x + rx, target.y + ry, { r: 0, g: 0, b: 0, a: 0 });
    }
  }

  let dirty: DirtyRect | null = target;
  for (let ry = 0; ry < target.height; ry++) {
    for (let rx = 0; rx < target.width; rx++) {
      const color = getPixel(srcCopy, rx, ry);
      if (color.a === 0) continue;
      const dstX = target.x + rx + shiftX;
      const dstY = target.y + ry + shiftY;
      if (isWithinBounds(buffer, dstX, dstY)) {
        const r = setPixel(buffer, dstX, dstY, color);
        dirty = mergeDirtyRects(dirty, r);
      }
    }
  }

  return dirty;
}

/**
 * Aplica contorno automático de 1px (4-conectado ou 8-conectado) ao redor de todos os pixels
 * opacos da camada/seleção usando `outlineColor` (RF-038).
 */
export function applyAutoOutline(
  buffer: PixelBuffer,
  outlineColor: RGBA,
  connectivity: 4 | 8 = 4,
  region?: DirtyRect | null
): DirtyRect | null {
  const target = resolveTargetRegion(buffer, region);
  const snapshot = createPixelBuffer(buffer.width, buffer.height, buffer.data);

  const offsets4: readonly Point2D[] = [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: -1 },
    { x: 0, y: 1 },
  ];
  const offsets8: readonly Point2D[] = [
    ...offsets4,
    { x: -1, y: -1 },
    { x: 1, y: -1 },
    { x: -1, y: 1 },
    { x: 1, y: 1 },
  ];
  const neighbors = connectivity === 8 ? offsets8 : offsets4;

  let dirty: DirtyRect | null = null;

  for (let y = target.y; y < target.y + target.height; y++) {
    for (let x = target.x; x < target.x + target.width; x++) {
      const current = getPixel(snapshot, x, y);
      if (current.a > 0) continue;

      let hasOpaqueNeighbor = false;
      for (const off of neighbors) {
        const nx = x + off.x;
        const ny = y + off.y;
        if (isWithinBounds(snapshot, nx, ny) && getPixel(snapshot, nx, ny).a > 0) {
          hasOpaqueNeighbor = true;
          break;
        }
      }

      if (hasOpaqueNeighbor) {
        const r = setPixel(buffer, x, y, outlineColor);
        dirty = mergeDirtyRects(dirty, r);
      }
    }
  }

  return dirty;
}

/**
 * Calcula o retângulo delimitador de todos os pixels com a mesma cor de `(startX, startY)` (RF-039).
 */
export function selectBoundsByColor(
  buffer: PixelBuffer,
  startX: number,
  startY: number
): DirtyRect | null {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (!isWithinBounds(buffer, sx, sy)) return null;

  const targetColor = getPixel(buffer, sx, sy);
  if (targetColor.a === 0) return null;

  let minX = buffer.width;
  let maxX = -1;
  let minY = buffer.height;
  let maxY = -1;

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      if (rgbaEquals(getPixel(buffer, x, y), targetColor)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}
