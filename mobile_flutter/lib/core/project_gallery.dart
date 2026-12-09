import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';
import 'pixel_buffer.dart';
import 'png_spritesheet_exporter.dart';

class MobileGalleryProjectItem {
  final String id;
  final String name;
  final int width;
  final int height;
  final int frameCount;
  final int layerCount;
  final String savedAt;
  final Uint8List thumbnailPng;
  final String pxforgeJson;

  const MobileGalleryProjectItem({
    required this.id,
    required this.name,
    required this.width,
    required this.height,
    required this.frameCount,
    required this.layerCount,
    required this.savedAt,
    required this.thumbnailPng,
    required this.pxforgeJson,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'width': width,
        'height': height,
        'frameCount': frameCount,
        'layerCount': layerCount,
        'savedAt': savedAt,
        'thumbnailBase64': base64Encode(thumbnailPng),
        'pxforgeJson': pxforgeJson,
      };

  factory MobileGalleryProjectItem.fromJson(Map<String, dynamic> json) {
    return MobileGalleryProjectItem(
      id: json['id'] as String,
      name: json['name'] as String,
      width: (json['width'] as num).toInt(),
      height: (json['height'] as num).toInt(),
      frameCount: ((json['frameCount'] as num?) ?? 1).toInt(),
      layerCount: ((json['layerCount'] as num?) ?? 1).toInt(),
      savedAt: (json['savedAt'] as String?) ?? DateTime.now().toIso8601String(),
      thumbnailPng: base64Decode((json['thumbnailBase64'] as String?) ?? ''),
      pxforgeJson: (json['pxforgeJson'] as String?) ?? '',
    );
  }
}

class MobileProjectGalleryEngine {
  static const int maxProjects = 24;

  /// Gera uma miniatura PNG Nearest-Neighbor nítida (até 64×64) para exibição na Galeria Visual.
  static Uint8List buildThumbnailPng(PixelBuffer source, {int maxSide = 64}) {
    final largest = math.max(source.width, source.height);
    final double scale = largest > maxSide ? maxSide / largest : math.max(1.0, (maxSide / largest).floorToDouble());
    final outW = math.max(1, (source.width * scale).round());
    final outH = math.max(1, (source.height * scale).round());
    final out = PixelBuffer(outW, outH);

    for (int y = 0; y < outH; y++) {
      final sy = math.min(source.height - 1, (y * source.height) ~/ outH);
      for (int x = 0; x < outW; x++) {
        final sx = math.min(source.width - 1, (x * source.width) ~/ outW);
        final px = source.getPixel(sx, sy);
        if (px.a > 0) {
          out.setPixel(x, y, px);
        }
      }
    }
    return PngSpritesheetExporter.encodePngRgba(out);
  }
}
