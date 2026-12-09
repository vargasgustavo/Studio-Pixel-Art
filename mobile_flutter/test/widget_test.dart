import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pixelforge_mobile/core/assistants_engine.dart';
import 'package:pixelforge_mobile/core/pixel_buffer.dart';
import 'package:pixelforge_mobile/main.dart';
import 'package:pixelforge_mobile/state/editor_controller.dart';

void main() {
  testWidgets(
    'PixelForge Mobile — Renderiza workspace, cria arte 50x50, expande para 75x75 com Undo/Redo e valida .pxforge CRC32',
    (WidgetTester tester) async {
      final ctrl = EditorController();
      await tester.pumpWidget(PixelForgeMobileApp(controller: ctrl));

      // Verifica a Splash Screen multi-estágio (Forja Vetorial & Síntese Pixel-Art 32x32) e avança
      expect(find.byKey(const Key('mobile-pixel-splash-screen')),
          findsOneWidget);
      expect(find.byKey(const Key('mobile-splash-stage-badge')),
          findsOneWidget);
      await tester.pump(const Duration(milliseconds: 250));
      await tester.tap(find.byKey(const Key('btn-skip-mobile-splash')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('mobile-pixel-splash-screen')),
          findsNothing);

      // Verifica Replay da Splash Screen pelo emblema no topo e acessibilidade
      await tester.tap(find.byKey(const Key('btn-replay-mobile-splash')));
      await tester.pump();
      expect(find.byKey(const Key('mobile-pixel-splash-screen')),
          findsOneWidget);
      await tester.tap(find.byKey(const Key('btn-skip-mobile-splash')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('mobile-pixel-splash-screen')),
          findsNothing);

      expect(find.text('Studio Pixel Art'), findsOneWidget);
      expect(find.byKey(const Key('canvas-dimensions-pill')), findsOneWidget);
      expect(find.text('32×32px'), findsOneWidget);

      // 1. Cria um projeto 50x50 e pinta um pixel em (10, 12)
      ctrl.createNewProject(
        name: 'Mobile_50x50',
        newWidth: 50,
        newHeight: 50,
      );
      await tester.pump();
      expect(ctrl.width, 50);
      expect(ctrl.height, 50);
      expect(find.text('50×50px'), findsOneWidget);

      const testColor = RGBA(245, 158, 11);
      ctrl.setPrimaryColor(testColor);
      ctrl.paintSinglePixel(10, 12);
      expect(ctrl.activeCelBuffer.getPixel(10, 12), testColor);

      // 2. Expande o canvas de 50x50 para 75x75 preservando o pixel
      ctrl.resizeCanvas(75, 75);
      await tester.pump();
      expect(ctrl.width, 75);
      expect(ctrl.height, 75);
      expect(find.text('75×75px'), findsOneWidget);
      expect(ctrl.activeCelBuffer.getPixel(10, 12), testColor);

      // 3. Undo restaura 50x50 e Redo restaura 75x75
      ctrl.undo();
      await tester.pump();
      expect(ctrl.width, 50);
      expect(ctrl.height, 50);

      ctrl.redo();
      await tester.pump();
      expect(ctrl.width, 75);
      expect(ctrl.height, 75);
      expect(ctrl.activeCelBuffer.getPixel(10, 12), testColor);

      // 4. Testa Creation Assistant v1 & Animation Assistant v1 no Mobile
      ctrl.generateSilhouette(SilhouetteCategory.humanoid);
      ctrl.applyDirectionalShading(LightDirection.topLeft);
      ctrl.applyAnimationTemplate('walk');
      expect(ctrl.document.frames.length, 4);

      // 4.5. Testa Conversor Imagem Real -> Pixel Art & Guia (Do Lado / Por Baixo / Camada Editável)
      ctrl.loadSampleRealImage('portrait',
          displayMode: ReferenceDisplayMode.both);
      await tester.pump();
      expect(ctrl.hasReferenceImage, isTrue);
      expect(find.byKey(const Key('mobile-reference-side-panel')),
          findsOneWidget);

      ctrl.setReferenceDisplayMode(ReferenceDisplayMode.underlay);
      ctrl.setReferenceSourceMode(ReferenceSourceMode.original);
      await tester.pump();

      final layersBefore = ctrl.document.layers.length;
      ctrl.applyReferenceAsEditableLayer();
      await tester.pump();
      expect(ctrl.document.layers.length, layersBefore + 1);
      ctrl.undo();
      await tester.pump();
      expect(ctrl.document.layers.length, layersBefore);

      // 5. Testa serialização e desserialização .pxforge v1.0.0 com CRC32
      final json = ctrl.exportPxForgeJson();
      expect(json.contains('PXFORGE_STUDIO_PROJECT'), isTrue);

      final ctrl2 = EditorController();
      expect(ctrl2.importPxForgeJson(json), isTrue);
      expect(ctrl2.width, 75);
      expect(ctrl2.height, 75);
      expect(ctrl2.document.frames.length, 4);

      // 6. Valida cálculo de recorte proporcional 1920x1080 -> 40x56 sem distorção e Central de Ajuda Mobile
      final crop1920to40x56 = AssistantsEngine.computeAspectLockedCropRect(
        srcWidth: 1920,
        srcHeight: 1080,
        targetWidth: 40,
        targetHeight: 56,
      );
      expect(crop1920to40x56.width, 771);
      expect(crop1920to40x56.height, 1080);
      expect(crop1920to40x56.x, 575);
      expect(crop1920to40x56.y, 0);

      await tester.tap(find.byKey(const Key('btn-mobile-help')));
      await tester.pumpAndSettle();
      expect(
        find.text('Central de Ajuda & Tutoriais — Studio Pixel Art'),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('btn-close-mobile-help')));
      await tester.pumpAndSettle();

      // 7. Valida Gesto de Pinça (2 dedos) para ampliar o Zoom (Pinch Out) e reduzir o Zoom (Pinch In),
      // além do Toast Flutuante de Feedback ao usuário
      ctrl.resetViewport();
      await tester.pump();
      final initialZoom = ctrl.zoomScale;
      final stageCenter = tester.getCenter(
        find.byKey(const Key('mobile-canvas-stage-gesture')),
      );

      // Pinça abrindo (2 dedos afastando: Zoom In)
      final finger1 = await tester.startGesture(stageCenter - const Offset(20, 0));
      final finger2 = await tester.startGesture(stageCenter + const Offset(20, 0));
      await tester.pump();
      await finger1.moveBy(const Offset(-40, 0));
      await finger2.moveBy(const Offset(40, 0));
      await tester.pump();

      final zoomedInScale = ctrl.zoomScale;
      expect(zoomedInScale, greaterThan(initialZoom));
      expect(find.byKey(const Key('mobile-feedback-toast')), findsOneWidget);

      // Pinça fechando (2 dedos aproximando: Zoom Out)
      await finger1.moveBy(const Offset(50, 0));
      await finger2.moveBy(const Offset(-50, 0));
      await tester.pump();
      expect(ctrl.zoomScale, lessThan(zoomedInScale));

      await finger1.up();
      await finger2.up();
      await tester.pump();
    },
  );
}
