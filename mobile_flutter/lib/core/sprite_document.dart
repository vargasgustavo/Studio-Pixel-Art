import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';
import 'pdi_engine.dart';
import 'pixel_buffer.dart';

const String kPxForgeSupportedSchemaVersion = '2.0.0';
const String kPxForgeAppVersion = '3.5.0';

class LayerModel {
  final String id;
  String name;
  bool visible;
  bool locked;
  bool alphaLocked;
  bool clippingMask;
  String? groupId;
  bool linkedAcrossFrames;
  int opacity; // 0..100
  String blendMode;
  int? pivotX;
  int? pivotY;

  LayerModel({
    required this.id,
    required this.name,
    this.visible = true,
    this.locked = false,
    this.alphaLocked = false,
    this.clippingMask = false,
    this.groupId,
    this.linkedAcrossFrames = false,
    this.opacity = 100,
    this.blendMode = 'normal',
    this.pivotX,
    this.pivotY,
  });

  LayerModel clone() => LayerModel(
        id: id,
        name: name,
        visible: visible,
        locked: locked,
        alphaLocked: alphaLocked,
        clippingMask: clippingMask,
        groupId: groupId,
        linkedAcrossFrames: linkedAcrossFrames,
        opacity: opacity,
        blendMode: blendMode,
        pivotX: pivotX,
        pivotY: pivotY,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'visible': visible,
        'locked': locked,
        if (alphaLocked) 'alphaLocked': true,
        if (clippingMask) 'clippingMask': true,
        if (groupId != null && groupId!.isNotEmpty) 'groupId': groupId,
        if (linkedAcrossFrames) 'linkedAcrossFrames': true,
        'opacity': opacity,
        'blendMode': blendMode,
        if (pivotX != null) 'pivotX': pivotX,
        if (pivotY != null) 'pivotY': pivotY,
      };

  factory LayerModel.fromJson(Map<String, dynamic> json) => LayerModel(
        id: json['id'] as String,
        name: json['name'] as String,
        visible: (json['visible'] as bool?) ?? true,
        locked: (json['locked'] as bool?) ?? false,
        alphaLocked: (json['alphaLocked'] as bool?) ?? false,
        clippingMask: (json['clippingMask'] as bool?) ?? false,
        groupId: json['groupId'] as String?,
        linkedAcrossFrames: (json['linkedAcrossFrames'] as bool?) ?? false,
        opacity: ((json['opacity'] as num?) ?? 100).toInt().clamp(0, 100),
        blendMode: (json['blendMode'] as String?) ?? 'normal',
        pivotX: (json['pivotX'] as num?)?.toInt(),
        pivotY: (json['pivotY'] as num?)?.toInt(),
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
    this.author = 'Studio Pixel Art',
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
  PalettePreset(
    id: 'pf-studio-32',
    name: 'PixelForge Studio 32 (Completa)',
    colors: const [
      RGBA(11, 12, 16),
      RGBA(28, 32, 43),
      RGBA(50, 59, 79),
      RGBA(82, 96, 125),
      RGBA(130, 147, 181),
      RGBA(189, 208, 240),
      RGBA(248, 250, 252),
      RGBA(74, 37, 17),
      RGBA(124, 63, 29),
      RGBA(184, 101, 53),
      RGBA(227, 152, 100),
      RGBA(247, 197, 159),
      RGBA(255, 229, 208),
      RGBA(110, 16, 25),
      RGBA(184, 29, 42),
      RGBA(239, 68, 68),
      RGBA(249, 115, 22),
      RGBA(245, 158, 11),
      RGBA(250, 204, 21),
      RGBA(254, 240, 138),
      RGBA(6, 78, 59),
      RGBA(4, 120, 87),
      RGBA(16, 185, 129),
      RGBA(110, 231, 183),
      RGBA(163, 230, 53),
      RGBA(30, 58, 138),
      RGBA(29, 78, 216),
      RGBA(59, 130, 246),
      RGBA(56, 189, 248),
      RGBA(165, 243, 252),
      RGBA(88, 28, 135),
      RGBA(147, 51, 234),
    ],
  ),
  PalettePreset(
    id: 'pf-arcade-24',
    name: 'Arcade 16-Bit Vibrante 24',
    colors: const [
      RGBA(20, 12, 28),
      RGBA(46, 34, 47),
      RGBA(68, 36, 52),
      RGBA(98, 60, 76),
      RGBA(133, 76, 48),
      RGBA(210, 125, 44),
      RGBA(218, 212, 94),
      RGBA(222, 238, 214),
      RGBA(48, 52, 109),
      RGBA(78, 74, 78),
      RGBA(133, 149, 161),
      RGBA(89, 125, 206),
      RGBA(109, 194, 202),
      RGBA(210, 170, 153),
      RGBA(133, 49, 49),
      RGBA(208, 70, 72),
      RGBA(224, 111, 139),
      RGBA(246, 169, 169),
      RGBA(52, 101, 36),
      RGBA(109, 170, 44),
      RGBA(162, 210, 64),
      RGBA(91, 49, 141),
      RGBA(140, 82, 210),
      RGBA(245, 183, 0),
    ],
  ),
  PalettePreset(
    id: 'pf-skin-portraits-16',
    name: 'Tons de Pele & Retratos 16',
    colors: const [
      RGBA(28, 19, 17),
      RGBA(51, 32, 27),
      RGBA(79, 49, 40),
      RGBA(110, 69, 55),
      RGBA(141, 91, 73),
      RGBA(173, 117, 94),
      RGBA(200, 144, 119),
      RGBA(224, 173, 147),
      RGBA(242, 200, 176),
      RGBA(252, 224, 206),
      RGBA(255, 243, 235),
      RGBA(217, 107, 112),
      RGBA(158, 42, 43),
      RGBA(59, 89, 152),
      RGBA(61, 139, 110),
      RGBA(230, 184, 77),
    ],
  ),
  PalettePreset(
    id: 'pf-nature-forest-16',
    name: 'Natureza & Floresta 16',
    colors: const [
      RGBA(13, 27, 20),
      RGBA(24, 51, 36),
      RGBA(36, 82, 53),
      RGBA(54, 120, 71),
      RGBA(82, 163, 91),
      RGBA(123, 206, 114),
      RGBA(181, 232, 135),
      RGBA(230, 247, 176),
      RGBA(41, 28, 22),
      RGBA(77, 51, 38),
      RGBA(120, 81, 59),
      RGBA(166, 118, 88),
      RGBA(30, 78, 104),
      RGBA(50, 130, 166),
      RGBA(110, 193, 228),
      RGBA(244, 211, 94),
    ],
  ),
  PalettePreset(
    id: 'pf-fire-lava-16',
    name: 'Fogo, Lava & Magia 16',
    colors: const [
      RGBA(15, 8, 12),
      RGBA(36, 16, 24),
      RGBA(66, 22, 34),
      RGBA(110, 27, 38),
      RGBA(161, 34, 36),
      RGBA(214, 56, 38),
      RGBA(242, 100, 25),
      RGBA(246, 146, 30),
      RGBA(251, 191, 36),
      RGBA(254, 240, 138),
      RGBA(255, 255, 255),
      RGBA(40, 22, 66),
      RGBA(78, 36, 127),
      RGBA(128, 56, 201),
      RGBA(192, 108, 245),
      RGBA(56, 189, 248),
    ],
  ),
  PalettePreset(
    id: 'pf-ocean-ice-16',
    name: 'Oceano & Gelo Cristalino 16',
    colors: const [
      RGBA(7, 17, 30),
      RGBA(14, 34, 56),
      RGBA(22, 56, 89),
      RGBA(30, 82, 128),
      RGBA(40, 113, 168),
      RGBA(56, 149, 211),
      RGBA(88, 184, 242),
      RGBA(140, 220, 255),
      RGBA(196, 240, 255),
      RGBA(240, 251, 255),
      RGBA(15, 59, 60),
      RGBA(27, 107, 105),
      RGBA(43, 163, 155),
      RGBA(92, 224, 210),
      RGBA(165, 247, 232),
      RGBA(245, 158, 11),
    ],
  ),
  PalettePreset(
    id: 'pf-pastel-cozy-16',
    name: 'Pastel Cozy & Kawaii 16',
    colors: const [
      RGBA(43, 35, 51),
      RGBA(82, 70, 97),
      RGBA(134, 120, 153),
      RGBA(200, 190, 217),
      RGBA(255, 249, 251),
      RGBA(255, 181, 194),
      RGBA(255, 133, 161),
      RGBA(255, 201, 153),
      RGBA(255, 230, 153),
      RGBA(193, 240, 178),
      RGBA(130, 217, 160),
      RGBA(153, 230, 255),
      RGBA(128, 191, 255),
      RGBA(196, 168, 255),
      RGBA(232, 168, 255),
      RGBA(184, 139, 114),
    ],
  ),
  PalettePreset(
    id: 'pf-gothic-dark-16',
    name: 'Terror Gótico & Dark Fantasy 16',
    colors: const [
      RGBA(8, 7, 10),
      RGBA(22, 20, 28),
      RGBA(39, 36, 48),
      RGBA(62, 57, 74),
      RGBA(92, 86, 107),
      RGBA(133, 126, 150),
      RGBA(184, 178, 199),
      RGBA(230, 225, 240),
      RGBA(59, 10, 17),
      RGBA(110, 19, 30),
      RGBA(168, 32, 46),
      RGBA(43, 29, 22),
      RGBA(84, 59, 44),
      RGBA(143, 106, 78),
      RGBA(199, 159, 105),
      RGBA(74, 107, 93),
    ],
  ),
  PalettePreset(
    id: 'pf-retro-8bit-16',
    name: 'Console Retrô 8-Bit 16',
    colors: const [
      RGBA(0, 0, 0),
      RGBA(29, 43, 83),
      RGBA(126, 37, 83),
      RGBA(0, 135, 81),
      RGBA(171, 82, 54),
      RGBA(95, 87, 79),
      RGBA(194, 195, 199),
      RGBA(255, 241, 232),
      RGBA(255, 0, 77),
      RGBA(255, 163, 0),
      RGBA(255, 236, 39),
      RGBA(0, 228, 54),
      RGBA(41, 173, 255),
      RGBA(131, 118, 156),
      RGBA(255, 119, 168),
      RGBA(255, 204, 170),
    ],
  ),
  PalettePreset(
    id: 'pf-grayscale-12',
    name: 'Escala de Cinzas & Valores 12',
    colors: const [
      RGBA(5, 6, 8),
      RGBA(20, 23, 31),
      RGBA(38, 43, 56),
      RGBA(58, 66, 84),
      RGBA(81, 91, 112),
      RGBA(106, 117, 140),
      RGBA(133, 145, 168),
      RGBA(161, 173, 194),
      RGBA(189, 199, 217),
      RGBA(215, 223, 236),
      RGBA(237, 242, 248),
      RGBA(255, 255, 255),
    ],
  ),
  PalettePreset(
    id: 'classic-pico8-16',
    name: 'PICO-8 Clássica (16)',
    colors: const [
      RGBA(0, 0, 0), RGBA(29, 43, 83), RGBA(126, 37, 83), RGBA(0, 135, 81),
      RGBA(171, 82, 54), RGBA(95, 87, 79), RGBA(194, 195, 199), RGBA(255, 241, 232),
      RGBA(255, 0, 77), RGBA(255, 163, 0), RGBA(255, 236, 39), RGBA(0, 228, 54),
      RGBA(41, 173, 255), RGBA(131, 118, 156), RGBA(255, 119, 168), RGBA(255, 204, 170),
    ],
  ),
  PalettePreset(
    id: 'classic-sweetie16',
    name: 'Sweetie 16 (Clássica)',
    colors: const [
      RGBA(26, 28, 44), RGBA(93, 39, 93), RGBA(177, 62, 83), RGBA(239, 125, 87),
      RGBA(255, 205, 117), RGBA(167, 240, 112), RGBA(56, 183, 100), RGBA(37, 113, 121),
      RGBA(41, 54, 111), RGBA(59, 93, 201), RGBA(65, 166, 246), RGBA(115, 239, 247),
      RGBA(244, 244, 244), RGBA(148, 176, 194), RGBA(86, 108, 134), RGBA(51, 60, 87),
    ],
  ),
  PalettePreset(
    id: 'classic-endesga32',
    name: 'Endesga 32 (Lospec)',
    colors: const [
      RGBA(190, 74, 47), RGBA(215, 118, 67), RGBA(234, 212, 170), RGBA(228, 166, 114),
      RGBA(184, 111, 80), RGBA(115, 62, 57), RGBA(62, 39, 49), RGBA(162, 38, 51),
      RGBA(228, 59, 68), RGBA(247, 118, 34), RGBA(254, 174, 52), RGBA(254, 231, 97),
      RGBA(99, 199, 77), RGBA(62, 137, 72), RGBA(38, 92, 66), RGBA(25, 60, 62),
      RGBA(18, 78, 137), RGBA(0, 153, 219), RGBA(44, 232, 245), RGBA(255, 255, 255),
      RGBA(192, 203, 220), RGBA(139, 155, 180), RGBA(90, 105, 136), RGBA(58, 68, 102),
      RGBA(38, 43, 68), RGBA(24, 20, 37), RGBA(255, 0, 68), RGBA(104, 56, 108),
      RGBA(181, 80, 136), RGBA(246, 117, 122), RGBA(232, 183, 150), RGBA(194, 133, 105),
    ],
  ),
  PalettePreset(
    id: 'classic-apollo',
    name: 'Apollo 24 (Rampas)',
    colors: const [
      RGBA(23, 32, 56), RGBA(37, 58, 94), RGBA(60, 94, 139), RGBA(79, 143, 186), RGBA(115, 190, 211), RGBA(164, 221, 219),
      RGBA(25, 51, 45), RGBA(37, 86, 46), RGBA(70, 130, 50), RGBA(117, 167, 67), RGBA(168, 202, 88), RGBA(208, 218, 145),
      RGBA(77, 43, 50), RGBA(122, 72, 65), RGBA(173, 119, 87), RGBA(192, 148, 115), RGBA(215, 181, 148), RGBA(231, 213, 179),
      RGBA(52, 28, 39), RGBA(96, 44, 44), RGBA(136, 75, 43), RGBA(190, 119, 43), RGBA(222, 158, 65), RGBA(232, 193, 112),
    ],
  ),
  PalettePreset(
    id: 'classic-gb-pocket',
    name: 'GameBoy Pocket (4)',
    colors: const [
      RGBA(27, 38, 32), RGBA(74, 93, 82), RGBA(143, 160, 147), RGBA(213, 224, 213),
    ],
  ),
  PalettePreset(
    id: 'classic-resurrect32',
    name: 'Resurrect 32 (Indie)',
    colors: const [
      RGBA(46, 34, 47), RGBA(62, 53, 70), RGBA(98, 85, 101), RGBA(150, 108, 108),
      RGBA(171, 148, 122), RGBA(105, 79, 98), RGBA(127, 112, 138), RGBA(155, 171, 178),
      RGBA(199, 220, 208), RGBA(255, 255, 255), RGBA(110, 39, 39), RGBA(179, 56, 49),
      RGBA(234, 79, 54), RGBA(245, 125, 74), RGBA(174, 35, 52), RGBA(232, 59, 59),
      RGBA(251, 107, 29), RGBA(247, 150, 23), RGBA(249, 194, 43), RGBA(122, 48, 69),
      RGBA(158, 69, 57), RGBA(205, 104, 61), RGBA(230, 144, 78), RGBA(251, 185, 84),
      RGBA(76, 62, 36), RGBA(103, 102, 51), RGBA(162, 169, 71), RGBA(213, 224, 75),
      RGBA(30, 188, 115), RGBA(145, 219, 105), RGBA(77, 101, 180), RGBA(77, 155, 230),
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

int computeCrc32Int(List<int> bytes) {
  int crc = 0xFFFFFFFF;
  for (int i = 0; i < bytes.length; i++) {
    final b = bytes[i] & 0xFF;
    crc = (_crc32Table[(crc ^ b) & 0xFF] ^ (crc >>> 8)) & 0xFFFFFFFF;
  }
  return (crc ^ 0xFFFFFFFF) & 0xFFFFFFFF;
}

String computeCrc32Hex(List<int> bytes) {
  final out = computeCrc32Int(bytes);
  return out.toRadixString(16).padLeft(8, '0').toUpperCase();
}

class PxForgeReferenceSnapshot {
  final String name;
  final PixelBuffer originalBuffer;
  final String displayMode; // 'off' | 'underlay' | 'side_by_side' | 'both'
  final String sourceMode; // 'pixelated' | 'original'
  final int opacity; // 10..100
  final ({int x, int y, int width, int height})? effectiveCropRect;
  final MobilePdiOptions options;

  const PxForgeReferenceSnapshot({
    required this.name,
    required this.originalBuffer,
    required this.displayMode,
    required this.sourceMode,
    required this.opacity,
    required this.effectiveCropRect,
    required this.options,
  });
}

class DeserializedPxForgeDocument {
  final SpriteDocument document;
  final List<PalettePreset> palettes;
  final String schemaVersion;
  final String appVersion;
  final PxForgeReferenceSnapshot? referenceImage;
  final String? migratedFromVersion;

  const DeserializedPxForgeDocument({
    required this.document,
    required this.palettes,
    required this.schemaVersion,
    required this.appVersion,
    this.referenceImage,
    this.migratedFromVersion,
  });
}

class SpriteDocumentSnapshot {
  final int width;
  final int height;
  final String activePaletteId;
  final List<LayerModel> layers;
  final List<FrameModel> frames;
  final List<AnimationTagModel> tags;
  final Map<String, CelModel> cels;
  final String activeLayerId;
  final String activeFrameId;

  SpriteDocumentSnapshot({
    required this.width,
    required this.height,
    required this.activePaletteId,
    required this.layers,
    required this.frames,
    required this.tags,
    required this.cels,
    required this.activeLayerId,
    required this.activeFrameId,
  });

  int get estimatedBytes {
    int total = 256;
    for (final c in cels.values) {
      total += c.buffer.data.lengthInBytes + 64;
    }
    return total;
  }
}

class SpriteDocument {
  String id;
  String name;
  int width;
  int height;
  String colorMode;
  String createdAt;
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
    this.colorMode = 'rgba',
    String? createdAt,
    required this.activePaletteId,
    required this.layers,
    required this.frames,
    required this.cels,
    required this.tags,
  }) : createdAt = createdAt ?? DateTime.now().toUtc().toIso8601String();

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

  void pruneOrphanCels() {
    final validLayers = {for (final l in layers) l.id};
    final validFrames = {for (final f in frames) f.id};
    cels.removeWhere((key, cel) =>
        !validLayers.contains(cel.layerId) ||
        !validFrames.contains(cel.frameId));
  }

  void clampTagsToFrameCount() {
    if (frames.isEmpty) {
      tags = [];
      return;
    }
    final maxIdx = frames.length - 1;
    tags = tags.map((t) {
      final from = t.fromFrameIndex.clamp(0, maxIdx);
      final to = t.toFrameIndex.clamp(from, maxIdx);
      return AnimationTagModel(
        id: t.id,
        name: t.name,
        fromFrameIndex: from,
        toFrameIndex: to,
        direction: t.direction,
      );
    }).toList();
  }

  void rotateDocument90CW() {
    final oldW = width;
    final oldH = height;
    final newW = oldH;
    final newH = oldW;

    for (final layer in layers) {
      for (final frame in frames) {
        final cel = getOrCreateCel(layer.id, frame.id);
        final oldBuf = cel.buffer;
        final nextBuf = PixelBuffer(newW, newH);
        for (int sy = 0; sy < oldBuf.height; sy++) {
          for (int sx = 0; sx < oldBuf.width; sx++) {
            final px = oldBuf.getPixel(sx, sy);
            if (px.a == 0) continue;
            nextBuf.setPixel(newW - 1 - sy, sx, px);
          }
        }
        cel.buffer = nextBuf;
      }
    }
    width = newW;
    height = newH;
    pruneOrphanCels();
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
      activePaletteId: activePaletteId,
      layers: layers.map((l) => l.clone()).toList(),
      frames: frames.map((f) => f.clone()).toList(),
      tags: tags.map((t) => t.clone()).toList(),
      cels: clonedCels,
      activeLayerId: activeLayerId,
      activeFrameId: activeFrameId,
    );
  }

  void restoreSnapshot(SpriteDocumentSnapshot snap) {
    width = snap.width;
    height = snap.height;
    activePaletteId = snap.activePaletteId;
    layers = snap.layers.map((l) => l.clone()).toList();
    frames = snap.frames.map((f) => f.clone()).toList();
    tags = snap.tags.map((t) => t.clone()).toList();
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
    pruneOrphanCels();
  }

  static int _blendChannel(int dst, int src, String mode) {
    switch (mode) {
      case 'multiply':
        return ((dst * src) / 255.0).round().clamp(0, 255);
      case 'add':
        return math.min(255, dst + src);
      case 'overlay':
        return dst < 128
            ? ((2 * dst * src) / 255.0).round().clamp(0, 255)
            : (255 - (2 * (255 - dst) * (255 - src)) / 255.0)
                .round()
                .clamp(0, 255);
      default:
        return src;
    }
  }

  static void blendBufferSourceOver(
    PixelBuffer dst,
    PixelBuffer src,
    int layerOpacityPercent, {
    String blendMode = 'normal',
    int offsetX = 0,
    int offsetY = 0,
    PixelBuffer? clipMask,
  }) {
    if (layerOpacityPercent <= 0) return;
    final factor = layerOpacityPercent.clamp(0, 100) / 100.0;

    for (int sy = 0; sy < src.height; sy++) {
      final dy = sy + offsetY;
      if (dy < 0 || dy >= dst.height) continue;
      for (int sx = 0; sx < src.width; sx++) {
        final dx = sx + offsetX;
        if (dx < 0 || dx >= dst.width) continue;

        final sIdx = src.pixelIndex(sx, sy);
        final rawA = src.data[sIdx + 3];
        if (rawA == 0) continue;

        double clipFactor = 1.0;
        if (clipMask != null) {
          if (!clipMask.isWithinBounds(dx, dy)) continue;
          final maskA = clipMask.data[clipMask.pixelIndex(dx, dy) + 3];
          if (maskA == 0) continue;
          clipFactor = maskA / 255.0;
        }

        final srcA = (rawA / 255.0) * factor * clipFactor;
        if (srcA <= 0) continue;

        final dIdx = dst.pixelIndex(dx, dy);
        final dstA = dst.data[dIdx + 3] / 255.0;

        final sr = src.data[sIdx];
        final sg = src.data[sIdx + 1];
        final sb = src.data[sIdx + 2];

        final dr = dst.data[dIdx];
        final dg = dst.data[dIdx + 1];
        final db = dst.data[dIdx + 2];

        int effR = sr;
        int effG = sg;
        int effB = sb;
        if (blendMode != 'normal' && dstA > 0) {
          final br = _blendChannel(dr, sr, blendMode);
          final bg = _blendChannel(dg, sg, blendMode);
          final bb = _blendChannel(db, sb, blendMode);
          effR = (sr * (1.0 - dstA) + br * dstA).round().clamp(0, 255);
          effG = (sg * (1.0 - dstA) + bg * dstA).round().clamp(0, 255);
          effB = (sb * (1.0 - dstA) + bb * dstA).round().clamp(0, 255);
        }

        if (srcA >= 0.999 || dstA == 0) {
          dst.data[dIdx] = effR;
          dst.data[dIdx + 1] = effG;
          dst.data[dIdx + 2] = effB;
          dst.data[dIdx + 3] = (srcA * 255).round();
          continue;
        }

        final outA = srcA + dstA * (1.0 - srcA);
        if (outA <= 0) continue;

        dst.data[dIdx] =
            ((effR * srcA + dr * dstA * (1.0 - srcA)) / outA).round();
        dst.data[dIdx + 1] =
            ((effG * srcA + dg * dstA * (1.0 - srcA)) / outA).round();
        dst.data[dIdx + 2] =
            ((effB * srcA + db * dstA * (1.0 - srcA)) / outA).round();
        dst.data[dIdx + 3] = (outA * 255).round();
      }
    }
  }

  PixelBuffer compositeFrame(String frameId) {
    final out = PixelBuffer(width, height);
    PixelBuffer? lastBaseMask;
    for (int i = layers.length - 1; i >= 0; i--) {
      final layer = layers[i];
      if (!layer.visible || layer.opacity <= 0) {
        if (!layer.clippingMask) {
          lastBaseMask = null;
        }
        continue;
      }
      final cel = cels[makeCelKey(layer.id, frameId)];
      if (cel == null) {
        if (!layer.clippingMask) {
          lastBaseMask = null;
        }
        continue;
      }
      if (layer.clippingMask) {
        if (lastBaseMask == null) continue;
        blendBufferSourceOver(
          out,
          cel.buffer,
          layer.opacity,
          blendMode: layer.blendMode,
          offsetX: cel.offsetX,
          offsetY: cel.offsetY,
          clipMask: lastBaseMask,
        );
      } else {
        lastBaseMask = cel.buffer;
        blendBufferSourceOver(
          out,
          cel.buffer,
          layer.opacity,
          blendMode: layer.blendMode,
          offsetX: cel.offsetX,
          offsetY: cel.offsetY,
        );
      }
    }
    return out;
  }

  PixelBuffer renderOnionSkin(
    String activeFrameId, {
    RGBA prevTint = const RGBA(56, 189, 248, 255),
    RGBA nextTint = const RGBA(16, 185, 129, 255),
  }) {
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
              RGBA((px.r + prevTint.r) ~/ 2, (px.g + prevTint.g) ~/ 2,
                  (px.b + prevTint.b) ~/ 2, 95),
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
              RGBA((px.r + nextTint.r) ~/ 2, (px.g + nextTint.g) ~/ 2,
                  (px.b + nextTint.b) ~/ 2, 85),
            );
          }
        }
      }
    }
    return out;
  }

  /// Exporta o projeto para o formato `.pxforge` Schema `2.0.0` (compressão Zlib RFC-1950 + CRC32
  /// + persistência de imagem de referência e enquadramento proporcional), compatível com o Desktop.
  String serializeToPxForgeJson(
    List<PalettePreset> palettes, {
    PxForgeReferenceSnapshot? referenceImage,
    bool compressZlib = true,
  }) {
    final nowIso = DateTime.now().toUtc().toIso8601String();
    final encoding = compressZlib ? 'zlib' : 'raw';
    final serializedCels = <Map<String, dynamic>>[];

    for (final layer in layers) {
      for (final frame in frames) {
        if (!hasCelContent(layer.id, frame.id)) continue;
        final cel = getOrCreateCel(layer.id, frame.id);
        final payloadBytes =
            compressZlib ? zlib.encode(cel.buffer.data) : cel.buffer.data;
        serializedCels.add({
          'id': cel.id,
          'layerId': cel.layerId,
          'frameId': cel.frameId,
          'offsetX': cel.offsetX,
          'offsetY': cel.offsetY,
          'width': cel.buffer.width,
          'height': cel.buffer.height,
          'encoding': encoding,
          'uncompressedByteLength': cel.buffer.data.length,
          'checksumCrc32': computeCrc32Hex(cel.buffer.data),
          'rgbaBase64': base64Encode(payloadBytes),
        });
      }
    }

    Map<String, dynamic>? serializedRef;
    if (referenceImage != null) {
      final orig = referenceImage.originalBuffer;
      final refPayload = compressZlib ? zlib.encode(orig.data) : orig.data;
      serializedRef = {
        'name': referenceImage.name,
        'width': orig.width,
        'height': orig.height,
        'encoding': encoding,
        'checksumCrc32': computeCrc32Hex(orig.data),
        'rgbaBase64': base64Encode(refPayload),
        'displayMode': referenceImage.displayMode,
        'sourceMode': referenceImage.sourceMode,
        'opacity': referenceImage.opacity.clamp(10, 100),
        if (referenceImage.effectiveCropRect != null)
          'effectiveCropRect': {
            'x': referenceImage.effectiveCropRect!.x,
            'y': referenceImage.effectiveCropRect!.y,
            'width': referenceImage.effectiveCropRect!.width,
            'height': referenceImage.effectiveCropRect!.height,
          },
        'options': referenceImage.options.toJson(),
      };
    }

    final payload = <String, dynamic>{
      'manifest': {
        'magic': 'PXFORGE_STUDIO_PROJECT',
        'schemaVersion': kPxForgeSupportedSchemaVersion,
        'appName': 'PixelForge Studio Mobile',
        'appVersion': kPxForgeAppVersion,
        'createdAt': createdAt,
        'updatedAt': nowIso,
      },
      'document': {
        'id': id,
        'name': name,
        'width': width,
        'height': height,
        'colorMode': colorMode,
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
      'referenceImage': ?serializedRef,
    };

    return const JsonEncoder.withIndent('  ').convert(payload);
  }

  /// Importa e valida arquivo `.pxforge` (`2.0.0` com Zlib + referência, ou migração automática da `1.0.0`),
  /// verificando checksum CRC32 por Cel e imagem de referência.
  static DeserializedPxForgeDocument deserializeFromPxForgeJsonDetailed(
    String rawJson,
  ) {
    if (rawJson.length > 64 * 1024 * 1024) {
      throw const FormatException(
        'Arquivo .pxforge excede o limite máximo seguro de 64 MB.',
      );
    }
    final decoded = jsonDecode(rawJson) as Map<String, dynamic>;
    final manifest = decoded['manifest'] as Map<String, dynamic>?;
    if (manifest == null || manifest['magic'] != 'PXFORGE_STUDIO_PROJECT') {
      throw const FormatException('Arquivo .pxforge inválido.');
    }

    final rawSchemaVersion = (manifest['schemaVersion'] as String?) ?? '';
    String? migratedFrom;
    if (rawSchemaVersion == '1.0.0') {
      migratedFrom = '1.0.0';
    } else if (rawSchemaVersion != kPxForgeSupportedSchemaVersion) {
      throw FormatException(
          'Versão de schema incompatível: $rawSchemaVersion');
    }

    final docJson = decoded['document'] as Map<String, dynamic>;
    final w = (docJson['width'] as num).toInt();
    final h = (docJson['height'] as num).toInt();
    if (w <= 0 || h <= 0 || w > 2048 || h > 2048) {
      throw FormatException(
          'Dimensões de canvas inválidas no .pxforge: ${w}x$h (permitido 1..2048).');
    }

    final parsedLayers = (docJson['layers'] as List<dynamic>)
        .map((e) => LayerModel.fromJson(e as Map<String, dynamic>))
        .toList();
    final parsedFrames = (docJson['frames'] as List<dynamic>)
        .map((e) => FrameModel.fromJson(e as Map<String, dynamic>))
        .toList();
    if (parsedLayers.isEmpty || parsedFrames.isEmpty) {
      throw const FormatException(
          'Documento .pxforge inválido: deve possuir ao menos 1 camada e 1 frame.');
    }
    for (int i = 0; i < parsedFrames.length; i++) {
      parsedFrames[i].index = i;
    }

    final parsedTags = ((docJson['tags'] as List<dynamic>?) ?? [])
        .map((e) => AnimationTagModel.fromJson(e as Map<String, dynamic>))
        .toList();

    final parsedPalettes = ((decoded['palettes'] as List<dynamic>?) ?? [])
        .map((e) {
          final m = e as Map<String, dynamic>;
          final cols = ((m['colors'] as List<dynamic>?) ?? [])
              .map((c) {
                final cm = c as Map<String, dynamic>;
                return RGBA(
                  (cm['r'] as num).toInt().clamp(0, 255),
                  (cm['g'] as num).toInt().clamp(0, 255),
                  (cm['b'] as num).toInt().clamp(0, 255),
                  ((cm['a'] as num?)?.toInt() ?? 255).clamp(0, 255),
                );
              })
              .toList();
          return PalettePreset(
            id: (m['id'] as String?) ?? 'pal-imported',
            name: (m['name'] as String?) ?? 'Paleta Importada',
            author: (m['author'] as String?) ?? 'PixelForge Studio',
            license: (m['license'] as String?) ?? 'CC0-1.0',
            colors: cols.isNotEmpty ? cols : kDefaultPalettes.first.colors,
          );
        })
        .toList();

    final doc = SpriteDocument(
      id: (docJson['id'] as String?) ?? 'doc-mobile',
      name: (docJson['name'] as String?) ?? 'Projeto_Mobile',
      width: w,
      height: h,
      colorMode: (docJson['colorMode'] as String?) ?? 'rgba',
      createdAt: (manifest['createdAt'] as String?),
      activePaletteId:
          (docJson['activePaletteId'] as String?) ?? 'pf-master-16',
      layers: parsedLayers,
      frames: parsedFrames,
      cels: {},
      tags: parsedTags,
    );
    doc.clampTagsToFrameCount();

    for (final l in parsedLayers) {
      for (final f in parsedFrames) {
        doc.getOrCreateCel(l.id, f.id);
      }
    }

    final expectedBytes = w * h * 4;
    final celsList = (docJson['cels'] as List<dynamic>?) ?? [];
    for (final cItem in celsList) {
      final cMap = cItem as Map<String, dynamic>;
      final layerId = cMap['layerId'] as String;
      final frameId = cMap['frameId'] as String;
      if (!doc.layers.any((l) => l.id == layerId) ||
          !doc.frames.any((f) => f.id == frameId)) {
        continue;
      }
      final encoding = (cMap['encoding'] as String?) ?? 'raw';
      final expectedCrc = (cMap['checksumCrc32'] as String).toUpperCase();
      final rawDecoded = base64Decode(cMap['rgbaBase64'] as String);
      final bytes = encoding == 'zlib'
          ? Uint8List.fromList(zlib.decode(rawDecoded))
          : Uint8List.fromList(rawDecoded);

      if (bytes.length != expectedBytes) {
        throw FormatException(
          'Tamanho inválido no Cel ${cMap['id']}: ${bytes.length} != $expectedBytes.',
        );
      }

      final actualCrc = computeCrc32Hex(bytes);
      if (actualCrc != expectedCrc) {
        throw FormatException(
            'Corrupção detectada no Cel ${cMap['id']}: CRC32 inválido.');
      }
      final key = makeCelKey(layerId, frameId);
      doc.cels[key] = CelModel(
        id: (cMap['id'] as String?) ?? 'cel-$layerId-$frameId',
        layerId: layerId,
        frameId: frameId,
        offsetX: ((cMap['offsetX'] as num?) ?? 0).toInt(),
        offsetY: ((cMap['offsetY'] as num?) ?? 0).toInt(),
        buffer: PixelBuffer(w, h, bytes),
      );
    }

    PxForgeReferenceSnapshot? restoredRef;
    final refJson = decoded['referenceImage'] as Map<String, dynamic>?;
    if (refJson != null) {
      final rw = (refJson['width'] as num).toInt();
      final rh = (refJson['height'] as num).toInt();
      if (rw <= 0 || rh <= 0 || rw > 4096 || rh > 4096) {
        throw FormatException(
            'Dimensões inválidas na imagem de referência (.pxforge): ${rw}x$rh.');
      }
      final enc = (refJson['encoding'] as String?) ?? 'raw';
      final expectedRefCrc = (refJson['checksumCrc32'] as String).toUpperCase();
      final rawRef = base64Decode(refJson['rgbaBase64'] as String);
      final refBytes = enc == 'zlib'
          ? Uint8List.fromList(zlib.decode(rawRef))
          : Uint8List.fromList(rawRef);
      if (refBytes.length != rw * rh * 4 ||
          computeCrc32Hex(refBytes) != expectedRefCrc) {
        throw const FormatException(
            'Corrupção detectada na imagem de referência (.pxforge).');
      }
      final cropMap = refJson['effectiveCropRect'] as Map<String, dynamic>?;
      final cropRect = cropMap != null
          ? (
              x: (cropMap['x'] as num).toInt(),
              y: (cropMap['y'] as num).toInt(),
              width: (cropMap['width'] as num).toInt(),
              height: (cropMap['height'] as num).toInt(),
            )
          : null;
      final optsMap =
          (refJson['options'] as Map<String, dynamic>?) ?? <String, dynamic>{};
      final rawRefName = (refJson['name'] as String?)?.trim() ?? '';
      restoredRef = PxForgeReferenceSnapshot(
        name: rawRefName.isNotEmpty ? rawRefName : 'Imagem_Referencia',
        originalBuffer: PixelBuffer(rw, rh, refBytes),
        displayMode: (refJson['displayMode'] as String?) ?? 'both',
        sourceMode: (refJson['sourceMode'] as String?) ?? 'pixelated',
        opacity: ((refJson['opacity'] as num?)?.toInt() ?? 45).clamp(10, 100),
        effectiveCropRect: cropRect,
        options: MobilePdiOptions.fromJson(optsMap),
      );
    }

    return DeserializedPxForgeDocument(
      document: doc,
      palettes: parsedPalettes.isNotEmpty
          ? parsedPalettes
          : kDefaultPalettes.map((p) => p.clone()).toList(),
      schemaVersion: kPxForgeSupportedSchemaVersion,
      appVersion: (manifest['appVersion'] as String?) ?? kPxForgeAppVersion,
      referenceImage: restoredRef,
      migratedFromVersion: migratedFrom,
    );
  }

  /// Mantém compatibilidade com chamadores existentes que aguardam apenas `SpriteDocument`.
  static SpriteDocument deserializeFromPxForgeJson(String rawJson) {
    return deserializeFromPxForgeJsonDetailed(rawJson).document;
  }
}
