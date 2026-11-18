import type { Point2D } from '../types';

export interface ScreenToPixelParams {
  clientX: number;
  clientY: number;
  canvasLeft: number;
  canvasTop: number;
  canvasDisplayWidth: number;
  canvasDisplayHeight: number;
  spriteWidth: number;
  spriteHeight: number;
}

export interface ScreenToPixelResult {
  point: Point2D;
  clampedPoint: Point2D;
  inBounds: boolean;
}

export function zoomToScale(zoomPercent: number): number {
  return Math.max(1, Math.round(zoomPercent / 100));
}

export function clampPointToCanvas(point: Point2D, width: number, height: number): Point2D {
  return {
    x: Math.max(0, Math.min(width - 1, Math.floor(point.x))),
    y: Math.max(0, Math.min(height - 1, Math.floor(point.y))),
  };
}

export function screenToPixel(params: ScreenToPixelParams): ScreenToPixelResult | null {
  const {
    clientX,
    clientY,
    canvasLeft,
    canvasTop,
    canvasDisplayWidth,
    canvasDisplayHeight,
    spriteWidth,
    spriteHeight,
  } = params;

  if (
    canvasDisplayWidth <= 0 ||
    canvasDisplayHeight <= 0 ||
    spriteWidth <= 0 ||
    spriteHeight <= 0
  ) {
    return null;
  }

  const relX = clientX - canvasLeft;
  const relY = clientY - canvasTop;

  const rawX = Math.floor((relX / canvasDisplayWidth) * spriteWidth);
  const rawY = Math.floor((relY / canvasDisplayHeight) * spriteHeight);

  const inBounds = rawX >= 0 && rawY >= 0 && rawX < spriteWidth && rawY < spriteHeight;
  const point: Point2D = { x: rawX, y: rawY };
  const clampedPoint = clampPointToCanvas(point, spriteWidth, spriteHeight);

  return {
    point,
    clampedPoint,
    inBounds,
  };
}

export function pixelToScreenRect(
  x: number,
  y: number,
  scale: number
): { left: number; top: number; width: number; height: number } {
  const validScale = Math.max(1, Math.round(scale));
  return {
    left: Math.floor(x) * validScale,
    top: Math.floor(y) * validScale,
    width: validScale,
    height: validScale,
  };
}
