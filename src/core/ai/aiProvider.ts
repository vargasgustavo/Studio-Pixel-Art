import {
  generateGeometricShadingSuggestion,
  generateParametricSilhouette,
  remapBufferToPaletteRamp,
  type SilhouetteCategory,
} from '../assistants/creationAssistant';
import { quantizeBufferToCount } from '../palettes/paletteFormats';
import {
  clonePixelBuffer,
  createPixelBuffer,
  getPixel,
  setPixel,
  type DirtyRect,
  type PixelBuffer,
} from '../raster/pixelBuffer';
import { applyAutoOutline } from '../raster/transforms';
import type { RGBA } from '../types';

export type AIProviderType =
  | 'disabled'
  | 'local_procedural'
  | 'remote_openai_compatible';

export interface AIProviderSettings {
  enabled: boolean;
  providerType: AIProviderType;
  endpointUrl: string;
  modelName: string;
  hasExternalConsent: boolean;
  maxCallsPerSession: number;
  callsMadeInSession: number;
}

export const DEFAULT_AI_PROVIDER_SETTINGS: AIProviderSettings = {
  enabled: false,
  providerType: 'disabled',
  endpointUrl: '',
  modelName: 'local-pixel-synthesizer-v1',
  hasExternalConsent: false,
  maxCallsPerSession: 20,
  callsMadeInSession: 0,
};

export interface AIGenerationRequest {
  prompt: string;
  width: number;
  height: number;
  maxColors: number;
  paletteColors: readonly RGBA[];
  selectionRegion?: DirtyRect | null;
  baseBuffer?: PixelBuffer;
}

export interface AICandidateSprite {
  id: string;
  prompt: string;
  variantLabel: string;
  buffer: PixelBuffer;
  estimatedCostUsd: number;
  providerName: string;
  createdAt: string;
}

/**
 * Estima o custo de uma geração quando o provedor é remoto versus local (RF-113).
 */
export function estimateAIGenerationCost(
  settings: AIProviderSettings,
  candidateCount = 2
): { estimatedCostUsd: number; currency: 'USD'; isFreeLocal: boolean } {
  if (!settings.enabled || settings.providerType !== 'remote_openai_compatible') {
    return { estimatedCostUsd: 0, currency: 'USD', isFreeLocal: true };
  }
  const costPerImage = 0.02;
  return {
    estimatedCostUsd: Number((costPerImage * Math.max(1, candidateCount)).toFixed(4)),
    currency: 'USD',
    isFreeLocal: false,
  };
}

/**
 * Pós-processa qualquer buffer candidato para garantir conformidade pixel-art:
 * 1. Ajusta para as dimensões exatas (nearest-neighbor).
 * 2. Quantiza cores para `maxColors` e/ou remapeia para `paletteColors`.
 * 3. Restringe a modificação exclusivamente a `selectionRegion` se especificada (RF-109).
 */
export function postProcessCandidateToPixelArt(params: {
  rawCandidate: PixelBuffer;
  targetWidth: number;
  targetHeight: number;
  maxColors: number;
  paletteColors?: readonly RGBA[];
  selectionRegion?: DirtyRect | null;
  existingBuffer?: PixelBuffer;
}): PixelBuffer {
  const {
    rawCandidate,
    targetWidth,
    targetHeight,
    maxColors,
    paletteColors,
    selectionRegion,
    existingBuffer,
  } = params;

  // 1. Redimensionamento nearest-neighbor determinístico para targetWidth x targetHeight
  const resized = createPixelBuffer(targetWidth, targetHeight);
  for (let y = 0; y < targetHeight; y++) {
    const srcY = Math.min(
      rawCandidate.height - 1,
      Math.floor((y / targetHeight) * rawCandidate.height)
    );
    for (let x = 0; x < targetWidth; x++) {
      const srcX = Math.min(
        rawCandidate.width - 1,
        Math.floor((x / targetWidth) * rawCandidate.width)
      );
      setPixel(resized, x, y, getPixel(rawCandidate, srcX, srcY));
    }
  }

  // 2. Quantização e alinhamento de paleta
  quantizeBufferToCount(resized, Math.max(2, Math.min(64, maxColors)));
  const paletteAligned =
    paletteColors && paletteColors.length > 0
      ? remapBufferToPaletteRamp(resized, paletteColors.slice(0, maxColors))
      : resized;

  // 3. Se houver região de seleção (RF-109), aplica apenas dentro da seleção preservando o exterior
  if (selectionRegion && existingBuffer) {
    const masked = clonePixelBuffer(existingBuffer);
    const xEnd = Math.min(targetWidth, selectionRegion.x + selectionRegion.width);
    const yEnd = Math.min(targetHeight, selectionRegion.y + selectionRegion.height);
    for (let y = Math.max(0, selectionRegion.y); y < yEnd; y++) {
      for (let x = Math.max(0, selectionRegion.x); x < xEnd; x++) {
        setPixel(masked, x, y, getPixel(paletteAligned, x, y));
      }
    }
    return masked;
  }

  return paletteAligned;
}

function inferCategoryFromPrompt(prompt: string): SilhouetteCategory {
  const lower = prompt.toLowerCase();
  if (
    lower.includes('espada') ||
    lower.includes('arma') ||
    lower.includes('machado') ||
    lower.includes('sword') ||
    lower.includes('weapon')
  ) {
    return 'weapon';
  }
  if (
    lower.includes('árvore') ||
    lower.includes('arvore') ||
    lower.includes('planta') ||
    lower.includes('tree')
  ) {
    return 'tree';
  }
  if (
    lower.includes('poção') ||
    lower.includes('pocao') ||
    lower.includes('item') ||
    lower.includes('cristal') ||
    lower.includes('escudo')
  ) {
    return 'item';
  }
  if (
    lower.includes('monstro') ||
    lower.includes('criatura') ||
    lower.includes('animal') ||
    lower.includes('slime') ||
    lower.includes('draga')
  ) {
    return 'creature';
  }
  return 'humanoid';
}

/**
 * Gera candidatos estruturados a pixel art respeitando limites de chamadas, consentimento de rede
 * e pós-processamento obrigatório (RF-107 a RF-114).
 */
export function generateAICandidatesSynthesized(
  request: AIGenerationRequest,
  settings: AIProviderSettings
): {
  ok: boolean;
  candidates: AICandidateSprite[];
  error?: string;
} {
  if (!settings.enabled || settings.providerType === 'disabled') {
    return {
      ok: false,
      candidates: [],
      error: 'A integração generativa está desabilitada. Ative o provedor opcional nas configurações do Assistente.',
    };
  }

  const trimmedPrompt = request.prompt.trim();
  if (!trimmedPrompt) {
    return {
      ok: false,
      candidates: [],
      error: 'Informe uma descrição/prompt válido para gerar candidatos.',
    };
  }

  if (settings.callsMadeInSession >= settings.maxCallsPerSession) {
    return {
      ok: false,
      candidates: [],
      error: `Limite de chamadas por sessão atingido (${settings.maxCallsPerSession}). Ajuste o orçamento nas configurações.`,
    };
  }

  if (
    settings.providerType === 'remote_openai_compatible' &&
    !settings.hasExternalConsent
  ) {
    return {
      ok: false,
      candidates: [],
      error:
        'Envio externo bloqueado: é necessário consentimento explícito antes de transmitir prompts ou imagens a provedores remotos.',
    };
  }

  const category = inferCategoryFromPrompt(trimmedPrompt);
  const costInfo = estimateAIGenerationCost(settings, 2);
  const baseColor = request.paletteColors[0] ?? { r: 245, g: 158, b: 11, a: 255 };
  const outlineColor = request.paletteColors[1] ?? { r: 18, g: 19, b: 26, a: 255 };

  // Candidato 1: Variação Heroica Sombreada + Contorno
  const raw1 = generateParametricSilhouette(request.width, request.height, {
    category,
    widthRatio: 0.65,
    heightRatio: 0.82,
    poseVariant: 'heroic',
    colorRegions: true,
    baseColor,
    paletteColors: request.paletteColors,
  });
  const shaded1 = generateGeometricShadingSuggestion(raw1, 'top_left', 40).shadedBuffer;
  applyAutoOutline(shaded1, outlineColor, 4);

  const processed1 = postProcessCandidateToPixelArt({
    rawCandidate: shaded1,
    targetWidth: request.width,
    targetHeight: request.height,
    maxColors: request.maxColors,
    paletteColors: request.paletteColors,
    selectionRegion: request.selectionRegion,
    existingBuffer: request.baseBuffer,
  });

  // Candidato 2: Variação Compacta / Estilizada
  const raw2 = generateParametricSilhouette(request.width, request.height, {
    category,
    widthRatio: 0.58,
    heightRatio: 0.76,
    poseVariant: 'compact',
    colorRegions: true,
    baseColor,
    paletteColors: request.paletteColors,
  });
  const shaded2 = generateGeometricShadingSuggestion(raw2, 'top_right', 35).shadedBuffer;
  applyAutoOutline(shaded2, outlineColor, 4);

  const processed2 = postProcessCandidateToPixelArt({
    rawCandidate: shaded2,
    targetWidth: request.width,
    targetHeight: request.height,
    maxColors: request.maxColors,
    paletteColors: request.paletteColors,
    selectionRegion: request.selectionRegion,
    existingBuffer: request.baseBuffer,
  });

  const nowIso = new Date().toISOString();
  const candidates: AICandidateSprite[] = [
    {
      id: `ai-cand-${Date.now()}-1`,
      prompt: trimmedPrompt,
      variantLabel: 'Candidato A (Proporção Heroica)',
      buffer: processed1,
      estimatedCostUsd: Number((costInfo.estimatedCostUsd / 2).toFixed(4)),
      providerName: settings.modelName,
      createdAt: nowIso,
    },
    {
      id: `ai-cand-${Date.now()}-2`,
      prompt: trimmedPrompt,
      variantLabel: 'Candidato B (Proporção Compacta)',
      buffer: processed2,
      estimatedCostUsd: Number((costInfo.estimatedCostUsd / 2).toFixed(4)),
      providerName: settings.modelName,
      createdAt: nowIso,
    },
  ];

  return { ok: true, candidates };
}
