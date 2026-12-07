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
import {
  discardAutosaveRecoveryNative,
  saveAutosaveRecoveryNative,
} from '../../services/tauriBridge';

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

export function hydrateAutosaveFromRawJson(raw: string): AutosaveSnapshotEntry | null {
  try {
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
  } catch {
    // Ignora JSON inválido
  }
  return null;
}

/**
 * Grava um snapshot de autosave validado com checksum CRC32 sem sobrescrever o arquivo original do usuário (RF-008, UC-007),
 * persistindo também no disco nativo via Tauri para projetos HD (>5 MB) que excedam a cota de localStorage.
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
  const envelopeJson = JSON.stringify(entry);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUTOSAVE_STORAGE_KEY, envelopeJson);
    }
  } catch {
    // Se exceder a cota de localStorage (~5 MB), persiste via Tauri em disco nativo
  }
  void saveAutosaveRecoveryNative(envelopeJson);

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
        const hydrated = hydrateAutosaveFromRawJson(raw);
        if (hydrated) return hydrated;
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
  void discardAutosaveRecoveryNative();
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

  const t0 = now();
  drawBresenhamLine(
    scratch,
    0,
    0,
    Math.max(0, width - 1),
    Math.max(0, height - 1),
    { r: 245, g: 158, b: 11, a: 255 },
    1
  );
  const strokeLatencyMs = Number((now() - t0).toFixed(3));

  const t1 = now();
  floodFillIterative(scratch, Math.floor(width / 2), 0, {
    r: 56,
    g: 189,
    b: 248,
    a: 255,
  });
  const floodFillLatencyMs = Number((now() - t1).toFixed(3));

  const t2 = now();
  const activeFrameId = doc.frames[0]?.id ?? 'frame-1';
  compositeFrameLayers(doc, activeFrameId, scratch);
  const compositionLatencyMs = Number((now() - t2).toFixed(3));

  const frameBudgetMs = Math.max(0.2, strokeLatencyMs + compositionLatencyMs);
  const estimatedViewportFps = Math.min(240, Math.round(1000 / frameBudgetMs));
  const bufferMemoryBytes = Object.values(doc.cels).reduce(
    (acc, c) => acc + c.buffer.data.byteLength,
    0
  );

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
