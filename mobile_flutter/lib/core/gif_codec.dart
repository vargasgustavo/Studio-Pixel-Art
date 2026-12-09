import 'dart:math' as math;
import 'dart:typed_data';
import 'pdi_engine.dart';
import 'pixel_buffer.dart';

class GifFrameInput {
  final PixelBuffer buffer;
  final int durationMs;

  const GifFrameInput({required this.buffer, required this.durationMs});
}

class DecodedGifInspection {
  final String signature;
  final int width;
  final int height;
  final int frameCount;
  final List<int> frameDelaysCs;
  final bool loopEnabled;

  const DecodedGifInspection({
    required this.signature,
    required this.width,
    required this.height,
    required this.frameCount,
    required this.frameDelaysCs,
    required this.loopEnabled,
  });
}

class DecodedGifFrame {
  final PixelBuffer buffer;
  final int durationMs;

  const DecodedGifFrame({required this.buffer, required this.durationMs});
}

class DecodedAnimatedGif {
  final int width;
  final int height;
  final List<DecodedGifFrame> frames;

  const DecodedAnimatedGif({
    required this.width,
    required this.height,
    required this.frames,
  });
}

/// Codificador e inspetor GIF89a animado nativo em Dart (paridade completa com `gifCodec.ts`).
class GifCodec {
  static const List<int> signature = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61];

  static void _writeU16LE(List<int> out, int value) {
    out.add(value & 0xff);
    out.add((value >> 8) & 0xff);
  }

  static ({Uint8List tableBytes, List<RGBA> paletteColors}) _buildGct(
    List<GifFrameInput> frames,
  ) {
    final freq = <int, ({RGBA color, int count})>{};
    for (final frame in frames) {
      final b = frame.buffer;
      for (int y = 0; y < b.height; y++) {
        for (int x = 0; x < b.width; x++) {
          final px = b.getPixel(x, y);
          if (px.a < 128) continue;
          final key = (px.r << 16) | (px.g << 8) | px.b;
          final prev = freq[key];
          if (prev != null) {
            freq[key] = (color: prev.color, count: prev.count + 1);
          } else {
            freq[key] = (color: RGBA(px.r, px.g, px.b, 255), count: 1);
          }
        }
      }
    }

    final sorted = freq.values.toList()
      ..sort((a, b) => b.count.compareTo(a.count));
    final top = sorted.take(255).map((e) => e.color).toList();
    final tableBytes = Uint8List(256 * 3);
    for (int i = 0; i < top.length; i++) {
      final c = top[i];
      final off = (i + 1) * 3;
      tableBytes[off] = c.r;
      tableBytes[off + 1] = c.g;
      tableBytes[off + 2] = c.b;
    }
    return (tableBytes: tableBytes, paletteColors: top);
  }

  static Uint8List _mapBufferToIndices(
    PixelBuffer buffer,
    List<RGBA> paletteColors,
  ) {
    final out = Uint8List(buffer.width * buffer.height);
    final cache = <int, int>{};
    for (int i = 0; i < paletteColors.length; i++) {
      final c = paletteColors[i];
      cache[(c.r << 16) | (c.g << 8) | c.b] = i + 1;
    }

    for (int y = 0; y < buffer.height; y++) {
      for (int x = 0; x < buffer.width; x++) {
        final px = buffer.getPixel(x, y);
        final idx = y * buffer.width + x;
        if (px.a < 128 || paletteColors.isEmpty) {
          out[idx] = 0;
          continue;
        }
        final key = (px.r << 16) | (px.g << 8) | px.b;
        final cached = cache[key];
        if (cached != null) {
          out[idx] = cached;
          continue;
        }
        int bestIdx = 1;
        double bestDist = double.infinity;
        for (int i = 0; i < paletteColors.length; i++) {
          final d = PdiEngine.colorDistancePerceptual(px, paletteColors[i]);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i + 1;
          }
        }
        cache[key] = bestIdx;
        out[idx] = bestIdx;
      }
    }
    return out;
  }

  static List<int> _encodeLzwSubBlocks(Uint8List indices) {
    const minCodeSize = 8;
    const clearCode = 1 << minCodeSize; // 256
    const eoiCode = clearCode + 1; // 257

    final outBytes = <int>[minCodeSize];
    final bitBytes = <int>[];
    int curAccum = 0;
    int curBits = 0;

    void emitCode(int code, int codeSize) {
      curAccum |= code << curBits;
      curBits += codeSize;
      while (curBits >= 8) {
        bitBytes.add(curAccum & 0xff);
        curAccum >>= 8;
        curBits -= 8;
      }
    }

    int codeSize = minCodeSize + 1;
    int nextCode = eoiCode + 1;
    var dict = <int, int>{};

    emitCode(clearCode, codeSize);
    if (indices.isNotEmpty) {
      int prefixCode = indices[0];
      for (int i = 1; i < indices.length; i++) {
        final k = indices[i];
        final combinedKey = (prefixCode << 8) | k;
        final existing = dict[combinedKey];
        if (existing != null) {
          prefixCode = existing;
        } else {
          emitCode(prefixCode, codeSize);

          if (nextCode < 4096) {
            dict[combinedKey] = nextCode++;
            if (nextCode > (1 << codeSize) && codeSize < 12) {
              codeSize++;
            }
          } else {
            emitCode(clearCode, codeSize);
            dict = <int, int>{};
            codeSize = minCodeSize + 1;
            nextCode = eoiCode + 1;
          }
          prefixCode = k;
        }
      }
      emitCode(prefixCode, codeSize);
    }

    emitCode(eoiCode, codeSize);
    if (curBits > 0) {
      bitBytes.add(curAccum & 0xff);
    }

    int pos = 0;
    while (pos < bitBytes.length) {
      final len = math.min(255, bitBytes.length - pos);
      outBytes.add(len);
      outBytes.addAll(bitBytes.sublist(pos, pos + len));
      pos += len;
    }
    outBytes.add(0x00);
    return outBytes;
  }

  static Uint8List encodeAnimatedGif(
    List<GifFrameInput> frames, {
    bool loop = true,
  }) {
    if (frames.isEmpty) {
      throw ArgumentError('A animação precisa de pelo menos 1 frame para GIF.');
    }

    final width = frames.first.buffer.width;
    final height = frames.first.buffer.height;
    final gct = _buildGct(frames);
    final bytes = <int>[...signature];

    _writeU16LE(bytes, width);
    _writeU16LE(bytes, height);
    bytes.addAll([0xf7, 0x00, 0x00]);
    bytes.addAll(gct.tableBytes);

    if (loop) {
      bytes.addAll([
        0x21, 0xff, 0x0b,
        0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
        0x03, 0x01, 0x00, 0x00, 0x00,
      ]);
    }

    for (final frame in frames) {
      final delayCs = (frame.durationMs / 10).round().clamp(2, 65535);
      bytes.addAll([0x21, 0xf9, 0x04, 0x09]);
      _writeU16LE(bytes, delayCs);
      bytes.addAll([0x00, 0x00]);

      bytes.add(0x2c);
      _writeU16LE(bytes, 0);
      _writeU16LE(bytes, 0);
      _writeU16LE(bytes, width);
      _writeU16LE(bytes, height);
      bytes.add(0x00);

      final indices = _mapBufferToIndices(frame.buffer, gct.paletteColors);
      bytes.addAll(_encodeLzwSubBlocks(indices));
    }

    bytes.add(0x3b);
    return Uint8List.fromList(bytes);
  }

  static DecodedGifInspection inspectGifBinary(Uint8List gifBytes) {
    if (gifBytes.length < 14) {
      throw const FormatException('Arquivo GIF truncado ou inválido.');
    }
    final sig = String.fromCharCodes(gifBytes.sublist(0, 6));
    if (sig != 'GIF89a' && sig != 'GIF87a') {
      throw FormatException('Assinatura GIF inválida: "$sig".');
    }
    final width = gifBytes[6] | (gifBytes[7] << 8);
    final height = gifBytes[8] | (gifBytes[9] << 8);
    final packed = gifBytes[10];
    final hasGct = (packed & 0x80) != 0;
    final gctSize = hasGct ? 3 * (1 << ((packed & 0x07) + 1)) : 0;

    int offset = 13 + gctSize;
    int frameCount = 0;
    final delays = <int>[];
    bool loopEnabled = false;

    while (offset < gifBytes.length) {
      final marker = gifBytes[offset++];
      if (marker == 0x3b) break;
      if (marker == 0x21) {
        if (offset >= gifBytes.length) break;
        final label = gifBytes[offset++];
        if (label == 0xf9) {
          if (offset >= gifBytes.length) break;
          final blockSize = gifBytes[offset++];
          if (blockSize == 4 && offset + 2 < gifBytes.length) {
            delays.add(gifBytes[offset + 1] | (gifBytes[offset + 2] << 8));
          }
          offset += blockSize + 1;
        } else {
          if (label == 0xff && offset + 12 <= gifBytes.length) {
            final appBlockLen = gifBytes[offset];
            if (appBlockLen == 11) {
              final appId =
                  String.fromCharCodes(gifBytes.sublist(offset + 1, offset + 12));
              if (appId == 'NETSCAPE2.0' || appId == 'ANIMEXTS1.0') {
                loopEnabled = true;
              }
            }
          }
          while (offset < gifBytes.length) {
            final subLen = gifBytes[offset++];
            if (subLen == 0) break;
            offset += subLen;
          }
        }
      } else if (marker == 0x2c) {
        if (offset + 9 > gifBytes.length) break;
        frameCount++;
        final imgPacked = gifBytes[offset + 8];
        offset += 9;
        if ((imgPacked & 0x80) != 0) {
          offset += 3 * (1 << ((imgPacked & 0x07) + 1));
        }
        if (offset >= gifBytes.length) break;
        offset++; // LZW minCodeSize
        while (offset < gifBytes.length) {
          final subLen = gifBytes[offset++];
          if (subLen == 0) break;
          offset += subLen;
        }
      } else {
        break;
      }
    }

    return DecodedGifInspection(
      signature: sig,
      width: width,
      height: height,
      frameCount: frameCount,
      frameDelaysCs: delays,
      loopEnabled: loopEnabled,
    );
  }

  static Uint8List _decodeLzwIndices(
    Uint8List subBlockData,
    int minCodeSize,
    int expectedLength,
  ) {
    final clearCode = 1 << minCodeSize;
    final eoiCode = clearCode + 1;
    int codeSize = minCodeSize + 1;
    int nextCode = eoiCode + 1;

    final prefix = Int32List(4096);
    final suffix = Uint8List(4096);
    final stack = Uint8List(4096);
    for (int i = 0; i < clearCode; i++) {
      suffix[i] = i;
    }

    final output = Uint8List(expectedLength);
    int outPos = 0;
    int bitPos = 0;
    final totalBits = subBlockData.length * 8;

    int readCode(int size) {
      if (bitPos + size > totalBits) return eoiCode;
      int val = 0;
      for (int i = 0; i < size; i++) {
        final bp = bitPos + i;
        final bit = (subBlockData[bp >> 3] >> (bp & 7)) & 1;
        val |= bit << i;
      }
      bitPos += size;
      return val;
    }

    int prevCode = -1;
    int firstChar = 0;

    while (outPos < expectedLength) {
      final code = readCode(codeSize);
      if (code == clearCode) {
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
        prevCode = -1;
        continue;
      }
      if (code == eoiCode) break;

      int inCode = code;
      int stackTop = 0;
      if (code >= nextCode) {
        if (prevCode < 0) break;
        stack[stackTop++] = firstChar;
        inCode = prevCode;
      }

      while (inCode >= clearCode && stackTop < 4096) {
        stack[stackTop++] = suffix[inCode];
        inCode = prefix[inCode];
      }
      firstChar = suffix[inCode];
      if (stackTop < 4096) {
        stack[stackTop++] = firstChar;
      }

      while (stackTop > 0 && outPos < expectedLength) {
        output[outPos++] = stack[--stackTop];
      }

      if (prevCode >= 0 && nextCode < 4096) {
        prefix[nextCode] = prevCode;
        suffix[nextCode] = firstChar;
        nextCode++;
        if (nextCode == (1 << codeSize) && codeSize < 12) {
          codeSize++;
        }
      }
      prevCode = code;
    }

    return output;
  }

  /// Decodificador completo GIF87a/89a animado em Dart puro (paridade com `decodeAnimatedGif` do Desktop).
  static DecodedAnimatedGif decodeAnimatedGif(Uint8List gifBytes) {
    if (gifBytes.length < 14) {
      throw const FormatException('Arquivo GIF truncado ou inválido.');
    }
    final sig = String.fromCharCodes(gifBytes.sublist(0, 6));
    if (sig != 'GIF89a' && sig != 'GIF87a') {
      throw FormatException('Assinatura GIF inválida: "$sig".');
    }
    final width = gifBytes[6] | (gifBytes[7] << 8);
    final height = gifBytes[8] | (gifBytes[9] << 8);
    if (width <= 0 || height <= 0 || width > 2048 || height > 2048) {
      throw FormatException('Dimensões do GIF fora do intervalo suportado ($width×$height).');
    }

    final packed = gifBytes[10];
    final hasGct = (packed & 0x80) != 0;
    final gctCount = hasGct ? (1 << ((packed & 0x07) + 1)) : 0;
    int offset = 13;
    Uint8List? gct;
    if (hasGct && offset + gctCount * 3 <= gifBytes.length) {
      gct = gifBytes.sublist(offset, offset + gctCount * 3);
      offset += gctCount * 3;
    }

    final canvas = PixelBuffer(width, height);
    final frames = <DecodedGifFrame>[];
    int curDelayMs = 100;
    int curDisposal = 0;
    int? curTransparentIndex;

    while (offset < gifBytes.length) {
      final marker = gifBytes[offset++];
      if (marker == 0x3b) break;
      if (marker == 0x21) {
        if (offset >= gifBytes.length) break;
        final label = gifBytes[offset++];
        if (label == 0xf9) {
          if (offset >= gifBytes.length) break;
          final blockSize = gifBytes[offset++];
          if (blockSize == 4 && offset + 4 <= gifBytes.length) {
            final gcePacked = gifBytes[offset];
            curDisposal = (gcePacked >> 2) & 0x07;
            final hasTrans = (gcePacked & 0x01) != 0;
            final delayCs = gifBytes[offset + 1] | (gifBytes[offset + 2] << 8);
            curDelayMs = math.max(20, delayCs * 10);
            curTransparentIndex = hasTrans ? gifBytes[offset + 3] : null;
          }
          offset += blockSize + 1;
        } else {
          while (offset < gifBytes.length) {
            final subLen = gifBytes[offset++];
            if (subLen == 0) break;
            offset += subLen;
          }
        }
      } else if (marker == 0x2c) {
        if (offset + 9 > gifBytes.length) break;
        final left = gifBytes[offset] | (gifBytes[offset + 1] << 8);
        final top = gifBytes[offset + 2] | (gifBytes[offset + 3] << 8);
        final fw = gifBytes[offset + 4] | (gifBytes[offset + 5] << 8);
        final fh = gifBytes[offset + 6] | (gifBytes[offset + 7] << 8);
        final imgPacked = gifBytes[offset + 8];
        offset += 9;

        final hasLct = (imgPacked & 0x80) != 0;
        final interlaced = (imgPacked & 0x40) != 0;
        Uint8List? colorTable = gct;
        if (hasLct) {
          final lctCount = 1 << ((imgPacked & 0x07) + 1);
          if (offset + lctCount * 3 <= gifBytes.length) {
            colorTable = gifBytes.sublist(offset, offset + lctCount * 3);
            offset += lctCount * 3;
          }
        }

        if (offset >= gifBytes.length) break;
        final minCodeSize = gifBytes[offset++];
        final chunks = <int>[];
        while (offset < gifBytes.length) {
          final subLen = gifBytes[offset++];
          if (subLen == 0) break;
          final end = math.min(gifBytes.length, offset + subLen);
          chunks.addAll(gifBytes.sublist(offset, end));
          offset = end;
        }

        final prevCanvas = curDisposal == 3 ? canvas.clone() : null;
        final indices = _decodeLzwIndices(
          Uint8List.fromList(chunks),
          math.max(2, math.min(8, minCodeSize)),
          fw * fh,
        );

        final rowOrder = <int>[];
        if (!interlaced) {
          for (int y = 0; y < fh; y++) {
            rowOrder.add(y);
          }
        } else {
          const passes = [
            [0, 8],
            [4, 8],
            [2, 4],
            [1, 2],
          ];
          for (final p in passes) {
            for (int y = p[0]; y < fh; y += p[1]) {
              rowOrder.add(y);
            }
          }
        }

        if (colorTable != null) {
          for (int rowIdx = 0; rowIdx < rowOrder.length; rowIdx++) {
            final dy = top + rowOrder[rowIdx];
            if (dy < 0 || dy >= height) continue;
            for (int x = 0; x < fw; x++) {
              final dx = left + x;
              if (dx < 0 || dx >= width) continue;
              final ci = indices[rowIdx * fw + x];
              if (curTransparentIndex != null && ci == curTransparentIndex) {
                continue;
              }
              final ctOff = ci * 3;
              if (ctOff + 2 < colorTable.length) {
                canvas.setPixel(
                  dx,
                  dy,
                  RGBA(
                    colorTable[ctOff],
                    colorTable[ctOff + 1],
                    colorTable[ctOff + 2],
                    255,
                  ),
                );
              }
            }
          }
        }

        frames.add(DecodedGifFrame(buffer: canvas.clone(), durationMs: curDelayMs));

        if (curDisposal == 2) {
          for (int y = top; y < math.min(height, top + fh); y++) {
            for (int x = left; x < math.min(width, left + fw); x++) {
              canvas.setPixel(x, y, const RGBA(0, 0, 0, 0));
            }
          }
        } else if (curDisposal == 3 && prevCanvas != null) {
          canvas.data.setAll(0, prevCanvas.data);
        }

        curDelayMs = 100;
        curDisposal = 0;
        curTransparentIndex = null;
      } else {
        break;
      }
    }

    if (frames.isEmpty) {
      throw const FormatException('Nenhum frame válido encontrado no arquivo GIF.');
    }

    return DecodedAnimatedGif(width: width, height: height, frames: frames);
  }
}
