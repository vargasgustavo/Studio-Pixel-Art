import {
  createPixelBuffer,
  getPixel,
  setPixel,
  type PixelBuffer,
} from './pixelBuffer';
import type { Point2D, RGBA } from '../types';

export const ALLOWED_EXPORT_SCALES = [1, 2, 4, 8, 16] as const;
export type ExportScaleFactor = (typeof ALLOWED_EXPORT_SCALES)[number];

/**
 * Gera todos os pontos inteiros de Bresenham entre (x0, y0) e (x1, y1).
 */
export function sampleLinePoints(x0: number, y0: number, x1: number, y1: number): Point2D[] {
  const pts: Point2D[] = [];
  let cx = Math.floor(x0);
  let cy = Math.floor(y0);
  const tx = Math.floor(x1);
  const ty = Math.floor(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;

  while (true) {
    pts.push({ x: cx, y: cy });
    if (cx === tx && cy === ty) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return pts;
}

/**
 * Remove automaticamente "pixels duplos em L" (L-corners) de um traço livre de 1px,
 * mantendo curvas e diagonais limpas no estilo clássico Pixel Perfect (Aseprite).
 */
export function filterPixelPerfectPath(rawPoints: readonly Point2D[]): Point2D[] {
  if (rawPoints.length <= 2) {
    return rawPoints.map((p) => ({ x: p.x, y: p.y }));
  }

  // Remove duplicatas consecutivas
  const deduped: Point2D[] = [];
  for (const pt of rawPoints) {
    const prev = deduped[deduped.length - 1];
    if (!prev || prev.x !== pt.x || prev.y !== pt.y) {
      deduped.push({ x: pt.x, y: pt.y });
    }
  }

  if (deduped.length <= 2) return deduped;

  const result: Point2D[] = [deduped[0]!];
  let i = 1;
  while (i < deduped.length) {
    const p0 = result[result.length - 1]!;
    const p1 = deduped[i]!;
    const p2 = i + 1 < deduped.length ? deduped[i + 1]! : null;

    if (p2) {
      const d01 = Math.abs(p1.x - p0.x) + Math.abs(p1.y - p0.y);
      const d12 = Math.abs(p2.x - p1.x) + Math.abs(p2.y - p1.y);
      const diag02 = Math.abs(p2.x - p0.x) === 1 && Math.abs(p2.y - p0.y) === 1;

      if (d01 === 1 && d12 === 1 && diag02) {
        // p1 é um canto "L" redundante entre p0 e p2 -> pula p1 e avança para p2
        result.push(p2);
        i += 2;
        continue;
      }
    }

    result.push(p1);
    i += 1;
  }

  return result;
}

/**
 * Aplica fundo sólido opcional (alpha-over) e escala Nearest-Neighbor (1x..16x)
 * garantindo pixels 100% nítidos para PNG/GIF em WhatsApp, Discord e redes sociais.
 */
export function prepareBufferForScaledExport(
  source: PixelBuffer,
  scale: number = 1,
  backgroundColor?: RGBA | null
): PixelBuffer {
  const safeScale = Math.max(1, Math.min(16, Math.round(scale)));
  const outW = source.width * safeScale;
  const outH = source.height * safeScale;
  const out = createPixelBuffer(outW, outH);

  for (let sy = 0; sy < source.height; sy++) {
    for (let sx = 0; sx < source.width; sx++) {
      const src = getPixel(source, sx, sy);
      let finalPx: RGBA = src;

      if (backgroundColor) {
        if (src.a === 0) {
          finalPx = { r: backgroundColor.r, g: backgroundColor.g, b: backgroundColor.b, a: 255 };
        } else if (src.a < 255) {
          const alpha = src.a / 255;
          finalPx = {
            r: Math.round(src.r * alpha + backgroundColor.r * (1 - alpha)),
            g: Math.round(src.g * alpha + backgroundColor.g * (1 - alpha)),
            b: Math.round(src.b * alpha + backgroundColor.b * (1 - alpha)),
            a: 255,
          };
        } else {
          finalPx = { r: src.r, g: src.g, b: src.b, a: 255 };
        }
      }

      if (finalPx.a === 0) continue;

      if (safeScale === 1) {
        setPixel(out, sx, sy, finalPx);
      } else {
        const baseY = sy * safeScale;
        const baseX = sx * safeScale;
        for (let dy = 0; dy < safeScale; dy++) {
          for (let dx = 0; dx < safeScale; dx++) {
            setPixel(out, baseX + dx, baseY + dy, finalPx);
          }
        }
      }
    }
  }

  return out;
}
