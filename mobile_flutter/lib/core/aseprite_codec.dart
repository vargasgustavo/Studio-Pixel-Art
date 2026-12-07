import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';
import 'pixel_buffer.dart';
import 'sprite_document.dart';

class AsepriteImportResult {
  final SpriteDocument document;
  final PalettePreset? palette;
  final List<String> warnings;

  const AsepriteImportResult({
    required this.document,
    required this.palette,
    required this.warnings,
  });
}

/// Codec binário Aseprite (`.ase` / `.aseprite`) nativo em Dart (paridade completa com `asepriteCodec.ts`).
class AsepriteCodec {
  static const int fileMagic = 0xa5e0;
  static const int frameMagic = 0xf1fa;
  static const int chunkOldPalette4 = 0x0004;
  static const int chunkOldPalette11 = 0x0011;
  static const int chunkLayer = 0x2004;
  static const int chunkCel = 0x2005;
  static const int chunkTags = 0x2018;
  static const int chunkPalette = 0x2019;

  static int _readU16LE(Uint8List b, int off) => b[off] | (b[off + 1] << 8);
  static int _readI16LE(Uint8List b, int off) {
    final v = _readU16LE(b, off);
    return v >= 0x8000 ? v - 0x10000 : v;
  }

  static int _readU32LE(Uint8List b, int off) =>
      (b[off] | (b[off + 1] << 8) | (b[off + 2] << 16) | (b[off + 3] << 24)) &
      0xFFFFFFFF;

  static void _writeU16LE(List<int> out, int v) {
    out.add(v & 0xff);
    out.add((v >> 8) & 0xff);
  }

  static void _writeU32LE(List<int> out, int v) {
    out.add(v & 0xff);
    out.add((v >> 8) & 0xff);
    out.add((v >> 16) & 0xff);
    out.add((v >> 24) & 0xff);
  }

  static void _writeString(List<int> out, String value) {
    final encoded = utf8.encode(value);
    _writeU16LE(out, encoded.length);
    out.addAll(encoded);
  }

  static List<int> _buildChunk(int chunkType, List<int> payload) {
    final out = <int>[];
    _writeU32LE(out, payload.length + 6);
    _writeU16LE(out, chunkType);
    out.addAll(payload);
    return out;
  }

  static Uint8List exportAsepriteBinary(
    SpriteDocument doc, {
    List<RGBA> paletteColors = const [],
  }) {
    final aseLayers = doc.layers.reversed.toList();
    final frameBlocks = <List<int>>[];

    for (int fIdx = 0; fIdx < doc.frames.length; fIdx++) {
      final frame = doc.frames[fIdx];
      final chunks = <List<int>>[];

      if (fIdx == 0) {
        if (paletteColors.isNotEmpty) {
          final pal = <int>[];
          _writeU32LE(pal, paletteColors.length);
          _writeU32LE(pal, 0);
          _writeU32LE(pal, paletteColors.length - 1);
          pal.addAll(List.filled(8, 0));
          for (final c in paletteColors) {
            _writeU16LE(pal, 0);
            pal.addAll([c.r, c.g, c.b, c.a]);
          }
          chunks.add(_buildChunk(chunkPalette, pal));
        }

        for (final layer in aseLayers) {
          final lp = <int>[];
          final flags = (layer.visible ? 1 : 0) | (!layer.locked ? 2 : 0);
          _writeU16LE(lp, flags);
          _writeU16LE(lp, 0); // Image layer
          _writeU16LE(lp, 0); // Child level
          _writeU16LE(lp, 0);
          _writeU16LE(lp, 0);
          _writeU16LE(lp, 0); // Normal blend
          lp.add(((layer.opacity / 100.0) * 255).round().clamp(0, 255));
          lp.addAll([0, 0, 0]);
          _writeString(lp, layer.name);
          chunks.add(_buildChunk(chunkLayer, lp));
        }

        if (doc.tags.isNotEmpty) {
          final tp = <int>[];
          _writeU16LE(tp, doc.tags.length);
          tp.addAll(List.filled(8, 0));
          for (final tag in doc.tags) {
            _writeU16LE(tp, tag.fromFrameIndex);
            _writeU16LE(tp, tag.toFrameIndex);
            final dir = tag.direction == 'reverse'
                ? 1
                : (tag.direction == 'pingpong' ? 2 : 0);
            tp.add(dir);
            _writeU16LE(tp, 0);
            tp.addAll(List.filled(6, 0));
            tp.addAll([244, 63, 94, 0]);
            _writeString(tp, tag.name);
          }
          chunks.add(_buildChunk(chunkTags, tp));
        }
      }

      for (int lIdx = 0; lIdx < aseLayers.length; lIdx++) {
        final layer = aseLayers[lIdx];
        if (!doc.hasCelContent(layer.id, frame.id)) continue;
        final cel = doc.getOrCreateCel(layer.id, frame.id);

        final cp = <int>[];
        _writeU16LE(cp, lIdx);
        _writeU16LE(cp, cel.offsetX & 0xffff);
        _writeU16LE(cp, cel.offsetY & 0xffff);
        cp.add(255);
        _writeU16LE(cp, 2); // Compressed Image (Zlib)
        _writeU16LE(cp, 0);
        cp.addAll(List.filled(5, 0));
        _writeU16LE(cp, cel.buffer.width);
        _writeU16LE(cp, cel.buffer.height);
        cp.addAll(zlib.encode(cel.buffer.data));
        chunks.add(_buildChunk(chunkCel, cp));
      }

      final totalChunksBytes = chunks.fold<int>(0, (s, c) => s + c.length);
      final fb = <int>[];
      _writeU32LE(fb, 16 + totalChunksBytes);
      _writeU16LE(fb, frameMagic);
      _writeU16LE(fb, chunks.length);
      _writeU16LE(fb, frame.durationMs);
      fb.addAll([0, 0]);
      _writeU32LE(fb, chunks.length);
      for (final c in chunks) {
        fb.addAll(c);
      }
      frameBlocks.add(fb);
    }

    final totalFrames = frameBlocks.fold<int>(0, (s, f) => s + f.length);
    final fileSize = 128 + totalFrames;
    final header = Uint8List(128);
    final hList = <int>[];
    _writeU32LE(hList, fileSize);
    _writeU16LE(hList, fileMagic);
    _writeU16LE(hList, doc.frames.length);
    _writeU16LE(hList, doc.width);
    _writeU16LE(hList, doc.height);
    _writeU16LE(hList, 32);
    _writeU32LE(hList, 1);
    _writeU16LE(hList, doc.frames.isNotEmpty ? doc.frames.first.durationMs : 100);
    header.setRange(0, hList.length, hList);

    final out = BytesBuilder(copy: false)..add(header);
    for (final fb in frameBlocks) {
      out.add(fb);
    }
    return out.toBytes();
  }

  static AsepriteImportResult importAsepriteBinary(
    Uint8List bytes, {
    String fallbackName = 'Sprite_Aseprite',
  }) {
    if (bytes.length < 128) {
      throw const FormatException('Arquivo .aseprite truncado (< 128 bytes).');
    }
    final magic = _readU16LE(bytes, 4);
    if (magic != fileMagic) {
      throw FormatException(
        'Assinatura .aseprite inválida (0x${magic.toRadixString(16)}).',
      );
    }

    final frameCount = math.max(1, _readU16LE(bytes, 6));
    final width = _readU16LE(bytes, 8);
    final height = _readU16LE(bytes, 10);
    final colorDepth = _readU16LE(bytes, 12);
    final rawSpeed = _readU16LE(bytes, 18);
    final defaultSpeed = math.max(16, rawSpeed == 0 ? 100 : rawSpeed);
    final transparentPaletteIdx = bytes[28];

    if (width <= 0 || height <= 0 || width > 2048 || height > 2048) {
      throw FormatException('Dimensões .aseprite inválidas: ${width}x$height.');
    }

    final warnings = <String>[];
    final aseLayers = <LayerModel>[];
    final frames = <FrameModel>[];
    final tags = <AnimationTagModel>[];
    final paletteColors = <RGBA>[];
    final celOps = <({
      int frameIdx,
      int layerIdx,
      int x,
      int y,
      int w,
      int h,
      Uint8List? pixels,
      int? linkedFrame,
    })>[];

    int offset = 128;
    for (int fIdx = 0; fIdx < frameCount && offset + 16 <= bytes.length; fIdx++) {
      final frameBytes = _readU32LE(bytes, offset);
      final fMagic = _readU16LE(bytes, offset + 4);
      if (fMagic != frameMagic) {
        throw FormatException('Frame #$fIdx .aseprite com magic inválido.');
      }
      final oldChunks = _readU16LE(bytes, offset + 6);
      final dur = math.max(
          16,
          _readU16LE(bytes, offset + 8) == 0
              ? defaultSpeed
              : _readU16LE(bytes, offset + 8));
      final newChunks = _readU32LE(bytes, offset + 12);
      final chunkCount = newChunks != 0 ? newChunks : oldChunks;

      frames.add(FrameModel(id: 'frame-ase-${fIdx + 1}', index: fIdx, durationMs: dur));

      int cOff = offset + 16;
      final int frameEnd =
          math.min<int>(bytes.length, offset + math.max<int>(16, frameBytes));
      for (int c = 0; c < chunkCount && cOff + 6 <= frameEnd; c++) {
        final cSize = _readU32LE(bytes, cOff);
        final cType = _readU16LE(bytes, cOff + 4);
        final pStart = cOff + 6;
        final int cEnd = math.min<int>(frameEnd, cOff + math.max<int>(6, cSize));

        if (cType == chunkLayer && pStart + 18 <= cEnd) {
          final flags = _readU16LE(bytes, pStart);
          final blendCode = _readU16LE(bytes, pStart + 10);
          final opacity255 = bytes[pStart + 12];
          final nameLen = _readU16LE(bytes, pStart + 16);
          final int nameEnd = math.min<int>(cEnd, pStart + 18 + nameLen);
          final name = utf8.decode(bytes.sublist(pStart + 18, nameEnd), allowMalformed: true);
          final blendMode = switch (blendCode) {
            1 => 'multiply',
            11 || 12 => 'add',
            4 => 'overlay',
            _ => 'normal',
          };
          aseLayers.add(LayerModel(
            id: 'layer-ase-${aseLayers.length + 1}',
            name: name.isNotEmpty ? name : 'Layer ${aseLayers.length + 1}',
            visible: (flags & 1) != 0,
            locked: (flags & 2) == 0,
            opacity: ((opacity255 / 255.0) * 100).round().clamp(0, 100),
            blendMode: blendMode,
          ));
        } else if (cType == chunkPalette && pStart + 20 <= cEnd) {
          final palSize = _readU32LE(bytes, pStart);
          final firstIdx = _readU32LE(bytes, pStart + 4);
          final lastIdx = _readU32LE(bytes, pStart + 8);
          final targetLen = math.min(1024, math.max(palSize, lastIdx + 1));
          while (paletteColors.length < targetLen) {
            paletteColors.add(const RGBA(0, 0, 0, 255));
          }
          int pos = pStart + 20;
          for (int idx = firstIdx; idx <= lastIdx && pos + 6 <= cEnd; idx++) {
            final entryFlags = _readU16LE(bytes, pos);
            final col = RGBA(bytes[pos + 2], bytes[pos + 3], bytes[pos + 4], bytes[pos + 5]);
            if (idx < paletteColors.length) {
              paletteColors[idx] = col;
            } else {
              paletteColors.add(col);
            }
            pos += 6;
            if ((entryFlags & 1) != 0 && pos + 2 <= cEnd) {
              final nLen = _readU16LE(bytes, pos);
              pos += 2 + nLen;
            }
          }
        } else if ((cType == chunkOldPalette4 || cType == chunkOldPalette11) &&
            paletteColors.isEmpty &&
            pStart + 2 <= cEnd) {
          final packets = _readU16LE(bytes, pStart);
          final scale = cType == chunkOldPalette11 ? 4 : 1;
          int pos = pStart + 2;
          int palIdx = 0;
          for (int p = 0; p < packets && pos + 2 <= cEnd; p++) {
            palIdx += bytes[pos];
            int count = bytes[pos + 1];
            if (count == 0) count = 256;
            pos += 2;
            for (int k = 0; k < count && pos + 3 <= cEnd; k++) {
              while (paletteColors.length <= palIdx) {
                paletteColors.add(const RGBA(0, 0, 0, 255));
              }
              paletteColors[palIdx] = RGBA(
                (bytes[pos] * scale).clamp(0, 255),
                (bytes[pos + 1] * scale).clamp(0, 255),
                (bytes[pos + 2] * scale).clamp(0, 255),
                255,
              );
              palIdx++;
              pos += 3;
            }
          }
        } else if (cType == chunkTags && pStart + 10 <= cEnd) {
          final count = _readU16LE(bytes, pStart);
          int pos = pStart + 10;
          for (int i = 0; i < count && pos + 19 <= cEnd; i++) {
            final from = _readU16LE(bytes, pos);
            final to = _readU16LE(bytes, pos + 2);
            final dirCode = bytes[pos + 4];
            final nameLen = _readU16LE(bytes, pos + 17);
            final int nameEnd = math.min<int>(cEnd, pos + 19 + nameLen);
            final name = utf8.decode(bytes.sublist(pos + 19, nameEnd), allowMalformed: true);
            tags.add(AnimationTagModel(
              id: 'tag-ase-${i + 1}',
              name: name.isNotEmpty ? name : 'Tag ${i + 1}',
              fromFrameIndex: from,
              toFrameIndex: to,
              direction: dirCode == 1 ? 'reverse' : (dirCode == 2 ? 'pingpong' : 'forward'),
            ));
            pos = nameEnd;
          }
        } else if (cType == chunkCel && pStart + 16 <= cEnd) {
          final layerIdx = _readU16LE(bytes, pStart);
          final x = _readI16LE(bytes, pStart + 2);
          final y = _readI16LE(bytes, pStart + 4);
          final celType = _readU16LE(bytes, pStart + 7);
          if (celType == 1 && pStart + 18 <= cEnd) {
            final linkedFrame = _readU16LE(bytes, pStart + 16);
            celOps.add((
              frameIdx: fIdx,
              layerIdx: layerIdx,
              x: x,
              y: y,
              w: 0,
              h: 0,
              pixels: null,
              linkedFrame: linkedFrame,
            ));
          } else if ((celType == 0 || celType == 2) && pStart + 20 <= cEnd) {
            final cw = _readU16LE(bytes, pStart + 16);
            final ch = _readU16LE(bytes, pStart + 18);
            final rawSlice = bytes.sublist(pStart + 20, cEnd);
            final pixels = celType == 2
                ? Uint8List.fromList(zlib.decode(rawSlice))
                : rawSlice;
            celOps.add((
              frameIdx: fIdx,
              layerIdx: layerIdx,
              x: x,
              y: y,
              w: cw,
              h: ch,
              pixels: pixels,
              linkedFrame: null,
            ));
          }
        }
        cOff = cEnd;
      }
      offset = frameEnd;
    }

    if (aseLayers.isEmpty) {
      aseLayers.add(LayerModel(id: 'layer-ase-1', name: 'Camada 1'));
    }
    if (frames.isEmpty) {
      frames.add(FrameModel(id: 'frame-ase-1', index: 0, durationMs: 100));
    }
    if (colorDepth != 32) {
      warnings.add('Modo $colorDepth bpp convertido para RGBA 32 bpp.');
    }

    final docLayers = aseLayers.reversed.toList();
    final palPreset = paletteColors.isNotEmpty
        ? PalettePreset(
            id: 'pal-ase-${DateTime.now().millisecondsSinceEpoch}',
            name: 'Aseprite: $fallbackName',
            colors: paletteColors,
          )
        : null;

    final doc = SpriteDocument(
      id: 'doc-ase-${DateTime.now().millisecondsSinceEpoch}',
      name: fallbackName,
      width: width,
      height: height,
      activePaletteId: palPreset?.id ?? kDefaultPalettes.first.id,
      layers: docLayers,
      frames: frames,
      cels: {},
      tags: tags,
    );
    doc.clampTagsToFrameCount();

    final bpp = colorDepth == 32 ? 4 : (colorDepth == 16 ? 2 : 1);
    for (final op in celOps) {
      if (op.layerIdx >= aseLayers.length || op.frameIdx >= frames.length) {
        continue;
      }
      final layer = aseLayers[op.layerIdx];
      final frame = frames[op.frameIdx];
      final cel = doc.getOrCreateCel(layer.id, frame.id);

      if (op.linkedFrame != null) {
        if (op.linkedFrame! < frames.length) {
          final srcCel =
              doc.getOrCreateCel(layer.id, frames[op.linkedFrame!].id);
          cel.buffer = srcCel.buffer.clone();
        }
        continue;
      }

      final pixels = op.pixels;
      if (pixels == null) continue;

      for (int py = 0; py < op.h; py++) {
        for (int px = 0; px < op.w; px++) {
          final dx = op.x + px;
          final dy = op.y + py;
          if (dx < 0 || dy < 0 || dx >= width || dy >= height) continue;
          final idx = (py * op.w + px) * bpp;
          if (idx + bpp > pixels.length) continue;
          if (bpp == 4) {
            cel.buffer.setPixel(
              dx,
              dy,
              RGBA(pixels[idx], pixels[idx + 1], pixels[idx + 2], pixels[idx + 3]),
            );
          } else if (bpp == 2) {
            final v = pixels[idx];
            final a = pixels[idx + 1];
            cel.buffer.setPixel(dx, dy, RGBA(v, v, v, a));
          } else if (bpp == 1) {
            final pi = pixels[idx];
            if (pi == transparentPaletteIdx) {
              cel.buffer.setPixel(dx, dy, const RGBA(0, 0, 0, 0));
            } else if (pi < paletteColors.length) {
              cel.buffer.setPixel(dx, dy, paletteColors[pi]);
            }
          }
        }
      }
    }

    return AsepriteImportResult(
      document: doc,
      palette: palPreset,
      warnings: warnings,
    );
  }
}
