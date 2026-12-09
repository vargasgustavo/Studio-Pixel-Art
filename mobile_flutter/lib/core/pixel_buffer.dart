import 'dart:math' as math;
import 'dart:typed_data';
import 'package:flutter/material.dart';

class RGBA {
  final int r;
  final int g;
  final int b;
  final int a;

  const RGBA(this.r, this.g, this.b, [this.a = 255]);

  Color toColor() => Color.fromARGB(a, r, g, b);

  String toHex() {
    final rh = r.clamp(0, 255).toRadixString(16).padLeft(2, '0');
    final gh = g.clamp(0, 255).toRadixString(16).padLeft(2, '0');
    final bh = b.clamp(0, 255).toRadixString(16).padLeft(2, '0');
    return '#${rh.toUpperCase()}${gh.toUpperCase()}${bh.toUpperCase()}';
  }

  static RGBA? fromHex(String hex, [int alpha = 255]) {
    final cleaned = hex.trim().replaceFirst('#', '');
    if (cleaned.length != 6) return null;
    final val = int.tryParse(cleaned, radix: 16);
    if (val == null) return null;
    return RGBA(
      (val >> 16) & 0xFF,
      (val >> 8) & 0xFF,
      val & 0xFF,
      alpha.clamp(0, 255),
    );
  }

  Map<String, int> toJson() => {'r': r, 'g': g, 'b': b, 'a': a};

  factory RGBA.fromJson(Map<String, dynamic> json) => RGBA(
        (json['r'] as num).toInt().clamp(0, 255),
        (json['g'] as num).toInt().clamp(0, 255),
        (json['b'] as num).toInt().clamp(0, 255),
        ((json['a'] as num?) ?? 255).toInt().clamp(0, 255),
      );

  @override
  bool operator ==(Object other) =>
      other is RGBA &&
      other.r == r &&
      other.g == g &&
      other.b == b &&
      other.a == a;

  @override
  int get hashCode => Object.hash(r, g, b, a);
}

class DirtyRect {
  final int x;
  final int y;
  final int width;
  final int height;

  const DirtyRect({
    required this.x,
    required this.y,
    required this.width,
    required this.height,
  });

  static DirtyRect? merge(DirtyRect? a, DirtyRect? b) {
    if (a == null) return b;
    if (b == null) return a;
    final minX = math.min(a.x, b.x);
    final minY = math.min(a.y, b.y);
    final maxX = math.max(a.x + a.width, b.x + b.width);
    final maxY = math.max(a.y + a.height, b.y + b.height);
    return DirtyRect(
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    );
  }
}

enum SymmetryMode { none, horizontal, vertical, both, radial4, radial8 }

class PixelBuffer {
  final int width;
  final int height;
  final Uint8List data;

  PixelBuffer(this.width, this.height, [Uint8List? initialData])
      : data = initialData ?? Uint8List(width * height * 4);

  PixelBuffer clone() => PixelBuffer(width, height, Uint8List.fromList(data));

  void clear() {
    data.fillRange(0, data.length, 0);
  }

  bool isWithinBounds(int x, int y) =>
      x >= 0 && y >= 0 && x < width && y < height;

  int pixelIndex(int x, int y) => (y * width + x) * 4;

  RGBA getPixel(int x, int y) {
    if (!isWithinBounds(x, y)) return const RGBA(0, 0, 0, 0);
    final idx = pixelIndex(x, y);
    return RGBA(data[idx], data[idx + 1], data[idx + 2], data[idx + 3]);
  }

  DirtyRect? setPixel(int x, int y, RGBA color) {
    if (!isWithinBounds(x, y)) return null;
    final idx = pixelIndex(x, y);
    if (data[idx] == color.r &&
        data[idx + 1] == color.g &&
        data[idx + 2] == color.b &&
        data[idx + 3] == color.a) {
      return null;
    }
    data[idx] = color.r;
    data[idx + 1] = color.g;
    data[idx + 2] = color.b;
    data[idx + 3] = color.a;
    return DirtyRect(x: x, y: y, width: 1, height: 1);
  }

  DirtyRect? stampBrush(int cx, int cy, int brushSize, RGBA color) {
    final size = brushSize.clamp(1, 16);
    if (size == 1) return setPixel(cx, cy, color);
    final half = (size - 1) ~/ 2;
    DirtyRect? dirty;
    for (int dy = 0; dy < size; dy++) {
      for (int dx = 0; dx < size; dx++) {
        final r = setPixel(cx - half + dx, cy - half + dy, color);
        dirty = DirtyRect.merge(dirty, r);
      }
    }
    return dirty;
  }

  /// Extrai um recorte retangular seguro dentro dos limites do buffer.
  PixelBuffer extractSubRect(int rx, int ry, int rw, int rh) {
    final clampedX = rx.clamp(0, math.max(0, width - 1)).toInt();
    final clampedY = ry.clamp(0, math.max(0, height - 1)).toInt();
    final maxW = math.max(1, width - clampedX);
    final maxH = math.max(1, height - clampedY);
    final outW = rw.clamp(1, maxW).toInt();
    final outH = rh.clamp(1, maxH).toInt();
    final out = PixelBuffer(outW, outH);
    final rowBytes = outW * 4;
    for (int y = 0; y < outH; y++) {
      final srcOff = ((clampedY + y) * width + clampedX) * 4;
      final dstOff = y * outW * 4;
      out.data.setRange(dstOff, dstOff + rowBytes, data, srcOff);
    }
    return out;
  }

  static List<math.Point<int>> computeSymmetryPoints(
    int x,
    int y,
    int width,
    int height,
    SymmetryMode mode, {
    double? axisX,
    double? axisY,
  }) {
    final pts = <math.Point<int>>[math.Point(x, y)];
    final seen = <int>{(y << 16) ^ x};
    void addUnique(int px, int py) {
      if (px < 0 || py < 0 || px >= width || py >= height) return;
      final key = (py << 16) ^ px;
      if (seen.add(key)) {
        pts.add(math.Point(px, py));
      }
    }

    final cx = axisX ?? (width - 1) / 2.0;
    final cy = axisY ?? (height - 1) / 2.0;
    final mx = (2 * cx - x).round();
    final my = (2 * cy - y).round();
    if (mode == SymmetryMode.horizontal || mode == SymmetryMode.both) {
      addUnique(mx, y);
    }
    if (mode == SymmetryMode.vertical || mode == SymmetryMode.both) {
      addUnique(x, my);
    }
    if (mode == SymmetryMode.both) {
      addUnique(mx, my);
    }

    if (mode == SymmetryMode.radial4 || mode == SymmetryMode.radial8) {
      final dx = x - cx;
      final dy = y - cy;
      // 90°, 180°, 270°
      addUnique((cx - dy).round(), (cy + dx).round());
      addUnique((cx - dx).round(), (cy - dy).round());
      addUnique((cx + dy).round(), (cy - dx).round());
      if (mode == SymmetryMode.radial8) {
        // Reflexões diagonais (Mandala 8×)
        addUnique((cx + dy).round(), (cy + dx).round());
        addUnique((cx - dx).round(), (cy + dy).round());
        addUnique((cx - dy).round(), (cy - dx).round());
        addUnique((cx + dx).round(), (cy - dy).round());
      }
    }
    return pts;
  }

  DirtyRect? drawBresenhamLine(
    int x0,
    int y0,
    int x1,
    int y1,
    RGBA color, [
    int brushSize = 1,
  ]) {
    DirtyRect? dirty;
    int cx = x0;
    int cy = y0;
    final dx = (x1 - x0).abs();
    final dy = -(y1 - y0).abs();
    final sx = x0 < x1 ? 1 : -1;
    final sy = y0 < y1 ? 1 : -1;
    int err = dx + dy;

    while (true) {
      dirty = DirtyRect.merge(dirty, stampBrush(cx, cy, brushSize, color));
      if (cx == x1 && cy == y1) break;
      final e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        cx += sx;
      }
      if (e2 <= dx) {
        err += dx;
        cy += sy;
      }
    }
    return dirty;
  }

  /// Desenha uma Curva Bézier Quadrática pixelada entre (x0, y0) e (x1, y1) com controle (cx, cy).
  DirtyRect? drawQuadraticBezierCurve(
    int x0,
    int y0,
    int cx,
    int cy,
    int x1,
    int y1,
    RGBA color, [
    int brushSize = 1,
  ]) {
    final dist = math.sqrt((cx - x0) * (cx - x0) + (cy - y0) * (cy - y0)) +
        math.sqrt((x1 - cx) * (x1 - cx) + (y1 - cy) * (y1 - cy));
    final steps = (dist * 2).ceil().clamp(8, 256);
    DirtyRect? dirty;
    int prevX = x0;
    int prevY = y0;
    for (int i = 1; i <= steps; i++) {
      final t = i / steps;
      final inv = 1.0 - t;
      final px = (inv * inv * x0 + 2 * inv * t * cx + t * t * x1).round();
      final py = (inv * inv * y0 + 2 * inv * t * cy + t * t * y1).round();
      dirty = DirtyRect.merge(
        dirty,
        drawBresenhamLine(prevX, prevY, px, py, color, brushSize),
      );
      prevX = px;
      prevY = py;
    }
    return dirty;
  }

  DirtyRect? drawRectangle(
    int x0,
    int y0,
    int x1,
    int y1,
    RGBA color, {
    bool filled = false,
    int brushSize = 1,
  }) {
    final minX = math.min(x0, x1);
    final maxX = math.max(x0, x1);
    final minY = math.min(y0, y1);
    final maxY = math.max(y0, y1);
    DirtyRect? dirty;

    if (filled) {
      for (int y = minY; y <= maxY; y++) {
        for (int x = minX; x <= maxX; x++) {
          dirty = DirtyRect.merge(dirty, setPixel(x, y, color));
        }
      }
      return dirty;
    }

    for (int x = minX; x <= maxX; x++) {
      dirty = DirtyRect.merge(dirty, stampBrush(x, minY, brushSize, color));
      dirty = DirtyRect.merge(dirty, stampBrush(x, maxY, brushSize, color));
    }
    for (int y = minY; y <= maxY; y++) {
      dirty = DirtyRect.merge(dirty, stampBrush(minX, y, brushSize, color));
      dirty = DirtyRect.merge(dirty, stampBrush(maxX, y, brushSize, color));
    }
    return dirty;
  }

  DirtyRect? drawEllipse(
    int x0,
    int y0,
    int x1,
    int y1,
    RGBA color, {
    bool filled = false,
    int brushSize = 1,
  }) {
    final minX = math.min(x0, x1);
    final maxX = math.max(x0, x1);
    final minY = math.min(y0, y1);
    final maxY = math.max(y0, y1);
    final rx = (maxX - minX) / 2.0;
    final ry = (maxY - minY) / 2.0;
    final cx = minX + rx;
    final cy = minY + ry;
    DirtyRect? dirty;

    if (rx < 0.5 || ry < 0.5) {
      return drawRectangle(minX, minY, maxX, maxY, color,
          filled: filled, brushSize: brushSize);
    }

    for (int y = minY; y <= maxY; y++) {
      for (int x = minX; x <= maxX; x++) {
        final nx = (x - cx) / rx;
        final ny = (y - cy) / ry;
        final dist = nx * nx + ny * ny;
        if (filled) {
          if (dist <= 1.05) {
            dirty = DirtyRect.merge(dirty, setPixel(x, y, color));
          }
        } else {
          if ((dist - 1.0).abs() <= (0.45 / math.min(rx, ry)).clamp(0.12, 0.55)) {
            dirty = DirtyRect.merge(dirty, stampBrush(x, y, brushSize, color));
          }
        }
      }
    }
    return dirty;
  }

  DirtyRect? floodFillIterative(
    int startX,
    int startY,
    RGBA fillColor, {
    int tolerance = 0,
  }) {
    if (!isWithinBounds(startX, startY)) return null;
    final targetColor = getPixel(startX, startY);
    if (targetColor == fillColor) return null;
    final safeTol = tolerance.clamp(0, 128);

    bool matches(RGBA c) {
      if (safeTol == 0) return c == targetColor;
      if (targetColor.a == 0) return c.a == 0;
      if (c.a == 0) return false;
      return (c.r - targetColor.r).abs() <= safeTol &&
          (c.g - targetColor.g).abs() <= safeTol &&
          (c.b - targetColor.b).abs() <= safeTol &&
          (c.a - targetColor.a).abs() <= safeTol;
    }

    final total = width * height;
    final visited = Uint8List(total);
    final queue = Int32List(total);
    int head = 0;
    int tail = 0;

    final startPos = startY * width + startX;
    queue[tail++] = startPos;
    visited[startPos] = 1;

    int minX = startX, maxX = startX, minY = startY, maxY = startY;

    while (head < tail) {
      final pos = queue[head++];
      final cx = pos % width;
      final cy = pos ~/ width;

      setPixel(cx, cy, fillColor);
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (final d in dirs) {
        final nx = cx + d[0];
        final ny = cy + d[1];
        if (!isWithinBounds(nx, ny)) continue;
        final nPos = ny * width + nx;
        if (visited[nPos] == 1) continue;
        if (matches(getPixel(nx, ny))) {
          visited[nPos] = 1;
          queue[tail++] = nPos;
        }
      }
    }

    return DirtyRect(
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    );
  }

  /// Varinha Mágica: seleciona bounding box da região 4-conectada da mesma cor (com tolerância).
  DirtyRect? selectMagicWandConnected(
    int startX,
    int startY, {
    int tolerance = 0,
  }) {
    if (!isWithinBounds(startX, startY)) return null;
    final target = getPixel(startX, startY);
    if (target.a == 0) return null;
    final safeTol = tolerance.clamp(0, 128);

    bool matches(RGBA c) {
      if (safeTol == 0) return c == target;
      if (c.a == 0) return false;
      return (c.r - target.r).abs() <= safeTol &&
          (c.g - target.g).abs() <= safeTol &&
          (c.b - target.b).abs() <= safeTol &&
          (c.a - target.a).abs() <= safeTol;
    }

    final total = width * height;
    final visited = Uint8List(total);
    final queue = Int32List(total);
    int head = 0;
    int tail = 0;

    final startPos = startY * width + startX;
    queue[tail++] = startPos;
    visited[startPos] = 1;

    int minX = startX, maxX = startX, minY = startY, maxY = startY;
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];

    while (head < tail) {
      final pos = queue[head++];
      final cx = pos % width;
      final cy = pos ~/ width;
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      for (final d in dirs) {
        final nx = cx + d[0];
        final ny = cy + d[1];
        if (!isWithinBounds(nx, ny)) continue;
        final nPos = ny * width + nx;
        if (visited[nPos] == 1) continue;
        if (matches(getPixel(nx, ny))) {
          visited[nPos] = 1;
          queue[tail++] = nPos;
        }
      }
    }

    return DirtyRect(
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    );
  }

  void flipHorizontal([DirtyRect? rect]) {
    final rx = rect?.x ?? 0;
    final ry = rect?.y ?? 0;
    final rw = rect?.width ?? width;
    final rh = rect?.height ?? height;
    final copy = clone();
    for (int y = 0; y < rh; y++) {
      for (int x = 0; x < rw; x++) {
        setPixel(rx + x, ry + y, copy.getPixel(rx + rw - 1 - x, ry + y));
      }
    }
  }

  void flipVertical([DirtyRect? rect]) {
    final rx = rect?.x ?? 0;
    final ry = rect?.y ?? 0;
    final rw = rect?.width ?? width;
    final rh = rect?.height ?? height;
    final copy = clone();
    for (int y = 0; y < rh; y++) {
      for (int x = 0; x < rw; x++) {
        setPixel(rx + x, ry + y, copy.getPixel(rx + x, ry + rh - 1 - y));
      }
    }
  }

  void rotate90CW([DirtyRect? rect]) {
    if (rect == null) {
      final copy = clone();
      clear();
      final minDim = math.min(width, height);
      for (int y = 0; y < minDim; y++) {
        for (int x = 0; x < minDim; x++) {
          setPixel(minDim - 1 - y, x, copy.getPixel(x, y));
        }
      }
      return;
    }
    final copy = extractSubRect(rect.x, rect.y, rect.width, rect.height);
    for (int y = 0; y < rect.height; y++) {
      for (int x = 0; x < rect.width; x++) {
        setPixel(rect.x + x, rect.y + y, const RGBA(0, 0, 0, 0));
      }
    }
    final cx = rect.x + rect.width / 2.0;
    final cy = rect.y + rect.height / 2.0;
    final newLeft = (cx - copy.height / 2.0).floor();
    final newTop = (cy - copy.width / 2.0).floor();
    for (int y = 0; y < copy.height; y++) {
      for (int x = 0; x < copy.width; x++) {
        final px = copy.getPixel(x, y);
        if (px.a == 0) continue;
        final dx = newLeft + (copy.height - 1 - y);
        final dy = newTop + x;
        if (isWithinBounds(dx, dy)) {
          setPixel(dx, dy, px);
        }
      }
    }
  }

  void translateBy(int dx, int dy) {
    if (dx == 0 && dy == 0) return;
    final copy = clone();
    clear();
    for (int y = 0; y < height; y++) {
      for (int x = 0; x < width; x++) {
        final sx = x - dx;
        final sy = y - dy;
        if (copy.isWithinBounds(sx, sy)) {
          setPixel(x, y, copy.getPixel(sx, sy));
        }
      }
    }
  }

  int applyAutoOutline(RGBA outlineColor) {
    final copy = clone();
    int added = 0;
    for (int y = 0; y < height; y++) {
      for (int x = 0; x < width; x++) {
        if (copy.getPixel(x, y).a > 0) continue;
        final hasOpaqueNeighbor =
            (copy.isWithinBounds(x - 1, y) && copy.getPixel(x - 1, y).a > 0) ||
            (copy.isWithinBounds(x + 1, y) && copy.getPixel(x + 1, y).a > 0) ||
            (copy.isWithinBounds(x, y - 1) && copy.getPixel(x, y - 1).a > 0) ||
            (copy.isWithinBounds(x, y + 1) && copy.getPixel(x, y + 1).a > 0);
        if (hasOpaqueNeighbor) {
          setPixel(x, y, outlineColor);
          added++;
        }
      }
    }
    return added;
  }

  int replaceColor(RGBA from, RGBA to) {
    if (from == to) return 0;
    int count = 0;
    for (int y = 0; y < height; y++) {
      for (int x = 0; x < width; x++) {
        if (getPixel(x, y) == from) {
          setPixel(x, y, to);
          count++;
        }
      }
    }
    return count;
  }
}
