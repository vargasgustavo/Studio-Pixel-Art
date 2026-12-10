import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pixelforge_mobile/core/android_file_bridge.dart';
import 'package:pixelforge_mobile/core/app_i18n.dart';
import 'package:pixelforge_mobile/core/pdi_engine.dart';
import 'package:pixelforge_mobile/core/pixel_buffer.dart';
import 'package:pixelforge_mobile/core/png_spritesheet_exporter.dart';
import 'package:pixelforge_mobile/core/pro_tools.dart';
import 'package:pixelforge_mobile/core/reference_auto_draw.dart';
import 'package:pixelforge_mobile/core/studio_v33_engines.dart';
import 'package:pixelforge_mobile/core/studio_v35_engines.dart';
import 'package:pixelforge_mobile/core/studio_v36_engines.dart';
import 'package:pixelforge_mobile/main.dart';
import 'package:pixelforge_mobile/state/editor_controller.dart';
import 'package:pixelforge_mobile/theme/studio_theme.dart';

Future<void> _pumpPastSplash(
  WidgetTester tester,
  EditorController ctrl,
) async {
  await tester.pumpWidget(PixelForgeMobileApp(controller: ctrl));
  await tester.tap(find.byKey(const Key('btn-skip-mobile-splash')));
  await tester.pumpAndSettle();
}

void main() {
  tearDown(() {
    AndroidFileBridge.testPickOverride = null;
    AndroidFileBridge.testSaveOverride = null;
  });

  group('Correções Críticas & Estilização do APK (Paridade Desktop)', () {
    test('stampBrush 2px e 4px usa offset (size - 1) ~/ 2 idêntico ao Desktop', () {
      final buf = PixelBuffer(10, 10);
      const coral = RGBA(244, 63, 94);
      buf.stampBrush(5, 5, 2, coral);
      expect(buf.getPixel(5, 5), coral);
      expect(buf.getPixel(6, 5), coral);
      expect(buf.getPixel(5, 6), coral);
      expect(buf.getPixel(6, 6), coral);
      expect(buf.getPixel(4, 5).a, 0);
      expect(buf.getPixel(5, 4).a, 0);
    });

    test('referência em modo Original aplica recorte efetivo sem distorcer 16:9 em 1:1', () {
      final ctrl = EditorController();
      ctrl.createNewProject(name: 'Square32', newWidth: 32, newHeight: 32);
      final widePhoto = PixelBuffer(160, 90);
      widePhoto.drawRectangle(0, 0, 159, 89, const RGBA(6, 182, 212), filled: true);
      ctrl.loadReferenceImageBuffer(widePhoto, 'Foto_16_9');
      ctrl.setReferenceSourceMode(ReferenceSourceMode.original);

      final activeRef = ctrl.activeReferenceBuffer!;
      // Recorte aspect-locked de 160x90 para grade 32x32 deve ser 90x90 (1:1), não 160x90!
      expect(activeRef.width, equals(90));
      expect(activeRef.height, equals(90));

      // Ao aplicar zoom de recorte 2x, o recorte original reduz para 45x45
      ctrl.setReferenceCrop(zoom: 2.0);
      final zoomedRef = ctrl.activeReferenceBuffer!;
      expect(zoomedRef.width, equals(45));
      expect(zoomedRef.height, equals(45));
      ctrl.dispose();
    });

    test('setZoomScale com pivô focal mantém o ponto sob os dedos fixo no viewport', () {
      final ctrl = EditorController();
      ctrl.zoomScale = 4.0;
      ctrl.panOffset = Offset.zero;

      // Ponto focal em (80, -40) relativo ao centro do stage, dobrando o zoom para 8.0
      ctrl.setZoomScale(
        8.0,
        focalLocalOffset: const Offset(80, -40),
      );
      expect(ctrl.zoomScale, equals(8.0));
      // panOffset_new = focal - (focal - 0) * 2 = -focal = (-80, 40)
      expect(ctrl.panOffset.dx, closeTo(-80.0, 0.01));
      expect(ctrl.panOffset.dy, closeTo(40.0, 0.01));
      ctrl.dispose();
    });

    test('importRealImageBytes decodifica PNG real e converte para Pixel Art', () async {
      final ctrl = EditorController();
      final src = PixelBuffer(24, 16);
      src.drawRectangle(0, 0, 23, 15, const RGBA(244, 63, 94), filled: true);
      final pngBytes = PngSpritesheetExporter.encodePngRgba(src, scale: 1);

      final ok = await ctrl.importRealImageBytes(pngBytes, 'minha_foto.png');
      expect(ok, isTrue);
      expect(ctrl.hasReferenceImage, isTrue);
      expect(ctrl.referenceImageName, equals('minha_foto'));
      expect(ctrl.referenceOriginalBuffer!.width, equals(24));
      expect(ctrl.referenceOriginalBuffer!.height, equals(16));
      ctrl.dispose();
    });

    testWidgets('Abrir Galeria importa foto real via SAF e Spritesheet Godot salva PNG + JSON', (tester) async {
      final ctrl = EditorController();
      await _pumpPastSplash(tester, ctrl);

      // 1. Prepara PNG real retornado pela ponte nativa Android
      final samplePhoto = PixelBuffer(20, 20);
      samplePhoto.drawRectangle(0, 0, 19, 19, const RGBA(16, 185, 129), filled: true);
      final pngBytes = PngSpritesheetExporter.encodePngRgba(samplePhoto, scale: 1);

      List<String>? requestedMimes;
      AndroidFileBridge.testPickOverride = (mimes) async {
        requestedMimes = mimes;
        return NativeIoResult.ok(
          PickedNativeFile(name: 'galeria_heroi.png', bytes: pngBytes),
        );
      };

      await tester.runAsync(() async {
        await tester.tap(find.byKey(const Key('btn-mobile-import-real-image')));
        // Aguarda a decodificação assíncrona real do PNG em dart:ui
        for (int i = 0; i < 20 && !ctrl.hasReferenceImage; i++) {
          await Future<void>.delayed(const Duration(milliseconds: 25));
        }
      });
      await tester.pumpAndSettle();

      expect(requestedMimes, contains('image/png'));
      expect(ctrl.hasReferenceImage, isTrue);
      expect(ctrl.referenceImageName, equals('galeria_heroi'));

      // 2. Exportação Spritesheet Godot grava TANTO o PNG quanto o JSON reais
      final savedFiles = <(String name, String mime, int size)>[];
      AndroidFileBridge.testSaveOverride = (name, mime, bytes) async {
        savedFiles.add((name, mime, bytes.length));
        return NativeIoResult.ok(
          SavedNativeFile(name: name, uri: 'content://downloads/$name'),
        );
      };

      await tester.tap(find.byKey(const Key('btn-pxforge-io')));
      await tester.pumpAndSettle();
      await tester.ensureVisible(
          find.byKey(const Key('btn-mobile-export-spritesheet-godot')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('btn-mobile-export-spritesheet-godot')));
      await tester.pumpAndSettle();

      expect(savedFiles.any((f) => f.$2 == 'image/png' && f.$3 > 32), isTrue);
      expect(savedFiles.any((f) => f.$2 == 'application/json' && f.$3 > 20), isTrue);
    });

    testWidgets('Toast não bloqueia o canvas ao abrir e desaparece automaticamente após 2.6s', (tester) async {
      final ctrl = EditorController();
      await _pumpPastSplash(tester, ctrl);

      // Ao abrir o estúdio, toast não deve nascer travado cobrindo o canvas
      expect(find.byKey(const Key('mobile-feedback-toast')), findsNothing);

      // Ao disparar uma ação (zoom), toast aparece imediatamente
      ctrl.zoomIn();
      await tester.pump();
      expect(find.byKey(const Key('mobile-feedback-toast')), findsOneWidget);

      // Após 2.7s, desaparece automaticamente
      await tester.pump(const Duration(milliseconds: 2700));
      expect(find.byKey(const Key('mobile-feedback-toast')), findsNothing);
    });

    testWidgets('Tema Claro respeita paleta Slate Clean na Central de Ajuda mesmo em paisagem 640x360', (tester) async {
      tester.view.physicalSize = const Size(640, 360);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final ctrl = EditorController();
      ctrl.toggleTheme(); // Light mode
      await _pumpPastSplash(tester, ctrl);

      final helpBtn = find.byKey(const Key('btn-mobile-help'));
      await tester.ensureVisible(helpBtn);
      await tester.pumpAndSettle();
      await tester.tap(helpBtn);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);

      final alert = tester.widget<AlertDialog>(find.byType(AlertDialog));
      expect(alert.backgroundColor, equals(StudioThemePalette.light.bgPanel));

      await tester.tap(find.byKey(const Key('btn-close-mobile-help')));
      await tester.pumpAndSettle();

      // Recolher Timeline e Inspetor libera área do canvas sem erros
      final toggleTl = find.byKey(const Key('btn-toggle-timeline'));
      await tester.ensureVisible(toggleTl);
      await tester.tap(toggleTl);
      final toggleInsp = find.byKey(const Key('btn-toggle-inspector'));
      await tester.ensureVisible(toggleInsp);
      await tester.tap(toggleInsp);
      await tester.pump();
      expect(find.byKey(const Key('btn-play-pause')), findsNothing);
      expect(find.byKey(const Key('inspector-tab-0')), findsNothing);
      expect(tester.takeException(), isNull);
    });

    test('Seleção Retangular suporta Copiar, Recortar, Mover região selecionada, Colar e Undo', () {
      final ctrl = EditorController();
      ctrl.createNewProject(name: 'SelTest', newWidth: 16, newHeight: 16);
      const coral = RGBA(244, 63, 94);
      ctrl.setPrimaryColor(coral);
      ctrl.paintSinglePixel(2, 2);
      ctrl.paintSinglePixel(3, 3);

      // Seleciona região (2,2)..(3,3)
      ctrl.setActiveTool(MobileToolId.selectRect);
      ctrl.beginStroke(2, 2);
      ctrl.updateStroke(3, 3);
      ctrl.endStroke();
      expect(ctrl.selectionRect, isNotNull);
      expect(ctrl.selectionRect!.width, equals(2));
      expect(ctrl.selectionRect!.height, equals(2));

      // Copia e recorta
      ctrl.copySelection();
      expect(ctrl.hasSelectionClipboard, isTrue);
      ctrl.cutSelection();
      expect(ctrl.activeCelBuffer.getPixel(2, 2).a, equals(0));
      expect(ctrl.activeCelBuffer.getPixel(3, 3).a, equals(0));

      // Cola novamente e move apenas a seleção +4 em X
      ctrl.pasteSelection();
      expect(ctrl.activeCelBuffer.getPixel(2, 2), equals(coral));
      ctrl.setActiveTool(MobileToolId.move);
      ctrl.beginStroke(2, 2);
      ctrl.updateStroke(6, 2);
      ctrl.endStroke();
      expect(ctrl.activeCelBuffer.getPixel(2, 2).a, equals(0));
      expect(ctrl.activeCelBuffer.getPixel(6, 2), equals(coral));
      expect(ctrl.activeCelBuffer.getPixel(7, 3), equals(coral));

      // Undo restaura antes do movimento
      ctrl.undo();
      expect(ctrl.activeCelBuffer.getPixel(2, 2), equals(coral));
      ctrl.dispose();
    });

    test('Camadas completas: Opacidade, Blend Mode, Renomear, Duplicar, Reordenar e Mesclar Abaixo', () {
      final ctrl = EditorController();
      ctrl.createNewProject(name: 'LayersFull', newWidth: 16, newHeight: 16);
      const red = RGBA(200, 40, 40);
      const blue = RGBA(40, 80, 220);

      ctrl.setPrimaryColor(red);
      ctrl.paintSinglePixel(4, 4);
      ctrl.renameLayer(ctrl.activeLayerId, 'Base');
      expect(ctrl.activeLayer.name, equals('Base'));

      // Duplica camada e altera blend mode + opacidade
      ctrl.duplicateActiveLayer();
      expect(ctrl.document.layers.length, equals(2));
      expect(ctrl.activeLayer.name, equals('Base (Cópia)'));
      ctrl.setLayerBlendMode(ctrl.activeLayerId, 'multiply');
      ctrl.setLayerOpacity(ctrl.activeLayerId, 50);
      expect(ctrl.activeLayer.blendMode, equals('multiply'));
      expect(ctrl.activeLayer.opacity, equals(50));

      // Pinta outro pixel na camada superior e testa Descer / Subir
      ctrl.setPrimaryColor(blue);
      ctrl.paintSinglePixel(5, 5);
      final topId = ctrl.activeLayerId;
      ctrl.moveActiveLayerDown();
      expect(ctrl.document.layers.last.id, equals(topId));
      ctrl.moveActiveLayerUp();
      expect(ctrl.document.layers.first.id, equals(topId));

      // Mescla abaixo preservando pixels de ambas as camadas
      ctrl.mergeActiveLayerDown();
      expect(ctrl.document.layers.length, equals(1));
      expect(ctrl.activeCelBuffer.getPixel(4, 4).a, equals(255));
      expect(ctrl.activeCelBuffer.getPixel(5, 5).a, greaterThan(0));

      // Undo desfaz a mesclagem restaurando 2 camadas
      ctrl.undo();
      expect(ctrl.document.layers.length, equals(2));
      ctrl.dispose();
    });

    test('Quantize K-Means++ e Timeline (Ping-Pong, Reverse, Loop e Duração)', () {
      final ctrl = EditorController();
      ctrl.createNewProject(name: 'QuantAnim', newWidth: 16, newHeight: 16);
      for (int i = 0; i < 16; i++) {
        ctrl.activeCelBuffer.setPixel(i, 0, RGBA(i * 16, 255 - i * 16, 120));
      }
      ctrl.quantizeActiveCel(maxColors: 4);
      final distinct = <RGBA>{};
      for (int i = 0; i < 16; i++) {
        distinct.add(ctrl.activeCelBuffer.getPixel(i, 0));
      }
      expect(distinct.length, lessThanOrEqualTo(4));

      // Timeline controles
      ctrl.addFrame();
      ctrl.addFrame();
      ctrl.setActiveFrameDuration(180);
      expect(ctrl.activeFrame.durationMs, equals(180));
      ctrl.cyclePlaybackDirection();
      expect(ctrl.playbackDirection, equals(PlaybackDirection.reverse));
      ctrl.cyclePlaybackDirection();
      expect(ctrl.playbackDirection, equals(PlaybackDirection.pingPong));
      ctrl.toggleLoopPlayback();
      expect(ctrl.loopPlayback, isFalse);
      ctrl.dispose();
    });

    testWidgets('UI expõe Preview Ao Vivo, Duração de Frame e Círculo Cromático com HEX', (tester) async {
      final ctrl = EditorController();
      await _pumpPastSplash(tester, ctrl);

      // Abre Preview Ao Vivo
      final previewBtn = find.byKey(const Key('btn-mobile-live-preview'));
      await tester.ensureVisible(previewBtn);
      await tester.tap(previewBtn);
      await tester.pump();
      expect(find.byKey(const Key('mobile-live-preview-panel')), findsOneWidget);

      // Ajusta duração do frame via modal
      final durBtn = find.byKey(const Key('btn-mobile-frame-duration'));
      await tester.ensureVisible(durBtn);
      await tester.tap(durBtn);
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('input-frame-duration-ms')), '220');
      await tester.tap(find.byKey(const Key('btn-confirm-frame-duration')));
      await tester.pumpAndSettle();
      expect(ctrl.activeFrame.durationMs, equals(220));

      // Abre Círculo Cromático na aba Paleta e digita código HEX direto
      await tester.tap(find.byKey(const Key('inspector-tab-1')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Círculo Cromático'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('input-chromatic-hex')), '#06B6D4');
      await tester.pump();
      expect(ctrl.primaryColor, equals(const RGBA(6, 182, 212)));
    });

    testWidgets('Conta-gotas captura cores da imagem de referência (Por Baixo e Do Lado) mesmo com camada bloqueada', (tester) async {
      final ctrl = EditorController();
      ctrl.createNewProject(name: 'RefDropperMobile', newWidth: 16, newHeight: 16);
      const refColor = RGBA(6, 182, 212);
      final refBuf = PixelBuffer(32, 32);
      refBuf.drawRectangle(0, 0, 31, 31, refColor, filled: true);
      ctrl.loadReferenceImageBuffer(
        refBuf,
        'Ref_Turquesa',
        displayMode: ReferenceDisplayMode.both,
      );
      ctrl.setReferenceSourceMode(ReferenceSourceMode.original);

      // Bloqueia camada ativa e troca cor primária para outra
      ctrl.setPrimaryColor(const RGBA(255, 0, 0));
      ctrl.toggleLayerLock(ctrl.activeLayerId);

      // 1. Conta-gotas no canvas transparente (referência Por Baixo) funciona mesmo bloqueado
      ctrl.setActiveTool(MobileToolId.eyedropper);
      ctrl.beginStroke(5, 5);
      ctrl.endStroke();
      expect(ctrl.primaryColor, equals(refColor));

      // 2. Toque na imagem de referência lateral ("Do Lado") captura cor primária diretamente
      ctrl.setPrimaryColor(const RGBA(20, 20, 20));
      await _pumpPastSplash(tester, ctrl);
      final sideRefFinder = find.byKey(const Key('mobile-reference-side-canvas-gesture'));
      expect(sideRefFinder, findsOneWidget);
      await tester.tap(sideRefFinder);
      await tester.pump();
      expect(ctrl.primaryColor, equals(refColor));

      // 3. Long-press na referência lateral captura na cor secundária
      ctrl.setSecondaryColor(const RGBA(10, 10, 10));
      await tester.longPress(sideRefFinder);
      await tester.pump();
      expect(ctrl.secondaryColor, equals(refColor));
    });

    testWidgets('Laboratório Interativo de Gestos na Central de Ajuda detecta gestos ao vivo', (tester) async {
      final ctrl = EditorController();
      await _pumpPastSplash(tester, ctrl);

      final helpBtn = find.byKey(const Key('btn-mobile-help'));
      await tester.ensureVisible(helpBtn);
      await tester.tap(helpBtn);
      await tester.pumpAndSettle();

      // Muda para aba "Treinar Gestos (Ao Vivo)"
      await tester.tap(find.byKey(const Key('mobile-help-tab-1')));
      await tester.pumpAndSettle();

      final arena = find.byKey(const Key('mobile-gesture-playground-arena'));
      expect(arena, findsOneWidget);
      expect(find.textContaining('(0/5)'), findsOneWidget);

      // Executa long-press (Conta-gotas ao vivo) na arena
      await tester.longPress(arena);
      await tester.pump();
      expect(find.textContaining('(1/5)'), findsOneWidget);

      // Executa toque duplo (Reset zoom) na arena
      final center = tester.getCenter(arena);
      await tester.tapAt(center);
      await tester.pump(const Duration(milliseconds: 50));
      await tester.tapAt(center);
      await tester.pumpAndSettle();
      expect(find.textContaining('(2/5)'), findsOneWidget);

      await tester.tap(find.byKey(const Key('btn-close-mobile-help')));
      await tester.pumpAndSettle();
    });

    testWidgets('Tema Claro aplica Brightness.light e contrastes corretos em Dialogs e Chips', (tester) async {
      final ctrl = EditorController();
      await _pumpPastSplash(tester, ctrl);

      expect(ctrl.isDarkTheme, isTrue);
      ctrl.toggleTheme();
      await tester.pumpAndSettle();
      expect(ctrl.isDarkTheme, isFalse);

      final ctx = tester.element(find.byType(Scaffold).first);
      final theme = Theme.of(ctx);
      expect(theme.brightness, equals(Brightness.light));
      expect(theme.scaffoldBackgroundColor, equals(StudioThemePalette.light.bgApp));
      expect(theme.dialogTheme.backgroundColor, equals(StudioThemePalette.light.bgPanel));
      expect(theme.chipTheme.backgroundColor, equals(StudioThemePalette.light.bgElevated));
      expect(theme.chipTheme.labelStyle?.color, equals(StudioThemePalette.light.textPrimary));
    });

    testWidgets('Pacote Completo Mobile: Paleta #HEX, 3 Camadas fiéis, Merge, Auto-Desenho Animado e Auto ao Importar', (tester) async {
      final ctrl = EditorController();
      ctrl.createNewProject(name: 'Teste_AutoDraw_Mobile', newWidth: 8, newHeight: 8);

      final refBuf = PixelBuffer(8, 8);
      const dark = RGBA(20, 20, 30);
      const mid = RGBA(200, 60, 80);
      const light = RGBA(250, 240, 180);
      for (var y = 1; y <= 6; y++) {
        for (var x = 1; x <= 6; x++) {
          final isBorder = x == 1 || x == 6 || y == 1 || y == 6;
          final isHi = x == 3 && y == 2;
          refBuf.setPixel(x, y, isBorder ? dark : (isHi ? light : mid));
        }
      }

      ctrl.updateReferencePdiOptions(
        ctrl.referencePdiOptions.copyWith(
          maxColors: 16,
          ditherMode: MobileDitherMode.none,
          contrastBoost: 0,
          saturationBoost: 0,
          edgeSharpness: 0,
          cleanupOrphans: false,
          autoOutline: false,
          downsampleMethod: MobileDownsampleMethod.nearest,
        ),
      );
      ctrl.loadReferenceImageBuffer(
        refBuf,
        'Escudo_Mobile',
        displayMode: ReferenceDisplayMode.both,
      );

      final breakdown = ctrl.referencePaletteBreakdown;
      expect(breakdown.length, greaterThanOrEqualTo(2));
      expect(breakdown.first.hex, matches(RegExp(r'^#[0-9A-F]{6}$')));

      await _pumpPastSplash(tester, ctrl);

      // Faixa de Paleta #HEX da Referência visível e clicável
      expect(find.byKey(const Key('mobile-reference-hex-palette')), findsOneWidget);
      final firstChip = find.byKey(Key('mobile-ref-hex-${breakdown.first.hex}'));
      await tester.ensureVisible(firstChip);
      await tester.tap(firstChip);
      await tester.pump();
      expect(ctrl.primaryColor, equals(breakdown.first.rgba));

      // 1. Separar em 3 Camadas + ocultar underlay automaticamente + fidelidade 100%
      final pixBuf = ctrl.referencePixelatedBuffer!;
      ctrl.drawReferenceToCanvas(
        targetOverride: MobileReferenceDrawTarget.separatedLayers,
        hideUnderlayOverride: true,
      );
      expect(ctrl.document.layers.length, equals(4));
      expect(ctrl.referenceDisplayMode, equals(ReferenceDisplayMode.sideBySide));
      final comp = ctrl.compositedFrameBuffer;
      for (var y = 0; y < 8; y++) {
        for (var x = 0; x < 8; x++) {
          expect(comp.getPixel(x, y), equals(pixBuf.getPixel(x, y)));
        }
      }

      // 1 único Undo desfaz as 3 camadas
      ctrl.undo();
      expect(ctrl.document.layers.length, equals(1));

      // 2. Mesclar na camada ativa preserva pixels existentes em áreas transparentes
      ctrl.setPrimaryColor(const RGBA(0, 255, 0));
      ctrl.beginStroke(0, 0);
      ctrl.endStroke();
      ctrl.drawReferenceToCanvas(
        targetOverride: MobileReferenceDrawTarget.activeLayerMerge,
        hideUnderlayOverride: false,
      );
      expect(ctrl.compositedFrameBuffer.getPixel(0, 0), equals(const RGBA(0, 255, 0)));
      expect(ctrl.compositedFrameBuffer.getPixel(3, 3), equals(pixBuf.getPixel(3, 3)));

      // 3. Auto-Desenho Animado + Concluir Agora + Undo único + Cancelar
      final beforeAnimLayers = ctrl.document.layers.length;
      ctrl.startAnimatedReferenceAutoDraw(
        targetOverride: MobileReferenceDrawTarget.newLayer,
        hideUnderlayOverride: false,
      );
      await tester.pump();
      ctrl.finishAnimatedReferenceAutoDraw();
      await tester.pump();
      expect(ctrl.isAutoDrawingReference, isFalse);
      expect(ctrl.document.layers.length, equals(beforeAnimLayers + 1));
      ctrl.undo();
      expect(ctrl.document.layers.length, equals(beforeAnimLayers));

      ctrl.startAnimatedReferenceAutoDraw(
        targetOverride: MobileReferenceDrawTarget.newLayer,
      );
      ctrl.cancelAnimatedReferenceAutoDraw();
      expect(ctrl.document.layers.length, equals(beforeAnimLayers));

      // 4. Auto-desenhar ao importar
      ctrl.setReferenceDrawSettings(
        autoDrawOnImport: true,
        target: MobileReferenceDrawTarget.newLayer,
      );
      ctrl.loadReferenceImageBuffer(refBuf, 'AutoImport_Mobile');
      expect(ctrl.document.layers.length, equals(beforeAnimLayers + 1));
    });

    testWidgets('Pacote v2.4.0 Mobile: Pixel Perfect, Color Replace, Tilemap 3×3, Lupa de Dedo e Exportação 4x + Fundo Sólido', (tester) async {
      final ctrl = EditorController();
      ctrl.createNewProject(name: 'Teste_Pro_Mobile_v240', newWidth: 8, newHeight: 8);
      await _pumpPastSplash(tester, ctrl);

      // 1. Toggles da TopBar (Pixel Perfect, Tilemap 3×3, Lupa de Dedo)
      expect(ctrl.pixelPerfect, isFalse);
      expect(ctrl.tilemapMode, isFalse);
      expect(ctrl.showFingerLoupe, isTrue);

      final ppBtn = find.byKey(const Key('btn-mobile-pixel-perfect'));
      await tester.ensureVisible(ppBtn);
      await tester.tap(ppBtn);
      await tester.pump();
      expect(ctrl.pixelPerfect, isTrue);

      final tileBtn = find.byKey(const Key('btn-mobile-tilemap'));
      await tester.ensureVisible(tileBtn);
      await tester.tap(tileBtn);
      await tester.pump();
      expect(ctrl.tilemapMode, isTrue);

      // Traço livre com Pixel Perfect remove o canto em "L" (1,0)
      const red = RGBA(220, 40, 60);
      const cyan = RGBA(10, 210, 230);
      ctrl.setActiveTool(MobileToolId.pencil);
      ctrl.setBrushSize(1);
      ctrl.setPrimaryColor(red);
      ctrl.beginStroke(0, 0);
      ctrl.updateStroke(1, 0);
      ctrl.updateStroke(1, 1);
      ctrl.endStroke();
      expect(ctrl.compositedFrameBuffer.getPixel(0, 0), equals(red));
      expect(ctrl.compositedFrameBuffer.getPixel(1, 0).a, equals(0));
      expect(ctrl.compositedFrameBuffer.getPixel(1, 1), equals(red));

      // 2. Color Replace em 3 escopos (frame vs document) + Undo
      ctrl.addFrame();
      ctrl.beginStroke(2, 2);
      ctrl.endStroke();
      ctrl.selectFrame(ctrl.document.frames.first.id);
      ctrl.replaceColorGlobal(
        fromColor: red,
        toColor: cyan,
        scope: MobileReplaceScope.frame,
      );
      expect(ctrl.compositedFrameBuffer.getPixel(0, 0), equals(cyan));
      ctrl.selectFrame(ctrl.document.frames[1].id);
      expect(ctrl.compositedFrameBuffer.getPixel(2, 2), equals(red));
      ctrl.replaceColorGlobal(
        fromColor: red,
        toColor: cyan,
        scope: MobileReplaceScope.document,
      );
      expect(ctrl.compositedFrameBuffer.getPixel(2, 2), equals(cyan));
      ctrl.undo();
      expect(ctrl.compositedFrameBuffer.getPixel(2, 2), equals(red));

      // 3. Exportação PNG e GIF escalada 4x (32×32) com fundo sólido
      const solidBg = RGBA(20, 16, 28);
      final png4x = ctrl.exportActiveFramePngBytes(scale: 4, backgroundColor: solidBg);
      // IHDR width/height bytes 16..23 (big-endian)
      final pngW = (png4x[16] << 24) | (png4x[17] << 16) | (png4x[18] << 8) | png4x[19];
      final pngH = (png4x[20] << 24) | (png4x[21] << 16) | (png4x[22] << 8) | png4x[23];
      expect(pngW, equals(32));
      expect(pngH, equals(32));

      final gif4x = ctrl.exportAnimatedGifBytes(scale: 4, backgroundColor: solidBg);
      final gifW = gif4x[6] | (gif4x[7] << 8);
      final gifH = gif4x[8] | (gif4x[9] << 8);
      expect(gifW, equals(32));
      expect(gifH, equals(32));
    });

    testWidgets('Redesign Pocket Clean v3.0.0 Mobile: TopBar enxuta, Opções do Estúdio e dica no canvas vazio', (tester) async {
      final ctrl = EditorController();
      await _pumpPastSplash(tester, ctrl);

      // Dica inicial discreta aparece no canvas vazio
      expect(find.byKey(const Key('mobile-empty-canvas-hint')), findsOneWidget);

      // Menu "Opções do Estúdio" abre Bottom Sheet clara em português
      final moreBtn = find.byKey(const Key('btn-mobile-more-menu'));
      expect(moreBtn, findsOneWidget);
      await tester.tap(moreBtn);
      await tester.pumpAndSettle();

      expect(find.text('Opções do Estúdio'), findsOneWidget);
      expect(find.text('Grade de Pixels'), findsOneWidget);
      expect(find.text('Lupa de Dedo (9×9)'), findsOneWidget);

      // Alternar Lupa de Dedo dentro do menu funciona
      await tester.tap(find.byKey(const Key('btn-mobile-finger-loupe')));
      await tester.pumpAndSettle();
      expect(ctrl.showFingerLoupe, isFalse);
    });

    test('Super Pacote Pro v3.1.0 Mobile: 6 paletas clássicas, Shading, Dither, Varinha, Carimbo, Radial 8x, Iso 2:1, Linked Cels, GIF/Spritesheet, Timelapse e Galeria', () {
      final ctrl = EditorController();
      ctrl.createNewProject(name: 'Mobile_Pro_v310', newWidth: 16, newHeight: 16);

      // 1. 6 paletas clássicas embutidas
      final palIds = ctrl.palettes.map((p) => p.id).toSet();
      expect(palIds.contains('classic-pico8-16'), isTrue);
      expect(palIds.contains('classic-sweetie16'), isTrue);
      expect(palIds.contains('classic-endesga32'), isTrue);
      expect(palIds.contains('classic-apollo'), isTrue);
      expect(palIds.contains('classic-gb-pocket'), isTrue);
      expect(palIds.contains('classic-resurrect32'), isTrue);

      // 2. Simetria Radial 8x (Mandala)
      const blue = RGBA(40, 120, 220, 255);
      const gold = RGBA(245, 190, 40, 255);
      ctrl.setPrimaryColor(blue);
      ctrl.setSecondaryColor(gold);
      ctrl.symmetryMode = SymmetryMode.radial8;
      ctrl.beginStroke(2, 5);
      ctrl.endStroke();
      expect(ctrl.compositedFrameBuffer.getPixel(2, 5), equals(blue));
      expect(ctrl.compositedFrameBuffer.getPixel(13, 10), equals(blue));

      // 3. Shading Brush (Luz +) clareia o pixel existente
      ctrl.symmetryMode = SymmetryMode.none;
      ctrl.setBrushInkMode(MobileBrushInkMode.shadeLighten);
      ctrl.beginStroke(2, 5);
      ctrl.endStroke();
      final shaded = ctrl.compositedFrameBuffer.getPixel(2, 5);
      expect(shaded.a, equals(255));
      expect(shaded.r + shaded.g + shaded.b, greaterThan(blue.r + blue.g + blue.b));

      // 4. Dither 50% alterna cor primária e secundária em xadrez
      ctrl.setBrushInkMode(MobileBrushInkMode.dither50);
      ctrl.setBrushSize(2);
      ctrl.beginStroke(8, 8);
      ctrl.endStroke();
      expect(
        ctrl.compositedFrameBuffer.getPixel(8, 8) !=
            ctrl.compositedFrameBuffer.getPixel(9, 8),
        isTrue,
      );
      ctrl.setBrushInkMode(MobileBrushInkMode.normal);
      ctrl.setBrushSize(1);

      // 5. Varinha Mágica + Flip na Seleção + Carimbo (Custom Brush)
      ctrl.setPrimaryColor(gold);
      ctrl.beginStroke(0, 0);
      ctrl.endStroke();
      ctrl.beginStroke(1, 0);
      ctrl.endStroke();
      ctrl.setActiveTool(MobileToolId.magicWand);
      ctrl.beginStroke(0, 0);
      expect(ctrl.selectionRect?.width, equals(2));
      expect(ctrl.selectionRect?.height, equals(1));
      expect(ctrl.captureSelectionAsCustomBrush(), isTrue);
      expect(ctrl.hasCustomBrush, isTrue);
      ctrl.beginStroke(10, 10);
      ctrl.endStroke();
      expect(ctrl.compositedFrameBuffer.getPixel(10, 10), equals(gold));
      ctrl.clearCustomBrush();

      // 6. Grade Isométrica 2:1
      ctrl.toggleIsometricGrid();
      expect(ctrl.showIsometricGrid, isTrue);

      // 7. Linked Cels sincronizam entre frames
      ctrl.toggleLayerLinked(ctrl.activeLayerId);
      ctrl.addFrame();
      ctrl.setPrimaryColor(blue);
      ctrl.beginStroke(15, 15);
      ctrl.endStroke();
      ctrl.selectFrame(ctrl.document.frames.first.id);
      expect(ctrl.compositedFrameBuffer.getPixel(15, 15), equals(blue));

      // 8. Exportar Timelapse GIF + Importar GIF animado (round-trip)
      final tlBytes = ctrl.exportTimelapseGifBytes(scale: 2);
      expect(tlBytes.length, greaterThan(64));
      expect(ctrl.importAnimatedGifBytes(tlBytes, name: 'RoundTrip_Mobile'), isTrue);
      expect(ctrl.document.frames.length, greaterThanOrEqualTo(1));

      // 9. Fatiar Spritesheet PNG (2×1)
      final pngBytes = ctrl.exportActiveFramePngBytes(scale: 1);
      expect(ctrl.importSpritesheetPngBytes(pngBytes, 2, 1, name: 'Fatiado_Mobile'), isTrue);
      expect(ctrl.document.frames.length, equals(2));

      // 10. Galeria Visual (Salvar, Duplicar, Abrir, Excluir)
      final item = ctrl.saveCurrentToGallery();
      expect(item.thumbnailPng.length, greaterThan(32));
      expect(ctrl.galleryProjects.length, equals(1));
      ctrl.duplicateGalleryEntry(item.id);
      expect(ctrl.galleryProjects.length, equals(2));
      expect(ctrl.openProjectFromGallery(item.id), isTrue);
      ctrl.deleteGalleryEntry(item.id);
      expect(ctrl.galleryProjects.any((g) => g.id == item.id), isFalse);
    });

    test('Mega Pacote v3.2.0 Mobile: Alpha Lock, Gradiente Dither, Curva Bézier, Eixo Simetria, Skins HSL, Rampas, Tolerância/Inverter Seleção, Tweening, Auto-Trim, Preview CRT, Tilemap Painter e Histórico Visual', () {
      final ctrl = EditorController();
      ctrl.createNewProject(name: 'Mobile_Mega_v320', newWidth: 16, newHeight: 16);

      const red = RGBA(220, 50, 50, 255);
      const blue = RGBA(40, 120, 240, 255);
      const nearRed = RGBA(210, 55, 55, 255);

      // 1. Alpha Lock
      ctrl.setPrimaryColor(red);
      ctrl.beginStroke(4, 4);
      ctrl.endStroke();
      ctrl.toggleLayerAlphaLock(ctrl.activeLayerId);
      ctrl.setPrimaryColor(blue);
      ctrl.beginStroke(4, 4);
      ctrl.endStroke();
      ctrl.beginStroke(5, 5);
      ctrl.endStroke();
      expect(ctrl.compositedFrameBuffer.getPixel(4, 4), equals(blue));
      expect(ctrl.compositedFrameBuffer.getPixel(5, 5).a, equals(0));
      ctrl.toggleLayerAlphaLock(ctrl.activeLayerId);

      // 2. Eixo de Simetria Arrastável
      ctrl.symmetryMode = SymmetryMode.horizontal;
      ctrl.setSymmetryAxis(3, null);
      ctrl.beginStroke(2, 2);
      ctrl.endStroke();
      expect(ctrl.compositedFrameBuffer.getPixel(2, 2), equals(blue));
      expect(ctrl.compositedFrameBuffer.getPixel(4, 2), equals(blue));
      ctrl.symmetryMode = SymmetryMode.none;
      ctrl.resetSymmetryAxis();

      // 3. Gradiente Pixel Art (Linear + Bayer Dither)
      ctrl.setPrimaryColor(red);
      ctrl.setSecondaryColor(blue);
      ctrl.setActiveTool(MobileToolId.gradient);
      ctrl.setGradientMode(MobileGradientMode.linear);
      ctrl.beginStroke(0, 0);
      ctrl.updateStroke(15, 0);
      ctrl.endStroke();
      expect(ctrl.compositedFrameBuffer.getPixel(0, 0), equals(red));
      expect(ctrl.compositedFrameBuffer.getPixel(15, 0), equals(blue));

      // 4. Curva Bézier
      ctrl.clearActiveCel();
      ctrl.setActiveTool(MobileToolId.curve);
      ctrl.setCurveBendPercent(60);
      ctrl.beginStroke(1, 8);
      ctrl.updateStroke(14, 8);
      ctrl.endStroke();
      expect(ctrl.compositedFrameBuffer.getPixel(1, 8), equals(red));
      expect(ctrl.compositedFrameBuffer.getPixel(14, 8), equals(red));

      // 5. Tolerância Varinha + Inverter Seleção
      ctrl.clearActiveCel();
      ctrl.setActiveTool(MobileToolId.pencil);
      ctrl.setPrimaryColor(red);
      ctrl.beginStroke(1, 1);
      ctrl.endStroke();
      ctrl.setPrimaryColor(nearRed);
      ctrl.beginStroke(2, 1);
      ctrl.endStroke();
      ctrl.setPrimaryColor(blue);
      ctrl.beginStroke(10, 10);
      ctrl.endStroke();
      ctrl.setFillTolerance(20);
      ctrl.setActiveTool(MobileToolId.magicWand);
      ctrl.beginStroke(1, 1);
      expect(ctrl.selectionRect?.width, equals(2));
      ctrl.invertSelection();
      ctrl.deleteSelection();
      expect(ctrl.compositedFrameBuffer.getPixel(1, 1), equals(red));
      expect(ctrl.compositedFrameBuffer.getPixel(10, 10).a, equals(0));
      ctrl.clearSelection();

      // 6. Gerador de Rampas Hue-Shifting + Skins HSL
      final ramp5 = ctrl.generateColorRampToPalette(steps: 5, baseColor: red);
      expect(ramp5.length, equals(5));
      final hslChanged = ctrl.adjustHslColors(
        hueShiftDeg: 120,
        satDelta: 0,
        lightDelta: 0,
        scope: MobileReplaceScope.cel,
      );
      expect(hslChanged, greaterThanOrEqualTo(2));
      expect(ctrl.compositedFrameBuffer.getPixel(1, 1) != red, isTrue);

      // 7. Tweening & Partículas (Flutuar 6 frames)
      expect(ctrl.applyTweenAnimationPreset(MobileTweenPreset.float, frameCount: 6), isTrue);
      expect(ctrl.document.frames.length, greaterThanOrEqualTo(6));

      // 8. Spritesheet Auto-Trim
      final bundle = ctrl.exportSpritesheetBundle(
        config: const SpritesheetExportConfig(
          columns: 3,
          trimTransparent: true,
        ),
      );
      expect(bundle.layout.sheetWidth, lessThan(16 * 3));
      expect((bundle.metadata['frames'] as List).first['trimmed'], isTrue);

      // 9. Preview Cenário + CRT + Histórico Visual Jump + Antes/Depois + Tilemap Painter
      ctrl.setPreviewBackdrop(MobilePreviewBackdrop.night);
      ctrl.togglePreviewCrtFilter();
      ctrl.captureCompareBaselineNow();
      ctrl.setComparingBefore(true);
      expect(ctrl.previewBackdrop, equals(MobilePreviewBackdrop.night));
      expect(ctrl.previewCrtFilter, isTrue);
      expect(ctrl.isComparingBefore, isTrue);

      ctrl.jumpToHistoryIndex(0);
      expect(ctrl.undoCount, equals(1));

      final mapBuf = ProToolsEngine.renderTilemapGridToBuffer(
        [ctrl.compositedFrameBuffer],
        [0, -1, 0, 0],
        2,
        2,
      );
      ctrl.applyTilemapMapAsProject(mapBuf, name: 'Fase_Mobile');
      expect(ctrl.width, equals(32));
      expect(ctrl.height, equals(32));
      expect(ctrl.document.name, equals('Fase_Mobile'));
    });

    test(
        'Mega Atualização v3.3.0 Mobile: Texto Pixel, Laço/Polígono, RotSprite/Escala, Filtros, Normal Map 2D + Luz, Paleta Viva, Cleaner, Pastas/Clipping, Áudio Waveform, Game Dev Bundle, Backup .pxbackup e Modo Canhoto',
        () {
      final ctrl = EditorController();
      ctrl.createNewProject(name: 'Teste_Mobile_v330', newWidth: 24, newHeight: 24);
      const red = RGBA(230, 50, 60, 255);
      const blue = RGBA(40, 130, 240, 255);
      const green = RGBA(20, 210, 120, 255);

      // 1. Texto Pixel Art (3x5 + contorno + sombra)
      ctrl.setPrimaryColor(red);
      ctrl.setSecondaryColor(blue);
      ctrl.setPixelTextOptions(
        text: 'HI',
        font: MobilePixelFontId.f3x5,
        outline: true,
        shadow: true,
      );
      ctrl.setActiveTool(MobileToolId.text);
      ctrl.beginStroke(4, 4);
      expect(ctrl.compositedFrameBuffer.getPixel(4, 4), equals(red));

      // 2. Polígono Livre & Laço Livre
      ctrl.clearActiveCel();
      ctrl.toggleShapeFilled(); // filled = true
      ctrl.setActiveTool(MobileToolId.polygon);
      ctrl.beginStroke(4, 4);
      ctrl.updateStroke(14, 4);
      ctrl.updateStroke(14, 14);
      ctrl.updateStroke(4, 14);
      ctrl.endStroke();
      expect(ctrl.compositedFrameBuffer.getPixel(9, 9), equals(red));

      ctrl.setActiveTool(MobileToolId.lasso);
      ctrl.beginStroke(6, 6);
      ctrl.updateStroke(12, 6);
      ctrl.updateStroke(12, 12);
      ctrl.updateStroke(6, 12);
      ctrl.endStroke();
      ctrl.deleteSelection();
      ctrl.clearSelection();
      expect(ctrl.compositedFrameBuffer.getPixel(9, 9).a, equals(0));
      expect(ctrl.compositedFrameBuffer.getPixel(4, 4), equals(red));

      // 3. RotSprite, Escala e Filtros Rápidos
      expect(ctrl.rotateActiveRotSprite(30), isTrue);
      expect(ctrl.scaleActiveRegion(125), isTrue);
      expect(ctrl.applyQuickFinishFilter('drop_shadow'), isTrue);
      expect(ctrl.applyQuickFinishFilter('glow'), isTrue);
      expect(ctrl.applyQuickFinishFilter('double_outline'), isTrue);

      // 4. Cleaner (Orphans & Jaggies)
      ctrl.clearActiveCel();
      ctrl.setActiveTool(MobileToolId.pencil);
      ctrl.setBrushSize(1);
      ctrl.paintSinglePixel(1, 1); // órfão isolado
      ctrl.paintSinglePixel(10, 10);
      ctrl.paintSinglePixel(11, 10);
      ctrl.paintSinglePixel(11, 11);
      ctrl.paintSinglePixel(10, 11);
      final cleaned = ctrl.cleanActiveOrphansAndJaggies();
      expect(cleaned.orphansRemoved, greaterThanOrEqualTo(1));
      expect(ctrl.compositedFrameBuffer.getPixel(1, 1).a, equals(0));

      // 5. Pastas de Camadas & Clipping Mask não-destrutiva
      final baseLayerId = ctrl.activeLayerId;
      ctrl.setLayerGroup(baseLayerId, 'Personagem');
      ctrl.addLayer();
      final topId = ctrl.activeLayerId;
      ctrl.setLayerGroup(topId, 'Personagem');
      ctrl.toggleLayerClippingMask(topId);
      ctrl.setPrimaryColor(green);
      ctrl.paintSinglePixel(10, 10); // sobre base opaca -> verde
      ctrl.paintSinglePixel(2, 2);   // fora da base -> recortado
      expect(ctrl.compositedFrameBuffer.getPixel(10, 10), equals(green));
      expect(ctrl.compositedFrameBuffer.getPixel(2, 2).a, equals(0));

      ctrl.toggleGroupVisibility('Personagem');
      expect(ctrl.document.layers.every((l) => !l.visible), isTrue);
      ctrl.toggleGroupVisibility('Personagem');
      expect(ctrl.document.layers.every((l) => l.visible), isTrue);

      // 6. Paleta Viva (Live Palette Remap)
      final baseSwatch = ctrl.activePalette.colors.first;
      ctrl.setPrimaryColor(baseSwatch);
      ctrl.paintSinglePixel(10, 10);
      ctrl.toggleLivePaletteRemap();
      expect(ctrl.livePaletteRemap, isTrue);
      final remapped = ctrl.remapPaletteColorLive(0, const RGBA(255, 0, 255, 255));
      expect(remapped, greaterThanOrEqualTo(1));
      expect(
        ctrl.compositedFrameBuffer.getPixel(10, 10),
        equals(const RGBA(255, 0, 255, 255)),
      );

      // 7. Normal Map 2D + Luz Dinâmica + Pacote Game Dev 1-Clique
      ctrl.setPreviewDynamicLight(true);
      ctrl.setPreviewLightPosition(0.7, 0.3);
      expect(ctrl.previewDynamicLight, isTrue);
      final nmBytes = ctrl.exportNormalMapPngBytes();
      expect(nmBytes.length, greaterThan(32));
      final gd = ctrl.buildGameDevExportBundle();
      expect(gd.spritesheetPng.length, greaterThan(32));
      expect(gd.normalMapPng.length, greaterThan(32));
      expect(gd.previewGif.length, greaterThan(32));
      expect(gd.manifestJson, contains('Studio Pixel Art'));

      // 8. Áudio na Timeline (Waveform)
      final fakeWav = Uint8List(256);
      fakeWav[0] = 0x52; fakeWav[1] = 0x49; fakeWav[2] = 0x46; fakeWav[3] = 0x46;
      fakeWav[22] = 1; fakeWav[24] = 0x40; fakeWav[25] = 0x1f; fakeWav[34] = 16;
      fakeWav[36] = 0x64; fakeWav[37] = 0x61; fakeWav[38] = 0x74; fakeWav[39] = 0x61;
      fakeWav[40] = 200;
      for (int i = 44; i < 244; i += 2) { fakeWav[i] = 0x00; fakeWav[i + 1] = 0x40; }
      final audioRes = ctrl.loadTimelineAudioBytes(fakeWav, 'fx_jump.wav');
      expect(audioRes.ok, isTrue);
      expect(ctrl.timelineAudioPeaks.isNotEmpty, isTrue);

      // 9. Backup Portátil PC ↔ Celular (.pxbackup)
      ctrl.saveCurrentToGallery();
      final backup = ctrl.exportStudioBackupJson();
      expect(backup, contains('STUDIO_PIXEL_ART_BACKUP'));
      final imp = ctrl.importStudioBackupJson(backup);
      expect(imp.ok, isTrue);

      // 10. Modo Canhoto & Barra de Polegar Customizável
      expect(ctrl.leftHandedMode, isFalse);
      ctrl.toggleLeftHandedMode();
      expect(ctrl.leftHandedMode, isTrue);
      ctrl.setThumbQuickActions(['undo', 'clean', 'swapColors']);
      expect(ctrl.thumbQuickActions.length, equals(3));
      ctrl.executeThumbQuickAction('swapColors');
    });

    testWidgets(
        'Ajuda, Tutoriais & Configurações v3.3.1 Mobile: Opções do Estúdio personaliza Barra de Polegar e abre Manual Studio Pixel Art atualizado',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(412, 915));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final ctrl = EditorController();
      await _pumpPastSplash(tester, ctrl);

      // 1. Abre Opções do Estúdio (Configurações) e personaliza a Barra de Polegar
      final moreBtn = find.byKey(const Key('btn-mobile-more-menu'));
      await tester.ensureVisible(moreBtn);
      await tester.pumpAndSettle();
      await tester.tap(moreBtn);
      await tester.pumpAndSettle();
      final thumbCfg = find.byKey(const Key('btn-mobile-customize-thumb-bar'));
      await tester.ensureVisible(thumbCfg);
      await tester.pumpAndSettle();
      await tester.tap(thumbCfg);
      await tester.pumpAndSettle();

      await tester.tap(find.byKey(const Key('thumb-opt-clean')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('btn-save-thumb-bar')));
      await tester.pumpAndSettle();
      expect(ctrl.thumbQuickActions, contains('clean'));

      // 2. Abre a Central de Ajuda diretamente das Opções do Estúdio e verifica aba Pro v3.3
      await tester.ensureVisible(moreBtn);
      await tester.pumpAndSettle();
      await tester.tap(moreBtn);
      await tester.pumpAndSettle();
      final helpFromOptions = find.byKey(const Key('btn-options-open-help'));
      await tester.ensureVisible(helpFromOptions);
      await tester.pumpAndSettle();
      await tester.tap(helpFromOptions);
      await tester.pumpAndSettle();

      expect(find.text('Central de Ajuda & Tutoriais — Studio Pixel Art'),
          findsOneWidget);
      final proTab = find.byKey(const Key('mobile-help-tab-6'));
      await tester.ensureVisible(proTab);
      await tester.tap(proTab);
      await tester.pumpAndSettle();
      expect(find.textContaining('RotSprite'), findsWidgets);

      await tester.tap(find.byKey(const Key('btn-close-mobile-help')));
      await tester.pumpAndSettle();
    });

    testWidgets(
        'Internacionalização v3.4.0 Mobile: alterna PT-BR ↔ EN-US pelo botão PT/EN e pelas Opções do Estúdio',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(412, 915));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final ctrl = EditorController();
      await _pumpPastSplash(tester, ctrl);

      // 1. Padrão em Português (Brasil) sem termos soltos em inglês
      expect(ctrl.locale, equals(MobileAppLocale.ptBr));
      expect(find.text('Desenhar'), findsOneWidget);
      expect(find.text('Reproduzir'), findsOneWidget);

      // 2. Alterna para English (US) via Opções do Estúdio
      final moreBtn = find.byKey(const Key('btn-mobile-more-menu'));
      await tester.ensureVisible(moreBtn);
      await tester.pumpAndSettle();
      await tester.tap(moreBtn);
      await tester.pumpAndSettle();

      final localeTile = find.byKey(const Key('btn-mobile-locale'));
      await tester.ensureVisible(localeTile);
      await tester.pumpAndSettle();
      await tester.tap(localeTile);
      await tester.pumpAndSettle();

      expect(ctrl.locale, equals(MobileAppLocale.enUs));
      expect(find.text('Studio Options'), findsOneWidget);

      // Fecha a bottom sheet e verifica a UI principal em English (US)
      Navigator.of(tester.element(find.text('Studio Options'))).pop();
      await tester.pumpAndSettle();
      expect(find.text('Draw'), findsOneWidget);
      expect(find.text('Play'), findsOneWidget);

      // 3. Volta para Português (Brasil) via pílula rápida PT/EN
      final localePill = find.byKey(const Key('btn-mobile-locale-pill'));
      await tester.ensureVisible(localePill);
      await tester.pumpAndSettle();
      await tester.tap(localePill);
      await tester.pumpAndSettle();

      expect(ctrl.locale, equals(MobileAppLocale.ptBr));
      expect(find.text('Desenhar'), findsOneWidget);
      expect(find.text('Reproduzir'), findsOneWidget);
    });

    testWidgets(
        'Pacote Completo v3.5.0 Mobile: Selout, Spray + Carimbos, Value Check, Combate FX, Velocidade/Onion Tint, Pivô RotSprite, Busca Rápida, Desafio Retrô, Templates, .ICO/Emotes, SVG/CSS/Código e Auto-Tile 9-Slice',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(412, 915));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final ctrl = EditorController();
      ctrl.createNewProject(name: 'Teste_v350_Mobile', newWidth: 16, newHeight: 16);
      const red = RGBA(220, 50, 60);

      // 1. Selout (Contorno Colorido)
      ctrl.setPrimaryColor(red);
      ctrl.paintSinglePixel(8, 8);
      expect(ctrl.applySelectiveOutlineToActive(), isTrue);
      final seloutPx = ctrl.compositedFrameBuffer.getPixel(7, 8);
      expect(seloutPx.a, equals(255));
      expect(seloutPx, isNot(equals(red)));

      // 2. Spray + Carimbos Prontos
      ctrl.setBrushInkMode(MobileBrushInkMode.spray);
      ctrl.setSprayDensity(60);
      ctrl.beginStroke(4, 4);
      ctrl.endStroke();
      ctrl.selectBuiltinStamp('heart');
      expect(ctrl.activeBuiltinStampId, equals('heart'));
      expect(ctrl.hasCustomBrush, isTrue);
      ctrl.clearCustomBrush();
      ctrl.setBrushInkMode(MobileBrushInkMode.normal);

      // 3. Value Check + 4. Combate FX + 5. Velocidade/Onion Tint + 6. Pivô RotSprite
      ctrl.toggleValueCheckMode();
      expect(ctrl.valueCheckMode, isTrue);
      ctrl.toggleValueCheckMode();

      final fxRes = ctrl.applyCombatFxPreset(MobileCombatFxPreset.hitFlash);
      expect(fxRes.ok, isTrue);
      expect(fxRes.framesAdded, greaterThanOrEqualTo(3));

      ctrl.setPlaybackSpeed(0.5);
      expect(ctrl.playbackSpeed, equals(0.5));
      ctrl.setOnionSkinTintPreset(MobileOnionTintPreset.greenPurple);
      expect(ctrl.onionSkinTintPreset, equals(MobileOnionTintPreset.greenPurple));

      ctrl.setLayerPivot(ctrl.activeLayerId, 8, 12);
      expect(ctrl.activeLayer.pivotY, equals(12));
      expect(ctrl.rotateActiveRotSprite(15), isTrue);

      // 8. Desafio Retrô + 9. Templates Prontos
      ctrl.setRetroConsoleProfile(MobileRetroConsoleProfile.gameboy);
      final evalGb = ctrl.evaluateRetroConsoleStatus();
      expect(evalGb.profile.maxColors, equals(4));

      ctrl.createProjectFromStarterTemplate('platform_tile');
      expect(ctrl.width, equals(16));
      expect(ctrl.tilemapMode, isTrue);
      ctrl.setPrimaryColor(red);
      ctrl.paintSinglePixel(2, 2);

      // 10. .ICO Windows & Kit Emotes + 11. SVG/CSS/Code + 12. Auto-Tile 9-Slice
      final ico = ctrl.exportWindowsIcoBytes();
      expect(ico[2], equals(1));
      expect(ico[4], equals(5));
      final emotes = ctrl.exportEmotesKit();
      expect(emotes.map((e) => e.size).toList(), equals([28, 56, 112, 512]));
      expect(ctrl.exportSpriteSvg(), contains('shape-rendering="crispEdges"'));
      expect(ctrl.exportSpriteCss(), contains('box-shadow:'));
      expect(ctrl.exportSpriteCode(MobileSpriteCodeFormat.arduinoOled), contains('PROGMEM'));
      expect(
        StudioV35Engines.applyAutoTiling9Slice(List.filled(9, 0), 3, 3, 9),
        equals([0, 1, 2, 3, 4, 5, 6, 7, 8]),
      );

      // 7. UI: Busca Rápida de Comandos no Mobile
      await _pumpPastSplash(tester, ctrl);
      final searchBtn = find.byKey(const Key('btn-mobile-command-search'));
      await tester.ensureVisible(searchBtn);
      await tester.tap(searchBtn);
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('mobile-command-palette-dialog')), findsOneWidget);
      await tester.enterText(
          find.byKey(const Key('input-mobile-command-search')), 'Value Check');
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('mobile-cmd-value_check')));
      await tester.pumpAndSettle();
      expect(ctrl.valueCheckMode, isTrue);

      // 13. Biblioteca de Carimbos 16-Bit v3.5.1 / v3.6.0 (12 sprites ricos + Seletor Visual Bottom Sheet)
      expect(kBuiltinStampLibrary.length, equals(12));
      for (final preset in kBuiltinStampLibrary) {
        final w = preset.pattern.first.length;
        expect(w, greaterThanOrEqualTo(13));
        expect(preset.pattern.length, greaterThanOrEqualTo(11));
        for (final row in preset.pattern) {
          expect(row.length, equals(w));
        }
        final buf = StudioV35Engines.renderBuiltinStampBuffer(
          preset.id,
          red,
          const RGBA(40, 130, 240),
        );
        final cols = <int>{};
        for (int i = 0; i < buf.data.length; i += 4) {
          if (buf.data[i + 3] > 0) {
            cols.add((buf.data[i] << 16) | (buf.data[i + 1] << 8) | buf.data[i + 2]);
          }
        }
        expect(cols.length, greaterThanOrEqualTo(4));
      }
      final stampBtn = find.byKey(const Key('btn-mobile-builtin-stamp'));
      await tester.ensureVisible(stampBtn);
      await tester.tap(stampBtn);
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('mobile-stamp-picker-grid')), findsOneWidget);
      await tester.tap(find.byKey(const Key('btn-mobile-stamp-tint-toggle')));
      await tester.pumpAndSettle();
      expect(ctrl.builtinStampUseActiveColor, isTrue);
      await tester.tap(find.byKey(const Key('mobile-stamp-item-potion')));
      await tester.pumpAndSettle();
      expect(ctrl.activeBuiltinStampId, equals('potion'));
    });

    testWidgets(
        'Pacote Completo v3.6.0 Mobile: Live Outline, Color Eraser, Transform/Salvar Carimbo, Shear/Squash, Grades Perspectiva, Clima VFX, Showcase Card, Modo Zen, Harmonia+Misturador, Inspetor Cores e Daltonismo',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(412, 915));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final ctrl = EditorController();
      ctrl.createNewProject(name: 'Teste_v360_Mobile', newWidth: 16, newHeight: 16);
      const red = RGBA(240, 50, 60);
      const dark = RGBA(20, 20, 35);

      // 1. Live Outline & Color Eraser
      ctrl.setActiveTool(MobileToolId.pencil);
      ctrl.setBrushSize(1);
      ctrl.setPrimaryColor(red);
      ctrl.setSecondaryColor(dark);
      ctrl.setBrushInkMode(MobileBrushInkMode.liveOutline);
      ctrl.beginStroke(8, 8);
      ctrl.endStroke();
      expect(ctrl.compositedFrameBuffer.getPixel(8, 8), equals(red));
      expect(ctrl.compositedFrameBuffer.getPixel(7, 8), equals(dark));

      ctrl.setBrushInkMode(MobileBrushInkMode.colorEraser);
      ctrl.beginStroke(8, 8);
      ctrl.endStroke();
      ctrl.beginStroke(7, 8);
      ctrl.endStroke();
      ctrl.setBrushInkMode(MobileBrushInkMode.normal);
      expect(ctrl.compositedFrameBuffer.getPixel(8, 8).a, equals(0));
      expect(ctrl.compositedFrameBuffer.getPixel(7, 8), equals(dark));

      // 2. Transformar & Salvar Carimbo
      ctrl.selectBuiltinStamp('heart');
      final ow = ctrl.customBrushBuffer!.width;
      final oh = ctrl.customBrushBuffer!.height;
      expect(ctrl.transformCustomBrush(MobileCustomBrushTransform.rotate90), isTrue);
      expect(ctrl.customBrushBuffer!.width, equals(oh));
      expect(ctrl.customBrushBuffer!.height, equals(ow));
      final saved = ctrl.saveCurrentCustomBrushToLibrary(name: 'Meu Heart');
      expect(saved, isNotNull);
      expect(ctrl.selectSavedCustomStamp(saved!.id), isTrue);
      ctrl.clearCustomBrush();

      // 3. Shear & Squash/Stretch
      expect(ctrl.squashStretchActiveRegion(120, 80), isTrue);
      expect(ctrl.shearActiveRegion(25, 0), isTrue);

      // 4. Grades & Perspectiva + 10. Daltonismo
      ctrl.cycleTileGridOverlaySize();
      expect(ctrl.tileGridOverlaySize, equals(8));
      ctrl.toggleRuleOfThirds();
      expect(ctrl.showRuleOfThirds, isTrue);
      ctrl.cyclePerspectiveGuide();
      expect(ctrl.perspectiveGuide, equals(MobilePerspectiveGuide.onePoint));
      ctrl.cycleColorBlindnessMode();
      expect(ctrl.colorBlindnessMode, equals(MobileColorBlindnessMode.protanopia));

      // 5. Clima VFX
      final vfx = ctrl.generateAmbientVfxLayer(MobileAmbientVfxPreset.rain);
      expect(vfx.ok, isTrue);
      expect(vfx.framesCount, greaterThanOrEqualTo(6));

      // 6. Showcase Card PNG
      final card = ctrl.exportShowcaseCardPng();
      expect(card.width, equals(540));
      expect(card.height, equals(380));
      expect(card.pngBytes.length, greaterThan(200));

      // 8. Harmonia + Misturador + 9. Inspetor Cores Usadas
      final harm = ctrl.generateHarmonyPalettePreset(MobileColorHarmonyMode.triadic);
      expect(harm.colors.length, equals(8));
      expect(
        StudioV36Engines.mixColorsRgb(const RGBA(200, 0, 0), const RGBA(0, 0, 200), 0.5),
        equals(const RGBA(100, 0, 100)),
      );
      final used = ctrl.getUsedCanvasColors();
      expect(used, isNotEmpty);

      // 7. Modo Zen na UI Mobile
      await _pumpPastSplash(tester, ctrl);
      ctrl.toggleZenMode();
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('mobile-zen-exit-btn')), findsOneWidget);
      await tester.tap(find.byKey(const Key('mobile-zen-exit-btn')));
      await tester.pumpAndSettle();
      expect(ctrl.zenMode, isFalse);
    });
  });
}
