import 'dart:math' as math;
import 'dart:typed_data';
import 'pixel_buffer.dart';

enum MobileDownsampleMethod { areaAverage, edgeAware, dominant, nearest }

enum MobileDitherMode { none, bayer2x2, bayer4x4, atkinson }

enum MobileBackgroundRemovalMode { none, floodCorners, chromaKey }

class MobilePdiOptions {
  final String presetId;
  final bool quantizeToActivePalette;
  final int maxColors;
  final MobileDitherMode ditherMode;
  final int ditherStrength; // 0..100
  final int contrastBoost; // 0..60
  final int saturationBoost; // -100..100
  final int brightnessOffset; // -50..50
  final int edgeSharpness; // 0..100
  final MobileBackgroundRemovalMode removeBackground;
  final int bgTolerance; // 5..90
  final bool cleanupOrphans;
  final bool hardAlpha;
  final bool autoOutline;
  final MobileDownsampleMethod downsampleMethod;
  final double cropZoom; // 1.0..4.0
  final double cropCenterX; // 0.0..1.0
  final double cropCenterY; // 0.0..1.0

  const MobilePdiOptions({
    this.presetId = 'clean_sprite',
    this.quantizeToActivePalette = false,
    this.maxColors = 16,
    this.ditherMode = MobileDitherMode.none,
    this.ditherStrength = 45,
    this.contrastBoost = 15,
    this.saturationBoost = 10,
    this.brightnessOffset = 0,
    this.edgeSharpness = 40,
    this.removeBackground = MobileBackgroundRemovalMode.none,
    this.bgTolerance = 28,
    this.cleanupOrphans = true,
    this.hardAlpha = true,
    this.autoOutline = false,
    this.downsampleMethod = MobileDownsampleMethod.edgeAware,
    this.cropZoom = 1.0,
    this.cropCenterX = 0.5,
    this.cropCenterY = 0.5,
  });

  MobilePdiOptions copyWith({
    String? presetId,
    bool? quantizeToActivePalette,
    int? maxColors,
    MobileDitherMode? ditherMode,
    int? ditherStrength,
    int? contrastBoost,
    int? saturationBoost,
    int? brightnessOffset,
    int? edgeSharpness,
    MobileBackgroundRemovalMode? removeBackground,
    int? bgTolerance,
    bool? cleanupOrphans,
    bool? hardAlpha,
    bool? autoOutline,
    MobileDownsampleMethod? downsampleMethod,
    double? cropZoom,
    double? cropCenterX,
    double? cropCenterY,
  }) {
    return MobilePdiOptions(
      presetId: presetId ?? this.presetId,
      quantizeToActivePalette:
          quantizeToActivePalette ?? this.quantizeToActivePalette,
      maxColors: (maxColors ?? this.maxColors).clamp(2, 64),
      ditherMode: ditherMode ?? this.ditherMode,
      ditherStrength: (ditherStrength ?? this.ditherStrength).clamp(0, 100),
      contrastBoost: (contrastBoost ?? this.contrastBoost).clamp(0, 60),
      saturationBoost:
          (saturationBoost ?? this.saturationBoost).clamp(-100, 100),
      brightnessOffset:
          (brightnessOffset ?? this.brightnessOffset).clamp(-50, 50),
      edgeSharpness: (edgeSharpness ?? this.edgeSharpness).clamp(0, 100),
      removeBackground: removeBackground ?? this.removeBackground,
      bgTolerance: (bgTolerance ?? this.bgTolerance).clamp(5, 90),
      cleanupOrphans: cleanupOrphans ?? this.cleanupOrphans,
      hardAlpha: hardAlpha ?? this.hardAlpha,
      autoOutline: autoOutline ?? this.autoOutline,
      downsampleMethod: downsampleMethod ?? this.downsampleMethod,
      cropZoom: (cropZoom ?? this.cropZoom).clamp(1.0, 4.0),
      cropCenterX: (cropCenterX ?? this.cropCenterX).clamp(0.0, 1.0),
      cropCenterY: (cropCenterY ?? this.cropCenterY).clamp(0.0, 1.0),
    );
  }

  Map<String, dynamic> toJson() => {
        'presetId': presetId,
        'quantizeToActivePalette': quantizeToActivePalette,
        'maxColors': maxColors,
        'dithering': ditherMode != MobileDitherMode.none,
        'ditherMode': _ditherModeToWire(ditherMode),
        'ditherStrength': ditherStrength,
        'contrastBoost': contrastBoost,
        'saturationBoost': saturationBoost,
        'brightnessOffset': brightnessOffset,
        'edgeSharpness': edgeSharpness,
        'removeBackground': _bgModeToWire(removeBackground),
        'bgTolerance': bgTolerance,
        'cleanupOrphans': cleanupOrphans,
        'hardAlpha': hardAlpha,
        'autoOutline': autoOutline,
        'downsampleMethod': _downsampleToWire(downsampleMethod),
        'cropZoom': cropZoom,
        'cropCenterX': cropCenterX,
        'cropCenterY': cropCenterY,
      };

  factory MobilePdiOptions.fromJson(Map<String, dynamic> json) {
    final legacyDither = json['dithering'] == true;
    final ditherWire = json['ditherMode'] as String?;
    final dither = ditherWire != null
        ? _ditherModeFromWire(ditherWire)
        : (legacyDither ? MobileDitherMode.bayer2x2 : MobileDitherMode.none);
    return MobilePdiOptions(
      presetId: (json['presetId'] as String?) ?? 'clean_sprite',
      quantizeToActivePalette: json['quantizeToActivePalette'] == true,
      maxColors: ((json['maxColors'] as num?)?.toInt() ?? 16).clamp(2, 64),
      ditherMode: dither,
      ditherStrength:
          ((json['ditherStrength'] as num?)?.toInt() ?? 45).clamp(0, 100),
      contrastBoost:
          ((json['contrastBoost'] as num?)?.toInt() ?? 15).clamp(0, 60),
      saturationBoost:
          ((json['saturationBoost'] as num?)?.toInt() ?? 10).clamp(-100, 100),
      brightnessOffset:
          ((json['brightnessOffset'] as num?)?.toInt() ?? 0).clamp(-50, 50),
      edgeSharpness:
          ((json['edgeSharpness'] as num?)?.toInt() ?? 40).clamp(0, 100),
      removeBackground: _bgModeFromWire(json['removeBackground'] as String?),
      bgTolerance: ((json['bgTolerance'] as num?)?.toInt() ?? 28).clamp(5, 90),
      cleanupOrphans: json['cleanupOrphans'] != false,
      hardAlpha: json['hardAlpha'] != false,
      autoOutline: json['autoOutline'] == true,
      downsampleMethod:
          _downsampleFromWire(json['downsampleMethod'] as String?),
      cropZoom: ((json['cropZoom'] as num?)?.toDouble() ?? 1.0).clamp(1.0, 4.0),
      cropCenterX:
          ((json['cropCenterX'] as num?)?.toDouble() ?? 0.5).clamp(0.0, 1.0),
      cropCenterY:
          ((json['cropCenterY'] as num?)?.toDouble() ?? 0.5).clamp(0.0, 1.0),
    );
  }

  static String _ditherModeToWire(MobileDitherMode m) => switch (m) {
        MobileDitherMode.none => 'none',
        MobileDitherMode.bayer2x2 => 'bayer_2x2',
        MobileDitherMode.bayer4x4 => 'bayer_4x4',
        MobileDitherMode.atkinson => 'atkinson',
      };

  static MobileDitherMode _ditherModeFromWire(String? s) => switch (s) {
        'bayer_2x2' => MobileDitherMode.bayer2x2,
        'bayer_4x4' => MobileDitherMode.bayer4x4,
        'atkinson' => MobileDitherMode.atkinson,
        _ => MobileDitherMode.none,
      };

  static String _bgModeToWire(MobileBackgroundRemovalMode m) => switch (m) {
        MobileBackgroundRemovalMode.none => 'none',
        MobileBackgroundRemovalMode.floodCorners => 'flood_corners',
        MobileBackgroundRemovalMode.chromaKey => 'chroma_key',
      };

  static MobileBackgroundRemovalMode _bgModeFromWire(String? s) => switch (s) {
        'flood_corners' => MobileBackgroundRemovalMode.floodCorners,
        'chroma_key' => MobileBackgroundRemovalMode.chromaKey,
        _ => MobileBackgroundRemovalMode.none,
      };

  static String _downsampleToWire(MobileDownsampleMethod m) => switch (m) {
        MobileDownsampleMethod.areaAverage => 'area_average',
        MobileDownsampleMethod.edgeAware => 'edge_aware',
        MobileDownsampleMethod.dominant => 'dominant',
        MobileDownsampleMethod.nearest => 'nearest',
      };

  static MobileDownsampleMethod _downsampleFromWire(String? s) => switch (s) {
        'area_average' => MobileDownsampleMethod.areaAverage,
        'dominant' => MobileDownsampleMethod.dominant,
        'nearest' => MobileDownsampleMethod.nearest,
        _ => MobileDownsampleMethod.edgeAware,
      };
}

const Map<String, MobilePdiOptions> kMobilePdiPresets = {
  'clean_sprite': MobilePdiOptions(
    presetId: 'clean_sprite',
    maxColors: 16,
    ditherMode: MobileDitherMode.none,
    contrastBoost: 15,
    saturationBoost: 12,
    edgeSharpness: 45,
    removeBackground: MobileBackgroundRemovalMode.none,
    cleanupOrphans: true,
    hardAlpha: true,
    autoOutline: false,
    downsampleMethod: MobileDownsampleMethod.edgeAware,
  ),
  'cutout_sprite': MobilePdiOptions(
    presetId: 'cutout_sprite',
    maxColors: 16,
    ditherMode: MobileDitherMode.none,
    contrastBoost: 18,
    saturationBoost: 15,
    edgeSharpness: 50,
    removeBackground: MobileBackgroundRemovalMode.floodCorners,
    bgTolerance: 30,
    cleanupOrphans: true,
    hardAlpha: true,
    autoOutline: true,
    downsampleMethod: MobileDownsampleMethod.edgeAware,
  ),
  'retro_16bit': MobilePdiOptions(
    presetId: 'retro_16bit',
    maxColors: 24,
    ditherMode: MobileDitherMode.atkinson,
    ditherStrength: 55,
    contrastBoost: 12,
    saturationBoost: 15,
    edgeSharpness: 30,
    removeBackground: MobileBackgroundRemovalMode.none,
    cleanupOrphans: false,
    hardAlpha: true,
    autoOutline: false,
    downsampleMethod: MobileDownsampleMethod.areaAverage,
  ),
  'classic_8bit': MobilePdiOptions(
    presetId: 'classic_8bit',
    maxColors: 8,
    ditherMode: MobileDitherMode.bayer4x4,
    ditherStrength: 45,
    contrastBoost: 24,
    saturationBoost: 20,
    edgeSharpness: 60,
    removeBackground: MobileBackgroundRemovalMode.none,
    cleanupOrphans: false,
    hardAlpha: true,
    autoOutline: false,
    downsampleMethod: MobileDownsampleMethod.dominant,
  ),
  'lineart_guide': MobilePdiOptions(
    presetId: 'lineart_guide',
    maxColors: 8,
    ditherMode: MobileDitherMode.none,
    contrastBoost: 36,
    saturationBoost: -15,
    edgeSharpness: 85,
    removeBackground: MobileBackgroundRemovalMode.none,
    cleanupOrphans: true,
    hardAlpha: true,
    autoOutline: false,
    downsampleMethod: MobileDownsampleMethod.edgeAware,
  ),
};

class _ColorFreqEntry {
  final RGBA color;
  int count;
  _ColorFreqEntry(this.color, this.count);
}

/// Motor PDI (Processamento Digital de Imagens) completo para Flutter com paridade Desktop:
/// - Amostragem Edge-Aware, Area-Average, Dominant e Nearest
/// - Remoção de fundo Flood-Border (4 cantos preservando regiões internas) e Chroma-Key
/// - Extração de paleta K-Means++ (farthest-point ponderado + 2 passadas K-Means)
/// - Dithering Atkinson (difusão de erro 6/8), Bayer 4x4 e Bayer 2x2
/// - Limpeza de pixels órfãos e contorno automático 1px
class PdiEngine {
  static const List<List<double>> _bayer2x2 = [
    [-0.375, 0.125],
    [0.375, -0.125],
  ];

  static const List<List<double>> _bayer4x4 = [
    [-0.46875, 0.03125, -0.34375, 0.15625],
    [0.28125, -0.21875, 0.40625, -0.09375],
    [-0.28125, 0.21875, -0.40625, 0.09375],
    [0.46875, -0.03125, 0.34375, -0.15625],
  ];

  /// Distância perceptual Redmean RGB (idêntica ao Desktop)
  static double colorDistancePerceptual(RGBA a, RGBA b) {
    final rMean = (a.r + b.r) / 2.0;
    final dr = (a.r - b.r).toDouble();
    final dg = (a.g - b.g).toDouble();
    final db = (a.b - b.b).toDouble();
    return math.sqrt(
      (2.0 + rMean / 256.0) * dr * dr +
          4.0 * dg * dg +
          (2.0 + (255.0 - rMean) / 256.0) * db * db,
    );
  }

  static RGBA findNearestPaletteColor(RGBA target, List<RGBA> palette) {
    if (palette.isEmpty) return target;
    RGBA best = palette.first;
    double bestDist = double.infinity;
    for (final c in palette) {
      final d = colorDistancePerceptual(target, c);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return RGBA(best.r, best.g, best.b, target.a);
  }

  static ({int x, int y, int width, int height}) computeAspectLockedCropRect({
    required int srcWidth,
    required int srcHeight,
    required int targetWidth,
    required int targetHeight,
    double zoom = 1.0,
    double normCenterX = 0.5,
    double normCenterY = 0.5,
  }) {
    final sW = math.max(1, srcWidth);
    final sH = math.max(1, srcHeight);
    final dW = math.max(1, targetWidth);
    final dH = math.max(1, targetHeight);
    final clampedZoom = zoom.clamp(1.0, 4.0);
    final cxNorm = normCenterX.clamp(0.0, 1.0);
    final cyNorm = normCenterY.clamp(0.0, 1.0);

    final srcAspect = sW / sH;
    final dstAspect = dW / dH;

    double maxCropW;
    double maxCropH;
    if (srcAspect > dstAspect) {
      maxCropH = sH.toDouble();
      maxCropW = sH * dstAspect;
    } else {
      maxCropW = sW.toDouble();
      maxCropH = sW / dstAspect;
    }

    final cropW = math.max(1, math.min(sW, (maxCropW / clampedZoom).round()));
    final cropH = math.max(1, math.min(sH, (maxCropH / clampedZoom).round()));
    final slackX = math.max(0, sW - cropW);
    final slackY = math.max(0, sH - cropH);

    return (
      x: (slackX * cxNorm).round().clamp(0, slackX),
      y: (slackY * cyNorm).round().clamp(0, slackY),
      width: cropW,
      height: cropH,
    );
  }

  static RGBA _sampleSubRegion(
    PixelBuffer src,
    double x0,
    double y0,
    double x1,
    double y1,
    MobileDownsampleMethod method,
    int edgeSharpness,
  ) {
    final cx = ((x0 + x1) * 0.5).floor().clamp(0, src.width - 1);
    final cy = ((y0 + y1) * 0.5).floor().clamp(0, src.height - 1);
    if (method == MobileDownsampleMethod.nearest) {
      return src.getPixel(cx, cy);
    }

    const gridSteps = 3;
    final samples = <RGBA>[];
    int sumA = 0;
    for (int sy = 0; sy < gridSteps; sy++) {
      final py = (y0 + ((sy + 0.5) / gridSteps) * (y1 - y0))
          .floor()
          .clamp(0, src.height - 1);
      for (int sx = 0; sx < gridSteps; sx++) {
        final px = (x0 + ((sx + 0.5) / gridSteps) * (x1 - x0))
            .floor()
            .clamp(0, src.width - 1);
        final c = src.getPixel(px, py);
        sumA += c.a;
        if (c.a > 0) samples.add(c);
      }
    }

    final avgA = (sumA / (gridSteps * gridSteps)).round();
    if (samples.isEmpty) return const RGBA(0, 0, 0, 0);

    if (method == MobileDownsampleMethod.dominant) {
      final freq = <int, _ColorFreqEntry>{};
      for (final s in samples) {
        final key = ((s.r >> 3) << 10) | ((s.g >> 3) << 5) | (s.b >> 3);
        final entry = freq[key];
        if (entry != null) {
          entry.count++;
        } else {
          freq[key] = _ColorFreqEntry(s, 1);
        }
      }
      _ColorFreqEntry best = freq.values.first;
      for (final e in freq.values) {
        if (e.count > best.count) best = e;
      }
      return RGBA(best.color.r, best.color.g, best.color.b, avgA);
    }

    if (method == MobileDownsampleMethod.edgeAware) {
      final sharpFactor = (edgeSharpness / 100.0).clamp(0.0, 1.0);
      double meanLum = 0;
      for (final s in samples) {
        meanLum += 0.299 * s.r + 0.587 * s.g + 0.114 * s.b;
      }
      meanLum /= samples.length;

      double wSum = 0, rSum = 0, gSum = 0, bSum = 0;
      for (int i = 0; i < samples.length; i++) {
        final s = samples[i];
        final lum = 0.299 * s.r + 0.587 * s.g + 0.114 * s.b;
        final contrast = (lum - meanLum).abs() / 255.0;
        final centerBias = i == (samples.length ~/ 2) ? 0.4 : 0.0;
        final weight = 1.0 + contrast * sharpFactor * 3.5 + centerBias;
        rSum += s.r * weight;
        gSum += s.g * weight;
        bSum += s.b * weight;
        wSum += weight;
      }
      return RGBA(
        (rSum / wSum).round().clamp(0, 255),
        (gSum / wSum).round().clamp(0, 255),
        (bSum / wSum).round().clamp(0, 255),
        avgA,
      );
    }

    // areaAverage
    int rSum = 0, gSum = 0, bSum = 0;
    for (final s in samples) {
      rSum += s.r;
      gSum += s.g;
      bSum += s.b;
    }
    return RGBA(
      (rSum / samples.length).round().clamp(0, 255),
      (gSum / samples.length).round().clamp(0, 255),
      (bSum / samples.length).round().clamp(0, 255),
      avgA,
    );
  }

  static RGBA _applyTonal(
    RGBA c,
    int brightnessOffset,
    int contrastBoost,
    int saturationBoost,
  ) {
    final cFactor = 1.0 + contrastBoost / 100.0;
    double r = ((c.r - 128.0) * cFactor + 128.0 + brightnessOffset * 2.0);
    double g = ((c.g - 128.0) * cFactor + 128.0 + brightnessOffset * 2.0);
    double b = ((c.b - 128.0) * cFactor + 128.0 + brightnessOffset * 2.0);

    if (saturationBoost != 0) {
      final sat = 1.0 + saturationBoost / 100.0;
      final lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * sat;
      g = lum + (g - lum) * sat;
      b = lum + (b - lum) * sat;
    }

    return RGBA(
      r.round().clamp(0, 255),
      g.round().clamp(0, 255),
      b.round().clamp(0, 255),
      c.a,
    );
  }

  /// Remove fundo conectado às bordas (`floodCorners`, preservando olhos/áreas internas fechadas)
  /// ou globalmente por cor chave (`chromaKey`).
  static void removeBackground(
    PixelBuffer buffer,
    MobileBackgroundRemovalMode mode,
    int tolerance,
  ) {
    if (mode == MobileBackgroundRemovalMode.none) return;
    final w = buffer.width;
    final h = buffer.height;
    if (w < 2 || h < 2) return;

    final corners = [
      buffer.getPixel(0, 0),
      buffer.getPixel(w - 1, 0),
      buffer.getPixel(0, h - 1),
      buffer.getPixel(w - 1, h - 1),
    ].where((c) => c.a > 0).toList();
    if (corners.isEmpty) return;

    RGBA bgKey = corners.first;
    double minSum = double.infinity;
    for (final a in corners) {
      double s = 0;
      for (final b in corners) {
        s += colorDistancePerceptual(a, b);
      }
      if (s < minSum) {
        minSum = s;
        bgKey = a;
      }
    }

    final maxDist = math.max(8.0, tolerance * 2.4);

    if (mode == MobileBackgroundRemovalMode.chromaKey) {
      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          final px = buffer.getPixel(x, y);
          if (px.a == 0) continue;
          if (colorDistancePerceptual(px, bgKey) <= maxDist) {
            buffer.setPixel(x, y, const RGBA(0, 0, 0, 0));
          }
        }
      }
      return;
    }

    // floodCorners: BFS 4-conectado somente a partir das bordas externas
    final visited = Uint8List(w * h);
    final qX = <int>[];
    final qY = <int>[];

    void tryEnqueue(int x, int y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      final idx = y * w + x;
      if (visited[idx] != 0) return;
      visited[idx] = 1;
      final px = buffer.getPixel(x, y);
      if (px.a == 0 || colorDistancePerceptual(px, bgKey) <= maxDist) {
        qX.add(x);
        qY.add(y);
      }
    }

    for (int x = 0; x < w; x++) {
      tryEnqueue(x, 0);
      tryEnqueue(x, h - 1);
    }
    for (int y = 1; y < h - 1; y++) {
      tryEnqueue(0, y);
      tryEnqueue(w - 1, y);
    }

    int head = 0;
    while (head < qX.length) {
      final cx = qX[head];
      final cy = qY[head];
      head++;
      buffer.setPixel(cx, cy, const RGBA(0, 0, 0, 0));
      tryEnqueue(cx + 1, cy);
      tryEnqueue(cx - 1, cy);
      tryEnqueue(cx, cy + 1);
      tryEnqueue(cx, cy - 1);
    }
  }

  /// Extrai paleta representativa via K-Means++ (Farthest-Point ponderado por frequência + 2 passadas K-Means).
  static List<RGBA> extractPaletteKMeansPlusPlus(
    PixelBuffer buffer, {
    int maxColors = 16,
  }) {
    final targetCount = maxColors.clamp(2, 64);
    final freq = <int, _ColorFreqEntry>{};

    for (int y = 0; y < buffer.height; y++) {
      for (int x = 0; x < buffer.width; x++) {
        final px = buffer.getPixel(x, y);
        if (px.a < 16) continue;
        final key = ((px.r >> 2) << 12) | ((px.g >> 2) << 6) | (px.b >> 2);
        final existing = freq[key];
        if (existing != null) {
          existing.count++;
        } else {
          freq[key] = _ColorFreqEntry(RGBA(px.r, px.g, px.b, 255), 1);
        }
      }
    }

    final entries = freq.values.toList()
      ..sort((a, b) => b.count.compareTo(a.count));
    if (entries.isEmpty) return [];
    if (entries.length <= targetCount) {
      return entries.map((e) => e.color).toList();
    }

    // 1. Inicialização Farthest-Point Ponderada (K-Means++)
    final centroids = <RGBA>[entries.first.color];
    final remaining = entries.sublist(1);

    while (centroids.length < targetCount && remaining.isNotEmpty) {
      int bestIdx = 0;
      double bestScore = -1.0;
      for (int i = 0; i < remaining.length; i++) {
        final cand = remaining[i];
        double minDist = double.infinity;
        for (final c in centroids) {
          final d = colorDistancePerceptual(cand.color, c);
          if (d < minDist) minDist = d;
        }
        final score = minDist * math.pow(cand.count, 0.38);
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      centroids.add(remaining.removeAt(bestIdx).color);
    }

    // 2. Duas passadas de refinamento K-Means
    for (int iter = 0; iter < 2; iter++) {
      final sumR = List<int>.filled(centroids.length, 0);
      final sumG = List<int>.filled(centroids.length, 0);
      final sumB = List<int>.filled(centroids.length, 0);
      final sumW = List<int>.filled(centroids.length, 0);

      for (final entry in entries) {
        int bestK = 0;
        double bestDist = double.infinity;
        for (int k = 0; k < centroids.length; k++) {
          final d = colorDistancePerceptual(entry.color, centroids[k]);
          if (d < bestDist) {
            bestDist = d;
            bestK = k;
          }
        }
        sumR[bestK] += entry.color.r * entry.count;
        sumG[bestK] += entry.color.g * entry.count;
        sumB[bestK] += entry.color.b * entry.count;
        sumW[bestK] += entry.count;
      }

      for (int k = 0; k < centroids.length; k++) {
        if (sumW[k] > 0) {
          centroids[k] = RGBA(
            (sumR[k] / sumW[k]).round().clamp(0, 255),
            (sumG[k] / sumW[k]).round().clamp(0, 255),
            (sumB[k] / sumW[k]).round().clamp(0, 255),
            255,
          );
        }
      }
    }

    // Ordena por luminância crescente
    centroids.sort((a, b) {
      final lumA = 0.299 * a.r + 0.587 * a.g + 0.114 * a.b;
      final lumB = 0.299 * b.r + 0.587 * b.g + 0.114 * b.b;
      return lumA.compareTo(lumB);
    });
    return centroids;
  }

  static void _applyQuantizationAndDither(
    PixelBuffer buffer,
    List<RGBA> palette,
    MobileDitherMode ditherMode,
    int ditherStrength,
  ) {
    if (palette.isEmpty) return;
    final w = buffer.width;
    final h = buffer.height;
    final strength = (ditherStrength / 100.0).clamp(0.0, 1.0);

    if (ditherMode == MobileDitherMode.atkinson && strength > 0) {
      final errR = Float32List(w * h);
      final errG = Float32List(w * h);
      final errB = Float32List(w * h);

      void addErr(int x, int y, double dr, double dg, double db) {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        final i = y * w + x;
        errR[i] += dr;
        errG[i] += dg;
        errB[i] += db;
      }

      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          final px = buffer.getPixel(x, y);
          if (px.a == 0) continue;
          final i = y * w + x;
          final r = (px.r + errR[i]).round().clamp(0, 255);
          final g = (px.g + errG[i]).round().clamp(0, 255);
          final b = (px.b + errB[i]).round().clamp(0, 255);
          final nearest = findNearestPaletteColor(RGBA(r, g, b, px.a), palette);
          buffer.setPixel(x, y, nearest);

          final qR = ((r - nearest.r) * strength) / 8.0;
          final qG = ((g - nearest.g) * strength) / 8.0;
          final qB = ((b - nearest.b) * strength) / 8.0;

          addErr(x + 1, y, qR, qG, qB);
          addErr(x + 2, y, qR, qG, qB);
          addErr(x - 1, y + 1, qR, qG, qB);
          addErr(x, y + 1, qR, qG, qB);
          addErr(x + 1, y + 1, qR, qG, qB);
          addErr(x, y + 2, qR, qG, qB);
        }
      }
      return;
    }

    final amplitude = 42.0 * strength;
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        final px = buffer.getPixel(x, y);
        if (px.a == 0) continue;
        int r = px.r;
        int g = px.g;
        int b = px.b;

        if (ditherMode == MobileDitherMode.bayer2x2 && strength > 0) {
          final off = (_bayer2x2[y & 1][x & 1] * amplitude).round();
          r = (r + off).clamp(0, 255);
          g = (g + off).clamp(0, 255);
          b = (b + off).clamp(0, 255);
        } else if (ditherMode == MobileDitherMode.bayer4x4 && strength > 0) {
          final off = (_bayer4x4[y & 3][x & 3] * amplitude).round();
          r = (r + off).clamp(0, 255);
          g = (g + off).clamp(0, 255);
          b = (b + off).clamp(0, 255);
        }

        buffer.setPixel(
          x,
          y,
          findNearestPaletteColor(RGBA(r, g, b, px.a), palette),
        );
      }
    }
  }

  static void _cleanupOrphanPixels(PixelBuffer buffer) {
    final w = buffer.width;
    final h = buffer.height;
    if (w < 3 || h < 3) return;
    final snap = buffer.clone();

    for (int y = 1; y < h - 1; y++) {
      for (int x = 1; x < w - 1; x++) {
        final center = snap.getPixel(x, y);
        if (center.a == 0) continue;
        final up = snap.getPixel(x, y - 1);
        final down = snap.getPixel(x, y + 1);
        final left = snap.getPixel(x - 1, y);
        final right = snap.getPixel(x + 1, y);

        if (up.a == 0 && down.a == 0 && left.a == 0 && right.a == 0) {
          buffer.setPixel(x, y, const RGBA(0, 0, 0, 0));
          continue;
        }
        if (center != up &&
            center != down &&
            center != left &&
            center != right) {
          final neighbors = [up, down, left, right].where((n) => n.a > 0).toList();
          for (final cand in neighbors) {
            if (neighbors.where((n) => n == cand).length >= 3) {
              buffer.setPixel(x, y, cand);
              break;
            }
          }
        }
      }
    }
  }

  /// Executa o pipeline PDI completo (Crop Proporcional -> Edge-Aware -> Tonal -> Flood-Border -> K-Means++ -> Atkinson/Bayer4x4 -> Cleanup -> Auto-Outline).
  static PixelBuffer convertImageToPixelArt({
    required PixelBuffer source,
    required int targetWidth,
    required int targetHeight,
    MobilePdiOptions options = const MobilePdiOptions(),
    List<RGBA> activePalette = const [],
    ({int x, int y, int width, int height})? explicitCropRect,
  }) {
    final dstW = math.max(1, targetWidth);
    final dstH = math.max(1, targetHeight);
    final out = PixelBuffer(dstW, dstH);

    final crop = explicitCropRect ??
        computeAspectLockedCropRect(
          srcWidth: source.width,
          srcHeight: source.height,
          targetWidth: dstW,
          targetHeight: dstH,
          zoom: options.cropZoom,
          normCenterX: options.cropCenterX,
          normCenterY: options.cropCenterY,
        );

    final spanX = crop.width / dstW;
    final spanY = crop.height / dstH;
    final alphaThreshold = options.hardAlpha ? 96 : 16;

    for (int ty = 0; ty < dstH; ty++) {
      final y0 = crop.y + ty * spanY;
      final y1 = crop.y + (ty + 1) * spanY;
      for (int tx = 0; tx < dstW; tx++) {
        final x0 = crop.x + tx * spanX;
        final x1 = crop.x + (tx + 1) * spanX;
        final raw = _sampleSubRegion(
          source,
          x0,
          y0,
          x1,
          y1,
          options.downsampleMethod,
          options.edgeSharpness,
        );
        if (raw.a < alphaThreshold) continue;
        final tonal = _applyTonal(
          raw,
          options.brightnessOffset,
          options.contrastBoost,
          options.saturationBoost,
        );
        out.setPixel(
          tx,
          ty,
          RGBA(tonal.r, tonal.g, tonal.b, options.hardAlpha ? 255 : raw.a),
        );
      }
    }

    // Etapa 3: Remoção inteligente de fundo
    removeBackground(out, options.removeBackground, options.bgTolerance);

    // Etapa 4: Paleta-alvo (ativa ou extraída via K-Means++) + Dithering
    final targetPalette =
        options.quantizeToActivePalette && activePalette.isNotEmpty
            ? activePalette
            : extractPaletteKMeansPlusPlus(out, maxColors: options.maxColors);

    if (targetPalette.isNotEmpty) {
      _applyQuantizationAndDither(
        out,
        targetPalette,
        options.ditherMode,
        options.ditherStrength,
      );
    }

    // Etapa 5: Limpeza de órfãos e contorno 1px
    if (options.cleanupOrphans && options.ditherMode == MobileDitherMode.none) {
      _cleanupOrphanPixels(out);
    }
    if (options.autoOutline) {
      final outlineColor = activePalette.isNotEmpty
          ? activePalette.first
          : const RGBA(18, 19, 26, 255);
      out.applyAutoOutline(outlineColor);
    }

    return out;
  }
}
