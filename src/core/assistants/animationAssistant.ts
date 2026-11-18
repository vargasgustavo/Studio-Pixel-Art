import { rgbaEquals } from '../palettes/defaultPalettes';
import {
  clearPixelBuffer,
  clonePixelBuffer,
  createPixelBuffer,
  getPixel,
  isWithinBounds,
  setPixel,
  type DirtyRect,
  type PixelBuffer,
} from '../raster/pixelBuffer';
import { translateBufferRegion } from '../raster/transforms';
import type { Point2D } from '../types';

export type AnimationTemplateId =
  | 'idle'
  | 'breathe'
  | 'walk'
  | 'run'
  | 'jump'
  | 'float'
  | 'hit'
  | 'attack';

export interface AnimationTemplateDefinition {
  id: AnimationTemplateId;
  name: string;
  description: string;
  frameCount: number;
  defaultDurationMs: number;
  requiresSegmentedBody: boolean;
}

export const ANIMATION_TEMPLATES: readonly AnimationTemplateDefinition[] = [
  {
    id: 'idle',
    name: 'Idle (Repouso Vivo)',
    description: 'Oscilação suave da cabeça e tronco mantendo os pés ancorados no chão.',
    frameCount: 4,
    defaultDurationMs: 140,
    requiresSegmentedBody: true,
  },
  {
    id: 'breathe',
    name: 'Respirar (Breathe)',
    description: 'Ciclo sutil de inspiração e expiração do tronco com base fixa.',
    frameCount: 4,
    defaultDurationMs: 180,
    requiresSegmentedBody: true,
  },
  {
    id: 'walk',
    name: 'Caminhar (Walk Cycle 4f)',
    description: 'Ciclo clássico de 4 poses: contato, passagem, contato oposto e retorno.',
    frameCount: 4,
    defaultDurationMs: 110,
    requiresSegmentedBody: true,
  },
  {
    id: 'run',
    name: 'Correr (Run Cycle 4f)',
    description: 'Passada ampla com impulso horizontal e cadência rápida.',
    frameCount: 4,
    defaultDurationMs: 80,
    requiresSegmentedBody: true,
  },
  {
    id: 'jump',
    name: 'Pular (Jump & Land)',
    description: 'Antecipação, impulso ascendente, ápice aéreo e aterrissagem.',
    frameCount: 4,
    defaultDurationMs: 100,
    requiresSegmentedBody: true,
  },
  {
    id: 'float',
    name: 'Flutuar / Oscilar',
    description: 'Movimento vertical periódico pixel-safe para itens, fantasmas ou magias.',
    frameCount: 4,
    defaultDurationMs: 130,
    requiresSegmentedBody: false,
  },
  {
    id: 'hit',
    name: 'Receber Dano (Hit Stagger)',
    description: 'Recuo horizontal rápido de impacto e retorno à posição base.',
    frameCount: 3,
    defaultDurationMs: 75,
    requiresSegmentedBody: false,
  },
  {
    id: 'attack',
    name: 'Atacar (Strike)',
    description: 'Antecipação traseira, avanço rápido do tronco/arma e recuperação.',
    frameCount: 4,
    defaultDurationMs: 85,
    requiresSegmentedBody: true,
  },
] as const;

export interface FrameStabilityMetrics {
  frameId: string;
  frameIndex: number;
  opaqueCount: number;
  boundingBox: DirtyRect | null;
  centerOfMass: Point2D | null;
  groundLineY: number | null;
  uniqueColorCount: number;
}

export interface StabilityAnomaly {
  frameIndex: number;
  type: 'foot_jitter' | 'volume_variation' | 'abrupt_jump' | 'empty_frame';
  description: string;
  suggestedDy: number;
}

export interface AnimationStabilityReport {
  metricsPerFrame: FrameStabilityMetrics[];
  anomalies: StabilityAnomaly[];
  referenceGroundY: number | null;
  isConsistent: boolean;
}

export interface PartTransformPose {
  headOffset: Point2D;
  torsoOffset: Point2D;
  leftLegOffset: Point2D;
  rightLegOffset: Point2D;
}

/**
 * Calcula métricas geométricas (bounding box, centro de massa, linha do chão e volume) de um buffer (RF-123).
 */
export function computeBufferGeometryMetrics(
  buffer: PixelBuffer,
  frameId = 'frame-0',
  frameIndex = 0
): FrameStabilityMetrics {
  let opaqueCount = 0;
  let sumX = 0;
  let sumY = 0;
  let minX = buffer.width;
  let maxX = -1;
  let minY = buffer.height;
  let maxY = -1;
  const colors = new Set<string>();

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const px = getPixel(buffer, x, y);
      if (px.a > 0) {
        opaqueCount++;
        sumX += x;
        sumY += y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        colors.add(`${px.r},${px.g},${px.b},${px.a}`);
      }
    }
  }

  if (opaqueCount === 0) {
    return {
      frameId,
      frameIndex,
      opaqueCount: 0,
      boundingBox: null,
      centerOfMass: null,
      groundLineY: null,
      uniqueColorCount: 0,
    };
  }

  return {
    frameId,
    frameIndex,
    opaqueCount,
    boundingBox: {
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    },
    centerOfMass: {
      x: Number((sumX / opaqueCount).toFixed(2)),
      y: Number((sumY / opaqueCount).toFixed(2)),
    },
    groundLineY: maxY,
    uniqueColorCount: colors.size,
  };
}

/**
 * Valida se o buffer de origem possui conteúdo compatível para aplicar um template de animação.
 */
export function validateSpriteForAnimationTemplate(
  source: PixelBuffer,
  templateId: AnimationTemplateId
): { applicable: boolean; reason?: string } {
  const metrics = computeBufferGeometryMetrics(source);
  if (metrics.opaqueCount === 0 || !metrics.boundingBox) {
    return {
      applicable: false,
      reason: 'O quadro atual está vazio (nenhum pixel opaco encontrado para animar).',
    };
  }

  const template = ANIMATION_TEMPLATES.find((t) => t.id === templateId);
  if (template?.requiresSegmentedBody && metrics.boundingBox.height < 4) {
    return {
      applicable: false,
      reason: `O sprite (${metrics.boundingBox.width}×${metrics.boundingBox.height}px) é pequeno demais para segmentação articulada (mínimo 4px de altura).`,
    };
  }

  return { applicable: true };
}

/**
 * Aplica uma pose discreta por regiões anatômicas (Cabeça, Tronco, Perna Esquerda, Perna Direita)
 * com ancoragem inteira de pixels e ZERO blur/interpolação (RF-116, RF-117, RF-118).
 */
export function applySegmentedPoseToBuffer(
  source: PixelBuffer,
  pose: PartTransformPose
): PixelBuffer {
  const metrics = computeBufferGeometryMetrics(source);
  if (!metrics.boundingBox) {
    return clonePixelBuffer(source);
  }

  const bbox = metrics.boundingBox;
  const out = createPixelBuffer(source.width, source.height);

  // Divide a caixa delimitadora em 3 faixas verticais:
  // Cabeça: 0% a 32% da altura do personagem
  // Tronco/Braços: 32% a 70% da altura do personagem
  // Pernas (Esquerda / Direita divididas pelo centro X): 70% a 100%
  const headBottomY = bbox.y + Math.floor(bbox.height * 0.32);
  const torsoBottomY = bbox.y + Math.floor(bbox.height * 0.7);
  const midX = bbox.x + Math.floor(bbox.width / 2);

  const copyRegionWithOffset = (
    xMin: number,
    xMax: number,
    yMin: number,
    yMax: number,
    offset: Point2D
  ) => {
    const dx = Math.round(offset.x);
    const dy = Math.round(offset.y);
    for (let y = yMin; y <= yMax; y++) {
      for (let x = xMin; x <= xMax; x++) {
        const px = getPixel(source, x, y);
        if (px.a === 0) continue;
        const dstX = x + dx;
        const dstY = y + dy;
        if (isWithinBounds(out, dstX, dstY)) {
          setPixel(out, dstX, dstY, px);
        }
      }
    }
  };

  // 1. Pernas primeiro (base)
  copyRegionWithOffset(
    bbox.x,
    midX - 1,
    torsoBottomY + 1,
    bbox.y + bbox.height - 1,
    pose.leftLegOffset
  );
  copyRegionWithOffset(
    midX,
    bbox.x + bbox.width - 1,
    torsoBottomY + 1,
    bbox.y + bbox.height - 1,
    pose.rightLegOffset
  );

  // 2. Tronco sobreposto
  copyRegionWithOffset(
    bbox.x,
    bbox.x + bbox.width - 1,
    headBottomY + 1,
    torsoBottomY,
    pose.torsoOffset
  );

  // 3. Cabeça no topo
  copyRegionWithOffset(
    bbox.x,
    bbox.x + bbox.width - 1,
    bbox.y,
    headBottomY,
    pose.headOffset
  );

  return out;
}

/**
 * Gera os frames candidatos de um ciclo de animação determinístico a partir de um sprite estático (RF-115, RF-116).
 */
export function generateAnimationCycleFrames(
  source: PixelBuffer,
  templateId: AnimationTemplateId,
  amplitude = 1
): {
  applicable: boolean;
  reason?: string;
  frames: { buffer: PixelBuffer; durationMs: number }[];
} {
  const check = validateSpriteForAnimationTemplate(source, templateId);
  if (!check.applicable) {
    return { applicable: false, reason: check.reason, frames: [] };
  }

  const amp = Math.max(1, Math.min(4, Math.round(amplitude)));
  const template =
    ANIMATION_TEMPLATES.find((t) => t.id === templateId) ?? ANIMATION_TEMPLATES[0]!;
  const dur = template.defaultDurationMs;

  if (templateId === 'float') {
    const offsets = [0, -amp, -amp * 2, -amp];
    const frames = offsets.map((dy) => {
      const fBuf = clonePixelBuffer(source);
      translateBufferRegion(fBuf, 0, dy);
      return { buffer: fBuf, durationMs: dur };
    });
    return { applicable: true, frames };
  }

  if (templateId === 'hit') {
    const offsets = [
      { dx: -amp * 2, dy: 0 },
      { dx: -amp, dy: -1 },
      { dx: 0, dy: 0 },
    ];
    const frames = offsets.map(({ dx, dy }) => {
      const fBuf = clonePixelBuffer(source);
      translateBufferRegion(fBuf, dx, dy);
      return { buffer: fBuf, durationMs: dur };
    });
    return { applicable: true, frames };
  }

  let poses: PartTransformPose[];

  switch (templateId) {
    case 'idle':
      poses = [
        {
          headOffset: { x: 0, y: 0 },
          torsoOffset: { x: 0, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
        {
          headOffset: { x: 0, y: amp },
          torsoOffset: { x: 0, y: amp },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
        {
          headOffset: { x: 0, y: amp },
          torsoOffset: { x: 0, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
        {
          headOffset: { x: 0, y: 0 },
          torsoOffset: { x: 0, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
      ];
      break;

    case 'breathe':
      poses = [
        {
          headOffset: { x: 0, y: 0 },
          torsoOffset: { x: 0, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
        {
          headOffset: { x: 0, y: -amp },
          torsoOffset: { x: 0, y: -amp },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
        {
          headOffset: { x: 0, y: -amp },
          torsoOffset: { x: 0, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
        {
          headOffset: { x: 0, y: 0 },
          torsoOffset: { x: 0, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
      ];
      break;

    case 'walk':
      poses = [
        // Frame 1: Contato (perna esquerda à frente, direita atrás)
        {
          headOffset: { x: 0, y: 0 },
          torsoOffset: { x: 0, y: 0 },
          leftLegOffset: { x: -amp, y: 0 },
          rightLegOffset: { x: amp, y: 0 },
        },
        // Frame 2: Passagem alta (tronco sobe 1px, perna recolhe)
        {
          headOffset: { x: 0, y: -amp },
          torsoOffset: { x: 0, y: -amp },
          leftLegOffset: { x: 0, y: -amp },
          rightLegOffset: { x: 0, y: 0 },
        },
        // Frame 3: Contato oposto
        {
          headOffset: { x: 0, y: 0 },
          torsoOffset: { x: 0, y: 0 },
          leftLegOffset: { x: amp, y: 0 },
          rightLegOffset: { x: -amp, y: 0 },
        },
        // Frame 4: Passagem retorno
        {
          headOffset: { x: 0, y: -amp },
          torsoOffset: { x: 0, y: -amp },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: -amp },
        },
      ];
      break;

    case 'run':
      poses = [
        {
          headOffset: { x: amp, y: 0 },
          torsoOffset: { x: amp, y: 0 },
          leftLegOffset: { x: -amp * 2, y: -amp },
          rightLegOffset: { x: amp * 2, y: 0 },
        },
        {
          headOffset: { x: amp, y: -amp },
          torsoOffset: { x: amp, y: -amp },
          leftLegOffset: { x: 0, y: -amp },
          rightLegOffset: { x: 0, y: -amp },
        },
        {
          headOffset: { x: amp, y: 0 },
          torsoOffset: { x: amp, y: 0 },
          leftLegOffset: { x: amp * 2, y: 0 },
          rightLegOffset: { x: -amp * 2, y: -amp },
        },
        {
          headOffset: { x: amp, y: -amp },
          torsoOffset: { x: amp, y: -amp },
          leftLegOffset: { x: 0, y: -amp },
          rightLegOffset: { x: 0, y: -amp },
        },
      ];
      break;

    case 'jump':
      poses = [
        // 1. Antecipação (agacha)
        {
          headOffset: { x: 0, y: amp },
          torsoOffset: { x: 0, y: amp },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
        // 2. Impulso
        {
          headOffset: { x: 0, y: -amp * 2 },
          torsoOffset: { x: 0, y: -amp * 2 },
          leftLegOffset: { x: 0, y: -amp },
          rightLegOffset: { x: 0, y: -amp },
        },
        // 3. Ápice aéreo
        {
          headOffset: { x: 0, y: -amp * 3 },
          torsoOffset: { x: 0, y: -amp * 3 },
          leftLegOffset: { x: -amp, y: -amp * 2 },
          rightLegOffset: { x: amp, y: -amp * 2 },
        },
        // 4. Aterrissagem
        {
          headOffset: { x: 0, y: 0 },
          torsoOffset: { x: 0, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
      ];
      break;

    case 'attack':
    default:
      poses = [
        {
          headOffset: { x: -amp, y: 0 },
          torsoOffset: { x: -amp, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
        {
          headOffset: { x: amp * 2, y: 0 },
          torsoOffset: { x: amp * 2, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: amp, y: 0 },
        },
        {
          headOffset: { x: amp, y: 0 },
          torsoOffset: { x: amp, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
        {
          headOffset: { x: 0, y: 0 },
          torsoOffset: { x: 0, y: 0 },
          leftLegOffset: { x: 0, y: 0 },
          rightLegOffset: { x: 0, y: 0 },
        },
      ];
      break;
  }

  const frames = poses.map((pose) => ({
    buffer: applySegmentedPoseToBuffer(source, pose),
    durationMs: dur,
  }));

  return { applicable: true, frames };
}

/**
 * Gera um quadro intermediário (in-between) discreto entre `frameA` e `frameB`
 * por interpolação inteira de centro de massa com pixel snapping e ZERO blur (RF-120).
 */
export function generateDiscreteInBetweenBuffer(
  frameA: PixelBuffer,
  frameB: PixelBuffer,
  t = 0.5
): PixelBuffer {
  const mA = computeBufferGeometryMetrics(frameA);
  const mB = computeBufferGeometryMetrics(frameB);

  const out = clonePixelBuffer(frameA);
  if (!mA.centerOfMass || !mB.centerOfMass) {
    return out;
  }

  const clampedT = Math.max(0, Math.min(1, t));
  const dx = Math.round((mB.centerOfMass.x - mA.centerOfMass.x) * clampedT);
  const dy = Math.round((mB.centerOfMass.y - mA.centerOfMass.y) * clampedT);

  if (dx !== 0 || dy !== 0) {
    translateBufferRegion(out, dx, dy);
  }

  return out;
}

/**
 * Analisa a estabilidade geométrica e temporal ao longo de uma sequência de frames (RF-123, RF-124, RF-128).
 */
export function analyzeAnimationStability(
  frames: readonly { id: string; buffer: PixelBuffer }[]
): AnimationStabilityReport {
  const metricsPerFrame = frames.map((f, index) =>
    computeBufferGeometryMetrics(f.buffer, f.id, index)
  );

  const anomalies: StabilityAnomaly[] = [];
  const firstNonEmpty = metricsPerFrame.find((m) => m.opaqueCount > 0) ?? null;
  const referenceGroundY = firstNonEmpty?.groundLineY ?? null;
  const referenceVolume = firstNonEmpty?.opaqueCount ?? 0;

  for (let i = 0; i < metricsPerFrame.length; i++) {
    const curr = metricsPerFrame[i]!;
    if (curr.opaqueCount === 0) {
      anomalies.push({
        frameIndex: i,
        type: 'empty_frame',
        description: `Frame #${i + 1} está vazio em relação ao restante do ciclo.`,
        suggestedDy: 0,
      });
      continue;
    }

    if (referenceGroundY !== null && curr.groundLineY !== null) {
      const groundDelta = referenceGroundY - curr.groundLineY;
      if (Math.abs(groundDelta) >= 1) {
        anomalies.push({
          frameIndex: i,
          type: 'foot_jitter',
          description: `Frame #${i + 1} apresenta desvio vertical na base dos pés (${groundDelta > 0 ? '+' : ''}${groundDelta}px).`,
          suggestedDy: groundDelta,
        });
      }
    }

    if (referenceVolume > 0) {
      const volRatio = Math.abs(curr.opaqueCount - referenceVolume) / referenceVolume;
      if (volRatio > 0.3) {
        anomalies.push({
          frameIndex: i,
          type: 'volume_variation',
          description: `Frame #${i + 1} varia ${(volRatio * 100).toFixed(0)}% em volume de pixels opacos.`,
          suggestedDy: 0,
        });
      }
    }

    if (i > 0) {
      const prev = metricsPerFrame[i - 1]!;
      if (prev.centerOfMass && curr.centerOfMass) {
        const jumpDist = Math.hypot(
          curr.centerOfMass.x - prev.centerOfMass.x,
          curr.centerOfMass.y - prev.centerOfMass.y
        );
        if (jumpDist > frames[i]!.buffer.width * 0.35) {
          anomalies.push({
            frameIndex: i,
            type: 'abrupt_jump',
            description: `Salto brusco de centro de massa (${jumpDist.toFixed(1)}px) entre Frame #${i} e #${i + 1}.`,
            suggestedDy: 0,
          });
        }
      }
    }
  }

  return {
    metricsPerFrame,
    anomalies,
    referenceGroundY,
    isConsistent: anomalies.length === 0,
  };
}

/**
 * Constrói um mapa visual de diferenças (`Diff View`) entre dois frames adjacentes (RF-126):
 * - Verde Esmeralda: pixel adicionado em `currentBuffer`
 * - Vermelho Coral: pixel removido (existia em `previousBuffer`)
 * - Âmbar: pixel mudou de cor
 * - Cinza translúcido: pixel permaneceu idêntico
 */
export function buildFrameDiffBuffer(
  previousBuffer: PixelBuffer,
  currentBuffer: PixelBuffer
): { diffBuffer: PixelBuffer; changedPixelsCount: number } {
  const width = Math.min(previousBuffer.width, currentBuffer.width);
  const height = Math.min(previousBuffer.height, currentBuffer.height);
  const diffBuffer = createPixelBuffer(width, height);
  clearPixelBuffer(diffBuffer);

  let changedPixelsCount = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const prevPx = getPixel(previousBuffer, x, y);
      const currPx = getPixel(currentBuffer, x, y);

      if (prevPx.a === 0 && currPx.a === 0) {
        continue;
      }

      if (prevPx.a === 0 && currPx.a > 0) {
        // Adicionado no frame atual -> Verde Esmeralda
        setPixel(diffBuffer, x, y, { r: 16, g: 185, b: 129, a: 220 });
        changedPixelsCount++;
      } else if (prevPx.a > 0 && currPx.a === 0) {
        // Removido no frame atual -> Vermelho Coral
        setPixel(diffBuffer, x, y, { r: 239, g: 68, b: 68, a: 200 });
        changedPixelsCount++;
      } else if (!rgbaEquals(prevPx, currPx)) {
        // Cor alterada -> Âmbar
        setPixel(diffBuffer, x, y, { r: 245, g: 158, b: 11, a: 220 });
        changedPixelsCount++;
      } else {
        // Inalterado -> Contexto neutro discreto
        setPixel(diffBuffer, x, y, { r: 148, g: 163, b: 184, a: 75 });
      }
    }
  }

  return { diffBuffer, changedPixelsCount };
}
