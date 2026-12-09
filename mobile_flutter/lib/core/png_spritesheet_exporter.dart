import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';
import 'pixel_buffer.dart';
import 'sprite_document.dart';

enum SpritesheetLayoutMode { horizontal, vertical, grid }

enum EngineExportPreset {
  genericJson,
  godotSpriteframes,
  unityTextureImporter,
  unrealPaper2d,
}

class SpritesheetExportConfig {
  final SpritesheetLayoutMode layoutMode;
  final int columns;
  final int padding;
  final int spacing;
  final int scale;
  final EngineExportPreset enginePreset;
  final String? imageFileName;
  final bool trimTransparent;

  const SpritesheetExportConfig({
    this.layoutMode = SpritesheetLayoutMode.grid,
    this.columns = 4,
    this.padding = 0,
    this.spacing = 0,
    this.scale = 1,
    this.enginePreset = EngineExportPreset.godotSpriteframes,
    this.imageFileName,
    this.trimTransparent = false,
  });
}

class SpritesheetFrameRect {
  final String frameId;
  final int frameIndex;
  final int x;
  final int y;
  final int w;
  final int h;
  final int durationMs;

  const SpritesheetFrameRect({
    required this.frameId,
    required this.frameIndex,
    required this.x,
    required this.y,
    required this.w,
    required this.h,
    required this.durationMs,
  });
}

class SpritesheetLayoutPlan {
  final int columns;
  final int rows;
  final int sheetWidth;
  final int sheetHeight;
  final int cellWidth;
  final int cellHeight;
  final int padding;
  final int spacing;
  final int scale;
  final List<SpritesheetFrameRect> frameRects;

  const SpritesheetLayoutPlan({
    required this.columns,
    required this.rows,
    required this.sheetWidth,
    required this.sheetHeight,
    required this.cellWidth,
    required this.cellHeight,
    required this.padding,
    required this.spacing,
    required this.scale,
    required this.frameRects,
  });
}

class GeneratedSpritesheetBundle {
  final SpritesheetLayoutPlan layout;
  final PixelBuffer sheetBuffer;
  final Uint8List pngBytes;
  final Map<String, dynamic> metadata;
  final String metadataJson;

  const GeneratedSpritesheetBundle({
    required this.layout,
    required this.sheetBuffer,
    required this.pngBytes,
    required this.metadata,
    required this.metadataJson,
  });
}

/// Codificador PNG RFC-2083 (com Zlib nativo) e exportador de Spritesheets + JSON para engines 2D.
class PngSpritesheetExporter {
  static const List<int> pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

  static void _writeU32BE(Uint8List target, int offset, int value) {
    target[offset] = (value >> 24) & 0xff;
    target[offset + 1] = (value >> 16) & 0xff;
    target[offset + 2] = (value >> 8) & 0xff;
    target[offset + 3] = value & 0xff;
  }

  static Uint8List _buildChunk(String typeAscii, Uint8List payload) {
    final chunk = Uint8List(12 + payload.length);
    _writeU32BE(chunk, 0, payload.length);
    for (int i = 0; i < 4; i++) {
      chunk[4 + i] = typeAscii.codeUnitAt(i) & 0xff;
    }
    chunk.setRange(8, 8 + payload.length, payload);
    final crc = computeCrc32Int(chunk.sublist(4, 8 + payload.length));
    _writeU32BE(chunk, 8 + payload.length, crc);
    return chunk;
  }

  static PixelBuffer scaleNearestNeighbor(PixelBuffer src, int scaleFactor) {
    final s = scaleFactor.clamp(1, 16);
    if (s == 1) return src.clone();
    final out = PixelBuffer(src.width * s, src.height * s);
    for (int y = 0; y < out.height; y++) {
      final sy = y ~/ s;
      for (int x = 0; x < out.width; x++) {
        out.setPixel(x, y, src.getPixel(x ~/ s, sy));
      }
    }
    return out;
  }

  static Uint8List encodePngRgba(PixelBuffer buffer, {int scale = 1}) {
    final target = scale > 1 ? scaleNearestNeighbor(buffer, scale) : buffer;
    final ihdr = Uint8List(13);
    _writeU32BE(ihdr, 0, target.width);
    _writeU32BE(ihdr, 4, target.height);
    ihdr[8] = 8; // 8-bit
    ihdr[9] = 6; // RGBA
    final ihdrChunk = _buildChunk('IHDR', ihdr);

    final rowStride = target.width * 4 + 1;
    final rawScanlines = Uint8List(target.height * rowStride);
    for (int y = 0; y < target.height; y++) {
      final dstStart = y * rowStride;
      rawScanlines[dstStart] = 0;
      final srcStart = y * target.width * 4;
      rawScanlines.setRange(
        dstStart + 1,
        dstStart + 1 + target.width * 4,
        target.data,
        srcStart,
      );
    }

    final compressed = Uint8List.fromList(zlib.encode(rawScanlines));
    final idatChunk = _buildChunk('IDAT', compressed);
    final iendChunk = _buildChunk('IEND', Uint8List(0));

    final out = BytesBuilder(copy: false)
      ..add(pngSignature)
      ..add(ihdrChunk)
      ..add(idatChunk)
      ..add(iendChunk);
    return out.toBytes();
  }

  static SpritesheetLayoutPlan computeSpritesheetLayout(
    SpriteDocument doc,
    SpritesheetExportConfig config,
  ) {
    final frameCount = math.max(1, doc.frames.length);
    final scale = config.scale.clamp(1, 16);
    final padding = config.padding.clamp(0, 64);
    final spacing = config.spacing.clamp(0, 64);

    final cellW = doc.width * scale;
    final cellH = doc.height * scale;

    int cols = 1;
    if (config.layoutMode == SpritesheetLayoutMode.horizontal) {
      cols = frameCount;
    } else if (config.layoutMode == SpritesheetLayoutMode.vertical) {
      cols = 1;
    } else {
      cols = config.columns.clamp(1, frameCount);
    }
    final rows = math.max(1, (frameCount / cols).ceil());
    final sheetW = padding * 2 + cols * cellW + math.max(0, cols - 1) * spacing;
    final sheetH = padding * 2 + rows * cellH + math.max(0, rows - 1) * spacing;

    final rects = <SpritesheetFrameRect>[];
    for (int i = 0; i < doc.frames.length; i++) {
      final f = doc.frames[i];
      final c = i % cols;
      final r = i ~/ cols;
      rects.add(SpritesheetFrameRect(
        frameId: f.id,
        frameIndex: i,
        x: padding + c * (cellW + spacing),
        y: padding + r * (cellH + spacing),
        w: cellW,
        h: cellH,
        durationMs: f.durationMs,
      ));
    }

    return SpritesheetLayoutPlan(
      columns: cols,
      rows: rows,
      sheetWidth: sheetW,
      sheetHeight: sheetH,
      cellWidth: cellW,
      cellHeight: cellH,
      padding: padding,
      spacing: spacing,
      scale: scale,
      frameRects: rects,
    );
  }

  static GeneratedSpritesheetBundle generateSpritesheet(
    SpriteDocument doc,
    SpritesheetExportConfig config,
  ) {
    final baseLayout = computeSpritesheetLayout(doc, config);
    final sourceW = doc.width * baseLayout.scale;
    final sourceH = doc.height * baseLayout.scale;

    ({int x, int y, int w, int h, bool trimmed}) computeOpaqueBounds(PixelBuffer buf) {
      int minX = buf.width, minY = buf.height, maxX = -1, maxY = -1;
      for (int y = 0; y < buf.height; y++) {
        for (int x = 0; x < buf.width; x++) {
          if (buf.getPixel(x, y).a > 0) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < minX || maxY < minY) {
        return (x: 0, y: 0, w: 1, h: 1, trimmed: true);
      }
      final w = maxX - minX + 1;
      final h = maxY - minY + 1;
      return (
        x: minX,
        y: minY,
        w: w,
        h: h,
        trimmed: minX > 0 || minY > 0 || w < buf.width || h < buf.height,
      );
    }

    final prepared = <({
      String frameId,
      int frameIndex,
      int durationMs,
      PixelBuffer scaled,
      ({int x, int y, int w, int h, bool trimmed}) bounds,
    })>[];

    for (int i = 0; i < doc.frames.length; i++) {
      final frame = doc.frames[i];
      final rawFrame = doc.compositeFrame(frame.id);
      final scaled = baseLayout.scale > 1
          ? scaleNearestNeighbor(rawFrame, baseLayout.scale)
          : rawFrame;
      final b = config.trimTransparent
          ? computeOpaqueBounds(scaled)
          : (x: 0, y: 0, w: scaled.width, h: scaled.height, trimmed: false);
      prepared.add((
        frameId: frame.id,
        frameIndex: i,
        durationMs: frame.durationMs,
        scaled: scaled,
        bounds: b,
      ));
    }

    SpritesheetLayoutPlan layout = baseLayout;
    PixelBuffer sheetBuffer;
    List<Map<String, dynamic>> frameMetaEntries;

    if (config.trimTransparent) {
      final cols = baseLayout.columns;
      final rows = math.max(1, (prepared.length / cols).ceil());
      final rowHeights = List<int>.filled(rows, 1);
      final rowWidths = List<int>.filled(rows, baseLayout.padding * 2);

      for (int i = 0; i < prepared.length; i++) {
        final r = i ~/ cols;
        final c = i % cols;
        final b = prepared[i].bounds;
        if (b.h > rowHeights[r]) rowHeights[r] = b.h;
        rowWidths[r] += b.w + (c > 0 ? baseLayout.spacing : 0);
      }

      final sheetW = math.max(1, rowWidths.reduce(math.max));
      final sheetH = math.max(
        1,
        baseLayout.padding * 2 +
            rowHeights.fold<int>(0, (s, h) => s + h) +
            math.max(0, rows - 1) * baseLayout.spacing,
      );
      sheetBuffer = PixelBuffer(sheetW, sheetH);

      final rects = <SpritesheetFrameRect>[];
      frameMetaEntries = [];
      int curY = baseLayout.padding;
      for (int r = 0; r < rows; r++) {
        int curX = baseLayout.padding;
        for (int c = 0; c < cols; c++) {
          final idx = r * cols + c;
          if (idx >= prepared.length) break;
          final pf = prepared[idx];
          final b = pf.bounds;
          for (int fy = 0; fy < b.h; fy++) {
            for (int fx = 0; fx < b.w; fx++) {
              final px = pf.scaled.getPixel(b.x + fx, b.y + fy);
              if (px.a > 0) sheetBuffer.setPixel(curX + fx, curY + fy, px);
            }
          }
          rects.add(SpritesheetFrameRect(
            frameId: pf.frameId,
            frameIndex: pf.frameIndex,
            x: curX,
            y: curY,
            w: b.w,
            h: b.h,
            durationMs: pf.durationMs,
          ));
          frameMetaEntries.add({
            'filename':
                '${doc.name}_${pf.frameIndex.toString().padLeft(3, '0')}.png',
            'frameIndex': pf.frameIndex,
            'frame': {'x': curX, 'y': curY, 'w': b.w, 'h': b.h},
            'rotated': false,
            'trimmed': b.trimmed,
            'spriteSourceSize': {'x': b.x, 'y': b.y, 'w': b.w, 'h': b.h},
            'sourceSize': {'w': sourceW, 'h': sourceH},
            'duration': pf.durationMs,
          });
          curX += b.w + baseLayout.spacing;
        }
        curY += rowHeights[r] + baseLayout.spacing;
      }

      layout = SpritesheetLayoutPlan(
        columns: baseLayout.columns,
        rows: rows,
        sheetWidth: sheetW,
        sheetHeight: sheetH,
        cellWidth: baseLayout.cellWidth,
        cellHeight: baseLayout.cellHeight,
        padding: baseLayout.padding,
        spacing: baseLayout.spacing,
        scale: baseLayout.scale,
        frameRects: rects,
      );
    } else {
      sheetBuffer = PixelBuffer(baseLayout.sheetWidth, baseLayout.sheetHeight);
      for (int i = 0; i < prepared.length; i++) {
        final pf = prepared[i];
        final slot = baseLayout.frameRects[i];
        for (int fy = 0; fy < pf.scaled.height; fy++) {
          for (int fx = 0; fx < pf.scaled.width; fx++) {
            final px = pf.scaled.getPixel(fx, fy);
            if (px.a > 0) {
              sheetBuffer.setPixel(slot.x + fx, slot.y + fy, px);
            }
          }
        }
      }
      frameMetaEntries = baseLayout.frameRects
          .map((r) => {
                'filename':
                    '${doc.name}_${r.frameIndex.toString().padLeft(3, '0')}.png',
                'frameIndex': r.frameIndex,
                'frame': {'x': r.x, 'y': r.y, 'w': r.w, 'h': r.h},
                'rotated': false,
                'trimmed': false,
                'spriteSourceSize': {'x': 0, 'y': 0, 'w': r.w, 'h': r.h},
                'sourceSize': {'w': r.w, 'h': r.h},
                'duration': r.durationMs,
              })
          .toList();
    }

    final pngBytes = encodePngRgba(sheetBuffer, scale: 1);
    final imageName = (config.imageFileName?.trim().isNotEmpty ?? false)
        ? config.imageFileName!.trim()
        : '${doc.name}_spritesheet.png';

    final presetWire = switch (config.enginePreset) {
      EngineExportPreset.genericJson => 'generic_json',
      EngineExportPreset.godotSpriteframes => 'godot_spriteframes',
      EngineExportPreset.unityTextureImporter => 'unity_texture_importer',
      EngineExportPreset.unrealPaper2d => 'unreal_paper2d',
    };

    final metadata = <String, dynamic>{
      'meta': {
        'app': 'Studio Pixel Art Mobile',
        'version': kPxForgeAppVersion,
        'image': imageName,
        'format': 'RGBA8888',
        'size': {'w': layout.sheetWidth, 'h': layout.sheetHeight},
        'scale': layout.scale,
        'layout': {
          'mode': config.layoutMode.name,
          'columns': layout.columns,
          'rows': layout.rows,
          'padding': layout.padding,
          'spacing': layout.spacing,
        },
        'enginePreset': presetWire,
        'frameTags': doc.tags
            .map((t) => {
                  'name': t.name,
                  'from': t.fromFrameIndex,
                  'to': t.toFrameIndex,
                  'direction': t.direction,
                })
            .toList(),
      },
      'frames': frameMetaEntries,
    };

    if (config.enginePreset != EngineExportPreset.genericJson) {
      final targetEngine = switch (config.enginePreset) {
        EngineExportPreset.godotSpriteframes => 'Godot 4.x',
        EngineExportPreset.unityTextureImporter => 'Unity 2D',
        EngineExportPreset.unrealPaper2d => 'Unreal Paper2D',
        EngineExportPreset.genericJson => 'Generic',
      };
      final avgDuration = layout.frameRects.isEmpty
          ? 100
          : layout.frameRects
                  .fold<int>(0, (acc, r) => acc + r.durationMs) ~/
              layout.frameRects.length;
      final animEntries = doc.tags.isNotEmpty
          ? doc.tags.map((tag) {
              final int maxRectIdx =
                  math.max<int>(0, layout.frameRects.length - 1);
              final int from = tag.fromFrameIndex.clamp(0, maxRectIdx);
              final int to = tag.toFrameIndex.clamp(from, maxRectIdx);
              final slice = layout.frameRects.isEmpty
                  ? <SpritesheetFrameRect>[]
                  : layout.frameRects.sublist(from, to + 1);
              final tagAvg = slice.isEmpty
                  ? avgDuration
                  : slice.fold<int>(0, (acc, r) => acc + r.durationMs) ~/ slice.length;
              return {
                'name': tag.name,
                'direction': tag.direction,
                'fpsApprox': (1000 / math.max(16, tagAvg)).round(),
                'loop': true,
                'frames': slice
                    .map((r) => {
                          'index': r.frameIndex,
                          'rect': {'x': r.x, 'y': r.y, 'w': r.w, 'h': r.h},
                          'durationMs': r.durationMs,
                        })
                    .toList(),
              };
            }).toList()
          : [
              {
                'name': 'default',
                'direction': 'forward',
                'fpsApprox': (1000 / math.max(16, avgDuration)).round(),
                'loop': true,
                'frames': layout.frameRects
                    .map((r) => {
                          'index': r.frameIndex,
                          'rect': {'x': r.x, 'y': r.y, 'w': r.w, 'h': r.h},
                          'durationMs': r.durationMs,
                        })
                    .toList(),
              },
            ];

      metadata['engineIntegration'] = {
        'targetEngine': targetEngine,
        'pivotNormalized': {'x': 0.5, 'y': 1.0},
        'pixelsPerUnit': doc.width,
        'filterMode': 'Nearest / Point (no filter)',
        'animations': animEntries,
      };
    }

    return GeneratedSpritesheetBundle(
      layout: layout,
      sheetBuffer: sheetBuffer,
      pngBytes: pngBytes,
      metadata: metadata,
      metadataJson: const JsonEncoder.withIndent('  ').convert(metadata),
    );
  }

  static int _readU32BE(Uint8List data, int offset) =>
      ((data[offset] & 0xff) << 24) |
      ((data[offset + 1] & 0xff) << 16) |
      ((data[offset + 2] & 0xff) << 8) |
      (data[offset + 3] & 0xff);

  static int _paeth(int a, int b, int c) {
    final p = a + b - c;
    final pa = (p - a).abs();
    final pb = (p - b).abs();
    final pc = (p - c).abs();
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
  }

  /// Decodifica PNG 8-bit (RGB, RGBA, Grayscale ou Grayscale+Alpha) para PixelBuffer RGBA.
  static PixelBuffer decodePngRgba(Uint8List pngBytes) {
    if (pngBytes.length < 33) {
      throw const FormatException('PNG truncado ou inválido.');
    }
    for (int i = 0; i < 8; i++) {
      if (pngBytes[i] != pngSignature[i]) {
        throw const FormatException('Assinatura PNG inválida.');
      }
    }

    int offset = 8;
    int width = 0;
    int height = 0;
    int bitDepth = 8;
    int colorType = 6;
    final idatBytes = <int>[];

    while (offset + 12 <= pngBytes.length) {
      final length = _readU32BE(pngBytes, offset);
      final type = String.fromCharCodes(pngBytes.sublist(offset + 4, offset + 8));
      final dataStart = offset + 8;
      final dataEnd = dataStart + length;
      if (dataEnd + 4 > pngBytes.length) break;

      if (type == 'IHDR' && length >= 13) {
        width = _readU32BE(pngBytes, dataStart);
        height = _readU32BE(pngBytes, dataStart + 4);
        bitDepth = pngBytes[dataStart + 8];
        colorType = pngBytes[dataStart + 9];
      } else if (type == 'IDAT') {
        idatBytes.addAll(pngBytes.sublist(dataStart, dataEnd));
      } else if (type == 'IEND') {
        break;
      }
      offset = dataEnd + 4;
    }

    if (width <= 0 || height <= 0 || bitDepth != 8) {
      throw FormatException('PNG não suportado ($width×$height, ${bitDepth}bit).');
    }

    final bpp = switch (colorType) {
      6 => 4,
      2 => 3,
      4 => 2,
      0 => 1,
      _ => throw FormatException('Tipo de cor PNG não suportado: $colorType.'),
    };

    final inflated = Uint8List.fromList(zlib.decode(idatBytes));
    final stride = width * bpp;
    final raw = Uint8List(height * stride);

    for (int y = 0; y < height; y++) {
      final filterType = inflated[y * (stride + 1)];
      final srcRow = y * (stride + 1) + 1;
      final dstRow = y * stride;
      for (int x = 0; x < stride; x++) {
        final filt = inflated[srcRow + x];
        final a = x >= bpp ? raw[dstRow + x - bpp] : 0;
        final b = y > 0 ? raw[dstRow - stride + x] : 0;
        final c = (x >= bpp && y > 0) ? raw[dstRow - stride + x - bpp] : 0;
        final recon = switch (filterType) {
          0 => filt,
          1 => (filt + a) & 0xff,
          2 => (filt + b) & 0xff,
          3 => (filt + ((a + b) >> 1)) & 0xff,
          4 => (filt + _paeth(a, b, c)) & 0xff,
          _ => filt,
        };
        raw[dstRow + x] = recon;
      }
    }

    final out = PixelBuffer(width, height);
    for (int y = 0; y < height; y++) {
      for (int x = 0; x < width; x++) {
        final i = y * stride + x * bpp;
        if (colorType == 6) {
          out.setPixel(x, y, RGBA(raw[i], raw[i + 1], raw[i + 2], raw[i + 3]));
        } else if (colorType == 2) {
          out.setPixel(x, y, RGBA(raw[i], raw[i + 1], raw[i + 2], 255));
        } else if (colorType == 4) {
          out.setPixel(x, y, RGBA(raw[i], raw[i], raw[i], raw[i + 1]));
        } else {
          out.setPixel(x, y, RGBA(raw[i], raw[i], raw[i], 255));
        }
      }
    }
    return out;
  }
}
