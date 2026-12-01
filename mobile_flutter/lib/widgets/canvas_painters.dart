import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../core/pixel_buffer.dart';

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
  final PixelBuffer? referenceUnderlay;
  final double referenceOpacity;
  final PixelBuffer? onion;
  final PixelBuffer? overlay;
  final double scale;
  final bool showGrid;
  final bool isDark;

  PixelCanvasPainter({
    required this.composited,
    this.referenceUnderlay,
    this.referenceOpacity = 0.45,
    this.onion,
    this.overlay,
    required this.scale,
    required this.showGrid,
    required this.isDark,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final w = composited.width;
    final h = composited.height;

    final checkerA = Paint()
      ..color = isDark ? const Color(0xFF161924) : const Color(0xFFF1F5F9);
    final checkerB = Paint()
      ..color = isDark ? const Color(0xFF202534) : const Color(0xFFCBD5E1);
    final pxPaint = Paint()..style = PaintingStyle.fill;

    // 1. Fundo quadriculado alinhado 1:1 com cada pixel real do sprite (com LOD para grades grandes)
    if (scale >= 2.0 && w * h <= 16384) {
      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          final rect = Rect.fromLTWH(x * scale, y * scale, scale, scale);
          canvas.drawRect(rect, ((x + y) & 1) == 0 ? checkerA : checkerB);
        }
      }
    } else {
      canvas.drawRect(Rect.fromLTWH(0, 0, w * scale, h * scale), checkerA);
    }

    // 1.5. Imagem de Referência POR BAIXO do Quadro de Pixel (Tracing / Desenhar por Cima)
    if (referenceUnderlay != null) {
      final ref = referenceUnderlay!;
      final cellW = (w * scale) / ref.width;
      final cellH = (h * scale) / ref.height;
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

    // 2. Onion Skin (se ativo)
    if (onion != null) {
      _drawBuffer(canvas, onion!, pxPaint);
    }

    // 3. Buffer Composto do Frame Ativo
    _drawBuffer(canvas, composited, pxPaint);

    // 4. Overlay de Forma Geométrica em Tempo Real
    if (overlay != null) {
      _drawBuffer(canvas, overlay!, pxPaint);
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
  }

  void _drawBuffer(Canvas canvas, PixelBuffer buf, Paint paint) {
    for (int y = 0; y < buf.height; y++) {
      for (int x = 0; x < buf.width; x++) {
        final px = buf.getPixel(x, y);
        if (px.a == 0) continue;
        paint.color = px.toColor();
        canvas.drawRect(
            Rect.fromLTWH(x * scale, y * scale, scale, scale), paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant PixelCanvasPainter oldDelegate) => true;
}
