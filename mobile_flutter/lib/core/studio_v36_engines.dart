import 'dart:math' as math;
import 'dart:typed_data';

import 'pixel_buffer.dart';
import 'png_spritesheet_exporter.dart';
import 'sprite_document.dart';
import 'studio_v33_engines.dart';

// ============================================================================
// 1. CONTORNO AO VIVO (LIVE OUTLINE) & BORRACHA POR COR (COLOR ERASER)
// ============================================================================

enum MobileCustomBrushTransform { rotate90, flipH, flipV, scale2x }

enum MobilePerspectiveGuide { none, onePoint, twoPoint }

enum MobileAmbientVfxPreset { rain, snow, magicDust, waterWave }

enum MobileColorHarmonyMode { complementary, analogous, triadic, pastel, retro }

enum MobileColorBlindnessMode { none, protanopia, deuteranopia, tritanopia }

class MobileSavedCustomStamp {
  final String id;
  final String name;
  final PixelBuffer buffer;

  const MobileSavedCustomStamp({
    required this.id,
    required this.name,
    required this.buffer,
  });
}

class MobileUsedColorEntry {
  final RGBA rgba;
  final String hex;
  final int count;
  final double percent;

  const MobileUsedColorEntry({
    required this.rgba,
    required this.hex,
    required this.count,
    required this.percent,
  });
}

class MobileAmbientVfxFrame {
  final PixelBuffer buffer;
  final int durationMs;
  const MobileAmbientVfxFrame(this.buffer, this.durationMs);
}

class StudioV36Engines {
  static DirtyRect? paintLiveOutlinePoint(
    PixelBuffer buffer,
    int cx,
    int cy,
    int brushSize,
    RGBA fillColor,
    RGBA outlineColor,
  ) {
    final half = brushSize ~/ 2;
    DirtyRect? dirty;
    final painted = <math.Point<int>>[];

    for (int oy = -half; oy < brushSize - half; oy++) {
      for (int ox = -half; ox < brushSize - half; ox++) {
        final dx = cx + ox;
        final dy = cy + oy;
        if (!buffer.isWithinBounds(dx, dy)) continue;
        dirty = DirtyRect.merge(dirty, buffer.setPixel(dx, dy, fillColor));
        painted.add(math.Point<int>(dx, dy));
      }
    }

    const dirs = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
    for (final pt in painted) {
      for (final d in dirs) {
        final nx = pt.x + d[0];
        final ny = pt.y + d[1];
        if (!buffer.isWithinBounds(nx, ny)) continue;
        if (buffer.getPixel(nx, ny).a == 0) {
          dirty = DirtyRect.merge(dirty, buffer.setPixel(nx, ny, outlineColor));
        }
      }
    }
    return dirty;
  }

  static DirtyRect? eraseMatchingColorPoint(
    PixelBuffer buffer,
    int cx,
    int cy,
    int brushSize,
    RGBA targetColor, {
    int tolerance = 0,
  }) {
    final half = brushSize ~/ 2;
    final tol = math.max(0, tolerance);
    DirtyRect? dirty;
    for (int oy = -half; oy < brushSize - half; oy++) {
      for (int ox = -half; ox < brushSize - half; ox++) {
        final dx = cx + ox;
        final dy = cy + oy;
        if (!buffer.isWithinBounds(dx, dy)) continue;
        final cur = buffer.getPixel(dx, dy);
        if (cur.a == 0) continue;
        final dist = (cur.r - targetColor.r).abs() +
            (cur.g - targetColor.g).abs() +
            (cur.b - targetColor.b).abs();
        if (dist <= tol * 3) {
          dirty = DirtyRect.merge(dirty, buffer.setPixel(dx, dy, const RGBA(0, 0, 0, 0)));
        }
      }
    }
    return dirty;
  }

  // ============================================================================
  // 2. TRANSFORMAÇÕES DE CARIMBO
  // ============================================================================

  static PixelBuffer transformCustomBrush(
    PixelBuffer src,
    MobileCustomBrushTransform action,
  ) {
    if (action == MobileCustomBrushTransform.flipH) {
      final out = PixelBuffer(src.width, src.height);
      for (int y = 0; y < src.height; y++) {
        for (int x = 0; x < src.width; x++) {
          out.setPixel(src.width - 1 - x, y, src.getPixel(x, y));
        }
      }
      return out;
    }
    if (action == MobileCustomBrushTransform.flipV) {
      final out = PixelBuffer(src.width, src.height);
      for (int y = 0; y < src.height; y++) {
        for (int x = 0; x < src.width; x++) {
          out.setPixel(x, src.height - 1 - y, src.getPixel(x, y));
        }
      }
      return out;
    }
    if (action == MobileCustomBrushTransform.rotate90) {
      final out = PixelBuffer(src.height, src.width);
      for (int y = 0; y < src.height; y++) {
        for (int x = 0; x < src.width; x++) {
          out.setPixel(src.height - 1 - y, x, src.getPixel(x, y));
        }
      }
      return out;
    }
    if (src.width * 2 > 64 || src.height * 2 > 64) return src.clone();
    final out = PixelBuffer(src.width * 2, src.height * 2);
    for (int y = 0; y < src.height; y++) {
      for (int x = 0; x < src.width; x++) {
        final c = src.getPixel(x, y);
        out.setPixel(x * 2, y * 2, c);
        out.setPixel(x * 2 + 1, y * 2, c);
        out.setPixel(x * 2, y * 2 + 1, c);
        out.setPixel(x * 2 + 1, y * 2 + 1, c);
      }
    }
    return out;
  }

  // ============================================================================
  // 3. INCLINAR (SHEAR) & SQUASH & STRETCH
  // ============================================================================

  static DirtyRect? shearPixelBufferRegion(
    PixelBuffer buffer,
    double shearXPercent,
    double shearYPercent, {
    DirtyRect? region,
  }) {
    final rx = region != null ? math.max(0, region.x) : 0;
    final ry = region != null ? math.max(0, region.y) : 0;
    final rw = region != null ? math.min(buffer.width - rx, region.width) : buffer.width;
    final rh = region != null ? math.min(buffer.height - ry, region.height) : buffer.height;
    if (rw <= 0 || rh <= 0) return null;

    final snap = PixelBuffer(rw, rh);
    for (int y = 0; y < rh; y++) {
      for (int x = 0; x < rw; x++) {
        snap.setPixel(x, y, buffer.getPixel(rx + x, ry + y));
      }
    }
    final kx = (shearXPercent / 100.0).clamp(-1.0, 1.0);
    final ky = (shearYPercent / 100.0).clamp(-1.0, 1.0);
    final cx = (rw - 1) / 2.0;
    final cy = (rh - 1) / 2.0;
    DirtyRect? dirty;
    for (int y = 0; y < rh; y++) {
      for (int x = 0; x < rw; x++) {
        final dy = y - cy;
        final sx = (x - dy * kx).round();
        final dx = sx - cx;
        final sy = (y - dx * ky).round();
        final sampled = snap.isWithinBounds(sx, sy)
            ? snap.getPixel(sx, sy)
            : const RGBA(0, 0, 0, 0);
        dirty = DirtyRect.merge(dirty, buffer.setPixel(rx + x, ry + y, sampled));
      }
    }
    return dirty;
  }

  static DirtyRect? squashStretchPixelBufferRegion(
    PixelBuffer buffer,
    double scaleXPercent,
    double scaleYPercent, {
    DirtyRect? region,
  }) {
    final rx = region != null ? math.max(0, region.x) : 0;
    final ry = region != null ? math.max(0, region.y) : 0;
    final rw = region != null ? math.min(buffer.width - rx, region.width) : buffer.width;
    final rh = region != null ? math.min(buffer.height - ry, region.height) : buffer.height;
    if (rw <= 0 || rh <= 0) return null;

    final fx = (scaleXPercent / 100.0).clamp(0.4, 2.2);
    final fy = (scaleYPercent / 100.0).clamp(0.4, 2.2);
    final snap = PixelBuffer(rw, rh);
    for (int y = 0; y < rh; y++) {
      for (int x = 0; x < rw; x++) {
        snap.setPixel(x, y, buffer.getPixel(rx + x, ry + y));
      }
    }
    final anchorX = (rw - 1) / 2.0;
    final anchorY = (rh - 1).toDouble();
    DirtyRect? dirty;
    for (int y = 0; y < rh; y++) {
      for (int x = 0; x < rw; x++) {
        final sx = (anchorX + (x - anchorX) / fx).round();
        final sy = (anchorY + (y - anchorY) / fy).round();
        final sampled = snap.isWithinBounds(sx, sy)
            ? snap.getPixel(sx, sy)
            : const RGBA(0, 0, 0, 0);
        dirty = DirtyRect.merge(dirty, buffer.setPixel(rx + x, ry + y, sampled));
      }
    }
    return dirty;
  }

  // ============================================================================
  // 5. EFEITOS DE CLIMA & AMBIENTE VFX EM LOOP PERFEITO
  // ============================================================================

  static List<MobileAmbientVfxFrame> generateAmbientVfxFrames(
    int width,
    int height,
    MobileAmbientVfxPreset preset,
    RGBA accentColor, {
    PixelBuffer? sourceBuffer,
    int frameCount = 6,
  }) {
    final count = frameCount.clamp(4, 12);
    final out = <MobileAmbientVfxFrame>[];

    if (preset == MobileAmbientVfxPreset.waterWave && sourceBuffer != null) {
      for (int f = 0; f < count; f++) {
        final phase = (f / count) * math.pi * 2.0;
        final buf = PixelBuffer(width, height);
        for (int y = 0; y < height; y++) {
          final shift = (math.sin(phase + y * 0.55) * 1.35).round();
          for (int x = 0; x < width; x++) {
            final sx = (x - shift + width) % width;
            final px = sourceBuffer.getPixel(sx, y);
            if (px.a > 0) buf.setPixel(x, y, px);
          }
        }
        out.add(MobileAmbientVfxFrame(buf, 110));
      }
      return out;
    }

    final pCount = ((width * height) / 48).round().clamp(6, 48);
    int seed = 0x51a7c3;
    double rand() {
      seed = (seed * 1664525 + 1013904223) & 0x7fffffff;
      return seed / 0x7fffffff;
    }

    final particles = List.generate(
      pCount,
      (_) => (
        x0: (rand() * width).floor(),
        y0: (rand() * height).floor(),
        speed: rand() > 0.45 ? 1 : 2,
        bright: rand() > 0.5,
      ),
    );

    for (int f = 0; f < count; f++) {
      final buf = PixelBuffer(width, height);
      final t = f / count;
      if (preset == MobileAmbientVfxPreset.rain) {
        const dropMain = RGBA(125, 211, 252, 210);
        const dropTail = RGBA(56, 189, 248, 120);
        for (final p in particles) {
          final y = (p.y0 + (t * height * p.speed).floor()) % height;
          final x = (p.x0 - (t * width * 0.25).floor() + width) % width;
          buf.setPixel(x, y, dropMain);
          if (y - 1 >= 0) buf.setPixel((x + 1) % width, y - 1, dropTail);
        }
        out.add(MobileAmbientVfxFrame(buf, 75));
      } else if (preset == MobileAmbientVfxPreset.snow) {
        const flakeBright = RGBA(248, 250, 252, 235);
        const flakeSoft = RGBA(203, 213, 225, 180);
        for (final p in particles) {
          final y = (p.y0 + (t * height).floor()) % height;
          final sway = (math.sin(t * math.pi * 2.0 + p.x0) * 1.4).round();
          final x = (p.x0 + sway + width) % width;
          buf.setPixel(x, y, p.bright ? flakeBright : flakeSoft);
        }
        out.add(MobileAmbientVfxFrame(buf, 130));
      } else {
        const core = RGBA(255, 251, 235, 245);
        final glow = RGBA(accentColor.r, accentColor.g, accentColor.b, 165);
        for (final p in particles) {
          final y = (p.y0 - (t * height).floor() + height) % height;
          final sway = (math.cos(t * math.pi * 2.0 + p.y0) * 1.2).round();
          final x = (p.x0 + sway + width) % width;
          final pulse = (f + p.x0) % 3 == 0;
          buf.setPixel(x, y, pulse ? core : glow);
          if (pulse && x + 1 < width) buf.setPixel(x + 1, y, glow);
        }
        out.add(MobileAmbientVfxFrame(buf, 115));
      }
    }
    return out;
  }

  // ============================================================================
  // 6. EXPORTADOR DE FICHA SHOWCASE / PORTFÓLIO (PNG)
  // ============================================================================

  static ({Uint8List pngBytes, int width, int height}) buildShowcaseCardPng({
    required String projectName,
    required PixelBuffer mainBuffer,
    required List<PixelBuffer> frameBuffers,
  }) {
    const cardW = 540;
    const cardH = 380;
    final card = PixelBuffer(cardW, cardH);

    for (int y = 0; y < cardH; y++) {
      final ty = y / cardH;
      final r = (15 + ty * 12).round();
      final g = (12 + ty * 10).round();
      final b = (28 + ty * 20).round();
      for (int x = 0; x < cardW; x++) {
        card.setPixel(x, y, RGBA(r, g, b, 255));
      }
    }

    const borderCol = RGBA(99, 102, 241, 255);
    for (int x = 8; x < cardW - 8; x++) {
      card.setPixel(x, 8, borderCol);
      card.setPixel(x, cardH - 9, borderCol);
    }
    for (int y = 8; y < cardH - 8; y++) {
      card.setPixel(8, y, borderCol);
      card.setPixel(cardW - 9, y, borderCol);
    }

    final title = (projectName.isEmpty ? 'STUDIO PIXEL ART' : projectName)
        .substring(0, math.min(22, projectName.isEmpty ? 16 : projectName.length))
        .toUpperCase();
    StudioV33Engines.stampPixelText(
      card,
      title,
      22,
      22,
      const RGBA(248, 250, 252, 255),
      font: MobilePixelFontId.f5x7,
      outlineColor: const RGBA(15, 23, 42, 255),
    );
    StudioV33Engines.stampPixelText(
      card,
      '${mainBuffer.width}X${mainBuffer.height}PX - ${frameBuffers.length}F - STUDIO PIXEL ART',
      22,
      36,
      const RGBA(148, 163, 184, 255),
      font: MobilePixelFontId.f3x5,
    );

    const stageX = 24;
    const stageY = 56;
    const stageSize = 220;
    for (int y = 0; y < stageSize; y++) {
      for (int x = 0; x < stageSize; x++) {
        final chk = ((x >> 3) + (y >> 3)) % 2 == 0;
        card.setPixel(
          stageX + x,
          stageY + y,
          chk ? const RGBA(30, 27, 46, 255) : const RGBA(24, 21, 38, 255),
        );
      }
    }
    final scale = ((stageSize - 20) ~/ math.max(1, math.max(mainBuffer.width, mainBuffer.height)))
        .clamp(1, 12);
    final offX = stageX + (stageSize - mainBuffer.width * scale) ~/ 2;
    final offY = stageY + (stageSize - mainBuffer.height * scale) ~/ 2;
    for (int sy = 0; sy < mainBuffer.height; sy++) {
      for (int sx = 0; sx < mainBuffer.width; sx++) {
        final px = mainBuffer.getPixel(sx, sy);
        if (px.a == 0) continue;
        for (int dy = 0; dy < scale; dy++) {
          for (int dx = 0; dx < scale; dx++) {
            card.setPixel(offX + sx * scale + dx, offY + sy * scale + dy, px);
          }
        }
      }
    }

    final used = analyzeUsedCanvasColors(mainBuffer).take(12).toList();
    StudioV33Engines.stampPixelText(
      card,
      'PALETA (${used.length} CORES)',
      264,
      58,
      const RGBA(244, 63, 94, 255),
      font: MobilePixelFontId.f3x5,
    );
    for (int i = 0; i < used.length; i++) {
      final col = used[i];
      final cx = 264 + (i % 2) * 128;
      final cy = 72 + (i ~/ 2) * 24;
      for (int py = 0; py < 16; py++) {
        for (int px = 0; px < 16; px++) {
          card.setPixel(cx + px, cy + py, col.rgba);
        }
      }
      StudioV33Engines.stampPixelText(
        card,
        col.hex,
        cx + 22,
        cy + 5,
        const RGBA(226, 232, 240, 255),
        font: MobilePixelFontId.f3x5,
      );
    }

    final strip = frameBuffers.take(6).toList();
    StudioV33Engines.stampPixelText(
      card,
      'QUADROS (${frameBuffers.length})',
      24,
      290,
      const RGBA(56, 189, 248, 255),
      font: MobilePixelFontId.f3x5,
    );
    const thumbBox = 56;
    for (int f = 0; f < strip.length; f++) {
      final fb = strip[f];
      final tx = 24 + f * (thumbBox + 12);
      const ty = 304;
      for (int y = 0; y < thumbBox; y++) {
        for (int x = 0; x < thumbBox; x++) {
          card.setPixel(tx + x, ty + y, const RGBA(22, 20, 36, 255));
        }
      }
      final ts = math.max(1, (thumbBox - 8) ~/ math.max(1, math.max(fb.width, fb.height)));
      final ox = tx + (thumbBox - fb.width * ts) ~/ 2;
      final oy = ty + (thumbBox - fb.height * ts) ~/ 2;
      for (int sy = 0; sy < fb.height; sy++) {
        for (int sx = 0; sx < fb.width; sx++) {
          final px = fb.getPixel(sx, sy);
          if (px.a == 0) continue;
          for (int dy = 0; dy < ts; dy++) {
            for (int dx = 0; dx < ts; dx++) {
              card.setPixel(ox + sx * ts + dx, oy + sy * ts + dy, px);
            }
          }
        }
      }
    }

    return (
      pngBytes: PngSpritesheetExporter.encodePngRgba(card, scale: 1),
      width: cardW,
      height: cardH,
    );
  }

  // ============================================================================
  // 8. HARMONIA CROMÁTICA & MISTURADOR
  // ============================================================================

  static (double h, double s, double l) _rgbToHsl(int r, int g, int b) {
    final rn = r / 255.0;
    final gn = g / 255.0;
    final bn = b / 255.0;
    final maxC = math.max(rn, math.max(gn, bn));
    final minC = math.min(rn, math.min(gn, bn));
    final l = (maxC + minC) / 2.0;
    double h = 0.0;
    double s = 0.0;
    if (maxC != minC) {
      final d = maxC - minC;
      s = l > 0.5 ? d / (2.0 - maxC - minC) : d / (maxC + minC);
      if (maxC == rn) {
        h = (gn - bn) / d + (gn < bn ? 6.0 : 0.0);
      } else if (maxC == gn) {
        h = (bn - rn) / d + 2.0;
      } else {
        h = (rn - gn) / d + 4.0;
      }
      h *= 60.0;
    }
    return (h, s, l);
  }

  static RGBA _hslToRgba(double h, double s, double l) {
    final hue = ((h % 360.0) + 360.0) % 360.0;
    final ss = s.clamp(0.0, 1.0);
    final ll = l.clamp(0.0, 1.0);
    final c = (1.0 - (2.0 * ll - 1.0).abs()) * ss;
    final x = c * (1.0 - (((hue / 60.0) % 2.0) - 1.0).abs());
    final m = ll - c / 2.0;
    double r1 = 0, g1 = 0, b1 = 0;
    if (hue < 60) {
      r1 = c;
      g1 = x;
    } else if (hue < 120) {
      r1 = x;
      g1 = c;
    } else if (hue < 180) {
      g1 = c;
      b1 = x;
    } else if (hue < 240) {
      g1 = x;
      b1 = c;
    } else if (hue < 300) {
      r1 = x;
      b1 = c;
    } else {
      r1 = c;
      b1 = x;
    }
    return RGBA(
      ((r1 + m) * 255.0).round().clamp(0, 255),
      ((g1 + m) * 255.0).round().clamp(0, 255),
      ((b1 + m) * 255.0).round().clamp(0, 255),
      255,
    );
  }

  static PalettePreset generateHarmonyPalette(RGBA baseColor, MobileColorHarmonyMode mode) {
    final hsl = _rgbToHsl(baseColor.r, baseColor.g, baseColor.b);
    final h = hsl.$1;
    final s = hsl.$2.clamp(0.32, 0.88);
    final l = hsl.$3.clamp(0.32, 0.68);

    final (name, colors) = switch (mode) {
      MobileColorHarmonyMode.complementary => (
          'Harmonia Complementar',
          [
            _hslToRgba(h, s, 0.16),
            _hslToRgba(h, s, 0.34),
            _hslToRgba(h, s, l),
            _hslToRgba(h + 10, s * 0.85, 0.78),
            _hslToRgba(h + 180, s, 0.2),
            _hslToRgba(h + 180, s, 0.42),
            _hslToRgba(h + 180, s, 0.62),
            _hslToRgba(h + 190, s * 0.7, 0.86),
          ],
        ),
      MobileColorHarmonyMode.analogous => (
          'Harmonia Análoga',
          [
            _hslToRgba(h - 38, s, 0.22),
            _hslToRgba(h - 24, s, 0.44),
            _hslToRgba(h - 12, s, 0.62),
            _hslToRgba(h, s, l),
            _hslToRgba(h + 15, s, 0.56),
            _hslToRgba(h + 30, s, 0.72),
            _hslToRgba(h + 44, s * 0.85, 0.84),
            _hslToRgba(h - 45, s * 0.6, 0.12),
          ],
        ),
      MobileColorHarmonyMode.triadic => (
          'Harmonia Tríade',
          [
            _hslToRgba(h, s, 0.16),
            _hslToRgba(h, s, l),
            _hslToRgba(h, s * 0.8, 0.78),
            _hslToRgba(h + 120, s, 0.36),
            _hslToRgba(h + 120, s, 0.62),
            _hslToRgba(h + 240, s, 0.34),
            _hslToRgba(h + 240, s, 0.6),
            _hslToRgba(h + 60, 0.25, 0.92),
          ],
        ),
      MobileColorHarmonyMode.pastel => (
          'Harmonia Pastel',
          [
            _hslToRgba(h, 0.35, 0.28),
            _hslToRgba(h, 0.48, 0.68),
            _hslToRgba(h, 0.55, 0.84),
            _hslToRgba(h + 50, 0.5, 0.78),
            _hslToRgba(h + 120, 0.44, 0.76),
            _hslToRgba(h + 190, 0.48, 0.78),
            _hslToRgba(h + 270, 0.46, 0.8),
            _hslToRgba(h + 320, 0.52, 0.88),
          ],
        ),
      MobileColorHarmonyMode.retro => (
          'Harmonia Retrô 8-Bit',
          [
            _hslToRgba(h - 20, 0.55, 0.1),
            _hslToRgba(h - 10, 0.65, 0.26),
            _hslToRgba(h, 0.72, 0.48),
            _hslToRgba(h + 18, 0.75, 0.7),
            _hslToRgba(h + 36, 0.6, 0.88),
            _hslToRgba(h + 160, 0.7, 0.42),
            _hslToRgba(h + 210, 0.65, 0.56),
            _hslToRgba(h + 300, 0.68, 0.6),
          ],
        ),
    };

    return PalettePreset(
      id: 'harmony-${mode.name}-${DateTime.now().millisecondsSinceEpoch}',
      name: name,
      colors: colors,
    );
  }

  static RGBA mixColorsRgb(RGBA a, RGBA b, double ratioB) {
    final t = ratioB.clamp(0.0, 1.0);
    return RGBA(
      (a.r * (1 - t) + b.r * t).round().clamp(0, 255),
      (a.g * (1 - t) + b.g * t).round().clamp(0, 255),
      (a.b * (1 - t) + b.b * t).round().clamp(0, 255),
      255,
    );
  }

  // ============================================================================
  // 9. INSPETOR DE CORES USADAS NO CANVAS
  // ============================================================================

  static List<MobileUsedColorEntry> analyzeUsedCanvasColors(PixelBuffer buffer) {
    final counts = <int, int>{};
    int totalOpaque = 0;
    for (int i = 0; i < buffer.data.length; i += 4) {
      if (buffer.data[i + 3] == 0) continue;
      totalOpaque++;
      final key = (buffer.data[i] << 16) | (buffer.data[i + 1] << 8) | buffer.data[i + 2];
      counts[key] = (counts[key] ?? 0) + 1;
    }
    if (totalOpaque == 0) return const [];
    final sorted = counts.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
    return sorted.map((e) {
      final r = (e.key >> 16) & 0xff;
      final g = (e.key >> 8) & 0xff;
      final b = e.key & 0xff;
      final hex =
          '#${r.toRadixString(16).padLeft(2, '0')}${g.toRadixString(16).padLeft(2, '0')}${b.toRadixString(16).padLeft(2, '0')}'
              .toUpperCase();
      return MobileUsedColorEntry(
        rgba: RGBA(r, g, b, 255),
        hex: hex,
        count: e.value,
        percent: ((e.value / totalOpaque) * 1000).round() / 10.0,
      );
    }).toList();
  }

  static RGBA? findNearestOtherColor(RGBA target, List<MobileUsedColorEntry> entries) {
    RGBA? best;
    int bestDist = 1 << 30;
    for (final e in entries) {
      if (e.rgba.r == target.r && e.rgba.g == target.g && e.rgba.b == target.b) continue;
      final dr = e.rgba.r - target.r;
      final dg = e.rgba.g - target.g;
      final db = e.rgba.b - target.b;
      final d = dr * dr + dg * dg + db * db;
      if (d < bestDist) {
        bestDist = d;
        best = e.rgba;
      }
    }
    return best;
  }

  // ============================================================================
  // 10. SIMULADOR DE DALTONISMO (ACESSIBILIDADE VISUAL)
  // ============================================================================

  static PixelBuffer simulateColorBlindness(
    PixelBuffer source,
    MobileColorBlindnessMode mode,
  ) {
    if (mode == MobileColorBlindnessMode.none) return source;
    final m = switch (mode) {
      MobileColorBlindnessMode.protanopia => const [0.567, 0.433, 0.0, 0.558, 0.442, 0.0, 0.0, 0.242, 0.758],
      MobileColorBlindnessMode.deuteranopia => const [0.625, 0.375, 0.0, 0.7, 0.3, 0.0, 0.0, 0.3, 0.7],
      MobileColorBlindnessMode.tritanopia => const [0.95, 0.05, 0.0, 0.0, 0.433, 0.567, 0.0, 0.475, 0.525],
      MobileColorBlindnessMode.none => const [1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0],
    };
    final out = PixelBuffer(source.width, source.height);
    for (int i = 0; i < source.data.length; i += 4) {
      final a = source.data[i + 3];
      if (a == 0) continue;
      final r = source.data[i];
      final g = source.data[i + 1];
      final b = source.data[i + 2];
      out.data[i] = (r * m[0] + g * m[1] + b * m[2]).round().clamp(0, 255);
      out.data[i + 1] = (r * m[3] + g * m[4] + b * m[5]).round().clamp(0, 255);
      out.data[i + 2] = (r * m[6] + g * m[7] + b * m[8]).round().clamp(0, 255);
      out.data[i + 3] = a;
    }
    return out;
  }
}
