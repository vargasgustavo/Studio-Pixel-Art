import {
  generateAICandidatesSynthesized,
  type AIProviderSettings,
} from '../../core/ai/aiProvider';
import {
  analyzeAnimationStability,
  ANIMATION_TEMPLATES,
  buildFrameDiffBuffer,
  generateAnimationCycleFrames,
  generateDiscreteInBetweenBuffer,
} from '../../core/assistants/animationAssistant';
import {
  analyzePixelArtIssues,
  buildProposedCorrectionsBuffer,
  generateGeometricShadingSuggestion,
  generateParametricSilhouette,
  remapBufferToPaletteRamp,
} from '../../core/assistants/creationAssistant';
import {
  createDocumentSnapshotCommand,
  createRasterPatchCommand,
} from '../../core/commands/commandHistory';
import {
  captureDocumentSnapshot,
  clampTagsToFrameCount,
  getOrCreateCel,
  pruneOrphanCels,
  restoreDocumentSnapshot,
  type AnimationTagModel,
  type SpriteDocumentSnapshot,
} from '../../core/document/spriteDocument';
import {
  computeAspectLockedCropRect,
  convertImageBufferToPixelArt,
  extractPaletteFromReferenceBuffer,
  generateSampleRealImage,
  hasAspectRatioMismatch,
  IMAGE_CONVERSION_PRESETS,
  type ImageToPixelArtOptions,
} from '../../core/raster/imageReference';
import {
  blitReferenceBufferOntoTarget,
  buildAutoDrawStrokeSequence,
  decomposeBufferIntoSmartLayers,
  IDLE_REFERENCE_AUTO_DRAW_PROGRESS,
  type AutoDrawPixelStep,
  type ReferenceDrawSettings,
} from '../../core/raster/referenceAutoDraw';
import { blitReferenceStampedOntoTarget } from '../../core/raster/proTools';
import {
  clearPixelBuffer,
  clonePixelBuffer,
  createPixelBuffer,
  extractSubBuffer,
  getPixel,
  setPixel,
  type DirtyRect,
} from '../../core/raster/pixelBuffer';
import { translateBufferRegion } from '../../core/raster/transforms';
import type { FrameSummary, LayerSummary, PalettePreset } from '../../core/types';
import { computeLocalProjectValidation } from '../../services/tauriBridge';
import {
  bumpEditSequence,
  editorRuntime,
  nextUniqueId,
  recompositeCurrentFrame,
} from '../editorRuntime';
import type { EditorSliceCreator, EditorState } from './types';

export type AssistantsReferenceActions = Pick<
  EditorState,
  | 'runPixelArtDiagnostics'
  | 'previewSilhouetteTemplate'
  | 'previewAutoFixIssues'
  | 'previewShadingSuggestion'
  | 'previewPaletteAlternative'
  | 'acceptAssistantProposal'
  | 'rejectAssistantProposal'
  | 'applyAnimationTemplate'
  | 'insertDiscreteInBetweenFrame'
  | 'runAnimationStabilityAnalysis'
  | 'stabilizeFramesGroundLine'
  | 'previewFrameDiffWithPrevious'
  | 'configureAIProvider'
  | 'generateAICandidatesFromPrompt'
  | 'previewAICandidate'
  | 'acceptAICandidate'
  | 'clearAICandidates'
  | 'loadReferenceImageBuffer'
  | 'loadSampleReferenceImage'
  | 'updateReferenceImageOptions'
  | 'setReferenceCropDialogOpen'
  | 'resetReferenceCrop'
  | 'applyReferenceConversionPreset'
  | 'extractReferencePaletteToStudio'
  | 'setReferenceDisplayMode'
  | 'setReferenceSourceMode'
  | 'setReferenceOpacity'
  | 'updateReferenceDrawSettings'
  | 'drawReferenceToCanvas'
  | 'startAnimatedReferenceAutoDraw'
  | 'finishAnimatedReferenceAutoDraw'
  | 'cancelAnimatedReferenceAutoDraw'
  | 'applyReferenceAsEditableLayer'
  | 'clearReferenceImage'
>;

interface ActiveAutoDrawSession {
  timerId: ReturnType<typeof setInterval> | null;
  before: SpriteDocumentSnapshot;
  steps: AutoDrawPixelStep[];
  cursor: number;
  targetFrameIds: string[];
  singleLayerId: string | null;
  separatedLayerIds: { outline: string; shading: string; base: string } | null;
  finalActiveLayerId: string;
  commandLabel: string;
  settings: ReferenceDrawSettings;
  usedFallbackLayer: boolean;
}

let activeAutoDrawSession: ActiveAutoDrawSession | null = null;

function stopAutoDrawTimer(): void {
  if (activeAutoDrawSession?.timerId !== null && activeAutoDrawSession?.timerId !== undefined) {
    clearInterval(activeAutoDrawSession.timerId);
    activeAutoDrawSession.timerId = null;
  }
}

function getStageLabelForBucket(bucket: AutoDrawPixelStep['bucket']): string {
  if (bucket === 'outline') return 'Contorno / Lineart';
  if (bucket === 'shading') return 'Sombras & Luzes';
  return 'Cores Base';
}

export const createAssistantsReferenceSlice: EditorSliceCreator<AssistantsReferenceActions> = (
  set,
  get
) => ({
  runPixelArtDiagnostics: () => {
    const state = get();
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const report = analyzePixelArtIssues(activeCel.buffer);
    set({
      assistantAnalysisReport: report,
      statusMessage: `Análise concluída: ${report.totalIssues} ocorrência(s) identificada(s).`,
    });
    return report;
  },

  previewSilhouetteTemplate: ({
    category,
    widthRatio = 0.65,
    heightRatio = 0.8,
    poseVariant = 'standard',
    colorRegions = true,
  }) => {
    const state = get();
    const activePalette =
      state.palettes.find((p) => p.id === state.activePaletteId) ?? state.palettes[0];

    const generated = generateParametricSilhouette(state.width, state.height, {
      category,
      widthRatio,
      heightRatio,
      poseVariant,
      colorRegions,
      baseColor: state.primaryColor,
      paletteColors: activePalette ? activePalette.colors : [state.primaryColor],
    });

    editorRuntime.assistantPreviewBuffer = generated;
    if (
      editorRuntime.overlayPixelBuffer.width !== state.width ||
      editorRuntime.overlayPixelBuffer.height !== state.height
    ) {
      editorRuntime.overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    editorRuntime.overlayPixelBuffer.data.set(generated.data);

    set((prev) => ({
      hasAssistantProposal: true,
      assistantProposalLabel: `Silhueta (${category})`,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Preview não destrutivo gerado: Silhueta "${category}". Aceite ou descarte no Assistente.`,
    }));
  },

  previewAutoFixIssues: (selectedTypes) => {
    const state = get();
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const report = state.assistantAnalysisReport ?? analyzePixelArtIssues(activeCel.buffer);
    const { correctedBuffer, modifiedCount } = buildProposedCorrectionsBuffer(
      activeCel.buffer,
      report,
      selectedTypes
    );

    editorRuntime.assistantPreviewBuffer = correctedBuffer;
    if (
      editorRuntime.overlayPixelBuffer.width !== state.width ||
      editorRuntime.overlayPixelBuffer.height !== state.height
    ) {
      editorRuntime.overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    editorRuntime.overlayPixelBuffer.data.set(correctedBuffer.data);

    set((prev) => ({
      assistantAnalysisReport: report,
      hasAssistantProposal: true,
      assistantProposalLabel: `Correção de Contorno/Ruído (${modifiedCount}px)`,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Preview de correção pronto (${modifiedCount} pixel(s) ajustado(s)).`,
    }));
    return modifiedCount;
  },

  previewShadingSuggestion: (direction = 'top_left', intensity = 38) => {
    const state = get();
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const { shadedBuffer, shadedPixelCount } = generateGeometricShadingSuggestion(
      activeCel.buffer,
      direction,
      intensity
    );

    editorRuntime.assistantPreviewBuffer = shadedBuffer;
    if (
      editorRuntime.overlayPixelBuffer.width !== state.width ||
      editorRuntime.overlayPixelBuffer.height !== state.height
    ) {
      editorRuntime.overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    editorRuntime.overlayPixelBuffer.data.set(shadedBuffer.data);

    set((prev) => ({
      hasAssistantProposal: true,
      assistantProposalLabel: `Sombreamento (${direction})`,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Preview de luz/sombra gerado (${shadedPixelCount} pixels de borda sombreados).`,
    }));
    return shadedPixelCount;
  },

  previewPaletteAlternative: (targetPaletteId) => {
    const state = get();
    const targetPalette = state.palettes.find((p) => p.id === targetPaletteId);
    if (!targetPalette) return;

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const remapped = remapBufferToPaletteRamp(activeCel.buffer, targetPalette.colors);

    editorRuntime.assistantPreviewBuffer = remapped;
    if (
      editorRuntime.overlayPixelBuffer.width !== state.width ||
      editorRuntime.overlayPixelBuffer.height !== state.height
    ) {
      editorRuntime.overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    editorRuntime.overlayPixelBuffer.data.set(remapped.data);

    set((prev) => ({
      hasAssistantProposal: true,
      assistantProposalLabel: `Alternativa de Paleta (${targetPalette.name})`,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Preview de rampa de cores "${targetPalette.name}" pronto.`,
    }));
  },

  acceptAssistantProposal: () => {
    const state = get();
    const previewBuf = editorRuntime.assistantPreviewBuffer;
    if (!previewBuf) return false;

    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de aplicar a proposta.' });
      return false;
    }

    if (
      previewBuf.width !== editorRuntime.currentDocument.width ||
      previewBuf.height !== editorRuntime.currentDocument.height
    ) {
      editorRuntime.assistantPreviewBuffer = null;
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
      set((prev) => ({
        hasAssistantProposal: false,
        assistantProposalLabel: null,
        overlayRevision: prev.overlayRevision + 1,
        statusMessage: 'A proposta anterior foi descartada porque as dimensões do canvas mudaram.',
      }));
      return false;
    }

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const fullRect: DirtyRect = {
      x: 0,
      y: 0,
      width: editorRuntime.currentDocument.width,
      height: editorRuntime.currentDocument.height,
    };

    activeCel.buffer.data.set(previewBuf.data);
    clearPixelBuffer(editorRuntime.overlayPixelBuffer);
    const label = state.assistantProposalLabel ?? 'Proposta do Assistente';
    editorRuntime.assistantPreviewBuffer = null;

    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'ApplyAssistantProposalCommand',
        label: `Aplicar ${label}`,
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: fullRect,
          before: extractSubBuffer(beforeClone, fullRect),
          after: extractSubBuffer(activeCel.buffer, fullRect),
        },
      })
    );

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    const updatedReport = analyzePixelArtIssues(activeCel.buffer);

    set((prev) => ({
      isDirty: true,
      lastDirtyRect: fullRect,
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      assistantAnalysisReport: updatedReport,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `${label} aceita e consolidada com suporte a Undo/Redo.`,
    }));
    return true;
  },

  rejectAssistantProposal: () => {
    editorRuntime.assistantPreviewBuffer = null;
    clearPixelBuffer(editorRuntime.overlayPixelBuffer);
    set((prev) => ({
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: 'Proposta do assistente descartada sem alterar a arte original.',
    }));
  },

  applyAnimationTemplate: (templateId, amplitude = 1) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      const msg = 'Desbloqueie a camada ativa antes de gerar animação assistida.';
      set({ statusMessage: msg });
      return { ok: false, error: msg };
    }

    const sourceCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const generation = generateAnimationCycleFrames(sourceCel.buffer, templateId, amplitude);
    if (!generation.applicable || generation.frames.length === 0) {
      const err = generation.reason ?? 'Template não aplicável ao quadro atual.';
      set({ statusMessage: err });
      return { ok: false, error: err };
    }

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const templateDef = ANIMATION_TEMPLATES.find((t) => t.id === templateId);
    const newFrames: FrameSummary[] = generation.frames.map((gen, idx) => ({
      id: idx === 0 ? state.activeFrameId : nextUniqueId(`frame-${templateId}`),
      index: idx,
      durationMs: gen.durationMs,
      tag: templateId,
    }));

    // Limpa cels órfãos anteriores e reconstrói os frames do ciclo preservando as demais camadas
    const oldFrames = [...editorRuntime.currentDocument.frames];
    editorRuntime.currentDocument.frames = newFrames;

    for (let idx = 0; idx < newFrames.length; idx++) {
      const frame = newFrames[idx]!;
      const genFrame = generation.frames[idx]!;

      for (const layer of editorRuntime.currentDocument.layers) {
        const cel = getOrCreateCel(editorRuntime.currentDocument, layer.id, frame.id);
        if (layer.id === state.activeLayerId) {
          cel.buffer.data.set(genFrame.buffer.data);
        } else if (oldFrames[0]) {
          // Propaga camada de fundo/referência estática para todos os frames do ciclo
          const refCel = getOrCreateCel(editorRuntime.currentDocument, layer.id, oldFrames[0].id);
          cel.buffer.data.set(refCel.buffer.data);
        }
      }
    }

    const tagModel: AnimationTagModel = {
      id: nextUniqueId(`tag-${templateId}`),
      name: templateId,
      fromFrameIndex: 0,
      toFrameIndex: newFrames.length - 1,
      direction: 'forward',
    };
    editorRuntime.currentDocument.tags = [
      ...editorRuntime.currentDocument.tags.filter((t) => t.name !== templateId),
      tagModel,
    ];
    pruneOrphanCels(editorRuntime.currentDocument);
    clampTagsToFrameCount(editorRuntime.currentDocument);
    bumpEditSequence();

    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      newFrames[0]!.id
    );
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'ApplyAnimationTemplateCommand',
        label: `Aplicar Template de Animação "${templateDef?.name ?? templateId}"`,
        before,
        after,
      })
    );

    recompositeCurrentFrame(newFrames[0]!.id, state.onionSkinConfig);

    set((prev) => ({
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      tags: editorRuntime.currentDocument.tags.map((t) => ({ ...t })),
      activeFrameId: newFrames[0]!.id,
      selectedFrameIds: [newFrames[0]!.id],
      activeTagId: tagModel.id,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: `Ciclo "${templateDef?.name ?? templateId}" gerado (${newFrames.length} frames editáveis).`,
    }));

    return { ok: true, framesGenerated: newFrames.length };
  },

  insertDiscreteInBetweenFrame: () => {
    const state = get();
    if (editorRuntime.currentDocument.frames.length < 2) {
      const msg = 'São necessários pelo menos 2 frames para gerar um quadro intermediário.';
      set({ statusMessage: msg });
      return { ok: false, error: msg };
    }

    const currIdx = editorRuntime.currentDocument.frames.findIndex((f) => f.id === state.activeFrameId);
    const safeIdx = currIdx === -1 ? 0 : currIdx;
    const nextIdx = (safeIdx + 1) % editorRuntime.currentDocument.frames.length;

    const frameA = editorRuntime.currentDocument.frames[safeIdx]!;
    const frameB = editorRuntime.currentDocument.frames[nextIdx]!;

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const newFrameId = nextUniqueId('frame-inbetween');
    const avgDuration = Math.round((frameA.durationMs + frameB.durationMs) / 2);
    const inBetweenFrame: FrameSummary = {
      id: newFrameId,
      index: safeIdx + 1,
      durationMs: avgDuration,
    };

    const rawFrames = [...editorRuntime.currentDocument.frames];
    rawFrames.splice(safeIdx + 1, 0, inBetweenFrame);
    editorRuntime.currentDocument.frames = rawFrames.map((f, index) => ({ ...f, index }));

    for (const layer of editorRuntime.currentDocument.layers) {
      const celA = getOrCreateCel(editorRuntime.currentDocument, layer.id, frameA.id);
      const celB = getOrCreateCel(editorRuntime.currentDocument, layer.id, frameB.id);
      const midCel = getOrCreateCel(editorRuntime.currentDocument, layer.id, newFrameId);
      if (layer.locked) {
        midCel.buffer.data.set(celA.buffer.data);
      } else {
        const interpolated = generateDiscreteInBetweenBuffer(celA.buffer, celB.buffer, 0.5);
        midCel.buffer.data.set(interpolated.data);
      }
    }

    clampTagsToFrameCount(editorRuntime.currentDocument);
    bumpEditSequence();

    const after = captureDocumentSnapshot(editorRuntime.currentDocument, state.activeLayerId, newFrameId);
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'InsertInBetweenFrameCommand',
        label: `Inserir Frame Intermediário (#${safeIdx + 1} → #${nextIdx + 1})`,
        before,
        after,
      })
    );

    recompositeCurrentFrame(newFrameId, state.onionSkinConfig);

    set((prev) => ({
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      activeFrameId: newFrameId,
      selectedFrameIds: [newFrameId],
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: `Frame intermediário discreto inserido na posição #${safeIdx + 2}.`,
    }));

    return { ok: true, newFrameId };
  },

  runAnimationStabilityAnalysis: () => {
    const state = get();
    const frameBuffers = editorRuntime.currentDocument.frames.map((f) => ({
      id: f.id,
      buffer: getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, f.id).buffer,
    }));

    const report = analyzeAnimationStability(frameBuffers);
    set({
      stabilityReport: report,
      statusMessage: report.isConsistent
        ? 'Análise de estabilidade: Ciclo 100% alinhado e consistente!'
        : `Análise de estabilidade: ${report.anomalies.length} variação(ões) detectada(s).`,
    });
    return report;
  },

  stabilizeFramesGroundLine: () => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de estabilizar a linha dos pés.' });
      return 0;
    }
    const report = get().runAnimationStabilityAnalysis();
    const jitterAnomalies = report.anomalies.filter(
      (a) => a.type === 'foot_jitter' && a.suggestedDy !== 0
    );

    if (jitterAnomalies.length === 0) {
      set({ statusMessage: 'Todos os frames já estão alinhados à linha de base dos pés.' });
      return 0;
    }

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    for (const anomaly of jitterAnomalies) {
      const targetFrame = editorRuntime.currentDocument.frames[anomaly.frameIndex];
      if (!targetFrame) continue;
      const cel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, targetFrame.id);
      translateBufferRegion(cel.buffer, 0, anomaly.suggestedDy);
    }

    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'StabilizeAnimationGroundLineCommand',
        label: `Estabilizar Linha dos Pés (${jitterAnomalies.length} frame(s))`,
        before,
        after,
      })
    );

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    const updatedReport = get().runAnimationStabilityAnalysis();

    set((prev) => ({
      isDirty: true,
      stabilityReport: updatedReport,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `${jitterAnomalies.length} frame(s) estabilizado(s) na linha de base Y=${report.referenceGroundY}.`,
    }));

    return jitterAnomalies.length;
  },

  previewFrameDiffWithPrevious: () => {
    const state = get();
    const currIdx = editorRuntime.currentDocument.frames.findIndex((f) => f.id === state.activeFrameId);
    const prevIdx =
      currIdx > 0 ? currIdx - 1 : Math.max(0, editorRuntime.currentDocument.frames.length - 1);

    const prevFrame = editorRuntime.currentDocument.frames[prevIdx];
    const currFrame = editorRuntime.currentDocument.frames[currIdx >= 0 ? currIdx : 0];
    if (!prevFrame || !currFrame) return 0;

    const prevCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, prevFrame.id);
    const currCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, currFrame.id);

    const { diffBuffer, changedPixelsCount } = buildFrameDiffBuffer(
      prevCel.buffer,
      currCel.buffer
    );

    if (
      editorRuntime.overlayPixelBuffer.width !== state.width ||
      editorRuntime.overlayPixelBuffer.height !== state.height
    ) {
      editorRuntime.overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    editorRuntime.overlayPixelBuffer.data.set(diffBuffer.data);
    editorRuntime.assistantPreviewBuffer = null;

    set((prev) => ({
      hasAssistantProposal: true,
      assistantProposalLabel: `Diff View (${changedPixelsCount}px alterados)`,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Diff View: ${changedPixelsCount} pixel(s) alterados entre Frame #${prevIdx + 1} e Frame #${currIdx + 1} (Verde=Novo, Vermelho=Removido).`,
    }));
    return changedPixelsCount;
  },


  configureAIProvider: (partial) =>
    set((state) => {
      const nextSettings: AIProviderSettings = {
        ...state.aiSettings,
        ...partial,
      };
      return {
        aiSettings: nextSettings,
        statusMessage: nextSettings.enabled
          ? `Provedor generativo opcional ativo (${nextSettings.providerType}).`
          : 'Integração de IA generativa desabilitada (100% offline).',
      };
    }),

  generateAICandidatesFromPrompt: (prompt, maxColors = 16) => {
    const state = get();
    const activePalette =
      state.palettes.find((p) => p.id === state.activePaletteId) ?? state.palettes[0];
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);

    const outcome = generateAICandidatesSynthesized(
      {
        prompt,
        width: state.width,
        height: state.height,
        maxColors,
        paletteColors: activePalette ? activePalette.colors : [state.primaryColor],
        selectionRegion: state.selectionRect,
        baseBuffer: activeCel.buffer,
      },
      state.aiSettings
    );

    if (!outcome.ok) {
      set({ statusMessage: outcome.error ?? 'Falha ao gerar candidatos de IA.' });
      return { ok: false, count: 0, error: outcome.error };
    }

    set((prev) => ({
      aiCandidates: outcome.candidates,
      aiSettings: {
        ...prev.aiSettings,
        callsMadeInSession: prev.aiSettings.callsMadeInSession + 1,
      },
      statusMessage: `${outcome.candidates.length} candidato(s) gerado(s) para revisão não destrutiva.`,
    }));

    return { ok: true, count: outcome.candidates.length };
  },

  previewAICandidate: (candidateId) => {
    const state = get();
    const found = state.aiCandidates.find((c) => c.id === candidateId);
    if (!found) return false;

    editorRuntime.assistantPreviewBuffer = clonePixelBuffer(found.buffer);
    if (
      editorRuntime.overlayPixelBuffer.width !== state.width ||
      editorRuntime.overlayPixelBuffer.height !== state.height
    ) {
      editorRuntime.overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    editorRuntime.overlayPixelBuffer.data.set(found.buffer.data);

    set((prev) => ({
      hasAssistantProposal: true,
      assistantProposalLabel: found.variantLabel,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Visualizando "${found.variantLabel}" em preview não destrutivo.`,
    }));
    return true;
  },

  acceptAICandidate: (candidateId, asNewLayer = true) => {
    const state = get();
    const found = state.aiCandidates.find((c) => c.id === candidateId);
    if (!found) return false;

    if (!asNewLayer) {
      const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
      if (!activeLayer || activeLayer.locked) {
        set({ statusMessage: 'Desbloqueie a camada ativa antes de aplicar o candidato.' });
        return false;
      }
    }

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    let targetLayerId = state.activeLayerId;
    if (asNewLayer) {
      const newLayer: LayerSummary = {
        id: nextUniqueId('layer-ai'),
        name: `IA: ${found.variantLabel}`,
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      };
      editorRuntime.currentDocument.layers = [newLayer, ...editorRuntime.currentDocument.layers];
      for (const frame of editorRuntime.currentDocument.frames) {
        getOrCreateCel(editorRuntime.currentDocument, newLayer.id, frame.id);
      }
      targetLayerId = newLayer.id;
    }

    const targetCel = getOrCreateCel(editorRuntime.currentDocument, targetLayerId, state.activeFrameId);
    const copyW = Math.min(editorRuntime.currentDocument.width, found.buffer.width);
    const copyH = Math.min(editorRuntime.currentDocument.height, found.buffer.height);
    clearPixelBuffer(targetCel.buffer);
    for (let y = 0; y < copyH; y++) {
      for (let x = 0; x < copyW; x++) {
        setPixel(targetCel.buffer, x, y, getPixel(found.buffer, x, y));
      }
    }
    bumpEditSequence();

    editorRuntime.assistantPreviewBuffer = null;
    clearPixelBuffer(editorRuntime.overlayPixelBuffer);

    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      targetLayerId,
      state.activeFrameId
    );
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'AcceptAICandidateCommand',
        label: `Importar Candidato IA (${found.variantLabel})`,
        before,
        after,
      })
    );

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: targetLayerId,
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      acceptedAIHistory: [
        {
          id: found.id,
          prompt: found.prompt,
          variantLabel: found.variantLabel,
          acceptedAt: new Date().toISOString(),
        },
        ...prev.acceptedAIHistory,
      ],
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: `Candidato "${found.variantLabel}" importado como camada editável (reversível via Undo).`,
    }));

    return true;
  },

  clearAICandidates: () => {
    editorRuntime.assistantPreviewBuffer = null;
    clearPixelBuffer(editorRuntime.overlayPixelBuffer);
    set((prev) => ({
      aiCandidates: [],
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: 'Candidatos de IA descartados.',
    }));
  },


  loadReferenceImageBuffer: (
    buffer,
    name = 'Imagem_Referencia',
    displayMode,
    openCropperOnMismatch = false
  ) => {
    const state = get();
    const activePal =
      state.palettes.find((p) => p.id === state.activePaletteId) ?? state.palettes[0];
    const opts: ImageToPixelArtOptions = {
      ...state.referenceImage.options,
      cropZoom: 1.0,
      cropCenterX: 0.5,
      cropCenterY: 0.5,
    };

    const mismatch = hasAspectRatioMismatch(
      buffer.width,
      buffer.height,
      editorRuntime.currentDocument.width,
      editorRuntime.currentDocument.height
    );
    const cropRect = computeAspectLockedCropRect(
      buffer.width,
      buffer.height,
      editorRuntime.currentDocument.width,
      editorRuntime.currentDocument.height,
      opts.cropZoom,
      opts.cropCenterX,
      opts.cropCenterY
    );
    const pixelated = convertImageBufferToPixelArt(
      buffer,
      editorRuntime.currentDocument.width,
      editorRuntime.currentDocument.height,
      opts,
      activePal?.colors ?? [],
      cropRect
    );

    const nextMode =
      displayMode ??
      (state.referenceImage.displayMode === 'off' ? 'both' : state.referenceImage.displayMode);

    set({
      referenceImage: {
        ...state.referenceImage,
        hasReference: true,
        name,
        originalBuffer: clonePixelBuffer(buffer),
        pixelatedBuffer: pixelated,
        effectiveCropRect: cropRect,
        hasAspectMismatch: mismatch,
        isCropDialogOpen: openCropperOnMismatch && mismatch,
        displayMode: nextMode,
        options: opts,
      },
      statusMessage: mismatch
        ? `Imagem "${name}" (${buffer.width}×${buffer.height}) recortada proporcionalmente (${cropRect.width}×${cropRect.height}) e convertida para ${editorRuntime.currentDocument.width}×${editorRuntime.currentDocument.height} células sem deformação.`
        : `Imagem "${name}" (${buffer.width}×${buffer.height}) convertida para Pixel Art (${editorRuntime.currentDocument.width}×${editorRuntime.currentDocument.height}).`,
    });

    if (state.referenceDrawSettings.autoDrawOnImport) {
      get().drawReferenceToCanvas();
    }
  },

  loadSampleReferenceImage: (preset, displayMode) => {
    const labels: Record<'portrait' | 'landscape' | 'crystal', string> = {
      portrait: 'Retrato_Cavaleiro_16x9',
      landscape: 'Paisagem_Crepusculo_16x9',
      crystal: 'Cristal_Arcano_3D',
    };
    // Usa 160x90 (proporção 16:9 equivalente a 1920x1080) para demonstrar recorte proporcional sem distorção
    const sampleBuf =
      preset === 'crystal'
        ? generateSampleRealImage(preset, 96, 96)
        : generateSampleRealImage(preset, 160, 90);
    get().loadReferenceImageBuffer(sampleBuf, labels[preset], displayMode, false);
  },

  updateReferenceImageOptions: (partial) => {
    const state = get();
    const nextOptions: ImageToPixelArtOptions = {
      ...state.referenceImage.options,
      ...partial,
    };

    const orig = state.referenceImage.originalBuffer;
    if (!orig) {
      set({
        referenceImage: {
          ...state.referenceImage,
          options: nextOptions,
        },
      });
      return;
    }

    const mismatch = hasAspectRatioMismatch(
      orig.width,
      orig.height,
      editorRuntime.currentDocument.width,
      editorRuntime.currentDocument.height
    );
    const cropRect = computeAspectLockedCropRect(
      orig.width,
      orig.height,
      editorRuntime.currentDocument.width,
      editorRuntime.currentDocument.height,
      nextOptions.cropZoom,
      nextOptions.cropCenterX,
      nextOptions.cropCenterY
    );

    const activePal =
      state.palettes.find((p) => p.id === state.activePaletteId) ?? state.palettes[0];
    const pixelated = convertImageBufferToPixelArt(
      orig,
      editorRuntime.currentDocument.width,
      editorRuntime.currentDocument.height,
      nextOptions,
      activePal?.colors ?? [],
      cropRect
    );

    set({
      referenceImage: {
        ...state.referenceImage,
        options: nextOptions,
        effectiveCropRect: cropRect,
        hasAspectMismatch: mismatch,
        pixelatedBuffer: pixelated,
      },
      statusMessage: `Enquadramento (${cropRect.width}×${cropRect.height} @ ${cropRect.x},${cropRect.y}) convertido para ${editorRuntime.currentDocument.width}×${editorRuntime.currentDocument.height} células.`,
    });
  },

  setReferenceCropDialogOpen: (open) =>
    set((state) => ({
      referenceImage: {
        ...state.referenceImage,
        isCropDialogOpen: open,
      },
    })),

  resetReferenceCrop: () => {
    get().updateReferenceImageOptions({
      cropZoom: 1.0,
      cropCenterX: 0.5,
      cropCenterY: 0.5,
    });
  },

  applyReferenceConversionPreset: (presetId) => {
    const preset = IMAGE_CONVERSION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    get().updateReferenceImageOptions(preset.options);
    set({
      statusMessage: `Perfil de conversão aplicado: ${preset.label}.`,
    });
  },

  extractReferencePaletteToStudio: () => {
    const state = get();
    const pixBuf = state.referenceImage.pixelatedBuffer;
    if (!pixBuf) return null;

    const extractedColors = extractPaletteFromReferenceBuffer(
      pixBuf,
      state.referenceImage.options.maxColors
    );
    if (extractedColors.length === 0) return null;

    const cleanName = state.referenceImage.name || 'Imagem';
    const newPalette: PalettePreset = {
      id: nextUniqueId('pal-ref'),
      name: `Ref: ${cleanName}`,
      author: 'PixelForge PDI',
      license: 'Custom',
      colors: extractedColors,
    };

    bumpEditSequence();
    editorRuntime.currentDocument.activePaletteId = newPalette.id;
    set((prev) => ({
      palettes: [newPalette, ...prev.palettes],
      activePaletteId: newPalette.id,
      primaryColor: extractedColors[Math.floor(extractedColors.length / 2)] ?? prev.primaryColor,
      isDirty: true,
      statusMessage: `Paleta "${newPalette.name}" (${extractedColors.length} cores) extraída da imagem e ativada no estúdio!`,
    }));

    return newPalette;
  },

  setReferenceDisplayMode: (mode) =>
    set((state) => ({
      referenceImage: {
        ...state.referenceImage,
        displayMode: mode,
      },
      statusMessage:
        mode === 'underlay'
          ? 'Referência posicionada POR BAIXO do quadro de pixel para desenhar por cima.'
          : mode === 'side_by_side'
            ? 'Referência posicionada DO LADO do quadro de pixel.'
            : mode === 'both'
              ? 'Referência exibida DO LADO e POR BAIXO do quadro de pixel.'
              : 'Guia de imagem de referência ocultada.',
    })),

  setReferenceSourceMode: (mode) =>
    set((state) => ({
      referenceImage: {
        ...state.referenceImage,
        sourceMode: mode,
      },
      statusMessage:
        mode === 'pixelated'
          ? 'Exibindo referência transformada em Pixel Art.'
          : 'Exibindo imagem de referência original.',
    })),

  setReferenceOpacity: (opacity) =>
    set((state) => ({
      referenceImage: {
        ...state.referenceImage,
        opacity: Math.max(10, Math.min(100, Math.round(opacity))),
      },
    })),

  updateReferenceDrawSettings: (partial) =>
    set((state) => ({
      referenceDrawSettings: {
        ...state.referenceDrawSettings,
        ...partial,
      },
    })),

  drawReferenceToCanvas: (overrideSettings) => {
    // Se houver auto-desenho animado em andamento, conclui antes de nova operação
    if (activeAutoDrawSession) {
      get().finishAnimatedReferenceAutoDraw();
    }

    const state = get();
    const pixBuf = state.referenceImage.pixelatedBuffer;
    if (!pixBuf) return false;

    const settings: ReferenceDrawSettings = {
      ...state.referenceDrawSettings,
      ...overrideSettings,
    };

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const refLabel = state.referenceImage.name || 'Imagem';
    const targetFrameIds = settings.applyToAllFrames
      ? editorRuntime.currentDocument.frames.map((f) => f.id)
      : [state.activeFrameId];

    let finalActiveLayerId = state.activeLayerId;
    let commandLabel = `Desenhar Referência "${refLabel}" no Quadro`;
    let statusMsg = '';
    let usedFallbackLayer = false;

    const applyStampOrFull = (
      src: typeof pixBuf,
      dst: typeof pixBuf,
      mode: 'merge' | 'replace'
    ) => {
      if ((settings.stampScalePercent ?? 100) < 100) {
        blitReferenceStampedOntoTarget(src, dst, {
          scalePercent: settings.stampScalePercent,
          offsetXPercent: settings.stampOffsetXPercent,
          offsetYPercent: settings.stampOffsetYPercent,
          merge: mode === 'merge',
        });
      } else {
        blitReferenceBufferOntoTarget(src, dst, mode);
      }
    };

    if (settings.target === 'separated_layers') {
      const smart = decomposeBufferIntoSmartLayers(pixBuf);
      const outlineId = nextUniqueId('layer-ref-outline');
      const shadingId = nextUniqueId('layer-ref-shading');
      const baseId = nextUniqueId('layer-ref-base');

      const outlineLayer: LayerSummary = {
        id: outlineId,
        name: `Contorno (${refLabel})`,
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      };
      const shadingLayer: LayerSummary = {
        id: shadingId,
        name: `Sombras & Luzes (${refLabel})`,
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      };
      const baseLayer: LayerSummary = {
        id: baseId,
        name: `Cores Base (${refLabel})`,
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      };

      editorRuntime.currentDocument.layers = [
        outlineLayer,
        shadingLayer,
        baseLayer,
        ...editorRuntime.currentDocument.layers,
      ];
      for (const frame of editorRuntime.currentDocument.frames) {
        getOrCreateCel(editorRuntime.currentDocument, outlineId, frame.id);
        getOrCreateCel(editorRuntime.currentDocument, shadingId, frame.id);
        getOrCreateCel(editorRuntime.currentDocument, baseId, frame.id);
      }
      for (const fid of targetFrameIds) {
        applyStampOrFull(
          smart.outline,
          getOrCreateCel(editorRuntime.currentDocument, outlineId, fid).buffer,
          'replace'
        );
        applyStampOrFull(
          smart.shading,
          getOrCreateCel(editorRuntime.currentDocument, shadingId, fid).buffer,
          'replace'
        );
        applyStampOrFull(
          smart.base,
          getOrCreateCel(editorRuntime.currentDocument, baseId, fid).buffer,
          'replace'
        );
      }

      finalActiveLayerId = smart.counts.outline > 0 ? outlineId : baseId;
      commandLabel = `Desenhar Referência em 3 Camadas ("${refLabel}")`;
      statusMsg = `Referência desenhada em 3 camadas: Contorno (${smart.counts.outline}px), Base (${smart.counts.base}px) e Sombras/Luzes (${smart.counts.shading}px)!`;
    } else if (
      settings.target === 'active_layer_merge' ||
      settings.target === 'active_layer_replace'
    ) {
      const currentLayer = editorRuntime.currentDocument.layers.find(
        (l) => l.id === state.activeLayerId
      );
      if (!currentLayer || currentLayer.locked) {
        usedFallbackLayer = true;
        const newLayerId = nextUniqueId('layer-ref');
        const newLayer: LayerSummary = {
          id: newLayerId,
          name: `PixelArt (${refLabel})`,
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'normal',
        };
        editorRuntime.currentDocument.layers = [newLayer, ...editorRuntime.currentDocument.layers];
        for (const frame of editorRuntime.currentDocument.frames) {
          getOrCreateCel(editorRuntime.currentDocument, newLayerId, frame.id);
        }
        for (const fid of targetFrameIds) {
          applyStampOrFull(
            pixBuf,
            getOrCreateCel(editorRuntime.currentDocument, newLayerId, fid).buffer,
            'replace'
          );
        }
        finalActiveLayerId = newLayerId;
        commandLabel = `Desenhar Referência "${refLabel}" em Nova Camada`;
        statusMsg = `Camada ativa bloqueada — desenhado em nova camada "${newLayer.name}"!`;
      } else {
        if (!currentLayer.visible) {
          currentLayer.visible = true;
        }
        const blitMode = settings.target === 'active_layer_replace' ? 'replace' : 'merge';
        for (const fid of targetFrameIds) {
          applyStampOrFull(
            pixBuf,
            getOrCreateCel(editorRuntime.currentDocument, currentLayer.id, fid).buffer,
            blitMode
          );
        }
        finalActiveLayerId = currentLayer.id;
        commandLabel =
          blitMode === 'replace'
            ? `Substituir "${currentLayer.name}" pela Referência`
            : `Mesclar Referência em "${currentLayer.name}"`;
        statusMsg =
          blitMode === 'replace'
            ? `Referência desenhada substituindo "${currentLayer.name}"${settings.applyToAllFrames ? ` (${targetFrameIds.length} frames)` : ''}!`
            : `Referência desenhada na camada "${currentLayer.name}"${settings.applyToAllFrames ? ` (${targetFrameIds.length} frames)` : ''}!`;
      }
    } else {
      const newLayerId = nextUniqueId('layer-ref');
      const newLayerName = `PixelArt (${refLabel})`;
      const newLayer: LayerSummary = {
        id: newLayerId,
        name: newLayerName,
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      };
      editorRuntime.currentDocument.layers = [newLayer, ...editorRuntime.currentDocument.layers];
      for (const frame of editorRuntime.currentDocument.frames) {
        getOrCreateCel(editorRuntime.currentDocument, newLayerId, frame.id);
      }
      for (const fid of targetFrameIds) {
        blitReferenceBufferOntoTarget(
          pixBuf,
          getOrCreateCel(editorRuntime.currentDocument, newLayerId, fid).buffer,
          'replace'
        );
      }
      finalActiveLayerId = newLayerId;
      commandLabel = `Transformar Imagem em Camada "${newLayerName}"`;
      statusMsg = `Referência desenhada na nova camada "${newLayerName}"${settings.applyToAllFrames ? ` (${targetFrameIds.length} frames)` : ''}!`;
    }

    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      finalActiveLayerId,
      state.activeFrameId
    );
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'ApplyImageToPixelArtLayerCommand',
        label: commandLabel,
        before,
        after,
      })
    );
    bumpEditSequence();

    let nextDisplayMode = state.referenceImage.displayMode;
    if (settings.hideUnderlayAfterDraw) {
      if (nextDisplayMode === 'underlay') nextDisplayMode = 'off';
      else if (nextDisplayMode === 'both') nextDisplayMode = 'side_by_side';
    }

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: finalActiveLayerId,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      referenceImage: {
        ...prev.referenceImage,
        displayMode: nextDisplayMode,
      },
      statusMessage: usedFallbackLayer
        ? statusMsg
        : settings.hideUnderlayAfterDraw && nextDisplayMode !== state.referenceImage.displayMode
          ? `${statusMsg} Guia por baixo ocultada automaticamente.`
          : statusMsg,
    }));

    if (settings.extractPaletteOnDraw) {
      get().extractReferencePaletteToStudio();
    }

    return true;
  },

  startAnimatedReferenceAutoDraw: (overrideSettings) => {
    if (activeAutoDrawSession) {
      get().cancelAnimatedReferenceAutoDraw();
    }

    const state = get();
    const pixBuf = state.referenceImage.pixelatedBuffer;
    if (!pixBuf) return false;

    const settings: ReferenceDrawSettings = {
      ...state.referenceDrawSettings,
      ...overrideSettings,
    };

    const steps = buildAutoDrawStrokeSequence(pixBuf, settings.animatedOrder);
    if (steps.length === 0) return false;

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const refLabel = state.referenceImage.name || 'Imagem';
    const targetFrameIds = settings.applyToAllFrames
      ? editorRuntime.currentDocument.frames.map((f) => f.id)
      : [state.activeFrameId];

    let singleLayerId: string | null = null;
    let separatedLayerIds: { outline: string; shading: string; base: string } | null = null;
    let finalActiveLayerId = state.activeLayerId;
    let commandLabel = `Auto-Desenhar Referência "${refLabel}"`;
    let usedFallbackLayer = false;

    if (settings.target === 'separated_layers') {
      const outlineId = nextUniqueId('layer-ref-outline');
      const shadingId = nextUniqueId('layer-ref-shading');
      const baseId = nextUniqueId('layer-ref-base');
      editorRuntime.currentDocument.layers = [
        { id: outlineId, name: `Contorno (${refLabel})`, visible: true, locked: false, opacity: 100, blendMode: 'normal' },
        { id: shadingId, name: `Sombras & Luzes (${refLabel})`, visible: true, locked: false, opacity: 100, blendMode: 'normal' },
        { id: baseId, name: `Cores Base (${refLabel})`, visible: true, locked: false, opacity: 100, blendMode: 'normal' },
        ...editorRuntime.currentDocument.layers,
      ];
      for (const frame of editorRuntime.currentDocument.frames) {
        getOrCreateCel(editorRuntime.currentDocument, outlineId, frame.id);
        getOrCreateCel(editorRuntime.currentDocument, shadingId, frame.id);
        getOrCreateCel(editorRuntime.currentDocument, baseId, frame.id);
      }
      separatedLayerIds = { outline: outlineId, shading: shadingId, base: baseId };
      finalActiveLayerId = outlineId;
      commandLabel = `Auto-Desenhar Referência em 3 Camadas ("${refLabel}")`;
    } else if (
      settings.target === 'active_layer_merge' ||
      settings.target === 'active_layer_replace'
    ) {
      const currentLayer = editorRuntime.currentDocument.layers.find(
        (l) => l.id === state.activeLayerId
      );
      if (!currentLayer || currentLayer.locked) {
        usedFallbackLayer = true;
        const newLayerId = nextUniqueId('layer-ref');
        editorRuntime.currentDocument.layers = [
          { id: newLayerId, name: `PixelArt (${refLabel})`, visible: true, locked: false, opacity: 100, blendMode: 'normal' },
          ...editorRuntime.currentDocument.layers,
        ];
        for (const frame of editorRuntime.currentDocument.frames) {
          getOrCreateCel(editorRuntime.currentDocument, newLayerId, frame.id);
        }
        singleLayerId = newLayerId;
        finalActiveLayerId = newLayerId;
      } else {
        if (!currentLayer.visible) currentLayer.visible = true;
        if (settings.target === 'active_layer_replace') {
          for (const fid of targetFrameIds) {
            clearPixelBuffer(getOrCreateCel(editorRuntime.currentDocument, currentLayer.id, fid).buffer);
          }
        }
        singleLayerId = currentLayer.id;
        finalActiveLayerId = currentLayer.id;
      }
    } else {
      const newLayerId = nextUniqueId('layer-ref');
      editorRuntime.currentDocument.layers = [
        { id: newLayerId, name: `PixelArt (${refLabel})`, visible: true, locked: false, opacity: 100, blendMode: 'normal' },
        ...editorRuntime.currentDocument.layers,
      ];
      for (const frame of editorRuntime.currentDocument.frames) {
        getOrCreateCel(editorRuntime.currentDocument, newLayerId, frame.id);
      }
      singleLayerId = newLayerId;
      finalActiveLayerId = newLayerId;
    }

    const batchSize = Math.max(1, Math.ceil(steps.length / 70));

    activeAutoDrawSession = {
      timerId: null,
      before,
      steps,
      cursor: 0,
      targetFrameIds,
      singleLayerId,
      separatedLayerIds,
      finalActiveLayerId,
      commandLabel,
      settings,
      usedFallbackLayer,
    };

    const paintBatch = (count: number) => {
      const sess = activeAutoDrawSession;
      if (!sess) return;
      const end = Math.min(sess.steps.length, sess.cursor + count);
      let lastStep = sess.steps[Math.max(0, end - 1)];

      for (let i = sess.cursor; i < end; i++) {
        const step = sess.steps[i]!;
        lastStep = step;
        const targetLayerId = sess.separatedLayerIds
          ? step.bucket === 'outline'
            ? sess.separatedLayerIds.outline
            : step.bucket === 'shading'
              ? sess.separatedLayerIds.shading
              : sess.separatedLayerIds.base
          : sess.singleLayerId!;

        for (const fid of sess.targetFrameIds) {
          const cel = getOrCreateCel(editorRuntime.currentDocument, targetLayerId, fid);
          if (step.x < cel.buffer.width && step.y < cel.buffer.height) {
            setPixel(cel.buffer, step.x, step.y, step.rgba);
          }
        }
      }
      sess.cursor = end;

      recompositeCurrentFrame(get().activeFrameId, get().onionSkinConfig);
      if (sess.cursor >= sess.steps.length) {
        get().finishAnimatedReferenceAutoDraw();
      } else {
        set((prev) => ({
          layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
          activeLayerId: sess.finalActiveLayerId,
          canvasRevision: prev.canvasRevision + 1,
          referenceAutoDrawProgress: {
            active: true,
            drawnPixels: sess.cursor,
            totalPixels: sess.steps.length,
            currentHex: lastStep?.hex ?? '#000000',
            currentStageLabel: lastStep ? getStageLabelForBucket(lastStep.bucket) : 'Pintando',
            target: sess.settings.target,
          },
        }));
      }
    };

    // Primeiro lote imediato para feedback instantâneo
    paintBatch(batchSize);

    if (activeAutoDrawSession) {
      activeAutoDrawSession.timerId = setInterval(() => {
        paintBatch(batchSize);
      }, 16);
    }

    return true;
  },

  finishAnimatedReferenceAutoDraw: () => {
    const sess = activeAutoDrawSession;
    if (!sess) return false;
    stopAutoDrawTimer();

    // Pinta todos os pixels restantes de uma vez
    for (let i = sess.cursor; i < sess.steps.length; i++) {
      const step = sess.steps[i]!;
      const targetLayerId = sess.separatedLayerIds
        ? step.bucket === 'outline'
          ? sess.separatedLayerIds.outline
          : step.bucket === 'shading'
            ? sess.separatedLayerIds.shading
            : sess.separatedLayerIds.base
        : sess.singleLayerId!;

      for (const fid of sess.targetFrameIds) {
        const cel = getOrCreateCel(editorRuntime.currentDocument, targetLayerId, fid);
        if (step.x < cel.buffer.width && step.y < cel.buffer.height) {
          setPixel(cel.buffer, step.x, step.y, step.rgba);
        }
      }
    }
    sess.cursor = sess.steps.length;

    const currentState = get();
    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      sess.finalActiveLayerId,
      currentState.activeFrameId
    );
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'AnimatedAutoDrawReferenceCommand',
        label: sess.commandLabel,
        before: sess.before,
        after,
      })
    );
    bumpEditSequence();

    let nextDisplayMode = currentState.referenceImage.displayMode;
    if (sess.settings.hideUnderlayAfterDraw) {
      if (nextDisplayMode === 'underlay') nextDisplayMode = 'off';
      else if (nextDisplayMode === 'both') nextDisplayMode = 'side_by_side';
    }

    const extractPal = sess.settings.extractPaletteOnDraw;
    const totalPixels = sess.steps.length;
    const finalLayerId = sess.finalActiveLayerId;
    activeAutoDrawSession = null;

    recompositeCurrentFrame(currentState.activeFrameId, currentState.onionSkinConfig);
    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: finalLayerId,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      referenceImage: {
        ...prev.referenceImage,
        displayMode: nextDisplayMode,
      },
      referenceAutoDrawProgress: { ...IDLE_REFERENCE_AUTO_DRAW_PROGRESS },
      statusMessage: `Auto-desenho concluído (${totalPixels} pixels pintados — 1 passo no Ctrl+Z)!`,
    }));

    if (extractPal) {
      get().extractReferencePaletteToStudio();
    }
    return true;
  },

  cancelAnimatedReferenceAutoDraw: () => {
    const sess = activeAutoDrawSession;
    if (!sess) return;
    stopAutoDrawTimer();
    const restored = restoreDocumentSnapshot(editorRuntime.currentDocument, sess.before);
    activeAutoDrawSession = null;

    recompositeCurrentFrame(restored.activeFrameId, get().onionSkinConfig);
    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      activeLayerId: restored.activeLayerId,
      activeFrameId: restored.activeFrameId,
      canvasRevision: prev.canvasRevision + 1,
      referenceAutoDrawProgress: { ...IDLE_REFERENCE_AUTO_DRAW_PROGRESS },
      statusMessage: 'Auto-desenho cancelado — quadro restaurado.',
    }));
  },

  applyReferenceAsEditableLayer: () =>
    get().drawReferenceToCanvas({
      target: 'new_layer',
      applyToAllFrames: false,
      hideUnderlayAfterDraw: false,
      extractPaletteOnDraw: false,
    }),

  clearReferenceImage: () =>
    set((state) => ({
      referenceImage: {
        ...state.referenceImage,
        hasReference: false,
        name: '',
        originalBuffer: null,
        pixelatedBuffer: null,
        effectiveCropRect: null,
        hasAspectMismatch: false,
        isCropDialogOpen: false,
      },
      statusMessage: 'Imagem de referência removida.',
    })),
});
