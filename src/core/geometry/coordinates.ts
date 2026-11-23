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

export const ZOOM_STEPS = [
  10, 15, 20, 25, 33, 50, 75, 100, 150, 200, 300, 400, 600, 800, 1200, 1600, 2400, 3200, 4800,
  6400,
] as const;

export function zoomToScale(zoomPercent: number): number {
  if (zoomPercent >= 100) {
    return Math.max(1, Math.round(zoomPercent / 100));
  }
  return Math.max(0.05, Number((zoomPercent / 100).toFixed(4)));
}

export function computeAutoFitZoomPercent(
  width: number,
  height: number,
  viewportWidth = 720,
  viewportHeight = 440
): number {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const maxScaleX = viewportWidth / safeW;
  const maxScaleY = viewportHeight / safeH;
  const targetPercent = Math.min(maxScaleX, maxScaleY) * 100;

  let chosen: number = ZOOM_STEPS[0];
  for (const step of ZOOM_STEPS) {
    if (step <= targetPercent && step <= 1600) {
      chosen = step;
    }
  }
  return chosen;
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
  const validScale = scale >= 1 ? Math.round(scale) : Math.max(0.05, scale);
  return {
    left: Math.floor(x) * validScale,
    top: Math.floor(y) * validScale,
    width: Math.max(1, validScale),
    height: Math.max(1, validScale),
  };
}
