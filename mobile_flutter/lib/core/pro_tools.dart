import 'dart:math' as math;
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'pixel_buffer.dart';

enum MobileReplaceScope { cel, frame, document }

enum MobileBrushInkMode {
  normal,
  shadeLighten,
  shadeDarken,
  dither50,
  dither25,
  dither75,
  spray,
  liveOutline,
  colorEraser,
}

enum MobileGradientMode { linear, radial }

enum MobileTweenPreset { float, bounce, pulse, spinShimmer, smoke }

enum MobilePreviewBackdrop { checker, day, night, dungeon }

class ProToolsEngine {
  static const List<int> allowedExportScales = [1, 2, 4, 8, 16];

  static const List<List<int>> _bayer4x4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  static double _luma(RGBA c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;

  /// Pincel de Luz & Sombra por Rampa (Shading Brush com Hue-Shifting).
  static RGBA computeShadedColor(
    RGBA pixel, {
    required bool lighten,
    List<RGBA> palette = const [],
    bool usePaletteRamp = true,
  }) {
    if (pixel.a == 0) return pixel;
    final srcLuma = _luma(pixel);

    if (usePaletteRamp && palette.length >= 2) {
      RGBA? best;
      double bestScore = double.infinity;
      for (final cand in palette) {
        if (cand.a == 0) continue;
        final cLuma = _luma(cand);
        final deltaLuma = lighten ? cLuma - srcLuma : srcLuma - cLuma;
        if (deltaLuma < 10 || deltaLuma > 95) continue;
        final dr = (cand.r - pixel.r).toDouble();
        final dg = (cand.g - pixel.g).toDouble();
        final db = (cand.b - pixel.b).toDouble();
        final dist = math.sqrt(dr * dr + dg * dg + db * db);
        if (dist < 130 && dist < bestScore) {
          bestScore = dist;
          best = RGBA(cand.r, cand.g, cand.b, pixel.a);
        }
      }
      if (best != null) return best;
    }

    final hsv = HSVColor.fromColor(pixel.toColor());
    if (lighten) {
      const targetH = 60.0;
      final diff = ((targetH - hsv.hue + 540.0) % 360.0) - 180.0;
      final nextH = (hsv.hue + (diff * 0.22).clamp(-10.0, 10.0) + 360.0) % 360.0;
      final c = HSVColor.fromAHSV(
        1.0,
        nextH,
        (hsv.saturation - 0.05).clamp(0.04, 1.0),
        (hsv.value + 0.14).clamp(0.05, 1.0),
      ).toColor();
      return RGBA((c.r * 255).round(), (c.g * 255).round(), (c.b * 255).round(), pixel.a);
    } else {
      const targetH = 250.0;
      final diff = ((targetH - hsv.hue + 540.0) % 360.0) - 180.0;
      final nextH = (hsv.hue + (diff * 0.22).clamp(-10.0, 10.0) + 360.0) % 360.0;
      final c = HSVColor.fromAHSV(
        1.0,
        nextH,
        (hsv.saturation + 0.06).clamp(0.0, 1.0),
        (hsv.value - 0.14).clamp(0.05, 1.0),
      ).toColor();
      return RGBA((c.r * 255).round(), (c.g * 255).round(), (c.b * 255).round(), pixel.a);
    }
  }

  /// Decide se o pixel (x, y) recebe Cor Primária (true) ou Secundária (false) no Dithering.
  static bool shouldPaintDitherPixel(int x, int y, MobileBrushInkMode mode) {
    final ix = ((x % 4) + 4) % 4;
    final iy = ((y % 4) + 4) % 4;
    if (mode == MobileBrushInkMode.dither50) {
      return ((ix + iy) & 1) == 0;
    }
    final threshold = _bayer4x4[iy][ix];
    if (mode == MobileBrushInkMode.dither25) return threshold < 4;
    return threshold < 12;
  }

  /// Carimba um Pincel Customizado (Custom Brush) centralizado em (centerX, centerY).
  static DirtyRect? stampCustomBrush(
    PixelBuffer dest,
    PixelBuffer brush,
    int centerX,
    int centerY,
  ) {
    final startX = centerX - (brush.width ~/ 2);
    final startY = centerY - (brush.height ~/ 2);
    DirtyRect? dirty;
    for (int by = 0; by < brush.height; by++) {
      final dy = startY + by;
      for (int bx = 0; bx < brush.width; bx++) {
        final dx = startX + bx;
        if (!dest.isWithinBounds(dx, dy)) continue;
        final px = brush.getPixel(bx, by);
        if (px.a == 0) continue;
        dirty = DirtyRect.merge(dirty, dest.setPixel(dx, dy, px));
      }
    }
    return dirty;
  }

  /// Carimba a referência em escala e posição livres (Modo Carimbo Livre / Stamp & Fit).
  static DirtyRect? blitReferenceStampedOntoTarget(
    PixelBuffer source,
    PixelBuffer dest, {
    int scalePercent = 100,
    int offsetXPercent = 50,
    int offsetYPercent = 50,
    required bool merge,
  }) {
    final scalePct = scalePercent.clamp(20, 100);
    final offXPct = offsetXPercent.clamp(0, 100);
    final offYPct = offsetYPercent.clamp(0, 100);

    final targetW = math.max(1, ((dest.width * scalePct) / 100.0).round());
    final targetH = math.max(1, ((dest.height * scalePct) / 100.0).round());
    final startX = (((dest.width - targetW) * offXPct) / 100.0).round();
    final startY = (((dest.height - targetH) * offYPct) / 100.0).round();

    if (!merge) {
      dest.clear();
    }

    DirtyRect? dirty;
    for (int y = 0; y < targetH; y++) {
      final dy = startY + y;
      final sy = math.min(source.height - 1, (y * source.height) ~/ targetH);
      for (int x = 0; x < targetW; x++) {
        final dx = startX + x;
        if (!dest.isWithinBounds(dx, dy)) continue;
        final sx = math.min(source.width - 1, (x * source.width) ~/ targetW);
        final px = source.getPixel(sx, sy);
        if (!merge || px.a > 0) {
          dirty = DirtyRect.merge(dirty, dest.setPixel(dx, dy, px));
        }
      }
    }
    return dirty;
  }

  /// Fatia uma folha Spritesheet em frames individuais (cols × rows).
  static List<PixelBuffer> sliceSpritesheetToFrames(
    PixelBuffer sheet,
    int cols,
    int rows,
  ) {
    final safeCols = cols.clamp(1, 64);
    final safeRows = rows.clamp(1, 64);
    final frameW = math.max(1, sheet.width ~/ safeCols);
    final frameH = math.max(1, sheet.height ~/ safeRows);

    final frames = <PixelBuffer>[];
    for (int r = 0; r < safeRows; r++) {
      for (int c = 0; c < safeCols; c++) {
        final buf = PixelBuffer(frameW, frameH);
        for (int y = 0; y < frameH; y++) {
          for (int x = 0; x < frameW; x++) {
            final px = sheet.getPixel(c * frameW + x, r * frameH + y);
            if (px.a > 0) buf.setPixel(x, y, px);
          }
        }
        frames.add(buf);
      }
    }
    return frames;
  }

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

  /// Verifica se (x, y) pertence à seleção ativa (suportando Inverter Seleção).
  static bool isPointInSelection(
    int x,
    int y, {
    DirtyRect? selectionRect,
    bool selectionInverted = false,
  }) {
    if (selectionRect == null) return true;
    final inside = x >= selectionRect.x &&
        x < selectionRect.x + selectionRect.width &&
        y >= selectionRect.y &&
        y < selectionRect.y + selectionRect.height;
    return selectionInverted ? !inside : inside;
  }

  /// Aplica Alpha Lock (Trava de Transparência) usando o snapshot anterior.
  static void applyAlphaLockMask(Uint8List beforeBytes, PixelBuffer target) {
    final len = math.min(beforeBytes.length, target.data.length);
    for (int i = 0; i < len; i += 4) {
      if (beforeBytes[i + 3] == 0) {
        target.data[i] = 0;
        target.data[i + 1] = 0;
        target.data[i + 2] = 0;
        target.data[i + 3] = 0;
      }
    }
  }

  /// Gradiente Pixel Art (Linear ou Radial) com Bayer 4×4 Dither ou transição suave.
  static DirtyRect? drawPixelGradient(
    PixelBuffer buffer,
    int x0,
    int y0,
    int x1,
    int y1,
    RGBA startColor,
    RGBA endColor, {
    required MobileGradientMode mode,
    required bool dither,
    DirtyRect? selectionRect,
    bool selectionInverted = false,
    PixelBuffer? alphaLockSource,
  }) {
    final dx = (x1 - x0).toDouble();
    final dy = (y1 - y0).toDouble();
    final distSq = dx * dx + dy * dy;
    final radius = math.max(1.0, math.sqrt(distSq));
    DirtyRect? dirty;

    for (int y = 0; y < buffer.height; y++) {
      for (int x = 0; x < buffer.width; x++) {
        if (!isPointInSelection(x, y,
            selectionRect: selectionRect,
            selectionInverted: selectionInverted)) {
          continue;
        }
        if (alphaLockSource != null && alphaLockSource.getPixel(x, y).a == 0) {
          continue;
        }
        double t = mode == MobileGradientMode.radial
            ? math.sqrt((x - x0) * (x - x0) + (y - y0) * (y - y0)) / radius
            : (distSq > 0 ? ((x - x0) * dx + (y - y0) * dy) / distSq : 0.0);
        t = t.clamp(0.0, 1.0);

        RGBA color;
        if (dither) {
          final threshold = (_bayer4x4[y & 3][x & 3] + 0.5) / 16.0;
          color = t >= threshold ? endColor : startColor;
        } else {
          color = RGBA(
            (startColor.r + (endColor.r - startColor.r) * t).round(),
            (startColor.g + (endColor.g - startColor.g) * t).round(),
            (startColor.b + (endColor.b - startColor.b) * t).round(),
            (startColor.a + (endColor.a - startColor.a) * t).round(),
          );
        }
        dirty = DirtyRect.merge(dirty, buffer.setPixel(x, y, color));
      }
    }
    return dirty;
  }

  /// Ajuste de Matiz, Saturação e Brilho (HSL/HSV) para Skins & Palette Swaps.
  static int adjustBufferHsl(
    PixelBuffer buffer, {
    required double hueShiftDeg,
    required double satDelta,
    required double lightDelta,
    DirtyRect? selectionRect,
    bool selectionInverted = false,
  }) {
    int changed = 0;
    for (int y = 0; y < buffer.height; y++) {
      for (int x = 0; x < buffer.width; x++) {
        if (!isPointInSelection(x, y,
            selectionRect: selectionRect,
            selectionInverted: selectionInverted)) {
          continue;
        }
        final px = buffer.getPixel(x, y);
        if (px.a == 0) continue;
        final hsv = HSVColor.fromColor(px.toColor());
        final nextH = (hsv.hue + hueShiftDeg + 720.0) % 360.0;
        final nextS = (hsv.saturation + satDelta / 100.0).clamp(0.0, 1.0);
        final nextV = (hsv.value + lightDelta / 100.0).clamp(0.0, 1.0);
        final c = HSVColor.fromAHSV(1.0, nextH, nextS, nextV).toColor();
        final next = RGBA(
          (c.r * 255).round(),
          (c.g * 255).round(),
          (c.b * 255).round(),
          px.a,
        );
        if (buffer.setPixel(x, y, next) != null) {
          changed++;
        }
      }
    }
    return changed;
  }

  /// Gerador Automático de Rampas Hue-Shifting (5 ou 7 tons).
  static List<RGBA> generateHueShiftedRamp(RGBA baseColor, {int steps = 5}) {
    final safeSteps = steps >= 7 ? 7 : 5;
    final hsv = HSVColor.fromColor(baseColor.toColor());
    final mid = safeSteps ~/ 2;
    final ramp = <RGBA>[];

    for (int i = 0; i < safeSteps; i++) {
      final offset = i - mid;
      if (offset == 0) {
        ramp.add(RGBA(baseColor.r, baseColor.g, baseColor.b, 255));
        continue;
      }
      final factor = offset.abs() / mid;
      if (offset < 0) {
        final diff = ((250.0 - hsv.hue + 540.0) % 360.0) - 180.0;
        final h = (hsv.hue + (diff * 0.35 * factor).clamp(-28.0, 28.0) + 360.0) % 360.0;
        final s = (hsv.saturation + 0.14 * factor).clamp(0.0, 1.0);
        final v = (hsv.value * (1.0 - 0.62 * factor)).clamp(0.08, 1.0);
        final c = HSVColor.fromAHSV(1.0, h, s, v).toColor();
        ramp.add(RGBA((c.r * 255).round(), (c.g * 255).round(), (c.b * 255).round(), 255));
      } else {
        final diff = ((55.0 - hsv.hue + 540.0) % 360.0) - 180.0;
        final h = (hsv.hue + (diff * 0.35 * factor).clamp(-28.0, 28.0) + 360.0) % 360.0;
        final s = (hsv.saturation * (1.0 - 0.45 * factor)).clamp(0.05, 1.0);
        final v = (hsv.value + (1.0 - hsv.value) * 0.75 * factor).clamp(0.0, 1.0);
        final c = HSVColor.fromAHSV(1.0, h, s, v).toColor();
        ramp.add(RGBA((c.r * 255).round(), (c.g * 255).round(), (c.b * 255).round(), 255));
      }
    }
    return ramp;
  }

  /// Gerador de Tweening & Partículas (Flutuar, Quicar, Pulso, Brilho, Fumaça).
  static List<PixelBuffer> generateTweenFrames(
    PixelBuffer source,
    MobileTweenPreset preset, {
    int frameCount = 6,
  }) {
    final count = frameCount.clamp(2, 16);
    final w = source.width;
    final h = source.height;
    final frames = <PixelBuffer>[];

    for (int f = 0; f < count; f++) {
      final phase = (f / count) * math.pi * 2;
      final out = PixelBuffer(w, h);

      if (preset == MobileTweenPreset.float) {
        final dy = (math.sin(phase) * (h / 12.0).round().clamp(1, 3)).round();
        for (int y = 0; y < h; y++) {
          for (int x = 0; x < w; x++) {
            final px = source.getPixel(x, y);
            if (px.a > 0 && out.isWithinBounds(x, y + dy)) {
              out.setPixel(x, y + dy, px);
            }
          }
        }
      } else if (preset == MobileTweenPreset.bounce) {
        final lift = (math.sin(phase).abs() * (h / 7.0).round().clamp(1, 5)).round();
        for (int y = 0; y < h; y++) {
          for (int x = 0; x < w; x++) {
            final px = source.getPixel(x, y);
            if (px.a > 0 && out.isWithinBounds(x, y - lift)) {
              out.setPixel(x, y - lift, px);
            }
          }
        }
      } else if (preset == MobileTweenPreset.pulse) {
        final boost = math.sin(phase) * 0.22;
        for (int y = 0; y < h; y++) {
          for (int x = 0; x < w; x++) {
            final px = source.getPixel(x, y);
            if (px.a == 0) continue;
            final hsv = HSVColor.fromColor(px.toColor());
            final c = HSVColor.fromAHSV(
              1.0,
              hsv.hue,
              hsv.saturation,
              (hsv.value + boost).clamp(0.05, 1.0),
            ).toColor();
            out.setPixel(
              x,
              y,
              RGBA((c.r * 255).round(), (c.g * 255).round(), (c.b * 255).round(), px.a),
            );
          }
        }
      } else if (preset == MobileTweenPreset.spinShimmer) {
        final bandPos = ((f / count) * (w + h) - 2).round();
        for (int y = 0; y < h; y++) {
          for (int x = 0; x < w; x++) {
            final px = source.getPixel(x, y);
            if (px.a == 0) continue;
            if (((x + y) - bandPos).abs() <= 1) {
              out.setPixel(
                x,
                y,
                RGBA(
                  math.min(255, px.r + 75),
                  math.min(255, px.g + 75),
                  math.min(255, px.b + 65),
                  px.a,
                ),
              );
            } else {
              out.setPixel(x, y, px);
            }
          }
        }
      } else {
        out.data.setAll(0, source.data);
        int topY = h - 1;
        int sumX = 0;
        int cnt = 0;
        for (int y = 0; y < h; y++) {
          for (int x = 0; x < w; x++) {
            if (source.getPixel(x, y).a > 0) {
              if (y < topY) topY = y;
              sumX += x;
              cnt++;
            }
          }
        }
        final originX = cnt > 0 ? (sumX / cnt).round() : w ~/ 2;
        final originY = math.max(1, topY - 1);
        for (int p = 0; p < 3; p++) {
          final life = ((f + p * 2) % count) / count;
          final px = (originX + math.sin(phase + p * 2.1) * 2).round();
          final py = (originY - life * (h ~/ 4).clamp(2, 6)).round();
          final shade = (215 - life * 70).round();
          final alpha = (220 * (1.0 - life * 0.7)).round();
          if (out.isWithinBounds(px, py)) {
            out.setPixel(px, py, RGBA(shade, shade, math.min(255, shade + 12), alpha));
          }
        }
      }

      frames.add(out);
    }
    return frames;
  }

  /// Renderiza a grade do Editor de Mapa de Tiles (Tilemap Painter) para um PixelBuffer único.
  static PixelBuffer renderTilemapGridToBuffer(
    List<PixelBuffer> tiles,
    List<int> grid,
    int cols,
    int rows,
  ) {
    final safeCols = cols.clamp(1, 32);
    final safeRows = rows.clamp(1, 32);
    final tileW = tiles.isNotEmpty ? tiles.first.width : 16;
    final tileH = tiles.isNotEmpty ? tiles.first.height : 16;
    final out = PixelBuffer(safeCols * tileW, safeRows * tileH);

    for (int r = 0; r < safeRows; r++) {
      for (int c = 0; c < safeCols; c++) {
        final idx = r * safeCols + c;
        final tileIdx = idx < grid.length ? grid[idx] : -1;
        if (tileIdx < 0 || tileIdx >= tiles.length) continue;
        final tile = tiles[tileIdx];
        final baseX = c * tileW;
        final baseY = r * tileH;
        for (int y = 0; y < tile.height; y++) {
          for (int x = 0; x < tile.width; x++) {
            final px = tile.getPixel(x, y);
            if (px.a > 0) out.setPixel(baseX + x, baseY + y, px);
          }
        }
      }
    }
    return out;
  }
}
