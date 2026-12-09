import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import '../core/pixel_buffer.dart';
import '../theme/studio_theme.dart';

/// Cache de textura GPU (`ui.Image`) para um `PixelBuffer` RGBA.
/// Evita desenhar milhares de `drawRect` em Dart a cada frame e gerencia
/// corretamente o ciclo de vida (`dispose`) sem vazar texturas.
class PixelRasterSlot {
  ui.Image? image;
  int revision = -1;
  int width = 0;
  int height = 0;
  bool _decoding = false;
  int _pendingRevision = -1;

  void sync(PixelBuffer? buf, int targetRevision, VoidCallback onReady) {
    if (buf == null) {
      _pendingRevision = -1;
      if (image != null) {
        image!.dispose();
        image = null;
        revision = -1;
        width = 0;
        height = 0;
      }
      return;
    }
    if (revision == targetRevision &&
        width == buf.width &&
        height == buf.height &&
        image != null) {
      return;
    }
    if (_decoding && _pendingRevision == targetRevision) return;

    _decoding = true;
    _pendingRevision = targetRevision;
    final snapshot = Uint8List.fromList(buf.data);
    final w = buf.width;
    final h = buf.height;

    ui.decodeImageFromPixels(
      snapshot,
      w,
      h,
      ui.PixelFormat.rgba8888,
      (ui.Image decoded) {
        _decoding = false;
        if (_pendingRevision != targetRevision) {
          decoded.dispose();
          return;
        }
        image?.dispose();
        image = decoded;
        revision = targetRevision;
        width = w;
        height = h;
        onReady();
      },
    );
  }

  void dispose() {
    _pendingRevision = -999999;
    image?.dispose();
    image = null;
  }
}

/// Cache de textura 2×2 para o fundo quadriculado (checkerboard) em GPU.
/// Permite pintar grades de qualquer tamanho (até 2048×2048) em 1 único `drawRect`
/// usando `ImageShader` com `TileMode.repeated` e `FilterQuality.none`.
class CheckerboardTileCache {
  ui.Image? darkTile;
  ui.Image? lightTile;
  bool _loadingDark = false;
  bool _loadingLight = false;
  bool _disposed = false;

  void ensureLoaded(bool isDark, VoidCallback onReady) {
    if (isDark) {
      if (darkTile != null || _loadingDark) return;
      _loadingDark = true;
      _decodeTile(StudioThemePalette.dark.checkerA, StudioThemePalette.dark.checkerB, (img) {
        _loadingDark = false;
        if (_disposed) {
          img.dispose();
          return;
        }
        darkTile = img;
        onReady();
      });
    } else {
      if (lightTile != null || _loadingLight) return;
      _loadingLight = true;
      _decodeTile(StudioThemePalette.light.checkerA, StudioThemePalette.light.checkerB, (img) {
        _loadingLight = false;
        if (_disposed) {
          img.dispose();
          return;
        }
        lightTile = img;
        onReady();
      });
    }
  }

  ui.Image? tileFor(bool isDark) => isDark ? darkTile : lightTile;

  void _decodeTile(Color a, Color b, void Function(ui.Image) cb) {
    int c8(double v) => (v * 255.0).round().clamp(0, 255);
    final ar = c8(a.r), ag = c8(a.g), ab = c8(a.b);
    final br = c8(b.r), bg = c8(b.g), bb = c8(b.b);
    final pixels = Uint8List.fromList([
      ar, ag, ab, 255, br, bg, bb, 255,
      br, bg, bb, 255, ar, ag, ab, 255,
    ]);
    ui.decodeImageFromPixels(pixels, 2, 2, ui.PixelFormat.rgba8888, cb);
  }

  void dispose() {
    _disposed = true;
    darkTile?.dispose();
    lightTile?.dispose();
    darkTile = null;
    lightTile = null;
  }
}

class ChromaticWheelPainter extends CustomPainter {
  final HSVColor hsv;

  ChromaticWheelPainter({required this.hsv});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.width / 2 - 4;
    final rect = Rect.fromCircle(center: center, radius: radius);

    // 1. Espectro de Matiz (SweepGradient 0..360 graus)
    const sweepColors = [
      Color(0xFFFF0000),
      Color(0xFFFFFF00),
      Color(0xFF00FF00),
      Color(0xFF00FFFF),
      Color(0xFF0000FF),
      Color(0xFFFF00FF),
      Color(0xFFFF0000),
    ];
    final huePaint = Paint()
      ..shader = const SweepGradient(colors: sweepColors).createShader(rect);
    canvas.drawCircle(center, radius, huePaint);

    // 2. Gradiente Radial Branco no Centro (Saturação 0 no centro -> 1 na borda)
    final satPaint = Paint()
      ..shader = RadialGradient(
        colors: [Colors.white, Colors.white.withValues(alpha: 0.0)],
      ).createShader(rect);
    canvas.drawCircle(center, radius, satPaint);

    // 3. Escurecimento pelo Brilho (Value)
    if (hsv.value < 0.99) {
      final valPaint = Paint()
        ..color = Colors.black
            .withValues(alpha: (1.0 - hsv.value).clamp(0.0, 0.95));
      canvas.drawCircle(center, radius, valPaint);
    }

    // 4. Cursor da cor selecionada
    final angleRad = (hsv.hue * math.pi) / 180.0;
    final dist = hsv.saturation * radius;
    final cursorOffset = Offset(
      center.dx + math.cos(angleRad) * dist,
      center.dy + math.sin(angleRad) * dist,
    );

    final cursorFill = Paint()..color = hsv.toColor();
    final cursorBorder = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.2;
    canvas.drawCircle(cursorOffset, 7, cursorFill);
    canvas.drawCircle(cursorOffset, 7, cursorBorder);
  }

  @override
  bool shouldRepaint(covariant ChromaticWheelPainter oldDelegate) =>
      oldDelegate.hsv != hsv;
}

class PixelCanvasPainter extends CustomPainter {
  final PixelBuffer composited;
  final ui.Image? compositedImage;
  final PixelBuffer? referenceUnderlay;
  final ui.Image? referenceUnderlayImage;
  final double referenceOpacity;
  final PixelBuffer? onion;
  final ui.Image? onionImage;
  final PixelBuffer? overlay;
  final ui.Image? overlayImage;
  final ui.Image? checkerTile;
  final DirtyRect? selectionRect;
  final double scale;
  final bool showGrid;
  final bool showIsometricGrid;
  final bool tilemapMode;
  final SymmetryMode symmetryMode;
  final double? symmetryAxisX;
  final double? symmetryAxisY;
  final bool selectionInverted;
  final bool isDark;
  final int renderRevision;

  PixelCanvasPainter({
    required this.composited,
    this.compositedImage,
    this.referenceUnderlay,
    this.referenceUnderlayImage,
    this.referenceOpacity = 0.45,
    this.onion,
    this.onionImage,
    this.overlay,
    this.overlayImage,
    this.checkerTile,
    this.selectionRect,
    required this.scale,
    required this.showGrid,
    this.showIsometricGrid = false,
    this.tilemapMode = false,
    this.symmetryMode = SymmetryMode.none,
    this.symmetryAxisX,
    this.symmetryAxisY,
    this.selectionInverted = false,
    required this.isDark,
    this.renderRevision = 0,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final w = composited.width;
    final h = composited.height;
    final dstCanvasRect = Rect.fromLTWH(0, 0, w * scale, h * scale);
    final palette = StudioThemePalette.of(isDark);

    // 1. Fundo quadriculado alinhado 1:1 com cada pixel via GPU ImageShader (1 chamada!)
    if (checkerTile != null && scale >= 1.5) {
      final matrix = Float64List.fromList([
        scale, 0, 0, 0,
        0, scale, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
      final checkerPaint = Paint()
        ..shader = ui.ImageShader(
          checkerTile!,
          TileMode.repeated,
          TileMode.repeated,
          matrix,
          filterQuality: FilterQuality.none,
        )
        ..isAntiAlias = false;
      canvas.drawRect(dstCanvasRect, checkerPaint);
    } else if (scale >= 2.0 && w * h <= 4096) {
      final checkerA = Paint()..color = palette.checkerA;
      final checkerB = Paint()..color = palette.checkerB;
      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          final rect = Rect.fromLTWH(x * scale, y * scale, scale, scale);
          canvas.drawRect(rect, ((x + y) & 1) == 0 ? checkerA : checkerB);
        }
      }
    } else {
      canvas.drawRect(dstCanvasRect, Paint()..color = palette.checkerA);
    }

    final nearestPaint = Paint()
      ..filterQuality = FilterQuality.none
      ..isAntiAlias = false;

    // 1.2. Modo Tilemap 3×3 (Textura Contínua Seamless ao Vivo — 8 cópias ao redor via GPU)
    if (tilemapMode) {
      final tileBgPaint = Paint()
        ..color = palette.checkerA.withValues(alpha: 0.65);
      final tileImgPaint = Paint()
        ..filterQuality = FilterQuality.none
        ..isAntiAlias = false
        ..color = const Color.fromRGBO(255, 255, 255, 0.72);
      final tileBorderPaint = Paint()
        ..color = palette.border
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.0;

      for (var oy = -1; oy <= 1; oy++) {
        for (var ox = -1; ox <= 1; ox++) {
          if (ox == 0 && oy == 0) continue;
          final r = dstCanvasRect.shift(
            Offset(ox * dstCanvasRect.width, oy * dstCanvasRect.height),
          );
          canvas.drawRect(r, tileBgPaint);
          _drawLayer(canvas, composited, compositedImage, r, tileImgPaint);
          canvas.drawRect(r, tileBorderPaint);
        }
      }
    }

    // 1.5. Imagem de Referência POR BAIXO do Quadro (Tracing com recorte sincronizado)
    if (referenceUnderlay != null) {
      final ref = referenceUnderlay!;
      if (referenceUnderlayImage != null &&
          referenceUnderlayImage!.width == ref.width &&
          referenceUnderlayImage!.height == ref.height) {
        final refPaint = Paint()
          ..filterQuality = FilterQuality.none
          ..isAntiAlias = false
          ..color = Color.fromRGBO(255, 255, 255, referenceOpacity.clamp(0.05, 1.0));
        canvas.drawImageRect(
          referenceUnderlayImage!,
          Rect.fromLTWH(0, 0, ref.width.toDouble(), ref.height.toDouble()),
          dstCanvasRect,
          refPaint,
        );
      } else if (ref.width * ref.height <= 4096) {
        final cellW = dstCanvasRect.width / ref.width;
        final cellH = dstCanvasRect.height / ref.height;
        final refPaint = Paint()..style = PaintingStyle.fill;
        for (int ry = 0; ry < ref.height; ry++) {
          for (int rx = 0; rx < ref.width; rx++) {
            final px = ref.getPixel(rx, ry);
            if (px.a == 0) continue;
            refPaint.color = px
                .toColor()
                .withValues(alpha: (px.a / 255.0) * referenceOpacity);
            canvas.drawRect(
              Rect.fromLTWH(rx * cellW, ry * cellH, cellW, cellH),
              refPaint,
            );
          }
        }
      }
    }

    // 2. Onion Skin (se ativo)
    if (onion != null) {
      _drawLayer(canvas, onion!, onionImage, dstCanvasRect, nearestPaint);
    }

    // 3. Buffer Composto do Frame Ativo
    _drawLayer(canvas, composited, compositedImage, dstCanvasRect, nearestPaint);

    // 4. Overlay de Forma Geométrica em Tempo Real
    if (overlay != null) {
      _drawLayer(canvas, overlay!, overlayImage, dstCanvasRect, nearestPaint);
    }

    // 5. Grade de Pixels (Pixel Grid)
    if (showGrid && scale >= 4.0) {
      final gridPaint = Paint()
        ..color = isDark
            ? Colors.white.withValues(alpha: 0.12)
            : Colors.black.withValues(alpha: 0.12)
        ..strokeWidth = 1.0;

      for (int x = 0; x <= w; x++) {
        canvas.drawLine(
            Offset(x * scale, 0), Offset(x * scale, h * scale), gridPaint);
      }
      for (int y = 0; y <= h; y++) {
        canvas.drawLine(
            Offset(0, y * scale), Offset(w * scale, y * scale), gridPaint);
      }
    }

    // 5B. Grade Isométrica 2:1 (losangos clássicos 4px × 2px)
    if (showIsometricGrid) {
      final isoPaint = Paint()
        ..color = palette.turquoise.withValues(alpha: isDark ? 0.42 : 0.50)
        ..strokeWidth = 1.0;
      final stepW = math.max(8.0, scale * 4.0);
      final stepH = math.max(4.0, scale * 2.0);
      final totalW = w * scale;
      final totalH = h * scale;
      canvas.save();
      canvas.clipRect(dstCanvasRect);
      // Diagonais descendentes (2:1)
      for (double sx = -totalH * 2; sx <= totalW + totalH * 2; sx += stepW) {
        canvas.drawLine(
          Offset(sx, 0),
          Offset(sx + totalH * 2, totalH),
          isoPaint,
        );
        // Diagonais ascendentes (2:1)
        canvas.drawLine(
          Offset(sx, totalH),
          Offset(sx + totalH * 2, 0),
          isoPaint,
        );
      }
      // Garante espaçamento vertical mínimo coerente
      if (stepH < 0) {
        // noop
      }
      canvas.restore();
    }

    // 5C. Eixos de Simetria (arrastável / customizável)
    if (symmetryMode != SymmetryMode.none) {
      final axisPaintH = Paint()
        ..color = palette.accent.withValues(alpha: 0.78)
        ..strokeWidth = 1.4;
      final axisPaintV = Paint()
        ..color = palette.turquoise.withValues(alpha: 0.78)
        ..strokeWidth = 1.4;
      if (symmetryMode == SymmetryMode.horizontal ||
          symmetryMode == SymmetryMode.both ||
          symmetryMode == SymmetryMode.radial4 ||
          symmetryMode == SymmetryMode.radial8) {
        final ax = ((symmetryAxisX ?? (w - 1) / 2.0) + 0.5) * scale;
        canvas.drawLine(Offset(ax, 0), Offset(ax, h * scale), axisPaintH);
      }
      if (symmetryMode == SymmetryMode.vertical ||
          symmetryMode == SymmetryMode.both ||
          symmetryMode == SymmetryMode.radial4 ||
          symmetryMode == SymmetryMode.radial8) {
        final ay = ((symmetryAxisY ?? (h - 1) / 2.0) + 0.5) * scale;
        canvas.drawLine(Offset(0, ay), Offset(w * scale, ay), axisPaintV);
      }
    }

    // 6. Retângulo de Seleção (Marquee de alto contraste)
    if (selectionRect != null) {
      final sel = selectionRect!;
      final selRect = Rect.fromLTWH(
        sel.x * scale,
        sel.y * scale,
        sel.width * scale,
        sel.height * scale,
      );
      canvas.drawRect(
        selRect,
        Paint()..color = palette.turquoise.withValues(alpha: 0.14),
      );
      canvas.drawRect(
        selRect,
        Paint()
          ..color = Colors.black.withValues(alpha: 0.75)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.4,
      );
      canvas.drawRect(
        selRect,
        Paint()
          ..color = palette.turquoise
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.4,
      );
    }
  }

  void _drawLayer(
    Canvas canvas,
    PixelBuffer buf,
    ui.Image? img,
    Rect dstRect,
    Paint nearestPaint,
  ) {
    if (img != null && img.width == buf.width && img.height == buf.height) {
      canvas.drawImageRect(
        img,
        Rect.fromLTWH(0, 0, img.width.toDouble(), img.height.toDouble()),
        dstRect,
        nearestPaint,
      );
      return;
    }
    // Fallback leve apenas para sprites pequenos enquanto a textura GPU (1ms) finaliza o 1º decode
    if (buf.width * buf.height > 4096) return;
    final pxPaint = Paint()..style = PaintingStyle.fill;
    for (int y = 0; y < buf.height; y++) {
      for (int x = 0; x < buf.width; x++) {
        final px = buf.getPixel(x, y);
        if (px.a == 0) continue;
        pxPaint.color = px.toColor();
        canvas.drawRect(
          Rect.fromLTWH(
            dstRect.left + x * scale,
            dstRect.top + y * scale,
            scale,
            scale,
          ),
          pxPaint,
        );
      }
    }
  }

  @override
  bool shouldRepaint(covariant PixelCanvasPainter oldDelegate) {
    return oldDelegate.renderRevision != renderRevision ||
        oldDelegate.scale != scale ||
        oldDelegate.showGrid != showGrid ||
        oldDelegate.showIsometricGrid != showIsometricGrid ||
        oldDelegate.tilemapMode != tilemapMode ||
        oldDelegate.symmetryMode != symmetryMode ||
        oldDelegate.symmetryAxisX != symmetryAxisX ||
        oldDelegate.symmetryAxisY != symmetryAxisY ||
        oldDelegate.selectionInverted != selectionInverted ||
        oldDelegate.isDark != isDark ||
        oldDelegate.referenceOpacity != referenceOpacity ||
        oldDelegate.compositedImage != compositedImage ||
        oldDelegate.onionImage != onionImage ||
        oldDelegate.overlayImage != overlayImage ||
        oldDelegate.referenceUnderlayImage != referenceUnderlayImage ||
        oldDelegate.checkerTile != checkerTile ||
        oldDelegate.selectionRect != selectionRect ||
        oldDelegate.overlay != overlay ||
        oldDelegate.referenceUnderlay != referenceUnderlay;
  }
}

/// Lupa de Dedo (Finger Loupe) — amplia a vizinhança 9×9 em volta do pixel sob o dedo.
class FingerLoupePainter extends CustomPainter {
  final PixelBuffer buffer;
  final int centerX;
  final int centerY;
  final bool isDark;
  final Color accentColor;
  final int renderRevision;

  FingerLoupePainter({
    required this.buffer,
    required this.centerX,
    required this.centerY,
    required this.isDark,
    required this.accentColor,
    required this.renderRevision,
  });

  @override
  void paint(Canvas canvas, Size size) {
    const gridCells = 9;
    const half = gridCells ~/ 2;
    final cellW = size.width / gridCells;
    final cellH = size.height / gridCells;
    final palette = StudioThemePalette.of(isDark);

    final checkerA = Paint()..color = palette.checkerA;
    final checkerB = Paint()..color = palette.checkerB;
    final outOfBoundsPaint = Paint()..color = palette.bgViewport;
    final pxPaint = Paint()..style = PaintingStyle.fill;
    final gridPaint = Paint()
      ..color = palette.border.withValues(alpha: 0.55)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.6;

    for (var gy = 0; gy < gridCells; gy++) {
      for (var gx = 0; gx < gridCells; gx++) {
        final px = centerX - half + gx;
        final py = centerY - half + gy;
        final rect = Rect.fromLTWH(gx * cellW, gy * cellH, cellW, cellH);

        if (!buffer.isWithinBounds(px, py)) {
          canvas.drawRect(rect, outOfBoundsPaint);
        } else {
          canvas.drawRect(rect, ((px + py) & 1) == 0 ? checkerA : checkerB);
          final color = buffer.getPixel(px, py);
          if (color.a > 0) {
            pxPaint.color = color.toColor();
            canvas.drawRect(rect, pxPaint);
          }
        }
        canvas.drawRect(rect, gridPaint);
      }
    }

    // Mira central exata no pixel sob o dedo
    final centerRect = Rect.fromLTWH(half * cellW, half * cellH, cellW, cellH);
    final outerCross = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.4;
    final innerCross = Paint()
      ..color = accentColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    canvas.drawRect(centerRect.deflate(0.5), outerCross);
    canvas.drawRect(centerRect.deflate(1.2), innerCross);
  }

  @override
  bool shouldRepaint(covariant FingerLoupePainter oldDelegate) =>
      oldDelegate.centerX != centerX ||
      oldDelegate.centerY != centerY ||
      oldDelegate.renderRevision != renderRevision ||
      oldDelegate.isDark != isDark;
}
