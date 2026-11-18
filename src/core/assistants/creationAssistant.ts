import { rgbaEquals } from '../palettes/defaultPalettes';
import { colorDistancePerceptual } from '../palettes/paletteFormats';
import { drawBresenhamLine, drawEllipse, drawRectangle } from '../raster/algorithms';
import {
  clonePixelBuffer,
  createPixelBuffer,
  getPixel,
  isWithinBounds,
  setPixel,
  type PixelBuffer,
} from '../raster/pixelBuffer';
import type { Point2D, RGBA } from '../types';

export type SilhouetteCategory = 'humanoid' | 'creature' | 'tree' | 'weapon' | 'item';
export type SilhouettePoseVariant = 'standard' | 'heroic' | 'compact';

export interface SilhouetteParams {
  category: SilhouetteCategory;
  widthRatio: number; // 0.3 .. 0.95
  heightRatio: number; // 0.4 .. 0.95
  poseVariant: SilhouettePoseVariant;
  colorRegions: boolean;
  baseColor: RGBA;
  paletteColors: readonly RGBA[];
}

export type PixelIssueType =
  | 'isolated_pixel'
  | 'jaggies_double'
  | 'broken_outline'
  | 'banding';

export interface PixelArtIssue {
  id: string;
  type: PixelIssueType;
  label: string;
  description: string;
  points: Point2D[];
  autoFixable: boolean;
}

export interface PixelArtAnalysisReport {
  totalIssues: number;
  issues: PixelArtIssue[];
  opaquePixelCount: number;
  uniqueColorsUsed: RGBA[];
  redundantColorPairsCount: number;
}

export type LightDirection = 'top_left' | 'top_right' | 'top' | 'left' | 'right';

const LIGHT_VECTORS: Record<LightDirection, { lx: number; ly: number }> = {
  top_left: { lx: -0.707, ly: -0.707 },
  top_right: { lx: 0.707, ly: -0.707 },
  top: { lx: 0, ly: -1 },
  left: { lx: -1, ly: 0 },
  right: { lx: 1, ly: 0 },
};

function pickRegionColor(
  params: SilhouetteParams,
  regionIndex: number
): RGBA {
  if (!params.colorRegions || params.paletteColors.length === 0) {
    return params.baseColor;
  }
  const idx = regionIndex % params.paletteColors.length;
  return params.paletteColors[idx] ?? params.baseColor;
}

/**
 * Gera uma silhueta ou estrutura em blocos de regiões de corpo/objeto em um novo PixelBuffer
 * de forma 100% determinística e paramétrica (RF-094).
 */
export function generateParametricSilhouette(
  width: number,
  height: number,
  params: SilhouetteParams
): PixelBuffer {
  const out = createPixelBuffer(width, height);
  const wRatio = Math.max(0.25, Math.min(0.95, params.widthRatio));
  const hRatio = Math.max(0.35, Math.min(0.95, params.heightRatio));

  const boxW = Math.max(6, Math.round(width * wRatio));
  const boxH = Math.max(8, Math.round(height * hRatio));
  const cx = Math.floor(width / 2);
  const topY = Math.max(1, Math.floor((height - boxH) / 2));
  const bottomY = Math.min(height - 2, topY + boxH - 1);

  const cPrimary = pickRegionColor(params, 2);
  const cSecondary = pickRegionColor(params, 4);
  const cAccent = pickRegionColor(params, 6);
  const cDetail = pickRegionColor(params, 8);

  if (params.category === 'humanoid') {
    // Proporções clássicas de personagem pixel art: cabeça (~30%), tronco (~35%), pernas (~35%)
    const headH = Math.max(3, Math.round(boxH * (params.poseVariant === 'compact' ? 0.38 : 0.28)));
    const headW = Math.max(3, Math.round(boxW * 0.46));
    const headLeft = cx - Math.floor(headW / 2);
    const headRight = headLeft + headW - 1;
    const headBottom = topY + headH - 1;

    // 1. Cabeça
    drawEllipse(out, headLeft, topY, headRight, headBottom, cSecondary, true);

    // 2. Tronco
    const torsoTop = headBottom + 1;
    const torsoH = Math.max(3, Math.round(boxH * 0.36));
    const torsoBottom = Math.min(bottomY - 2, torsoTop + torsoH - 1);
    const torsoHalfW = Math.max(2, Math.floor(boxW * 0.28));
    drawRectangle(
      out,
      cx - torsoHalfW,
      torsoTop,
      cx + torsoHalfW,
      torsoBottom,
      cPrimary,
      true
    );

    // 3. Pernas (com afastamento conforme pose)
    const legTop = torsoBottom + 1;
    const legSpread = params.poseVariant === 'heroic' ? Math.max(2, torsoHalfW) : Math.max(1, torsoHalfW - 1);
    drawRectangle(out, cx - legSpread, legTop, cx - 1, bottomY, cDetail, true);
    drawRectangle(out, cx + 1, legTop, cx + legSpread, bottomY, cDetail, true);

    // 4. Braços
    const armOut = Math.max(torsoHalfW + 1, Math.floor(boxW / 2));
    const armBottom =
      params.poseVariant === 'heroic'
        ? Math.max(topY, torsoTop - 1)
        : Math.min(bottomY, torsoBottom);
    drawBresenhamLine(out, cx - torsoHalfW - 1, torsoTop, cx - armOut, armBottom, cSecondary, 1);
    drawBresenhamLine(out, cx + torsoHalfW + 1, torsoTop, cx + armOut, armBottom, cSecondary, 1);

    // 5. Espada / Acessório lateral no modo heroic
    if (params.poseVariant === 'heroic') {
      const swordX = Math.min(width - 2, cx + armOut + 1);
      drawBresenhamLine(out, swordX, Math.max(1, topY - 1), swordX, torsoBottom, cAccent, 1);
    }

    return out;
  }

  if (params.category === 'creature') {
    const bodyTop = topY + Math.floor(boxH * 0.2);
    const bodyBottom = bottomY - Math.max(2, Math.floor(boxH * 0.22));
    const halfW = Math.max(3, Math.floor(boxW / 2));

    drawEllipse(out, cx - halfW, bodyTop, cx + halfW, bodyBottom, cPrimary, true);
    // Cabeça da criatura à direita
    const headR = Math.max(2, Math.floor(boxH * 0.22));
    drawEllipse(
      out,
      cx + halfW - headR,
      topY,
      Math.min(width - 2, cx + halfW + 1),
      topY + headR * 2,
      cSecondary,
      true
    );
    // Patas
    drawRectangle(out, cx - halfW + 1, bodyBottom, cx - halfW + 2, bottomY, cDetail, true);
    drawRectangle(out, cx + halfW - 2, bodyBottom, cx + halfW - 1, bottomY, cDetail, true);
    return out;
  }

  if (params.category === 'tree') {
    const canopyBottom = topY + Math.floor(boxH * 0.65);
    const trunkHalfW = Math.max(1, Math.floor(boxW * 0.14));
    const canopyHalfW = Math.max(3, Math.floor(boxW / 2));

    // Tronco
    drawRectangle(out, cx - trunkHalfW, canopyBottom - 1, cx + trunkHalfW, bottomY, cDetail, true);
    // Copa
    drawEllipse(out, cx - canopyHalfW, topY, cx + canopyHalfW, canopyBottom, cPrimary, true);
    return out;
  }

  if (params.category === 'weapon') {
    const guardY = topY + Math.floor(boxH * 0.72);
    const bladeHalfW = Math.max(1, Math.floor(boxW * 0.12));
    const guardHalfW = Math.max(3, Math.floor(boxW * 0.38));

    // Lâmina
    drawRectangle(out, cx - bladeHalfW, topY + 1, cx + bladeHalfW, guardY - 1, cSecondary, true);
    setPixel(out, cx, topY, cSecondary);
    // Guarda
    drawRectangle(out, cx - guardHalfW, guardY, cx + guardHalfW, guardY + 1, cAccent, true);
    // Empunhadura e pomo
    drawRectangle(out, cx - 1, guardY + 2, cx + 1, bottomY - 1, cDetail, true);
    drawRectangle(out, cx - 1, bottomY, cx + 1, bottomY, cAccent, true);
    return out;
  }

  // Categoria 'item' (Frasco de Poção / Cristal / Escudo)
  const neckBottom = topY + Math.floor(boxH * 0.3);
  const neckHalfW = Math.max(1, Math.floor(boxW * 0.15));
  const flaskHalfW = Math.max(3, Math.floor(boxW * 0.42));
  drawRectangle(out, cx - neckHalfW - 1, topY, cx + neckHalfW + 1, topY + 1, cAccent, true);
  drawRectangle(out, cx - neckHalfW, topY + 2, cx + neckHalfW, neckBottom, cSecondary, true);
  drawEllipse(out, cx - flaskHalfW, neckBottom, cx + flaskHalfW, bottomY, cPrimary, true);
  return out;
}

/**
 * Analisa um PixelBuffer identificando problemas clássicos de pixel art:
 * 1. Pixels isolados (RF-101)
 * 2. Degraus duplos / jaggies em L (RF-095)
 * 3. Contornos interrompidos de 1px (RF-095)
 * 4. Banding em escada paralela (RF-102)
 * 5. Cores redundantes (RF-098)
 */
export function analyzePixelArtIssues(buffer: PixelBuffer): PixelArtAnalysisReport {
  const { width, height } = buffer;
  let opaquePixelCount = 0;
  const colorMap = new Map<string, RGBA>();

  const isolatedPoints: Point2D[] = [];
  const jaggieDoublePoints: Point2D[] = [];
  const brokenOutlinePoints: Point2D[] = [];
  const bandingPoints: Point2D[] = [];

  const isOpaque = (x: number, y: number): boolean =>
    isWithinBounds(buffer, x, y) && getPixel(buffer, x, y).a > 0;

  const sameColorAt = (x1: number, y1: number, x2: number, y2: number): boolean => {
    if (!isOpaque(x1, y1) || !isOpaque(x2, y2)) return false;
    return rgbaEquals(getPixel(buffer, x1, y1), getPixel(buffer, x2, y2));
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = getPixel(buffer, x, y);
      if (px.a > 0) {
        opaquePixelCount++;
        const key = `${px.r},${px.g},${px.b},${px.a}`;
        if (!colorMap.has(key)) {
          colorMap.set(key, px);
        }

        // 1. Verifica pixel isolado (nenhum dos 8 vizinhos é opaco) — RF-101
        let hasOpaqueNeighbor8 = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (isOpaque(x + dx, y + dy)) {
              hasOpaqueNeighbor8 = true;
              break;
            }
          }
          if (hasOpaqueNeighbor8) break;
        }
        if (!hasOpaqueNeighbor8) {
          isolatedPoints.push({ x, y });
          continue;
        }

        // 2. Verifica "Double / L-corner" em contornos finos (RF-095):
        // O pixel (x,y) tem exatamente 2 vizinhos 4-conectados ortogonais da mesma cor
        // (ex.: direita e baixo), mas a diagonal interna (x+1, y+1) é transparente,
        // formando um degrau quadrado em L em uma linha diagonal de 1px.
        const nUp = sameColorAt(x, y, x, y - 1);
        const nDown = sameColorAt(x, y, x, y + 1);
        const nLeft = sameColorAt(x, y, x - 1, y);
        const nRight = sameColorAt(x, y, x + 1, y);
        const orthoCount = (nUp ? 1 : 0) + (nDown ? 1 : 0) + (nLeft ? 1 : 0) + (nRight ? 1 : 0);

        if (orthoCount === 2) {
          const isLCorner =
            (nRight && nDown && !isOpaque(x + 1, y + 1) && !isOpaque(x - 1, y - 1)) ||
            (nLeft && nDown && !isOpaque(x - 1, y + 1) && !isOpaque(x + 1, y - 1)) ||
            (nRight && nUp && !isOpaque(x + 1, y - 1) && !isOpaque(x - 1, y + 1)) ||
            (nLeft && nUp && !isOpaque(x - 1, y - 1) && !isOpaque(x + 1, y + 1));

          if (isLCorner) {
            jaggieDoublePoints.push({ x, y });
          }
        }
      } else {
        // Pixel transparente: verifica se é uma quebra de 1px em linha de contorno externa (RF-095)
        if (
          isOpaque(x - 1, y) &&
          isOpaque(x + 1, y) &&
          sameColorAt(x - 1, y, x + 1, y) &&
          !isOpaque(x, y - 1) &&
          !isOpaque(x, y + 1)
        ) {
          brokenOutlinePoints.push({ x, y });
        } else if (
          isOpaque(x, y - 1) &&
          isOpaque(x, y + 1) &&
          sameColorAt(x, y - 1, x, y + 1) &&
          !isOpaque(x - 1, y) &&
          !isOpaque(x + 1, y)
        ) {
          brokenOutlinePoints.push({ x, y });
        }
      }
    }
  }

  // 4. Detecção de Banding Horizontal (duas faixas horizontais adjacentes de cores distintas que começam e terminam nas mesmas colunas com extensão >= 3) — RF-102
  for (let y = 0; y < height - 1; y++) {
    let runLen = 0;
    for (let x = 0; x < width; x++) {
      if (
        isOpaque(x, y) &&
        isOpaque(x, y + 1) &&
        !sameColorAt(x, y, x, y + 1) &&
        (runLen === 0 || (sameColorAt(x, y, x - 1, y) && sameColorAt(x, y + 1, x - 1, y + 1)))
      ) {
        runLen++;
        if (runLen === 3) {
          bandingPoints.push({ x: x - 1, y });
        }
      } else {
        runLen = 0;
      }
    }
  }

  const uniqueColorsUsed = Array.from(colorMap.values());
  let redundantColorPairsCount = 0;
  for (let i = 0; i < uniqueColorsUsed.length; i++) {
    for (let j = i + 1; j < uniqueColorsUsed.length; j++) {
      if (colorDistancePerceptual(uniqueColorsUsed[i]!, uniqueColorsUsed[j]!) <= 24) {
        redundantColorPairsCount++;
      }
    }
  }

  const issues: PixelArtIssue[] = [];
  if (isolatedPoints.length > 0) {
    issues.push({
      id: 'issue-isolated',
      type: 'isolated_pixel',
      label: `Pixels Isolados (${isolatedPoints.length})`,
      description: 'Pixels desconectados sem nenhum vizinho na grade 8-conectada (RF-101).',
      points: isolatedPoints,
      autoFixable: true,
    });
  }
  if (jaggieDoublePoints.length > 0) {
    issues.push({
      id: 'issue-jaggies',
      type: 'jaggies_double',
      label: `Degraus Duplos / Jaggies (${jaggieDoublePoints.length})`,
      description: 'Cantos em L de 1px que engrossam irregularmente diagonais finas (RF-095).',
      points: jaggieDoublePoints,
      autoFixable: true,
    });
  }
  if (brokenOutlinePoints.length > 0) {
    issues.push({
      id: 'issue-broken-outline',
      type: 'broken_outline',
      label: `Contornos Quebrados (${brokenOutlinePoints.length})`,
      description: 'Lacunas de 1px entre segmentos colineares da mesma cor (RF-095).',
      points: brokenOutlinePoints,
      autoFixable: true,
    });
  }
  if (bandingPoints.length > 0) {
    issues.push({
      id: 'issue-banding',
      type: 'banding',
      label: `Padrões de Banding (${bandingPoints.length})`,
      description: 'Faixas paralelas alinhadas que podem criar efeito de escada artificial (RF-102).',
      points: bandingPoints,
      autoFixable: false,
    });
  }

  return {
    totalIssues: issues.reduce((acc, item) => acc + item.points.length, 0),
    issues,
    opaquePixelCount,
    uniqueColorsUsed,
    redundantColorPairsCount,
  };
}

/**
 * Constrói um PixelBuffer com as correções automáticas propostas para os tipos selecionados,
 * sem alterar o buffer original até confirmação explícita do usuário (RF-096, RF-103).
 */
export function buildProposedCorrectionsBuffer(
  source: PixelBuffer,
  report: PixelArtAnalysisReport,
  selectedTypes: readonly PixelIssueType[] = [
    'isolated_pixel',
    'jaggies_double',
    'broken_outline',
  ]
): { correctedBuffer: PixelBuffer; modifiedCount: number } {
  const out = clonePixelBuffer(source);
  const typeSet = new Set(selectedTypes);
  let modifiedCount = 0;

  for (const issue of report.issues) {
    if (!typeSet.has(issue.type) || !issue.autoFixable) continue;

    if (issue.type === 'isolated_pixel' || issue.type === 'jaggies_double') {
      for (const pt of issue.points) {
        if (setPixel(out, pt.x, pt.y, { r: 0, g: 0, b: 0, a: 0 })) {
          modifiedCount++;
        }
      }
    } else if (issue.type === 'broken_outline') {
      for (const pt of issue.points) {
        const left = getPixel(source, pt.x - 1, pt.y);
        const up = getPixel(source, pt.x, pt.y - 1);
        const fillColor = left.a > 0 ? left : up;
        if (fillColor.a > 0 && setPixel(out, pt.x, pt.y, fillColor)) {
          modifiedCount++;
        }
      }
    }
  }

  return { correctedBuffer: out, modifiedCount };
}

function shiftColorForLighting(base: RGBA, deltaLum: number): RGBA {
  // Aplica hue-shifting sutil de pixel art: luzes puxam levemente para quente (+R/+G), sombras puxam para frio (+B)
  const rShift = deltaLum > 0 ? Math.round(deltaLum * 1.1) : Math.round(deltaLum * 1.15);
  const gShift = Math.round(deltaLum * 1.0);
  const bShift = deltaLum > 0 ? Math.round(deltaLum * 0.8) : Math.round(deltaLum * 0.75);

  return {
    r: Math.max(0, Math.min(255, base.r + rShift)),
    g: Math.max(0, Math.min(255, base.g + gShift)),
    b: Math.max(0, Math.min(255, base.b + bShift)),
    a: base.a,
  };
}

/**
 * Gera sugestões de luz (highlight) e sombra (shadow) nas bordas internas do sprite
 * segundo regras geométricas de vetor de luz 2D, sem criar blur/anti-aliasing (RF-097).
 */
export function generateGeometricShadingSuggestion(
  source: PixelBuffer,
  direction: LightDirection = 'top_left',
  intensity = 38
): { shadedBuffer: PixelBuffer; shadedPixelCount: number } {
  const out = clonePixelBuffer(source);
  const { width, height } = source;
  const light = LIGHT_VECTORS[direction];
  let shadedPixelCount = 0;

  const isOpaque = (x: number, y: number): boolean =>
    isWithinBounds(source, x, y) && getPixel(source, x, y).a > 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const baseColor = getPixel(source, x, y);
      if (baseColor.a === 0) continue;

      // Calcula normal de borda apontando para fora da silhueta/região
      let nx = 0;
      let ny = 0;
      if (!isOpaque(x - 1, y)) nx -= 1;
      if (!isOpaque(x + 1, y)) nx += 1;
      if (!isOpaque(x, y - 1)) ny -= 1;
      if (!isOpaque(x, y + 1)) ny += 1;

      if (nx === 0 && ny === 0) continue;

      const len = Math.hypot(nx, ny);
      const normX = nx / len;
      const normY = ny / len;

      // Produto escalar entre a normal externa e a direção de onde vem a luz
      const dot = normX * light.lx + normY * light.ly;
      if (dot >= 0.35) {
        const highlight = shiftColorForLighting(baseColor, intensity);
        if (setPixel(out, x, y, highlight)) {
          shadedPixelCount++;
        }
      } else if (dot <= -0.35) {
        const shadow = shiftColorForLighting(baseColor, -intensity);
        if (setPixel(out, x, y, shadow)) {
          shadedPixelCount++;
        }
      }
    }
  }

  return { shadedBuffer: out, shadedPixelCount };
}

/**
 * Remapeia as cores de um PixelBuffer para uma paleta alternativa ordenando por luminância
 * perceptual, permitindo visualizar variações de paleta sem destruir o desenho (RF-100).
 */
export function remapBufferToPaletteRamp(
  source: PixelBuffer,
  targetPalette: readonly RGBA[]
): PixelBuffer {
  const out = clonePixelBuffer(source);
  if (targetPalette.length === 0) return out;

  const luminance = (c: RGBA) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  const sortedTarget = [...targetPalette].sort((a, b) => luminance(a) - luminance(b));

  const uniqueSourceMap = new Map<string, RGBA>();
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const px = getPixel(source, x, y);
      if (px.a > 0) {
        uniqueSourceMap.set(`${px.r},${px.g},${px.b}`, px);
      }
    }
  }

  const sortedSource = Array.from(uniqueSourceMap.values()).sort(
    (a, b) => luminance(a) - luminance(b)
  );
  if (sortedSource.length === 0) return out;

  const colorLookup = new Map<string, RGBA>();
  for (let i = 0; i < sortedSource.length; i++) {
    const srcCol = sortedSource[i]!;
    const ratio =
      sortedSource.length === 1 ? 0.5 : i / (sortedSource.length - 1);
    const targetIdx = Math.min(
      sortedTarget.length - 1,
      Math.round(ratio * (sortedTarget.length - 1))
    );
    colorLookup.set(`${srcCol.r},${srcCol.g},${srcCol.b}`, sortedTarget[targetIdx]!);
  }

  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const px = getPixel(source, x, y);
      if (px.a === 0) continue;
      const mapped = colorLookup.get(`${px.r},${px.g},${px.b}`);
      if (mapped) {
        setPixel(out, x, y, { ...mapped, a: px.a });
      }
    }
  }

  return out;
}
