import 'dart:math' as math;
import 'pixel_buffer.dart';

enum MobileReplaceScope { cel, frame, document }

class ProToolsEngine {
  static const List<int> allowedExportScales = [1, 2, 4, 8, 16];

  /// Gera os pontos inteiros de Bresenham entre (x0, y0) e (x1, y1).
  static List<math.Point<int>> sampleLinePoints(int x0, int y0, int x1, int y1) {
    final pts = <math.Point<int>>[];
    var cx = x0;
    var cy = y0;
    final dx = (x1 - cx).abs();
    final dy = (y1 - cy).abs();
    final sx = cx < x1 ? 1 : -1;
    final sy = cy < y1 ? 1 : -1;
    var err = dx - dy;

    while (true) {
      pts.add(math.Point<int>(cx, cy));
      if (cx == x1 && cy == y1) break;
      final e2 = err * 2;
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

  /// Remove pixels duplos em "L" (L-corners) de traços livres de 1px (Pixel Perfect).
  static List<math.Point<int>> filterPixelPerfectPath(
    List<math.Point<int>> rawPoints,
  ) {
    if (rawPoints.length <= 2) {
      return List<math.Point<int>>.from(rawPoints);
    }

    final deduped = <math.Point<int>>[];
    for (final pt in rawPoints) {
      if (deduped.isEmpty || deduped.last != pt) {
        deduped.add(pt);
      }
    }
    if (deduped.length <= 2) return deduped;

    final result = <math.Point<int>>[deduped.first];
    var i = 1;
    while (i < deduped.length) {
      final p0 = result.last;
      final p1 = deduped[i];
      final p2 = (i + 1 < deduped.length) ? deduped[i + 1] : null;

      if (p2 != null) {
        final d01 = (p1.x - p0.x).abs() + (p1.y - p0.y).abs();
        final d12 = (p2.x - p1.x).abs() + (p2.y - p1.y).abs();
        final diag02 =
            (p2.x - p0.x).abs() == 1 && (p2.y - p0.y).abs() == 1;
        if (d01 == 1 && d12 == 1 && diag02) {
          result.add(p2);
          i += 2;
          continue;
        }
      }
      result.add(p1);
      i += 1;
    }
    return result;
  }

  /// Substitui todas as ocorrências de [fromColor] por [toColor] no buffer.
  /// Retorna a quantidade de pixels alterados.
  static int replaceColorInBuffer(
    PixelBuffer buffer,
    RGBA fromColor,
    RGBA toColor,
  ) {
    if (fromColor == toColor) return 0;
    var changed = 0;
    for (var y = 0; y < buffer.height; y++) {
      for (var x = 0; x < buffer.width; x++) {
        final c = buffer.getPixel(x, y);
        if (c.r == fromColor.r &&
            c.g == fromColor.g &&
            c.b == fromColor.b &&
            c.a == fromColor.a) {
          buffer.setPixel(x, y, toColor);
          changed++;
        }
      }
    }
    return changed;
  }

  /// Aplica fundo sólido opcional (alpha-over) e escala Nearest-Neighbor (1x..16x)
  /// com pixels 100% nítidos para WhatsApp, Discord e redes sociais.
  static PixelBuffer prepareBufferForScaledExport(
    PixelBuffer source, {
    int scale = 1,
    RGBA? backgroundColor,
  }) {
    final safeScale = scale.clamp(1, 16);
    final out = PixelBuffer(source.width * safeScale, source.height * safeScale);

    for (var sy = 0; sy < source.height; sy++) {
      for (var sx = 0; sx < source.width; sx++) {
        final src = source.getPixel(sx, sy);
        var finalPx = src;

        if (backgroundColor != null) {
          if (src.a == 0) {
            finalPx = RGBA(
              backgroundColor.r,
              backgroundColor.g,
              backgroundColor.b,
              255,
            );
          } else if (src.a < 255) {
            final alpha = src.a / 255.0;
            finalPx = RGBA(
              (src.r * alpha + backgroundColor.r * (1.0 - alpha)).round(),
              (src.g * alpha + backgroundColor.g * (1.0 - alpha)).round(),
              (src.b * alpha + backgroundColor.b * (1.0 - alpha)).round(),
              255,
            );
          } else {
            finalPx = RGBA(src.r, src.g, src.b, 255);
          }
        }

        if (finalPx.a == 0) continue;

        if (safeScale == 1) {
          out.setPixel(sx, sy, finalPx);
        } else {
          final baseX = sx * safeScale;
          final baseY = sy * safeScale;
          for (var dy = 0; dy < safeScale; dy++) {
            for (var dx = 0; dx < safeScale; dx++) {
              out.setPixel(baseX + dx, baseY + dy, finalPx);
            }
          }
        }
      }
    }
    return out;
  }
}
