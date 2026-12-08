import 'dart:math' as math;
import 'pixel_buffer.dart';

enum MobileReferenceDrawTarget {
  newLayer,
  activeLayerMerge,
  activeLayerReplace,
  separatedLayers,
}

enum MobileReferenceAutoDrawOrder { artistic, byColor }

class ReferencePaletteSwatch {
  final RGBA rgba;
  final String hex;
  final int pixelCount;
  final double percentage;

  const ReferencePaletteSwatch({
    required this.rgba,
    required this.hex,
    required this.pixelCount,
    required this.percentage,
  });
}

class SmartSeparatedLayers {
  final PixelBuffer outline;
  final PixelBuffer shading;
  final PixelBuffer base;
  final int outlineCount;
  final int shadingCount;
  final int baseCount;

  const SmartSeparatedLayers({
    required this.outline,
    required this.shading,
    required this.base,
    required this.outlineCount,
    required this.shadingCount,
    required this.baseCount,
  });

  int get totalCount => outlineCount + shadingCount + baseCount;
}

class AutoDrawPixelStep {
  final int x;
  final int y;
  final RGBA rgba;
  final String hex;
  final String bucket; // 'outline' | 'base' | 'shading'

  const AutoDrawPixelStep({
    required this.x,
    required this.y,
    required this.rgba,
    required this.hex,
    required this.bucket,
  });
}

class ReferenceAutoDrawEngine {
  static double _luma(RGBA c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;

  static String rgbaToHexUpper(RGBA c) {
    final r = c.r.clamp(0, 255).toRadixString(16).padLeft(2, '0');
    final g = c.g.clamp(0, 255).toRadixString(16).padLeft(2, '0');
    final b = c.b.clamp(0, 255).toRadixString(16).padLeft(2, '0');
    return '#$r$g$b'.toUpperCase();
  }

  /// Extrai a paleta real da referência com código #HEX, contagem e porcentagem.
  static List<ReferencePaletteSwatch> extractPaletteBreakdown(
    PixelBuffer buffer, {
    int maxEntries = 64,
  }) {
    final counts = <int, int>{};
    final colors = <int, RGBA>{};
    var totalOpaque = 0;

    for (var y = 0; y < buffer.height; y++) {
      for (var x = 0; x < buffer.width; x++) {
        final c = buffer.getPixel(x, y);
        if (c.a == 0) continue;
        totalOpaque++;
        final key = (c.r << 16) | (c.g << 8) | c.b;
        counts[key] = (counts[key] ?? 0) + 1;
        colors.putIfAbsent(key, () => RGBA(c.r, c.g, c.b, 255));
      }
    }

    if (totalOpaque == 0) return const [];

    final entries = counts.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));

    return entries.take(math.max(1, maxEntries)).map((e) {
      final rgba = colors[e.key]!;
      final pct = ((e.value / totalOpaque) * 1000).round() / 10.0;
      return ReferencePaletteSwatch(
        rgba: rgba,
        hex: rgbaToHexUpper(rgba),
        pixelCount: e.value,
        percentage: pct,
      );
    }).toList();
  }

  /// Separa 100% dos pixels opacos em 3 camadas: Contorno, Sombras & Luzes e Cores Base.
  static SmartSeparatedLayers decomposeIntoSmartLayers(PixelBuffer buffer) {
    final outline = PixelBuffer(buffer.width, buffer.height);
    final shading = PixelBuffer(buffer.width, buffer.height);
    final base = PixelBuffer(buffer.width, buffer.height);

    final lumas = <double>[];
    for (var y = 0; y < buffer.height; y++) {
      for (var x = 0; x < buffer.width; x++) {
        final c = buffer.getPixel(x, y);
        if (c.a > 0) lumas.add(_luma(c));
      }
    }

    if (lumas.isEmpty) {
      return SmartSeparatedLayers(
        outline: outline,
        shading: shading,
        base: base,
        outlineCount: 0,
        shadingCount: 0,
        baseCount: 0,
      );
    }

    lumas.sort();
    final p22 = lumas[((lumas.length - 1) * 0.22).floor()];
    final p80 = lumas[((lumas.length - 1) * 0.80).floor()];
    final hasSpread = (p80 - p22) >= 26.0;

    bool isBoundary(int x, int y) {
      if (x == 0 || y == 0 || x == buffer.width - 1 || y == buffer.height - 1) {
        return true;
      }
      return buffer.getPixel(x - 1, y).a == 0 ||
          buffer.getPixel(x + 1, y).a == 0 ||
          buffer.getPixel(x, y - 1).a == 0 ||
          buffer.getPixel(x, y + 1).a == 0;
    }

    var outlineCount = 0;
    var shadingCount = 0;
    var baseCount = 0;

    for (var y = 0; y < buffer.height; y++) {
      for (var x = 0; x < buffer.width; x++) {
        final c = buffer.getPixel(x, y);
        if (c.a == 0) continue;
        final l = _luma(c);
        final boundary = isBoundary(x, y);

        if (l < 62.0 || (boundary && l <= math.min(125.0, p22 + 30.0))) {
          outline.setPixel(x, y, c);
          outlineCount++;
        } else if (hasSpread &&
            (l >= math.max(190.0, p80) || l <= math.min(95.0, p22))) {
          shading.setPixel(x, y, c);
          shadingCount++;
        } else {
          base.setPixel(x, y, c);
          baseCount++;
        }
      }
    }

    return SmartSeparatedLayers(
      outline: outline,
      shading: shading,
      base: base,
      outlineCount: outlineCount,
      shadingCount: shadingCount,
      baseCount: baseCount,
    );
  }

  /// Gera a sequência ordenada de pixels para o Auto-Desenho Animado.
  static List<AutoDrawPixelStep> buildAutoDrawSequence(
    PixelBuffer buffer, {
    MobileReferenceAutoDrawOrder order = MobileReferenceAutoDrawOrder.artistic,
  }) {
    final smart = decomposeIntoSmartLayers(buffer);
    final breakdown = extractPaletteBreakdown(buffer, maxEntries: 256);
    final colorRank = <String, int>{};
    for (var i = 0; i < breakdown.length; i++) {
      colorRank[breakdown[i].hex] = i;
    }

    final outlineSteps = <AutoDrawPixelStep>[];
    final baseSteps = <AutoDrawPixelStep>[];
    final shadingSteps = <AutoDrawPixelStep>[];

    for (var y = 0; y < buffer.height; y++) {
      for (var x = 0; x < buffer.width; x++) {
        final cOut = smart.outline.getPixel(x, y);
        if (cOut.a > 0) {
          outlineSteps.add(AutoDrawPixelStep(
            x: x,
            y: y,
            rgba: cOut,
            hex: rgbaToHexUpper(cOut),
            bucket: 'outline',
          ));
          continue;
        }
        final cBase = smart.base.getPixel(x, y);
        if (cBase.a > 0) {
          baseSteps.add(AutoDrawPixelStep(
            x: x,
            y: y,
            rgba: cBase,
            hex: rgbaToHexUpper(cBase),
            bucket: 'base',
          ));
          continue;
        }
        final cShade = smart.shading.getPixel(x, y);
        if (cShade.a > 0) {
          shadingSteps.add(AutoDrawPixelStep(
            x: x,
            y: y,
            rgba: cShade,
            hex: rgbaToHexUpper(cShade),
            bucket: 'shading',
          ));
        }
      }
    }

    if (order == MobileReferenceAutoDrawOrder.byColor) {
      final all = <AutoDrawPixelStep>[
        ...outlineSteps,
        ...baseSteps,
        ...shadingSteps,
      ];
      all.sort((a, b) {
        final ra = colorRank[a.hex] ?? 9999;
        final rb = colorRank[b.hex] ?? 9999;
        if (ra != rb) return ra.compareTo(rb);
        if (a.y != b.y) return a.y.compareTo(b.y);
        return a.x.compareTo(b.x);
      });
      return all;
    }

    baseSteps.sort((a, b) {
      final ra = colorRank[a.hex] ?? 9999;
      final rb = colorRank[b.hex] ?? 9999;
      if (ra != rb) return ra.compareTo(rb);
      if (a.y != b.y) return a.y.compareTo(b.y);
      return a.x.compareTo(b.x);
    });

    shadingSteps.sort((a, b) {
      final la = (_luma(a.rgba) / 16.0).round();
      final lb = (_luma(b.rgba) / 16.0).round();
      if (la != lb) return la.compareTo(lb);
      if (a.y != b.y) return a.y.compareTo(b.y);
      return a.x.compareTo(b.x);
    });

    return [...outlineSteps, ...baseSteps, ...shadingSteps];
  }

  /// Blit seguro preservando transparência no modo merge ou substituindo no modo replace.
  static void blitOntoTarget(
    PixelBuffer source,
    PixelBuffer dest, {
    required bool merge,
  }) {
    if (!merge) {
      dest.clear();
    }
    final copyW = math.min(source.width, dest.width);
    final copyH = math.min(source.height, dest.height);
    for (var y = 0; y < copyH; y++) {
      for (var x = 0; x < copyW; x++) {
        final px = source.getPixel(x, y);
        if (!merge || px.a > 0) {
          dest.setPixel(x, y, px);
        }
      }
    }
  }
}
