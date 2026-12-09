import {
  clearPixelBuffer,
  clonePixelBuffer,
  createPixelBuffer,
  getPixelIndex,
  isWithinBounds,
  type PixelBuffer,
} from '../raster/pixelBuffer';
import type { ColorMode, FrameSummary, LayerSummary } from '../types';

export type BlendMode = LayerSummary['blendMode'];

export interface CelModel {
  id: string;
  layerId: string;
  frameId: string;
  offsetX: number;
  offsetY: number;
  buffer: PixelBuffer;
}

export interface AnimationTagModel {
  id: string;
  name: string;
  fromFrameIndex: number;
  toFrameIndex: number;
  direction: 'forward' | 'reverse' | 'pingpong';
}

export interface SpriteDocument {
  id: string;
  name: string;
  width: number;
  height: number;
  colorMode: ColorMode;
  activePaletteId: string;
  layers: LayerSummary[]; // layers[0] = camada do topo; layers[layers.length - 1] = camada da base
  frames: FrameSummary[];
  cels: Record<string, CelModel>; // chave: `${layerId}::${frameId}`
  tags: AnimationTagModel[];
}

export interface SpriteDocumentSnapshot {
  width: number;
  height: number;
  activePaletteId: string;
  layers: LayerSummary[];
  frames: FrameSummary[];
  cels: Record<string, CelModel>;
  tags: AnimationTagModel[];
  activeLayerId: string;
  activeFrameId: string;
}

export function makeCelKey(layerId: string, frameId: string): string {
  return `${layerId}::${frameId}`;
}

export function getCel(
  doc: SpriteDocument,
  layerId: string,
  frameId: string
): CelModel | undefined {
  return doc.cels[makeCelKey(layerId, frameId)];
}

export function getOrCreateCel(
  doc: SpriteDocument,
  layerId: string,
  frameId: string
): CelModel {
  const key = makeCelKey(layerId, frameId);
  const existing = doc.cels[key];
  if (existing) {
    return existing;
  }

  const created: CelModel = {
    id: `cel-${layerId}-${frameId}`,
    layerId,
    frameId,
    offsetX: 0,
    offsetY: 0,
    buffer: createPixelBuffer(doc.width, doc.height),
  };
  doc.cels[key] = created;
  return created;
}

/**
 * Remove entradas órfãs de `doc.cels` cujos `layerId` ou `frameId` não pertencem mais ao documento.
 */
export function pruneOrphanCels(doc: SpriteDocument): void {
  const validLayerIds = new Set(doc.layers.map((l) => l.id));
  const validFrameIds = new Set(doc.frames.map((f) => f.id));
  for (const [key, cel] of Object.entries(doc.cels)) {
    if (!validLayerIds.has(cel.layerId) || !validFrameIds.has(cel.frameId)) {
      delete doc.cels[key];
    }
  }
}

/**
 * Mantém os índices de `doc.tags` válidos dentro do intervalo `[0, doc.frames.length - 1]`.
 */
export function clampTagsToFrameCount(doc: SpriteDocument): void {
  const maxIdx = Math.max(0, doc.frames.length - 1);
  doc.tags = doc.tags.map((t) => {
    const from = Math.max(0, Math.min(maxIdx, t.fromFrameIndex));
    const to = Math.max(from, Math.min(maxIdx, t.toFrameIndex));
    return { ...t, fromFrameIndex: from, toFrameIndex: to };
  });
}

export function createSpriteDocument(params: {
  id?: string;
  name: string;
  width: number;
  height: number;
  paletteId: string;
  initialLayers?: LayerSummary[];
  initialFrames?: FrameSummary[];
}): SpriteDocument {
  const layers: LayerSummary[] =
    params.initialLayers && params.initialLayers.length > 0
      ? params.initialLayers.map((l) => ({ ...l }))
      : [
          {
            id: 'layer-1',
            name: 'Camada 1',
            visible: true,
            locked: false,
            opacity: 100,
            blendMode: 'normal',
          },
        ];

  const frames: FrameSummary[] =
    params.initialFrames && params.initialFrames.length > 0
      ? params.initialFrames.map((f, index) => ({ ...f, index }))
      : [{ id: 'frame-1', index: 0, durationMs: 100 }];

  const doc: SpriteDocument = {
    id: params.id ?? `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: params.name,
    width: params.width,
    height: params.height,
    colorMode: 'rgba',
    activePaletteId: params.paletteId,
    layers,
    frames,
    cels: {},
    tags: [],
  };

  for (const layer of layers) {
    for (const frame of frames) {
      getOrCreateCel(doc, layer.id, frame.id);
    }
  }

  return doc;
}

export function captureDocumentSnapshot(
  doc: SpriteDocument,
  activeLayerId: string,
  activeFrameId: string
): SpriteDocumentSnapshot {
  pruneOrphanCels(doc);
  const clonedCels: Record<string, CelModel> = {};
  for (const [key, cel] of Object.entries(doc.cels)) {
    clonedCels[key] = {
      ...cel,
      buffer: clonePixelBuffer(cel.buffer),
    };
  }

  return {
    width: doc.width,
    height: doc.height,
    activePaletteId: doc.activePaletteId,
    layers: doc.layers.map((l) => ({ ...l })),
    frames: doc.frames.map((f) => ({ ...f })),
    cels: clonedCels,
    tags: doc.tags.map((t) => ({ ...t })),
    activeLayerId,
    activeFrameId,
  };
}

export function restoreDocumentSnapshot(
  doc: SpriteDocument,
  snapshot: SpriteDocumentSnapshot
): { activeLayerId: string; activeFrameId: string } {
  doc.width = snapshot.width;
  doc.height = snapshot.height;
  doc.activePaletteId = snapshot.activePaletteId ?? doc.activePaletteId;
  doc.layers = snapshot.layers.map((l) => ({ ...l }));
  doc.frames = snapshot.frames.map((f) => ({ ...f }));
  doc.tags = (snapshot.tags ?? []).map((t) => ({ ...t }));
  const restoredCels: Record<string, CelModel> = {};
  for (const [key, cel] of Object.entries(snapshot.cels)) {
    restoredCels[key] = {
      ...cel,
      buffer: clonePixelBuffer(cel.buffer),
    };
  }
  doc.cels = restoredCels;
  clampTagsToFrameCount(doc);
  return {
    activeLayerId: snapshot.activeLayerId,
    activeFrameId: snapshot.activeFrameId,
  };
}

/**
 * Redimensiona/expande o canvas do documento (ex.: 50x50 -> 75x75) preservando os pixels
 * existentes em todas as camadas e frames segundo a âncora ('top-left' ou 'center').
 */
export function resizeSpriteDocument(
  doc: SpriteDocument,
  newWidth: number,
  newHeight: number,
  anchor: 'top-left' | 'center' = 'top-left'
): void {
  const targetW = Math.max(1, Math.min(2048, Math.round(newWidth)));
  const targetH = Math.max(1, Math.min(2048, Math.round(newHeight)));
  const oldW = doc.width;
  const oldH = doc.height;

  const offsetX = anchor === 'center' ? Math.floor((targetW - oldW) / 2) : 0;
  const offsetY = anchor === 'center' ? Math.floor((targetH - oldH) / 2) : 0;

  doc.width = targetW;
  doc.height = targetH;
  pruneOrphanCels(doc);

  for (const layer of doc.layers) {
    for (const frame of doc.frames) {
      const cel = getOrCreateCel(doc, layer.id, frame.id);
      const oldBuf = cel.buffer;
      const nextBuf = createPixelBuffer(targetW, targetH);

      for (let sy = 0; sy < oldBuf.height; sy++) {
        const dy = sy + offsetY;
        if (dy < 0 || dy >= targetH) continue;
        for (let sx = 0; sx < oldBuf.width; sx++) {
          const dx = sx + offsetX;
          if (dx < 0 || dx >= targetW) continue;
          const sIdx = getPixelIndex(oldBuf.width, sx, sy);
          const dIdx = getPixelIndex(targetW, dx, dy);
          nextBuf.data[dIdx] = oldBuf.data[sIdx] ?? 0;
          nextBuf.data[dIdx + 1] = oldBuf.data[sIdx + 1] ?? 0;
          nextBuf.data[dIdx + 2] = oldBuf.data[sIdx + 2] ?? 0;
          nextBuf.data[dIdx + 3] = oldBuf.data[sIdx + 3] ?? 0;
        }
      }

      cel.buffer = nextBuf;
    }
  }
}

/**
 * Rotaciona o documento inteiro em 90° ('cw' ou 'ccw'), trocando `width` <-> `height`
 * quando não quadrado para preservar 100% dos pixels de todas as camadas e frames sem corte.
 */
export function rotateSpriteDocument90(
  doc: SpriteDocument,
  direction: 'cw' | 'ccw'
): void {
  const oldW = doc.width;
  const oldH = doc.height;
  const nextW = oldH;
  const nextH = oldW;

  doc.width = nextW;
  doc.height = nextH;
  pruneOrphanCels(doc);

  for (const layer of doc.layers) {
    for (const frame of doc.frames) {
      const cel = getOrCreateCel(doc, layer.id, frame.id);
      const src = cel.buffer;
      const dst = createPixelBuffer(nextW, nextH);

      for (let sy = 0; sy < oldH; sy++) {
        for (let sx = 0; sx < oldW; sx++) {
          const dx = direction === 'cw' ? oldH - 1 - sy : sy;
          const dy = direction === 'cw' ? sx : oldW - 1 - sx;
          const sIdx = getPixelIndex(oldW, sx, sy);
          const dIdx = getPixelIndex(nextW, dx, dy);
          dst.data[dIdx] = src.data[sIdx] ?? 0;
          dst.data[dIdx + 1] = src.data[sIdx + 1] ?? 0;
          dst.data[dIdx + 2] = src.data[sIdx + 2] ?? 0;
          dst.data[dIdx + 3] = src.data[sIdx + 3] ?? 0;
        }
      }
      cel.buffer = dst;
    }
  }
}

function applyChannelBlend(dstC: number, srcC: number, mode: BlendMode): number {
  switch (mode) {
    case 'multiply':
      return Math.round((dstC * srcC) / 255);
    case 'add':
      return Math.min(255, dstC + srcC);
    case 'overlay':
      return dstC < 128
        ? Math.round((2 * dstC * srcC) / 255)
        : Math.round(255 - (2 * (255 - dstC) * (255 - srcC)) / 255);
    case 'normal':
    default:
      return srcC;
  }
}

/**
 * Aplica composição alpha Porter-Duff de um buffer origem sobre um buffer destino,
 * suportando modos de mesclagem (`normal`, `multiply`, `add`, `overlay`), opacidade (0..100)
 * e deslocamento do Cel (`offsetX`, `offsetY`).
 */
export function blendBufferSourceOver(
  dst: PixelBuffer,
  src: PixelBuffer,
  layerOpacityPercent = 100,
  blendMode: BlendMode = 'normal',
  offsetX = 0,
  offsetY = 0,
  clipMask?: PixelBuffer | null
): void {
  if (layerOpacityPercent <= 0) return;
  const opacityFactor = Math.max(0, Math.min(100, layerOpacityPercent)) / 100;
  const dstData = dst.data;
  const srcData = src.data;
  const ox = Math.round(offsetX);
  const oy = Math.round(offsetY);

  for (let sy = 0; sy < src.height; sy++) {
    const dy = sy + oy;
    if (dy < 0 || dy >= dst.height) continue;

    for (let sx = 0; sx < src.width; sx++) {
      const dx = sx + ox;
      if (dx < 0 || dx >= dst.width) continue;

      if (clipMask && isWithinBounds(clipMask, dx, dy)) {
        const mIdx = getPixelIndex(clipMask.width, dx, dy);
        if ((clipMask.data[mIdx + 3] ?? 0) === 0) continue;
      }

      const sIdx = getPixelIndex(src.width, sx, sy);
      const rawSrcA = srcData[sIdx + 3] ?? 0;
      if (rawSrcA === 0) continue;

      const srcA = (rawSrcA / 255) * opacityFactor;
      if (srcA <= 0) continue;

      const dIdx = getPixelIndex(dst.width, dx, dy);
      const dstA = (dstData[dIdx + 3] ?? 0) / 255;

      const srcR = srcData[sIdx] ?? 0;
      const srcG = srcData[sIdx + 1] ?? 0;
      const srcB = srcData[sIdx + 2] ?? 0;

      if (dstA === 0) {
        dstData[dIdx] = srcR;
        dstData[dIdx + 1] = srcG;
        dstData[dIdx + 2] = srcB;
        dstData[dIdx + 3] = Math.round(srcA * 255);
        continue;
      }

      const dstR = dstData[dIdx] ?? 0;
      const dstG = dstData[dIdx + 1] ?? 0;
      const dstB = dstData[dIdx + 2] ?? 0;

      const blendedR =
        blendMode === 'normal' ? srcR : applyChannelBlend(dstR, srcR, blendMode);
      const blendedG =
        blendMode === 'normal' ? srcG : applyChannelBlend(dstG, srcG, blendMode);
      const blendedB =
        blendMode === 'normal' ? srcB : applyChannelBlend(dstB, srcB, blendMode);

      // Composição W3C Compositing & Blending Level 1 sobre fundo parcialmente transparente:
      // Cs' = (1 - dstA) * src + dstA * Blend(dst, src)
      const effSrcR = blendMode === 'normal' ? srcR : (1 - dstA) * srcR + dstA * blendedR;
      const effSrcG = blendMode === 'normal' ? srcG : (1 - dstA) * srcG + dstA * blendedG;
      const effSrcB = blendMode === 'normal' ? srcB : (1 - dstA) * srcB + dstA * blendedB;

      if (srcA >= 0.999 && blendMode === 'normal') {
        dstData[dIdx] = srcR;
        dstData[dIdx + 1] = srcG;
        dstData[dIdx + 2] = srcB;
        dstData[dIdx + 3] = 255;
        continue;
      }

      const outA = srcA + dstA * (1 - srcA);
      if (outA <= 0) {
        dstData[dIdx] = 0;
        dstData[dIdx + 1] = 0;
        dstData[dIdx + 2] = 0;
        dstData[dIdx + 3] = 0;
        continue;
      }

      dstData[dIdx] = Math.round((effSrcR * srcA + dstR * dstA * (1 - srcA)) / outA);
      dstData[dIdx + 1] = Math.round((effSrcG * srcA + dstG * dstA * (1 - srcA)) / outA);
      dstData[dIdx + 2] = Math.round((effSrcB * srcB + dstB * dstA * (1 - srcA)) / outA);
      dstData[dIdx + 3] = Math.round(outA * 255);
    }
  }
}

/**
 * Compõe todas as camadas visíveis de um frame específico de baixo para cima
 * (layers[layers.length - 1] até layers[0]), retornando o PixelBuffer resultante.
 */
export function compositeFrameLayers(
  doc: SpriteDocument,
  frameId: string,
  targetBuffer?: PixelBuffer
): PixelBuffer {
  const out =
    targetBuffer && targetBuffer.width === doc.width && targetBuffer.height === doc.height
      ? targetBuffer
      : createPixelBuffer(doc.width, doc.height);

  clearPixelBuffer(out);

  let lastBaseBuffer: PixelBuffer | null = null;
  let lastBaseVisible = false;

  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const layer = doc.layers[i];
    if (!layer) continue;

    if (!layer.clippingMask) {
      if (!layer.visible || layer.opacity <= 0) {
        lastBaseVisible = false;
        lastBaseBuffer = null;
        continue;
      }
      const cel = getCel(doc, layer.id, frameId);
      lastBaseVisible = true;
      lastBaseBuffer = cel ? cel.buffer : null;
      if (!cel) continue;
      blendBufferSourceOver(
        out,
        cel.buffer,
        layer.opacity,
        layer.blendMode,
        cel.offsetX,
        cel.offsetY
      );
    } else {
      if (!layer.visible || layer.opacity <= 0 || !lastBaseVisible || !lastBaseBuffer) {
        continue;
      }
      const cel = getCel(doc, layer.id, frameId);
      if (!cel) continue;
      blendBufferSourceOver(
        out,
        cel.buffer,
        layer.opacity,
        layer.blendMode,
        cel.offsetX,
        cel.offsetY,
        lastBaseBuffer
      );
    }
  }

  return out;
}
