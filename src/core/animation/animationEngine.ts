import {
  compositeFrameLayers,
  getCel,
  type AnimationTagModel,
  type SpriteDocument,
} from '../document/spriteDocument';
import {
  clearPixelBuffer,
  createPixelBuffer,
  getPixelIndex,
  type PixelBuffer,
} from '../raster/pixelBuffer';

export type PlaybackDirection = 'forward' | 'reverse' | 'pingpong';

export interface OnionSkinConfig {
  enabled: boolean;
  prevFrames: number; // 1..5
  nextFrames: number; // 1..5
  baseOpacity: number; // 10..80 (%)
  tintMode: 'tinted' | 'true_color';
  prevTint?: { r: number; g: number; b: number };
  nextTint?: { r: number; g: number; b: number };
}

export const DEFAULT_ONION_SKIN_CONFIG: OnionSkinConfig = {
  enabled: false,
  prevFrames: 1,
  nextFrames: 1,
  baseOpacity: 35,
  tintMode: 'tinted',
};

/**
 * Verifica rapidamente se um Cel possui ao menos um pixel com alpha > 0.
 */
export function hasCelContent(
  doc: SpriteDocument,
  layerId: string,
  frameId: string
): boolean {
  const cel = getCel(doc, layerId, frameId);
  if (!cel) return false;
  const data = cel.buffer.data;
  for (let i = 3; i < data.length; i += 4) {
    if ((data[i] ?? 0) > 0) return true;
  }
  return false;
}

/**
 * Calcula o intervalo válido de índices de frame [minIndex, maxIndex] considerando a tag ativa (se houver).
 */
export function resolvePlaybackRange(
  doc: SpriteDocument,
  activeTagId: string | null
): { startIndex: number; endIndex: number; tag: AnimationTagModel | null } {
  const total = doc.frames.length;
  if (total === 0) {
    return { startIndex: 0, endIndex: 0, tag: null };
  }

  if (activeTagId) {
    const tag = doc.tags.find((t) => t.id === activeTagId) ?? null;
    if (tag) {
      const startIndex = Math.max(0, Math.min(total - 1, tag.fromFrameIndex));
      const endIndex = Math.max(startIndex, Math.min(total - 1, tag.toFrameIndex));
      return { startIndex, endIndex, tag };
    }
  }

  return { startIndex: 0, endIndex: total - 1, tag: null };
}

/**
 * Calcula deterministicamente o próximo índice de frame durante a reprodução (Forward, Reverse ou Ping-Pong),
 * respeitando a tag ativa e a configuração de loop (RF-069, RF-071, RF-074, RF-075).
 */
export function computeNextPlaybackStep(params: {
  currentIndex: number;
  startIndex: number;
  endIndex: number;
  direction: PlaybackDirection;
  loop: boolean;
  pingPongSign: 1 | -1;
}): { nextIndex: number; nextPingPongSign: 1 | -1; shouldStop: boolean } {
  const { currentIndex, startIndex, endIndex, direction, loop, pingPongSign } = params;

  if (startIndex >= endIndex) {
    return { nextIndex: startIndex, nextPingPongSign: 1, shouldStop: !loop };
  }

  if (direction === 'forward') {
    if (currentIndex < startIndex || currentIndex > endIndex) {
      return { nextIndex: startIndex, nextPingPongSign: 1, shouldStop: false };
    }
    if (currentIndex + 1 <= endIndex) {
      return { nextIndex: currentIndex + 1, nextPingPongSign: 1, shouldStop: false };
    }
    if (loop) {
      return { nextIndex: startIndex, nextPingPongSign: 1, shouldStop: false };
    }
    return { nextIndex: endIndex, nextPingPongSign: 1, shouldStop: true };
  }

  if (direction === 'reverse') {
    if (currentIndex < startIndex || currentIndex > endIndex) {
      return { nextIndex: endIndex, nextPingPongSign: -1, shouldStop: false };
    }
    if (currentIndex - 1 >= startIndex) {
      return { nextIndex: currentIndex - 1, nextPingPongSign: -1, shouldStop: false };
    }
    if (loop) {
      return { nextIndex: endIndex, nextPingPongSign: -1, shouldStop: false };
    }
    return { nextIndex: startIndex, nextPingPongSign: -1, shouldStop: true };
  }

  // Modo 'pingpong'
  let sign: 1 | -1 = pingPongSign;
  let candidate = currentIndex + sign;

  if (candidate > endIndex) {
    sign = -1;
    candidate = endIndex - 1;
  } else if (candidate < startIndex) {
    if (!loop) {
      return { nextIndex: startIndex, nextPingPongSign: 1, shouldStop: true };
    }
    sign = 1;
    candidate = startIndex + 1;
  }

  return {
    nextIndex: Math.max(startIndex, Math.min(endIndex, candidate)),
    nextPingPongSign: sign,
    shouldStop: false,
  };
}

function blendOnionFrame(
  dst: PixelBuffer,
  src: PixelBuffer,
  opacityFraction: number,
  tint: { r: number; g: number; b: number } | null
): void {
  if (opacityFraction <= 0) return;
  const width = Math.min(dst.width, src.width);
  const height = Math.min(dst.height, src.height);
  const dstData = dst.data;
  const srcData = src.data;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = getPixelIndex(width, x, y);
      const rawA = srcData[idx + 3] ?? 0;
      if (rawA === 0) continue;

      const srcA = (rawA / 255) * opacityFraction;
      if (srcA <= 0) continue;

      let srcR = srcData[idx] ?? 0;
      let srcG = srcData[idx + 1] ?? 0;
      let srcB = srcData[idx + 2] ?? 0;

      if (tint) {
        // Mescla 55% da cor original com 45% do tint de direção temporal (passado = ciano, futuro = âmbar/verde)
        srcR = Math.round(srcR * 0.55 + tint.r * 0.45);
        srcG = Math.round(srcG * 0.55 + tint.g * 0.45);
        srcB = Math.round(srcB * 0.55 + tint.b * 0.45);
      }

      const dstA = (dstData[idx + 3] ?? 0) / 255;
      const outA = srcA + dstA * (1 - srcA);
      if (outA <= 0) continue;

      const dstR = dstData[idx] ?? 0;
      const dstG = dstData[idx + 1] ?? 0;
      const dstB = dstData[idx + 2] ?? 0;

      dstData[idx] = Math.round((srcR * srcA + dstR * dstA * (1 - srcA)) / outA);
      dstData[idx + 1] = Math.round((srcG * srcA + dstG * dstA * (1 - srcA)) / outA);
      dstData[idx + 2] = Math.round((srcB * srcA + dstB * dstA * (1 - srcA)) / outA);
      dstData[idx + 3] = Math.round(outA * 255);
    }
  }
}

/**
 * Gera o PixelBuffer de Onion Skinning compondo os frames anteriores e posteriores
 * ao `activeFrameId` com decaimento de opacidade e tint opcional (RF-072, RF-073).
 */
export function renderOnionSkinBuffer(
  doc: SpriteDocument,
  activeFrameId: string,
  config: OnionSkinConfig,
  targetBuffer?: PixelBuffer
): PixelBuffer {
  const out =
    targetBuffer && targetBuffer.width === doc.width && targetBuffer.height === doc.height
      ? targetBuffer
      : createPixelBuffer(doc.width, doc.height);

  clearPixelBuffer(out);

  if (!config.enabled || doc.frames.length <= 1) {
    return out;
  }

  const activeIdx = doc.frames.findIndex((f) => f.id === activeFrameId);
  if (activeIdx === -1) return out;

  const tempFrameBuffer = createPixelBuffer(doc.width, doc.height);
  const baseFraction = Math.max(0.05, Math.min(0.9, config.baseOpacity / 100));

  const prevTint =
    config.tintMode === 'tinted' ? (config.prevTint ?? { r: 56, g: 189, b: 248 }) : null; // Passado
  const nextTint =
    config.tintMode === 'tinted' ? (config.nextTint ?? { r: 16, g: 185, b: 129 }) : null; // Futuro

  // Renderiza frames anteriores (do mais distante ao mais próximo)
  const maxPrev = Math.max(0, Math.min(5, Math.round(config.prevFrames)));
  for (let dist = maxPrev; dist >= 1; dist--) {
    const prevIdx = activeIdx - dist;
    if (prevIdx < 0) continue;
    const frame = doc.frames[prevIdx];
    if (!frame) continue;

    compositeFrameLayers(doc, frame.id, tempFrameBuffer);
    const weight = baseFraction / dist;
    blendOnionFrame(out, tempFrameBuffer, weight, prevTint);
  }

  // Renderiza frames posteriores (do mais distante ao mais próximo)
  const maxNext = Math.max(0, Math.min(5, Math.round(config.nextFrames)));
  for (let dist = maxNext; dist >= 1; dist--) {
    const nextIdx = activeIdx + dist;
    if (nextIdx >= doc.frames.length) continue;
    const frame = doc.frames[nextIdx];
    if (!frame) continue;

    compositeFrameLayers(doc, frame.id, tempFrameBuffer);
    const weight = baseFraction / dist;
    blendOnionFrame(out, tempFrameBuffer, weight, nextTint);
  }

  return out;
}
