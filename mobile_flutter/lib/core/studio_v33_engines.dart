import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';

import 'gif_codec.dart';
import 'pixel_buffer.dart';
import 'png_spritesheet_exporter.dart';
import 'pro_tools.dart';
import 'project_gallery.dart';
import 'sprite_document.dart';

// ============================================================================
// 1. TEXTO PIXEL ART (FONTES BITMAP 3x5 e 5x7 EMBUTIDAS)
// ============================================================================

enum MobilePixelFontId { f3x5, f5x7 }

class StudioV33Engines {
  static const Map<String, List<String>> _font3x5 = {
    'A': ['010', '101', '111', '101', '101'],
    'B': ['110', '101', '110', '101', '110'],
    'C': ['011', '100', '100', '100', '011'],
    'D': ['110', '101', '101', '101', '110'],
    'E': ['111', '100', '110', '100', '111'],
    'F': ['111', '100', '110', '100', '100'],
    'G': ['011', '100', '101', '101', '011'],
    'H': ['101', '101', '111', '101', '101'],
    'I': ['111', '010', '010', '010', '111'],
    'J': ['001', '001', '001', '101', '010'],
    'K': ['101', '101', '110', '101', '101'],
    'L': ['100', '100', '100', '100', '111'],
    'M': ['101', '111', '111', '101', '101'],
    'N': ['111', '101', '101', '101', '101'],
    'O': ['010', '101', '101', '101', '010'],
    'P': ['110', '101', '110', '100', '100'],
    'Q': ['010', '101', '101', '011', '001'],
    'R': ['110', '101', '110', '101', '101'],
    'S': ['011', '100', '010', '001', '110'],
    'T': ['111', '010', '010', '010', '010'],
    'U': ['101', '101', '101', '101', '111'],
    'V': ['101', '101', '101', '101', '010'],
    'W': ['101', '101', '111', '111', '101'],
    'X': ['101', '101', '010', '101', '101'],
    'Y': ['101', '101', '010', '010', '010'],
    'Z': ['111', '001', '010', '100', '111'],
    '0': ['111', '101', '101', '101', '111'],
    '1': ['010', '110', '010', '010', '111'],
    '2': ['110', '001', '010', '100', '111'],
    '3': ['110', '001', '010', '001', '110'],
    '4': ['101', '101', '111', '001', '001'],
    '5': ['111', '100', '110', '001', '110'],
    '6': ['011', '100', '111', '101', '111'],
    '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'],
    '9': ['111', '101', '111', '001', '110'],
    '!': ['010', '010', '010', '000', '010'],
    '?': ['110', '001', '010', '000', '010'],
    '.': ['000', '000', '000', '000', '010'],
    ',': ['000', '000', '000', '010', '100'],
    ':': ['000', '010', '000', '010', '000'],
    '-': ['000', '000', '111', '000', '000'],
    '+': ['000', '010', '111', '010', '000'],
    '/': ['001', '001', '010', '100', '100'],
    ' ': ['000', '000', '000', '000', '000'],
  };

  static const Map<String, List<String>> _font5x7 = {
    'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
    'C': ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
    'D': ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    'G': ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
    'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    'I': ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    'J': ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
    'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    'L': ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    'Q': ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
    'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    'W': ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
    'X': ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
    'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    'Z': ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
    '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
    '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
    '?': ['01110', '10001', '00010', '00100', '00100', '00000', '00100'],
    '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
    ',': ['00000', '00000', '00000', '00000', '00100', '00100', '01000'],
    ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
    '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  };

  static String _normalizeText(String raw) {
    const accents = {
      'Á': 'A', 'À': 'A', 'Â': 'A', 'Ã': 'A', 'Ä': 'A',
      'É': 'E', 'È': 'E', 'Ê': 'E', 'Ë': 'E',
      'Í': 'I', 'Ì': 'I', 'Î': 'I', 'Ï': 'I',
      'Ó': 'O', 'Ò': 'O', 'Ô': 'O', 'Õ': 'O', 'Ö': 'O',
      'Ú': 'U', 'Ù': 'U', 'Û': 'U', 'Ü': 'U',
      'Ç': 'C', 'Ñ': 'N',
    };
    final upper = raw.toUpperCase();
    final sb = StringBuffer();
    for (int i = 0; i < upper.length; i++) {
      final ch = upper[i];
      sb.write(accents[ch] ?? ch);
    }
    return sb.toString();
  }

  static DirtyRect? stampPixelText(
    PixelBuffer buffer,
    String text,
    int startX,
    int startY,
    RGBA color, {
    MobilePixelFontId font = MobilePixelFontId.f5x7,
    int scale = 1,
    RGBA? outlineColor,
    RGBA? shadowColor,
  }) {
    final fontMap = font == MobilePixelFontId.f3x5 ? _font3x5 : _font5x7;
    final glyphW = font == MobilePixelFontId.f3x5 ? 3 : 5;
    final glyphH = font == MobilePixelFontId.f3x5 ? 5 : 7;
    final sc = scale.clamp(1, 4);
    final clean = _normalizeText(text);
    if (clean.trim().isEmpty) return null;

    final glyphPixels = <math.Point<int>>[];
    int cursorX = startX;
    int cursorY = startY;

    for (int i = 0; i < clean.length; i++) {
      final ch = clean[i];
      if (ch == '\n') {
        cursorX = startX;
        cursorY += (glyphH + 2) * sc;
        continue;
      }
      final glyph = fontMap[ch] ?? fontMap[' ']!;
      for (int gy = 0; gy < glyph.length; gy++) {
        final row = glyph[gy];
        for (int gx = 0; gx < row.length; gx++) {
          if (row[gx] == '1') {
            for (int sy = 0; sy < sc; sy++) {
              for (int sx = 0; sx < sc; sx++) {
                glyphPixels.add(
                  math.Point<int>(cursorX + gx * sc + sx, cursorY + gy * sc + sy),
                );
              }
            }
          }
        }
      }
      cursorX += (glyphW + 1) * sc;
    }

    DirtyRect? dirty;
    final glyphSet = <String>{
      for (final p in glyphPixels) '${p.x},${p.y}',
    };

    if (shadowColor != null) {
      for (final pt in glyphPixels) {
        final sx = pt.x + sc;
        final sy = pt.y + sc;
        if (!glyphSet.contains('$sx,$sy') && buffer.isWithinBounds(sx, sy)) {
          dirty = DirtyRect.merge(dirty, buffer.setPixel(sx, sy, shadowColor));
        }
      }
    }

    if (outlineColor != null) {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (final pt in glyphPixels) {
        for (final d in dirs) {
          final ox = pt.x + d[0];
          final oy = pt.y + d[1];
          if (!glyphSet.contains('$ox,$oy') && buffer.isWithinBounds(ox, oy)) {
            dirty = DirtyRect.merge(dirty, buffer.setPixel(ox, oy, outlineColor));
          }
        }
      }
    }

    for (final pt in glyphPixels) {
      if (buffer.isWithinBounds(pt.x, pt.y)) {
        dirty = DirtyRect.merge(dirty, buffer.setPixel(pt.x, pt.y, color));
      }
    }
    return dirty;
  }

  // ============================================================================
  // 2. LAÇO LIVRE (LASSO SELECT) & POLÍGONO LIVRE
  // ============================================================================

  static Uint8List buildPolygonMask(
    int width,
    int height,
    List<math.Point<int>> vertices,
  ) {
    final mask = Uint8List(width * height);
    if (vertices.length < 3) {
      for (final v in vertices) {
        if (v.x >= 0 && v.y >= 0 && v.x < width && v.y < height) {
          mask[v.y * width + v.x] = 1;
        }
      }
      return mask;
    }

    for (int y = 0; y < height; y++) {
      final py = y + 0.5;
      final nodes = <double>[];
      int j = vertices.length - 1;
      for (int i = 0; i < vertices.length; i++) {
        final vi = vertices[i];
        final vj = vertices[j];
        if ((vi.y < py && vj.y >= py) || (vj.y < py && vi.y >= py)) {
          nodes.add(vi.x + ((py - vi.y) / (vj.y - vi.y)) * (vj.x - vi.x));
        }
        j = i;
      }
      nodes.sort();
      for (int k = 0; k < nodes.length - 1; k += 2) {
        final xStart = math.max(0, nodes[k].floor());
        final xEnd = math.min(width - 1, nodes[k + 1].ceil());
        for (int x = xStart; x <= xEnd; x++) {
          mask[y * width + x] = 1;
        }
      }
    }
    return mask;
  }

  static DirtyRect? computeLassoSelectionBounds(
    List<math.Point<int>> points,
    int width,
    int height,
  ) {
    if (points.isEmpty) return null;
    int minX = width;
    int minY = height;
    int maxX = -1;
    int maxY = -1;
    for (final p in points) {
      final x = p.x.clamp(0, width - 1);
      final y = p.y.clamp(0, height - 1);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (maxX < minX || maxY < minY) return null;
    return DirtyRect(
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    );
  }

  static DirtyRect? drawPolygonOnBuffer(
    PixelBuffer buffer,
    List<math.Point<int>> vertices,
    RGBA color, {
    bool filled = false,
    int brushSize = 1,
  }) {
    if (vertices.length < 2) return null;
    DirtyRect? dirty;
    if (filled && vertices.length >= 3) {
      final mask = buildPolygonMask(buffer.width, buffer.height, vertices);
      for (int y = 0; y < buffer.height; y++) {
        for (int x = 0; x < buffer.width; x++) {
          if (mask[y * buffer.width + x] == 1) {
            dirty = DirtyRect.merge(dirty, buffer.setPixel(x, y, color));
          }
        }
      }
    }
    for (int i = 0; i < vertices.length; i++) {
      final a = vertices[i];
      final b = vertices[(i + 1) % vertices.length];
      dirty = DirtyRect.merge(
        dirty,
        buffer.drawBresenhamLine(a.x, a.y, b.x, b.y, color, brushSize),
      );
    }
    return dirty;
  }

  // ============================================================================
  // 3. ROTAÇÃO LIVRE ROTSPRITE (-180°..+180°) & REDIMENSIONAMENTO DE SELEÇÃO
  // ============================================================================

  static PixelBuffer _scale2xEPX(PixelBuffer src) {
    final out = PixelBuffer(src.width * 2, src.height * 2);
    for (int y = 0; y < src.height; y++) {
      for (int x = 0; x < src.width; x++) {
        final p = src.getPixel(x, y);
        final a = y > 0 ? src.getPixel(x, y - 1) : p;
        final b = x + 1 < src.width ? src.getPixel(x + 1, y) : p;
        final c = x > 0 ? src.getPixel(x - 1, y) : p;
        final d = y + 1 < src.height ? src.getPixel(x, y + 1) : p;

        RGBA p1 = p;
        RGBA p2 = p;
        RGBA p3 = p;
        RGBA p4 = p;
        if (c != b && a != d) {
          if (c == a) p1 = a;
          if (a == b) p2 = b;
          if (d == c) p3 = c;
          if (b == d) p4 = d;
        }
        out.setPixel(x * 2, y * 2, p1);
        out.setPixel(x * 2 + 1, y * 2, p2);
        out.setPixel(x * 2, y * 2 + 1, p3);
        out.setPixel(x * 2 + 1, y * 2 + 1, p4);
      }
    }
    return out;
  }

  static DirtyRect? rotateBufferRotSprite(
    PixelBuffer buffer,
    double angleDeg, {
    DirtyRect? region,
  }) {
    final rx = region != null ? math.max(0, region.x) : 0;
    final ry = region != null ? math.max(0, region.y) : 0;
    final rw = region != null ? math.min(buffer.width - rx, region.width) : buffer.width;
    final rh = region != null ? math.min(buffer.height - ry, region.height) : buffer.height;
    if (rw <= 0 || rh <= 0) return null;

    final sub = PixelBuffer(rw, rh);
    for (int y = 0; y < rh; y++) {
      for (int x = 0; x < rw; x++) {
        sub.setPixel(x, y, buffer.getPixel(rx + x, ry + y));
      }
    }

    final factor = rw * rh <= 4096 ? 4 : 2;
    final up = factor == 4 ? _scale2xEPX(_scale2xEPX(sub)) : _scale2xEPX(sub);

    final rad = (-angleDeg * math.pi) / 180.0;
    final cosA = math.cos(rad);
    final sinA = math.sin(rad);
    final cx = (rw - 1) / 2.0;
    final cy = (rh - 1) / 2.0;
    final upCx = (up.width - 1) / 2.0;
    final upCy = (up.height - 1) / 2.0;

    DirtyRect? dirty;
    for (int y = 0; y < rh; y++) {
      for (int x = 0; x < rw; x++) {
        final dx = x - cx;
        final dy = y - cy;
        final sx = (upCx + (dx * cosA - dy * sinA) * factor).round();
        final sy = (upCy + (dx * sinA + dy * cosA) * factor).round();
        final sampled = up.isWithinBounds(sx, sy)
            ? up.getPixel(sx, sy)
            : const RGBA(0, 0, 0, 0);
        dirty = DirtyRect.merge(dirty, buffer.setPixel(rx + x, ry + y, sampled));
      }
    }
    return dirty;
  }

  static DirtyRect? scaleBufferRegion(
    PixelBuffer buffer,
    double scalePercent, {
    DirtyRect? region,
  }) {
    final factor = (scalePercent / 100.0).clamp(0.25, 3.0);
    final rx = region != null ? math.max(0, region.x) : 0;
    final ry = region != null ? math.max(0, region.y) : 0;
    final rw = region != null ? math.min(buffer.width - rx, region.width) : buffer.width;
    final rh = region != null ? math.min(buffer.height - ry, region.height) : buffer.height;
    if (rw <= 0 || rh <= 0) return null;

    final sub = PixelBuffer(rw, rh);
    for (int y = 0; y < rh; y++) {
      for (int x = 0; x < rw; x++) {
        sub.setPixel(x, y, buffer.getPixel(rx + x, ry + y));
        buffer.setPixel(rx + x, ry + y, const RGBA(0, 0, 0, 0));
      }
    }

    final newW = math.max(1, (rw * factor).round());
    final newH = math.max(1, (rh * factor).round());
    final dstX0 = (rx + (rw - newW) / 2.0).round();
    final dstY0 = (ry + (rh - newH) / 2.0).round();

    DirtyRect? dirty = DirtyRect(x: rx, y: ry, width: rw, height: rh);
    for (int y = 0; y < newH; y++) {
      final sy = math.min(rh - 1, (y * rh) ~/ newH);
      for (int x = 0; x < newW; x++) {
        final sx = math.min(rw - 1, (x * rw) ~/ newW);
        final px = sub.getPixel(sx, sy);
        if (px.a > 0 && buffer.isWithinBounds(dstX0 + x, dstY0 + y)) {
          dirty = DirtyRect.merge(dirty, buffer.setPixel(dstX0 + x, dstY0 + y, px));
        }
      }
    }
    return dirty;
  }

  // ============================================================================
  // 4. FILTROS RÁPIDOS DE ACABAMENTO (DROP SHADOW, GLOW, BORDA DUPLA)
  // ============================================================================

  static DirtyRect? applyDropShadow(
    PixelBuffer buffer, {
    int offsetX = 1,
    int offsetY = 2,
    RGBA color = const RGBA(12, 10, 22, 175),
  }) {
    final copy = buffer.clone();
    DirtyRect? dirty;
    for (int y = 0; y < buffer.height; y++) {
      for (int x = 0; x < buffer.width; x++) {
        if (copy.getPixel(x, y).a == 0) continue;
        final tx = x + offsetX;
        final ty = y + offsetY;
        if (!buffer.isWithinBounds(tx, ty)) continue;
        if (copy.getPixel(tx, ty).a > 0) continue;
        dirty = DirtyRect.merge(dirty, buffer.setPixel(tx, ty, color));
      }
    }
    return dirty;
  }

  static DirtyRect? applyOuterGlow(
    PixelBuffer buffer, {
    int radius = 2,
    RGBA color = const RGBA(56, 189, 248, 255),
  }) {
    final rad = radius.clamp(1, 4);
    final copy = buffer.clone();
    DirtyRect? dirty;
    for (int y = 0; y < buffer.height; y++) {
      for (int x = 0; x < buffer.width; x++) {
        if (copy.getPixel(x, y).a > 0) continue;
        double minDist = double.infinity;
        for (int dy = -rad; dy <= rad; dy++) {
          for (int dx = -rad; dx <= rad; dx++) {
            final d = math.sqrt(dx * dx + dy * dy);
            if (d > rad + 0.25) continue;
            final nx = x + dx;
            final ny = y + dy;
            if (copy.isWithinBounds(nx, ny) && copy.getPixel(nx, ny).a > 0) {
              if (d < minDist) minDist = d;
            }
          }
        }
        if (minDist <= rad + 0.25) {
          final falloff = math.max(0.2, 1.0 - (minDist - 1.0) / (rad + 0.5));
          final a = (190 * falloff).round().clamp(1, 255);
          dirty = DirtyRect.merge(
            dirty,
            buffer.setPixel(x, y, RGBA(color.r, color.g, color.b, a)),
          );
        }
      }
    }
    return dirty;
  }

  static DirtyRect? applyDoubleOutline(
    PixelBuffer buffer,
    RGBA innerColor,
    RGBA outerColor,
  ) {
    DirtyRect? addPass(RGBA color) {
      final snap = buffer.clone();
      DirtyRect? d;
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (int y = 0; y < buffer.height; y++) {
        for (int x = 0; x < buffer.width; x++) {
          if (snap.getPixel(x, y).a > 0) continue;
          for (final dir in dirs) {
            final nx = x + dir[0];
            final ny = y + dir[1];
            if (snap.isWithinBounds(nx, ny) && snap.getPixel(nx, ny).a > 0) {
              d = DirtyRect.merge(d, buffer.setPixel(x, y, color));
              break;
            }
          }
        }
      }
      return d;
    }

    final d1 = addPass(innerColor);
    final d2 = addPass(outerColor);
    return DirtyRect.merge(d1, d2);
  }

  // ============================================================================
  // 5. NORMAL MAP 2D AUTOMÁTICO & PREVIEW COM LUZ DINÂMICA
  // ============================================================================

  static PixelBuffer generateNormalMapBuffer(
    PixelBuffer source, {
    double strength = 2.4,
  }) {
    final w = source.width;
    final h = source.height;
    final out = PixelBuffer(w, h);
    final heightMap = Float64List(w * h);

    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        final px = source.getPixel(x, y);
        if (px.a == 0) {
          heightMap[y * w + x] = 0.0;
        } else {
          final luma = (0.299 * px.r + 0.587 * px.g + 0.114 * px.b) / 255.0;
          heightMap[y * w + x] = 0.45 + 0.55 * luma;
        }
      }
    }

    double sampleH(int x, int y) {
      final cx = x.clamp(0, w - 1);
      final cy = y.clamp(0, h - 1);
      return heightMap[cy * w + cx];
    }

    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        final px = source.getPixel(x, y);
        if (px.a == 0) continue;

        final tl = sampleH(x - 1, y - 1);
        final tc = sampleH(x, y - 1);
        final tr = sampleH(x + 1, y - 1);
        final ml = sampleH(x - 1, y);
        final mr = sampleH(x + 1, y);
        final bl = sampleH(x - 1, y + 1);
        final bc = sampleH(x, y + 1);
        final br = sampleH(x + 1, y + 1);

        final gx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
        final gy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
        double nx = -gx;
        double ny = -gy;
        double nz = 1.0;
        final len = math.sqrt(nx * nx + ny * ny + nz * nz);
        if (len > 0) {
          nx /= len;
          ny /= len;
          nz /= len;
        }
        out.setPixel(
          x,
          y,
          RGBA(
            ((nx * 0.5 + 0.5) * 255).round().clamp(0, 255),
            ((ny * 0.5 + 0.5) * 255).round().clamp(0, 255),
            ((nz * 0.5 + 0.5) * 255).round().clamp(0, 255),
            px.a,
          ),
        );
      }
    }
    return out;
  }

  static PixelBuffer renderDynamicLitPreview(
    PixelBuffer albedo,
    PixelBuffer normalMap,
    double lightXNorm,
    double lightYNorm, {
    double lightZ = 0.65,
  }) {
    final w = albedo.width;
    final h = albedo.height;
    final out = PixelBuffer(w, h);

    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        final base = albedo.getPixel(x, y);
        if (base.a == 0) continue;
        final nPx = normalMap.getPixel(x, y);
        final nx = (nPx.r / 255.0) * 2.0 - 1.0;
        final ny = (nPx.g / 255.0) * 2.0 - 1.0;
        final nz = (nPx.b / 255.0) * 2.0 - 1.0;

        final lx = lightXNorm - (x + 0.5) / w;
        final ly = lightYNorm - (y + 0.5) / h;
        final lz = lightZ;
        final lLen = math.sqrt(lx * lx + ly * ly + lz * lz);
        final ndotl =
            lLen > 0 ? math.max(0.0, (nx * lx + ny * ly + nz * lz) / lLen) : 0.0;
        final lit = 0.32 + ndotl * 0.95;

        out.setPixel(
          x,
          y,
          RGBA(
            (base.r * lit).round().clamp(0, 255),
            (base.g * lit).round().clamp(0, 255),
            (base.b * lit).round().clamp(0, 255),
            base.a,
          ),
        );
      }
    }
    return out;
  }

  // ============================================================================
  // 6. LIMPEZA AUTOMÁTICA DE ORPHANS & JAGGIES (PIXEL ART CLEANER)
  // ============================================================================

  static ({int orphansRemoved, int jaggiesFixed, DirtyRect? dirty})
      cleanPixelArtOrphansAndJaggies(PixelBuffer buffer) {
    final snap = buffer.clone();
    int orphansRemoved = 0;
    int jaggiesFixed = 0;
    DirtyRect? dirty;

    // Passo 1: pixels órfãos isolados (0 vizinhos opacos nos 8 lados)
    for (int y = 0; y < buffer.height; y++) {
      for (int x = 0; x < buffer.width; x++) {
        final p = snap.getPixel(x, y);
        if (p.a == 0) continue;
        int neighbors = 0;
        for (int dy = -1; dy <= 1; dy++) {
          for (int dx = -1; dx <= 1; dx++) {
            if (dx == 0 && dy == 0) continue;
            if (snap.isWithinBounds(x + dx, y + dy) &&
                snap.getPixel(x + dx, y + dy).a > 0) {
              neighbors++;
            }
          }
        }
        if (neighbors == 0) {
          dirty = DirtyRect.merge(
            dirty,
            buffer.setPixel(x, y, const RGBA(0, 0, 0, 0)),
          );
          orphansRemoved++;
        }
      }
    }

    // Passo 2: remove cantos duplos em "L" (jaggies) de traços finos
    final afterOrphans = buffer.clone();
    for (int y = 1; y < buffer.height - 1; y++) {
      for (int x = 1; x < buffer.width - 1; x++) {
        final p = afterOrphans.getPixel(x, y);
        if (p.a == 0) continue;
        final up = afterOrphans.getPixel(x, y - 1);
        final down = afterOrphans.getPixel(x, y + 1);
        final left = afterOrphans.getPixel(x - 1, y);
        final right = afterOrphans.getPixel(x + 1, y);

        final u = up == p;
        final d = down == p;
        final l = left == p;
        final r = right == p;

        final isCornerL =
            (u && r && down.a == 0 && left.a == 0 && afterOrphans.getPixel(x + 1, y - 1).a == 0) ||
            (u && l && down.a == 0 && right.a == 0 && afterOrphans.getPixel(x - 1, y - 1).a == 0) ||
            (d && r && up.a == 0 && left.a == 0 && afterOrphans.getPixel(x + 1, y + 1).a == 0) ||
            (d && l && up.a == 0 && right.a == 0 && afterOrphans.getPixel(x - 1, y + 1).a == 0);

        if (isCornerL) {
          dirty = DirtyRect.merge(
            dirty,
            buffer.setPixel(x, y, const RGBA(0, 0, 0, 0)),
          );
          jaggiesFixed++;
        }
      }
    }

    return (
      orphansRemoved: orphansRemoved,
      jaggiesFixed: jaggiesFixed,
      dirty: dirty,
    );
  }

  // ============================================================================
  // 7. SINCRONIA DE ÁUDIO NA TIMELINE (WAVEFORM .WAV / FALLBACK)
  // ============================================================================

  static ({List<double> peaks, int durationMs}) extractAudioWaveformPeaks(
    Uint8List bytes, {
    int barCount = 48,
  }) {
    final safeBars = barCount.clamp(8, 256);
    if (bytes.length < 44) {
      return (peaks: List<double>.filled(safeBars, 0.08), durationMs: 1000);
    }

    final isRiff = bytes[0] == 0x52 &&
        bytes[1] == 0x49 &&
        bytes[2] == 0x46 &&
        bytes[3] == 0x46;

    if (isRiff) {
      final bd = ByteData.sublistView(bytes);
      final channels = math.max(1, bd.getUint16(22, Endian.little));
      final sampleRate = math.max(8000, bd.getUint32(24, Endian.little));
      final bitsPerSample = bd.getUint16(34, Endian.little);
      final bytesPerSample = math.max(1, bitsPerSample ~/ 8);

      int dataOffset = 44;
      int dataSize = bytes.length - 44;
      int pos = 12;
      while (pos + 8 <= bytes.length) {
        final chunkId = String.fromCharCodes(bytes.sublist(pos, pos + 4));
        final chunkLen = bd.getUint32(pos + 4, Endian.little);
        if (chunkId == 'data') {
          dataOffset = pos + 8;
          dataSize = math.min(chunkLen, bytes.length - dataOffset);
          break;
        }
        pos += 8 + chunkLen + (chunkLen & 1);
      }

      final totalFrames = math.max(1, dataSize ~/ (bytesPerSample * channels));
      final durationMs = ((totalFrames / sampleRate) * 1000).round().clamp(100, 600000);
      final framesPerBar = math.max(1, totalFrames ~/ safeBars);
      final peaks = <double>[];

      for (int b = 0; b < safeBars; b++) {
        double maxAmp = 0.0;
        final fStart = b * framesPerBar;
        final fEnd = math.min(totalFrames, fStart + framesPerBar);
        final step = math.max(1, (fEnd - fStart) ~/ 64);
        for (int f = fStart; f < fEnd; f += step) {
          final off = dataOffset + f * bytesPerSample * channels;
          if (off + bytesPerSample > bytes.length) break;
          double amp = 0.0;
          if (bitsPerSample == 16) {
            amp = bd.getInt16(off, Endian.little).abs() / 32768.0;
          } else {
            amp = (bytes[off] - 128).abs() / 128.0;
          }
          if (amp > maxAmp) maxAmp = amp;
        }
        peaks.add(maxAmp.clamp(0.05, 1.0));
      }
      return (peaks: peaks, durationMs: durationMs);
    }

    // Fallback determinístico para arquivos comprimidos (.mp3/.ogg)
    final step = math.max(1, bytes.length ~/ safeBars);
    final peaks = <double>[];
    for (int b = 0; b < safeBars; b++) {
      final start = b * step;
      final end = math.min(bytes.length, start + step);
      double acc = 0.0;
      int count = 0;
      for (int i = start; i < end; i += math.max(1, (end - start) ~/ 32)) {
        acc += (bytes[i] - 128).abs() / 128.0;
        count++;
      }
      peaks.add((count > 0 ? acc / count : 0.25).clamp(0.08, 1.0));
    }
    final estMs = ((bytes.length / 16000.0) * 1000).round().clamp(500, 600000);
    return (peaks: peaks, durationMs: estMs);
  }

  // ============================================================================
  // 8. BACKUP PORTÁTIL PC ↔ CELULAR (.pxbackup)
  // ============================================================================

  static String serializeStudioBackup({
    required List<MobileGalleryProjectItem> galleryProjects,
    required List<PalettePreset> palettes,
  }) {
    final payload = {
      'magic': 'STUDIO_PIXEL_ART_BACKUP',
      'schema': 'studio-pixel-art-backup-v1',
      'schemaVersion': '1.0.0',
      'app': 'Studio Pixel Art',
      'appName': 'Studio Pixel Art',
      'exportedAt': DateTime.now().toUtc().toIso8601String(),
      'galleryProjects': galleryProjects.map((g) => g.toJson()).toList(),
      'palettes': palettes.map((p) => p.toJson()).toList(),
    };
    return const JsonEncoder.withIndent('  ').convert(payload);
  }

  static ({
    List<MobileGalleryProjectItem> galleryProjects,
    List<PalettePreset> palettes,
  }) deserializeStudioBackup(String rawJson) {
    final decoded = jsonDecode(rawJson);
    if (decoded is! Map<String, dynamic> ||
        (decoded['magic'] != 'STUDIO_PIXEL_ART_BACKUP' &&
            decoded['schema'] != 'studio-pixel-art-backup-v1')) {
      throw const FormatException(
        'Arquivo .pxbackup inválido (magic header ausente).',
      );
    }
    final projects = <MobileGalleryProjectItem>[];
    final rawProjects = decoded['galleryProjects'];
    if (rawProjects is List) {
      for (final item in rawProjects) {
        if (item is Map<String, dynamic>) {
          try {
            projects.add(MobileGalleryProjectItem.fromJson(item));
          } catch (_) {
            // Ignora entrada malformada individualmente
          }
        }
      }
    }
    final palettes = <PalettePreset>[];
    final rawPalettes = decoded['palettes'];
    if (rawPalettes is List) {
      for (final item in rawPalettes) {
        if (item is Map<String, dynamic>) {
          try {
            palettes.add(PalettePreset.fromJson(item));
          } catch (_) {
            // Ignora paleta malformada
          }
        }
      }
    }
    return (galleryProjects: projects, palettes: palettes);
  }

  // ============================================================================
  // 9. PACOTE DE EXPORTAÇÃO 1-CLIQUE (GAME DEV BUNDLE)
  // ============================================================================

  static ({
    String baseName,
    Uint8List spritesheetPng,
    String spritesheetJson,
    Uint8List normalMapPng,
    Uint8List previewGif,
    String manifestJson,
  }) buildGameDevBundle(
    SpriteDocument doc, {
    EngineExportPreset preset = EngineExportPreset.godotSpriteframes,
  }) {
    final baseName = doc.name.replaceAll(RegExp(r'[^a-zA-Z0-9_-]+'), '_');
    final sheetBundle = PngSpritesheetExporter.generateSpritesheet(
      doc,
      SpritesheetExportConfig(
        layoutMode: SpritesheetLayoutMode.grid,
        columns: math.min(4, math.max(1, doc.frames.length)),
        padding: 1,
        spacing: 1,
        scale: 1,
        enginePreset: preset,
        imageFileName: '${baseName}_sheet.png',
        trimTransparent: true,
      ),
    );

    final firstFrame = doc.compositeFrame(doc.frames.first.id);
    final normalMap = generateNormalMapBuffer(firstFrame, strength: 2.4);
    final normalMapPng = PngSpritesheetExporter.encodePngRgba(normalMap);

    final gifInputs = doc.frames.map((f) {
      final comp = doc.compositeFrame(f.id);
      final scaled = ProToolsEngine.prepareBufferForScaledExport(comp, scale: 4);
      return GifFrameInput(buffer: scaled, durationMs: f.durationMs);
    }).toList();
    final previewGif = GifCodec.encodeAnimatedGif(gifInputs, loop: true);

    final manifestJson = const JsonEncoder.withIndent('  ').convert({
      'app': 'Studio Pixel Art',
      'bundleType': 'game_dev_1click',
      'project': doc.name,
      'preset': preset.name,
      'dimensions': {'width': doc.width, 'height': doc.height},
      'frames': doc.frames.length,
      'files': [
        '${baseName}_sheet.png',
        '${baseName}_sheet.json',
        '${baseName}_normal.png',
        '${baseName}_preview_4x.gif',
      ],
    });

    return (
      baseName: baseName,
      spritesheetPng: sheetBundle.pngBytes,
      spritesheetJson: sheetBundle.metadataJson,
      normalMapPng: normalMapPng,
      previewGif: previewGif,
      manifestJson: manifestJson,
    );
  }
}
