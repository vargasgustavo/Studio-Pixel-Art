import {
  compositeFrameLayers,
  type SpriteDocument,
} from '../document/spriteDocument';
import {
  computeBufferChecksumHex,
  deserializePxForgeProject,
  serializePxForgeProject,
} from '../io/pxforgeFormat';
import { drawBresenhamLine, floodFillIterative } from '../raster/algorithms';
import type { ReferenceImageState } from '../raster/imageReference';
import { createPixelBuffer } from '../raster/pixelBuffer';
import type { PalettePreset } from '../types';

export const AUTOSAVE_STORAGE_KEY = 'pixelforge.autosave.recovery.v1';

export interface AutosaveSnapshotEntry {
  projectId: string;
  projectName: string;
  width: number;
  height: number;
  savedAt: string;
  originPath: string | null;
  checksumCrc32: string;
  serializedPxForgeJson: string;
}

export interface PerformanceBenchmarkResult {
  resolution: string;
  width: number;
  height: number;
  strokeLatencyMs: number;
  floodFillLatencyMs: number;
  compositionLatencyMs: number;
  estimatedViewportFps: number;
  bufferMemoryBytes: number;
}

let inMemoryAutosaveSlot: AutosaveSnapshotEntry | null = null;

function encodeStringBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

/**
 * Grava um snapshot de autosave validado com checksum CRC32 sem sobrescrever o arquivo original do usuário (RF-008, UC-007).
 */
export function writeAutosaveSnapshot(
  doc: SpriteDocument,
  palettes: PalettePreset[],
  originPath: string | null = null,
  referenceImage: ReferenceImageState | null = null
): AutosaveSnapshotEntry {
  const serializedPxForgeJson = serializePxForgeProject(doc, palettes, {
    referenceImage,
  });
  const checksumCrc32 = computeBufferChecksumHex(encodeStringBytes(serializedPxForgeJson));

  const entry: AutosaveSnapshotEntry = {
    projectId: doc.id,
    projectName: doc.name,
    width: doc.width,
    height: doc.height,
    savedAt: new Date().toISOString(),
    originPath,
    checksumCrc32,
    serializedPxForgeJson,
  };

  inMemoryAutosaveSlot = entry;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(entry));
    }
  } catch {
    // Fallback em memória já garantido
  }

  return entry;
}

/**
 * Verifica se há uma sessão de recuperação íntegra disponível na inicialização (UC-007).
 */
export function checkAvailableRecovery(): AutosaveSnapshotEntry | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(AUTOSAVE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AutosaveSnapshotEntry;
        if (parsed && parsed.serializedPxForgeJson && parsed.checksumCrc32) {
          const actualCrc = computeBufferChecksumHex(
            encodeStringBytes(parsed.serializedPxForgeJson)
          );
          if (actualCrc === parsed.checksumCrc32) {
            inMemoryAutosaveSlot = parsed;
            return parsed;
          }
        }
      }
    }
  } catch {
    // Ignora storage inválido
  }
  return inMemoryAutosaveSlot;
}

/**
 * Restaura e valida o documento a partir do snapshot de recuperação disponível (UC-007).
 */
export function recoverFromAutosaveSnapshot(): {
  document: SpriteDocument;
  palettes: PalettePreset[];
  referenceImage: ReferenceImageState | null;
  entry: AutosaveSnapshotEntry;
} {
  const entry = checkAvailableRecovery();
  if (!entry) {
    throw new Error('Nenhum snapshot de recuperação disponível.');
  }

  const actualCrc = computeBufferChecksumHex(
    encodeStringBytes(entry.serializedPxForgeJson)
  );
  if (actualCrc !== entry.checksumCrc32) {
    throw new Error('Snapshot de recuperação corrompido: checksum CRC32 divergente.');
  }

  const { document, palettes, referenceImage } = deserializePxForgeProject(
    entry.serializedPxForgeJson
  );
  return { document, palettes, referenceImage, entry };
}

/**
 * Descarta explicitamente o snapshot de recuperação mediante confirmação do usuário (UC-007).
 */
export function discardAutosaveSnapshot(): void {
  inMemoryAutosaveSlot = null;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AUTOSAVE_STORAGE_KEY);
    }
  } catch {
    // Ignora
  }
}

/**
 * Executa medições reais de latência de desenho, flood fill, composição e memória (Fase 12 / Seção 19.5).
 */
export function runRasterPerformanceBenchmark(
  doc: SpriteDocument
): PerformanceBenchmarkResult {
  const { width, height } = doc;
  const scratch = createPixelBuffer(width, height);
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  // 1. Mede latência de um stroke contínuo de Bresenham de ponta a ponta
  const t0 = now();
  drawBresenhamLine(
    scratch,
    0,
    0,
    width - 1,
    height - 1,
    { r: 245, g: 158, b: 11, a: 255 },
    1
  );
  const strokeLatencyMs = Number(Math.max(0.01, now() - t0).toFixed(3));

  // 2. Mede latência de Flood Fill iterativo
  const t1 = now();
  floodFillIterative(scratch, 0, height - 1, { r: 56, g: 189, b: 248, a: 255 });
  const floodFillLatencyMs = Number(Math.max(0.01, now() - t1).toFixed(3));

  // 3. Mede latência de composição multi-camadas do frame ativo
  const firstFrameId = doc.frames[0]?.id ?? 'frame-1';
  const t2 = now();
  compositeFrameLayers(doc, firstFrameId, scratch);
  const compositionLatencyMs = Number(Math.max(0.01, now() - t2).toFixed(3));

  const estimatedViewportFps = Math.min(
    60,
    Math.max(1, Math.floor(1000 / Math.max(0.5, compositionLatencyMs)))
  );

  let bufferMemoryBytes = 0;
  for (const cel of Object.values(doc.cels)) {
    bufferMemoryBytes += cel.buffer.data.byteLength;
  }

  return {
    resolution: `${width}×${height}`,
    width,
    height,
    strokeLatencyMs,
    floodFillLatencyMs,
    compositionLatencyMs,
    estimatedViewportFps,
    bufferMemoryBytes,
  };
}
