import {
  computeNextPlaybackStep,
  resolvePlaybackRange,
} from '../../core/animation/animationEngine';
import {
  createDocumentSnapshotCommand,
  createRasterPatchCommand,
} from '../../core/commands/commandHistory';
import {
  blendBufferSourceOver,
  captureDocumentSnapshot,
  clampTagsToFrameCount,
  getOrCreateCel,
  pruneOrphanCels,
  type AnimationTagModel,
} from '../../core/document/spriteDocument';
import { generateTweenFrames } from '../../core/raster/proTools';
import { extractAudioWaveformPeaks } from '../../core/raster/studioV33Engines';
import {
  clearPixelBuffer,
  clonePixelBuffer,
  createPixelBuffer,
  extractSubBuffer,
  getPixel,
  setPixel,
  type DirtyRect,
} from '../../core/raster/pixelBuffer';
import type { FrameSummary, LayerSummary } from '../../core/types';
import { computeLocalProjectValidation } from '../../services/tauriBridge';
import {
  bumpEditSequence,
  editorRuntime,
  nextUniqueId,
  recompositeCurrentFrame,
  syncLinkedLayerAcrossFrames,
} from '../editorRuntime';
import type { EditorSliceCreator, EditorState } from './types';

export type LayersTimelineActions = Pick<
  EditorState,
  | 'selectLayer'
  | 'addLayer'
  | 'duplicateLayer'
  | 'removeLayer'
  | 'mergeLayerDown'
  | 'toggleLayerVisibility'
  | 'toggleLayerLock'
  | 'toggleLayerAlphaLock'
  | 'toggleLayerClippingMask'
  | 'setLayerGroup'
  | 'toggleGroupVisibility'
  | 'toggleLayerLinked'
  | 'applyTweenAnimationPreset'
  | 'loadTimelineAudioBytes'
  | 'clearTimelineAudio'
  | 'jumpToHistoryIndex'
  | 'setComparingBefore'
  | 'captureCompareBaselineNow'
  | 'setLayerOpacity'
  | 'setLayerBlendMode'
  | 'renameLayer'
  | 'moveLayerOrder'
  | 'selectFrame'
  | 'selectCel'
  | 'addFrame'
  | 'duplicateFrame'
  | 'removeFrame'
  | 'moveFrameOrder'
  | 'setFrameDuration'
  | 'setBatchFrameDuration'
  | 'copyActiveCel'
  | 'pasteToActiveCel'
  | 'addAnimationTag'
  | 'removeAnimationTag'
  | 'setActiveAnimationTag'
  | 'setPlaybackDirection'
  | 'togglePlayback'
  | 'restartPlayback'
  | 'advancePlaybackTick'
  | 'toggleLoopPlayback'
  | 'stepFrame'
>;

export const createLayersTimelineSlice: EditorSliceCreator<LayersTimelineActions> = (
  set,
  get
) => ({
  selectLayer: (layerId) =>
    set((state) => {
      const exists = editorRuntime.currentDocument.layers.some((l) => l.id === layerId);
      if (!exists) return state;
      return { activeLayerId: layerId };
    }),

  addLayer: (name) => {
    const state = get();
    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const nextIndex = editorRuntime.currentDocument.layers.length + 1;
    const newLayer: LayerSummary = {
      id: nextUniqueId('layer'),
      name: name?.trim() || `Camada ${nextIndex}`,
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'normal',
    };

    editorRuntime.currentDocument.layers = [newLayer, ...editorRuntime.currentDocument.layers];
    for (const frame of editorRuntime.currentDocument.frames) {
      getOrCreateCel(editorRuntime.currentDocument, newLayer.id, frame.id);
    }

    bumpEditSequence();
    const after = captureDocumentSnapshot(editorRuntime.currentDocument, newLayer.id, state.activeFrameId);
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'AddLayerCommand',
        label: `Criar Camada "${newLayer.name}"`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: newLayer.id,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: `Camada "${newLayer.name}" adicionada.`,
    }));
  },

  duplicateLayer: (layerId) => {
    const state = get();
    const source = editorRuntime.currentDocument.layers.find((l) => l.id === layerId);
    if (!source) return;

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const copy: LayerSummary = {
      ...source,
      id: nextUniqueId('layer-copy'),
      name: `${source.name} (Cópia)`,
    };
    const idx = editorRuntime.currentDocument.layers.findIndex((l) => l.id === layerId);
    editorRuntime.currentDocument.layers.splice(idx, 0, copy);

    for (const frame of editorRuntime.currentDocument.frames) {
      const srcCel = getOrCreateCel(editorRuntime.currentDocument, source.id, frame.id);
      const dstCel = getOrCreateCel(editorRuntime.currentDocument, copy.id, frame.id);
      dstCel.buffer.data.set(srcCel.buffer.data);
      dstCel.offsetX = srcCel.offsetX;
      dstCel.offsetY = srcCel.offsetY;
    }

    bumpEditSequence();
    const after = captureDocumentSnapshot(editorRuntime.currentDocument, copy.id, state.activeFrameId);
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'DuplicateLayerCommand',
        label: `Duplicar Camada "${source.name}"`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: copy.id,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: `Camada "${source.name}" duplicada.`,
    }));
  },

  removeLayer: (layerId) => {
    const state = get();
    if (editorRuntime.currentDocument.layers.length <= 1) {
      set({
        statusMessage: 'O documento deve possuir pelo menos uma camada.',
      });
      return;
    }

    const removedLayer = editorRuntime.currentDocument.layers.find((l) => l.id === layerId);
    if (!removedLayer) return;

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.filter((l) => l.id !== layerId);
    for (const key of Object.keys(editorRuntime.currentDocument.cels)) {
      if (key.startsWith(`${layerId}::`)) {
        delete editorRuntime.currentDocument.cels[key];
      }
    }

    const nextActive =
      state.activeLayerId === layerId
        ? (editorRuntime.currentDocument.layers[0]?.id ?? '')
        : state.activeLayerId;

    const after = captureDocumentSnapshot(editorRuntime.currentDocument, nextActive, state.activeFrameId);
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'RemoveLayerCommand',
        label: `Remover Camada "${removedLayer.name}"`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: nextActive,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: 'Camada removida.',
    }));
  },

  mergeLayerDown: (layerId) => {
    const state = get();
    const upperIdx = editorRuntime.currentDocument.layers.findIndex((l) => l.id === layerId);
    if (upperIdx === -1 || upperIdx + 1 >= editorRuntime.currentDocument.layers.length) {
      set({ statusMessage: 'Não há camada inferior para mesclar.' });
      return false;
    }

    const upperLayer = editorRuntime.currentDocument.layers[upperIdx]!;
    const lowerLayer = editorRuntime.currentDocument.layers[upperIdx + 1]!;
    if (upperLayer.locked || lowerLayer.locked) {
      set({ statusMessage: 'Desbloqueie as camadas antes de mesclar.' });
      return false;
    }

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    // Mescla os Cels da camada superior sobre a inferior em cada frame respeitando blendMode e offset
    for (const frame of editorRuntime.currentDocument.frames) {
      const upperCel = getOrCreateCel(editorRuntime.currentDocument, upperLayer.id, frame.id);
      const lowerCel = getOrCreateCel(editorRuntime.currentDocument, lowerLayer.id, frame.id);
      if (upperLayer.visible) {
        blendBufferSourceOver(
          lowerCel.buffer,
          upperCel.buffer,
          upperLayer.opacity,
          upperLayer.blendMode,
          upperCel.offsetX - lowerCel.offsetX,
          upperCel.offsetY - lowerCel.offsetY
        );
      }
    }

    // Remove a camada superior e seus Cels
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.filter((l) => l.id !== upperLayer.id);
    pruneOrphanCels(editorRuntime.currentDocument);
    bumpEditSequence();

    const after = captureDocumentSnapshot(editorRuntime.currentDocument, lowerLayer.id, state.activeFrameId);
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'MergeLayerDownCommand',
        label: `Mesclar "${upperLayer.name}" em "${lowerLayer.name}"`,
        before,
        after,
      })
    );

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: lowerLayer.id,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: `Camada "${upperLayer.name}" mesclada em "${lowerLayer.name}".`,
    }));
    return true;
  },

  toggleLayerVisibility: (layerId) => {
    const state = get();
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, visible: !l.visible } : l
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
    }));
  },

  toggleLayerLock: (layerId) => {
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, locked: !l.locked } : l
    );
    set({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      isDirty: true,
    });
  },

  toggleLayerAlphaLock: (layerId) => {
    const target = editorRuntime.currentDocument.layers.find((l) => l.id === layerId);
    if (!target) return;
    const nextAlpha = !target.alphaLocked;
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, alphaLocked: nextAlpha } : l
    );
    set({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      isDirty: true,
      statusMessage: nextAlpha
        ? `Alpha Lock ATIVO em "${target.name}" — pintura restrita aos pixels já desenhados!`
        : `Alpha Lock desativado em "${target.name}".`,
    });
  },

  toggleLayerClippingMask: (layerId) => {
    const state = get();
    const target = editorRuntime.currentDocument.layers.find((l) => l.id === layerId);
    if (!target) return;
    const nextClip = !target.clippingMask;
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, clippingMask: nextClip } : l
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
      statusMessage: nextClip
        ? `Clipping Mask ATIVA em "${target.name}" — recortada pela camada abaixo!`
        : `Clipping Mask desativada em "${target.name}".`,
    }));
  },

  setLayerGroup: (layerId, groupId) => {
    const clean = groupId?.trim() ? groupId.trim() : null;
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, groupId: clean } : l
    );
    set({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      isDirty: true,
      statusMessage: clean
        ? `Camada agrupada na pasta "${clean}".`
        : 'Camada removida da pasta.',
    });
  },

  toggleGroupVisibility: (groupId) => {
    const state = get();
    const inGroup = editorRuntime.currentDocument.layers.filter((l) => l.groupId === groupId);
    if (inGroup.length === 0) return;
    const nextVisible = !inGroup.some((l) => l.visible);
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.map((l) =>
      l.groupId === groupId ? { ...l, visible: nextVisible } : l
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
      statusMessage: nextVisible
        ? `Pasta "${groupId}" exibida (${inGroup.length} camadas).`
        : `Pasta "${groupId}" ocultada (${inGroup.length} camadas).`,
    }));
  },

  loadTimelineAudioBytes: (bytes, fileName) => {
    const parsed = extractAudioWaveformPeaks(bytes, 48);
    set({
      timelineAudioName: fileName,
      timelineAudioPeaks: parsed.peaks,
      timelineAudioDurationMs: parsed.durationMs,
      timelineVisible: true,
      statusMessage: `Áudio "${fileName}" carregado na Timeline (${(parsed.durationMs / 1000).toFixed(2)}s)!`,
    });
    return {
      ok: true,
      durationMs: parsed.durationMs,
      peaksCount: parsed.peaks.length,
    };
  },

  clearTimelineAudio: () =>
    set({
      timelineAudioName: null,
      timelineAudioPeaks: [],
      timelineAudioDurationMs: 0,
      statusMessage: 'Trilha de áudio removida da Timeline.',
    }),

  applyTweenAnimationPreset: (preset, frameCount = 6) => {
    const state = get();
    const activeCel = getOrCreateCel(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    let hasPixels = false;
    for (let i = 3; i < activeCel.buffer.data.length; i += 4) {
      if (activeCel.buffer.data[i]! > 0) {
        hasPixels = true;
        break;
      }
    }
    if (!hasPixels) {
      set({
        statusMessage: 'Desenhe na camada ativa antes de gerar Tweening / Partículas.',
      });
      return { ok: false, frameCount: 0 };
    }

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    const generated = generateTweenFrames(activeCel.buffer, preset, frameCount);
    const startIdx = Math.max(
      0,
      editorRuntime.currentDocument.frames.findIndex((f) => f.id === state.activeFrameId)
    );

    while (editorRuntime.currentDocument.frames.length < startIdx + generated.length) {
      const fId = nextUniqueId('frame-tween');
      const idx = editorRuntime.currentDocument.frames.length;
      editorRuntime.currentDocument.frames.push({
        id: fId,
        index: idx,
        durationMs: 110,
      });
      for (const l of editorRuntime.currentDocument.layers) {
        const cel = getOrCreateCel(editorRuntime.currentDocument, l.id, fId);
        if (l.linkedAcrossFrames) {
          const src = getOrCreateCel(editorRuntime.currentDocument, l.id, state.activeFrameId);
          cel.buffer.data.set(src.buffer.data);
        }
      }
    }

    for (let i = 0; i < generated.length; i++) {
      const targetFrame = editorRuntime.currentDocument.frames[startIdx + i]!;
      const dstCel = getOrCreateCel(
        editorRuntime.currentDocument,
        state.activeLayerId,
        targetFrame.id
      );
      dstCel.buffer.data.set(generated[i]!.data);
    }

    bumpEditSequence();
    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    const presetLabels: Record<typeof preset, string> = {
      float: 'Flutuar',
      bounce: 'Quicar',
      pulse: 'Pulso',
      spin_shimmer: 'Brilho Metálico',
      smoke: 'Fumaça / Partículas',
    };
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'TweenAnimationCommand',
        label: `Tween ${presetLabels[preset]} (${generated.length} frames)`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      timelineVisible: true,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: `Animação Tween "${presetLabels[preset]}" gerada em ${generated.length} frames!`,
    }));
    return { ok: true, frameCount: generated.length };
  },

  jumpToHistoryIndex: (targetIndex) => {
    const timeline = editorRuntime.commandHistory.getTimeline();
    const clampedTarget = Math.max(-1, Math.min(timeline.entries.length - 1, Math.floor(targetIndex)));
    const delta = clampedTarget - timeline.activeIndex;
    if (delta === 0) return;

    if (delta < 0) {
      for (let i = 0; i < Math.abs(delta); i++) {
        get().undo();
      }
    } else {
      for (let i = 0; i < delta; i++) {
        get().redo();
      }
    }
    set({
      statusMessage:
        clampedTarget < 0
          ? 'Histórico: voltou ao estado inicial.'
          : `Histórico: saltou para passo #${clampedTarget + 1}.`,
    });
  },

  captureCompareBaselineNow: () => {
    editorRuntime.compareBaselineBuffer = clonePixelBuffer(
      editorRuntime.compositedFrameBuffer
    );
    set({
      statusMessage: 'Snapshot "Antes" capturado! Segure ou ative "Antes/Depois" para comparar.',
    });
  },

  setComparingBefore: (comparing) => {
    if (comparing && !editorRuntime.compareBaselineBuffer) {
      editorRuntime.compareBaselineBuffer = createPixelBuffer(
        editorRuntime.currentDocument.width,
        editorRuntime.currentDocument.height
      );
    }
    set({
      isComparingBefore: comparing,
      statusMessage: comparing
        ? 'Visualizando estado "Antes" (comparação não-destrutiva).'
        : 'Voltando à visualização atual ("Depois").',
    });
  },

  toggleLayerLinked: (layerId) => {
    const state = get();
    const target = editorRuntime.currentDocument.layers.find((l) => l.id === layerId);
    if (!target) return;
    const nextLinked = !target.linkedAcrossFrames;
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, linkedAcrossFrames: nextLinked } : l
    );
    if (nextLinked) {
      syncLinkedLayerAcrossFrames(layerId, state.activeFrameId);
    }
    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
      statusMessage: nextLinked
        ? `Camada "${target.name}" vinculada em todos os frames (Linked Cels)!`
        : `Camada "${target.name}" desvinculada (edição independente por frame).`,
    }));
  },

  setLayerOpacity: (layerId, opacity) => {
    const state = get();
    const clamped = Math.max(0, Math.min(100, Math.round(opacity)));
    bumpEditSequence();
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, opacity: clamped } : l
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
    }));
  },

  setLayerBlendMode: (layerId, blendMode) => {
    const state = get();
    const target = editorRuntime.currentDocument.layers.find((l) => l.id === layerId);
    if (!target || target.blendMode === blendMode) return;

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, blendMode } : l
    );
    bumpEditSequence();
    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'ChangeLayerBlendModeCommand',
        label: `Modo de Mesclagem "${target.name}" (${blendMode.toUpperCase()})`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
      statusMessage: `Modo de mesclagem da camada "${target.name}": ${blendMode.toUpperCase()}.`,
    }));
  },

  renameLayer: (layerId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const state = get();
    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    editorRuntime.currentDocument.layers = editorRuntime.currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, name: trimmed } : l
    );
    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'RenameLayerCommand',
        label: `Renomear Camada para "${trimmed}"`,
        before,
        after,
      })
    );
    set({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      historyStats: editorRuntime.commandHistory.getStats(),
      isDirty: true,
    });
  },

  moveLayerOrder: (layerId, direction) => {
    const state = get();
    const idx = editorRuntime.currentDocument.layers.findIndex((l) => l.id === layerId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= editorRuntime.currentDocument.layers.length) return;

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const nextLayers = [...editorRuntime.currentDocument.layers];
    const current = nextLayers[idx]!;
    nextLayers[idx] = nextLayers[targetIdx]!;
    nextLayers[targetIdx] = current;
    editorRuntime.currentDocument.layers = nextLayers;

    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'MoveLayerCommand',
        label: `Mover Camada "${current.name}"`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
    }));
  },

  selectFrame: (frameId, extendSelection = false) =>
    set((state) => {
      if (!editorRuntime.currentDocument.frames.some((f) => f.id === frameId)) return state;
      recompositeCurrentFrame(frameId, state.onionSkinConfig);
      let nextSelected = [frameId];
      if (extendSelection) {
        const setIds = new Set(state.selectedFrameIds);
        if (setIds.has(frameId) && setIds.size > 1) {
          setIds.delete(frameId);
        } else {
          setIds.add(frameId);
        }
        nextSelected = Array.from(setIds);
      }
      return {
        activeFrameId: frameId,
        selectedFrameIds: nextSelected,
        canvasRevision: state.canvasRevision + 1,
      };
    }),

  selectCel: (layerId, frameId) =>
    set((state) => {
      if (
        !editorRuntime.currentDocument.layers.some((l) => l.id === layerId) ||
        !editorRuntime.currentDocument.frames.some((f) => f.id === frameId)
      ) {
        return state;
      }
      recompositeCurrentFrame(frameId, state.onionSkinConfig);
      return {
        activeLayerId: layerId,
        activeFrameId: frameId,
        selectedFrameIds: [frameId],
        canvasRevision: state.canvasRevision + 1,
      };
    }),

  addFrame: () => {
    const state = get();
    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const nextIndex = editorRuntime.currentDocument.frames.length;
    const newFrame: FrameSummary = {
      id: nextUniqueId('frame'),
      index: nextIndex,
      durationMs: 100,
    };
    editorRuntime.currentDocument.frames = [...editorRuntime.currentDocument.frames, newFrame];
    for (const layer of editorRuntime.currentDocument.layers) {
      const dstCel = getOrCreateCel(editorRuntime.currentDocument, layer.id, newFrame.id);
      if (layer.linkedAcrossFrames) {
        const srcCel = getOrCreateCel(editorRuntime.currentDocument, layer.id, state.activeFrameId);
        dstCel.buffer.data.set(srcCel.buffer.data);
      }
    }

    bumpEditSequence();
    const after = captureDocumentSnapshot(editorRuntime.currentDocument, state.activeLayerId, newFrame.id);
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'AddFrameCommand',
        label: `Adicionar Frame #${nextIndex + 1}`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(newFrame.id, state.onionSkinConfig);

    set((prev) => ({
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      activeFrameId: newFrame.id,
      selectedFrameIds: [newFrame.id],
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: `Frame #${nextIndex + 1} adicionado.`,
    }));
  },

  duplicateFrame: (frameId) => {
    const state = get();
    const sourceIdx = editorRuntime.currentDocument.frames.findIndex((f) => f.id === frameId);
    if (sourceIdx === -1) return;

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const source = editorRuntime.currentDocument.frames[sourceIdx]!;
    const clone: FrameSummary = {
      ...source,
      id: nextUniqueId('frame-dup'),
    };
    const rawFrames = [...editorRuntime.currentDocument.frames];
    rawFrames.splice(sourceIdx + 1, 0, clone);
    editorRuntime.currentDocument.frames = rawFrames.map((f, index) => ({ ...f, index }));

    for (const layer of editorRuntime.currentDocument.layers) {
      const srcCel = getOrCreateCel(editorRuntime.currentDocument, layer.id, source.id);
      const dstCel = getOrCreateCel(editorRuntime.currentDocument, layer.id, clone.id);
      dstCel.buffer.data.set(srcCel.buffer.data);
      dstCel.offsetX = srcCel.offsetX;
      dstCel.offsetY = srcCel.offsetY;
    }

    clampTagsToFrameCount(editorRuntime.currentDocument);
    bumpEditSequence();
    const after = captureDocumentSnapshot(editorRuntime.currentDocument, state.activeLayerId, clone.id);
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'DuplicateFrameCommand',
        label: `Duplicar Frame #${sourceIdx + 1}`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(clone.id, state.onionSkinConfig);

    set((prev) => ({
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      activeFrameId: clone.id,
      selectedFrameIds: [clone.id],
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: `Frame #${sourceIdx + 1} duplicado.`,
    }));
  },

  removeFrame: (frameId) => {
    const state = get();
    if (editorRuntime.currentDocument.frames.length <= 1) {
      set({
        statusMessage: 'A animação deve conter pelo menos um frame.',
      });
      return;
    }

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    editorRuntime.currentDocument.frames = editorRuntime.currentDocument.frames
      .filter((f) => f.id !== frameId)
      .map((f, index) => ({ ...f, index }));

    pruneOrphanCels(editorRuntime.currentDocument);
    clampTagsToFrameCount(editorRuntime.currentDocument);

    const nextActive =
      state.activeFrameId === frameId
        ? (editorRuntime.currentDocument.frames[0]?.id ?? '')
        : state.activeFrameId;

    bumpEditSequence();
    const after = captureDocumentSnapshot(editorRuntime.currentDocument, state.activeLayerId, nextActive);
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'DeleteFrameCommand',
        label: 'Remover Frame',
        before,
        after,
      })
    );
    recompositeCurrentFrame(nextActive, state.onionSkinConfig);

    set((prev) => ({
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      tags: editorRuntime.currentDocument.tags.map((t) => ({ ...t })),
      activeFrameId: nextActive,
      selectedFrameIds: [nextActive],
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        editorRuntime.currentDocument.layers.length,
        editorRuntime.currentDocument.frames.length
      ),
      statusMessage: 'Frame removido.',
    }));
  },

  moveFrameOrder: (frameId, direction) => {
    const state = get();
    const idx = editorRuntime.currentDocument.frames.findIndex((f) => f.id === frameId);
    if (idx === -1) return;
    const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= editorRuntime.currentDocument.frames.length) return;

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const nextFrames = [...editorRuntime.currentDocument.frames];
    const current = nextFrames[idx]!;
    nextFrames[idx] = nextFrames[targetIdx]!;
    nextFrames[targetIdx] = current;
    editorRuntime.currentDocument.frames = nextFrames.map((f, index) => ({ ...f, index }));

    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'MoveFrameOrderCommand',
        label: `Reordenar Frame #${idx + 1} para #${targetIdx + 1}`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
      statusMessage: `Frame movido para a posição #${targetIdx + 1}.`,
    }));
  },

  setFrameDuration: (frameId, durationMs) => {
    const clamped = Math.max(16, Math.min(10000, Math.round(durationMs)));
    editorRuntime.currentDocument.frames = editorRuntime.currentDocument.frames.map((f) =>
      f.id === frameId ? { ...f, durationMs: clamped } : f
    );
    set({
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      isDirty: true,
    });
  },

  setBatchFrameDuration: (durationMs, frameIds) => {
    const state = get();
    const targets = new Set(
      frameIds && frameIds.length > 0 ? frameIds : state.selectedFrameIds
    );
    if (targets.size === 0) return;
    const clamped = Math.max(16, Math.min(10000, Math.round(durationMs)));

    editorRuntime.currentDocument.frames = editorRuntime.currentDocument.frames.map((f) =>
      targets.has(f.id) ? { ...f, durationMs: clamped } : f
    );

    set({
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      isDirty: true,
      statusMessage: `Duração de ${targets.size} frame(s) definida para ${clamped}ms.`,
    });
  },

  copyActiveCel: () => {
    const state = get();
    const cel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    editorRuntime.copiedCelClipboard = clonePixelBuffer(cel.buffer);
    set({
      hasCelClipboard: true,
      statusMessage: 'Cel copiado para a área de transferência.',
    });
    return true;
  },

  pasteToActiveCel: () => {
    const state = get();
    if (!editorRuntime.copiedCelClipboard) {
      set({ statusMessage: 'Nenhum Cel copiado na área de transferência.' });
      return false;
    }

    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Não é possível colar em uma camada bloqueada.' });
      return false;
    }

    const targetCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(targetCel.buffer);
    const fullRect: DirtyRect = {
      x: 0,
      y: 0,
      width: editorRuntime.currentDocument.width,
      height: editorRuntime.currentDocument.height,
    };

    const copyW = Math.min(editorRuntime.currentDocument.width, editorRuntime.copiedCelClipboard.width);
    const copyH = Math.min(editorRuntime.currentDocument.height, editorRuntime.copiedCelClipboard.height);
    clearPixelBuffer(targetCel.buffer);
    for (let y = 0; y < copyH; y++) {
      for (let x = 0; x < copyW; x++) {
        setPixel(targetCel.buffer, x, y, getPixel(editorRuntime.copiedCelClipboard, x, y));
      }
    }

    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'PasteCelCommand',
        label: 'Colar Cel',
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: fullRect,
          before: extractSubBuffer(beforeClone, fullRect),
          after: extractSubBuffer(targetCel.buffer, fullRect),
        },
      })
    );

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      isDirty: true,
      lastDirtyRect: fullRect,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: 'Cel colado com sucesso.',
    }));
    return true;
  },

  addAnimationTag: ({ name, fromFrameIndex, toFrameIndex, direction = 'forward' }) => {
    const state = get();
    const trimmed = name.trim();
    if (!trimmed) return;
    const maxIdx = Math.max(0, editorRuntime.currentDocument.frames.length - 1);
    const start = Math.max(0, Math.min(maxIdx, Math.floor(fromFrameIndex)));
    const end = Math.max(start, Math.min(maxIdx, Math.floor(toFrameIndex)));

    const newTag: AnimationTagModel = {
      id: nextUniqueId('tag'),
      name: trimmed,
      fromFrameIndex: start,
      toFrameIndex: end,
      direction,
    };

    editorRuntime.currentDocument.tags = [...editorRuntime.currentDocument.tags, newTag];
    const targetIdx = direction === 'reverse' ? end : start;
    const startFrame = editorRuntime.currentDocument.frames[targetIdx];
    if (startFrame) {
      recompositeCurrentFrame(startFrame.id, state.onionSkinConfig);
    }

    set((prev) => ({
      tags: editorRuntime.currentDocument.tags.map((t) => ({ ...t })),
      activeTagId: newTag.id,
      activeFrameId: startFrame ? startFrame.id : prev.activeFrameId,
      selectedFrameIds: startFrame ? [startFrame.id] : prev.selectedFrameIds,
      playbackDirection: direction,
      pingPongSign: direction === 'reverse' ? -1 : 1,
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
      statusMessage: `Tag de animação "${trimmed}" (#${start + 1}..#${end + 1}) criada.`,
    }));
  },

  removeAnimationTag: (tagId) => {
    editorRuntime.currentDocument.tags = editorRuntime.currentDocument.tags.filter((t) => t.id !== tagId);
    set((state) => ({
      tags: editorRuntime.currentDocument.tags.map((t) => ({ ...t })),
      activeTagId: state.activeTagId === tagId ? null : state.activeTagId,
      isDirty: true,
      statusMessage: 'Tag de animação removida.',
    }));
  },

  setActiveAnimationTag: (tagId) =>
    set((state) => {
      if (!tagId) {
        return {
          activeTagId: null,
          statusMessage: 'Reprodução configurada para todos os frames do documento.',
        };
      }
      const tag = editorRuntime.currentDocument.tags.find((t) => t.id === tagId);
      if (!tag) return state;
      const startFrame = editorRuntime.currentDocument.frames[tag.fromFrameIndex];
      if (startFrame) {
        recompositeCurrentFrame(startFrame.id, state.onionSkinConfig);
      }
      return {
        activeTagId: tag.id,
        playbackDirection: tag.direction,
        pingPongSign: tag.direction === 'reverse' ? -1 : 1,
        activeFrameId: startFrame ? startFrame.id : state.activeFrameId,
        selectedFrameIds: startFrame ? [startFrame.id] : state.selectedFrameIds,
        canvasRevision: state.canvasRevision + 1,
        statusMessage: `Tag ativa: "${tag.name}" (Frames #${tag.fromFrameIndex + 1} a #${tag.toFrameIndex + 1}).`,
      };
    }),

  setPlaybackDirection: (direction) =>
    set({
      playbackDirection: direction,
      pingPongSign: direction === 'reverse' ? -1 : 1,
      statusMessage: `Direção de reprodução: ${direction.toUpperCase()}.`,
    }),

  togglePlayback: () =>
    set((state) => ({
      isPlaying: !state.isPlaying,
      statusMessage: !state.isPlaying ? 'Reproduzindo animação...' : 'Reprodução pausada.',
    })),

  restartPlayback: () => {
    const state = get();
    const { startIndex, endIndex } = resolvePlaybackRange(editorRuntime.currentDocument, state.activeTagId);
    const targetIdx = state.playbackDirection === 'reverse' ? endIndex : startIndex;
    const targetFrame = editorRuntime.currentDocument.frames[targetIdx];
    if (!targetFrame) return;

    recompositeCurrentFrame(targetFrame.id, state.onionSkinConfig);
    set((prev) => ({
      isPlaying: false,
      activeFrameId: targetFrame.id,
      selectedFrameIds: [targetFrame.id],
      pingPongSign: prev.playbackDirection === 'reverse' ? -1 : 1,
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `Animação reiniciada no Frame #${targetIdx + 1}.`,
    }));
  },

  advancePlaybackTick: () => {
    const state = get();
    if (editorRuntime.currentDocument.frames.length === 0) return;

    const currentIdx = editorRuntime.currentDocument.frames.findIndex((f) => f.id === state.activeFrameId);
    const safeCurrentIdx = currentIdx === -1 ? 0 : currentIdx;
    const { startIndex, endIndex } = resolvePlaybackRange(editorRuntime.currentDocument, state.activeTagId);

    const step = computeNextPlaybackStep({
      currentIndex: safeCurrentIdx,
      startIndex,
      endIndex,
      direction: state.playbackDirection,
      loop: state.loopPlayback,
      pingPongSign: state.pingPongSign,
    });

    const targetFrame = editorRuntime.currentDocument.frames[step.nextIndex];
    if (!targetFrame) return;

    recompositeCurrentFrame(targetFrame.id, state.onionSkinConfig);
    set((prev) => ({
      activeFrameId: targetFrame.id,
      ...(step.shouldStop ? { selectedFrameIds: [targetFrame.id] } : {}),
      pingPongSign: step.nextPingPongSign,
      isPlaying: step.shouldStop ? false : prev.isPlaying,
      canvasRevision: prev.canvasRevision + 1,
    }));
  },

  toggleLoopPlayback: () =>
    set((state) => ({
      loopPlayback: !state.loopPlayback,
    })),

  stepFrame: (direction) =>
    set((state) => {
      const idx = editorRuntime.currentDocument.frames.findIndex((f) => f.id === state.activeFrameId);
      if (idx === -1 || editorRuntime.currentDocument.frames.length === 0) return state;
      const { startIndex, endIndex } = resolvePlaybackRange(editorRuntime.currentDocument, state.activeTagId);

      let nextIdx = direction === 'next' ? idx + 1 : idx - 1;
      if (nextIdx > endIndex) {
        nextIdx = state.loopPlayback ? startIndex : endIndex;
      } else if (nextIdx < startIndex) {
        nextIdx = state.loopPlayback ? endIndex : startIndex;
      }
      const target = editorRuntime.currentDocument.frames[nextIdx];
      if (!target) return state;
      recompositeCurrentFrame(target.id, state.onionSkinConfig);
      return {
        activeFrameId: target.id,
        selectedFrameIds: [target.id],
        canvasRevision: state.canvasRevision + 1,
      };
    }),

});
