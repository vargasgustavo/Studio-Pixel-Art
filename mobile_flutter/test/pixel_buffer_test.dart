import 'package:flutter_test/flutter_test.dart';
import 'package:pixelforge_mobile/core/pixel_buffer.dart';

void main() {
  group('RGBA & DirtyRect', () {
    test('converte HEX <-> RGBA, compara igualdade e serializa JSON', () {
      const amber = RGBA(245, 158, 11, 255);
      expect(amber.toHex(), '#F59E0B');
      expect(RGBA.fromHex('#F59E0B'), amber);
      expect(RGBA.fromHex('f59e0b', 128), const RGBA(245, 158, 11, 128));
      expect(RGBA.fromHex('invalid'), isNull);

      final roundTrip = RGBA.fromJson(amber.toJson());
      expect(roundTrip, amber);
      expect(roundTrip.hashCode, amber.hashCode);
    });

    test('DirtyRect.merge calcula união mínima das regiões alteradas', () {
      const a = DirtyRect(x: 2, y: 3, width: 4, height: 5);
      const b = DirtyRect(x: 10, y: 1, width: 2, height: 3);
      final merged = DirtyRect.merge(a, b);
      expect(merged, isNotNull);
      expect(merged!.x, 2);
      expect(merged.y, 1);
      expect(merged.width, 10);
      expect(merged.height, 7);
    });
  });

  group('PixelBuffer — Operações de Desenho & Transformações', () {
    test('bounds, setPixel, getPixel, clone e clear', () {
      final buf = PixelBuffer(16, 16);
      const red = RGBA(244, 63, 94);

      expect(buf.isWithinBounds(0, 0), isTrue);
      expect(buf.isWithinBounds(15, 15), isTrue);
      expect(buf.isWithinBounds(-1, 0), isFalse);
      expect(buf.isWithinBounds(16, 0), isFalse);

      expect(buf.setPixel(-1, 0, red), isNull);
      final dirty = buf.setPixel(4, 5, red);
      expect(dirty, isNotNull);
      expect(buf.getPixel(4, 5), red);
      // Mesmo valor não gera DirtyRect
      expect(buf.setPixel(4, 5, red), isNull);

      final cloned = buf.clone();
      buf.clear();
      expect(buf.getPixel(4, 5), const RGBA(0, 0, 0, 0));
      expect(cloned.getPixel(4, 5), red);
    });

    test('drawBresenhamLine desenha segmentos contínuos em todos os octantes', () {
      final buf = PixelBuffer(16, 16);
      const cyan = RGBA(6, 182, 212);
      buf.drawBresenhamLine(1, 2, 12, 10, cyan);

      expect(buf.getPixel(1, 2), cyan);
      expect(buf.getPixel(12, 10), cyan);
      int painted = 0;
      for (int y = 0; y < 16; y++) {
        for (int x = 0; x < 16; x++) {
          if (buf.getPixel(x, y) == cyan) painted++;
        }
      }
      expect(painted, 12);
    });

    test('drawRectangle e drawEllipse suportam modo contorno e preenchido', () {
      final buf = PixelBuffer(20, 20);
      const c1 = RGBA(250, 204, 21);
      const c2 = RGBA(56, 189, 248);

      buf.drawRectangle(2, 2, 6, 6, c1, filled: false);
      expect(buf.getPixel(2, 2), c1);
      expect(buf.getPixel(6, 6), c1);
      expect(buf.getPixel(4, 4).a, 0);

      buf.drawRectangle(2, 2, 6, 6, c1, filled: true);
      expect(buf.getPixel(4, 4), c1);

      buf.clear();
      buf.drawEllipse(4, 4, 14, 14, c2, filled: true);
      expect(buf.getPixel(9, 9), c2);
      expect(buf.getPixel(0, 0).a, 0);
    });

    test('floodFillIterative preenche área fechada sem vazar e ignora mesma cor', () {
      final buf = PixelBuffer(12, 12);
      const border = RGBA(18, 19, 26);
      const fill = RGBA(16, 185, 129);

      buf.drawRectangle(2, 2, 8, 8, border, filled: false);
      final dirty = buf.floodFillIterative(5, 5, fill);
      expect(dirty, isNotNull);
      expect(dirty!.width, 5);
      expect(dirty.height, 5);
      expect(buf.getPixel(5, 5), fill);
      expect(buf.getPixel(3, 3), fill);
      expect(buf.getPixel(1, 1).a, 0);

      // Repetir com a mesma cor não altera nada
      expect(buf.floodFillIterative(5, 5, fill), isNull);
    });

    test('flipHorizontal, flipVertical, rotate90CW, translateBy e replaceColor', () {
      final buf = PixelBuffer(8, 8);
      const col = RGBA(244, 63, 94);
      const alt = RGBA(168, 85, 247);

      buf.setPixel(1, 2, col);
      buf.flipHorizontal();
      expect(buf.getPixel(6, 2), col);
      expect(buf.getPixel(1, 2).a, 0);

      buf.flipVertical();
      expect(buf.getPixel(6, 5), col);

      buf.rotate90CW();
      // (6, 5) -> (8 - 1 - 5, 6) = (2, 6)
      expect(buf.getPixel(2, 6), col);

      buf.translateBy(1, -2);
      expect(buf.getPixel(3, 4), col);

      final replaced = buf.replaceColor(col, alt);
      expect(replaced, 1);
      expect(buf.getPixel(3, 4), alt);
    });

    test('applyAutoOutline envolve pixels opacos com contorno 4-conectado de 1px', () {
      final buf = PixelBuffer(10, 10);
      const core = RGBA(251, 191, 36);
      const outline = RGBA(18, 19, 26);

      buf.setPixel(5, 5, core);
      final added = buf.applyAutoOutline(outline);
      expect(added, 4);
      expect(buf.getPixel(5, 5), core);
      expect(buf.getPixel(4, 5), outline);
      expect(buf.getPixel(6, 5), outline);
      expect(buf.getPixel(5, 4), outline);
      expect(buf.getPixel(5, 6), outline);
      expect(buf.getPixel(4, 4).a, 0);
    });

    test('computeSymmetryPoints gera pontos espelhados conforme SymmetryMode', () {
      expect(
        PixelBuffer.computeSymmetryPoints(2, 3, 16, 16, SymmetryMode.none).length,
        1,
      );
      expect(
        PixelBuffer.computeSymmetryPoints(2, 3, 16, 16, SymmetryMode.horizontal)
            .map((p) => (p.x, p.y))
            .toList(),
        [(2, 3), (13, 3)],
      );
      expect(
        PixelBuffer.computeSymmetryPoints(2, 3, 16, 16, SymmetryMode.vertical)
            .map((p) => (p.x, p.y))
            .toList(),
        [(2, 3), (2, 12)],
      );
      expect(
        PixelBuffer.computeSymmetryPoints(2, 3, 16, 16, SymmetryMode.both).length,
        4,
      );
    });
  });
}
