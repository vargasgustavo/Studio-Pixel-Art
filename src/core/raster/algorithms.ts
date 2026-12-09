import { rgbaEquals } from '../palettes/defaultPalettes';
import type { Point2D, RGBA } from '../types';
import {
  getPixel,
  getPixelIndex,
  isWithinBounds,
  mergeDirtyRects,
  setPixel,
  stampBrush,
  type DirtyRect,
  type PixelBuffer,
} from './pixelBuffer';

/**
 * Gera a sequência exata de coordenadas inteiras de uma linha reta pelo algoritmo de Bresenham.
 * Funciona em todos os 8 octantes e também para pontos singulares (x0 === x1 && y0 === y1).
 */
export function plotBresenhamLinePoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): Point2D[] {
  let cx = Math.floor(x0);
  let cy = Math.floor(y0);
  const tx = Math.floor(x1);
  const ty = Math.floor(y1);

  const points: Point2D[] = [];
  const dx = Math.abs(tx - cx);
  const sx = cx < tx ? 1 : -1;
  const dy = -Math.abs(ty - cy);
  const sy = cy < ty ? 1 : -1;
  let err = dx + dy;

  for (;;) {
    points.push({ x: cx, y: cy });
    if (cx === tx && cy === ty) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      cx += sx;
    }
    if (e2 <= dx) {
      err += dx;
      cy += sy;
    }
  }

  return points;
}

/**
 * Desenha uma linha de Bresenham (ou segmento contínuo de lápis/borracha) no PixelBuffer.
 */
export function drawBresenhamLine(
  buffer: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: RGBA,
  brushSize = 1
): DirtyRect | null {
  const points = plotBresenhamLinePoints(x0, y0, x1, y1);
  let dirty: DirtyRect | null = null;

  for (const pt of points) {
    const rect =
      brushSize <= 1
        ? setPixel(buffer, pt.x, pt.y, color)
        : stampBrush(buffer, pt.x, pt.y, brushSize, color);
    dirty = mergeDirtyRects(dirty, rect);
  }

  return dirty;
}

/**
 * Desenha uma Curva Bézier Quadrática pixelada entre (x0, y0) e (x1, y1) com ponto de controle (cx, cy).
 */
export function drawQuadraticBezierCurve(
  buffer: PixelBuffer,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  color: RGBA,
  brushSize = 1
): DirtyRect | null {
  const dist =
    Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy);
  const steps = Math.max(8, Math.min(256, Math.ceil(dist * 2)));
  let dirty: DirtyRect | null = null;
  let prevX = Math.round(x0);
  let prevY = Math.round(y0);

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const px = Math.round(inv * inv * x0 + 2 * inv * t * cx + t * t * x1);
    const py = Math.round(inv * inv * y0 + 2 * inv * t * cy + t * t * y1);
    const segDirty = drawBresenhamLine(buffer, prevX, prevY, px, py, color, brushSize);
    dirty = mergeDirtyRects(dirty, segDirty);
    prevX = px;
    prevY = py;
  }
  return dirty;
}

/**
 * Gera os pontos de um retângulo alinhado aos eixos (contorno ou preenchido).
 */
export function plotRectanglePoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  filled = false
): Point2D[] {
  const minX = Math.min(Math.floor(x0), Math.floor(x1));
  const maxX = Math.max(Math.floor(x0), Math.floor(x1));
  const minY = Math.min(Math.floor(y0), Math.floor(y1));
  const maxY = Math.max(Math.floor(y0), Math.floor(y1));

  const points: Point2D[] = [];

  if (filled) {
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        points.push({ x, y });
      }
    }
    return points;
  }

  for (let x = minX; x <= maxX; x++) {
    points.push({ x, y: minY });
    if (maxY !== minY) {
      points.push({ x, y: maxY });
    }
  }

  for (let y = minY + 1; y < maxY; y++) {
    points.push({ x: minX, y });
    if (maxX !== minX) {
      points.push({ x: maxX, y });
    }
  }

  return points;
}

/**
 * Desenha um retângulo no PixelBuffer.
 */
export function drawRectangle(
  buffer: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: RGBA,
  filled = false,
  brushSize = 1
): DirtyRect | null {
  if (filled) {
    const minX = Math.max(0, Math.min(Math.floor(x0), Math.floor(x1)));
    const maxX = Math.min(buffer.width - 1, Math.max(Math.floor(x0), Math.floor(x1)));
    const minY = Math.max(0, Math.min(Math.floor(y0), Math.floor(y1)));
    const maxY = Math.min(buffer.height - 1, Math.max(Math.floor(y0), Math.floor(y1)));
    if (minX > maxX || minY > maxY) return null;

    let dirty: DirtyRect | null = null;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        dirty = mergeDirtyRects(dirty, setPixel(buffer, x, y, color));
      }
    }
    return dirty;
  }

  const points = plotRectanglePoints(x0, y0, x1, y1, false);
  let dirty: DirtyRect | null = null;

  for (const pt of points) {
    const rect =
      brushSize <= 1
        ? setPixel(buffer, pt.x, pt.y, color)
        : stampBrush(buffer, pt.x, pt.y, brushSize, color);
    dirty = mergeDirtyRects(dirty, rect);
  }

  return dirty;
}

/**
 * Gera os pontos de uma elipse circunscrita na caixa delimitadora (x0, y0) -> (x1, y1)
 * usando aritmética inteira de ponto médio (algoritmo de Zingl/Midpoint), garantindo
 * simetria nos 4 quadrantes para diâmetros pares e ímpares.
 */
export function plotEllipsePoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  filled = false
): Point2D[] {
  let left = Math.min(Math.floor(x0), Math.floor(x1));
  let right = Math.max(Math.floor(x0), Math.floor(x1));
  let top = Math.min(Math.floor(y0), Math.floor(y1));
  let bottom = Math.max(Math.floor(y0), Math.floor(y1));

  const a = Math.abs(right - left);
  const b = Math.abs(bottom - top);
  let b1 = b & 1;

  let dx = 4 * (1 - a) * b * b;
  let dy = 4 * (b1 + 1) * a * a;
  let err = dx + dy + b1 * a * a;
  let e2 = 0;

  top += Math.floor((b + 1) / 2);
  bottom = top - b1;
  const a2 = 8 * a * a;
  b1 = 8 * b * b;

  const seen = new Set<number>();
  const points: Point2D[] = [];

  const addPoint = (x: number, y: number) => {
    const key = (y + 32768) * 131072 + (x + 32768);
    if (!seen.has(key)) {
      seen.add(key);
      points.push({ x, y });
    }
  };

  const addHorizontalSpan = (xStart: number, xEnd: number, y: number) => {
    const s = Math.min(xStart, xEnd);
    const e = Math.max(xStart, xEnd);
    for (let x = s; x <= e; x++) {
      addPoint(x, y);
    }
  };

  do {
    if (filled) {
      addHorizontalSpan(left, right, top);
      addHorizontalSpan(left, right, bottom);
    } else {
      addPoint(right, top);
      addPoint(left, top);
      addPoint(left, bottom);
      addPoint(right, bottom);
    }

    e2 = 2 * err;
    if (e2 <= dy) {
      top++;
      bottom--;
      dy += a2;
      err += dy;
    }
    if (e2 >= dx || 2 * err > dy) {
      left++;
      right--;
      dx += b1;
      err += dx;
    }
  } while (left <= right);

  while (top - bottom <= b) {
    if (filled) {
      addHorizontalSpan(left - 1, right + 1, top);
      addHorizontalSpan(left - 1, right + 1, bottom);
    } else {
      addPoint(left - 1, top);
      addPoint(right + 1, top);
      addPoint(left - 1, bottom);
      addPoint(right + 1, bottom);
    }
    top++;
    bottom--;
  }

  return points;
}

/**
 * Desenha uma elipse rasterizada (contorno ou preenchida) no PixelBuffer.
 */
export function drawEllipse(
  buffer: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: RGBA,
  filled = false,
  brushSize = 1
): DirtyRect | null {
  if (filled) {
    let left = Math.min(Math.floor(x0), Math.floor(x1));
    let right = Math.max(Math.floor(x0), Math.floor(x1));
    let top = Math.min(Math.floor(y0), Math.floor(y1));
    let bottom = Math.max(Math.floor(y0), Math.floor(y1));

    const a = Math.abs(right - left);
    const b = Math.abs(bottom - top);
    let b1 = b & 1;

    let dx = 4 * (1 - a) * b * b;
    let dy = 4 * (b1 + 1) * a * a;
    let err = dx + dy + b1 * a * a;
    let e2 = 0;

    top += Math.floor((b + 1) / 2);
    bottom = top - b1;
    const a2 = 8 * a * a;
    b1 = 8 * b * b;

    let dirty: DirtyRect | null = null;
    const fillSpan = (xs: number, xe: number, y: number) => {
      if (y < 0 || y >= buffer.height) return;
      const minSpanX = Math.max(0, Math.min(xs, xe));
      const maxSpanX = Math.min(buffer.width - 1, Math.max(xs, xe));
      for (let x = minSpanX; x <= maxSpanX; x++) {
        dirty = mergeDirtyRects(dirty, setPixel(buffer, x, y, color));
      }
    };

    do {
      fillSpan(left, right, top);
      fillSpan(left, right, bottom);

      e2 = 2 * err;
      if (e2 <= dy) {
        top++;
        bottom--;
        dy += a2;
        err += dy;
      }
      if (e2 >= dx || 2 * err > dy) {
        left++;
        right--;
        dx += b1;
        err += dx;
      }
    } while (left <= right);

    while (top - bottom <= b) {
      fillSpan(left - 1, right + 1, top);
      fillSpan(left - 1, right + 1, bottom);
      top++;
      bottom--;
    }

    return dirty;
  }

  const points = plotEllipsePoints(x0, y0, x1, y1, false);
  let dirty: DirtyRect | null = null;

  for (const pt of points) {
    const rect =
      brushSize <= 1
        ? setPixel(buffer, pt.x, pt.y, color)
        : stampBrush(buffer, pt.x, pt.y, brushSize, color);
    dirty = mergeDirtyRects(dirty, rect);
  }

  return dirty;
}

/**
 * Preenche iterativamente (4-conectado) uma região contígua de mesma cor.
 * Utiliza fila em Int32Array e bitmap de visitados em Uint8Array — ZERO recursão,
 * impossibilitando estouro de pilha mesmo em canvases de 512x512 ou 2048x2048.
 */
export function floodFillIterative(
  buffer: PixelBuffer,
  startX: number,
  startY: number,
  fillColor: RGBA,
  tolerance = 0
): DirtyRect | null {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);

  if (!isWithinBounds(buffer, sx, sy)) {
    return null;
  }

  const targetColor = getPixel(buffer, sx, sy);
  const normalizedFill: RGBA = {
    r: Math.max(0, Math.min(255, Math.round(fillColor.r))),
    g: Math.max(0, Math.min(255, Math.round(fillColor.g))),
    b: Math.max(0, Math.min(255, Math.round(fillColor.b))),
    a: Math.max(0, Math.min(255, Math.round(fillColor.a))),
  };

  if (rgbaEquals(targetColor, normalizedFill)) {
    return null;
  }

  const safeTol = Math.max(0, Math.min(128, Math.round(tolerance)));
  const width = buffer.width;
  const height = buffer.height;
  const totalPixels = width * height;
  const data = buffer.data;

  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const startLinearIdx = sy * width + sx;
  visited[startLinearIdx] = 1;
  queue[tail++] = startLinearIdx;

  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;

  const matchesTarget = (linearIdx: number): boolean => {
    const byteIdx = linearIdx * 4;
    if (safeTol === 0) {
      return (
        data[byteIdx] === targetColor.r &&
        data[byteIdx + 1] === targetColor.g &&
        data[byteIdx + 2] === targetColor.b &&
        data[byteIdx + 3] === targetColor.a
      );
    }
    if (targetColor.a === 0) {
      return data[byteIdx + 3] === 0;
    }
    if (data[byteIdx + 3] === 0) return false;
    return (
      Math.abs(data[byteIdx]! - targetColor.r) <= safeTol &&
      Math.abs(data[byteIdx + 1]! - targetColor.g) <= safeTol &&
      Math.abs(data[byteIdx + 2]! - targetColor.b) <= safeTol &&
      Math.abs(data[byteIdx + 3]! - targetColor.a) <= safeTol
    );
  };

  while (head < tail) {
    const current = queue[head++]!;
    const cx = current % width;
    const cy = (current - cx) / width;

    const byteIdx = getPixelIndex(width, cx, cy);
    data[byteIdx] = normalizedFill.r;
    data[byteIdx + 1] = normalizedFill.g;
    data[byteIdx + 2] = normalizedFill.b;
    data[byteIdx + 3] = normalizedFill.a;

    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;

    // Vizinho Esquerdo
    if (cx > 0) {
      const leftIdx = current - 1;
      if (visited[leftIdx] === 0 && matchesTarget(leftIdx)) {
        visited[leftIdx] = 1;
        queue[tail++] = leftIdx;
      }
    }
    // Vizinho Direito
    if (cx + 1 < width) {
      const rightIdx = current + 1;
      if (visited[rightIdx] === 0 && matchesTarget(rightIdx)) {
        visited[rightIdx] = 1;
        queue[tail++] = rightIdx;
      }
    }
    // Vizinho Superior
    if (cy > 0) {
      const upIdx = current - width;
      if (visited[upIdx] === 0 && matchesTarget(upIdx)) {
        visited[upIdx] = 1;
        queue[tail++] = upIdx;
      }
    }
    // Vizinho Inferior
    if (cy + 1 < height) {
      const downIdx = current + width;
      if (visited[downIdx] === 0 && matchesTarget(downIdx)) {
        visited[downIdx] = 1;
        queue[tail++] = downIdx;
      }
    }
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}
