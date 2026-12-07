import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pixelforge_mobile/core/aseprite_codec.dart';
import 'package:pixelforge_mobile/core/pixel_buffer.dart';
import 'package:pixelforge_mobile/main.dart';
import 'package:pixelforge_mobile/state/editor_controller.dart';

Uint8List _buildLinkedAndGrayscaleAseprite() {
  void writeU16(List<int> out, int v) {
    out.add(v & 0xff);
    out.add((v >> 8) & 0xff);
  }

  void writeU32(List<int> out, int v) {
    out.add(v & 0xff);
    out.add((v >> 8) & 0xff);
    out.add((v >> 16) & 0xff);
    out.add((v >> 24) & 0xff);
  }

  List<int> chunk(int type, List<int> payload) {
    final c = <int>[];
    writeU32(c, payload.length + 6);
    writeU16(c, type);
    c.addAll(payload);
    return c;
  }

  // Layer chunk
  final lp = <int>[];
  writeU16(lp, 3); // visible + editable
  writeU16(lp, 0);
  writeU16(lp, 0);
  writeU16(lp, 0);
  writeU16(lp, 0);
  writeU16(lp, 0);
  lp.add(255);
  lp.addAll([0, 0, 0]);
  final nameBytes = utf8.encode('GrayLayer');
  writeU16(lp, nameBytes.length);
  lp.addAll(nameBytes);
  final layerChunk = chunk(0x2004, lp);

  // Frame 0: 16bpp grayscale raw cel (2x2 pixels: value=200, alpha=255 at (0,0))
  final rawGray = Uint8List.fromList([
    200, 255, 0, 0,
    0, 0, 120, 255,
  ]);
  final cp0 = <int>[];
  writeU16(cp0, 0); // layer 0
  writeU16(cp0, 0); // x
  writeU16(cp0, 0); // y
  cp0.add(255); // opacity
  writeU16(cp0, 0); // raw cel
  writeU16(cp0, 0);
  cp0.addAll(List.filled(5, 0));
  writeU16(cp0, 2); // w
  writeU16(cp0, 2); // h
  cp0.addAll(rawGray);
  final cel0Chunk = chunk(0x2005, cp0);

  // Frame 1: Linked Cel (celType == 1) pointing to frame 0
  final cp1 = <int>[];
  writeU16(cp1, 0); // layer 0
  writeU16(cp1, 0);
  writeU16(cp1, 0);
  cp1.add(255);
  writeU16(cp1, 1); // linked cel!
  writeU16(cp1, 0);
  cp1.addAll(List.filled(5, 0));
  writeU16(cp1, 0); // linked to frame 0
  final cel1Chunk = chunk(0x2005, cp1);

  List<int> buildFrame(List<List<int>> chunks) {
    final len = chunks.fold<int>(0, (s, c) => s + c.length);
    final fb = <int>[];
    writeU32(fb, 16 + len);
    writeU16(fb, 0xf1fa);
    writeU16(fb, chunks.length);
    writeU16(fb, 0); // duration 0 -> should fallback to defaultSpeed (100ms)
    fb.addAll([0, 0]);
    writeU32(fb, chunks.length);
    for (final c in chunks) {
      fb.addAll(c);
    }
    return fb;
  }

  final f0 = buildFrame([layerChunk, cel0Chunk]);
  final f1 = buildFrame([cel1Chunk]);

  final header = Uint8List(128);
  final h = <int>[];
  writeU32(h, 128 + f0.length + f1.length);
  writeU16(h, 0xa5e0);
  writeU16(h, 2); // 2 frames
  writeU16(h, 2); // width 2
  writeU16(h, 2); // height 2
  writeU16(h, 16); // 16bpp grayscale!
  writeU32(h, 1);
  writeU16(h, 0); // defaultSpeed 0 -> should normalize to 100ms
  header.setRange(0, h.length, h);

  return Uint8List.fromList([...header, ...f0, ...f1]);
}

void main() {
  group('Auditoria Carbon v2.0.1 — Regressões Mobile Flutter', () {
    test('limita memória do histórico de Undo em canvas grande (512x512) com patches por Cel', () {
      final ctrl = EditorController();
      ctrl.createNewProject(
        name: 'Canvas_512_OOM_Guard',
        newWidth: 512,
        newHeight: 512,
      );
      ctrl.addLayer();
      ctrl.addFrame();

      for (int i = 0; i < 20; i++) {
        ctrl.beginStroke(i * 4, i * 4);
        ctrl.updateStroke(i * 4 + 3, i * 4 + 3);
        ctrl.endStroke();
      }

      expect(ctrl.canUndo, isTrue);
      expect(
        ctrl.historyEstimatedBytes,
        lessThanOrEqualTo(EditorController.maxHistoryBytes),
      );

      final paintedBeforeUndo = ctrl.activeCelBuffer.getPixel(76, 76);
      expect(paintedBeforeUndo.a, equals(255));
      ctrl.undo();
      expect(ctrl.activeCelBuffer.getPixel(76, 76).a, equals(0));
      ctrl.redo();
      expect(ctrl.activeCelBuffer.getPixel(76, 76).a, equals(255));
      ctrl.dispose();
    });

    test('rotaciona sprite retangular 64x32 em 90° CW para 32x64 sem cortar pixels nas extremidades', () {
      final ctrl = EditorController();
      ctrl.createNewProject(
        name: 'Sprite_64x32',
        newWidth: 64,
        newHeight: 32,
      );
      const amber = RGBA(245, 158, 11, 255);
      ctrl.setPrimaryColor(amber);
      ctrl.paintSinglePixel(63, 4);

      ctrl.rotate90CW();
      expect(ctrl.width, equals(32));
      expect(ctrl.height, equals(64));
      // (x=63, y=4) -> (newW - 1 - y = 27, newY = 63)
      expect(ctrl.activeCelBuffer.getPixel(27, 63), equals(amber));

      ctrl.undo();
      expect(ctrl.width, equals(64));
      expect(ctrl.height, equals(32));
      expect(ctrl.activeCelBuffer.getPixel(63, 4), equals(amber));
      ctrl.dispose();
    });

    test('rejeita .pxforge malformado sem corromper o projeto atual e importa Linked Cel + 16bpp .ase', () {
      final ctrl = EditorController();
      ctrl.paintSinglePixel(2, 2);
      final invalidJson = jsonEncode({
        'manifest': {
          'magic': 'PXFORGE_STUDIO_PROJECT',
          'schemaVersion': '2.0.0',
        },
        'document': {
          'width': 99999,
          'height': 0,
          'layers': [],
          'frames': [],
        },
      });
      expect(ctrl.importPxForgeJson(invalidJson), isFalse);
      expect(ctrl.width, equals(32));
      expect(ctrl.activeCelBuffer.getPixel(2, 2).a, equals(255));

      // Importa Aseprite 16bpp com Linked Cel no frame 2
      final aseBytes = _buildLinkedAndGrayscaleAseprite();
      final res = AsepriteCodec.importAsepriteBinary(aseBytes, fallbackName: 'GrayLinked');
      expect(res.document.frames.length, equals(2));
      expect(res.document.frames[0].durationMs, equals(100));
      final f0Buf = res.document.compositeFrame(res.document.frames[0].id);
      final f1Buf = res.document.compositeFrame(res.document.frames[1].id);
      expect(f0Buf.getPixel(0, 0), equals(const RGBA(200, 200, 200, 255)));
      // Linked Cel no frame 1 herda exatamente os pixels do frame 0!
      expect(f1Buf.getPixel(0, 0), equals(const RGBA(200, 200, 200, 255)));
      expect(f1Buf.getPixel(1, 1), equals(const RGBA(120, 120, 120, 255)));
      ctrl.dispose();
    });

    testWidgets('renderiza sem RenderFlex overflow em retrato estreito (360x640) e paisagem (640x360)', (tester) async {
      final tempDir = Directory.systemTemp.createTempSync('pf_layout_test_');
      addTearDown(() {
        if (tempDir.existsSync()) tempDir.deleteSync(recursive: true);
      });

      // 1. Retrato compacto 360x640
      tester.view.physicalSize = const Size(360, 640);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final ctrl = EditorController();
      ctrl.createNewProject(name: 'WideDims', newWidth: 1024, newHeight: 1024);
      await tester.pumpWidget(PixelForgeMobileApp(controller: ctrl));
      await tester.tap(find.byKey(const Key('btn-skip-mobile-splash')));
      await tester.pump();
      expect(tester.takeException(), isNull);

      // 2. Rotaciona para Paisagem compacta 640x360
      tester.view.physicalSize = const Size(640, 360);
      await tester.pump();
      expect(tester.takeException(), isNull);

      ctrl.dispose();
    });
  });
}
