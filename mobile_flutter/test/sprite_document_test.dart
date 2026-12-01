import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:pixelforge_mobile/core/aseprite_codec.dart';
import 'package:pixelforge_mobile/core/gif_codec.dart';
import 'package:pixelforge_mobile/core/pdi_engine.dart';
import 'package:pixelforge_mobile/core/pixel_buffer.dart';
import 'package:pixelforge_mobile/core/png_spritesheet_exporter.dart';
import 'package:pixelforge_mobile/core/sprite_document.dart';

SpriteDocument _makeDoc({
  String name = 'Test_Sprite',
  int width = 32,
  int height = 32,
}) {
  final doc = SpriteDocument(
    id: 'proj-test-$name',
    name: name,
    width: width,
    height: height,
    activePaletteId: kDefaultPalettes.first.id,
    layers: [LayerModel(id: 'layer-1', name: 'Camada 1')],
    frames: [FrameModel(id: 'frame-1', index: 0, durationMs: 100)],
    cels: {},
    tags: [],
  );
  doc.getOrCreateCel('layer-1', 'frame-1');
  return doc;
}

void main() {
  group('SpriteDocument — Composição, Onion Skin & Redimensionamento', () {
    test('compositeFrame respeita ordem de camadas, visibilidade e opacidade', () {
      final doc = _makeDoc(width: 8, height: 8);
      final bottom = doc.layers.first;
      final top = LayerModel(id: 'layer-top', name: 'Topo', opacity: 50);
      doc.layers.insert(0, top);

      final frameId = doc.frames.first.id;
      doc.getOrCreateCel(bottom.id, frameId).buffer.setPixel(2, 2, const RGBA(255, 0, 0, 255));
      doc.getOrCreateCel(top.id, frameId).buffer.setPixel(2, 2, const RGBA(0, 0, 255, 255));

      final comp = doc.compositeFrame(frameId);
      final mixed = comp.getPixel(2, 2);
      // 50% azul sobre 100% vermelho -> R ~128, B ~128
      expect(mixed.r, inInclusiveRange(120, 135));
      expect(mixed.b, inInclusiveRange(120, 135));
      expect(mixed.a, 255);

      top.visible = false;
      expect(doc.compositeFrame(frameId).getPixel(2, 2), const RGBA(255, 0, 0, 255));
    });

    test('renderOnionSkin renderiza fantasma ciano (anterior) e esmeralda (próximo)', () {
      final doc = _makeDoc(width: 8, height: 8);
      final f1 = doc.frames.first;
      final f2 = FrameModel(id: 'frame-2', index: 1, durationMs: 100);
      final f3 = FrameModel(id: 'frame-3', index: 2, durationMs: 100);
      doc.frames.addAll([f2, f3]);

      final lId = doc.layers.first.id;
      doc.getOrCreateCel(lId, f1.id).buffer.setPixel(1, 1, const RGBA(255, 255, 255));
      doc.getOrCreateCel(lId, f3.id).buffer.setPixel(5, 5, const RGBA(255, 255, 255));

      final onion = doc.renderOnionSkin(f2.id);
      expect(onion.getPixel(1, 1).a, greaterThan(0));
      expect(onion.getPixel(1, 1).b, greaterThan(onion.getPixel(1, 1).r));
      expect(onion.getPixel(5, 5).a, greaterThan(0));
      expect(onion.getPixel(5, 5).g, greaterThan(onion.getPixel(5, 5).r));
    });

    test('resizeCanvas preserva arte tanto ancorada no topo quanto centralizada', () {
      final doc = _makeDoc(width: 10, height: 10);
      const gold = RGBA(245, 158, 11);
      doc.getOrCreateCel(doc.layers.first.id, doc.frames.first.id).buffer.setPixel(2, 3, gold);

      doc.resizeCanvas(20, 20, centerAnchor: false);
      expect(doc.width, 20);
      expect(doc.getOrCreateCel(doc.layers.first.id, doc.frames.first.id).buffer.getPixel(2, 3), gold);

      doc.resizeCanvas(30, 30, centerAnchor: true);
      expect(doc.getOrCreateCel(doc.layers.first.id, doc.frames.first.id).buffer.getPixel(7, 8), gold);
    });
  });

  group('.pxforge Schema 2.0.0 — Zlib, Referência/Recorte & Migração v1.0.0', () {
    test('serializa Cels com compressão Zlib real, persiste referência/recorte e restaura 1:1', () {
      final doc = _makeDoc(name: 'Hero_v2', width: 32, height: 32);
      final cel = doc.getOrCreateCel(doc.layers.first.id, doc.frames.first.id);
      cel.buffer.drawRectangle(4, 4, 24, 24, const RGBA(244, 63, 94), filled: true);

      final refBuf = PixelBuffer(16, 12);
      refBuf.drawRectangle(0, 0, 15, 11, const RGBA(56, 189, 248), filled: true);
      refBuf.setPixel(7, 5, const RGBA(251, 191, 36));

      final refSnap = PxForgeReferenceSnapshot(
        name: 'Concept_Hero',
        originalBuffer: refBuf,
        displayMode: 'both',
        sourceMode: 'pixelated',
        opacity: 60,
        effectiveCropRect: (x: 2, y: 0, width: 12, height: 12),
        options: const MobilePdiOptions(
          presetId: 'retro_16bit',
          ditherMode: MobileDitherMode.atkinson,
          cropZoom: 1.75,
          cropCenterX: 0.4,
          cropCenterY: 0.65,
        ),
      );

      final jsonZlib = doc.serializeToPxForgeJson(
        kDefaultPalettes,
        referenceImage: refSnap,
        compressZlib: true,
      );
      final jsonRaw = doc.serializeToPxForgeJson(
        kDefaultPalettes,
        referenceImage: refSnap,
        compressZlib: false,
      );

      final decodedMap = jsonDecode(jsonZlib) as Map<String, dynamic>;
      final decodedRawMap = jsonDecode(jsonRaw) as Map<String, dynamic>;
      final zlibCelB64 = ((decodedMap['document']['cels'] as List).first['rgbaBase64'] as String);
      final rawCelB64 = ((decodedRawMap['document']['cels'] as List).first['rgbaBase64'] as String);
      expect(zlibCelB64.length, lessThan(rawCelB64.length * 0.25));
      expect(jsonZlib.length, lessThan(jsonRaw.length));
      expect(decodedMap['manifest']['schemaVersion'], '2.0.0');
      expect((decodedMap['document']['cels'] as List).first['encoding'], 'zlib');
      expect(decodedMap['referenceImage']['encoding'], 'zlib');

      final restored = SpriteDocument.deserializeFromPxForgeJsonDetailed(jsonZlib);
      expect(restored.migratedFromVersion, isNull);
      expect(restored.document.name, 'Hero_v2');
      expect(
        restored.document
            .getOrCreateCel(doc.layers.first.id, doc.frames.first.id)
            .buffer
            .getPixel(10, 10),
        const RGBA(244, 63, 94),
      );
      expect(restored.referenceImage, isNotNull);
      expect(restored.referenceImage!.name, 'Concept_Hero');
      expect(restored.referenceImage!.opacity, 60);
      expect(restored.referenceImage!.originalBuffer.getPixel(7, 5), const RGBA(251, 191, 36));
      expect(restored.referenceImage!.options.ditherMode, MobileDitherMode.atkinson);
      expect(restored.referenceImage!.options.cropZoom, closeTo(1.75, 0.001));
      expect(restored.referenceImage!.effectiveCropRect?.width, 12);
    });

    test('migra automaticamente projeto legado .pxforge v1.0.0 (raw base64) para v2.0.0', () {
      final doc = _makeDoc(name: 'Legado_v1', width: 8, height: 8);
      final lId = doc.layers.first.id;
      final fId = doc.frames.first.id;
      const green = RGBA(16, 185, 129);
      final cel = doc.getOrCreateCel(lId, fId);
      cel.buffer.setPixel(3, 4, green);

      final legacyPayload = {
        'manifest': {
          'magic': 'PXFORGE_STUDIO_PROJECT',
          'schemaVersion': '1.0.0',
          'appVersion': '1.6.0',
          'createdAt': '2026-11-20T00:00:00.000Z',
          'updatedAt': '2026-11-20T00:00:00.000Z',
        },
        'document': {
          'id': doc.id,
          'name': doc.name,
          'width': 8,
          'height': 8,
          'colorMode': 'rgba',
          'activePaletteId': doc.activePaletteId,
          'layers': doc.layers.map((l) => l.toJson()).toList(),
          'frames': doc.frames.map((f) => f.toJson()).toList(),
          'tags': [],
          'cels': [
            {
              'id': cel.id,
              'layerId': lId,
              'frameId': fId,
              'offsetX': 0,
              'offsetY': 0,
              'width': 8,
              'height': 8,
              'rgbaBase64': base64Encode(cel.buffer.data),
              'checksumCrc32': computeCrc32Hex(cel.buffer.data),
            }
          ],
        },
        'palettes': kDefaultPalettes.map((p) => p.toJson()).toList(),
      };

      final migrated = SpriteDocument.deserializeFromPxForgeJsonDetailed(jsonEncode(legacyPayload));
      expect(migrated.migratedFromVersion, '1.0.0');
      expect(migrated.document.name, 'Legado_v1');
      expect(migrated.document.getOrCreateCel(lId, fId).buffer.getPixel(3, 4), green);
    });

    test('rejeita arquivo com CRC32 corrompido ou schemaVersion incompatível', () {
      final doc = _makeDoc(width: 8, height: 8);
      doc.getOrCreateCel(doc.layers.first.id, doc.frames.first.id).buffer.setPixel(2, 2, const RGBA(244, 63, 94));
      final validJson = doc.serializeToPxForgeJson(kDefaultPalettes);

      final badCrcMap = jsonDecode(validJson) as Map<String, dynamic>;
      (badCrcMap['document']['cels'] as List).first['checksumCrc32'] = 'DEADBEEF';
      expect(
        () => SpriteDocument.deserializeFromPxForgeJsonDetailed(jsonEncode(badCrcMap)),
        throwsFormatException,
      );

      final badSchemaMap = jsonDecode(validJson) as Map<String, dynamic>;
      badSchemaMap['manifest']['schemaVersion'] = '99.0.0';
      expect(
        () => SpriteDocument.deserializeFromPxForgeJsonDetailed(jsonEncode(badSchemaMap)),
        throwsFormatException,
      );
    });
  });

  group('Exportadores Mobile (GIF89a, Spritesheet PNG+JSON, Aseprite .ase)', () {
    test('GifCodec codifica e inspeciona GIF89a animado multi-frame com loop', () {
      final b1 = PixelBuffer(12, 12)..drawRectangle(1, 1, 5, 5, const RGBA(244, 63, 94), filled: true);
      final b2 = PixelBuffer(12, 12)..drawRectangle(6, 6, 10, 10, const RGBA(6, 182, 212), filled: true);

      final bytes = GifCodec.encodeAnimatedGif([
        GifFrameInput(buffer: b1, durationMs: 120),
        GifFrameInput(buffer: b2, durationMs: 200),
      ], loop: true);

      final info = GifCodec.inspectGifBinary(bytes);
      expect(info.signature, 'GIF89a');
      expect(info.width, 12);
      expect(info.height, 12);
      expect(info.frameCount, 2);
      expect(info.frameDelaysCs, [12, 20]);
      expect(info.loopEnabled, isTrue);
    });

    test('PngSpritesheetExporter gera PNG válido e metadados para Godot, Unity e Unreal', () {
      final doc = _makeDoc(name: 'WalkSprite', width: 16, height: 16);
      doc.frames.add(FrameModel(id: 'frame-2', index: 1, durationMs: 150));
      doc.getOrCreateCel(doc.layers.first.id, doc.frames[0].id).buffer.setPixel(2, 2, const RGBA(255, 0, 0));
      doc.getOrCreateCel(doc.layers.first.id, doc.frames[1].id).buffer.setPixel(10, 10, const RGBA(0, 255, 0));

      for (final preset in [
        EngineExportPreset.godotSpriteframes,
        EngineExportPreset.unityTextureImporter,
        EngineExportPreset.unrealPaper2d,
      ]) {
        final bundle = PngSpritesheetExporter.generateSpritesheet(
          doc,
          SpritesheetExportConfig(
            layoutMode: SpritesheetLayoutMode.horizontal,
            padding: 2,
            spacing: 2,
            scale: 2,
            enginePreset: preset,
          ),
        );
        // Assinatura PNG RFC-2083
        expect(bundle.pngBytes.sublist(0, 8), PngSpritesheetExporter.pngSignature);
        // 2 frames de 32px + spacing 2 + padding 2*2 = 70px de largura
        expect(bundle.layout.sheetWidth, 70);
        expect(bundle.layout.sheetHeight, 36);
        expect(bundle.metadataJson.isNotEmpty, isTrue);
      }
    });

    test('AsepriteCodec realiza round-trip binário (.ase) preservando camadas, frames, tags e pixels', () {
      final doc = _makeDoc(name: 'Knight', width: 16, height: 16);
      final layer2 = LayerModel(id: 'layer-2', name: 'Espada');
      doc.layers.insert(0, layer2);
      final frame2 = FrameModel(id: 'frame-2', index: 1, durationMs: 140);
      doc.frames.add(frame2);
      doc.tags.add(AnimationTagModel(id: 'tag-1', name: 'ataque', fromFrameIndex: 0, toFrameIndex: 1));

      const gold = RGBA(245, 158, 11);
      const cyan = RGBA(6, 182, 212);
      doc.getOrCreateCel(doc.layers[1].id, doc.frames[0].id).buffer.setPixel(3, 3, gold);
      doc.getOrCreateCel(layer2.id, frame2.id).buffer.setPixel(11, 9, cyan);

      final bytes = AsepriteCodec.exportAsepriteBinary(
        doc,
        paletteColors: kDefaultPalettes.first.colors,
      );
      final imported = AsepriteCodec.importAsepriteBinary(bytes, fallbackName: 'Knight');

      expect(imported.document.width, 16);
      expect(imported.document.height, 16);
      expect(imported.document.layers.length, 2);
      expect(imported.document.frames.length, 2);
      expect(imported.document.tags.length, 1);
      expect(imported.document.tags.first.name, 'ataque');
      expect(imported.palette, isNotNull);
      expect(imported.palette!.colors.length, kDefaultPalettes.first.colors.length);

      final compF0 = imported.document.compositeFrame(imported.document.frames[0].id);
      final compF1 = imported.document.compositeFrame(imported.document.frames[1].id);
      expect(compF0.getPixel(3, 3), gold);
      expect(compF1.getPixel(11, 9), cyan);
    });
  });
}
