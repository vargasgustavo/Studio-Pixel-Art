import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';
import 'pixel_buffer.dart';

class LayerModel {
  final String id;
  String name;
  bool visible;
  bool locked;
  int opacity; // 0..100
  String blendMode;

  LayerModel({
    required this.id,
    required this.name,
    this.visible = true,
    this.locked = false,
    this.opacity = 100,
    this.blendMode = 'normal',
  });

  LayerModel clone() => LayerModel(
        id: id,
        name: name,
        visible: visible,
        locked: locked,
        opacity: opacity,
        blendMode: blendMode,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'visible': visible,
        'locked': locked,
        'opacity': opacity,
        'blendMode': blendMode,
      };

  factory LayerModel.fromJson(Map<String, dynamic> json) => LayerModel(
        id: json['id'] as String,
        name: json['name'] as String,
        visible: (json['visible'] as bool?) ?? true,
        locked: (json['locked'] as bool?) ?? false,
        opacity: ((json['opacity'] as num?) ?? 100).toInt().clamp(0, 100),
        blendMode: (json['blendMode'] as String?) ?? 'normal',
      );
}

class FrameModel {
  final String id;
  int index;
  int durationMs;
  String? tag;

  FrameModel({
    required this.id,
    required this.index,
    this.durationMs = 100,
    this.tag,
  });

  FrameModel clone() => FrameModel(
        id: id,
        index: index,
        durationMs: durationMs,
        tag: tag,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'index': index,
        'durationMs': durationMs,
        if (tag != null) 'tag': tag,
      };

  factory FrameModel.fromJson(Map<String, dynamic> json) => FrameModel(
        id: json['id'] as String,
        index: ((json['index'] as num?) ?? 0).toInt(),
        durationMs: ((json['durationMs'] as num?) ?? 100).toInt().clamp(16, 10000),
        tag: json['tag'] as String?,
      );
}

class AnimationTagModel {
  final String id;
  String name;
  int fromFrameIndex;
  int toFrameIndex;
  String direction; // 'forward' | 'reverse' | 'pingpong'

  AnimationTagModel({
    required this.id,
    required this.name,
    required this.fromFrameIndex,
    required this.toFrameIndex,
    this.direction = 'forward',
  });

  AnimationTagModel clone() => AnimationTagModel(
        id: id,
        name: name,
        fromFrameIndex: fromFrameIndex,
        toFrameIndex: toFrameIndex,
        direction: direction,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'fromFrameIndex': fromFrameIndex,
        'toFrameIndex': toFrameIndex,
        'direction': direction,
      };

  factory AnimationTagModel.fromJson(Map<String, dynamic> json) =>
      AnimationTagModel(
        id: json['id'] as String,
        name: json['name'] as String,
        fromFrameIndex: ((json['fromFrameIndex'] as num?) ?? 0).toInt(),
        toFrameIndex: ((json['toFrameIndex'] as num?) ?? 0).toInt(),
        direction: (json['direction'] as String?) ?? 'forward',
      );
}

class CelModel {
  final String id;
  final String layerId;
  final String frameId;
  int offsetX;
  int offsetY;
  PixelBuffer buffer;

  CelModel({
    required this.id,
    required this.layerId,
    required this.frameId,
    this.offsetX = 0,
    this.offsetY = 0,
    required this.buffer,
  });

  CelModel clone() => CelModel(
        id: id,
        layerId: layerId,
        frameId: frameId,
        offsetX: offsetX,
        offsetY: offsetY,
        buffer: buffer.clone(),
      );
}

class PalettePreset {
  final String id;
  final String name;
  final String author;
  final String license;
  final List<RGBA> colors;

  PalettePreset({
    required this.id,
    required this.name,
    this.author = 'PixelForge Studio',
    this.license = 'CC0-1.0',
    required this.colors,
  });

  PalettePreset clone() => PalettePreset(
        id: id,
        name: name,
        author: author,
        license: license,
        colors: List<RGBA>.from(colors),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'author': author,
        'license': license,
        'colors': colors.map((c) => c.toJson()).toList(),
      };

  factory PalettePreset.fromJson(Map<String, dynamic> json) => PalettePreset(
        id: json['id'] as String,
        name: json['name'] as String,
        author: (json['author'] as String?) ?? 'PixelForge Studio',
        license: (json['license'] as String?) ?? 'CC0-1.0',
        colors: (json['colors'] as List<dynamic>)
            .map((e) => RGBA.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

final List<PalettePreset> kDefaultPalettes = [
  PalettePreset(
    id: 'pf-master-16',
    name: 'PixelForge Master 16',
    colors: const [
      RGBA(18, 19, 26),
      RGBA(42, 47, 64),
      RGBA(74, 84, 109),
      RGBA(126, 138, 168),
      RGBA(194, 205, 226),
      RGBA(237, 242, 250),
      RGBA(245, 158, 11),
      RGBA(251, 191, 36),
      RGBA(239, 68, 68),
      RGBA(185, 28, 28),
      RGBA(16, 185, 129),
      RGBA(5, 150, 105),
      RGBA(56, 189, 248),
      RGBA(29, 78, 216),
      RGBA(168, 85, 247),
      RGBA(140, 110, 99),
    ],
  ),
  PalettePreset(
    id: 'pf-cyber-12',
    name: 'Cyber Neon 12',
    colors: const [
      RGBA(9, 10, 20),
      RGBA(26, 28, 54),
      RGBA(59, 45, 107),
      RGBA(126, 34, 206),
      RGBA(236, 72, 153),
      RGBA(244, 63, 94),
      RGBA(250, 204, 21),
      RGBA(74, 222, 128),
      RGBA(6, 182, 212),
      RGBA(59, 130, 246),
      RGBA(226, 232, 240),
      RGBA(255, 255, 255),
    ],
  ),
  PalettePreset(
    id: 'pf-medieval-12',
    name: 'Fantasia Medieval 12',
    colors: const [
      RGBA(24, 20, 37),
      RGBA(63, 40, 50),
      RGBA(116, 63, 57),
      RGBA(184, 111, 80),
      RGBA(228, 166, 114),
      RGBA(239, 216, 161),
      RGBA(75, 105, 47),
      RGBA(138, 171, 74),
      RGBA(50, 60, 82),
      RGBA(105, 125, 148),
      RGBA(192, 203, 220),
      RGBA(212, 175, 55),
    ],
  ),
  PalettePreset(
    id: 'pf-handheld-4',
    name: 'Portátil Clássico 4',
    colors: const [
      RGBA(15, 56, 15),
      RGBA(48, 98, 48),
      RGBA(139, 172, 15),
      RGBA(155, 188, 15),
    ],
  ),
];

/// Tabela e cálculo CRC32 idênticos ao motor desktop `.pxforge` v1.0.0.
final List<int> _crc32Table = () {
  final table = List<int>.filled(256, 0);
  for (int i = 0; i < 256; i++) {
    int c = i;
    for (int k = 0; k < 8; k++) {
      c = (c & 1) != 0 ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c & 0xFFFFFFFF;
  }
  return table;
}();

String computeCrc32Hex(Uint8List bytes) {
  int crc = 0xFFFFFFFF;
  for (int i = 0; i < bytes.length; i++) {
    final b = bytes[i];
    crc = (_crc32Table[(crc ^ b) & 0xFF] ^ (crc >>> 8)) & 0xFFFFFFFF;
  }
  final out = (crc ^ 0xFFFFFFFF) & 0xFFFFFFFF;
  return out.toRadixString(16).padLeft(8, '0').toUpperCase();
}

class SpriteDocumentSnapshot {
  final int width;
  final int height;
  final List<LayerModel> layers;
  final List<FrameModel> frames;
  final Map<String, CelModel> cels;
  final String activeLayerId;
  final String activeFrameId;

  SpriteDocumentSnapshot({
    required this.width,
    required this.height,
    required this.layers,
    required this.frames,
    required this.cels,
    required this.activeLayerId,
    required this.activeFrameId,
  });
}

class SpriteDocument {
  String id;
  String name;
  int width;
  int height;
  String activePaletteId;
  List<LayerModel> layers;
  List<FrameModel> frames;
  Map<String, CelModel> cels;
  List<AnimationTagModel> tags;

  SpriteDocument({
    required this.id,
    required this.name,
    required this.width,
    required this.height,
    required this.activePaletteId,
    required this.layers,
    required this.frames,
    required this.cels,
    required this.tags,
  });

  static String makeCelKey(String layerId, String frameId) =>
      '$layerId::$frameId';

  CelModel getOrCreateCel(String layerId, String frameId) {
    final key = makeCelKey(layerId, frameId);
    final existing = cels[key];
    if (existing != null) return existing;
    final created = CelModel(
      id: 'cel-$layerId-$frameId',
      layerId: layerId,
      frameId: frameId,
      buffer: PixelBuffer(width, height),
    );
    cels[key] = created;
    return created;
  }

  bool hasCelContent(String layerId, String frameId) {
    final cel = cels[makeCelKey(layerId, frameId)];
    if (cel == null) return false;
    final data = cel.buffer.data;
    for (int i = 3; i < data.length; i += 4) {
      if (data[i] > 0) return true;
    }
    return false;
  }

  SpriteDocumentSnapshot captureSnapshot(
      String activeLayerId, String activeFrameId) {
    final clonedCels = <String, CelModel>{};
    for (final entry in cels.entries) {
      clonedCels[entry.key] = entry.value.clone();
    }
    return SpriteDocumentSnapshot(
      width: width,
      height: height,
      layers: layers.map((l) => l.clone()).toList(),
      frames: frames.map((f) => f.clone()).toList(),
      cels: clonedCels,
      activeLayerId: activeLayerId,
      activeFrameId: activeFrameId,
    );
  }

  void restoreSnapshot(SpriteDocumentSnapshot snap) {
    width = snap.width;
    height = snap.height;
    layers = snap.layers.map((l) => l.clone()).toList();
    frames = snap.frames.map((f) => f.clone()).toList();
    cels = {
      for (final e in snap.cels.entries) e.key: e.value.clone(),
    };
  }

  /// Redimensiona / expande o quadro (ex.: 50x50 -> 75x75) preservando todos os pixels.
  void resizeCanvas(int newWidth, int newHeight, {bool centerAnchor = false}) {
    final targetW = newWidth.clamp(1, 2048);
    final targetH = newHeight.clamp(1, 2048);
    final offsetX = centerAnchor ? ((targetW - width) ~/ 2) : 0;
    final offsetY = centerAnchor ? ((targetH - height) ~/ 2) : 0;

    width = targetW;
    height = targetH;

    for (final layer in layers) {
      for (final frame in frames) {
        final cel = getOrCreateCel(layer.id, frame.id);
        final oldBuf = cel.buffer;
        final nextBuf = PixelBuffer(targetW, targetH);

        for (int sy = 0; sy < oldBuf.height; sy++) {
          final dy = sy + offsetY;
          if (dy < 0 || dy >= targetH) continue;
          for (int sx = 0; sx < oldBuf.width; sx++) {
            final dx = sx + offsetX;
            if (dx < 0 || dx >= targetW) continue;
            nextBuf.setPixel(dx, dy, oldBuf.getPixel(sx, sy));
          }
        }
        cel.buffer = nextBuf;
      }
    }
  }

  static void blendBufferSourceOver(
    PixelBuffer dst,
    PixelBuffer src,
    int layerOpacityPercent,
  ) {
    if (layerOpacityPercent <= 0) return;
    final factor = layerOpacityPercent.clamp(0, 100) / 100.0;
    final w = math.min(dst.width, src.width);
    final h = math.min(dst.height, src.height);

    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        final sIdx = src.pixelIndex(x, y);
        final rawA = src.data[sIdx + 3];
        if (rawA == 0) continue;

        final srcA = (rawA / 255.0) * factor;
        if (srcA <= 0) continue;

        final dIdx = dst.pixelIndex(x, y);
        final dstA = dst.data[dIdx + 3] / 255.0;

        final sr = src.data[sIdx];
        final sg = src.data[sIdx + 1];
        final sb = src.data[sIdx + 2];

        if (srcA >= 0.999 || dstA == 0) {
          dst.data[dIdx] = sr;
          dst.data[dIdx + 1] = sg;
          dst.data[dIdx + 2] = sb;
          dst.data[dIdx + 3] = (srcA * 255).round();
          continue;
        }

        final outA = srcA + dstA * (1.0 - srcA);
        if (outA <= 0) continue;

        final dr = dst.data[dIdx];
        final dg = dst.data[dIdx + 1];
        final db = dst.data[dIdx + 2];

        dst.data[dIdx] = ((sr * srcA + dr * dstA * (1.0 - srcA)) / outA).round();
        dst.data[dIdx + 1] =
            ((sg * srcA + dg * dstA * (1.0 - srcA)) / outA).round();
        dst.data[dIdx + 2] =
            ((sb * srcA + db * dstA * (1.0 - srcA)) / outA).round();
        dst.data[dIdx + 3] = (outA * 255).round();
      }
    }
  }

  PixelBuffer compositeFrame(String frameId) {
    final out = PixelBuffer(width, height);
    for (int i = layers.length - 1; i >= 0; i--) {
      final layer = layers[i];
      if (!layer.visible || layer.opacity <= 0) continue;
      final cel = cels[makeCelKey(layer.id, frameId)];
      if (cel == null) continue;
      blendBufferSourceOver(out, cel.buffer, layer.opacity);
    }
    return out;
  }

  PixelBuffer renderOnionSkin(String activeFrameId) {
    final out = PixelBuffer(width, height);
    final idx = frames.indexWhere((f) => f.id == activeFrameId);
    if (idx < 0 || frames.length <= 1) return out;

    if (idx > 0) {
      final prevBuf = compositeFrame(frames[idx - 1].id);
      for (int y = 0; y < height; y++) {
        for (int x = 0; x < width; x++) {
          final px = prevBuf.getPixel(x, y);
          if (px.a > 0) {
            out.setPixel(
              x,
              y,
              RGBA((px.r + 56) ~/ 2, (px.g + 189) ~/ 2, (px.b + 248) ~/ 2, 95),
            );
          }
        }
      }
    }
    if (idx + 1 < frames.length) {
      final nextBuf = compositeFrame(frames[idx + 1].id);
      for (int y = 0; y < height; y++) {
        for (int x = 0; x < width; x++) {
          final px = nextBuf.getPixel(x, y);
          if (px.a > 0) {
            out.setPixel(
              x,
              y,
              RGBA((px.r + 16) ~/ 2, (px.g + 185) ~/ 2, (px.b + 129) ~/ 2, 85),
            );
          }
        }
      }
    }
    return out;
  }

  /// Exporta o projeto para o formato `.pxforge` v1.0.0 compatível com a versão Desktop.
  String serializeToPxForgeJson(List<PalettePreset> palettes) {
    final nowIso = DateTime.now().toUtc().toIso8601String();
    final serializedCels = <Map<String, dynamic>>[];

    for (final layer in layers) {
      for (final frame in frames) {
        if (!hasCelContent(layer.id, frame.id)) continue;
        final cel = getOrCreateCel(layer.id, frame.id);
        serializedCels.add({
          'id': cel.id,
          'layerId': cel.layerId,
          'frameId': cel.frameId,
          'offsetX': cel.offsetX,
          'offsetY': cel.offsetY,
          'width': cel.buffer.width,
          'height': cel.buffer.height,
          'checksumCrc32': computeCrc32Hex(cel.buffer.data),
          'rgbaBase64': base64Encode(cel.buffer.data),
        });
      }
    }

    final payload = {
      'manifest': {
        'magic': 'PXFORGE_STUDIO_PROJECT',
        'schemaVersion': '1.0.0',
        'appName': 'PixelForge Studio Mobile',
        'appVersion': '1.0.0',
        'createdAt': nowIso,
        'updatedAt': nowIso,
      },
      'document': {
        'id': id,
        'name': name,
        'width': width,
        'height': height,
        'colorMode': 'rgba',
        'activePaletteId': activePaletteId,
        'layers': layers.map((l) => l.toJson()).toList(),
        'frames': frames.asMap().entries.map((e) {
          e.value.index = e.key;
          return e.value.toJson();
        }).toList(),
        'tags': tags.map((t) => t.toJson()).toList(),
        'cels': serializedCels,
      },
      'palettes': palettes.map((p) => p.toJson()).toList(),
    };

    return const JsonEncoder.withIndent('  ').convert(payload);
  }

  /// Importa e valida arquivo `.pxforge` v1.0.0 verificando checksum CRC32 por Cel.
  static SpriteDocument deserializeFromPxForgeJson(String rawJson) {
    final decoded = jsonDecode(rawJson) as Map<String, dynamic>;
    final manifest = decoded['manifest'] as Map<String, dynamic>?;
    if (manifest == null || manifest['magic'] != 'PXFORGE_STUDIO_PROJECT') {
      throw const FormatException('Arquivo .pxforge inválido.');
    }
    if (manifest['schemaVersion'] != '1.0.0') {
      throw FormatException(
          'Versão de schema incompatível: ${manifest['schemaVersion']}');
    }

    final docJson = decoded['document'] as Map<String, dynamic>;
    final w = (docJson['width'] as num).toInt();
    final h = (docJson['height'] as num).toInt();

    final parsedLayers = (docJson['layers'] as List<dynamic>)
        .map((e) => LayerModel.fromJson(e as Map<String, dynamic>))
        .toList();
    final parsedFrames = (docJson['frames'] as List<dynamic>)
        .map((e) => FrameModel.fromJson(e as Map<String, dynamic>))
        .toList();
    final parsedTags = ((docJson['tags'] as List<dynamic>?) ?? [])
        .map((e) => AnimationTagModel.fromJson(e as Map<String, dynamic>))
        .toList();

    final doc = SpriteDocument(
      id: (docJson['id'] as String?) ?? 'doc-mobile',
      name: (docJson['name'] as String?) ?? 'Projeto_Mobile',
      width: w,
      height: h,
      activePaletteId:
          (docJson['activePaletteId'] as String?) ?? 'pf-master-16',
      layers: parsedLayers,
      frames: parsedFrames,
      cels: {},
      tags: parsedTags,
    );

    for (final l in parsedLayers) {
      for (final f in parsedFrames) {
        doc.getOrCreateCel(l.id, f.id);
      }
    }

    final celsList = (docJson['cels'] as List<dynamic>?) ?? [];
    for (final cItem in celsList) {
      final cMap = cItem as Map<String, dynamic>;
      final layerId = cMap['layerId'] as String;
      final frameId = cMap['frameId'] as String;
      final expectedCrc = (cMap['checksumCrc32'] as String).toUpperCase();
      final bytes = base64Decode(cMap['rgbaBase64'] as String);
      final actualCrc = computeCrc32Hex(bytes);
      if (actualCrc != expectedCrc) {
        throw FormatException(
            'Corrupção detectada no Cel ${cMap['id']}: CRC32 inválido.');
      }
      final cel = doc.getOrCreateCel(layerId, frameId);
      cel.buffer = PixelBuffer(w, h, Uint8List.fromList(bytes));
    }

    return doc;
  }
}
