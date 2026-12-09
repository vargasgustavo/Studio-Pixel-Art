import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pixelforge_mobile/core/pixel_buffer.dart';
import 'package:pixelforge_mobile/main.dart';
import 'package:pixelforge_mobile/state/editor_controller.dart';

Future<void> _pumpAndSkipSplash(WidgetTester tester, EditorController ctrl) async {
  await tester.pumpWidget(PixelForgeMobileApp(controller: ctrl));
  await tester.tap(find.byKey(const Key('btn-skip-mobile-splash')));
  await tester.pumpAndSettle();
}

void main() {
  group('Gestos Multi-Toque & Feedback HUD Mobile', () {
    testWidgets('toque de 1 dedo desenha no canvas e pinça de 2 dedos altera zoom sem pintar', (tester) async {
      final ctrl = EditorController();
      await _pumpAndSkipSplash(tester, ctrl);

      const paintColor = RGBA(244, 63, 94);
      ctrl.setPrimaryColor(paintColor);
      ctrl.resetViewport();
      await tester.pump();

      final canvasFinder = find.byKey(const Key('mobile-pixel-canvas'));
      final canvasCenter = tester.getCenter(canvasFinder);

      // 1. Toque simples de 1 dedo no centro do canvas pinta um pixel
      await tester.tapAt(canvasCenter);
      await tester.pump();
      expect(ctrl.canUndo, isTrue);

      final undoBeforePinch = ctrl.undoCount;
      final zoomBeforePinch = ctrl.zoomScale;

      // 2. Pinça de 2 dedos abrindo -> amplia Zoom e cancela traço acidental
      final f1 = await tester.startGesture(canvasCenter - const Offset(18, 0));
      final f2 = await tester.startGesture(canvasCenter + const Offset(18, 0));
      await tester.pump();
      await f1.moveBy(const Offset(-45, 0));
      await f2.moveBy(const Offset(45, 0));
      await tester.pump();

      final zoomAfterPinchOut = ctrl.zoomScale;
      expect(zoomAfterPinchOut, greaterThan(zoomBeforePinch));
      expect(ctrl.undoCount, undoBeforePinch);
      expect(find.byKey(const Key('mobile-feedback-toast')), findsOneWidget);

      // 3. Pinça fechando -> reduz Zoom
      await f1.moveBy(const Offset(55, 0));
      await f2.moveBy(const Offset(-55, 0));
      await tester.pump();
      expect(ctrl.zoomScale, lessThan(zoomAfterPinchOut));

      await f1.up();
      await f2.up();
      await tester.pump();
    });

    testWidgets('toque rápido com 2 dedos dispara Undo e com 3 dedos dispara Redo', (tester) async {
      final ctrl = EditorController();
      await _pumpAndSkipSplash(tester, ctrl);

      const amber = RGBA(245, 158, 11);
      ctrl.setPrimaryColor(amber);
      ctrl.paintSinglePixel(10, 10);
      await tester.pump();
      expect(ctrl.activeCelBuffer.getPixel(10, 10), amber);

      final stageCenter = tester.getCenter(find.byKey(const Key('mobile-canvas-stage-gesture')));

      // Toque rápido com 2 dedos -> Undo
      final g1 = await tester.startGesture(stageCenter - const Offset(15, 0));
      final g2 = await tester.startGesture(stageCenter + const Offset(15, 0));
      await tester.pump(const Duration(milliseconds: 40));
      await g1.up();
      await g2.up();
      await tester.pump();

      expect(ctrl.activeCelBuffer.getPixel(10, 10).a, 0);
      expect(ctrl.canRedo, isTrue);

      // Toque rápido com 3 dedos -> Redo
      final r1 = await tester.startGesture(stageCenter - const Offset(20, 0));
      final r2 = await tester.startGesture(stageCenter);
      final r3 = await tester.startGesture(stageCenter + const Offset(20, 0));
      await tester.pump(const Duration(milliseconds: 40));
      await r1.up();
      await r2.up();
      await r3.up();
      await tester.pump();

      expect(ctrl.activeCelBuffer.getPixel(10, 10), amber);
    });

    testWidgets('long-press captura cor com conta-gotas e banner libera camada bloqueada', (tester) async {
      final ctrl = EditorController();
      await _pumpAndSkipSplash(tester, ctrl);

      const cyan = RGBA(6, 182, 212);
      const red = RGBA(239, 68, 68);
      ctrl.activeCelBuffer.drawRectangle(0, 0, ctrl.width - 1, ctrl.height - 1, cyan, filled: true);
      ctrl.setPrimaryColor(red);
      await tester.pump();

      final canvasCenter = tester.getCenter(find.byKey(const Key('mobile-pixel-canvas')));
      await tester.longPressAt(canvasCenter);
      await tester.pump();
      expect(ctrl.primaryColor, cyan);

      // Bloqueia camada ativa -> exibe banner de desbloqueio rápido
      ctrl.toggleLayerLock(ctrl.activeLayerId);
      await tester.pump();
      expect(find.byKey(const Key('btn-mobile-unlock-layer-banner')), findsOneWidget);

      await tester.tap(find.byKey(const Key('btn-mobile-unlock-layer-banner')));
      await tester.pump();
      expect(ctrl.activeLayer.locked, isFalse);
      expect(find.byKey(const Key('btn-mobile-unlock-layer-banner')), findsNothing);
    });

    testWidgets('diálogo de Exportação expõe GIF89a, Spritesheet e Aseprite (.ase)', (tester) async {
      final ctrl = EditorController();
      await _pumpAndSkipSplash(tester, ctrl);

      ctrl.paintSinglePixel(5, 5);
      await tester.tap(find.byKey(const Key('btn-pxforge-io')));
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('btn-mobile-export-gif')), findsOneWidget);
      expect(find.byKey(const Key('btn-mobile-export-spritesheet-godot')), findsOneWidget);
      expect(find.byKey(const Key('btn-mobile-export-ase')), findsOneWidget);

      await tester.ensureVisible(find.byKey(const Key('btn-mobile-export-gif')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('btn-mobile-export-gif')));
      await tester.pump();
      expect(ctrl.statusMessage.contains('GIF89a'), isTrue);
    });
  });
}
