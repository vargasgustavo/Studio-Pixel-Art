import type { RGBA } from '../types';

export interface PixelBuffer {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

export interface DirtyRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface DirtyPatch {
  readonly rect: DirtyRect;
  readonly before: Uint8ClampedArray;
  readonly after: Uint8ClampedArray;
}

export function validateBufferDimensions(width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error(
      `Dimensões de PixelBuffer inválidas: ${width}x${height}. Devem ser inteiros positivos.`
    );
  }
  if (width > 2048 || height > 2048) {
    throw new Error(
      `Dimensões de PixelBuffer (${width}x${height}) excedem o limite máximo de 2048x2048.`
    );
  }
}

export function createPixelBuffer(
  width: number,
  height: number,
  initialData?: Uint8ClampedArray
): PixelBuffer {
  validateBufferDimensions(width, height);
  const expectedLength = width * height * 4;

  if (initialData) {
    if (initialData.length !== expectedLength) {
      throw new Error(
        `Tamanho de buffer inválido: esperado ${expectedLength} bytes RGBA, recebido ${initialData.length}.`
      );
    }
    return {
      width,
      height,
      data: new Uint8ClampedArray(initialData),
    };
  }

  return {
    width,
    height,
    data: new Uint8ClampedArray(expectedLength),
  };
}

export function clonePixelBuffer(buffer: PixelBuffer): PixelBuffer {
  return {
    width: buffer.width,
    height: buffer.height,
    data: new Uint8ClampedArray(buffer.data),
  };
}

export function isWithinBounds(buffer: PixelBuffer, x: number, y: number): boolean {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 0 &&
    y >= 0 &&
    x < buffer.width &&
    y < buffer.height
  );
}

export function getPixelIndex(width: number, x: number, y: number): number {
  return (y * width + x) * 4;
}

export function getPixel(buffer: PixelBuffer, x: number, y: number): RGBA {
  if (!isWithinBounds(buffer, x, y)) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  const idx = getPixelIndex(buffer.width, x, y);
  return {
    r: buffer.data[idx] ?? 0,
    g: buffer.data[idx + 1] ?? 0,
    b: buffer.data[idx + 2] ?? 0,
    a: buffer.data[idx + 3] ?? 0,
  };
}

export function setPixel(
  buffer: PixelBuffer,
  x: number,
  y: number,
  color: RGBA
): DirtyRect | null {
  if (!isWithinBounds(buffer, x, y)) {
    return null;
  }
  const idx = getPixelIndex(buffer.width, x, y);
  const r = Math.max(0, Math.min(255, Math.round(color.r)));
  const g = Math.max(0, Math.min(255, Math.round(color.g)));
  const b = Math.max(0, Math.min(255, Math.round(color.b)));
  const a = Math.max(0, Math.min(255, Math.round(color.a)));

  if (
    buffer.data[idx] === r &&
    buffer.data[idx + 1] === g &&
    buffer.data[idx + 2] === b &&
    buffer.data[idx + 3] === a
  ) {
    return null;
  }

  buffer.data[idx] = r;
  buffer.data[idx + 1] = g;
  buffer.data[idx + 2] = b;
  buffer.data[idx + 3] = a;

  return { x, y, width: 1, height: 1 };
}

export function mergeDirtyRects(a: DirtyRect | null, b: DirtyRect | null): DirtyRect | null {
  if (!a) return b;
  if (!b) return a;

  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.width, b.x + b.width);
  const maxY = Math.max(a.y + a.height, b.y + b.height);

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function stampBrush(
  buffer: PixelBuffer,
  cx: number,
  cy: number,
  brushSize: number,
  color: RGBA
): DirtyRect | null {
  const size = Math.max(1, Math.min(32, Math.round(brushSize)));
  const startOffset = -Math.floor((size - 1) / 2);
  const endOffset = startOffset + size - 1;

  let dirty: DirtyRect | null = null;
  for (let dy = startOffset; dy <= endOffset; dy++) {
    for (let dx = startOffset; dx <= endOffset; dx++) {
      const rect = setPixel(buffer, cx + dx, cy + dy, color);
      dirty = mergeDirtyRects(dirty, rect);
    }
  }
  return dirty;
}

export function clearPixelBuffer(buffer: PixelBuffer): DirtyRect | null {
  let hasNonZero = false;
  for (let i = 0; i < buffer.data.length; i++) {
    if (buffer.data[i] !== 0) {
      hasNonZero = true;
      break;
    }
  }
  if (!hasNonZero) return null;

  buffer.data.fill(0);
  return {
    x: 0,
    y: 0,
    width: buffer.width,
    height: buffer.height,
  };
}

export function clampDirtyRect(buffer: PixelBuffer, rect: DirtyRect): DirtyRect | null {
  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(buffer.width, Math.ceil(rect.x + rect.width));
  const y1 = Math.min(buffer.height, Math.ceil(rect.y + rect.height));

  if (x1 <= x0 || y1 <= y0) return null;
  return {
    x: x0,
    y: y0,
    width: x1 - x0,
    height: y1 - y0,
  };
}

export function extractSubBuffer(buffer: PixelBuffer, rect: DirtyRect): Uint8ClampedArray {
  const clamped = clampDirtyRect(buffer, rect);
  if (!clamped) {
    return new Uint8ClampedArray(0);
  }

  const out = new Uint8ClampedArray(clamped.width * clamped.height * 4);
  const rowBytes = clamped.width * 4;

  for (let row = 0; row < clamped.height; row++) {
    const srcStart = getPixelIndex(buffer.width, clamped.x, clamped.y + row);
    const dstStart = row * rowBytes;
    out.set(buffer.data.subarray(srcStart, srcStart + rowBytes), dstStart);
  }

  return out;
}

export function applySubBuffer(
  buffer: PixelBuffer,
  rect: DirtyRect,
  subData: Uint8ClampedArray
): DirtyRect | null {
  const clamped = clampDirtyRect(buffer, rect);
  if (!clamped) return null;

  const expectedLength = clamped.width * clamped.height * 4;
  if (subData.length !== expectedLength) {
    throw new Error(
      `SubBuffer incompatível com a região (${clamped.width}x${clamped.height}): esperado ${expectedLength}, recebido ${subData.length}.`
    );
  }

  const rowBytes = clamped.width * 4;
  for (let row = 0; row < clamped.height; row++) {
    const dstStart = getPixelIndex(buffer.width, clamped.x, clamped.y + row);
    const srcStart = row * rowBytes;
    buffer.data.set(subData.subarray(srcStart, srcStart + rowBytes), dstStart);
  }

  return clamped;
}
