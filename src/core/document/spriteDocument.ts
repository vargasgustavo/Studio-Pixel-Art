import {
  clearPixelBuffer,
  clonePixelBuffer,
  createPixelBuffer,
  getPixelIndex,
  type PixelBuffer,
} from '../raster/pixelBuffer';
import type { ColorMode, FrameSummary, LayerSummary } from '../types';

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
  layers: LayerSummary[];
  frames: FrameSummary[];
  cels: Record<string, CelModel>;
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
    id: params.id ?? `doc-${Date.now()}`,
    name: params.name,
    width: params.width,
    height: params.height,
    colorMode: 'rgba',
    activePaletteId: params.paletteId,
    layers,
    frames,
    cels: {},
    tags: [{ id: 'tag-idle', name: 'idle', fromFrameIndex: 0, toFrameIndex: 0, direction: 'forward' }],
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
    layers: doc.layers.map((l) => ({ ...l })),
    frames: doc.frames.map((f) => ({ ...f })),
    cels: clonedCels,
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
  doc.layers = snapshot.layers.map((l) => ({ ...l }));
  doc.frames = snapshot.frames.map((f) => ({ ...f }));
  const restoredCels: Record<string, CelModel> = {};
  for (const [key, cel] of Object.entries(snapshot.cels)) {
    restoredCels[key] = {
      ...cel,
      buffer: clonePixelBuffer(cel.buffer),
    };
  }
  doc.cels = restoredCels;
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
 * Aplica composição alpha Porter-Duff (source-over) de um buffer origem sobre um buffer destino,
 * modulada pela opacidade da camada (0..100).
 */
export function blendBufferSourceOver(
  dst: PixelBuffer,
  src: PixelBuffer,
  layerOpacityPercent = 100
): void {
  if (layerOpacityPercent <= 0) return;
  const opacityFactor = Math.max(0, Math.min(100, layerOpacityPercent)) / 100;
  const width = Math.min(dst.width, src.width);
  const height = Math.min(dst.height, src.height);
  const dstData = dst.data;
  const srcData = src.data;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sIdx = getPixelIndex(src.width, x, y);
      const rawSrcA = srcData[sIdx + 3] ?? 0;
      if (rawSrcA === 0) continue;

      const srcA = (rawSrcA / 255) * opacityFactor;
      if (srcA <= 0) continue;

      const dIdx = getPixelIndex(dst.width, x, y);
      const dstA = (dstData[dIdx + 3] ?? 0) / 255;

      const srcR = srcData[sIdx] ?? 0;
      const srcG = srcData[sIdx + 1] ?? 0;
      const srcB = srcData[sIdx + 2] ?? 0;

      if (srcA >= 0.999 || dstA === 0) {
        dstData[dIdx] = srcR;
        dstData[dIdx + 1] = srcG;
        dstData[dIdx + 2] = srcB;
        dstData[dIdx + 3] = Math.round(srcA * 255);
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

      const dstR = dstData[dIdx] ?? 0;
      const dstG = dstData[dIdx + 1] ?? 0;
      const dstB = dstData[dIdx + 2] ?? 0;

      dstData[dIdx] = Math.round((srcR * srcA + dstR * dstA * (1 - srcA)) / outA);
      dstData[dIdx + 1] = Math.round((srcG * srcA + dstG * dstA * (1 - srcA)) / outA);
      dstData[dIdx + 2] = Math.round((srcB * srcA + dstB * dstA * (1 - srcA)) / outA);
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

  // Na lista doc.layers, o índice 0 é o topo e o último índice é a base
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const layer = doc.layers[i];
    if (!layer || !layer.visible || layer.opacity <= 0) continue;

    const cel = getCel(doc, layer.id, frameId);
    if (!cel) continue;

    blendBufferSourceOver(out, cel.buffer, layer.opacity);
  }

  return out;
}
