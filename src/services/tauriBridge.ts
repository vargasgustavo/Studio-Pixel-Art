import { invoke } from '@tauri-apps/api/core';
import { z } from 'zod';
import { getAppConfig } from '../config/appConfig';
import { PNG_SIGNATURE } from '../core/io/pngCodec';
import {
  AppMetadataSchema,
  ProjectValidationResultSchema,
  type AppMetadata,
  type ProjectValidationResult,
} from '../core/types';

const MAX_RECOMMENDED_DIMENSION = 512;
const MAX_HARD_DIMENSION = 2048;

export const SaveFileReceiptSchema = z.object({
  filePath: z.string(),
  bytesWritten: z.number().int().nonnegative(),
  atomicCommitted: z.boolean(),
});

export type SaveFileReceipt = z.infer<typeof SaveFileReceiptSchema>;

// Armazenamento atômico local para fallback em ambiente de teste / navegador
const localFileVault = new Map<string, string>();
const localBinaryVault = new Map<string, Uint8Array>();

export function isTauriRuntimeAvailable(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

function hasParentDirTraversal(rawPath: string): boolean {
  return rawPath.split(/[\\/]+/).some((segment) => segment === '..');
}

export function validateSafeFilePathLocal(
  rawPath: string,
  expectedExtension: '.pxforge' | '.png' | '.gif' | '.json' | '.ase' | '.aseprite'
): { ok: boolean; normalizedPath?: string; error?: string } {
  const trimmed = rawPath.trim();
  if (!trimmed) {
    return { ok: false, error: 'O caminho do arquivo não pode estar vazio.' };
  }
  if (hasParentDirTraversal(trimmed)) {
    return {
      ok: false,
      error: "Caminho inválido: navegação '..' (path traversal) não é permitida.",
    };
  }
  const lower = trimmed.toLowerCase();
  const extMatches =
    expectedExtension === '.ase' || expectedExtension === '.aseprite'
      ? lower.endsWith('.ase') || lower.endsWith('.aseprite')
      : lower.endsWith(expectedExtension);
  if (!extMatches) {
    return {
      ok: false,
      error: `Extensão de arquivo inválida. Esperado '${expectedExtension}'.`,
    };
  }
  return { ok: true, normalizedPath: trimmed };
}

export function computeLocalProjectValidation(
  width: number,
  height: number,
  layerCount: number,
  frameCount: number
): ProjectValidationResult {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    layerCount <= 0 ||
    frameCount <= 0
  ) {
    return {
      valid: false,
      width: Math.max(0, Math.floor(width)),
      height: Math.max(0, Math.floor(height)),
      bytesPerCel: 0,
      estimatedTotalBytes: 0,
      tier: 'invalid',
      message: 'Dimensões, camadas e frames devem ser maiores que zero.',
    };
  }

  if (width > MAX_HARD_DIMENSION || height > MAX_HARD_DIMENSION) {
    return {
      valid: false,
      width,
      height,
      bytesPerCel: 0,
      estimatedTotalBytes: 0,
      tier: 'invalid',
      message: `Dimensões excedem o limite máximo suportado de ${MAX_HARD_DIMENSION}x${MAX_HARD_DIMENSION} pixels.`,
    };
  }

  const bytesPerCel = width * height * 4;
  const estimatedTotalBytes = bytesPerCel * layerCount * frameCount;
  const tier =
    width <= MAX_RECOMMENDED_DIMENSION && height <= MAX_RECOMMENDED_DIMENSION
      ? 'optimal'
      : 'high_memory';

  const message =
    tier === 'optimal'
      ? `Resolução ${width}x${height} validada (${bytesPerCel} bytes por cel RGBA).`
      : `Resolução ${width}x${height} acima da faixa recomendada (512x512); monitorar orçamento de memória.`;

  return {
    valid: true,
    width,
    height,
    bytesPerCel,
    estimatedTotalBytes,
    tier,
    message,
  };
}

export function sanitizeProjectNameLocal(rawName: string): {
  ok: boolean;
  value?: string;
  error?: string;
} {
  const trimmed = rawName.trim();
  if (!trimmed) {
    return { ok: false, error: 'O nome do projeto não pode estar vazio.' };
  }

  if (trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) {
    return {
      ok: false,
      error: "Nome de projeto inválido: separadores de diretório ou '..' não são permitidos.",
    };
  }

  const sanitized = Array.from(trimmed)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && !['<', '>', ':', '"', '|', '?', '*'].includes(ch);
    })
    .join('')
    .trim();

  if (!sanitized) {
    return { ok: false, error: 'O nome do projeto contém apenas caracteres inválidos.' };
  }

  return { ok: true, value: sanitized };
}

export async function fetchAppMetadata(): Promise<AppMetadata> {
  if (isTauriRuntimeAvailable()) {
    try {
      const raw = await invoke<unknown>('get_app_metadata');
      return AppMetadataSchema.parse(raw);
    } catch {
      // Fallback para metadados locais
    }
  }

  const cfg = getAppConfig();
  return AppMetadataSchema.parse({
    productName: cfg.appName,
    version: cfg.version,
    formatExtension: cfg.nativeProjectExtension,
    formatSchemaVersion: cfg.schemaVersion,
    platform: 'windows',
    arch: 'x86_64',
    maxRecommendedDimension: MAX_RECOMMENDED_DIMENSION,
    maxHardDimension: MAX_HARD_DIMENSION,
    offlineReady: true,
  });
}

export async function validateProjectDimensionsNative(
  width: number,
  height: number,
  layerCount: number,
  frameCount: number
): Promise<ProjectValidationResult> {
  if (isTauriRuntimeAvailable()) {
    try {
      const raw = await invoke<unknown>('validate_project_dimensions', {
        width,
        height,
        layerCount,
        frameCount,
      });
      return ProjectValidationResultSchema.parse(raw);
    } catch {
      // Fallback determinístico local
    }
  }

  return ProjectValidationResultSchema.parse(
    computeLocalProjectValidation(width, height, layerCount, frameCount)
  );
}

export async function sanitizeProjectNameNative(
  rawName: string
): Promise<{ ok: boolean; value?: string; error?: string }> {
  if (isTauriRuntimeAvailable()) {
    try {
      const sanitized = await invoke<string>('sanitize_project_name', { rawName });
      return { ok: true, value: sanitized };
    } catch (err) {
      return {
        ok: false,
        error: typeof err === 'string' ? err : 'Nome de projeto inválido.',
      };
    }
  }

  return sanitizeProjectNameLocal(rawName);
}

export async function savePxForgeProjectNative(
  filePath: string,
  content: string
): Promise<SaveFileReceipt> {
  const check = validateSafeFilePathLocal(filePath, '.pxforge');
  if (!check.ok || !check.normalizedPath) {
    throw new Error(check.error ?? 'Caminho de arquivo inválido.');
  }

  if (isTauriRuntimeAvailable()) {
    const raw = await invoke<unknown>('save_pxforge_atomic', {
      filePath: check.normalizedPath,
      content,
    });
    return SaveFileReceiptSchema.parse(raw);
  }

  const tmpKey = `${check.normalizedPath}.tmp`;
  localFileVault.set(tmpKey, content);
  const committedContent = localFileVault.get(tmpKey)!;
  localFileVault.set(check.normalizedPath, committedContent);
  localFileVault.delete(tmpKey);

  return {
    filePath: check.normalizedPath,
    bytesWritten: utf8ByteLength(content),
    atomicCommitted: true,
  };
}

export async function loadPxForgeProjectNative(filePath: string): Promise<string> {
  const check = validateSafeFilePathLocal(filePath, '.pxforge');
  if (!check.ok || !check.normalizedPath) {
    throw new Error(check.error ?? 'Caminho de arquivo inválido.');
  }

  if (isTauriRuntimeAvailable()) {
    return await invoke<string>('load_pxforge_file', {
      filePath: check.normalizedPath,
    });
  }

  const stored = localFileVault.get(check.normalizedPath);
  if (!stored) {
    throw new Error(`Arquivo .pxforge não encontrado em "${check.normalizedPath}".`);
  }
  return stored;
}

export async function exportPngNative(
  filePath: string,
  pngBytes: Uint8Array
): Promise<SaveFileReceipt> {
  const check = validateSafeFilePathLocal(filePath, '.png');
  if (!check.ok || !check.normalizedPath) {
    throw new Error(check.error ?? 'Caminho de arquivo PNG inválido.');
  }

  if (pngBytes.length < 33) {
    throw new Error('Bytes PNG inválidos ou truncados.');
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (pngBytes[i] !== PNG_SIGNATURE[i]) {
      throw new Error('Assinatura PNG inválida.');
    }
  }

  if (isTauriRuntimeAvailable()) {
    const raw = await invoke<unknown>('export_png_atomic', {
      filePath: check.normalizedPath,
      pngBytes: Array.from(pngBytes),
    });
    return SaveFileReceiptSchema.parse(raw);
  }

  localBinaryVault.set(check.normalizedPath, new Uint8Array(pngBytes));
  return {
    filePath: check.normalizedPath,
    bytesWritten: pngBytes.byteLength,
    atomicCommitted: true,
  };
}

export function getExportedPngFromLocalVault(filePath: string): Uint8Array | undefined {
  return localBinaryVault.get(filePath);
}

export async function exportGifNative(
  filePath: string,
  gifBytes: Uint8Array
): Promise<SaveFileReceipt> {
  const check = validateSafeFilePathLocal(filePath, '.gif');
  if (!check.ok || !check.normalizedPath) {
    throw new Error(check.error ?? 'Caminho de arquivo GIF inválido.');
  }
  if (gifBytes.length < 14) {
    throw new Error('Bytes GIF inválidos ou truncados.');
  }

  if (isTauriRuntimeAvailable()) {
    const raw = await invoke<unknown>('export_gif_atomic', {
      filePath: check.normalizedPath,
      gifBytes: Array.from(gifBytes),
    });
    return SaveFileReceiptSchema.parse(raw);
  }

  localBinaryVault.set(check.normalizedPath, new Uint8Array(gifBytes));
  return {
    filePath: check.normalizedPath,
    bytesWritten: gifBytes.byteLength,
    atomicCommitted: true,
  };
}

export function getExportedGifFromLocalVault(filePath: string): Uint8Array | undefined {
  return localBinaryVault.get(filePath);
}

export async function exportJsonMetadataNative(
  filePath: string,
  jsonContent: string
): Promise<SaveFileReceipt> {
  const check = validateSafeFilePathLocal(filePath, '.json');
  if (!check.ok || !check.normalizedPath) {
    throw new Error(check.error ?? 'Caminho de arquivo JSON inválido.');
  }

  if (isTauriRuntimeAvailable()) {
    const raw = await invoke<unknown>('export_json_atomic', {
      filePath: check.normalizedPath,
      jsonContent,
    });
    return SaveFileReceiptSchema.parse(raw);
  }

  localFileVault.set(check.normalizedPath, jsonContent);
  return {
    filePath: check.normalizedPath,
    bytesWritten: utf8ByteLength(jsonContent),
    atomicCommitted: true,
  };
}

export function getExportedJsonFromLocalVault(filePath: string): string | undefined {
  return localFileVault.get(filePath);
}

export async function exportAsepriteNative(
  filePath: string,
  aseBytes: Uint8Array
): Promise<SaveFileReceipt> {
  const check = validateSafeFilePathLocal(filePath, '.aseprite');
  if (!check.ok || !check.normalizedPath) {
    throw new Error(check.error ?? 'Caminho de arquivo Aseprite inválido.');
  }
  if (aseBytes.length < 128) {
    throw new Error('Bytes Aseprite inválidos ou truncados.');
  }

  if (isTauriRuntimeAvailable()) {
    const raw = await invoke<unknown>('export_aseprite_atomic', {
      filePath: check.normalizedPath,
      aseBytes: Array.from(aseBytes),
    });
    return SaveFileReceiptSchema.parse(raw);
  }

  localBinaryVault.set(check.normalizedPath, new Uint8Array(aseBytes));
  return {
    filePath: check.normalizedPath,
    bytesWritten: aseBytes.byteLength,
    atomicCommitted: true,
  };
}

export function getExportedAsepriteFromLocalVault(filePath: string): Uint8Array | undefined {
  return localBinaryVault.get(filePath);
}

export async function saveAutosaveRecoveryNative(content: string): Promise<void> {
  if (!isTauriRuntimeAvailable()) return;
  try {
    await invoke<unknown>('save_autosave_recovery_native', { content });
  } catch {
    // Fallback em localStorage/memória continua ativo
  }
}

export async function loadAutosaveRecoveryNative(): Promise<string | null> {
  if (!isTauriRuntimeAvailable()) return null;
  try {
    return await invoke<string | null>('load_autosave_recovery_native');
  } catch {
    return null;
  }
}

export async function discardAutosaveRecoveryNative(): Promise<void> {
  if (!isTauriRuntimeAvailable()) return;
  try {
    await invoke<unknown>('discard_autosave_recovery_native');
  } catch {
    // Ignora falha de limpeza nativa
  }
}
