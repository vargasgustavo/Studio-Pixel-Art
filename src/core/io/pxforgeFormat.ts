import { z } from 'zod';
import { getAppConfig } from '../../config/appConfig';
import {
  createSpriteDocument,
  getOrCreateCel,
  type SpriteDocument,
} from '../document/spriteDocument';
import { createPixelBuffer } from '../raster/pixelBuffer';
import { RGBASchema, type PalettePreset } from '../types';

export const PXFORGE_FORMAT_MAGIC = 'PXFORGE_STUDIO_PROJECT';
export const PXFORGE_SUPPORTED_SCHEMA_VERSION = '1.0.0';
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
});

export type PxForgeManifest = z.infer<typeof PxForgeManifestSchema>;
export type PxForgeProjectFile = z.infer<typeof PxForgeProjectFileSchema>;

function isBufferCompletelyTransparent(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== 0) return false;
  }
  return true;
}

/**
 * Serializa um SpriteDocument e suas paletas para o formato nativo `.pxforge` (JSON versionado com CRC32 por Cel).
 */
export function serializePxForgeProject(
  doc: SpriteDocument,
  palettes: PalettePreset[],
  options?: { createdAt?: string }
): string {
  const cfg = getAppConfig();
  const nowIso = new Date().toISOString();

  const serializedCels = [];
  for (const layer of doc.layers) {
    for (const frame of doc.frames) {
      const cel = getOrCreateCel(doc, layer.id, frame.id);
      if (isBufferCompletelyTransparent(cel.buffer.data)) {
        continue;
      }
      const checksumCrc32 = computeBufferChecksumHex(cel.buffer.data);
      const rgbaBase64 = encodeBytesToBase64(cel.buffer.data);
      serializedCels.push({
        id: cel.id,
        layerId: cel.layerId,
        frameId: cel.frameId,
        offsetX: cel.offsetX,
        offsetY: cel.offsetY,
        width: cel.buffer.width,
        height: cel.buffer.height,
        checksumCrc32,
        rgbaBase64,
      });
    }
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
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Desserializa e valida rigorosamente um arquivo `.pxforge`, verificando versão do schema,
 * integridade CRC32 de cada Cel e limites contra corrupção.
 */
export function deserializePxForgeProject(rawJson: string): {
  document: SpriteDocument;
  palettes: PalettePreset[];
  manifest: PxForgeManifest;
} {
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

  // Verifica versão do schema antes da validação estrutural completa para mensagem clara
  if (
    typeof parsedRaw === 'object' &&
    parsedRaw !== null &&
    'manifest' in parsedRaw &&
    typeof (parsedRaw as { manifest?: unknown }).manifest === 'object' &&
    (parsedRaw as { manifest?: { schemaVersion?: string } }).manifest !== null
  ) {
    const ver = (parsedRaw as { manifest: { schemaVersion?: string } }).manifest.schemaVersion;
    if (ver && ver !== PXFORGE_SUPPORTED_SCHEMA_VERSION) {
      throw new Error(
        `Versão de schema .pxforge incompatível: "${ver}". Esperado: "${PXFORGE_SUPPORTED_SCHEMA_VERSION}".`
      );
    }
  }

  const validation = PxForgeProjectFileSchema.safeParse(parsedRaw);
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

    const decodedBytes = decodeBase64ToBytes(serializedCel.rgbaBase64);
    const expectedByteLength = doc.width * doc.height * 4;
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

  return {
    document: doc,
    palettes: data.palettes,
    manifest: data.manifest,
  };
}
