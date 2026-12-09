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

export type SymmetryMode =
  | 'none'
  | 'horizontal'
  | 'vertical'
  | 'both'
  | 'radial4'
  | 'radial8';

/**
 * Calcula todos os pontos espelhados/rotacionados segundo o modo de simetria ativo
 * (Horizontal, Vertical, 4x Espelho, Radial 4x e Mandala Radial 8x).
 */
export function computeSymmetryPoints(
  x: number,
  y: number,
  width: number,
  height: number,
  mode: SymmetryMode,
  axisX?: number | null,
  axisY?: number | null
): Point2D[] {
  const px = Math.floor(x);
  const py = Math.floor(y);
  const cx = typeof axisX === 'number' && Number.isFinite(axisX) ? axisX : (width - 1) / 2;
  const cy = typeof axisY === 'number' && Number.isFinite(axisY) ? axisY : (height - 1) / 2;
  const mirrorX = Math.round(2 * cx - px);
  const mirrorY = Math.round(2 * cy - py);

  const candidates: Point2D[] = [{ x: px, y: py }];
  if (mode === 'horizontal' || mode === 'both') {
    if (mirrorX >= 0 && mirrorX < width) {
      candidates.push({ x: mirrorX, y: py });
    }
  }
  if (mode === 'vertical' || mode === 'both') {
    if (mirrorY >= 0 && mirrorY < height) {
      candidates.push({ x: px, y: mirrorY });
    }
  }
  if (mode === 'both') {
    if (mirrorX >= 0 && mirrorX < width && mirrorY >= 0 && mirrorY < height) {
      candidates.push({ x: mirrorX, y: mirrorY });
    }
  }

  if (mode === 'radial4' || mode === 'radial8') {
    const dx = px - cx;
    const dy = py - cy;

    // 4 rotações (0°, 90°, 180°, 270°)
    const rots: [number, number][] = [
      [dx, dy],
      [-dy, dx],
      [-dx, -dy],
      [dy, -dx],
    ];
    for (const [rx, ry] of rots) {
      const tx = Math.round(cx + rx);
      const ty = Math.round(cy + ry);
      if (tx >= 0 && tx < width && ty >= 0 && ty < height) {
        candidates.push({ x: tx, y: ty });
      }
      if (mode === 'radial8') {
        // Reflexão diagonal/espelhada de cada quadrante -> 8 eixos (Mandala)
        const mx = Math.round(cx - rx);
        const my = Math.round(cy + ry);
        if (mx >= 0 && mx < width && my >= 0 && my < height) {
          candidates.push({ x: mx, y: my });
        }
      }
    }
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

/**
 * Varinha Mágica (Magic Wand): seleciona via BFS 4-conectado apenas a região contígua
 * de mesma cor conectada ao pixel clicado `(startX, startY)`.
 */
export function selectMagicWandConnected(
  buffer: PixelBuffer,
  startX: number,
  startY: number,
  tolerance = 0
): DirtyRect | null {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (!isWithinBounds(buffer, sx, sy)) return null;

  const targetColor = getPixel(buffer, sx, sy);
  if (targetColor.a === 0) return null;

  const safeTol = Math.max(0, Math.min(128, Math.round(tolerance)));
  const matchesColor = (c: RGBA): boolean => {
    if (safeTol === 0) return rgbaEquals(c, targetColor);
    if (c.a === 0) return false;
    return (
      Math.abs(c.r - targetColor.r) <= safeTol &&
      Math.abs(c.g - targetColor.g) <= safeTol &&
      Math.abs(c.b - targetColor.b) <= safeTol &&
      Math.abs(c.a - targetColor.a) <= safeTol
    );
  };

  const visited = new Uint8Array(buffer.width * buffer.height);
  const queue: number[] = [sy * buffer.width + sx];
  visited[sy * buffer.width + sx] = 1;

  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++]!;
    const cx = idx % buffer.width;
    const cy = Math.floor(idx / buffer.width);

    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;

    const neighbors = [
      [cx - 1, cy],
      [cx + 1, cy],
      [cx, cy - 1],
      [cx, cy + 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx === undefined || ny === undefined) continue;
      if (nx < 0 || ny < 0 || nx >= buffer.width || ny >= buffer.height) continue;
      const nIdx = ny * buffer.width + nx;
      if (visited[nIdx]) continue;
      if (!matchesColor(getPixel(buffer, nx, ny))) continue;
      visited[nIdx] = 1;
      queue.push(nIdx);
    }
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}
