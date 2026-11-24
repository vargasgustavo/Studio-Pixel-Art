import 'dart:math' as math;
import 'pixel_buffer.dart';

enum SilhouetteCategory { humanoid, creature, weapon, tree, item }

enum LightDirection { topLeft, topRight, top, left, right }

class PixelIssue {
  final String type;
  final String label;
  final int x;
  final int y;

  const PixelIssue({
    required this.type,
    required this.label,
    required this.x,
    required this.y,
  });
}

class AssistantsEngine {
  /// Gerador Paramétrico de Silhuetas (Creation Assistant v1 — RF-094)
  static PixelBuffer generateParametricSilhouette({
    required int width,
    required int height,
    required SilhouetteCategory category,
    required List<RGBA> palette,
    bool separateRegions = true,
  }) {
    final buf = PixelBuffer(width, height);
    final cx = width ~/ 2;
    final cy = height ~/ 2;

    final cPrimary = palette.length > 6 ? palette[6] : const RGBA(245, 158, 11);
    final cSecondary =
        separateRegions && palette.length > 12 ? palette[12] : cPrimary;
    final cAccent =
        separateRegions && palette.length > 10 ? palette[10] : cPrimary;
    final cDark = palette.isNotEmpty ? palette[0] : const RGBA(18, 19, 26);

    switch (category) {
      case SilhouetteCategory.humanoid:
        final headR = math.max(2, width ~/ 8);
        buf.drawEllipse(cx - headR, cy - headR * 3, cx + headR, cy - headR,
            cPrimary,
            filled: true);
        // Tronco
        buf.drawRectangle(
            cx - headR - 1, cy - headR + 1, cx + headR + 1, cy + headR, cSecondary,
            filled: true);
        // Braços
        buf.drawRectangle(cx - headR - 3, cy - headR + 1, cx - headR - 2,
            cy + headR - 1, cAccent,
            filled: true);
        buf.drawRectangle(cx + headR + 2, cy - headR + 1, cx + headR + 3,
            cy + headR - 1, cAccent,
            filled: true);
        // Pernas
        buf.drawRectangle(
            cx - headR, cy + headR + 1, cx - 1, cy + headR * 2 + 2, cPrimary,
            filled: true);
        buf.drawRectangle(
            cx + 1, cy + headR + 1, cx + headR, cy + headR * 2 + 2, cPrimary,
            filled: true);
        break;

      case SilhouetteCategory.creature:
        final r = math.max(3, width ~/ 5);
        buf.drawEllipse(cx - r, cy - r ~/ 2, cx + r, cy + r, cAccent,
            filled: true);
        // Chifres/Orelhas
        buf.drawBresenhamLine(cx - r + 1, cy - r ~/ 2, cx - r - 1, cy - r, cPrimary);
        buf.drawBresenhamLine(cx + r - 1, cy - r ~/ 2, cx + r + 1, cy - r, cPrimary);
        // Olhos
        buf.setPixel(cx - 2, cy, cSecondary);
        buf.setPixel(cx + 2, cy, cSecondary);
        break;

      case SilhouetteCategory.weapon:
        final len = math.max(5, height ~/ 3);
        for (int i = -len; i <= len ~/ 2; i++) {
          buf.setPixel(cx, cy + i, cSecondary);
          buf.setPixel(cx - 1, cy + i, cAccent);
        }
        buf.drawRectangle(
            cx - 4, cy + len ~/ 2 + 1, cx + 4, cy + len ~/ 2 + 2, cPrimary,
            filled: true);
        buf.drawRectangle(cx, cy + len ~/ 2 + 3, cx, cy + len ~/ 2 + 6, cDark,
            filled: true);
        break;

      case SilhouetteCategory.tree:
        final trunkH = math.max(3, height ~/ 4);
        buf.drawRectangle(cx - 1, cy + 1, cx + 1, cy + trunkH, cPrimary,
            filled: true);
        final crownR = math.max(4, width ~/ 4);
        buf.drawEllipse(
            cx - crownR, cy - crownR, cx + crownR, cy + 2, cAccent,
            filled: true);
        break;

      case SilhouetteCategory.item:
        final r = math.max(3, width ~/ 5);
        buf.drawEllipse(cx - r, cy - r ~/ 2, cx + r, cy + r, cSecondary,
            filled: true);
        buf.drawRectangle(cx - 1, cy - r, cx + 1, cy - r ~/ 2, cPrimary,
            filled: true);
        break;
    }

    buf.applyAutoOutline(cDark);
    return buf;
  }

  /// Diagnóstico de Contornos, Pixels Isolados e Serrilhados (RF-095, RF-101)
  static List<PixelIssue> analyzePixelArtIssues(PixelBuffer buf) {
    final issues = <PixelIssue>[];
    for (int y = 1; y < buf.height - 1; y++) {
      for (int x = 1; x < buf.width - 1; x++) {
        final px = buf.getPixel(x, y);
        if (px.a > 0) {
          final nUp = buf.getPixel(x, y - 1).a > 0;
          final nDown = buf.getPixel(x, y + 1).a > 0;
          final nLeft = buf.getPixel(x - 1, y).a > 0;
          final nRight = buf.getPixel(x + 1, y).a > 0;
          if (!nUp && !nDown && !nLeft && !nRight) {
            issues.add(PixelIssue(
              type: 'isolated_pixel',
              label: 'Pixel isolado órfão em ($x, $y)',
              x: x,
              y: y,
            ));
          } else if ((nUp && nLeft && !nDown && !nRight) ||
              (nUp && nRight && !nDown && !nLeft)) {
            if (issues.length < 18) {
              issues.add(PixelIssue(
                type: 'jaggie_corner',
                label: 'Canto duplo / Jaggie em L ($x, $y)',
                x: x,
                y: y,
              ));
            }
          }
        }
      }
    }
    return issues;
  }

  /// Auto-correção de pixels órfãos e lacunas de 1px (RF-096)
  static int autoFixIssues(PixelBuffer buf) {
    int fixed = 0;
    final copy = buf.clone();
    for (int y = 1; y < copy.height - 1; y++) {
      for (int x = 1; x < copy.width - 1; x++) {
        final px = copy.getPixel(x, y);
        if (px.a > 0) {
          final nUp = copy.getPixel(x, y - 1).a > 0;
          final nDown = copy.getPixel(x, y + 1).a > 0;
          final nLeft = copy.getPixel(x - 1, y).a > 0;
          final nRight = copy.getPixel(x + 1, y).a > 0;
          if (!nUp && !nDown && !nLeft && !nRight) {
            buf.setPixel(x, y, const RGBA(0, 0, 0, 0));
            fixed++;
          }
        }
      }
    }
    return fixed;
  }

  /// Sombreamento Geométrico Direcional sem Blur (RF-097)
  static int applyGeometricShading(
    PixelBuffer buf,
    LightDirection direction, {
    int intensity = 36,
  }) {
    final copy = buf.clone();
    int modified = 0;

    double lx = -0.7, ly = -0.7;
    switch (direction) {
      case LightDirection.topLeft:
        lx = -0.7;
        ly = -0.7;
        break;
      case LightDirection.topRight:
        lx = 0.7;
        ly = -0.7;
        break;
      case LightDirection.top:
        lx = 0.0;
        ly = -1.0;
        break;
      case LightDirection.left:
        lx = -1.0;
        ly = 0.0;
        break;
      case LightDirection.right:
        lx = 1.0;
        ly = 0.0;
        break;
    }

    for (int y = 0; y < copy.height; y++) {
      for (int x = 0; x < copy.width; x++) {
        final px = copy.getPixel(x, y);
        if (px.a == 0) continue;

        final emptyLeft = !copy.isWithinBounds(x - 1, y) ||
            copy.getPixel(x - 1, y).a == 0;
        final emptyRight = !copy.isWithinBounds(x + 1, y) ||
            copy.getPixel(x + 1, y).a == 0;
        final emptyTop = !copy.isWithinBounds(x, y - 1) ||
            copy.getPixel(x, y - 1).a == 0;
        final emptyBottom = !copy.isWithinBounds(x, y + 1) ||
            copy.getPixel(x, y + 1).a == 0;

        if (!emptyLeft && !emptyRight && !emptyTop && !emptyBottom) continue;

        final nx = (emptyLeft ? -1.0 : 0.0) + (emptyRight ? 1.0 : 0.0);
        final ny = (emptyTop ? -1.0 : 0.0) + (emptyBottom ? 1.0 : 0.0);
        final dot = -(nx * lx + ny * ly);

        if (dot > 0.25) {
          buf.setPixel(
            x,
            y,
            RGBA(
              (px.r + intensity).clamp(0, 255),
              (px.g + intensity).clamp(0, 255),
              (px.b + (intensity ~/ 2)).clamp(0, 255),
              px.a,
            ),
          );
          modified++;
        } else if (dot < -0.25) {
          buf.setPixel(
            x,
            y,
            RGBA(
              (px.r - intensity).clamp(0, 255),
              (px.g - intensity).clamp(0, 255),
              (px.b - (intensity ~/ 2)).clamp(0, 255),
              px.a,
            ),
          );
          modified++;
        }
      }
    }
    return modified;
  }

  /// Gera ciclo de animação procedural segmentado (Animation Assistant v1 — RF-115..RF-119)
  static List<PixelBuffer> generateAnimationCycle(
    PixelBuffer baseFrame,
    String templateId,
  ) {
    int minY = baseFrame.height, maxY = 0;
    int minX = baseFrame.width, maxX = 0;
    int opaque = 0;

    for (int y = 0; y < baseFrame.height; y++) {
      for (int x = 0; x < baseFrame.width; x++) {
        if (baseFrame.getPixel(x, y).a > 0) {
          opaque++;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
    }

    if (opaque < 4) return [baseFrame.clone()];

    final spanH = math.max(1, maxY - minY + 1);
    final midX = (minX + maxX) ~/ 2;
    final headLimitY = minY + (spanH * 0.32).round();
    final torsoLimitY = minY + (spanH * 0.68).round();

    PixelBuffer poseFrame({
      int headDy = 0,
      int torsoDy = 0,
      int leftLegDx = 0,
      int leftLegDy = 0,
      int rightLegDx = 0,
      int rightLegDy = 0,
      int globalDx = 0,
      int globalDy = 0,
    }) {
      final out = PixelBuffer(baseFrame.width, baseFrame.height);
      for (int y = minY; y <= maxY; y++) {
        for (int x = minX; x <= maxX; x++) {
          final px = baseFrame.getPixel(x, y);
          if (px.a == 0) continue;

          int dx = globalDx;
          int dy = globalDy;
          if (y <= headLimitY) {
            dy += headDy;
          } else if (y <= torsoLimitY) {
            dy += torsoDy;
          } else {
            if (x <= midX) {
              dx += leftLegDx;
              dy += leftLegDy;
            } else {
              dx += rightLegDx;
              dy += rightLegDy;
            }
          }
          out.setPixel(x + dx, y + dy, px);
        }
      }
      return out;
    }

    switch (templateId) {
      case 'idle':
      case 'breathe':
        return [
          baseFrame.clone(),
          poseFrame(headDy: 1),
          poseFrame(headDy: 1, torsoDy: 1),
          poseFrame(headDy: 0, torsoDy: 0),
        ];
      case 'walk':
        return [
          baseFrame.clone(),
          poseFrame(headDy: -1, leftLegDx: -1, rightLegDx: 1, rightLegDy: -1),
          poseFrame(headDy: 0, torsoDy: 1),
          poseFrame(headDy: -1, leftLegDx: 1, leftLegDy: -1, rightLegDx: -1),
        ];
      case 'run':
        return [
          poseFrame(globalDx: 1, leftLegDx: -2, rightLegDx: 2, rightLegDy: -1),
          poseFrame(globalDy: -1),
          poseFrame(globalDx: 1, leftLegDx: 2, leftLegDy: -1, rightLegDx: -2),
          poseFrame(globalDy: 0),
        ];
      case 'jump':
        return [
          poseFrame(headDy: 1, torsoDy: 1),
          poseFrame(globalDy: -2),
          poseFrame(globalDy: -3),
          baseFrame.clone(),
        ];
      case 'attack':
        return [
          poseFrame(globalDx: -1),
          poseFrame(globalDx: 2, headDy: 0),
          poseFrame(globalDx: 1),
          baseFrame.clone(),
        ];
      case 'hit':
        return [
          baseFrame.clone(),
          poseFrame(globalDx: -2, headDy: 1),
          poseFrame(globalDx: -1),
          baseFrame.clone(),
        ];
      default:
        return [
          baseFrame.clone(),
          poseFrame(globalDy: -1),
          poseFrame(globalDy: -2),
          poseFrame(globalDy: -1),
        ];
    }
  }

  /// Gera quadro intermediário discreto (In-Between) entre dois buffers sem blur (RF-120)
  static PixelBuffer generateDiscreteInBetween(
      PixelBuffer frameA, PixelBuffer frameB) {
    math.Point<double> centerOfMass(PixelBuffer b) {
      double sx = 0, sy = 0;
      int count = 0;
      for (int y = 0; y < b.height; y++) {
        for (int x = 0; x < b.width; x++) {
          if (b.getPixel(x, y).a > 0) {
            sx += x;
            sy += y;
            count++;
          }
        }
      }
      if (count == 0) return const math.Point(0, 0);
      return math.Point(sx / count, sy / count);
    }

    final cA = centerOfMass(frameA);
    final cB = centerOfMass(frameB);
    final dx = ((cB.x - cA.x) / 2.0).round();
    final dy = ((cB.y - cA.y) / 2.0).round();

    final mid = frameA.clone();
    mid.translateBy(dx, dy);
    return mid;
  }

  /// Estabiliza a linha do chão (Ground-Line Stabilization) em relação ao primeiro frame (RF-125)
  static int stabilizeGroundLine(List<PixelBuffer> frameBuffers) {
    if (frameBuffers.length <= 1) return 0;

    int? findGroundY(PixelBuffer b) {
      for (int y = b.height - 1; y >= 0; y--) {
        for (int x = 0; x < b.width; x++) {
          if (b.getPixel(x, y).a > 0) return y;
        }
      }
      return null;
    }

    final refGround = findGroundY(frameBuffers.first);
    if (refGround == null) return 0;

    int adjusted = 0;
    for (int i = 1; i < frameBuffers.length; i++) {
      final gY = findGroundY(frameBuffers[i]);
      if (gY != null && gY != refGround) {
        frameBuffers[i].translateBy(0, refGround - gY);
        adjusted++;
      }
    }
    return adjusted;
  }

  /// Verifica se a proporção entre origem e destino difere além de 1%
  static bool hasAspectRatioMismatch(
    int srcW,
    int srcH,
    int dstW,
    int dstH,
  ) {
    final sW = math.max(1, srcW);
    final sH = math.max(1, srcH);
    final dW = math.max(1, dstW);
    final dH = math.max(1, dstH);
    final srcAspect = sW / sH;
    final dstAspect = dW / dH;
    return ((srcAspect - dstAspect).abs() / dstAspect) > 0.01;
  }

  /// Calcula a janela de recorte (CropRect) na imagem original travada na proporção exata
  /// da grade selecionada (targetWidth : targetHeight), evitando achatamento ou distorção.
  static ({int x, int y, int width, int height}) computeAspectLockedCropRect({
    required int srcWidth,
    required int srcHeight,
    required int targetWidth,
    required int targetHeight,
    double zoom = 1.0,
    double normCenterX = 0.5,
    double normCenterY = 0.5,
  }) {
    final sW = math.max(1, srcWidth);
    final sH = math.max(1, srcHeight);
    final dW = math.max(1, targetWidth);
    final dH = math.max(1, targetHeight);
    final clampedZoom = zoom.clamp(1.0, 4.0);
    final cxNorm = normCenterX.clamp(0.0, 1.0);
    final cyNorm = normCenterY.clamp(0.0, 1.0);

    final srcAspect = sW / sH;
    final dstAspect = dW / dH;

    double maxCropW;
    double maxCropH;
    if (srcAspect > dstAspect) {
      maxCropH = sH.toDouble();
      maxCropW = sH * dstAspect;
    } else {
      maxCropW = sW.toDouble();
      maxCropH = sW / dstAspect;
    }

    final cropW = math.max(1, math.min(sW, (maxCropW / clampedZoom).round()));
    final cropH = math.max(1, math.min(sH, (maxCropH / clampedZoom).round()));

    final slackX = math.max(0, sW - cropW);
    final slackY = math.max(0, sH - cropH);

    final x = (slackX * cxNorm).round().clamp(0, slackX);
    final y = (slackY * cyNorm).round().clamp(0, slackY);

    return (x: x, y: y, width: cropW, height: cropH);
  }

  /// Converte qualquer imagem real (PixelBuffer de qualquer resolução) em Pixel Art
  /// nas dimensões (targetWidth x targetHeight), respeitando rigorosamente a proporção
  /// da grade selecionada via janela de recorte (cropRect) sem deformar os pixels,
  /// com suporte a remoção automática de fundo pelas bordas, limpeza de ruído e contorno 1px.
  static PixelBuffer convertImageBufferToPixelArt({
    required PixelBuffer source,
    required int targetWidth,
    required int targetHeight,
    required List<RGBA> palette,
    bool quantizeToPalette = true,
    bool dithering = false,
    double cropCenterX = 0.5,
    double cropCenterY = 0.5,
    double cropZoom = 1.0,
    bool removeBackground = false,
    bool cleanupOrphans = true,
    bool autoOutline = false,
  }) {
    final out = PixelBuffer(targetWidth, targetHeight);
    final crop = computeAspectLockedCropRect(
      srcWidth: source.width,
      srcHeight: source.height,
      targetWidth: targetWidth,
      targetHeight: targetHeight,
      zoom: cropZoom,
      normCenterX: cropCenterX,
      normCenterY: cropCenterY,
    );
    final scaleX = crop.width / targetWidth;
    final scaleY = crop.height / targetHeight;
    const bayer = [
      [-12, 12],
      [20, -20],
    ];

    int colorDistSq(RGBA a, RGBA b) {
      final dr = a.r - b.r;
      final dg = a.g - b.g;
      final db = a.b - b.b;
      return dr * dr * 2 + dg * dg * 4 + db * db * 3;
    }

    RGBA nearestInPalette(RGBA c) {
      if (palette.isEmpty) return c;
      RGBA best = palette.first;
      int bestDist = 0x7FFFFFFF;
      for (final sw in palette) {
        final dist = colorDistSq(c, sw);
        if (dist < bestDist) {
          bestDist = dist;
          best = sw;
        }
      }
      return RGBA(best.r, best.g, best.b, c.a);
    }

    for (int ty = 0; ty < targetHeight; ty++) {
      final y0 = crop.y + ty * scaleY;
      final y1 = crop.y + (ty + 1) * scaleY;
      for (int tx = 0; tx < targetWidth; tx++) {
        final x0 = crop.x + tx * scaleX;
        final x1 = crop.x + (tx + 1) * scaleX;

        // Amostragem por média de área (2x2 sub-samples na sub-região) + realce de contraste
        int sumR = 0, sumG = 0, sumB = 0, sumA = 0, count = 0;
        for (int syIdx = 0; syIdx < 2; syIdx++) {
          final sy = (y0 + ((syIdx + 0.5) / 2.0) * (y1 - y0))
              .floor()
              .clamp(0, source.height - 1);
          for (int sxIdx = 0; sxIdx < 2; sxIdx++) {
            final sx = (x0 + ((sxIdx + 0.5) / 2.0) * (x1 - x0))
                .floor()
                .clamp(0, source.width - 1);
            final p = source.getPixel(sx, sy);
            sumA += p.a;
            if (p.a > 0) {
              sumR += p.r;
              sumG += p.g;
              sumB += p.b;
              count++;
            }
          }
        }
        final avgA = (sumA / 4.0).round();
        if (avgA < 96 || count == 0) continue;

        int r = (sumR / count).round();
        int g = (sumG / count).round();
        int b = (sumB / count).round();
        if (dithering) {
          final d = bayer[ty & 1][tx & 1];
          r = (r + d).clamp(0, 255);
          g = (g + d).clamp(0, 255);
          b = (b + d).clamp(0, 255);
        }

        final candidate = RGBA(r, g, b, 255);
        out.setPixel(
          tx,
          ty,
          quantizeToPalette ? nearestInPalette(candidate) : candidate,
        );
      }
    }

    // Remoção automática de fundo conectado às bordas (Flood-Matte)
    if (removeBackground && targetWidth >= 2 && targetHeight >= 2) {
      final bgKey = out.getPixel(0, 0);
      if (bgKey.a > 0) {
        final visited = List<bool>.filled(targetWidth * targetHeight, false);
        final qX = <int>[];
        final qY = <int>[];

        void tryPush(int x, int y) {
          if (x < 0 || y < 0 || x >= targetWidth || y >= targetHeight) return;
          final idx = y * targetWidth + x;
          if (visited[idx]) return;
          visited[idx] = true;
          final px = out.getPixel(x, y);
          if (px.a == 0 || colorDistSq(px, bgKey) <= 18000) {
            qX.add(x);
            qY.add(y);
          }
        }

        for (int x = 0; x < targetWidth; x++) {
          tryPush(x, 0);
          tryPush(x, targetHeight - 1);
        }
        for (int y = 1; y < targetHeight - 1; y++) {
          tryPush(0, y);
          tryPush(targetWidth - 1, y);
        }

        int head = 0;
        while (head < qX.length) {
          final cx = qX[head];
          final cy = qY[head];
          head++;
          out.setPixel(cx, cy, const RGBA(0, 0, 0, 0));
          tryPush(cx + 1, cy);
          tryPush(cx - 1, cy);
          tryPush(cx, cy + 1);
          tryPush(cx, cy - 1);
        }
      }
    }

    // Limpeza de pixels órfãos isolados (quando sem dithering)
    if (cleanupOrphans && !dithering && targetWidth >= 3 && targetHeight >= 3) {
      autoFixIssues(out);
    }

    // Contorno automático de 1px ao redor da silhueta
    if (autoOutline) {
      final outlineCol =
          palette.isNotEmpty ? palette.first : const RGBA(18, 19, 26, 255);
      out.applyAutoOutline(outlineCol);
    }

    return out;
  }

  /// Gera uma imagem real sintética de alta definição (96x72 widescreen com gradientes fotográficos)
  /// para testar conversão Imagem -> Pixel Art com recorte proporcional e posicionamento Do Lado / Por Baixo.
  static PixelBuffer generateSampleRealImage(
    String preset, {
    int size = 72,
    int? width,
    int? height,
  }) {
    final w = width ?? 96;
    final h = height ?? size;
    final buf = PixelBuffer(w, h);
    final cx = w / 2.0;
    final cy = h / 2.0;
    final minDim = math.min(w, h).toDouble();

    if (preset == 'landscape') {
      for (int y = 0; y < h; y++) {
        final t = y / h;
        for (int x = 0; x < w; x++) {
          int r = (35 + t * 210).round().clamp(0, 255);
          int g = (25 + t * 110).round().clamp(0, 255);
          int b = (90 + (1 - t) * 120).round().clamp(0, 255);
          final mountainH =
              h * 0.62 - math.sin((x / w) * math.pi * 2.2) * (h * 0.14);
          if (y >= mountainH) {
            final shade = x < cx ? 1.15 : 0.75;
            r = (48 * shade).round().clamp(0, 255);
            g = (42 * shade).round().clamp(0, 255);
            b = (74 * shade).round().clamp(0, 255);
          }
          buf.setPixel(x, y, RGBA(r, g, b));
        }
      }
      return buf;
    }

    // 'portrait': Elmo de guerreiro com iluminação esférica isótropa (sem achatar em widescreen)
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        final nx = (x - cx) / (minDim * 0.36);
        final ny = (y - cy) / (minDim * 0.40);
        final distSq = nx * nx + ny * ny;
        if (distSq <= 1.0) {
          final nz = math.sqrt(math.max(0.0, 1.0 - distSq));
          final lambert =
              math.max(0.2, -0.55 * nx - 0.55 * ny + 0.62 * nz);
          final isVisor = (ny + 0.05).abs() < 0.16 && nx.abs() < 0.65;
          final baseR = isVisor ? 245 : 95;
          final baseG = isVisor ? 170 : 115;
          final baseB = isVisor ? 35 : 148;
          buf.setPixel(
            x,
            y,
            RGBA(
              (baseR * lambert).round().clamp(0, 255),
              (baseG * lambert).round().clamp(0, 255),
              (baseB * lambert).round().clamp(0, 255),
            ),
          );
        }
      }
    }
    return buf;
  }
}
