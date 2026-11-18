import {
  createSpriteDocument,
  getOrCreateCel,
  type AnimationTagModel,
  type SpriteDocument,
} from '../document/spriteDocument';
import {
  getPixel,
  isWithinBounds,
  setPixel,
} from '../raster/pixelBuffer';
import type { FrameSummary, LayerSummary, PalettePreset, RGBA } from '../types';
import { computeAdler32 } from './pngCodec';

export const ASE_FILE_MAGIC = 0xa5e0;
export const ASE_FRAME_MAGIC = 0xf1fa;

export const ASE_CHUNK_OLD_PALETTE_1 = 0x0004;
export const ASE_CHUNK_OLD_PALETTE_2 = 0x0011;
export const ASE_CHUNK_LAYER = 0x2004;
export const ASE_CHUNK_CEL = 0x2005;
export const ASE_CHUNK_CEL_EXTRA = 0x2006;
export const ASE_CHUNK_COLOR_PROFILE = 0x2007;
export const ASE_CHUNK_EXTERNAL_FILES = 0x2008;
export const ASE_CHUNK_TAGS = 0x2018;
export const ASE_CHUNK_PALETTE = 0x2019;
export const ASE_CHUNK_USER_DATA = 0x2020;
export const ASE_CHUNK_SLICE = 0x2022;
export const ASE_CHUNK_TILESET = 0x2023;

export interface AsepriteImportResult {
  document: SpriteDocument;
  palette: PalettePreset | null;
  warnings: string[];
  unsupportedFeatures: string[];
}

function readU8(bytes: Uint8Array, offset: number): number {
  return bytes[offset] ?? 0;
}

function readU16LE(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8)) >>> 0;
}

function readI16LE(bytes: Uint8Array, offset: number): number {
  const val = readU16LE(bytes, offset);
  return val >= 0x8000 ? val - 0x10000 : val;
}

function readU32LE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) |
      ((bytes[offset + 1] ?? 0) << 8) |
      ((bytes[offset + 2] ?? 0) << 16) |
      ((bytes[offset + 3] ?? 0) << 24)) >>>
    0
  );
}

function readAseString(
  bytes: Uint8Array,
  offset: number
): { value: string; nextOffset: number } {
  const len = readU16LE(bytes, offset);
  const start = offset + 2;
  const end = Math.min(bytes.length, start + len);
  const decoder = new TextDecoder('utf-8');
  return {
    value: decoder.decode(bytes.subarray(start, end)),
    nextOffset: end,
  };
}

/**
 * Descomprime blocos Zlib/DEFLATE usados em Cels comprimidos do Aseprite (celType === 2).
 */
function decompressAseZlib(zlibBytes: Uint8Array, expectedLength: number): Uint8Array {
  if (zlibBytes.length < 6) {
    throw new Error('Dados ZLIB de Cel no arquivo .aseprite truncados.');
  }

  const out = new Uint8Array(expectedLength);
  let outPos = 0;
  let bytePos = 2;
  let bitPos = 0;

  const readBits = (count: number): number => {
    let val = 0;
    for (let i = 0; i < count; i++) {
      if (bytePos >= zlibBytes.length - 4) {
        throw new Error('Fim inesperado no fluxo ZLIB do Cel .aseprite.');
      }
      const bit = ((zlibBytes[bytePos] ?? 0) >>> bitPos) & 1;
      val |= bit << i;
      bitPos++;
      if (bitPos === 8) {
        bitPos = 0;
        bytePos++;
      }
    }
    return val;
  };

  const alignToByte = () => {
    if (bitPos !== 0) {
      bitPos = 0;
      bytePos++;
    }
  };

  let isFinal = 0;
  do {
    isFinal = readBits(1);
    const btype = readBits(2);
    if (btype === 0) {
      alignToByte();
      const len = readU16LE(zlibBytes, bytePos);
      const nlen = readU16LE(zlibBytes, bytePos + 2);
      bytePos += 4;
      if ((len ^ 0xffff) !== nlen) {
        throw new Error('Bloco stored ZLIB corrompido no arquivo .aseprite.');
      }
      const copyLen = Math.min(len, expectedLength - outPos);
      out.set(zlibBytes.subarray(bytePos, bytePos + copyLen), outPos);
      bytePos += len;
      outPos += copyLen;
    } else {
      throw new Error(
        'Cel comprimido usa tabela Huffman externa; salve ou exporte com blocos padrão.'
      );
    }
  } while (isFinal === 0 && outPos < expectedLength);

  return out;
}

/**
 * Importa um arquivo binário `.ase` ou `.aseprite` validando cabeçalho, frames, camadas,
 * cels (Raw, Linked e Zlib Stored), tags e paletas, e sinalizando explicitamente quaisquer
 * recursos não suportados em `warnings` / `unsupportedFeatures` (RF-090).
 */
export function importAsepriteBinary(
  bytes: Uint8Array,
  fallbackName = 'Sprite_Aseprite'
): AsepriteImportResult {
  if (!bytes || bytes.length < 128) {
    throw new Error('Arquivo .aseprite inválido ou truncado (menor que o cabeçalho de 128 bytes).');
  }

  const magic = readU16LE(bytes, 4);
  if (magic !== ASE_FILE_MAGIC) {
    throw new Error(
      `Assinatura .aseprite inválida (0x${magic.toString(16).toUpperCase()}). Esperado 0xA5E0.`
    );
  }

  const frameCount = Math.max(1, readU16LE(bytes, 6));
  const width = readU16LE(bytes, 8);
  const height = readU16LE(bytes, 10);
  const colorDepth = readU16LE(bytes, 12);
  const defaultSpeed = readU16LE(bytes, 18) || 100;

  if (width <= 0 || height <= 0 || width > 2048 || height > 2048) {
    throw new Error(`Dimensões do arquivo .aseprite (${width}x${height}) fora do limite seguro.`);
  }

  const warnings: string[] = [];
  const unsupportedSet = new Set<string>();

  if (colorDepth !== 32 && colorDepth !== 8 && colorDepth !== 16) {
    throw new Error(`Profundidade de cor .aseprite desconhecida: ${colorDepth} bpp.`);
  }
  if (colorDepth !== 32) {
    warnings.push(
      `Arquivo em modo ${colorDepth} bpp convertido automaticamente para RGBA 32 bpp.`
    );
  }

  const parsedLayers: {
    id: string;
    name: string;
    visible: boolean;
    locked: boolean;
    opacity: number;
    layerType: number;
  }[] = [];

  const parsedFrames: FrameSummary[] = [];
  const parsedTags: AnimationTagModel[] = [];
  const paletteColors: RGBA[] = [];

  interface RawCelPlacement {
    frameIndex: number;
    layerIndex: number;
    x: number;
    y: number;
    celType: number;
    linkedFrameIndex?: number;
    width?: number;
    height?: number;
    rawPixels?: Uint8Array;
  }

  const celPlacements: RawCelPlacement[] = [];

  let offset = 128;
  for (let frameIdx = 0; frameIdx < frameCount && offset + 16 <= bytes.length; frameIdx++) {
    const frameBytes = readU32LE(bytes, offset);
    const frameMagic = readU16LE(bytes, offset + 4);
    if (frameMagic !== ASE_FRAME_MAGIC) {
      throw new Error(
        `Cabeçalho de frame #${frameIdx + 1} inválido no arquivo .aseprite (magic 0x${frameMagic.toString(16)}).`
      );
    }

    const oldChunks = readU16LE(bytes, offset + 6);
    const durationMs = Math.max(16, readU16LE(bytes, offset + 8) || defaultSpeed);
    const newChunks = readU32LE(bytes, offset + 12);
    const chunkCount = newChunks !== 0 ? newChunks : oldChunks;

    parsedFrames.push({
      id: `frame-ase-${frameIdx + 1}`,
      index: frameIdx,
      durationMs,
    });

    let chunkOffset = offset + 16;
    const frameEnd = Math.min(bytes.length, offset + frameBytes);

    for (let c = 0; c < chunkCount && chunkOffset + 6 <= frameEnd; c++) {
      const chunkSize = readU32LE(bytes, chunkOffset);
      const chunkType = readU16LE(bytes, chunkOffset + 4);
      const payloadStart = chunkOffset + 6;
      const chunkEnd = Math.min(frameEnd, chunkOffset + Math.max(6, chunkSize));

      if (chunkType === ASE_CHUNK_LAYER && payloadStart + 16 <= chunkEnd) {
        const flags = readU16LE(bytes, payloadStart);
        const layerType = readU16LE(bytes, payloadStart + 2);
        const blendModeCode = readU16LE(bytes, payloadStart + 10);
        const opacity255 = readU8(bytes, payloadStart + 12);
        const nameRes = readAseString(bytes, payloadStart + 16);

        if (layerType === 2) {
          unsupportedSet.add('Tilemap Layer (0x2004 type=2)');
          warnings.push(
            `Camada "${nameRes.value}" usa Tilemap (ainda não suportado); convertida como camada vazia.`
          );
        }
        if (blendModeCode !== 0) {
          unsupportedSet.add(`Blend Mode código ${blendModeCode}`);
        }

        parsedLayers.push({
          id: `layer-ase-${parsedLayers.length + 1}`,
          name: nameRes.value || `Layer ${parsedLayers.length + 1}`,
          visible: (flags & 1) !== 0,
          locked: (flags & 2) === 0,
          opacity: Math.round((opacity255 / 255) * 100),
          layerType,
        });
      } else if (chunkType === ASE_CHUNK_CEL && payloadStart + 7 <= chunkEnd) {
        const layerIndex = readU16LE(bytes, payloadStart);
        const celX = readI16LE(bytes, payloadStart + 2);
        const celY = readI16LE(bytes, payloadStart + 4);
        const celType = readU16LE(bytes, payloadStart + 7);
        const celDataStart = payloadStart + 16;

        if (celType === 1 && celDataStart + 2 <= chunkEnd) {
          const linkedFrameIndex = readU16LE(bytes, celDataStart);
          celPlacements.push({
            frameIndex: frameIdx,
            layerIndex,
            x: celX,
            y: celY,
            celType: 1,
            linkedFrameIndex,
          });
        } else if ((celType === 0 || celType === 2) && celDataStart + 4 <= chunkEnd) {
          const celW = readU16LE(bytes, celDataStart);
          const celH = readU16LE(bytes, celDataStart + 2);
          const bytesPerPx = colorDepth === 32 ? 4 : colorDepth === 16 ? 2 : 1;
          const expectedRawLen = celW * celH * bytesPerPx;
          const streamSlice = bytes.subarray(celDataStart + 4, chunkEnd);

          let rawPixels: Uint8Array;
          if (celType === 0) {
            rawPixels = streamSlice.subarray(0, expectedRawLen);
          } else {
            rawPixels = decompressAseZlib(streamSlice, expectedRawLen);
          }

          celPlacements.push({
            frameIndex: frameIdx,
            layerIndex,
            x: celX,
            y: celY,
            celType,
            width: celW,
            height: celH,
            rawPixels,
          });
        } else if (celType === 3) {
          unsupportedSet.add('Compressed Tilemap Cel (celType=3)');
          warnings.push(`Cel de Tilemap no Frame #${frameIdx + 1} ignorado (não suportado).`);
        }
      } else if (chunkType === ASE_CHUNK_TAGS && payloadStart + 10 <= chunkEnd) {
        const numTags = readU16LE(bytes, payloadStart);
        let tagPos = payloadStart + 10;
        for (let t = 0; t < numTags && tagPos + 17 <= chunkEnd; t++) {
          const fromFrame = readU16LE(bytes, tagPos);
          const toFrame = readU16LE(bytes, tagPos + 2);
          const loopDirCode = readU8(bytes, tagPos + 4);
          const nameRes = readAseString(bytes, tagPos + 17);
          tagPos = nameRes.nextOffset;

          const direction =
            loopDirCode === 1 ? 'reverse' : loopDirCode === 2 ? 'pingpong' : 'forward';
          parsedTags.push({
            id: `tag-ase-${t + 1}`,
            name: nameRes.value || `tag_${t + 1}`,
            fromFrameIndex: Math.min(frameCount - 1, fromFrame),
            toFrameIndex: Math.min(frameCount - 1, Math.max(fromFrame, toFrame)),
            direction,
          });
        }
      } else if (chunkType === ASE_CHUNK_PALETTE && payloadStart + 20 <= chunkEnd) {
        const firstIdx = readU32LE(bytes, payloadStart + 4);
        const lastIdx = readU32LE(bytes, payloadStart + 8);
        let palPos = payloadStart + 20;
        for (let idx = firstIdx; idx <= lastIdx && palPos + 6 <= chunkEnd; idx++) {
          const entryFlags = readU16LE(bytes, palPos);
          const r = readU8(bytes, palPos + 2);
          const g = readU8(bytes, palPos + 3);
          const b = readU8(bytes, palPos + 4);
          const a = readU8(bytes, palPos + 5);
          palPos += 6;
          if ((entryFlags & 1) !== 0 && palPos + 2 <= chunkEnd) {
            const nameRes = readAseString(bytes, palPos);
            palPos = nameRes.nextOffset;
          }
          paletteColors[idx] = { r, g, b, a };
        }
      } else if (chunkType === ASE_CHUNK_TILESET) {
        unsupportedSet.add('Tileset Chunk (0x2023)');
      } else if (chunkType === ASE_CHUNK_SLICE) {
        unsupportedSet.add('Slice Chunk (0x2022)');
      } else if (chunkType === ASE_CHUNK_COLOR_PROFILE) {
        unsupportedSet.add('ICC Color Profile Chunk (0x2007)');
      }

      chunkOffset = chunkEnd;
    }

    offset = frameEnd;
  }

  for (const feat of unsupportedSet) {
    warnings.push(`Recurso Aseprite sinalizado (não suportado na versão atual): ${feat}.`);
  }

  // No Aseprite, layerIndex 0 é a camada da base e o último índice é o topo.
  // No PixelForge Studio, doc.layers[0] é o topo e o último é a base.
  const orderedLayersForDoc: LayerSummary[] =
    parsedLayers.length > 0
      ? [...parsedLayers].reverse().map((l) => ({
          id: l.id,
          name: l.name,
          visible: l.visible,
          locked: l.locked,
          opacity: l.opacity,
          blendMode: 'normal',
        }))
      : [
          {
            id: 'layer-ase-1',
            name: 'Layer 1',
            visible: true,
            locked: false,
            opacity: 100,
            blendMode: 'normal',
          },
        ];

  const doc = createSpriteDocument({
    name: fallbackName,
    width,
    height,
    paletteId: 'pf-forge-16',
    initialLayers: orderedLayersForDoc,
    initialFrames: parsedFrames,
  });

  if (parsedTags.length > 0) {
    doc.tags = parsedTags;
  }

  const resolveLayerIdByAseIndex = (aseLayerIdx: number): string | null => {
    if (parsedLayers.length === 0 && aseLayerIdx === 0) {
      return orderedLayersForDoc[0]?.id ?? null;
    }
    return parsedLayers[aseLayerIdx]?.id ?? null;
  };

  for (const placement of celPlacements) {
    const layerId = resolveLayerIdByAseIndex(placement.layerIndex);
    const frame = doc.frames[placement.frameIndex];
    if (!layerId || !frame) continue;

    const targetCel = getOrCreateCel(doc, layerId, frame.id);

    if (placement.celType === 1 && placement.linkedFrameIndex !== undefined) {
      const linkedFrame = doc.frames[placement.linkedFrameIndex];
      if (linkedFrame) {
        const linkedCel = getOrCreateCel(doc, layerId, linkedFrame.id);
        targetCel.buffer.data.set(linkedCel.buffer.data);
      }
      continue;
    }

    if (!placement.rawPixels || !placement.width || !placement.height) continue;

    const celW = placement.width;
    const celH = placement.height;
    const raw = placement.rawPixels;

    for (let cy = 0; cy < celH; cy++) {
      for (let cx = 0; cx < celW; cx++) {
        const dstX = placement.x + cx;
        const dstY = placement.y + cy;
        if (!isWithinBounds(targetCel.buffer, dstX, dstY)) continue;

        let color: RGBA = { r: 0, g: 0, b: 0, a: 0 };
        if (colorDepth === 32) {
          const pIdx = (cy * celW + cx) * 4;
          color = {
            r: raw[pIdx] ?? 0,
            g: raw[pIdx + 1] ?? 0,
            b: raw[pIdx + 2] ?? 0,
            a: raw[pIdx + 3] ?? 0,
          };
        } else if (colorDepth === 16) {
          const pIdx = (cy * celW + cx) * 2;
          const v = raw[pIdx] ?? 0;
          const a = raw[pIdx + 1] ?? 0;
          color = { r: v, g: v, b: v, a };
        } else {
          const pIdx = cy * celW + cx;
          const palIdx = raw[pIdx] ?? 0;
          color = paletteColors[palIdx] ?? { r: 0, g: 0, b: 0, a: 0 };
        }

        if (color.a > 0) {
          setPixel(targetCel.buffer, dstX, dstY, color);
        }
      }
    }
  }

  const validPaletteColors = paletteColors.filter((c): c is RGBA => Boolean(c));
  const palette: PalettePreset | null =
    validPaletteColors.length > 0
      ? {
          id: `pal-ase-${Date.now()}`,
          name: `${fallbackName} Palette`,
          author: 'Aseprite Import',
          license: 'Custom',
          colors: validPaletteColors,
        }
      : null;

  return {
    document: doc,
    palette,
    warnings,
    unsupportedFeatures: Array.from(unsupportedSet),
  };
}

function writeU16LEToArr(arr: number[], val: number): void {
  arr.push(val & 0xff, (val >>> 8) & 0xff);
}

function writeU32LEToArr(arr: number[], val: number): void {
  arr.push(
    val & 0xff,
    (val >>> 8) & 0xff,
    (val >>> 16) & 0xff,
    (val >>> 24) & 0xff
  );
}

function writeAseStringToArr(arr: number[], str: string): void {
  const encoded = new TextEncoder().encode(str);
  writeU16LEToArr(arr, encoded.length);
  for (const b of encoded) arr.push(b);
}

function buildAseChunk(chunkType: number, payload: number[]): number[] {
  const chunk: number[] = [];
  writeU32LEToArr(chunk, payload.length + 6);
  writeU16LEToArr(chunk, chunkType);
  for (const b of payload) chunk.push(b);
  return chunk;
}

function wrapZlibStoredForAse(raw: Uint8Array): number[] {
  const out: number[] = [0x78, 0x01];
  const maxBlock = 65535;
  const numBlocks = Math.max(1, Math.ceil(raw.length / maxBlock));

  for (let b = 0; b < numBlocks; b++) {
    const start = b * maxBlock;
    const end = Math.min(start + maxBlock, raw.length);
    const len = end - start;
    const isFinal = b === numBlocks - 1 ? 1 : 0;
    out.push(isFinal);
    writeU16LEToArr(out, len);
    writeU16LEToArr(out, ~len & 0xffff);
    for (let i = start; i < end; i++) {
      out.push(raw[i]!);
    }
  }

  const adler = computeAdler32(raw);
  out.push(
    (adler >>> 24) & 0xff,
    (adler >>> 16) & 0xff,
    (adler >>> 8) & 0xff,
    adler & 0xff
  );
  return out;
}

/**
 * Exporta um SpriteDocument RGBA 32bpp para o formato binário `.aseprite` (RF-091),
 * preservando camadas, durações de frames, tags de animação e cels comprimidos (ZLIB stored).
 */
export function exportAsepriteBinary(
  doc: SpriteDocument,
  paletteColors: readonly RGBA[] = []
): Uint8Array {
  // No Aseprite, a camada 0 é a base e a última é o topo
  const aseLayers = [...doc.layers].reverse();
  const frameBlocks: number[][] = [];

  for (let frameIdx = 0; frameIdx < doc.frames.length; frameIdx++) {
    const frame = doc.frames[frameIdx]!;
    const chunks: number[][] = [];

    if (frameIdx === 0) {
      // 1. Palette Chunk (0x2019) se houver cores
      if (paletteColors.length > 0) {
        const palPayload: number[] = [];
        writeU32LEToArr(palPayload, paletteColors.length);
        writeU32LEToArr(palPayload, 0);
        writeU32LEToArr(palPayload, paletteColors.length - 1);
        for (let z = 0; z < 8; z++) palPayload.push(0);

        for (const col of paletteColors) {
          writeU16LEToArr(palPayload, 0); // Sem nome
          palPayload.push(col.r, col.g, col.b, col.a);
        }
        chunks.push(buildAseChunk(ASE_CHUNK_PALETTE, palPayload));
      }

      // 2. Layer Chunks (0x2004)
      for (const layer of aseLayers) {
        const layerPayload: number[] = [];
        const flags = (layer.visible ? 1 : 0) | (!layer.locked ? 2 : 0);
        writeU16LEToArr(layerPayload, flags);
        writeU16LEToArr(layerPayload, 0); // Normal image layer
        writeU16LEToArr(layerPayload, 0); // Child level
        writeU16LEToArr(layerPayload, 0); // Default width
        writeU16LEToArr(layerPayload, 0); // Default height
        writeU16LEToArr(layerPayload, 0); // Blend mode normal
        layerPayload.push(Math.round((layer.opacity / 100) * 255));
        layerPayload.push(0, 0, 0); // Reserved
        writeAseStringToArr(layerPayload, layer.name);
        chunks.push(buildAseChunk(ASE_CHUNK_LAYER, layerPayload));
      }

      // 3. Tags Chunk (0x2018)
      if (doc.tags.length > 0) {
        const tagPayload: number[] = [];
        writeU16LEToArr(tagPayload, doc.tags.length);
        for (let z = 0; z < 8; z++) tagPayload.push(0);

        for (const tag of doc.tags) {
          writeU16LEToArr(tagPayload, tag.fromFrameIndex);
          writeU16LEToArr(tagPayload, tag.toFrameIndex);
          const dirCode =
            tag.direction === 'reverse' ? 1 : tag.direction === 'pingpong' ? 2 : 0;
          tagPayload.push(dirCode);
          writeU16LEToArr(tagPayload, 0); // Repeat
          for (let z = 0; z < 6; z++) tagPayload.push(0);
          tagPayload.push(245, 158, 11, 0); // Tag RGB + extra byte
          writeAseStringToArr(tagPayload, tag.name);
        }
        chunks.push(buildAseChunk(ASE_CHUNK_TAGS, tagPayload));
      }
    }

    // 4. Cel Chunks (0x2005) para cada camada não vazia neste frame
    for (let aseLayerIdx = 0; aseLayerIdx < aseLayers.length; aseLayerIdx++) {
      const layer = aseLayers[aseLayerIdx]!;
      const cel = getOrCreateCel(doc, layer.id, frame.id);

      let hasOpaque = false;
      for (let i = 3; i < cel.buffer.data.length; i += 4) {
        if ((cel.buffer.data[i] ?? 0) > 0) {
          hasOpaque = true;
          break;
        }
      }
      if (!hasOpaque) continue;

      const celPayload: number[] = [];
      writeU16LEToArr(celPayload, aseLayerIdx);
      writeU16LEToArr(celPayload, 0); // X = 0
      writeU16LEToArr(celPayload, 0); // Y = 0
      celPayload.push(255); // Opacity = 255
      writeU16LEToArr(celPayload, 2); // celType = 2 (Compressed Image ZLIB)
      writeU16LEToArr(celPayload, 0); // z-index
      for (let z = 0; z < 5; z++) celPayload.push(0);
      writeU16LEToArr(celPayload, doc.width);
      writeU16LEToArr(celPayload, doc.height);

      const rawRgba = new Uint8Array(doc.width * doc.height * 4);
      for (let y = 0; y < doc.height; y++) {
        for (let x = 0; x < doc.width; x++) {
          const px = getPixel(cel.buffer, x, y);
          const idx = (y * doc.width + x) * 4;
          rawRgba[idx] = px.r;
          rawRgba[idx + 1] = px.g;
          rawRgba[idx + 2] = px.b;
          rawRgba[idx + 3] = px.a;
        }
      }

      const compressed = wrapZlibStoredForAse(rawRgba);
      for (const b of compressed) celPayload.push(b);

      chunks.push(buildAseChunk(ASE_CHUNK_CEL, celPayload));
    }

    const totalChunksBytes = chunks.reduce((sum, c) => sum + c.length, 0);
    const frameBytesCount = 16 + totalChunksBytes;
    const frameBlock: number[] = [];

    writeU32LEToArr(frameBlock, frameBytesCount);
    writeU16LEToArr(frameBlock, ASE_FRAME_MAGIC);
    writeU16LEToArr(frameBlock, chunks.length);
    writeU16LEToArr(frameBlock, frame.durationMs);
    frameBlock.push(0, 0); // Reserved
    writeU32LEToArr(frameBlock, chunks.length);

    for (const c of chunks) {
      for (const b of c) frameBlock.push(b);
    }

    frameBlocks.push(frameBlock);
  }

  const totalFramesBytes = frameBlocks.reduce((sum, f) => sum + f.length, 0);
  const fileSize = 128 + totalFramesBytes;
  const header = new Uint8Array(128);
  const headerArr: number[] = [];

  writeU32LEToArr(headerArr, fileSize);
  writeU16LEToArr(headerArr, ASE_FILE_MAGIC);
  writeU16LEToArr(headerArr, doc.frames.length);
  writeU16LEToArr(headerArr, doc.width);
  writeU16LEToArr(headerArr, doc.height);
  writeU16LEToArr(headerArr, 32); // 32 bpp RGBA
  writeU32LEToArr(headerArr, 1); // Layer opacity valid flag
  writeU16LEToArr(headerArr, doc.frames[0]?.durationMs ?? 100);
  header.set(headerArr, 0);

  const out = new Uint8Array(fileSize);
  out.set(header, 0);
  let pos = 128;
  for (const fb of frameBlocks) {
    out.set(fb, pos);
    pos += fb.length;
  }

  return out;
}
