import { z } from 'zod';
import { getAppConfig } from '../../config/appConfig';
import {
  createSpriteDocument,
  getOrCreateCel,
  type SpriteDocument,
} from '../document/spriteDocument';
import {
  computeAspectLockedCropRect,
  convertImageBufferToPixelArt,
  DEFAULT_IMAGE_TO_PIXEL_OPTIONS,
  hasAspectRatioMismatch,
  type ImageToPixelArtOptions,
  type ReferenceImageState,
} from '../raster/imageReference';
import { createPixelBuffer } from '../raster/pixelBuffer';
import { RGBASchema, type PalettePreset } from '../types';
import { deflateZlib, inflateZlib } from './zlibCodec';

export const PXFORGE_FORMAT_MAGIC = 'PXFORGE_STUDIO_PROJECT';
export const PXFORGE_SUPPORTED_SCHEMA_VERSION = '2.0.0';
export const PXFORGE_LEGACY_SCHEMA_VERSIONS = ['1.0.0'] as const;
export const MAX_PXFORGE_JSON_BYTES = 64 * 1024 * 1024; // 64 MB

/**
 * Calcula checksum determinístico CRC32 sobre um buffer de bytes para detecção de corrupção.
 */
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array | Uint8ClampedArray): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i]!;
    crc = CRC32_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function computeBufferChecksumHex(bytes: Uint8Array | Uint8ClampedArray): string {
  return computeCrc32(bytes).toString(16).padStart(8, '0').toUpperCase();
}

export function encodeBytesToBase64(bytes: Uint8Array | Uint8ClampedArray): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function decodeBase64ToBytes(base64: string): Uint8ClampedArray {
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new Error('Dados Base64 corrompidos ou malformados no arquivo .pxforge.');
  }
  const out = new Uint8ClampedArray(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i) & 0xff;
  }
  return out;
}

export const SerializedCelSchema = z.object({
  id: z.string().min(1),
  layerId: z.string().min(1),
  frameId: z.string().min(1),
  offsetX: z.number().int(),
  offsetY: z.number().int(),
  width: z.number().int().min(1).max(2048),
  height: z.number().int().min(1).max(2048),
  encoding: z.enum(['raw', 'zlib']).optional(),
  uncompressedByteLength: z.number().int().positive().optional(),
  checksumCrc32: z.string().regex(/^[0-9A-Fa-f]{8}$/),
  rgbaBase64: z.string(),
});

export const SerializedLayerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  visible: z.boolean(),
  locked: z.boolean(),
  opacity: z.number().int().min(0).max(100),
  blendMode: z.enum(['normal', 'multiply', 'add', 'overlay']),
});

export const SerializedFrameSchema = z.object({
  id: z.string().min(1),
  index: z.number().int().min(0),
  durationMs: z.number().int().min(16).max(10000),
  tag: z.string().optional(),
});

export const SerializedTagSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  fromFrameIndex: z.number().int().min(0),
  toFrameIndex: z.number().int().min(0),
  direction: z.enum(['forward', 'reverse', 'pingpong']),
});

export const SerializedPaletteSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  author: z.string(),
  license: z.string(),
  colors: z.array(RGBASchema).min(1).max(512),
});

export const SerializedCropRectSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
});

export const SerializedReferenceOptionsSchema = z.object({
  presetId: z
    .enum(['clean_sprite', 'cutout_sprite', 'retro_16bit', 'classic_8bit', 'lineart_guide'])
    .optional(),
  quantizeToActivePalette: z.boolean().optional(),
  maxColors: z.number().int().min(2).max(64).optional(),
  dithering: z.boolean().optional(),
  ditherMode: z.enum(['none', 'bayer_2x2', 'bayer_4x4', 'atkinson']).optional(),
  ditherStrength: z.number().min(0).max(100).optional(),
  contrastBoost: z.number().min(0).max(60).optional(),
  saturationBoost: z.number().min(-100).max(100).optional(),
  brightnessOffset: z.number().min(-50).max(50).optional(),
  edgeSharpness: z.number().min(0).max(100).optional(),
  removeBackground: z.enum(['none', 'flood_corners', 'chroma_key']).optional(),
  bgTolerance: z.number().min(5).max(90).optional(),
  cleanupOrphans: z.boolean().optional(),
  hardAlpha: z.boolean().optional(),
  autoOutline: z.boolean().optional(),
  downsampleMethod: z.enum(['area_average', 'edge_aware', 'dominant', 'nearest']).optional(),
  cropZoom: z.number().min(1).max(4),
  cropCenterX: z.number().min(0).max(1),
  cropCenterY: z.number().min(0).max(1),
});

export const SerializedReferenceImageSchema = z.object({
  name: z.string().min(1),
  width: z.number().int().min(1).max(4096),
  height: z.number().int().min(1).max(4096),
  encoding: z.enum(['raw', 'zlib']).optional(),
  checksumCrc32: z.string().regex(/^[0-9A-Fa-f]{8}$/),
  rgbaBase64: z.string(),
  displayMode: z.enum(['off', 'underlay', 'side_by_side', 'both']),
  sourceMode: z.enum(['pixelated', 'original']),
  opacity: z.number().min(10).max(100),
  effectiveCropRect: SerializedCropRectSchema.nullable().optional(),
  options: SerializedReferenceOptionsSchema,
});

export const SerializedDocumentSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  width: z.number().int().min(1).max(2048),
  height: z.number().int().min(1).max(2048),
  colorMode: z.enum(['rgba', 'indexed']),
  activePaletteId: z.string().min(1),
  layers: z.array(SerializedLayerSchema).min(1).max(256),
  frames: z.array(SerializedFrameSchema).min(1).max(2048),
  tags: z.array(SerializedTagSchema),
  cels: z.array(SerializedCelSchema),
});

export const PxForgeManifestSchema = z.object({
  magic: z.literal(PXFORGE_FORMAT_MAGIC),
  schemaVersion: z.string(),
  appName: z.string(),
  appVersion: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const PxForgeProjectFileSchema = z.object({
  manifest: PxForgeManifestSchema,
  document: SerializedDocumentSchema,
  palettes: z.array(SerializedPaletteSchema).min(1),
  referenceImage: SerializedReferenceImageSchema.nullable().optional(),
});

export type PxForgeManifest = z.infer<typeof PxForgeManifestSchema>;
export type PxForgeProjectFile = z.infer<typeof PxForgeProjectFileSchema>;
export type SerializedReferenceImage = z.infer<typeof SerializedReferenceImageSchema>;

export interface SerializePxForgeOptions {
  createdAt?: string;
  /** Compressão de cels e imagem de referência (padrão 'zlib' no Schema 2.0.0) */
  compression?: 'zlib' | 'raw';
  /** Estado atual da imagem de referência e recorte proporcional para persistência no projeto */
  referenceImage?: ReferenceImageState | null;
}

export interface DeserializedPxForgeResult {
  document: SpriteDocument;
  palettes: PalettePreset[];
  manifest: PxForgeManifest;
  referenceImage: ReferenceImageState | null;
  migratedFromVersion: string | null;
}

function isBufferCompletelyTransparent(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== 0) return false;
  }
  return true;
}

/**
 * Serializa um SpriteDocument, suas paletas e opcionalmente a imagem de referência/recorte
 * para o formato nativo `.pxforge` Schema `2.0.0` (compressão Zlib RFC-1950 + CRC32 por Cel).
 */
export function serializePxForgeProject(
  doc: SpriteDocument,
  palettes: PalettePreset[],
  options?: SerializePxForgeOptions
): string {
  const cfg = getAppConfig();
  const nowIso = new Date().toISOString();
  const encoding: 'zlib' | 'raw' = options?.compression ?? 'zlib';

  const serializedCels = [];
  for (const layer of doc.layers) {
    for (const frame of doc.frames) {
      const cel = getOrCreateCel(doc, layer.id, frame.id);
      if (isBufferCompletelyTransparent(cel.buffer.data)) {
        continue;
      }
      const checksumCrc32 = computeBufferChecksumHex(cel.buffer.data);
      const payloadBytes =
        encoding === 'zlib' ? deflateZlib(cel.buffer.data) : cel.buffer.data;
      const rgbaBase64 = encodeBytesToBase64(payloadBytes);
      serializedCels.push({
        id: cel.id,
        layerId: cel.layerId,
        frameId: cel.frameId,
        offsetX: cel.offsetX,
        offsetY: cel.offsetY,
        width: cel.buffer.width,
        height: cel.buffer.height,
        encoding,
        uncompressedByteLength: cel.buffer.data.byteLength,
        checksumCrc32,
        rgbaBase64,
      });
    }
  }

  let serializedRef: SerializedReferenceImage | null = null;
  const ref = options?.referenceImage;
  if (ref && ref.hasReference && ref.originalBuffer) {
    const orig = ref.originalBuffer;
    const refCrc = computeBufferChecksumHex(orig.data);
    const refBytes = encoding === 'zlib' ? deflateZlib(orig.data) : orig.data;
    serializedRef = {
      name: ref.name || 'Imagem_Referencia',
      width: orig.width,
      height: orig.height,
      encoding,
      checksumCrc32: refCrc,
      rgbaBase64: encodeBytesToBase64(refBytes),
      displayMode: ref.displayMode,
      sourceMode: ref.sourceMode,
      opacity: ref.opacity,
      effectiveCropRect: ref.effectiveCropRect ? { ...ref.effectiveCropRect } : null,
      options: { ...ref.options },
    };
  }

  const payload: PxForgeProjectFile = {
    manifest: {
      magic: PXFORGE_FORMAT_MAGIC,
      schemaVersion: PXFORGE_SUPPORTED_SCHEMA_VERSION,
      appName: cfg.appName,
      appVersion: cfg.version,
      createdAt: options?.createdAt ?? nowIso,
      updatedAt: nowIso,
    },
    document: {
      id: doc.id,
      name: doc.name,
      width: doc.width,
      height: doc.height,
      colorMode: doc.colorMode,
      activePaletteId: doc.activePaletteId,
      layers: doc.layers.map((l) => ({ ...l })),
      frames: doc.frames.map((f, index) => ({ ...f, index })),
      tags: doc.tags.map((t) => ({ ...t })),
      cels: serializedCels,
    },
    palettes: palettes.map((p) => ({
      ...p,
      colors: p.colors.map((c) => ({ ...c })),
    })),
    ...(serializedRef ? { referenceImage: serializedRef } : {}),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Executa migração automática de payloads legados `.pxforge` (ex.: `1.0.0` -> `2.0.0`),
 * preservando integridade total de camadas, cels, tags e paletas.
 */
function migrateRawPayloadToV2(parsedRaw: unknown): {
  migratedPayload: unknown;
  migratedFromVersion: string | null;
} {
  if (
    typeof parsedRaw !== 'object' ||
    parsedRaw === null ||
    !('manifest' in parsedRaw) ||
    typeof (parsedRaw as { manifest?: unknown }).manifest !== 'object' ||
    (parsedRaw as { manifest?: unknown }).manifest === null
  ) {
    return { migratedPayload: parsedRaw, migratedFromVersion: null };
  }

  const rootObj = parsedRaw as {
    manifest: { schemaVersion?: string };
    document?: { cels?: Array<Record<string, unknown>> };
  };
  const ver = rootObj.manifest.schemaVersion;
  if (!ver) {
    return { migratedPayload: parsedRaw, migratedFromVersion: null };
  }

  if (ver === PXFORGE_SUPPORTED_SCHEMA_VERSION) {
    return { migratedPayload: parsedRaw, migratedFromVersion: null };
  }

  if ((PXFORGE_LEGACY_SCHEMA_VERSIONS as readonly string[]).includes(ver)) {
    // Migração automática v1.0.0 -> v2.0.0: cels legados são explicitamente marcados como 'raw'
    const clonedDoc = rootObj.document
      ? {
          ...rootObj.document,
          cels: Array.isArray(rootObj.document.cels)
            ? rootObj.document.cels.map((cel) => ({
                ...cel,
                encoding: cel.encoding ?? 'raw',
              }))
            : rootObj.document.cels,
        }
      : rootObj.document;

    return {
      migratedPayload: {
        ...rootObj,
        manifest: {
          ...rootObj.manifest,
          schemaVersion: PXFORGE_SUPPORTED_SCHEMA_VERSION,
        },
        document: clonedDoc,
      },
      migratedFromVersion: ver,
    };
  }

  throw new Error(
    `Versão de schema .pxforge incompatível: "${ver}". Suportadas: "${PXFORGE_SUPPORTED_SCHEMA_VERSION}" e migração automática de "${PXFORGE_LEGACY_SCHEMA_VERSIONS.join(', ')}".`
  );
}

/**
 * Desserializa e valida rigorosamente um arquivo `.pxforge` (`2.0.0` ou migração automática `1.0.0` -> `2.0.0`),
 * descomprimindo Cels Zlib, validando checksum CRC32 e restaurando imagem de referência e enquadramento.
 */
export function deserializePxForgeProject(rawJson: string): DeserializedPxForgeResult {
  if (!rawJson || typeof rawJson !== 'string') {
    throw new Error('Arquivo de projeto vazio ou inválido.');
  }

  if (rawJson.length > MAX_PXFORGE_JSON_BYTES) {
    throw new Error('Arquivo excede o limite máximo seguro de leitura (64 MB).');
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawJson);
  } catch {
    throw new Error('Arquivo .pxforge corrompido: JSON malformado.');
  }

  const { migratedPayload, migratedFromVersion } = migrateRawPayloadToV2(parsedRaw);

  const validation = PxForgeProjectFileSchema.safeParse(migratedPayload);
  if (!validation.success) {
    const firstIssue = validation.error.issues[0];
    throw new Error(
      `Estrutura .pxforge inválida (${firstIssue?.path.join('.') ?? 'root'}): ${
        firstIssue?.message ?? 'erro de schema'
      }`
    );
  }

  const data = validation.data;
  const docData = data.document;

  const doc = createSpriteDocument({
    id: docData.id,
    name: docData.name,
    width: docData.width,
    height: docData.height,
    paletteId: docData.activePaletteId,
    initialLayers: docData.layers,
    initialFrames: docData.frames,
  });

  doc.colorMode = docData.colorMode;
  doc.tags = docData.tags.map((t) => ({ ...t }));

  const validLayerIds = new Set(doc.layers.map((l) => l.id));
  const validFrameIds = new Set(doc.frames.map((f) => f.id));

  for (const serializedCel of docData.cels) {
    if (!validLayerIds.has(serializedCel.layerId) || !validFrameIds.has(serializedCel.frameId)) {
      throw new Error(
        `Cel "${serializedCel.id}" referencia camada ou frame inexistente no documento.`
      );
    }

    if (serializedCel.width !== doc.width || serializedCel.height !== doc.height) {
      throw new Error(
        `Dimensões do Cel "${serializedCel.id}" (${serializedCel.width}x${serializedCel.height}) divergem do documento (${doc.width}x${doc.height}).`
      );
    }

    const expectedByteLength = doc.width * doc.height * 4;
    const rawPayloadBytes = decodeBase64ToBytes(serializedCel.rgbaBase64);
    const decodedBytes =
      serializedCel.encoding === 'zlib'
        ? new Uint8ClampedArray(inflateZlib(rawPayloadBytes, expectedByteLength))
        : rawPayloadBytes;

    if (decodedBytes.length !== expectedByteLength) {
      throw new Error(
        `Corrupção detectada no Cel "${serializedCel.id}": tamanho de buffer (${decodedBytes.length}) difere do esperado (${expectedByteLength}).`
      );
    }

    const actualChecksum = computeBufferChecksumHex(decodedBytes);
    if (actualChecksum !== serializedCel.checksumCrc32.toUpperCase()) {
      throw new Error(
        `Corrupção de dados detectada no Cel "${serializedCel.id}": checksum CRC32 inválido (esperado ${serializedCel.checksumCrc32}, calculado ${actualChecksum}).`
      );
    }

    const cel = getOrCreateCel(doc, serializedCel.layerId, serializedCel.frameId);
    cel.id = serializedCel.id;
    cel.offsetX = serializedCel.offsetX;
    cel.offsetY = serializedCel.offsetY;
    cel.buffer = createPixelBuffer(doc.width, doc.height, decodedBytes);
  }

  // Restaura imagem de referência e enquadramento proporcional (Schema 2.0.0)
  let restoredRefState: ReferenceImageState | null = null;
  if (data.referenceImage) {
    const refData = data.referenceImage;
    const expectedRefBytes = refData.width * refData.height * 4;
    const rawRefBytes = decodeBase64ToBytes(refData.rgbaBase64);
    const decodedRefBytes =
      refData.encoding === 'zlib'
        ? new Uint8ClampedArray(inflateZlib(rawRefBytes, expectedRefBytes))
        : rawRefBytes;

    if (decodedRefBytes.length !== expectedRefBytes) {
      throw new Error(
        `Corrupção na imagem de referência "${refData.name}": tamanho (${decodedRefBytes.length}) difere do esperado (${expectedRefBytes}).`
      );
    }

    const refCrc = computeBufferChecksumHex(decodedRefBytes);
    if (refCrc !== refData.checksumCrc32.toUpperCase()) {
      throw new Error(
        `Corrupção na imagem de referência "${refData.name}": checksum CRC32 inválido.`
      );
    }

    const originalBuffer = createPixelBuffer(refData.width, refData.height, decodedRefBytes);
    const mergedOpts: ImageToPixelArtOptions = {
      ...DEFAULT_IMAGE_TO_PIXEL_OPTIONS,
      ...refData.options,
    };
    const effectiveCrop =
      refData.effectiveCropRect ??
      computeAspectLockedCropRect(
        originalBuffer.width,
        originalBuffer.height,
        doc.width,
        doc.height,
        mergedOpts.cropZoom,
        mergedOpts.cropCenterX,
        mergedOpts.cropCenterY
      );
    const activePal =
      data.palettes.find((p) => p.id === doc.activePaletteId) ?? data.palettes[0];
    const pixelatedBuffer = convertImageBufferToPixelArt(
      originalBuffer,
      doc.width,
      doc.height,
      mergedOpts,
      activePal?.colors ?? [],
      effectiveCrop
    );

    restoredRefState = {
      hasReference: true,
      name: refData.name,
      originalBuffer,
      pixelatedBuffer,
      effectiveCropRect: effectiveCrop,
      hasAspectMismatch: hasAspectRatioMismatch(
        originalBuffer.width,
        originalBuffer.height,
        doc.width,
        doc.height
      ),
      isCropDialogOpen: false,
      displayMode: refData.displayMode,
      sourceMode: refData.sourceMode,
      opacity: refData.opacity,
      options: mergedOpts,
    };
  }

  return {
    document: doc,
    palettes: data.palettes,
    manifest: data.manifest,
    referenceImage: restoredRefState,
    migratedFromVersion,
  };
}
