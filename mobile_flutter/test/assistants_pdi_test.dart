import 'package:flutter_test/flutter_test.dart';
import 'package:pixelforge_mobile/core/assistants_engine.dart';
import 'package:pixelforge_mobile/core/pdi_engine.dart';
import 'package:pixelforge_mobile/core/pixel_buffer.dart';
import 'package:pixelforge_mobile/core/sprite_document.dart';

void main() {
  group('Creation & Animation Assistants (Offline)', () {
    test('gera silhuetas paramétricas não vazias para todas as 5 categorias', () {
      for (final cat in SilhouetteCategory.values) {
        final buf = AssistantsEngine.generateParametricSilhouette(
          width: 32,
          height: 32,
          category: cat,
          palette: kDefaultPalettes.first.colors,
        );
        int opaque = 0;
        for (int y = 0; y < buf.height; y++) {
          for (int x = 0; x < buf.width; x++) {
            if (buf.getPixel(x, y).a > 0) opaque++;
          }
        }
        expect(opaque, greaterThan(15), reason: 'Categoria ${cat.name} deve desenhar pixels');
      }
    });

    test('diagnostica e auto-corrige pixels órfãos isolados', () {
      final buf = PixelBuffer(16, 16);
      buf.drawRectangle(2, 2, 6, 6, const RGBA(245, 158, 11), filled: true);
      buf.setPixel(12, 12, const RGBA(244, 63, 94)); // órfão isolado

      final issues = AssistantsEngine.analyzePixelArtIssues(buf);
      expect(issues.any((i) => i.type == 'isolated_pixel' && i.x == 12 && i.y == 12), isTrue);

      final fixed = AssistantsEngine.autoFixIssues(buf);
      expect(fixed, 1);
      expect(buf.getPixel(12, 12).a, 0);
      expect(buf.getPixel(4, 4).a, 255);
    });

    test('sombreamento direcional, ciclos de animação, in-between e estabilização do chão', () {
      final base = AssistantsEngine.generateParametricSilhouette(
        width: 24,
        height: 24,
        category: SilhouetteCategory.humanoid,
        palette: kDefaultPalettes.first.colors,
      );
      final shaded = AssistantsEngine.applyGeometricShading(base, LightDirection.topLeft);
      expect(shaded, greaterThan(0));

      for (final tpl in ['walk', 'idle', 'run', 'jump', 'attack', 'hit']) {
        final cycle = AssistantsEngine.generateAnimationCycle(base, tpl);
        expect(cycle.length, 4, reason: 'Ciclo $tpl deve gerar 4 frames');
      }

      final fA = PixelBuffer(16, 16)..drawRectangle(2, 6, 5, 10, const RGBA(255, 120, 0), filled: true);
      final fB = PixelBuffer(16, 16)..drawRectangle(8, 4, 11, 8, const RGBA(255, 120, 0), filled: true);
      final mid = AssistantsEngine.generateDiscreteInBetween(fA, fB);
      int midOpaque = 0;
      for (int y = 0; y < mid.height; y++) {
        for (int x = 0; x < mid.width; x++) {
          if (mid.getPixel(x, y).a > 0) midOpaque++;
        }
      }
      expect(midOpaque, greaterThan(0));

      final shifted = AssistantsEngine.stabilizeGroundLine([fA, fB]);
      expect(shifted, greaterThanOrEqualTo(1));
    });
  });

  group('PdiEngine — K-Means++, Flood-Border, Atkinson, Bayer 4x4 & Crop Proporcional', () {
    test('computeAspectLockedCropRect mantém proporção exata 1920x1080 -> 40x56 e suporta zoom', () {
      final full = PdiEngine.computeAspectLockedCropRect(
        srcWidth: 1920,
        srcHeight: 1080,
        targetWidth: 40,
        targetHeight: 56,
        zoom: 1.0,
      );
      expect(full.width, 771);
      expect(full.height, 1080);
      expect(full.x, 575);
      expect(full.y, 0);

      final zoomed = PdiEngine.computeAspectLockedCropRect(
        srcWidth: 1920,
        srcHeight: 1080,
        targetWidth: 40,
        targetHeight: 56,
        zoom: 2.0,
        normCenterX: 0.25,
        normCenterY: 0.75,
      );
      expect(zoomed.width, lessThan(full.width));
      expect(zoomed.height, lessThan(full.height));
      expect((zoomed.width / zoomed.height), closeTo(40 / 56, 0.02));
    });

    test('removeBackground floodCorners remove fundo branco externo preservando olho branco interno', () {
      final buf = PixelBuffer(16, 16);
      const white = RGBA(255, 255, 255);
      const dark = RGBA(20, 20, 30);
      // Preenche tudo de branco (fundo)
      buf.drawRectangle(0, 0, 15, 15, white, filled: true);
      // Moldura escura fechada no centro
      buf.drawRectangle(4, 4, 11, 11, dark, filled: false);
      // Olho branco fechado dentro da moldura
      buf.setPixel(7, 7, white);

      PdiEngine.removeBackground(buf, MobileBackgroundRemovalMode.floodCorners, 25);

      // Cantos externos viram transparentes
      expect(buf.getPixel(0, 0).a, 0);
      expect(buf.getPixel(15, 15).a, 0);
      // Contorno escuro e pixel branco interno ficam preservados!
      expect(buf.getPixel(4, 4), dark);
      expect(buf.getPixel(7, 7), white);
    });

    test('extractPaletteKMeansPlusPlus separa clusters distintos sem exceder maxColors', () {
      final img = PixelBuffer(20, 20);
      img.drawRectangle(0, 0, 9, 9, const RGBA(240, 30, 50), filled: true);
      img.drawRectangle(10, 0, 19, 9, const RGBA(20, 190, 90), filled: true);
      img.drawRectangle(0, 10, 9, 19, const RGBA(30, 100, 240), filled: true);
      img.drawRectangle(10, 10, 19, 19, const RGBA(250, 220, 30), filled: true);

      final pal = PdiEngine.extractPaletteKMeansPlusPlus(img, maxColors: 4);
      expect(pal.length, 4);
      // Cada cor original deve estar bem representada na paleta extraída
      for (final target in const [
        RGBA(240, 30, 50),
        RGBA(20, 190, 90),
        RGBA(30, 100, 240),
        RGBA(250, 220, 30),
      ]) {
        final nearest = PdiEngine.findNearestPaletteColor(target, pal);
        expect(PdiEngine.colorDistancePerceptual(target, nearest), lessThan(40));
      }
    });

    test('Atkinson e Bayer 4x4 produzem padrões de dithering reais sobre gradiente suave', () {
      // Cria gradiente tonal suave de 48x48
      final grad = PixelBuffer(48, 48);
      for (int y = 0; y < 48; y++) {
        for (int x = 0; x < 48; x++) {
          final t = ((x + y) * 255) ~/ 94;
          grad.setPixel(x, y, RGBA(t, (t * 0.82).round(), (t * 0.55).round()));
        }
      }
      const pal4 = [
        RGBA(18, 14, 10),
        RGBA(95, 78, 52),
        RGBA(175, 145, 96),
        RGBA(248, 210, 142),
      ];

      final flat = PdiEngine.convertImageToPixelArt(
        source: grad,
        targetWidth: 24,
        targetHeight: 24,
        activePalette: pal4,
        options: const MobilePdiOptions(
          quantizeToActivePalette: true,
          ditherMode: MobileDitherMode.none,
          cleanupOrphans: false,
          contrastBoost: 0,
          saturationBoost: 0,
          edgeSharpness: 0,
        ),
      );
      final atkinson = PdiEngine.convertImageToPixelArt(
        source: grad,
        targetWidth: 24,
        targetHeight: 24,
        activePalette: pal4,
        options: const MobilePdiOptions(
          quantizeToActivePalette: true,
          ditherMode: MobileDitherMode.atkinson,
          ditherStrength: 70,
          cleanupOrphans: false,
          contrastBoost: 0,
          saturationBoost: 0,
          edgeSharpness: 0,
        ),
      );
      final bayer4 = PdiEngine.convertImageToPixelArt(
        source: grad,
        targetWidth: 24,
        targetHeight: 24,
        activePalette: pal4,
        options: const MobilePdiOptions(
          quantizeToActivePalette: true,
          ditherMode: MobileDitherMode.bayer4x4,
          ditherStrength: 70,
          cleanupOrphans: false,
          contrastBoost: 0,
          saturationBoost: 0,
          edgeSharpness: 0,
        ),
      );

      int diffFlatAtk = 0;
      int diffFlatBayer = 0;
      for (int y = 0; y < 24; y++) {
        for (int x = 0; x < 24; x++) {
          if (flat.getPixel(x, y) != atkinson.getPixel(x, y)) diffFlatAtk++;
          if (flat.getPixel(x, y) != bayer4.getPixel(x, y)) diffFlatBayer++;
        }
      }
      expect(diffFlatAtk, greaterThan(10));
      expect(diffFlatBayer, greaterThan(10));
    });
  });
}
