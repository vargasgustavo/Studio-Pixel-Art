import { computeAutoFitZoomPercent } from '../../core/geometry/coordinates';
import {
  discardAutosaveSnapshot,
  hydrateAutosaveFromRawJson,
  recoverFromAutosaveSnapshot,
  runRasterPerformanceBenchmark,
  writeAutosaveSnapshot,
} from '../../core/recovery/autosaveRecovery';
import { createDocumentSnapshotCommand } from '../../core/commands/commandHistory';
import {
  captureDocumentSnapshot,
  compositeFrameLayers,
  createSpriteDocument,
  getOrCreateCel,
  resizeSpriteDocument,
} from '../../core/document/spriteDocument';
import {
  instantiateDocumentFromTemplate,
  PROJECT_TEMPLATE_LIBRARY,
} from '../../core/assets/assetLibrary';
import {
  exportAsepriteBinary,
  importAsepriteBinary,
} from '../../core/io/asepriteCodec';
import { decodePng, encodePng } from '../../core/io/pngCodec';
import { decodeAnimatedGif, encodeAnimatedGif, type GifFrameInput } from '../../core/io/gifCodec';
import {
  generatePngSequence,
  generateSpritesheet,
  type PngSequenceItem,
} from '../../core/io/spritesheetExporter';
import {
  deserializePxForgeProject,
  serializePxForgeProject,
} from '../../core/io/pxforgeFormat';
import {
  buildThumbnailDataUrl,
  deleteGalleryProject,
  duplicateGalleryProject,
  upsertGalleryProject,
  type ProjectGalleryItem,
} from '../../core/recovery/projectGallery';
import {
  captureDocumentSnapshot as captureDocSnapForTimelapse,
  restoreDocumentSnapshot,
} from '../../core/document/spriteDocument';
import { createPixelBuffer, getPixel, setPixel } from '../../core/raster/pixelBuffer';
import {
  prepareBufferForScaledExport,
  sliceSpritesheetToFrames,
} from '../../core/raster/proTools';
import {
  buildGameDevBundle,
  deserializeStudioBackup,
  generateNormalMapBuffer,
  serializeStudioBackup,
} from '../../core/raster/studioV33Engines';
import { DEFAULT_IMAGE_TO_PIXEL_OPTIONS } from '../../core/raster/imageReference';
import type { LayerSummary } from '../../core/types';
import {
  computeLocalProjectValidation,
  exportAsepriteNative,
  exportGifNative,
  exportJsonMetadataNative,
  exportPngNative,
  fetchAppMetadata,
  isTauriRuntimeAvailable,
  loadAutosaveRecoveryNative,
  loadPxForgeProjectNative,
  sanitizeProjectNameLocal,
  savePxForgeProjectNative,
  validateProjectDimensionsNative,
} from '../../services/tauriBridge';
import {
  bumpEditSequence,
  computeIsDirtyFromHistory,
  editorRuntime,
  nextUniqueId,
  pushRecentProject,
  recompositeCurrentFrame,
  resetSavedStateTracking,
} from '../editorRuntime';
import type { EditorSliceCreator, EditorState, RecentProjectEntry } from './types';

export type ProjectPersistenceActions = Pick<
  EditorState,
  | 'initializeNativeContext'
  | 'createNewProject'
  | 'resizeCanvas'
  | 'setNewProjectDialogOpen'
  | 'setPersistenceModalOpen'
  | 'setPreviewScale'
  | 'markSaved'
  | 'saveProject'
  | 'saveProjectAs'
  | 'openProjectFromContent'
  | 'openProjectFromPath'
  | 'exportActiveFramePng'
  | 'importPngBytes'
  | 'undo'
  | 'redo'
  | 'setHistoryLimits'
  | 'exportAnimatedGif'
  | 'exportSpritesheetBundle'
  | 'exportPngSequenceFiles'
  | 'exportTimelapseGif'
  | 'importAnimatedGifBytes'
  | 'importSpritesheetPngBytes'
  | 'saveCurrentToGallery'
  | 'openProjectFromGallery'
  | 'duplicateGalleryEntry'
  | 'deleteGalleryEntry'
  | 'exportNormalMapPng'
  | 'exportGameDevBundle'
  | 'exportStudioBackupJson'
  | 'importStudioBackupJson'
  | 'toggleFavoriteTemplate'
  | 'createProjectFromTemplate'
  | 'importPngBatch'
  | 'importAsepriteFile'
  | 'exportAsepriteFile'
  | 'triggerAutosaveSnapshot'
  | 'recoverFromAutosave'
  | 'discardAutosave'
  | 'runPerformanceBenchmark'
>;

function createEmptyReferenceState() {
  return {
    hasReference: false,
    name: '',
    originalBuffer: null,
    pixelatedBuffer: null,
    effectiveCropRect: null,
    hasAspectMismatch: false,
    isCropDialogOpen: false,
    displayMode: 'both' as const,
    sourceMode: 'pixelated' as const,
    opacity: 45,
    options: { ...DEFAULT_IMAGE_TO_PIXEL_OPTIONS },
  };
}

export const createProjectPersistenceSlice: EditorSliceCreator<ProjectPersistenceActions> = (
  set,
  get
) => ({
  initializeNativeContext: async () => {
    if (!isTauriRuntimeAvailable()) return;
    const docIdBefore = editorRuntime.currentDocument.id;
    const stateBefore = get();
    const [metadata, validation, rawNativeAutosave] = await Promise.all([
      fetchAppMetadata(),
      validateProjectDimensionsNative(
        stateBefore.width,
        stateBefore.height,
        stateBefore.layers.length,
        stateBefore.frames.length
      ),
      loadAutosaveRecoveryNative(),
    ]);
    const hydratedRecovery = rawNativeAutosave
      ? hydrateAutosaveFromRawJson(rawNativeAutosave)
      : null;

    set((curr) => ({
      appMetadata: metadata,
      ...(hydratedRecovery && !curr.availableRecovery
        ? { availableRecovery: hydratedRecovery }
        : {}),
      ...(editorRuntime.currentDocument.id === docIdBefore &&
      curr.width === stateBefore.width &&
      curr.height === stateBefore.height
        ? { validationInfo: validation }
        : {}),
    }));
  },

  createNewProject: async ({ name, width, height, paletteId }) => {
    const sanitized = sanitizeProjectNameLocal(name);
    if (!sanitized.ok || !sanitized.value) {
      return { ok: false, error: sanitized.error ?? 'Nome de projeto inválido.' };
    }

    const validation = await validateProjectDimensionsNative(width, height, 1, 1);
    if (!validation.valid) {
      return { ok: false, error: validation.message };
    }

    const chosenPaletteId = paletteId ?? get().activePaletteId;
    const baseLayerId = nextUniqueId('layer');
    const baseFrameId = nextUniqueId('frame');

    editorRuntime.currentDocument = createSpriteDocument({
      name: sanitized.value,
      width,
      height,
      paletteId: chosenPaletteId,
      initialLayers: [
        {
          id: baseLayerId,
          name: 'Camada 1',
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'normal',
        },
      ],
      initialFrames: [
        {
          id: baseFrameId,
          index: 0,
          durationMs: 100,
        },
      ],
    });

    editorRuntime.compositedFrameBuffer = createPixelBuffer(width, height);
    editorRuntime.onionSkinBuffer = createPixelBuffer(width, height);
    editorRuntime.overlayPixelBuffer = createPixelBuffer(width, height);
    editorRuntime.strokeBeforeBuffer = null;
    editorRuntime.strokeAccumulatedDirty = null;
    editorRuntime.assistantPreviewBuffer = null;
    editorRuntime.copiedCelClipboard = null;
    editorRuntime.selectionPixelClipboard = null;
    editorRuntime.commandHistory.clear();
    resetSavedStateTracking();
    recompositeCurrentFrame(baseFrameId, get().onionSkinConfig);

    const autoZoom = computeAutoFitZoomPercent(width, height);

    set((state) => ({
      projectName: sanitized.value!,
      currentFilePath: null,
      width,
      height,
      isDirty: false,
      canvasRevision: state.canvasRevision + 1,
      overlayRevision: state.overlayRevision + 1,
      lastDirtyRect: { x: 0, y: 0, width, height },
      selectionRect: null,
      hasSelectionClipboard: false,
      hasCelClipboard: false,
      historyStats: editorRuntime.commandHistory.getStats(),
      interactionStart: null,
      lastStrokePoint: null,
      activePaletteId: chosenPaletteId,
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: baseLayerId,
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      activeFrameId: baseFrameId,
      selectedFrameIds: [baseFrameId],
      tags: editorRuntime.currentDocument.tags.map((t) => ({ ...t })),
      activeTagId: null,
      zoom: autoZoom,
      pan: { x: 0, y: 0 },
      isPlaying: false,
      pingPongSign: 1,
      isNewProjectDialogOpen: false,
      assistantAnalysisReport: null,
      stabilityReport: null,
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      aiCandidates: [],
      referenceImage: createEmptyReferenceState(),
      validationInfo: validation,
      statusMessage: `Projeto em branco "${sanitized.value}" (${width}×${height}) criado com sucesso.`,
    }));

    return { ok: true };
  },

  resizeCanvas: (newWidth, newHeight, anchor = 'top-left') => {
    const state = get();
    const targetW = Math.round(newWidth);
    const targetH = Math.round(newHeight);

    const validation = computeLocalProjectValidation(
      targetW,
      targetH,
      editorRuntime.currentDocument.layers.length,
      editorRuntime.currentDocument.frames.length
    );
    if (!validation.valid) {
      set({ statusMessage: `Dimensões inválidas: ${validation.message}` });
      return { ok: false, error: validation.message };
    }

    if (targetW === editorRuntime.currentDocument.width && targetH === editorRuntime.currentDocument.height) {
      return { ok: true };
    }

    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    resizeSpriteDocument(editorRuntime.currentDocument, targetW, targetH, anchor);

    const after = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'ResizeCanvasCommand',
        label: `Redimensionar Canvas (${before.width}×${before.height} → ${targetW}×${targetH})`,
        before,
        after,
      })
    );
    bumpEditSequence();

    editorRuntime.assistantPreviewBuffer = null;
    editorRuntime.compositedFrameBuffer = createPixelBuffer(targetW, targetH);
    editorRuntime.onionSkinBuffer = createPixelBuffer(targetW, targetH);
    editorRuntime.overlayPixelBuffer = createPixelBuffer(targetW, targetH);
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    const autoZoom = computeAutoFitZoomPercent(targetW, targetH);

    set((prev) => ({
      width: targetW,
      height: targetH,
      zoom: autoZoom,
      pan: { x: 0, y: 0 },
      selectionRect: null,
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      validationInfo: validation,
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Canvas redimensionado de ${before.width}×${before.height} para ${targetW}×${targetH}px (${anchor === 'center' ? 'centralizado' : 'topo-esquerda'}, zoom ${autoZoom}%).`,
    }));

    if (get().referenceImage.originalBuffer) {
      get().updateReferenceImageOptions({});
    }

    return { ok: true };
  },


  setNewProjectDialogOpen: (open) => set({ isNewProjectDialogOpen: open }),
  setPersistenceModalOpen: (open) => set({ isPersistenceModalOpen: open }),
  setPreviewScale: (scale) => set({ previewScale: scale }),

  markSaved: () => {
    void get().saveProject();
  },

  saveProject: async (explicitPath) => {
    const state = get();
    const docToSave = editorRuntime.currentDocument;
    const docIdBefore = docToSave.id;
    const seqBefore = editorRuntime.editSequence;
    const undoIdBefore = editorRuntime.commandHistory.peekUndoId();
    const targetPath =
      explicitPath?.trim() || state.currentFilePath || `${state.projectName}.pxforge`;

    try {
      docToSave.name = state.projectName;
      const serializedJson = serializePxForgeProject(docToSave, state.palettes, {
        referenceImage: state.referenceImage,
      });
      const receipt = await savePxForgeProjectNative(targetPath, serializedJson);

      const entry: RecentProjectEntry = {
        filePath: receipt.filePath,
        name: docToSave.name,
        width: docToSave.width,
        height: docToSave.height,
        lastOpenedAt: new Date().toISOString(),
      };

      if (editorRuntime.currentDocument.id !== docIdBefore) {
        set((prev) => ({
          recentProjects: pushRecentProject(prev.recentProjects, entry),
        }));
        return { ok: true, filePath: receipt.filePath, serializedJson };
      }

      editorRuntime.savedSequence = seqBefore;
      editorRuntime.savedCommandId = undoIdBefore;
      const stillDirty =
        editorRuntime.editSequence !== seqBefore ||
        editorRuntime.commandHistory.peekUndoId() !== undoIdBefore;

      set((prev) => ({
        currentFilePath: receipt.filePath,
        recentProjects: pushRecentProject(prev.recentProjects, entry),
        isDirty: stillDirty,
        statusMessage: `Projeto salvo atomicamente em "${receipt.filePath}" (${receipt.bytesWritten} bytes).`,
      }));

      return { ok: true, filePath: receipt.filePath, serializedJson };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({
        statusMessage: `Erro ao salvar projeto: ${msg}`,
      });
      return { ok: false, error: msg };
    }
  },

  saveProjectAs: async (filePath) => {
    return await get().saveProject(filePath);
  },

  openProjectFromContent: (rawJson, filePath) => {
    try {
      const {
        document: loadedDoc,
        palettes: loadedPalettes,
        referenceImage: loadedReference,
        migratedFromVersion,
      } = deserializePxForgeProject(rawJson);

      editorRuntime.currentDocument = loadedDoc;
      editorRuntime.compositedFrameBuffer = createPixelBuffer(loadedDoc.width, loadedDoc.height);
      editorRuntime.onionSkinBuffer = createPixelBuffer(loadedDoc.width, loadedDoc.height);
      editorRuntime.overlayPixelBuffer = createPixelBuffer(loadedDoc.width, loadedDoc.height);
      editorRuntime.strokeBeforeBuffer = null;
      editorRuntime.strokeAccumulatedDirty = null;
      editorRuntime.assistantPreviewBuffer = null;
      editorRuntime.commandHistory.clear();
      resetSavedStateTracking();

      const firstLayerId = loadedDoc.layers[0]?.id ?? '';
      const firstFrameId = loadedDoc.frames[0]?.id ?? '';
      recompositeCurrentFrame(firstFrameId, get().onionSkinConfig);

      const resolvedPath = filePath?.trim() || `${loadedDoc.name}.pxforge`;
      const entry: RecentProjectEntry = {
        filePath: resolvedPath,
        name: loadedDoc.name,
        width: loadedDoc.width,
        height: loadedDoc.height,
        lastOpenedAt: new Date().toISOString(),
      };

      const autoZoom = computeAutoFitZoomPercent(loadedDoc.width, loadedDoc.height);
      const migrationSuffix = migratedFromVersion
        ? ` [migrado automaticamente de .pxforge v${migratedFromVersion} → v2.0.0]`
        : '';

      set((prev) => ({
        projectName: loadedDoc.name,
        currentFilePath: resolvedPath,
        recentProjects: pushRecentProject(prev.recentProjects, entry),
        width: loadedDoc.width,
        height: loadedDoc.height,
        zoom: autoZoom,
        pan: { x: 0, y: 0 },
        colorMode: loadedDoc.colorMode,
        palettes: loadedPalettes,
        activePaletteId: loadedDoc.activePaletteId,
        layers: loadedDoc.layers.map((l) => ({ ...l })),
        activeLayerId: firstLayerId,
        frames: loadedDoc.frames.map((f) => ({ ...f })),
        activeFrameId: firstFrameId,
        selectedFrameIds: [firstFrameId],
        tags: loadedDoc.tags.map((t) => ({ ...t })),
        activeTagId: null,
        selectionRect: null,
        interactionStart: null,
        lastStrokePoint: null,
        hasAssistantProposal: false,
        assistantProposalLabel: null,
        referenceImage: loadedReference ?? createEmptyReferenceState(),
        isDirty: false,
        isPlaying: false,
        pingPongSign: 1,
        isPersistenceModalOpen: false,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        overlayRevision: prev.overlayRevision + 1,
        validationInfo: computeLocalProjectValidation(
          loadedDoc.width,
          loadedDoc.height,
          loadedDoc.layers.length,
          loadedDoc.frames.length
        ),
        statusMessage: `Projeto "${loadedDoc.name}" carregado com sucesso (${loadedDoc.layers.length} camadas, ${loadedDoc.frames.length} frames).${migrationSuffix}`,
      }));

      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({
        statusMessage: `Falha ao abrir projeto: ${msg}`,
      });
      return { ok: false, error: msg };
    }
  },

  openProjectFromPath: async (filePath) => {
    try {
      const rawJson = await loadPxForgeProjectNative(filePath);
      return get().openProjectFromContent(rawJson, filePath);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({
        statusMessage: `Falha ao ler arquivo "${filePath}": ${msg}`,
      });
      return { ok: false, error: msg };
    }
  },

  exportActiveFramePng: async (scale = 1, filePath, backgroundColor = null) => {
    const state = get();
    try {
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      const safeScale = Math.max(1, Math.min(16, Math.round(scale)));
      const prepared = prepareBufferForScaledExport(
        editorRuntime.compositedFrameBuffer,
        safeScale,
        backgroundColor
      );
      const pngBytes = encodePng(prepared, 1);
      const targetPath =
        filePath?.trim() || `${state.projectName}_frame_${state.activeFrameId}_${safeScale}x.png`;
      const receipt = await exportPngNative(targetPath, pngBytes);
      set({
        statusMessage: `PNG exportado: "${receipt.filePath}" (${prepared.width}×${prepared.height}px, ${safeScale}x${backgroundColor ? ', fundo sólido' : ''}).`,
      });
      return { ok: true, pngBytes, filePath: receipt.filePath };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({
        statusMessage: `Erro ao exportar PNG: ${msg}`,
      });
      return { ok: false, error: msg };
    }
  },

  importPngBytes: (pngBytes, mode = 'layer', layerOrDocName) => {
    const state = get();
    try {
      const decodedBuffer = decodePng(pngBytes);

      if (mode === 'document') {
        const docName = layerOrDocName?.trim() || 'PNG_Importado';
        const layerId = nextUniqueId('layer');
        const frameId = nextUniqueId('frame');

        editorRuntime.currentDocument = createSpriteDocument({
          name: docName,
          width: decodedBuffer.width,
          height: decodedBuffer.height,
          paletteId: state.activePaletteId,
          initialLayers: [
            {
              id: layerId,
              name: 'PNG Base',
              visible: true,
              locked: false,
              opacity: 100,
              blendMode: 'normal',
            },
          ],
          initialFrames: [{ id: frameId, index: 0, durationMs: 100 }],
        });

        const cel = getOrCreateCel(editorRuntime.currentDocument, layerId, frameId);
        cel.buffer.data.set(decodedBuffer.data);

        editorRuntime.compositedFrameBuffer = createPixelBuffer(decodedBuffer.width, decodedBuffer.height);
        editorRuntime.onionSkinBuffer = createPixelBuffer(decodedBuffer.width, decodedBuffer.height);
        editorRuntime.overlayPixelBuffer = createPixelBuffer(decodedBuffer.width, decodedBuffer.height);
        editorRuntime.strokeBeforeBuffer = null;
        editorRuntime.strokeAccumulatedDirty = null;
        editorRuntime.assistantPreviewBuffer = null;
        editorRuntime.commandHistory.clear();
        resetSavedStateTracking();
        bumpEditSequence();
        recompositeCurrentFrame(frameId, state.onionSkinConfig);
        const autoZoom = computeAutoFitZoomPercent(decodedBuffer.width, decodedBuffer.height);

        set((prev) => ({
          projectName: docName,
          currentFilePath: null,
          width: decodedBuffer.width,
          height: decodedBuffer.height,
          zoom: autoZoom,
          pan: { x: 0, y: 0 },
          layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
          activeLayerId: layerId,
          frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
          activeFrameId: frameId,
          selectedFrameIds: [frameId],
          tags: editorRuntime.currentDocument.tags.map((t) => ({ ...t })),
          activeTagId: null,
          selectionRect: null,
          hasAssistantProposal: false,
          assistantProposalLabel: null,
          referenceImage: createEmptyReferenceState(),
          isDirty: true,
          historyStats: editorRuntime.commandHistory.getStats(),
          canvasRevision: prev.canvasRevision + 1,
          overlayRevision: prev.overlayRevision + 1,
          validationInfo: computeLocalProjectValidation(
            decodedBuffer.width,
            decodedBuffer.height,
            1,
            1
          ),
          statusMessage: `PNG importado como novo documento (${decodedBuffer.width}×${decodedBuffer.height}).`,
        }));

        return { ok: true };
      }

      const before = captureDocumentSnapshot(
        editorRuntime.currentDocument,
        state.activeLayerId,
        state.activeFrameId
      );

      const newLayerId = `layer-png-${Date.now()}`;
      const newLayerName =
        layerOrDocName?.trim() || `PNG (${decodedBuffer.width}×${decodedBuffer.height})`;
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

      const targetCel = getOrCreateCel(editorRuntime.currentDocument, newLayerId, state.activeFrameId);
      const copyW = Math.min(editorRuntime.currentDocument.width, decodedBuffer.width);
      const copyH = Math.min(editorRuntime.currentDocument.height, decodedBuffer.height);

      for (let y = 0; y < copyH; y++) {
        for (let x = 0; x < copyW; x++) {
          setPixel(targetCel.buffer, x, y, getPixel(decodedBuffer, x, y));
        }
      }

      const after = captureDocumentSnapshot(editorRuntime.currentDocument, newLayerId, state.activeFrameId);
      editorRuntime.commandHistory.push(
        createDocumentSnapshotCommand({
          type: 'ImportPngLayerCommand',
          label: `Importar PNG "${newLayerName}"`,
          before,
          after,
        })
      );

      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

      set((prev) => ({
        layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
        activeLayerId: newLayerId,
        isDirty: true,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        validationInfo: computeLocalProjectValidation(
          prev.width,
          prev.height,
          editorRuntime.currentDocument.layers.length,
          editorRuntime.currentDocument.frames.length
        ),
        statusMessage: `PNG importado na camada "${newLayerName}".`,
      }));

      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({
        statusMessage: `Falha ao importar PNG: ${msg}`,
      });
      return { ok: false, error: msg };
    }
  },

  undo: () => {
    if (get().interactionStart) {
      get().cancelToolInteraction();
    }
    const state = get();
    const prevW = state.width;
    const prevH = state.height;
    const outcome = editorRuntime.commandHistory.undo(editorRuntime.currentDocument);
    if (!outcome) {
      set({ statusMessage: 'Nada para desfazer.' });
      return false;
    }

    const doc = editorRuntime.currentDocument;
    const nextLayerId =
      outcome.result && outcome.result.activeLayerId
        ? outcome.result.activeLayerId
        : state.activeLayerId;
    const nextFrameId =
      outcome.result && outcome.result.activeFrameId
        ? outcome.result.activeFrameId
        : state.activeFrameId;

    const validLayerId = doc.layers.some((l) => l.id === nextLayerId)
      ? nextLayerId
      : (doc.layers[0]?.id ?? '');
    const validFrameId = doc.frames.some((f) => f.id === nextFrameId)
      ? nextFrameId
      : (doc.frames[0]?.id ?? '');
    const validTagId =
      state.activeTagId && doc.tags.some((t) => t.id === state.activeTagId)
        ? state.activeTagId
        : null;

    editorRuntime.assistantPreviewBuffer = null;
    editorRuntime.overlayPixelBuffer = createPixelBuffer(doc.width, doc.height);
    recompositeCurrentFrame(validFrameId, state.onionSkinConfig);
    const stats = editorRuntime.commandHistory.getStats();
    const nextSel =
      state.selectionRect &&
      state.selectionRect.x < doc.width &&
      state.selectionRect.y < doc.height
        ? {
            x: state.selectionRect.x,
            y: state.selectionRect.y,
            width: Math.min(state.selectionRect.width, doc.width - state.selectionRect.x),
            height: Math.min(state.selectionRect.height, doc.height - state.selectionRect.y),
          }
        : null;

    set((prev) => ({
      width: doc.width,
      height: doc.height,
      activePaletteId: doc.activePaletteId,
      layers: doc.layers.map((l) => ({ ...l })),
      frames: doc.frames.map((f) => ({ ...f })),
      tags: doc.tags.map((t) => ({ ...t })),
      activeTagId: validTagId,
      activeLayerId: validLayerId,
      activeFrameId: validFrameId,
      selectedFrameIds: [validFrameId],
      selectionRect: nextSel,
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      historyStats: stats,
      isDirty: computeIsDirtyFromHistory(),
      validationInfo: computeLocalProjectValidation(
        doc.width,
        doc.height,
        doc.layers.length,
        doc.frames.length
      ),
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Desfeito: ${outcome.command.label}`,
    }));

    if ((prevW !== doc.width || prevH !== doc.height) && get().referenceImage.originalBuffer) {
      get().updateReferenceImageOptions({});
    }
    return true;
  },

  redo: () => {
    if (get().interactionStart) {
      get().cancelToolInteraction();
    }
    const state = get();
    const prevW = state.width;
    const prevH = state.height;
    const outcome = editorRuntime.commandHistory.redo(editorRuntime.currentDocument);
    if (!outcome) {
      set({ statusMessage: 'Nada para refazer.' });
      return false;
    }

    const doc = editorRuntime.currentDocument;
    const nextLayerId =
      outcome.result && outcome.result.activeLayerId
        ? outcome.result.activeLayerId
        : state.activeLayerId;
    const nextFrameId =
      outcome.result && outcome.result.activeFrameId
        ? outcome.result.activeFrameId
        : state.activeFrameId;

    const validLayerId = doc.layers.some((l) => l.id === nextLayerId)
      ? nextLayerId
      : (doc.layers[0]?.id ?? '');
    const validFrameId = doc.frames.some((f) => f.id === nextFrameId)
      ? nextFrameId
      : (doc.frames[0]?.id ?? '');
    const validTagId =
      state.activeTagId && doc.tags.some((t) => t.id === state.activeTagId)
        ? state.activeTagId
        : null;

    editorRuntime.assistantPreviewBuffer = null;
    editorRuntime.overlayPixelBuffer = createPixelBuffer(doc.width, doc.height);
    recompositeCurrentFrame(validFrameId, state.onionSkinConfig);
    const stats = editorRuntime.commandHistory.getStats();
    const nextSel =
      state.selectionRect &&
      state.selectionRect.x < doc.width &&
      state.selectionRect.y < doc.height
        ? {
            x: state.selectionRect.x,
            y: state.selectionRect.y,
            width: Math.min(state.selectionRect.width, doc.width - state.selectionRect.x),
            height: Math.min(state.selectionRect.height, doc.height - state.selectionRect.y),
          }
        : null;

    set((prev) => ({
      width: doc.width,
      height: doc.height,
      activePaletteId: doc.activePaletteId,
      layers: doc.layers.map((l) => ({ ...l })),
      frames: doc.frames.map((f) => ({ ...f })),
      tags: doc.tags.map((t) => ({ ...t })),
      activeTagId: validTagId,
      activeLayerId: validLayerId,
      activeFrameId: validFrameId,
      selectedFrameIds: [validFrameId],
      selectionRect: nextSel,
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      historyStats: stats,
      isDirty: computeIsDirtyFromHistory(),
      validationInfo: computeLocalProjectValidation(
        doc.width,
        doc.height,
        doc.layers.length,
        doc.frames.length
      ),
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Refeito: ${outcome.command.label}`,
    }));

    if ((prevW !== doc.width || prevH !== doc.height) && get().referenceImage.originalBuffer) {
      get().updateReferenceImageOptions({});
    }
    return true;
  },

  setHistoryLimits: (options) => {
    editorRuntime.commandHistory.setLimits(options);
    set({
      historyStats: editorRuntime.commandHistory.getStats(),
    });
  },


  exportAnimatedGif: async (filePath, scale = 1, backgroundColor = null) => {
    const state = get();
    try {
      const safeScale = Math.max(1, Math.min(16, Math.round(scale)));
      const gifFrames = editorRuntime.currentDocument.frames.map((frame) => {
        const buf = createPixelBuffer(
          editorRuntime.currentDocument.width,
          editorRuntime.currentDocument.height
        );
        compositeFrameLayers(editorRuntime.currentDocument, frame.id, buf);
        const prepared =
          safeScale > 1 || backgroundColor
            ? prepareBufferForScaledExport(buf, safeScale, backgroundColor)
            : buf;
        return {
          buffer: prepared,
          durationMs: frame.durationMs,
        };
      });

      const gifBytes = encodeAnimatedGif(gifFrames, state.loopPlayback);
      const targetPath = filePath?.trim() || `${state.projectName}_${safeScale}x.gif`;
      const receipt = await exportGifNative(targetPath, gifBytes);
      const outW = editorRuntime.currentDocument.width * safeScale;
      const outH = editorRuntime.currentDocument.height * safeScale;

      set({
        statusMessage: `GIF animado exportado: "${receipt.filePath}" (${outW}×${outH}px, ${safeScale}x, ${gifFrames.length} frames, ${receipt.bytesWritten} bytes).`,
      });
      return { ok: true, gifBytes, filePath: receipt.filePath };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao exportar GIF: ${msg}` });
      return { ok: false, error: msg };
    }
  },

  exportSpritesheetBundle: async (config, baseFilePath) => {
    const state = get();
    try {
      const cleanBase =
        baseFilePath?.trim().replace(/\.(png|json)$/i, '') ||
        `${state.projectName}_spritesheet`;
      const pngPath = `${cleanBase}.png`;
      const jsonPath = `${cleanBase}.json`;

      const bundle = generateSpritesheet(editorRuntime.currentDocument, {
        ...config,
        imageFileName: pngPath,
      });

      await exportPngNative(pngPath, bundle.pngBytes);
      await exportJsonMetadataNative(jsonPath, bundle.metadataJson);

      set({
        statusMessage: `Spritesheet (${bundle.layout.sheetWidth}×${bundle.layout.sheetHeight}) e JSON (${config.enginePreset}) exportados: "${pngPath}" + "${jsonPath}".`,
      });
      return { ok: true, bundle, pngPath, jsonPath };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao exportar Spritesheet: ${msg}` });
      return { ok: false, error: msg };
    }
  },

  exportPngSequenceFiles: async (scale = 1, backgroundColor = null) => {
    try {
      const safeScale = Math.max(1, Math.min(16, Math.round(scale)));
      let items: PngSequenceItem[];
      if (backgroundColor) {
        items = editorRuntime.currentDocument.frames.map((frame, index) => {
          const buf = createPixelBuffer(
            editorRuntime.currentDocument.width,
            editorRuntime.currentDocument.height
          );
          compositeFrameLayers(editorRuntime.currentDocument, frame.id, buf);
          const prepared = prepareBufferForScaledExport(buf, safeScale, backgroundColor);
          const pngBytes = encodePng(prepared, 1);
          const padded = String(index + 1).padStart(3, '0');
          return {
            fileName: `${editorRuntime.currentDocument.name}_frame_${padded}_${safeScale}x.png`,
            frameId: frame.id,
            frameIndex: index,
            durationMs: frame.durationMs,
            pngBytes,
          };
        });
      } else {
        items = generatePngSequence(editorRuntime.currentDocument, safeScale);
      }
      for (const item of items) {
        await exportPngNative(item.fileName, item.pngBytes);
      }
      set({
        statusMessage: `Sequência de ${items.length} arquivo(s) PNG (${safeScale}x) exportada com sucesso.`,
      });
      return { ok: true, items };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao exportar sequência PNG: ${msg}` });
      return { ok: false, error: msg };
    }
  },

  exportTimelapseGif: async (scale = 4, backgroundColor = null) => {
    const state = get();
    try {
      const safeScale = Math.max(1, Math.min(16, Math.round(scale)));
      const doc = editorRuntime.currentDocument;
      const undoEntries = editorRuntime.commandHistory.getUndoEntries();

      // Clona o documento atual em memória para reconstruir os passos sem alterar o estado vivo
      const originalSnap = captureDocSnapForTimelapse(doc, state.activeLayerId, state.activeFrameId);
      const tempDoc = createSpriteDocument({
        name: doc.name,
        width: doc.width,
        height: doc.height,
        paletteId: doc.activePaletteId,
        initialLayers: doc.layers.map((l) => ({ ...l })),
        initialFrames: doc.frames.map((f) => ({ ...f })),
      });
      restoreDocumentSnapshot(tempDoc, originalSnap);

      const reversedFrames: GifFrameInput[] = [];
      const captureComposite = (durationMs: number) => {
        const comp = createPixelBuffer(tempDoc.width, tempDoc.height);
        const fId = tempDoc.frames.some((f) => f.id === state.activeFrameId)
          ? state.activeFrameId
          : (tempDoc.frames[0]?.id ?? '');
        if (fId) {
          compositeFrameLayers(tempDoc, fId, comp);
        }
        const prepared =
          safeScale > 1 || backgroundColor
            ? prepareBufferForScaledExport(comp, safeScale, backgroundColor)
            : comp;
        reversedFrames.push({ buffer: prepared, durationMs });
      };

      // Estado final (com pausa de 700ms para admirar a arte pronta)
      captureComposite(700);

      // Volta pelo histórico até 39 passos anteriores (amostrando uniformemente se houver muitos)
      const maxSteps = 39;
      const stride = Math.max(1, Math.ceil(undoEntries.length / maxSteps));
      for (let i = undoEntries.length - 1; i >= 0; i--) {
        const cmd = undoEntries[i];
        if (!cmd) continue;
        try {
          cmd.undo(tempDoc);
          if (
            tempDoc.width === doc.width &&
            tempDoc.height === doc.height &&
            (i === 0 || (undoEntries.length - i) % stride === 0)
          ) {
            captureComposite(120);
          }
        } catch {
          break;
        }
      }

      const timelapseFrames = reversedFrames.reverse();
      const gifBytes = encodeAnimatedGif(timelapseFrames, true);
      const targetPath = `${state.projectName}_timelapse_${safeScale}x.gif`;
      const receipt = await exportGifNative(targetPath, gifBytes);

      set({
        statusMessage: `Timelapse GIF exportado (${timelapseFrames.length} etapas, ${safeScale}x): "${receipt.filePath}"!`,
      });
      return { ok: true, gifBytes, frameCount: timelapseFrames.length, filePath: receipt.filePath };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao gerar Timelapse GIF: ${msg}` });
      return { ok: false, error: msg };
    }
  },

  importAnimatedGifBytes: (gifBytes, name = 'GIF_Importado') => {
    const state = get();
    try {
      const decoded = decodeAnimatedGif(gifBytes);
      const cleanName = name.replace(/\.gif$/i, '').trim() || 'GIF_Importado';
      const layerId = nextUniqueId('layer-gif');
      const frames = decoded.frames.map((fr, idx) => ({
        id: nextUniqueId(`frame-gif-${idx}`),
        index: idx,
        durationMs: fr.durationMs,
      }));

      editorRuntime.currentDocument = createSpriteDocument({
        name: cleanName,
        width: decoded.width,
        height: decoded.height,
        paletteId: state.activePaletteId,
        initialLayers: [
          {
            id: layerId,
            name: 'GIF Animado',
            visible: true,
            locked: false,
            opacity: 100,
            blendMode: 'normal',
          },
        ],
        initialFrames: frames,
      });

      decoded.frames.forEach((fr, idx) => {
        const cel = getOrCreateCel(editorRuntime.currentDocument, layerId, frames[idx]!.id);
        cel.buffer.data.set(fr.buffer.data);
      });

      const firstFrameId = frames[0]!.id;
      editorRuntime.compositedFrameBuffer = createPixelBuffer(decoded.width, decoded.height);
      editorRuntime.onionSkinBuffer = createPixelBuffer(decoded.width, decoded.height);
      editorRuntime.overlayPixelBuffer = createPixelBuffer(decoded.width, decoded.height);
      editorRuntime.commandHistory.clear();
      resetSavedStateTracking();
      bumpEditSequence();
      recompositeCurrentFrame(firstFrameId, state.onionSkinConfig);
      const autoZoom = computeAutoFitZoomPercent(decoded.width, decoded.height);

      set((prev) => ({
        projectName: cleanName,
        currentFilePath: null,
        width: decoded.width,
        height: decoded.height,
        zoom: autoZoom,
        pan: { x: 0, y: 0 },
        layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
        activeLayerId: layerId,
        frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
        activeFrameId: firstFrameId,
        selectedFrameIds: [firstFrameId],
        tags: [],
        activeTagId: null,
        selectionRect: null,
        timelineVisible: true,
        isDirty: true,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        validationInfo: computeLocalProjectValidation(
          decoded.width,
          decoded.height,
          1,
          frames.length
        ),
        statusMessage: `GIF "${cleanName}" importado com ${frames.length} frame(s) editáveis (${decoded.width}×${decoded.height}px)!`,
      }));
      return { ok: true, frameCount: frames.length };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao importar GIF: ${msg}` });
      return { ok: false, error: msg };
    }
  },

  importSpritesheetPngBytes: (pngBytes, cols, rows, name = 'Spritesheet') => {
    const state = get();
    try {
      const decoded = decodePng(pngBytes);
      const sliced = sliceSpritesheetToFrames(decoded, cols, rows);
      if (sliced.length === 0) {
        return { ok: false, error: 'Nenhum frame encontrado ao fatiar Spritesheet.' };
      }
      const frameW = sliced[0]!.width;
      const frameH = sliced[0]!.height;
      const cleanName = name.replace(/\.png$/i, '').trim() || 'Spritesheet';
      const layerId = nextUniqueId('layer-sheet');
      const frames = sliced.map((_, idx) => ({
        id: nextUniqueId(`frame-sheet-${idx}`),
        index: idx,
        durationMs: 110,
      }));

      editorRuntime.currentDocument = createSpriteDocument({
        name: cleanName,
        width: frameW,
        height: frameH,
        paletteId: state.activePaletteId,
        initialLayers: [
          {
            id: layerId,
            name: 'Spritesheet',
            visible: true,
            locked: false,
            opacity: 100,
            blendMode: 'normal',
          },
        ],
        initialFrames: frames,
      });

      sliced.forEach((buf, idx) => {
        const cel = getOrCreateCel(editorRuntime.currentDocument, layerId, frames[idx]!.id);
        cel.buffer.data.set(buf.data);
      });

      const firstFrameId = frames[0]!.id;
      editorRuntime.compositedFrameBuffer = createPixelBuffer(frameW, frameH);
      editorRuntime.onionSkinBuffer = createPixelBuffer(frameW, frameH);
      editorRuntime.overlayPixelBuffer = createPixelBuffer(frameW, frameH);
      editorRuntime.commandHistory.clear();
      resetSavedStateTracking();
      bumpEditSequence();
      recompositeCurrentFrame(firstFrameId, state.onionSkinConfig);
      const autoZoom = computeAutoFitZoomPercent(frameW, frameH);

      set((prev) => ({
        projectName: cleanName,
        currentFilePath: null,
        width: frameW,
        height: frameH,
        zoom: autoZoom,
        pan: { x: 0, y: 0 },
        layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
        activeLayerId: layerId,
        frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
        activeFrameId: firstFrameId,
        selectedFrameIds: [firstFrameId],
        tags: [],
        activeTagId: null,
        selectionRect: null,
        timelineVisible: true,
        isDirty: true,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        validationInfo: computeLocalProjectValidation(frameW, frameH, 1, frames.length),
        statusMessage: `Spritesheet "${cleanName}" fatiado em ${frames.length} frames (${frameW}×${frameH}px)!`,
      }));
      return { ok: true, frameCount: frames.length };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao importar Spritesheet: ${msg}` });
      return { ok: false, error: msg };
    }
  },

  saveCurrentToGallery: () => {
    const state = get();
    const doc = editorRuntime.currentDocument;
    doc.name = state.projectName;
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    const serializedPxForge = serializePxForgeProject(doc, state.palettes, {
      referenceImage: state.referenceImage,
    });
    const entry: ProjectGalleryItem = {
      id: `gal-${doc.id}`,
      name: doc.name,
      width: doc.width,
      height: doc.height,
      frameCount: doc.frames.length,
      layerCount: doc.layers.length,
      updatedAt: new Date().toISOString(),
      thumbnailDataUrl: buildThumbnailDataUrl(editorRuntime.compositedFrameBuffer),
      serializedPxForge,
    };
    const updated = upsertGalleryProject(entry);
    set({
      galleryProjects: updated,
      statusMessage: `Projeto "${doc.name}" salvo na Galeria Visual (${updated.length} projeto(s))!`,
    });
    return entry;
  },

  openProjectFromGallery: (id) => {
    const entry = get().galleryProjects.find((e) => e.id === id);
    if (!entry) return { ok: false, error: 'Projeto não encontrado na galeria.' };
    return get().openProjectFromContent(entry.serializedPxForge, `${entry.name}.pxforge`);
  },

  duplicateGalleryEntry: (id) => {
    const updated = duplicateGalleryProject(id);
    set({
      galleryProjects: updated,
      statusMessage: 'Cópia do projeto criada na Galeria Visual!',
    });
  },

  deleteGalleryEntry: (id) => {
    const updated = deleteGalleryProject(id);
    set({
      galleryProjects: updated,
      statusMessage: 'Projeto removido da Galeria Visual.',
    });
  },

  toggleFavoriteTemplate: (templateId) =>
    set((state) => {
      const exists = state.favoriteTemplateIds.includes(templateId);
      const nextFavs = exists
        ? state.favoriteTemplateIds.filter((id) => id !== templateId)
        : [...state.favoriteTemplateIds, templateId];
      return {
        favoriteTemplateIds: nextFavs,
        statusMessage: exists
          ? 'Template removido dos favoritos.'
          : 'Template adicionado aos favoritos.',
      };
    }),

  createProjectFromTemplate: (templateId, customName) => {
    const template = PROJECT_TEMPLATE_LIBRARY.find((t) => t.id === templateId);
    if (!template) {
      return { ok: false, error: `Template "${templateId}" não encontrado.` };
    }

    const instantiated = instantiateDocumentFromTemplate(template, customName);
    editorRuntime.currentDocument = instantiated;
    editorRuntime.compositedFrameBuffer = createPixelBuffer(instantiated.width, instantiated.height);
    editorRuntime.onionSkinBuffer = createPixelBuffer(instantiated.width, instantiated.height);
    editorRuntime.overlayPixelBuffer = createPixelBuffer(instantiated.width, instantiated.height);
    editorRuntime.strokeBeforeBuffer = null;
    editorRuntime.strokeAccumulatedDirty = null;
    editorRuntime.assistantPreviewBuffer = null;
    editorRuntime.commandHistory.clear();
    resetSavedStateTracking();

    const firstLayerId =
      instantiated.layers.length > 1
        ? instantiated.layers[1]!.id
        : (instantiated.layers[0]?.id ?? '');
    const firstFrameId = instantiated.frames[0]?.id ?? '';
    recompositeCurrentFrame(firstFrameId, get().onionSkinConfig);
    const autoZoom = computeAutoFitZoomPercent(instantiated.width, instantiated.height);

    set((prev) => ({
      projectName: instantiated.name,
      currentFilePath: null,
      width: instantiated.width,
      height: instantiated.height,
      zoom: autoZoom,
      pan: { x: 0, y: 0 },
      activePaletteId: instantiated.activePaletteId,
      layers: instantiated.layers.map((l) => ({ ...l })),
      activeLayerId: firstLayerId,
      frames: instantiated.frames.map((f) => ({ ...f })),
      activeFrameId: firstFrameId,
      selectedFrameIds: [firstFrameId],
      tags: instantiated.tags.map((t) => ({ ...t })),
      activeTagId: instantiated.tags[0]?.id ?? null,
      selectionRect: null,
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      referenceImage: createEmptyReferenceState(),
      isDirty: false,
      isPlaying: false,
      isNewProjectDialogOpen: false,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      validationInfo: computeLocalProjectValidation(
        instantiated.width,
        instantiated.height,
        instantiated.layers.length,
        instantiated.frames.length
      ),
      statusMessage: `Projeto criado a partir do template "${template.name}".`,
    }));

    return { ok: true };
  },

  importPngBatch: (items, mode = 'frames') => {
    const state = get();
    if (!items || items.length === 0) {
      return { ok: false, importedCount: 0, error: 'Nenhum arquivo PNG informado para importação em lote.' };
    }
    if (mode === 'frames') {
      const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
      if (!activeLayer || activeLayer.locked) {
        return { ok: false, importedCount: 0, error: 'Desbloqueie a camada ativa antes de importar frames em lote.' };
      }
    }

    try {
      const before = captureDocumentSnapshot(
        editorRuntime.currentDocument,
        state.activeLayerId,
        state.activeFrameId
      );

      let importedCount = 0;

      if (mode === 'frames') {
        for (const item of items) {
          const decoded = decodePng(item.bytes);
          const nextIdx = editorRuntime.currentDocument.frames.length;
          const newFrameId = `frame-batch-${Date.now()}-${nextIdx}`;
          editorRuntime.currentDocument.frames.push({
            id: newFrameId,
            index: nextIdx,
            durationMs: 100,
          });

          for (const layer of editorRuntime.currentDocument.layers) {
            getOrCreateCel(editorRuntime.currentDocument, layer.id, newFrameId);
          }

          const targetCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, newFrameId);
          const copyW = Math.min(editorRuntime.currentDocument.width, decoded.width);
          const copyH = Math.min(editorRuntime.currentDocument.height, decoded.height);
          for (let y = 0; y < copyH; y++) {
            for (let x = 0; x < copyW; x++) {
              setPixel(targetCel.buffer, x, y, getPixel(decoded, x, y));
            }
          }
          importedCount++;
        }
      } else {
        for (const item of items) {
          const decoded = decodePng(item.bytes);
          const newLayerId = `layer-batch-${Date.now()}-${importedCount}`;
          const newLayer: LayerSummary = {
            id: newLayerId,
            name: item.name.replace(/\.png$/i, '') || `Batch ${importedCount + 1}`,
            visible: true,
            locked: false,
            opacity: 100,
            blendMode: 'normal',
          };
          editorRuntime.currentDocument.layers = [newLayer, ...editorRuntime.currentDocument.layers];
          for (const frame of editorRuntime.currentDocument.frames) {
            getOrCreateCel(editorRuntime.currentDocument, newLayerId, frame.id);
          }
          const targetCel = getOrCreateCel(
            editorRuntime.currentDocument,
            newLayerId,
            state.activeFrameId
          );
          const copyW = Math.min(editorRuntime.currentDocument.width, decoded.width);
          const copyH = Math.min(editorRuntime.currentDocument.height, decoded.height);
          for (let y = 0; y < copyH; y++) {
            for (let x = 0; x < copyW; x++) {
              setPixel(targetCel.buffer, x, y, getPixel(decoded, x, y));
            }
          }
          importedCount++;
        }
      }

      const lastFrameId =
        editorRuntime.currentDocument.frames[editorRuntime.currentDocument.frames.length - 1]?.id ?? state.activeFrameId;
      const topLayerId = editorRuntime.currentDocument.layers[0]?.id ?? state.activeLayerId;

      const after = captureDocumentSnapshot(editorRuntime.currentDocument, topLayerId, lastFrameId);
      editorRuntime.commandHistory.push(
        createDocumentSnapshotCommand({
          type: 'ImportPngBatchCommand',
          label: `Importar Lote PNG (${importedCount} arquivos)`,
          before,
          after,
        })
      );

      recompositeCurrentFrame(lastFrameId, state.onionSkinConfig);

      set((prev) => ({
        layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
        frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
        activeLayerId: topLayerId,
        activeFrameId: lastFrameId,
        selectedFrameIds: [lastFrameId],
        isDirty: true,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        validationInfo: computeLocalProjectValidation(
          prev.width,
          prev.height,
          editorRuntime.currentDocument.layers.length,
          editorRuntime.currentDocument.frames.length
        ),
        statusMessage: `Importação em lote concluída: ${importedCount} arquivo(s) PNG importado(s) como ${mode === 'frames' ? 'frames' : 'camadas'}.`,
      }));

      return { ok: true, importedCount };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro na importação em lote: ${msg}` });
      return { ok: false, importedCount: 0, error: msg };
    }
  },

  importAsepriteFile: (bytes, fileName) => {
    try {
      const cleanName =
        fileName?.trim().replace(/\.(ase|aseprite)$/i, '') || 'Projeto_Aseprite';
      const result = importAsepriteBinary(bytes, cleanName);

      editorRuntime.currentDocument = result.document;
      editorRuntime.compositedFrameBuffer = createPixelBuffer(
        result.document.width,
        result.document.height
      );
      editorRuntime.onionSkinBuffer = createPixelBuffer(result.document.width, result.document.height);
      editorRuntime.overlayPixelBuffer = createPixelBuffer(
        result.document.width,
        result.document.height
      );
      editorRuntime.strokeBeforeBuffer = null;
      editorRuntime.strokeAccumulatedDirty = null;
      editorRuntime.assistantPreviewBuffer = null;
      editorRuntime.commandHistory.clear();
      resetSavedStateTracking();
      bumpEditSequence();

      const firstLayerId = result.document.layers[0]?.id ?? '';
      const firstFrameId = result.document.frames[0]?.id ?? '';
      recompositeCurrentFrame(firstFrameId, get().onionSkinConfig);
      const autoZoom = computeAutoFitZoomPercent(result.document.width, result.document.height);

      set((prev) => {
        const nextPalettes = result.palette
          ? [...prev.palettes.filter((p) => p.id !== result.palette!.id), result.palette]
          : prev.palettes;
        const activePalId = result.palette ? result.palette.id : prev.activePaletteId;

        return {
          projectName: result.document.name,
          currentFilePath: null,
          width: result.document.width,
          height: result.document.height,
          zoom: autoZoom,
          pan: { x: 0, y: 0 },
          palettes: nextPalettes,
          activePaletteId: activePalId,
          layers: result.document.layers.map((l) => ({ ...l })),
          activeLayerId: firstLayerId,
          frames: result.document.frames.map((f) => ({ ...f })),
          activeFrameId: firstFrameId,
          selectedFrameIds: [firstFrameId],
          tags: result.document.tags.map((t) => ({ ...t })),
          activeTagId: result.document.tags[0]?.id ?? null,
          selectionRect: null,
          hasAssistantProposal: false,
          assistantProposalLabel: null,
          referenceImage: createEmptyReferenceState(),
          lastCompatibilityWarnings: result.warnings,
          isDirty: true,
          isPersistenceModalOpen: false,
          historyStats: editorRuntime.commandHistory.getStats(),
          canvasRevision: prev.canvasRevision + 1,
          overlayRevision: prev.overlayRevision + 1,
          validationInfo: computeLocalProjectValidation(
            result.document.width,
            result.document.height,
            result.document.layers.length,
            result.document.frames.length
          ),
          statusMessage:
            result.warnings.length > 0
              ? `Aseprite "${result.document.name}" importado com ${result.warnings.length} aviso(s) de compatibilidade.`
              : `Aseprite "${result.document.name}" importado integralmente (${result.document.layers.length} camadas, ${result.document.frames.length} frames).`,
        };
      });

      return {
        ok: true,
        warnings: result.warnings,
        unsupportedFeatures: result.unsupportedFeatures,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao importar .aseprite: ${msg}` });
      return { ok: false, warnings: [], unsupportedFeatures: [], error: msg };
    }
  },

  exportAsepriteFile: () => {
    const state = get();
    try {
      const activePal =
        state.palettes.find((p) => p.id === state.activePaletteId) ?? state.palettes[0];
      const bytes = exportAsepriteBinary(
        editorRuntime.currentDocument,
        activePal ? activePal.colors : []
      );
      const fileName = `${state.projectName}.aseprite`;
      void exportAsepriteNative(fileName, bytes)
        .then((receipt) => {
          set({
            statusMessage: `Arquivo Aseprite exportado em "${receipt.filePath}" (${receipt.bytesWritten} bytes).`,
          });
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          set({ statusMessage: `Erro ao gravar .aseprite em disco: ${msg}` });
        });
      set({
        statusMessage: `Arquivo Aseprite "${fileName}" gerado (${bytes.byteLength} bytes).`,
      });
      return { ok: true, bytes, fileName };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao exportar .aseprite: ${msg}` });
      return { ok: false, error: msg };
    }
  },


  triggerAutosaveSnapshot: () => {
    const state = get();
    editorRuntime.currentDocument.name = state.projectName;
    const entry = writeAutosaveSnapshot(
      editorRuntime.currentDocument,
      state.palettes,
      state.currentFilePath,
      state.referenceImage
    );
    set({
      availableRecovery: entry,
      statusMessage: `Autosave gravado com sucesso (${new Date(entry.savedAt).toLocaleTimeString()}).`,
    });
    return entry;
  },

  recoverFromAutosave: () => {
    try {
      const {
        document: recoveredDoc,
        palettes: recoveredPalettes,
        referenceImage: recoveredReference,
        entry,
      } = recoverFromAutosaveSnapshot();

      editorRuntime.currentDocument = recoveredDoc;
      editorRuntime.compositedFrameBuffer = createPixelBuffer(recoveredDoc.width, recoveredDoc.height);
      editorRuntime.onionSkinBuffer = createPixelBuffer(recoveredDoc.width, recoveredDoc.height);
      editorRuntime.overlayPixelBuffer = createPixelBuffer(recoveredDoc.width, recoveredDoc.height);
      editorRuntime.strokeBeforeBuffer = null;
      editorRuntime.strokeAccumulatedDirty = null;
      editorRuntime.assistantPreviewBuffer = null;
      editorRuntime.commandHistory.clear();
      resetSavedStateTracking();
      bumpEditSequence();

      const firstLayerId = recoveredDoc.layers[0]?.id ?? '';
      const firstFrameId = recoveredDoc.frames[0]?.id ?? '';
      recompositeCurrentFrame(firstFrameId, get().onionSkinConfig);
      const autoZoom = computeAutoFitZoomPercent(recoveredDoc.width, recoveredDoc.height);

      set((prev) => ({
        projectName: recoveredDoc.name,
        currentFilePath: entry.originPath,
        width: recoveredDoc.width,
        height: recoveredDoc.height,
        zoom: autoZoom,
        pan: { x: 0, y: 0 },
        palettes: recoveredPalettes,
        activePaletteId: recoveredDoc.activePaletteId,
        layers: recoveredDoc.layers.map((l) => ({ ...l })),
        activeLayerId: firstLayerId,
        frames: recoveredDoc.frames.map((f) => ({ ...f })),
        activeFrameId: firstFrameId,
        selectedFrameIds: [firstFrameId],
        tags: recoveredDoc.tags.map((t) => ({ ...t })),
        activeTagId: null,
        selectionRect: null,
        hasAssistantProposal: false,
        assistantProposalLabel: null,
        referenceImage: recoveredReference ?? createEmptyReferenceState(),
        isDirty: true,
        isPlaying: false,
        historyStats: editorRuntime.commandHistory.getStats(),
        validationInfo: computeLocalProjectValidation(
          recoveredDoc.width,
          recoveredDoc.height,
          recoveredDoc.layers.length,
          recoveredDoc.frames.length
        ),
        canvasRevision: prev.canvasRevision + 1,
        overlayRevision: prev.overlayRevision + 1,
        statusMessage: `Sessão "${entry.projectName}" recuperada de ${entry.savedAt}.`,
      }));

      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Falha ao recuperar autosave: ${msg}` });
      return { ok: false, error: msg };
    }
  },

  discardAutosave: () => {
    discardAutosaveSnapshot();
    set({
      availableRecovery: null,
      statusMessage: 'Snapshot de recuperação descartado.',
    });
  },

  runPerformanceBenchmark: () => {
    const result = runRasterPerformanceBenchmark(editorRuntime.currentDocument);
    set({
      lastBenchmark: result,
      statusMessage: `Benchmark (${result.resolution}): Stroke ${result.strokeLatencyMs}ms | Fill ${result.floodFillLatencyMs}ms | Comp ${result.compositionLatencyMs}ms (${result.estimatedViewportFps} FPS).`,
    });
    return result;
  },

  exportNormalMapPng: async () => {
    const state = get();
    try {
      const normalBuf = generateNormalMapBuffer(editorRuntime.compositedFrameBuffer, 2.4);
      const pngBytes = encodePng(normalBuf, 1);
      const targetPath = `${state.projectName}_normal.png`;
      const receipt = await exportPngNative(targetPath, pngBytes);
      set({
        statusMessage: `Normal Map 2D exportado em "${receipt.filePath}" (${pngBytes.byteLength} bytes)!`,
      });
      return { ok: true, pngBytes, filePath: receipt.filePath };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao gerar Normal Map: ${msg}` });
      return { ok: false, error: msg };
    }
  },

  exportGameDevBundle: async (preset = 'godot_spriteframes') => {
    const state = get();
    try {
      const bundle = buildGameDevBundle(editorRuntime.currentDocument, {
        enginePreset: preset,
        gifScale: 4,
      });
      const slug = state.projectName.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'studio_pixel_art';
      await exportPngNative(`${slug}_sheet.png`, bundle.spritesheetPng);
      await exportJsonMetadataNative(`${slug}_sheet.json`, bundle.spritesheetJson);
      await exportPngNative(`${slug}_sheet_normal.png`, bundle.normalMapPng);
      await exportGifNative(`${slug}_preview_4x.gif`, bundle.previewGif);
      set({
        statusMessage: `Pacote Game Dev (${preset}) gerado: Spritesheet + JSON + Normal Map + GIF 4×!`,
      });
      return { ok: true, bundle };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro no Pacote Game Dev: ${msg}` });
      return { ok: false, error: msg };
    }
  },

  exportStudioBackupJson: () => {
    const state = get();
    const raw = serializeStudioBackup(state.galleryProjects, state.palettes);
    set({
      statusMessage: `Backup .pxbackup gerado (${state.galleryProjects.length} projetos, ${state.palettes.length} paletas)!`,
    });
    return raw;
  },

  importStudioBackupJson: (rawJson) => {
    try {
      const parsed = deserializeStudioBackup(rawJson);
      let projectsImported = 0;
      let latestGallery = get().galleryProjects;
      for (const item of parsed.galleryProjects) {
        latestGallery = upsertGalleryProject(item);
        projectsImported++;
      }

      const curPalettes = get().palettes;
      const mergedPalettes = [...curPalettes];
      let palettesImported = 0;
      for (const pal of parsed.palettes) {
        if (!mergedPalettes.some((p) => p.id === pal.id)) {
          mergedPalettes.push(pal);
          palettesImported++;
        }
      }

      set({
        galleryProjects: latestGallery,
        palettes: mergedPalettes,
        statusMessage: `Backup .pxbackup importado: ${projectsImported} projeto(s) e ${palettesImported} paleta(s)!`,
      });
      return { ok: true, projectsImported, palettesImported };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao importar .pxbackup: ${msg}` });
      return { ok: false, projectsImported: 0, palettesImported: 0, error: msg };
    }
  },

});
