import { computeAutoFitZoomPercent, ZOOM_STEPS } from '../../core/geometry/coordinates';
import type { OnionSkinConfig } from '../../core/animation/animationEngine';
import {
  createDocumentSnapshotCommand,
  createRasterPatchCommand,
} from '../../core/commands/commandHistory';
import {
  captureDocumentSnapshot,
  compositeFrameLayers,
  createSpriteDocument,
  getOrCreateCel,
  rotateSpriteDocument90,
} from '../../core/document/spriteDocument';
import { rgbaEquals, rgbaToHex } from '../../core/palettes/defaultPalettes';
import {
  exportPaletteToText,
  parsePaletteFromText,
  quantizeBufferToCount,
  replaceColorInBuffer,
} from '../../core/palettes/paletteFormats';
import { floodFillIterative } from '../../core/raster/algorithms';
import {
  adjustBufferHsl,
  applyAlphaLockMask,
  computeShadedColor,
  drawPixelGradient,
  filterPixelPerfectPath,
  generateHueShiftedRamp,
  isPointInSelection,
  sampleLinePoints,
  shouldPaintDitherPixel,
  stampCustomBrush,
} from '../../core/raster/proTools';
import {
  computeAspectLockedCropRect,
  convertImageBufferToPixelArt,
  extractCroppedReferenceBuffer,
  hasAspectRatioMismatch,
} from '../../core/raster/imageReference';
import {
  clearPixelBuffer,
  clonePixelBuffer,
  createPixelBuffer,
  extractSubBuffer,
  getPixel,
  isWithinBounds,
  mergeDirtyRects,
  setPixel,
  type DirtyRect,
} from '../../core/raster/pixelBuffer';
import {
  applyDropShadow,
  applyDoubleOutline,
  applyOuterGlow,
  buildPolygonMask,
  cleanPixelArtOrphansAndJaggies,
  computeLassoSelectionBounds,
  drawPolygonOnBuffer,
  rotateBufferRotSprite,
  scaleBufferRegion,
  stampPixelText,
} from '../../core/raster/studioV33Engines';
import {
  applySelectiveColoredOutline,
  buildEmotesExportKit,
  BUILTIN_STAMP_LIBRARY,
  computePixelSprayPoints,
  encodeMultiResIco,
  exportSpriteToCode,
  exportSpriteToCssBoxShadow,
  exportSpriteToSvg,
  generateCombatFxFrames,
  ONION_SKIN_TINT_PRESETS,
  PROJECT_STARTER_TEMPLATES,
  renderBuiltinStampBuffer,
  RETRO_CONSOLE_PROFILES,
  rotateBufferAroundPivot,
} from '../../core/raster/studioV35Engines';
import {
  analyzeUsedCanvasColors,
  buildShowcaseCardPng,
  decodeBase64ToPixelBuffer,
  encodePixelBufferToBase64,
  eraseMatchingColorPoint,
  findNearestOtherColor,
  generateAmbientVfxFrames,
  generateHarmonyPalette,
  paintLiveOutlinePoint,
  persistSavedStampsToStorage,
  shearPixelBufferRegion,
  squashStretchPixelBufferRegion,
  transformCustomBrushBuffer,
  type SavedCustomStamp,
} from '../../core/raster/studioV36Engines';
import {
  applyAutoOutline,
  computeSymmetryPoints,
  flipBufferHorizontal,
  flipBufferVertical,
  rotateBuffer90,
  selectBoundsByColor,
  selectMagicWandConnected,
  translateBufferRegion,
} from '../../core/raster/transforms';
import { saveLocale } from '../../core/i18n/translations';
import { TOOL_DEFINITIONS, type ThemeMode } from '../../core/types';
import { computeLocalProjectValidation } from '../../services/tauriBridge';
import {
  bumpEditSequence,
  drawShapeOnBuffer,
  editorRuntime,
  paintSymmetricalPoint,
  paintSymmetricalSegment,
  recompositeCurrentFrame,
  resolveTargetColor,
  syncLinkedLayerAcrossFrames,
} from '../editorRuntime';
import type { EditorSliceCreator, EditorState } from './types';

export type DrawingToolsActions = Pick<
  EditorState,
  | 'sampleColorAt'
  | 'sampleReferenceColorAt'
  | 'setWorkspaceMode'
  | 'toggleTheme'
  | 'setLocale'
  | 'toggleLocale'
  | 'setRightDockTab'
  | 'toggleRightDock'
  | 'toggleTimeline'
  | 'openHelpDialog'
  | 'closeHelpDialog'
  | 'startGuidedTour'
  | 'setGuidedTourStep'
  | 'closeGuidedTour'
  | 'setActiveTool'
  | 'setBrushSize'
  | 'setBrushInkMode'
  | 'setGradientMode'
  | 'setGradientDither'
  | 'setCurveBendPercent'
  | 'setFillTolerance'
  | 'captureSelectionAsCustomBrush'
  | 'clearCustomBrush'
  | 'setPixelPerfect'
  | 'togglePixelPerfect'
  | 'setShapeFilled'
  | 'setSymmetryMode'
  | 'setSymmetryAxis'
  | 'resetSymmetryAxis'
  | 'setPrimaryColor'
  | 'setSecondaryColor'
  | 'swapColors'
  | 'setActivePalette'
  | 'addColorToActivePalette'
  | 'removeColorFromActivePalette'
  | 'importPaletteFromText'
  | 'exportActivePaletteToText'
  | 'replaceColorGlobal'
  | 'adjustHslColors'
  | 'generateColorRampToPalette'
  | 'quantizeActiveCelColors'
  | 'setSelectionRect'
  | 'clearSelection'
  | 'invertSelection'
  | 'setPreviewBackdrop'
  | 'togglePreviewCrtFilter'
  | 'setPreviewDynamicLight'
  | 'setPreviewLightPosition'
  | 'toggleLeftHandedLayout'
  | 'setSprayDensity'
  | 'selectBuiltinStamp'
  | 'toggleBuiltinStampTintMode'
  | 'applySelectiveOutlineToActive'
  | 'toggleValueCheckMode'
  | 'applyCombatFxPreset'
  | 'setPlaybackSpeed'
  | 'setOnionSkinTintPreset'
  | 'setLayerPivot'
  | 'setCommandPaletteOpen'
  | 'setRetroConsoleProfile'
  | 'createProjectFromStarterTemplate'
  | 'exportWindowsIco'
  | 'exportEmotesKit'
  | 'exportSpriteSvg'
  | 'exportSpriteCss'
  | 'exportSpriteCode'
  | 'toggleZenMode'
  | 'setTileGridOverlaySize'
  | 'toggleRuleOfThirds'
  | 'setPerspectiveGuideMode'
  | 'setColorBlindnessMode'
  | 'transformCustomBrush'
  | 'saveCurrentCustomBrushToLibrary'
  | 'selectSavedCustomStamp'
  | 'deleteSavedCustomStamp'
  | 'shearActiveRegion'
  | 'squashStretchActiveRegion'
  | 'generateAmbientVfxLayer'
  | 'exportShowcaseCardPng'
  | 'generateHarmonyPalettePreset'
  | 'mergeUsedColorWithNearest'
  | 'setPixelTextOptions'
  | 'stampPixelTextAt'
  | 'rotateActiveRotSprite'
  | 'scaleActiveRegion'
  | 'applyQuickFinishFilter'
  | 'cleanActiveOrphansAndJaggies'
  | 'toggleLivePaletteRemap'
  | 'remapPaletteColorLive'
  | 'setTilemapEditorOpen'
  | 'setHistoryPanelOpen'
  | 'applyTilemapMapAsProject'
  | 'selectByColorAt'
  | 'copySelection'
  | 'cutSelection'
  | 'deleteSelection'
  | 'pasteSelection'
  | 'flipActiveTarget'
  | 'rotateActiveTarget90'
  | 'moveActiveTargetBy'
  | 'applyAutoOutlineToActive'
  | 'setZoom'
  | 'zoomIn'
  | 'zoomOut'
  | 'resetViewport'
  | 'setPan'
  | 'panBy'
  | 'toggleGrid'
  | 'toggleIsometricGrid'
  | 'toggleTilemapMode'
  | 'toggleOnionSkin'
  | 'setOnionSkinConfig'
  | 'setCursorPosition'
  | 'beginToolInteraction'
  | 'updateToolInteraction'
  | 'commitToolInteraction'
  | 'cancelToolInteraction'
  | 'paintPixelAt'
  | 'clearActiveCanvas'
>;

export const createDrawingToolsSlice: EditorSliceCreator<DrawingToolsActions> = (
  set,
  get
) => ({
  sampleColorAt: (x, y, button = 'primary') => {
    const state = get();
    const px = Math.floor(x);
    const py = Math.floor(y);
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    if (!isWithinBounds(activeCel.buffer, px, py)) return;

    let sampled = getPixel(activeCel.buffer, px, py);
    let fromReference = false;
    if (sampled.a === 0) {
      sampled = getPixel(editorRuntime.compositedFrameBuffer, px, py);
    }

    // Fallback para a imagem de referência quando exibida POR BAIXO (underlay / both)
    if (
      sampled.a === 0 &&
      state.referenceImage.hasReference &&
      (state.referenceImage.displayMode === 'underlay' ||
        state.referenceImage.displayMode === 'both')
    ) {
      const refBuf =
        state.referenceImage.sourceMode === 'original'
          ? state.referenceImage.originalBuffer
            ? state.referenceImage.effectiveCropRect
              ? extractCroppedReferenceBuffer(
                  state.referenceImage.originalBuffer,
                  state.referenceImage.effectiveCropRect
                )
              : state.referenceImage.originalBuffer
            : null
          : state.referenceImage.pixelatedBuffer;

      if (refBuf && refBuf.width > 0 && refBuf.height > 0 && state.width > 0 && state.height > 0) {
        const rx = Math.max(
          0,
          Math.min(refBuf.width - 1, Math.floor(((px + 0.5) * refBuf.width) / state.width))
        );
        const ry = Math.max(
          0,
          Math.min(refBuf.height - 1, Math.floor(((py + 0.5) * refBuf.height) / state.height))
        );
        const refPx = getPixel(refBuf, rx, ry);
        if (refPx.a > 0) {
          sampled = { r: refPx.r, g: refPx.g, b: refPx.b, a: 255 };
          fromReference = true;
        }
      }
    }

    if (sampled.a > 0) {
      const hex = rgbaToHex(sampled);
      const originLabel = fromReference ? ' da Referência' : '';
      if (button === 'secondary') {
        set({
          secondaryColor: sampled,
          statusMessage: `Cor secundária capturada${originLabel} em (${px}, ${py}): ${hex} — rgba(${sampled.r}, ${sampled.g}, ${sampled.b}, ${sampled.a})`,
        });
      } else {
        set({
          primaryColor: sampled,
          statusMessage: `Cor primária capturada${originLabel} em (${px}, ${py}): ${hex} — rgba(${sampled.r}, ${sampled.g}, ${sampled.b}, ${sampled.a})`,
        });
      }
    }
  },

  sampleReferenceColorAt: (x, y, button = 'primary') => {
    const state = get();
    if (!state.referenceImage.hasReference) return;
    const refBuf =
      state.referenceImage.sourceMode === 'original'
        ? state.referenceImage.originalBuffer
          ? state.referenceImage.effectiveCropRect
            ? extractCroppedReferenceBuffer(
                state.referenceImage.originalBuffer,
                state.referenceImage.effectiveCropRect
              )
            : state.referenceImage.originalBuffer
          : null
        : state.referenceImage.pixelatedBuffer;

    if (!refBuf) return;
    const rx = Math.floor(x);
    const ry = Math.floor(y);
    if (!isWithinBounds(refBuf, rx, ry)) return;

    const refPx = getPixel(refBuf, rx, ry);
    if (refPx.a === 0) return;

    const sampled = { r: refPx.r, g: refPx.g, b: refPx.b, a: 255 };
    const hex = rgbaToHex(sampled);
    if (button === 'secondary') {
      set({
        secondaryColor: sampled,
        statusMessage: `Cor secundária capturada da Referência (${rx}, ${ry}): ${hex}`,
      });
    } else {
      set({
        primaryColor: sampled,
        statusMessage: `Cor primária capturada da Referência (${rx}, ${ry}): ${hex}`,
      });
    }
  },


  setWorkspaceMode: (mode) =>
    set((state) => ({
      workspaceMode: mode,
      rightDockTab:
        mode === 'assist'
          ? 'reference'
          : mode === 'animate'
            ? 'layers'
            : state.rightDockTab === 'reference' || state.rightDockTab === 'assistant'
              ? 'palettes'
              : state.rightDockTab,
      rightDockCollapsed: mode === 'assist' ? false : state.rightDockCollapsed,
      timelineVisible: mode === 'animate' ? true : mode === 'draw' ? false : state.timelineVisible,
      statusMessage:
        mode === 'draw'
          ? 'Modo Desenhar ativo — foco no quadro, cores e camadas.'
          : mode === 'animate'
            ? 'Modo Animar ativo — Linha do Tempo expandida.'
            : 'Modo Foto → Pixel ativo — importe uma imagem ou use os assistentes.',
    })),

  toggleTheme: () =>
    set((state) => {
      const nextTheme: ThemeMode = state.theme === 'dark' ? 'light' : 'dark';
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', nextTheme);
      }
      return {
        theme: nextTheme,
        statusMessage:
          state.locale === 'en-US'
            ? `Theme switched to ${nextTheme === 'dark' ? 'Dark' : 'Light'}.`
            : `Tema visual alterado para ${nextTheme === 'dark' ? 'Escuro' : 'Claro'}.`,
      };
    }),

  setLocale: (nextLocale) => {
    saveLocale(nextLocale);
    set({
      locale: nextLocale,
      statusMessage:
        nextLocale === 'en-US'
          ? 'Language switched to English (US).'
          : 'Idioma alterado para Português (Brasil).',
    });
  },

  toggleLocale: () => {
    const next = get().locale === 'pt-BR' ? 'en-US' : 'pt-BR';
    get().setLocale(next);
  },

  setRightDockTab: (tab) => set({ rightDockTab: tab }),

  toggleRightDock: () =>
    set((state) => ({
      rightDockCollapsed: !state.rightDockCollapsed,
      statusMessage: !state.rightDockCollapsed
        ? 'Painel lateral recolhido para maximizar a área do canvas.'
        : 'Painel lateral expandido.',
    })),

  toggleTimeline: () =>
    set((state) => ({
      timelineVisible: !state.timelineVisible,
      statusMessage: !state.timelineVisible
        ? 'Linha do tempo exibida.'
        : 'Linha do tempo recolhida para ampliar o canvas.',
    })),

  openHelpDialog: (category) =>
    set((state) => ({
      isHelpDialogOpen: true,
      helpCategoryId: category ?? state.helpCategoryId,
    })),

  closeHelpDialog: () =>
    set({
      isHelpDialogOpen: false,
    }),

  startGuidedTour: (step = 0) =>
    set({
      isHelpDialogOpen: false,
      isGuidedTourOpen: true,
      guidedTourStep: Math.max(0, Math.min(6, step)),
      statusMessage: 'Tour Guiado Interativo iniciado.',
    }),

  setGuidedTourStep: (step) =>
    set({
      guidedTourStep: Math.max(0, Math.min(6, step)),
    }),

  closeGuidedTour: () =>
    set({
      isGuidedTourOpen: false,
      statusMessage: 'Tour Guiado concluído.',
    }),

  setActiveTool: (tool) => {
    if (get().interactionStart) {
      get().commitToolInteraction();
    }
    if (!get().hasAssistantProposal) {
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
    }
    const def = TOOL_DEFINITIONS.find((t) => t.id === tool);
    set((state) => ({
      activeTool: tool,
      interactionStart: null,
      lastStrokePoint: null,
      overlayRevision: state.overlayRevision + 1,
      statusMessage: def
        ? `Ferramenta: ${def.label} [${def.shortcut}] — ${def.description}`
        : `Ferramenta selecionada: ${tool.toUpperCase()}`,
    }));
  },

  setBrushSize: (size) => {
    const clamped = Math.max(1, Math.min(16, Math.round(size)));
    set({
      brushSize: clamped,
      statusMessage: `Tamanho do pincel: ${clamped}px (Atalhos: [ e ]).`,
    });
  },

  setBrushInkMode: (mode) => {
    const labels: Record<typeof mode, string> = {
      normal: 'Tinta Normal',
      shade_lighten: 'Luz & Sombra — Clarear (Rampa + Hue-Shift)',
      shade_darken: 'Luz & Sombra — Escurecer (Rampa + Hue-Shift)',
      dither_50: 'Pincel Dither 50% (Xadrez)',
      dither_25: 'Pincel Dither 25% (Bayer 4×4)',
      dither_75: 'Pincel Dither 75% (Bayer 4×4)',
      spray: 'Spray / Aerógrafo (Texturas)',
      live_outline: 'Contorno ao Vivo (Primária + Borda Secundária)',
      color_eraser: 'Borracha por Cor (Apaga só Cor Primária)',
    };
    set({
      brushInkMode: mode,
      statusMessage: `Modo de tinta: ${labels[mode]}.`,
    });
  },

  setGradientMode: (mode) =>
    set({
      gradientMode: mode,
      statusMessage: `Gradiente: ${mode === 'linear' ? 'Linear' : 'Radial'}.`,
    }),

  setGradientDither: (enabled) =>
    set({
      gradientDither: enabled,
      statusMessage: enabled
        ? 'Gradiente com Dithering Bayer 4×4 ativado.'
        : 'Gradiente sólido suave ativado.',
    }),

  setCurveBendPercent: (bend) => {
    const clamped = Math.max(-100, Math.min(100, Math.round(bend)));
    set({
      curveBendPercent: clamped,
      statusMessage: `Curvatura Bézier: ${clamped}%.`,
    });
  },

  setFillTolerance: (tolerance) => {
    const clamped = Math.max(0, Math.min(64, Math.round(tolerance)));
    set({
      fillTolerance: clamped,
      statusMessage: `Tolerância do Balde / Varinha: ${clamped}.`,
    });
  },

  captureSelectionAsCustomBrush: () => {
    const state = get();
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const rect = state.selectionRect ?? {
      x: 0,
      y: 0,
      width: activeCel.buffer.width,
      height: activeCel.buffer.height,
    };
    const subBytes = extractSubBuffer(activeCel.buffer, rect);
    let hasOpaque = false;
    for (let i = 3; i < subBytes.length; i += 4) {
      if (subBytes[i]! > 0) {
        hasOpaque = true;
        break;
      }
    }
    if (!hasOpaque) {
      set({
        statusMessage: 'A região selecionada está vazia — desenhe algo antes de criar o Carimbo.',
      });
      return false;
    }
    const sub = createPixelBuffer(rect.width, rect.height, subBytes);
    editorRuntime.customBrushBuffer = sub;
    set({
      hasCustomBrush: true,
      activeBuiltinStampId: null,
      customBrushSize: { width: sub.width, height: sub.height },
      activeTool: 'pencil',
      statusMessage: `Carimbo personalizado capturado (${sub.width}×${sub.height}px)! Pinte no canvas com o Lápis.`,
    });
    return true;
  },

  clearCustomBrush: () => {
    editorRuntime.customBrushBuffer = null;
    set({
      hasCustomBrush: false,
      activeBuiltinStampId: null,
      customBrushSize: null,
      statusMessage: 'Carimbo personalizado limpo — voltando ao Lápis padrão.',
    });
  },

  setPixelPerfect: (enabled) =>
    set({
      pixelPerfect: enabled,
      statusMessage: enabled
        ? 'Lápis Pixel Perfect ativado — remove pixels duplos em "L" automaticamente (1px).'
        : 'Lápis Pixel Perfect desativado (traço livre padrão).',
    }),

  togglePixelPerfect: () => {
    const next = !get().pixelPerfect;
    get().setPixelPerfect(next);
  },

  setShapeFilled: (filled) =>
    set({
      shapeFilled: filled,
      statusMessage: filled
        ? 'Modo de forma geométrica: Preenchido (Full) [F].'
        : 'Modo de forma geométrica: Contorno (Line) [F].',
    }),

  setSymmetryMode: (mode) =>
    set({
      symmetryMode: mode,
      statusMessage: `Modo de simetria alterado para: ${mode.toUpperCase()} [S].`,
    }),

  setSymmetryAxis: (axisX, axisY) => {
    const st = get();
    const clampedX =
      axisX === null ? null : Math.max(0, Math.min(st.width - 1, Math.round(axisX)));
    const clampedY =
      axisY === null ? null : Math.max(0, Math.min(st.height - 1, Math.round(axisY)));
    set({
      symmetryAxisX: clampedX,
      symmetryAxisY: clampedY,
      statusMessage: `Eixo de simetria movido para X=${clampedX ?? 'Centro'}, Y=${clampedY ?? 'Centro'}.`,
    });
  },

  resetSymmetryAxis: () =>
    set({
      symmetryAxisX: null,
      symmetryAxisY: null,
      statusMessage: 'Eixo de simetria centralizado no quadro.',
    }),

  setPrimaryColor: (color) =>
    set((state) => {
      if (state.activeBuiltinStampId && state.builtinStampUseActiveColor) {
        editorRuntime.customBrushBuffer = renderBuiltinStampBuffer(
          state.activeBuiltinStampId,
          color,
          state.secondaryColor,
          true
        );
      }
      return {
        primaryColor: color,
        statusMessage: `Cor Primária selecionada: ${rgbaToHex(color)}`,
      };
    }),
  setSecondaryColor: (color) =>
    set((state) => {
      if (state.activeBuiltinStampId && state.builtinStampUseActiveColor) {
        editorRuntime.customBrushBuffer = renderBuiltinStampBuffer(
          state.activeBuiltinStampId,
          state.primaryColor,
          color,
          true
        );
      }
      return {
        secondaryColor: color,
        statusMessage: `Cor Secundária selecionada: ${rgbaToHex(color)}`,
      };
    }),

  swapColors: () =>
    set((state) => {
      if (state.activeBuiltinStampId && state.builtinStampUseActiveColor) {
        editorRuntime.customBrushBuffer = renderBuiltinStampBuffer(
          state.activeBuiltinStampId,
          state.secondaryColor,
          state.primaryColor,
          true
        );
      }
      return {
        primaryColor: state.secondaryColor,
        secondaryColor: state.primaryColor,
        statusMessage: 'Cores primária e secundária invertidas (X).',
      };
    }),

  setActivePalette: (paletteId) =>
    set((state) => {
      const found = state.palettes.find((p) => p.id === paletteId);
      if (!found) return state;
      editorRuntime.currentDocument.activePaletteId = found.id;
      return {
        activePaletteId: found.id,
        primaryColor: found.colors[0] ?? state.primaryColor,
        statusMessage: `Paleta ativa: ${found.name} (${found.colors.length} cores).`,
      };
    }),

  addColorToActivePalette: (color) =>
    set((state) => {
      const nextPalettes = state.palettes.map((palette) => {
        if (palette.id !== state.activePaletteId) return palette;
        const alreadyExists = palette.colors.some((c) => rgbaEquals(c, color));
        if (alreadyExists) return palette;
        return {
          ...palette,
          colors: [...palette.colors, color],
        };
      });
      return {
        palettes: nextPalettes,
        isDirty: true,
        statusMessage: 'Nova cor adicionada à paleta ativa.',
      };
    }),

  removeColorFromActivePalette: (colorIndex) =>
    set((state) => {
      const nextPalettes = state.palettes.map((palette) => {
        if (palette.id !== state.activePaletteId) return palette;
        if (palette.colors.length <= 1) return palette;
        const filtered = palette.colors.filter((_, idx) => idx !== colorIndex);
        return {
          ...palette,
          colors: filtered,
        };
      });
      return {
        palettes: nextPalettes,
        isDirty: true,
        statusMessage: 'Cor removida da paleta ativa.',
      };
    }),

  importPaletteFromText: (rawText, name) => {
    try {
      const imported = parsePaletteFromText(rawText, name);
      editorRuntime.currentDocument.activePaletteId = imported.id;
      set((state) => ({
        palettes: [...state.palettes, imported],
        activePaletteId: imported.id,
        primaryColor: imported.colors[0] ?? state.primaryColor,
        isDirty: true,
        statusMessage: `Paleta "${imported.name}" importada (${imported.colors.length} cores).`,
      }));
      return { ok: true, paletteId: imported.id };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao importar paleta: ${msg}` });
      return { ok: false, error: msg };
    }
  },

  exportActivePaletteToText: (format) => {
    const state = get();
    const activePalette =
      state.palettes.find((p) => p.id === state.activePaletteId) ?? state.palettes[0]!;
    return exportPaletteToText(activePalette, format);
  },

  replaceColorGlobal: (fromColor, toColor, scope = 'cel') => {
    const state = get();
    if (rgbaEquals(fromColor, toColor)) return 0;

    if (scope === 'frame' || scope === 'document') {
      const lockedLayerIds = new Set(
        editorRuntime.currentDocument.layers.filter((l) => l.locked).map((l) => l.id)
      );
      const before = captureDocumentSnapshot(
        editorRuntime.currentDocument,
        state.activeLayerId,
        state.activeFrameId
      );
      let celsChanged = 0;
      for (const [key, cel] of Object.entries(editorRuntime.currentDocument.cels)) {
        const [layerId, frameId] = key.split('::');
        if (lockedLayerIds.has(layerId ?? '')) continue;
        if (scope === 'frame' && frameId !== state.activeFrameId) continue;
        const dirty = replaceColorInBuffer(cel.buffer, fromColor, toColor);
        if (dirty) celsChanged++;
      }
      if (celsChanged > 0) {
        bumpEditSequence();
        const after = captureDocumentSnapshot(
          editorRuntime.currentDocument,
          state.activeLayerId,
          state.activeFrameId
        );
        editorRuntime.commandHistory.push(
          createDocumentSnapshotCommand({
            type: 'GlobalReplaceColorCommand',
            label:
              scope === 'frame'
                ? 'Substituir Cor no Frame Atual'
                : 'Substituir Cor na Animação Inteira',
            before,
            after,
          })
        );
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
        set((prev) => ({
          isDirty: true,
          historyStats: editorRuntime.commandHistory.getStats(),
          canvasRevision: prev.canvasRevision + 1,
          statusMessage:
            scope === 'frame'
              ? `Cor ${rgbaToHex(fromColor)} → ${rgbaToHex(toColor)} substituída em ${celsChanged} camada(s) do frame atual.`
              : `Cor ${rgbaToHex(fromColor)} → ${rgbaToHex(toColor)} substituída em ${celsChanged} cel(s) da animação.`,
        }));
      } else {
        set({
          statusMessage: `Nenhum pixel da cor ${rgbaToHex(fromColor)} encontrado para substituir.`,
        });
      }
      return celsChanged;
    }

    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de substituir cores.' });
      return 0;
    }

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = replaceColorInBuffer(activeCel.buffer, fromColor, toColor);
    if (!dirty) return 0;

    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'ReplaceColorCelCommand',
        label: 'Substituir Cor no Cel',
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: dirty,
          before: extractSubBuffer(beforeClone, dirty),
          after: extractSubBuffer(activeCel.buffer, dirty),
        },
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      isDirty: true,
      lastDirtyRect: dirty,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: 'Cor substituída na célula ativa.',
    }));
    return 1;
  },

  quantizeActiveCelColors: (maxColors) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de reduzir cores.' });
      return [];
    }
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const { dirty, resultingPalette } = quantizeBufferToCount(activeCel.buffer, maxColors);

    if (dirty) {
      bumpEditSequence();
      editorRuntime.commandHistory.push(
        createRasterPatchCommand({
          type: 'QuantizeColorsCommand',
          label: `Reduzir Cores (${resultingPalette.length} cores)`,
          layerId: state.activeLayerId,
          frameId: state.activeFrameId,
          patch: {
            rect: dirty,
            before: extractSubBuffer(beforeClone, dirty),
            after: extractSubBuffer(activeCel.buffer, dirty),
          },
        })
      );
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      set((prev) => ({
        isDirty: true,
        lastDirtyRect: dirty,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: `Cores do Cel reduzidas para ${resultingPalette.length} cores.`,
      }));
    }
    return resultingPalette;
  },

  setSelectionRect: (rect) =>
    set({
      selectionRect: rect,
      selectionInverted: false,
      statusMessage: rect
        ? `Seleção ativa: (${rect.x},${rect.y}) ${rect.width}×${rect.height}px.`
        : 'Seleção limpa.',
    }),

  clearSelection: () => {
    editorRuntime.lassoPoints = [];
    editorRuntime.selectionPolygonMask = null;
    set({
      selectionRect: null,
      selectionInverted: false,
      statusMessage: 'Seleção desfeita.',
    });
  },

  invertSelection: () => {
    const st = get();
    if (!st.selectionRect) {
      set({
        selectionRect: { x: 0, y: 0, width: st.width, height: st.height },
        selectionInverted: false,
        statusMessage: 'Seleção aplicada ao quadro inteiro.',
      });
      return;
    }
    const nextInv = !st.selectionInverted;
    set({
      selectionInverted: nextInv,
      statusMessage: nextInv
        ? 'Seleção invertida — edições afetam a área externa ao retângulo.'
        : 'Seleção restaurada para o interior do retângulo.',
    });
  },

  adjustHslColors: ({ hueShiftDeg, satDelta, lightDelta, scope = 'cel' }) => {
    const state = get();
    if (hueShiftDeg === 0 && satDelta === 0 && lightDelta === 0) return 0;
    const before = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    let totalChanged = 0;

    const processCel = (layerId: string, frameId: string) => {
      const layer = editorRuntime.currentDocument.layers.find((l) => l.id === layerId);
      if (!layer || layer.locked) return;
      const cel = getOrCreateCel(editorRuntime.currentDocument, layerId, frameId);
      totalChanged += adjustBufferHsl(cel.buffer, {
        hueShiftDeg,
        satDelta,
        lightDelta,
        selectionRect: state.selectionRect,
        selectionInverted: state.selectionInverted,
      });
    };

    if (scope === 'cel') {
      processCel(state.activeLayerId, state.activeFrameId);
      syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
    } else if (scope === 'frame') {
      for (const l of editorRuntime.currentDocument.layers) {
        processCel(l.id, state.activeFrameId);
      }
    } else {
      for (const l of editorRuntime.currentDocument.layers) {
        for (const f of editorRuntime.currentDocument.frames) {
          processCel(l.id, f.id);
        }
      }
    }

    if (totalChanged > 0) {
      bumpEditSequence();
      const after = captureDocumentSnapshot(
        editorRuntime.currentDocument,
        state.activeLayerId,
        state.activeFrameId
      );
      editorRuntime.commandHistory.push(
        createDocumentSnapshotCommand({
          type: 'AdjustHslCommand',
          label: `Ajuste HSL (H:${hueShiftDeg}° S:${satDelta}% L:${lightDelta}%)`,
          before,
          after,
        })
      );
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      set((prev) => ({
        isDirty: true,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: `Cores recoloridas (${totalChanged}px alterados — H:${hueShiftDeg}° S:${satDelta}% L:${lightDelta}%).`,
      }));
    } else {
      set({ statusMessage: 'Nenhum pixel opaco alterado pelo ajuste HSL.' });
    }
    return totalChanged;
  },

  generateColorRampToPalette: (steps = 5, baseColor) => {
    const state = get();
    const base = baseColor ?? state.primaryColor;
    const ramp = generateHueShiftedRamp(base, steps);
    const updatedPalettes = state.palettes.map((pal) => {
      if (pal.id !== state.activePaletteId) return pal;
      const merged = [...pal.colors];
      for (const c of ramp) {
        if (!merged.some((e) => rgbaEquals(e, c))) {
          merged.push(c);
        }
      }
      return { ...pal, colors: merged };
    });
    set({
      palettes: updatedPalettes,
      statusMessage: `Rampa Hue-Shifting de ${steps} cores gerada a partir de ${rgbaToHex(base)} e adicionada à paleta!`,
    });
    return ramp;
  },

  setPreviewBackdrop: (mode) =>
    set({
      previewBackdrop: mode,
      statusMessage: `Cenário do Preview alterado para: ${mode.toUpperCase()}.`,
    }),

  togglePreviewCrtFilter: () =>
    set((prev) => ({
      previewCrtFilter: !prev.previewCrtFilter,
      statusMessage: !prev.previewCrtFilter
        ? 'Filtro Retrô CRT ativado no Preview!'
        : 'Filtro Retrô CRT desativado.',
    })),

  setPreviewDynamicLight: (enabled) =>
    set({
      previewDynamicLight: enabled,
      statusMessage: enabled
        ? 'Preview com Luz Dinâmica 2D (Normal Map) ativado — mova o cursor sobre o preview!'
        : 'Preview com Luz Dinâmica 2D desativado.',
    }),

  setPreviewLightPosition: (x, y) =>
    set({
      previewLightX: Math.max(0, Math.min(1, x)),
      previewLightY: Math.max(0, Math.min(1, y)),
    }),

  toggleLeftHandedLayout: () =>
    set((prev) => {
      const next = !prev.leftHandedLayout;
      return {
        leftHandedLayout: next,
        statusMessage: next
          ? 'Modo Canhoto ativado — barra de ferramentas espelhada para a direita.'
          : 'Modo Destro restaurado — barra de ferramentas na esquerda.',
      };
    }),

  setPixelTextOptions: (partial) =>
    set((prev) => ({
      pixelTextValue: partial.text !== undefined ? partial.text : prev.pixelTextValue,
      pixelTextFont: partial.font !== undefined ? partial.font : prev.pixelTextFont,
      pixelTextOutline: partial.outline !== undefined ? partial.outline : prev.pixelTextOutline,
      pixelTextShadow: partial.shadow !== undefined ? partial.shadow : prev.pixelTextShadow,
    })),

  stampPixelTextAt: (x, y, textOverride) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked || !activeLayer.visible) {
      set({ statusMessage: 'Desbloqueie/exiba a camada ativa para carimbar texto pixel.' });
      return false;
    }
    const textToStamp = (textOverride ?? state.pixelTextValue).trim();
    if (!textToStamp) {
      set({ statusMessage: 'Digite um texto para carimbar no canvas.' });
      return false;
    }
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = stampPixelText(activeCel.buffer, textToStamp, Math.floor(x), Math.floor(y), state.primaryColor, {
      font: state.pixelTextFont,
      scale: 1,
      outlineColor: state.pixelTextOutline ? state.secondaryColor : null,
      shadowColor: state.pixelTextShadow ? { r: 10, g: 12, b: 22, a: 185 } : null,
    });
    if (dirty && activeLayer.alphaLocked) {
      applyAlphaLockMask(beforeClone, activeCel.buffer);
    }
    if (!dirty) return false;
    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'PixelTextCommand',
        label: `Texto Pixel "${textToStamp.slice(0, 14)}"`,
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: dirty,
          before: extractSubBuffer(beforeClone, dirty),
          after: extractSubBuffer(activeCel.buffer, dirty),
        },
      })
    );
    syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      isDirty: true,
      lastDirtyRect: dirty,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `Texto "${textToStamp}" carimbado (${state.pixelTextFont}) em (${Math.floor(x)}, ${Math.floor(y)}).`,
    }));
    return true;
  },

  rotateActiveRotSprite: (angleDeg) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de aplicar RotSprite.' });
      return false;
    }
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    let dirty: DirtyRect | null = null;
    if (
      !state.selectionRect &&
      activeLayer.pivotX != null &&
      activeLayer.pivotY != null
    ) {
      const rotated = rotateBufferAroundPivot(
        activeCel.buffer,
        angleDeg,
        activeLayer.pivotX,
        activeLayer.pivotY
      );
      activeCel.buffer.data.set(rotated.data);
      dirty = { x: 0, y: 0, width: activeCel.buffer.width, height: activeCel.buffer.height };
    } else {
      dirty = rotateBufferRotSprite(activeCel.buffer, angleDeg, state.selectionRect);
    }
    if (!dirty) return false;
    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'RotSpriteCommand',
        label: `RotSprite (${Math.round(angleDeg)}°)`,
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: dirty,
          before: extractSubBuffer(beforeClone, dirty),
          after: extractSubBuffer(activeCel.buffer, dirty),
        },
      })
    );
    syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      isDirty: true,
      lastDirtyRect: dirty,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `Rotação RotSprite (${Math.round(angleDeg)}°) aplicada preservando pixels nítidos!`,
    }));
    return true;
  },

  scaleActiveRegion: (scalePercent) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de redimensionar.' });
      return false;
    }
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = scaleBufferRegion(activeCel.buffer, scalePercent, state.selectionRect);
    if (!dirty) return false;
    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'ScaleRegionCommand',
        label: `Redimensionar (${Math.round(scalePercent)}%)`,
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: dirty,
          before: extractSubBuffer(beforeClone, dirty),
          after: extractSubBuffer(activeCel.buffer, dirty),
        },
      })
    );
    syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      isDirty: true,
      lastDirtyRect: dirty,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `Região redimensionada para ${Math.round(scalePercent)}% (Nearest-Neighbor).`,
    }));
    return true;
  },

  applyQuickFinishFilter: (filter) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de aplicar filtro.' });
      return false;
    }
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    let dirty: DirtyRect | null = null;
    let label = '';
    if (filter === 'drop_shadow') {
      dirty = applyDropShadow(activeCel.buffer, { offsetX: 1, offsetY: 2 });
      label = 'Filtro: Sombra Projetada (Drop Shadow)';
    } else if (filter === 'glow') {
      dirty = applyOuterGlow(activeCel.buffer, { radius: 2, color: state.primaryColor });
      label = 'Filtro: Brilho Externo (Glow)';
    } else {
      dirty = applyDoubleOutline(activeCel.buffer, state.primaryColor, state.secondaryColor);
      label = 'Filtro: Borda Dupla (Sticker)';
    }
    if (!dirty) {
      set({ statusMessage: 'Desenhe pixels na camada antes de aplicar o filtro.' });
      return false;
    }
    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'QuickFinishFilterCommand',
        label,
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: dirty,
          before: extractSubBuffer(beforeClone, dirty),
          after: extractSubBuffer(activeCel.buffer, dirty),
        },
      })
    );
    syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      isDirty: true,
      lastDirtyRect: dirty,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `${label} aplicado com sucesso!`,
    }));
    return true;
  },

  cleanActiveOrphansAndJaggies: () => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de executar o Pixel Cleaner.' });
      return { orphansRemoved: 0, jaggiesFixed: 0 };
    }
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const res = cleanPixelArtOrphansAndJaggies(activeCel.buffer);
    if (res.dirty) {
      bumpEditSequence();
      editorRuntime.commandHistory.push(
        createRasterPatchCommand({
          type: 'PixelArtCleanerCommand',
          label: `Limpeza Pixel Art (${res.orphansRemoved} órfãos, ${res.jaggiesFixed} serrilhados)`,
          layerId: state.activeLayerId,
          frameId: state.activeFrameId,
          patch: {
            rect: res.dirty,
            before: extractSubBuffer(beforeClone, res.dirty),
            after: extractSubBuffer(activeCel.buffer, res.dirty),
          },
        })
      );
      syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      set((prev) => ({
        isDirty: true,
        lastDirtyRect: res.dirty,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: `Limpeza concluída: ${res.orphansRemoved} pixel(s) órfão(s) removido(s) e ${res.jaggiesFixed} serrilhado(s) suavizado(s).`,
      }));
    } else {
      set({ statusMessage: 'Sprite já está limpo — nenhum pixel órfão ou serrilhado detectado.' });
    }
    return { orphansRemoved: res.orphansRemoved, jaggiesFixed: res.jaggiesFixed };
  },

  toggleLivePaletteRemap: () =>
    set((prev) => ({
      livePaletteRemap: !prev.livePaletteRemap,
      statusMessage: !prev.livePaletteRemap
        ? 'Paleta Viva (Live Remap) ativada — editar uma cor atualiza a animação inteira ao vivo!'
        : 'Paleta Viva desativada.',
    })),

  remapPaletteColorLive: (colorIndex, newColor) => {
    const state = get();
    const activePal = state.palettes.find((p) => p.id === state.activePaletteId);
    if (!activePal || colorIndex < 0 || colorIndex >= activePal.colors.length) return 0;
    const oldColor = activePal.colors[colorIndex]!;
    if (rgbaEquals(oldColor, newColor)) return 0;

    const updatedPalettes = state.palettes.map((pal) => {
      if (pal.id !== state.activePaletteId) return pal;
      const nextColors = [...pal.colors];
      nextColors[colorIndex] = newColor;
      return { ...pal, colors: nextColors };
    });
    set({
      palettes: updatedPalettes,
      primaryColor: rgbaEquals(state.primaryColor, oldColor) ? newColor : state.primaryColor,
    });

    if (state.livePaletteRemap) {
      return get().replaceColorGlobal(oldColor, newColor, 'document');
    }
    return 0;
  },

  setTilemapEditorOpen: (open) => set({ isTilemapEditorOpen: open }),
  setHistoryPanelOpen: (open) => set({ isHistoryPanelOpen: open }),

  applyTilemapMapAsProject: (buffer, name = 'Mapa_Tilemap') => {
    const state = get();
    const newDoc = createSpriteDocument({
      name,
      width: buffer.width,
      height: buffer.height,
      paletteId: state.activePaletteId,
      initialLayers: [
        {
          id: 'layer-1',
          name: 'Mapa de Tiles',
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'normal',
        },
      ],
      initialFrames: [{ id: 'frame-1', index: 0, durationMs: 100 }],
    });
    const cel = getOrCreateCel(newDoc, 'layer-1', 'frame-1');
    cel.buffer.data.set(buffer.data);

    editorRuntime.currentDocument = newDoc;
    editorRuntime.compositedFrameBuffer = createPixelBuffer(newDoc.width, newDoc.height);
    editorRuntime.onionSkinBuffer = createPixelBuffer(newDoc.width, newDoc.height);
    editorRuntime.overlayPixelBuffer = createPixelBuffer(newDoc.width, newDoc.height);
    editorRuntime.commandHistory.clear();
    recompositeCurrentFrame('frame-1', state.onionSkinConfig);
    const autoZoom = computeAutoFitZoomPercent(newDoc.width, newDoc.height);

    set((prev) => ({
      projectName: newDoc.name,
      currentFilePath: null,
      width: newDoc.width,
      height: newDoc.height,
      zoom: autoZoom,
      pan: { x: 0, y: 0 },
      layers: newDoc.layers.map((l) => ({ ...l })),
      activeLayerId: 'layer-1',
      frames: newDoc.frames.map((f) => ({ ...f })),
      activeFrameId: 'frame-1',
      selectedFrameIds: ['frame-1'],
      selectionRect: null,
      selectionInverted: false,
      isTilemapEditorOpen: false,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      validationInfo: computeLocalProjectValidation(newDoc.width, newDoc.height, 1, 1),
      statusMessage: `Mapa Tilemap aplicado como novo projeto (${newDoc.width}×${newDoc.height}px)!`,
    }));
  },

  selectByColorAt: (x, y) => {
    const state = get();
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const bounds = selectBoundsByColor(activeCel.buffer, x, y);
    set({
      selectionRect: bounds,
      statusMessage: bounds
        ? `Seleção por cor: (${bounds.x},${bounds.y}) ${bounds.width}×${bounds.height}px.`
        : 'Nenhum pixel opaco encontrado para seleção por cor.',
    });
    return bounds;
  },

  copySelection: () => {
    const state = get();
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const targetRect = state.selectionRect ?? {
      x: 0,
      y: 0,
      width: editorRuntime.currentDocument.width,
      height: editorRuntime.currentDocument.height,
    };
    const subBytes = extractSubBuffer(activeCel.buffer, targetRect);
    if (subBytes.length === 0) return false;

    editorRuntime.selectionPixelClipboard = createPixelBuffer(targetRect.width, targetRect.height, subBytes);
    set({
      hasSelectionClipboard: true,
      statusMessage: `Seleção (${targetRect.width}×${targetRect.height}) copiada.`,
    });
    return true;
  },

  cutSelection: () => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Não é possível recortar de uma camada bloqueada.' });
      return false;
    }
    if (!get().copySelection()) return false;

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const targetRect = state.selectionRect ?? {
      x: 0,
      y: 0,
      width: editorRuntime.currentDocument.width,
      height: editorRuntime.currentDocument.height,
    };

    const beforeClone = clonePixelBuffer(activeCel.buffer);
    for (let y = targetRect.y; y < targetRect.y + targetRect.height; y++) {
      for (let x = targetRect.x; x < targetRect.x + targetRect.width; x++) {
        setPixel(activeCel.buffer, x, y, { r: 0, g: 0, b: 0, a: 0 });
      }
    }

    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'CutSelectionCommand',
        label: 'Recortar Seleção',
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: targetRect,
          before: extractSubBuffer(beforeClone, targetRect),
          after: extractSubBuffer(activeCel.buffer, targetRect),
        },
      })
    );

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      isDirty: true,
      lastDirtyRect: targetRect,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: 'Seleção recortada.',
    }));
    return true;
  },

  deleteSelection: () => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Não é possível apagar conteúdo de uma camada bloqueada.' });
      return false;
    }

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const targetRect = state.selectionRect ?? {
      x: 0,
      y: 0,
      width: editorRuntime.currentDocument.width,
      height: editorRuntime.currentDocument.height,
    };

    const beforeClone = clonePixelBuffer(activeCel.buffer);
    let dirty: DirtyRect | null = null;
    const polyMask = editorRuntime.selectionPolygonMask;
    if (polyMask && polyMask.length === activeCel.buffer.width * activeCel.buffer.height) {
      for (let y = 0; y < activeCel.buffer.height; y++) {
        for (let x = 0; x < activeCel.buffer.width; x++) {
          const inside = polyMask[y * activeCel.buffer.width + x] === 1;
          if (state.selectionInverted ? !inside : inside) {
            const r = setPixel(activeCel.buffer, x, y, { r: 0, g: 0, b: 0, a: 0 });
            dirty = mergeDirtyRects(dirty, r);
          }
        }
      }
    } else if (state.selectionRect && state.selectionInverted) {
      for (let y = 0; y < activeCel.buffer.height; y++) {
        for (let x = 0; x < activeCel.buffer.width; x++) {
          if (isPointInSelection(x, y, state.selectionRect, true)) {
            const r = setPixel(activeCel.buffer, x, y, { r: 0, g: 0, b: 0, a: 0 });
            dirty = mergeDirtyRects(dirty, r);
          }
        }
      }
    } else {
      for (let y = targetRect.y; y < targetRect.y + targetRect.height; y++) {
        for (let x = targetRect.x; x < targetRect.x + targetRect.width; x++) {
          const r = setPixel(activeCel.buffer, x, y, { r: 0, g: 0, b: 0, a: 0 });
          dirty = mergeDirtyRects(dirty, r);
        }
      }
    }

    if (!dirty) {
      set({ statusMessage: 'A região selecionada já está transparente.' });
      return false;
    }

    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'DeleteSelectionCommand',
        label: 'Apagar Seleção',
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: dirty,
          before: extractSubBuffer(beforeClone, dirty),
          after: extractSubBuffer(activeCel.buffer, dirty),
        },
      })
    );

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      isDirty: true,
      lastDirtyRect: dirty,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: 'Conteúdo da seleção apagado.',
    }));
    return true;
  },

  pasteSelection: (offsetX, offsetY) => {
    const state = get();
    const clip = editorRuntime.selectionPixelClipboard;
    if (!clip) return false;

    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return false;

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    let dstX = typeof offsetX === 'number' ? Math.floor(offsetX) : (state.selectionRect?.x ?? 0);
    let dstY = typeof offsetY === 'number' ? Math.floor(offsetY) : (state.selectionRect?.y ?? 0);

    // Se colar sem offset explícito exatamente sobre pixels idênticos (Ctrl+C -> Ctrl+V),
    // desloca em (+1, +1) dentro dos limites do canvas para materializar uma cópia visível.
    if (typeof offsetX !== 'number' && typeof offsetY !== 'number') {
      let hasAnyOpaque = false;
      let wouldChangeAtOrigin = false;
      for (let ry = 0; ry < clip.height && !wouldChangeAtOrigin; ry++) {
        for (let rx = 0; rx < clip.width; rx++) {
          const px = getPixel(clip, rx, ry);
          if (px.a === 0) continue;
          hasAnyOpaque = true;
          if (
            !isWithinBounds(activeCel.buffer, dstX + rx, dstY + ry) ||
            !rgbaEquals(getPixel(activeCel.buffer, dstX + rx, dstY + ry), px)
          ) {
            wouldChangeAtOrigin = true;
            break;
          }
        }
      }
      if (hasAnyOpaque && !wouldChangeAtOrigin) {
        const nextX = dstX + 1 < editorRuntime.currentDocument.width ? dstX + 1 : Math.max(0, dstX - 1);
        const nextY = dstY + 1 < editorRuntime.currentDocument.height ? dstY + 1 : Math.max(0, dstY - 1);
        dstX = nextX;
        dstY = nextY;
      }
    }

    const beforeClone = clonePixelBuffer(activeCel.buffer);
    let dirty: DirtyRect | null = null;

    for (let ry = 0; ry < clip.height; ry++) {
      for (let rx = 0; rx < clip.width; rx++) {
        const px = getPixel(clip, rx, ry);
        if (px.a === 0) continue;
        const r = setPixel(activeCel.buffer, dstX + rx, dstY + ry, px);
        dirty = mergeDirtyRects(dirty, r);
      }
    }

    if (dirty) {
      bumpEditSequence();
      editorRuntime.commandHistory.push(
        createRasterPatchCommand({
          type: 'PasteSelectionCommand',
          label: 'Colar Seleção',
          layerId: state.activeLayerId,
          frameId: state.activeFrameId,
          patch: {
            rect: dirty,
            before: extractSubBuffer(beforeClone, dirty),
            after: extractSubBuffer(activeCel.buffer, dirty),
          },
        })
      );
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      set((prev) => ({
        isDirty: true,
        lastDirtyRect: dirty,
        selectionRect: dirty,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: `Seleção colada em (${dstX}, ${dstY}).`,
      }));
    } else {
      set({
        statusMessage: `Seleção colada em (${dstX}, ${dstY}) (sem alteração de pixels).`,
      });
    }
    return true;
  },

  flipActiveTarget: (axis) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return;

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty =
      axis === 'horizontal'
        ? flipBufferHorizontal(activeCel.buffer, state.selectionRect)
        : flipBufferVertical(activeCel.buffer, state.selectionRect);

    if (dirty) {
      editorRuntime.commandHistory.push(
        createRasterPatchCommand({
          type: 'FlipCommand',
          label: axis === 'horizontal' ? 'Espelhar Horizontal' : 'Espelhar Vertical',
          layerId: state.activeLayerId,
          frameId: state.activeFrameId,
          patch: {
            rect: dirty,
            before: extractSubBuffer(beforeClone, dirty),
            after: extractSubBuffer(activeCel.buffer, dirty),
          },
        })
      );
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      set((prev) => ({
        isDirty: true,
        lastDirtyRect: dirty,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage:
          axis === 'horizontal'
            ? 'Espelhamento horizontal aplicado.'
            : 'Espelhamento vertical aplicado.',
      }));
    }
  },

  rotateActiveTarget90: (direction) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return;

    // Quando não há seleção ativa e o documento é retangular (W != H), rotaciona o documento
    // inteiro trocando largura e altura sem perder pixels nas bordas.
    if (
      !state.selectionRect &&
      editorRuntime.currentDocument.width !== editorRuntime.currentDocument.height
    ) {
      const before = captureDocumentSnapshot(
        editorRuntime.currentDocument,
        state.activeLayerId,
        state.activeFrameId
      );
      rotateSpriteDocument90(editorRuntime.currentDocument, direction);
      const newW = editorRuntime.currentDocument.width;
      const newH = editorRuntime.currentDocument.height;

      bumpEditSequence();
      const after = captureDocumentSnapshot(
        editorRuntime.currentDocument,
        state.activeLayerId,
        state.activeFrameId
      );
      editorRuntime.commandHistory.push(
        createDocumentSnapshotCommand({
          type: 'RotateCanvas90Command',
          label:
            direction === 'cw'
              ? `Rotacionar Canvas 90° Horário (${newW}×${newH})`
              : `Rotacionar Canvas 90° Anti-Horário (${newW}×${newH})`,
          before,
          after,
        })
      );

      editorRuntime.compositedFrameBuffer = createPixelBuffer(newW, newH);
      editorRuntime.onionSkinBuffer = createPixelBuffer(newW, newH);
      editorRuntime.overlayPixelBuffer = createPixelBuffer(newW, newH);
      editorRuntime.assistantPreviewBuffer = null;
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

      set((prev) => {
        let nextRef = prev.referenceImage;
        if (prev.referenceImage.originalBuffer) {
          const orig = prev.referenceImage.originalBuffer;
          const activePal =
            prev.palettes.find((p) => p.id === prev.activePaletteId) ?? prev.palettes[0];
          const mismatch = hasAspectRatioMismatch(orig.width, orig.height, newW, newH);
          const cropRect = computeAspectLockedCropRect(
            orig.width,
            orig.height,
            newW,
            newH,
            prev.referenceImage.options.cropZoom,
            prev.referenceImage.options.cropCenterX,
            prev.referenceImage.options.cropCenterY
          );
          const pixelated = convertImageBufferToPixelArt(
            orig,
            newW,
            newH,
            prev.referenceImage.options,
            activePal?.colors ?? [],
            cropRect
          );
          nextRef = {
            ...prev.referenceImage,
            effectiveCropRect: cropRect,
            hasAspectMismatch: mismatch,
            pixelatedBuffer: pixelated,
          };
        }

        return {
          width: newW,
          height: newH,
          isDirty: true,
          lastDirtyRect: { x: 0, y: 0, width: newW, height: newH },
          hasAssistantProposal: false,
          assistantProposalLabel: null,
          referenceImage: nextRef,
          validationInfo: computeLocalProjectValidation(
            newW,
            newH,
            editorRuntime.currentDocument.layers.length,
            editorRuntime.currentDocument.frames.length
          ),
          historyStats: editorRuntime.commandHistory.getStats(),
          canvasRevision: prev.canvasRevision + 1,
          overlayRevision: prev.overlayRevision + 1,
          statusMessage: `Canvas rotacionado em 90° (${direction.toUpperCase()}) para ${newW}×${newH}px.`,
        };
      });
      return;
    }

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const prevSel = state.selectionRect;
    const dirty = rotateBuffer90(activeCel.buffer, direction, prevSel);

    if (dirty) {
      bumpEditSequence();
      editorRuntime.commandHistory.push(
        createRasterPatchCommand({
          type: 'Rotate90Command',
          label: direction === 'cw' ? 'Rotacionar 90° Horário' : 'Rotacionar 90° Anti-Horário',
          layerId: state.activeLayerId,
          frameId: state.activeFrameId,
          patch: {
            rect: dirty,
            before: extractSubBuffer(beforeClone, dirty),
            after: extractSubBuffer(activeCel.buffer, dirty),
          },
        })
      );
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      set((prev) => ({
        isDirty: true,
        lastDirtyRect: dirty,
        selectionRect: prevSel
          ? {
              x: prevSel.x,
              y: prevSel.y,
              width: Math.max(1, Math.min(prev.width - prevSel.x, prevSel.height)),
              height: Math.max(1, Math.min(prev.height - prevSel.y, prevSel.width)),
            }
          : null,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: `Rotação de 90° (${direction.toUpperCase()}) aplicada.`,
      }));
    }
  },

  moveActiveTargetBy: (dx, dy) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return;

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = translateBufferRegion(activeCel.buffer, dx, dy, state.selectionRect);

    if (dirty) {
      bumpEditSequence();
      editorRuntime.commandHistory.push(
        createRasterPatchCommand({
          type: 'MovePixelsCommand',
          label: `Mover Pixels (${dx}, ${dy})`,
          layerId: state.activeLayerId,
          frameId: state.activeFrameId,
          patch: {
            rect: dirty,
            before: extractSubBuffer(beforeClone, dirty),
            after: extractSubBuffer(activeCel.buffer, dirty),
          },
        })
      );
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      set((prev) => ({
        isDirty: true,
        lastDirtyRect: dirty,
        selectionRect: prev.selectionRect
          ? {
              ...prev.selectionRect,
              x: Math.max(
                0,
                Math.min(
                  Math.max(0, prev.width - prev.selectionRect.width),
                  prev.selectionRect.x + Math.round(dx)
                )
              ),
              y: Math.max(
                0,
                Math.min(
                  Math.max(0, prev.height - prev.selectionRect.height),
                  prev.selectionRect.y + Math.round(dy)
                )
              ),
            }
          : null,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: `Conteúdo movido por (${dx}, ${dy})px.`,
      }));
    }
  },

  applyAutoOutlineToActive: (connectivity = 4) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return;

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = applyAutoOutline(
      activeCel.buffer,
      state.primaryColor,
      connectivity,
      state.selectionRect
    );

    if (dirty) {
      editorRuntime.commandHistory.push(
        createRasterPatchCommand({
          type: 'AutoOutlineCommand',
          label: 'Contorno Automático (Auto-Outline)',
          layerId: state.activeLayerId,
          frameId: state.activeFrameId,
          patch: {
            rect: dirty,
            before: extractSubBuffer(beforeClone, dirty),
            after: extractSubBuffer(activeCel.buffer, dirty),
          },
        })
      );
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      set((prev) => ({
        isDirty: true,
        lastDirtyRect: dirty,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: 'Contorno automático aplicado com sucesso.',
      }));
    }
  },

  setZoom: (zoom) => {
    const clamped = Math.max(5, Math.min(6400, Math.round(zoom)));
    set({
      zoom: clamped,
      statusMessage: `Zoom ajustado para ${clamped}%.`,
    });
  },

  zoomIn: () =>
    set((state) => {
      const next = ZOOM_STEPS.find((s) => s > state.zoom) ?? 6400;
      return {
        zoom: next,
        statusMessage: `Zoom ampliado para ${next}% (+ / Scroll).`,
      };
    }),

  zoomOut: () =>
    set((state) => {
      const prev = [...ZOOM_STEPS].reverse().find((s) => s < state.zoom) ?? 10;
      return {
        zoom: prev,
        statusMessage: `Zoom reduzido para ${prev}% (- / Scroll).`,
      };
    }),

  resetViewport: () =>
    set((state) => {
      const fitZoom = computeAutoFitZoomPercent(state.width, state.height);
      return {
        zoom: fitZoom,
        pan: { x: 0, y: 0 },
        statusMessage: `Viewport ajustado e centralizado (${state.width}×${state.height} @ ${fitZoom}%).`,
      };
    }),

  setPan: (pan) => set({ pan }),

  panBy: (dx, dy) =>
    set((state) => ({
      pan: {
        x: Math.round(state.pan.x + dx),
        y: Math.round(state.pan.y + dy),
      },
    })),

  toggleGrid: () =>
    set((state) => ({
      showGrid: !state.showGrid,
      statusMessage: !state.showGrid ? 'Grade de pixels ativada.' : 'Grade de pixels ocultada.',
    })),

  toggleIsometricGrid: () =>
    set((state) => ({
      showIsometricGrid: !state.showIsometricGrid,
      statusMessage: !state.showIsometricGrid
        ? 'Grade Isométrica 2:1 ativada — ideal para cenários e RPG tático!'
        : 'Grade Isométrica 2:1 desativada.',
    })),

  toggleTilemapMode: () =>
    set((state) => ({
      tilemapMode: !state.tilemapMode,
      statusMessage: !state.tilemapMode
        ? 'Modo Tilemap 3×3 ativado — visualize texturas contínuas (seamless) ao vivo!'
        : 'Modo Tilemap 3×3 desativado.',
    })),

  toggleOnionSkin: () => {
    const state = get();
    const nextEnabled = !state.showOnionSkin;
    const nextConfig: OnionSkinConfig = {
      ...state.onionSkinConfig,
      enabled: nextEnabled,
    };
    recompositeCurrentFrame(state.activeFrameId, nextConfig);
    set((prev) => ({
      showOnionSkin: nextEnabled,
      onionSkinConfig: nextConfig,
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: nextEnabled ? 'Onion Skinning ativado.' : 'Onion Skinning desativado.',
    }));
  },

  setOnionSkinConfig: (partial) => {
    const state = get();
    const nextConfig: OnionSkinConfig = {
      ...state.onionSkinConfig,
      ...partial,
    };
    recompositeCurrentFrame(state.activeFrameId, nextConfig);
    set((prev) => ({
      showOnionSkin: nextConfig.enabled,
      onionSkinConfig: nextConfig,
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `Onion Skin atualizado (anteriores: ${nextConfig.prevFrames}, posteriores: ${nextConfig.nextFrames}).`,
    }));
  },

  setCursorPosition: (pos) => set({ cursorPosition: pos }),

  beginToolInteraction: (x, y, button = 'primary') => {
    const state = get();
    const px = Math.floor(x);
    const py = Math.floor(y);

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    if (!isWithinBounds(activeCel.buffer, px, py)) return;

    // Conta-gotas apenas lê cores (canvas ou referência por baixo), portanto funciona mesmo com camada oculta/bloqueada
    if (state.activeTool === 'eyedropper') {
      set({ activePointerButton: button });
      get().sampleColorAt(px, py, button);
      return;
    }

    // Varinha Mágica: seleciona região conectada de pixels da mesma cor (com tolerância configurável)
    if (state.activeTool === 'magic_wand') {
      const rect = selectMagicWandConnected(activeCel.buffer, px, py, state.fillTolerance);
      set({
        selectionRect: rect,
        selectionInverted: false,
        statusMessage: rect
          ? `Varinha Mágica (tol ${state.fillTolerance}): área conectada selecionada (${rect.width}×${rect.height}px em ${rect.x},${rect.y}).`
          : 'Varinha Mágica: nenhum pixel opaco encontrado nesse ponto.',
      });
      return;
    }

    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked || !activeLayer.visible) {
      set({
        statusMessage:
          activeLayer && !activeLayer.visible
            ? `Ação bloqueada: a camada "${activeLayer.name}" está oculta (clique no ícone de olho para exibir).`
            : `Ação bloqueada: a camada "${activeLayer?.name ?? 'ativa'}" está bloqueada (clique no cadeado para desbloquear).`,
      });
      return;
    }

    if (state.activeTool === 'text') {
      get().stampPixelTextAt(px, py);
      return;
    }

    if (state.activeTool === 'lasso') {
      editorRuntime.lassoPoints = [{ x: px, y: py }];
      editorRuntime.selectionPolygonMask = null;
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
      setPixel(editorRuntime.overlayPixelBuffer, px, py, { r: 56, g: 189, b: 248, a: 220 });
      set((prev) => ({
        activePointerButton: button,
        interactionStart: { x: px, y: py },
        lastStrokePoint: { x: px, y: py },
        selectionInverted: false,
        overlayRevision: prev.overlayRevision + 1,
      }));
      return;
    }

    if (state.activeTool === 'polygon') {
      editorRuntime.lassoPoints = [{ x: px, y: py }];
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
      const targetCol = resolveTargetColor(state, button);
      setPixel(editorRuntime.overlayPixelBuffer, px, py, targetCol);
      set((prev) => ({
        activePointerButton: button,
        interactionStart: { x: px, y: py },
        lastStrokePoint: { x: px, y: py },
        overlayRevision: prev.overlayRevision + 1,
      }));
      return;
    }

    if (state.activeTool === 'select_rect' || state.activeTool === 'move') {
      if (state.activeTool === 'select_rect') {
        editorRuntime.lassoPoints = [];
        editorRuntime.selectionPolygonMask = null;
      }
      set({
        activePointerButton: button,
        interactionStart: { x: px, y: py },
        lastStrokePoint: { x: px, y: py },
        ...(state.activeTool === 'select_rect'
          ? { selectionRect: { x: px, y: py, width: 1, height: 1 } }
          : {}),
      });
      return;
    }

    const targetColor = resolveTargetColor(state, button);

    if (state.activeTool === 'fill') {
      const beforeClone = clonePixelBuffer(activeCel.buffer);
      const dirty = floodFillIterative(
        activeCel.buffer,
        px,
        py,
        targetColor,
        state.fillTolerance
      );
      if (dirty && activeLayer.alphaLocked) {
        applyAlphaLockMask(beforeClone, activeCel.buffer);
      }
      if (dirty) {
        const beforePatch = extractSubBuffer(beforeClone, dirty);
        const afterPatch = extractSubBuffer(activeCel.buffer, dirty);
        editorRuntime.commandHistory.push(
          createRasterPatchCommand({
            type: 'FillCommand',
            label: `Preenchimento (${dirty.width}×${dirty.height})`,
            layerId: state.activeLayerId,
            frameId: state.activeFrameId,
            patch: { rect: dirty, before: beforePatch, after: afterPatch },
          })
        );
        syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
        set((prev) => ({
          isDirty: true,
          lastDirtyRect: dirty,
          historyStats: editorRuntime.commandHistory.getStats(),
          canvasRevision: prev.canvasRevision + 1,
          statusMessage: `Preenchimento concluído na região (${dirty.x},${dirty.y}) [${dirty.width}×${dirty.height}].`,
        }));
      }
      return;
    }

    if (state.activeTool === 'pencil' || state.activeTool === 'eraser') {
      editorRuntime.strokeBeforeBuffer = clonePixelBuffer(activeCel.buffer);
      editorRuntime.strokeRawPoints = [{ x: px, y: py }];
      editorRuntime.strokeShadedPixels.clear();
      const activePal =
        state.palettes.find((p) => p.id === state.activePaletteId)?.colors ?? [];

      const paintSpecialPoint = (cx: number, cy: number): DirtyRect | null => {
        if (state.activeTool === 'pencil' && editorRuntime.customBrushBuffer) {
          const pts = computeSymmetryPoints(
            cx,
            cy,
            activeCel.buffer.width,
            activeCel.buffer.height,
            state.symmetryMode,
            state.symmetryAxisX,
            state.symmetryAxisY
          );
          let acc: DirtyRect | null = null;
          for (const pt of pts) {
            acc = mergeDirtyRects(
              acc,
              stampCustomBrush(activeCel.buffer, editorRuntime.customBrushBuffer, pt.x, pt.y)
            );
          }
          return acc;
        }
        if (
          state.activeTool === 'pencil' &&
          (state.brushInkMode === 'shade_lighten' || state.brushInkMode === 'shade_darken')
        ) {
          const dir = state.brushInkMode === 'shade_lighten' ? 'lighten' : 'darken';
          const pts = computeSymmetryPoints(
            cx,
            cy,
            activeCel.buffer.width,
            activeCel.buffer.height,
            state.symmetryMode,
            state.symmetryAxisX,
            state.symmetryAxisY
          );
          const half = Math.floor(state.brushSize / 2);
          let acc: DirtyRect | null = null;
          for (const pt of pts) {
            for (let oy = -half; oy < state.brushSize - half; oy++) {
              for (let ox = -half; ox < state.brushSize - half; ox++) {
                const dx = pt.x + ox;
                const dy = pt.y + oy;
                if (!isWithinBounds(activeCel.buffer, dx, dy)) continue;
                const key = `${dx},${dy}`;
                if (editorRuntime.strokeShadedPixels.has(key)) continue;
                const current = getPixel(activeCel.buffer, dx, dy);
                if (current.a === 0) continue;
                editorRuntime.strokeShadedPixels.add(key);
                const shaded = computeShadedColor(current, dir, activePal, true);
                acc = mergeDirtyRects(acc, setPixel(activeCel.buffer, dx, dy, shaded));
              }
            }
          }
          return acc;
        }
        if (
          state.activeTool === 'pencil' &&
          (state.brushInkMode === 'dither_50' ||
            state.brushInkMode === 'dither_25' ||
            state.brushInkMode === 'dither_75')
        ) {
          const pts = computeSymmetryPoints(
            cx,
            cy,
            activeCel.buffer.width,
            activeCel.buffer.height,
            state.symmetryMode,
            state.symmetryAxisX,
            state.symmetryAxisY
          );
          const half = Math.floor(state.brushSize / 2);
          const altColor = button === 'secondary' ? state.primaryColor : state.secondaryColor;
          let acc: DirtyRect | null = null;
          for (const pt of pts) {
            for (let oy = -half; oy < state.brushSize - half; oy++) {
              for (let ox = -half; ox < state.brushSize - half; ox++) {
                const dx = pt.x + ox;
                const dy = pt.y + oy;
                if (!isWithinBounds(activeCel.buffer, dx, dy)) continue;
                const usePrimary = shouldPaintDitherPixel(dx, dy, state.brushInkMode);
                acc = mergeDirtyRects(
                  acc,
                  setPixel(activeCel.buffer, dx, dy, usePrimary ? targetColor : altColor)
                );
              }
            }
          }
          return acc;
        }
        if (state.activeTool === 'pencil' && state.brushInkMode === 'spray') {
          const pts = computeSymmetryPoints(
            cx,
            cy,
            activeCel.buffer.width,
            activeCel.buffer.height,
            state.symmetryMode,
            state.symmetryAxisX,
            state.symmetryAxisY
          );
          const radius = Math.max(2, state.brushSize * 2);
          let acc: DirtyRect | null = null;
          for (const pt of pts) {
            const sprayPts = computePixelSprayPoints(
              pt.x,
              pt.y,
              radius,
              state.sprayDensity,
              Date.now() ^ (pt.x * 73856093) ^ (pt.y * 19349663)
            );
            for (const sp of sprayPts) {
              if (!isWithinBounds(activeCel.buffer, sp.x, sp.y)) continue;
              acc = mergeDirtyRects(acc, setPixel(activeCel.buffer, sp.x, sp.y, targetColor));
            }
          }
          return acc;
        }
        if (state.activeTool === 'pencil' && state.brushInkMode === 'live_outline') {
          const pts = computeSymmetryPoints(
            cx,
            cy,
            activeCel.buffer.width,
            activeCel.buffer.height,
            state.symmetryMode,
            state.symmetryAxisX,
            state.symmetryAxisY
          );
          const outlineCol = button === 'secondary' ? state.primaryColor : state.secondaryColor;
          let acc: DirtyRect | null = null;
          for (const pt of pts) {
            acc = mergeDirtyRects(
              acc,
              paintLiveOutlinePoint(activeCel.buffer, pt.x, pt.y, state.brushSize, targetColor, outlineCol)
            );
          }
          return acc;
        }
        if (state.activeTool === 'pencil' && state.brushInkMode === 'color_eraser') {
          const pts = computeSymmetryPoints(
            cx,
            cy,
            activeCel.buffer.width,
            activeCel.buffer.height,
            state.symmetryMode,
            state.symmetryAxisX,
            state.symmetryAxisY
          );
          let acc: DirtyRect | null = null;
          for (const pt of pts) {
            acc = mergeDirtyRects(
              acc,
              eraseMatchingColorPoint(
                activeCel.buffer,
                pt.x,
                pt.y,
                state.brushSize,
                state.primaryColor,
                state.fillTolerance
              )
            );
          }
          return acc;
        }
        return paintSymmetricalPoint(
          activeCel.buffer,
          cx,
          cy,
          state.brushSize,
          targetColor,
          state.symmetryMode,
          state.symmetryAxisX,
          state.symmetryAxisY
        );
      };

      const dirty = paintSpecialPoint(px, py);
      if (activeLayer.alphaLocked && editorRuntime.strokeBeforeBuffer) {
        applyAlphaLockMask(editorRuntime.strokeBeforeBuffer, activeCel.buffer);
      }

      editorRuntime.strokeAccumulatedDirty = dirty;
      if (dirty) {
        bumpEditSequence();
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig, { skipOnionSkin: true });
      }

      set((prev) => ({
        activePointerButton: button,
        interactionStart: { x: px, y: py },
        lastStrokePoint: { x: px, y: py },
        lastDirtyRect: dirty ?? prev.lastDirtyRect,
        isDirty: dirty ? true : prev.isDirty,
        canvasRevision: dirty ? prev.canvasRevision + 1 : prev.canvasRevision,
      }));
      return;
    }

    if (state.activeTool === 'gradient') {
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
      const endColor = button === 'secondary' ? state.primaryColor : state.secondaryColor;
      drawPixelGradient(
        editorRuntime.overlayPixelBuffer,
        px,
        py,
        px,
        py,
        targetColor,
        endColor,
        {
          mode: state.gradientMode,
          dither: state.gradientDither,
          selectionRect: state.selectionRect,
          selectionInverted: state.selectionInverted,
          alphaLockSource: activeLayer.alphaLocked ? activeCel.buffer : null,
        }
      );
      set((prev) => ({
        activePointerButton: button,
        interactionStart: { x: px, y: py },
        lastStrokePoint: { x: px, y: py },
        overlayRevision: prev.overlayRevision + 1,
      }));
      return;
    }

    if (
      state.activeTool === 'line' ||
      state.activeTool === 'curve' ||
      state.activeTool === 'rectangle' ||
      state.activeTool === 'ellipse'
    ) {
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
      drawShapeOnBuffer(
        editorRuntime.overlayPixelBuffer,
        state.activeTool,
        px,
        py,
        px,
        py,
        targetColor,
        state.shapeFilled,
        state.brushSize,
        state.curveBendPercent
      );

      set((prev) => ({
        activePointerButton: button,
        interactionStart: { x: px, y: py },
        lastStrokePoint: { x: px, y: py },
        overlayRevision: prev.overlayRevision + 1,
      }));
    }
  },

  updateToolInteraction: (x, y) => {
    const state = get();
    const px = Math.floor(x);
    const py = Math.floor(y);

    if (!state.interactionStart) return;

    if (state.activeTool === 'lasso') {
      const prevPt = editorRuntime.lassoPoints[editorRuntime.lassoPoints.length - 1];
      if (!prevPt || prevPt.x !== px || prevPt.y !== py) {
        editorRuntime.lassoPoints.push({ x: px, y: py });
        clearPixelBuffer(editorRuntime.overlayPixelBuffer);
        drawPolygonOnBuffer(
          editorRuntime.overlayPixelBuffer,
          editorRuntime.lassoPoints,
          { r: 56, g: 189, b: 248, a: 200 },
          false,
          1
        );
        set((prev) => ({
          lastStrokePoint: { x: px, y: py },
          overlayRevision: prev.overlayRevision + 1,
        }));
      }
      return;
    }

    if (state.activeTool === 'polygon') {
      const prevPt = editorRuntime.lassoPoints[editorRuntime.lassoPoints.length - 1];
      if (!prevPt || Math.hypot(px - prevPt.x, py - prevPt.y) >= 2) {
        editorRuntime.lassoPoints.push({ x: px, y: py });
        clearPixelBuffer(editorRuntime.overlayPixelBuffer);
        const targetCol = resolveTargetColor(state, state.activePointerButton);
        drawPolygonOnBuffer(
          editorRuntime.overlayPixelBuffer,
          editorRuntime.lassoPoints,
          targetCol,
          state.shapeFilled,
          state.brushSize
        );
        set((prev) => ({
          lastStrokePoint: { x: px, y: py },
          overlayRevision: prev.overlayRevision + 1,
        }));
      }
      return;
    }

    if (state.activeTool === 'select_rect') {
      const minX = Math.max(0, Math.min(state.interactionStart.x, px));
      const maxX = Math.min(state.width - 1, Math.max(state.interactionStart.x, px));
      const minY = Math.max(0, Math.min(state.interactionStart.y, py));
      const maxY = Math.min(state.height - 1, Math.max(state.interactionStart.y, py));
      set({
        lastStrokePoint: { x: px, y: py },
        selectionRect: {
          x: minX,
          y: minY,
          width: maxX - minX + 1,
          height: maxY - minY + 1,
        },
      });
      return;
    }

    if (state.activeTool === 'move') {
      set({ lastStrokePoint: { x: px, y: py } });
      return;
    }

    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked || !activeLayer.visible) return;

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const targetColor = resolveTargetColor(state, state.activePointerButton);

    if (state.activeTool === 'pencil' || state.activeTool === 'eraser') {
      const fromPt = state.lastStrokePoint ?? state.interactionStart;
      let dirty: DirtyRect | null = null;

      const isSpecialPencil =
        state.activeTool === 'pencil' &&
        (Boolean(editorRuntime.customBrushBuffer) || state.brushInkMode !== 'normal');

      if (isSpecialPencil) {
        const segPts = sampleLinePoints(fromPt.x, fromPt.y, px, py);
        const activePal =
          state.palettes.find((p) => p.id === state.activePaletteId)?.colors ?? [];
        const half = Math.floor(state.brushSize / 2);
        const altColor =
          state.activePointerButton === 'secondary' ? state.primaryColor : state.secondaryColor;
        for (const sp of segPts) {
          const symPts = computeSymmetryPoints(
            sp.x,
            sp.y,
            activeCel.buffer.width,
            activeCel.buffer.height,
            state.symmetryMode,
            state.symmetryAxisX,
            state.symmetryAxisY
          );
          for (const pt of symPts) {
            if (editorRuntime.customBrushBuffer) {
              dirty = mergeDirtyRects(
                dirty,
                stampCustomBrush(activeCel.buffer, editorRuntime.customBrushBuffer, pt.x, pt.y)
              );
            } else if (
              state.brushInkMode === 'shade_lighten' ||
              state.brushInkMode === 'shade_darken'
            ) {
              const dir = state.brushInkMode === 'shade_lighten' ? 'lighten' : 'darken';
              for (let oy = -half; oy < state.brushSize - half; oy++) {
                for (let ox = -half; ox < state.brushSize - half; ox++) {
                  const dx = pt.x + ox;
                  const dy = pt.y + oy;
                  if (!isWithinBounds(activeCel.buffer, dx, dy)) continue;
                  const key = `${dx},${dy}`;
                  if (editorRuntime.strokeShadedPixels.has(key)) continue;
                  const current = getPixel(activeCel.buffer, dx, dy);
                  if (current.a === 0) continue;
                  editorRuntime.strokeShadedPixels.add(key);
                  const shaded = computeShadedColor(current, dir, activePal, true);
                  dirty = mergeDirtyRects(dirty, setPixel(activeCel.buffer, dx, dy, shaded));
                }
              }
            } else if (
              state.brushInkMode === 'dither_50' ||
              state.brushInkMode === 'dither_25' ||
              state.brushInkMode === 'dither_75'
            ) {
              for (let oy = -half; oy < state.brushSize - half; oy++) {
                for (let ox = -half; ox < state.brushSize - half; ox++) {
                  const dx = pt.x + ox;
                  const dy = pt.y + oy;
                  if (!isWithinBounds(activeCel.buffer, dx, dy)) continue;
                  const usePrimary = shouldPaintDitherPixel(dx, dy, state.brushInkMode);
                  dirty = mergeDirtyRects(
                    dirty,
                    setPixel(activeCel.buffer, dx, dy, usePrimary ? targetColor : altColor)
                  );
                }
              }
            } else if (state.brushInkMode === 'spray') {
              const radius = Math.max(2, state.brushSize * 2);
              const sprayPts = computePixelSprayPoints(
                pt.x,
                pt.y,
                radius,
                state.sprayDensity,
                (Date.now() & 0xffff) ^ (pt.x * 83492791) ^ (pt.y * 2971215073)
              );
              for (const spt of sprayPts) {
                if (!isWithinBounds(activeCel.buffer, spt.x, spt.y)) continue;
                dirty = mergeDirtyRects(dirty, setPixel(activeCel.buffer, spt.x, spt.y, targetColor));
              }
            } else if (state.brushInkMode === 'live_outline') {
              const outlineCol =
                state.activePointerButton === 'secondary' ? state.primaryColor : state.secondaryColor;
              dirty = mergeDirtyRects(
                dirty,
                paintLiveOutlinePoint(activeCel.buffer, pt.x, pt.y, state.brushSize, targetColor, outlineCol)
              );
            } else if (state.brushInkMode === 'color_eraser') {
              dirty = mergeDirtyRects(
                dirty,
                eraseMatchingColorPoint(
                  activeCel.buffer,
                  pt.x,
                  pt.y,
                  state.brushSize,
                  state.primaryColor,
                  state.fillTolerance
                )
              );
            }
          }
        }
        editorRuntime.strokeAccumulatedDirty = mergeDirtyRects(
          editorRuntime.strokeAccumulatedDirty,
          dirty
        );
      } else if (
        state.activeTool === 'pencil' &&
        state.pixelPerfect &&
        state.brushSize === 1 &&
        editorRuntime.strokeBeforeBuffer
      ) {
        const segPts = sampleLinePoints(fromPt.x, fromPt.y, px, py);
        for (const sp of segPts) {
          const prevRaw = editorRuntime.strokeRawPoints[editorRuntime.strokeRawPoints.length - 1];
          if (!prevRaw || prevRaw.x !== sp.x || prevRaw.y !== sp.y) {
            editorRuntime.strokeRawPoints.push(sp);
          }
        }
        activeCel.buffer.data.set(editorRuntime.strokeBeforeBuffer.data);
        const filtered = filterPixelPerfectPath(editorRuntime.strokeRawPoints);
        for (const fp of filtered) {
          const ptDirty = paintSymmetricalPoint(
            activeCel.buffer,
            fp.x,
            fp.y,
            1,
            targetColor,
            state.symmetryMode,
            state.symmetryAxisX,
            state.symmetryAxisY
          );
          dirty = mergeDirtyRects(dirty, ptDirty);
        }
        editorRuntime.strokeAccumulatedDirty = mergeDirtyRects(
          editorRuntime.strokeAccumulatedDirty,
          dirty
        );
      } else {
        dirty = paintSymmetricalSegment(
          activeCel.buffer,
          fromPt.x,
          fromPt.y,
          px,
          py,
          state.brushSize,
          targetColor,
          state.symmetryMode,
          state.symmetryAxisX,
          state.symmetryAxisY
        );
        editorRuntime.strokeAccumulatedDirty = mergeDirtyRects(
          editorRuntime.strokeAccumulatedDirty,
          dirty
        );
      }

      if (activeLayer.alphaLocked && editorRuntime.strokeBeforeBuffer) {
        applyAlphaLockMask(editorRuntime.strokeBeforeBuffer, activeCel.buffer);
      }

      if (dirty) {
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig, { skipOnionSkin: true });
      }

      set((prev) => ({
        lastStrokePoint: { x: px, y: py },
        lastDirtyRect: mergeDirtyRects(prev.lastDirtyRect, dirty),
        isDirty: dirty ? true : prev.isDirty,
        canvasRevision: dirty ? prev.canvasRevision + 1 : prev.canvasRevision,
      }));
      return;
    }

    if (state.activeTool === 'gradient') {
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
      const endColor =
        state.activePointerButton === 'secondary' ? state.primaryColor : state.secondaryColor;
      drawPixelGradient(
        editorRuntime.overlayPixelBuffer,
        state.interactionStart.x,
        state.interactionStart.y,
        px,
        py,
        targetColor,
        endColor,
        {
          mode: state.gradientMode,
          dither: state.gradientDither,
          selectionRect: state.selectionRect,
          selectionInverted: state.selectionInverted,
          alphaLockSource: activeLayer.alphaLocked ? activeCel.buffer : null,
        }
      );
      set((prev) => ({
        lastStrokePoint: { x: px, y: py },
        overlayRevision: prev.overlayRevision + 1,
      }));
      return;
    }

    if (
      state.activeTool === 'line' ||
      state.activeTool === 'curve' ||
      state.activeTool === 'rectangle' ||
      state.activeTool === 'ellipse'
    ) {
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
      drawShapeOnBuffer(
        editorRuntime.overlayPixelBuffer,
        state.activeTool,
        state.interactionStart.x,
        state.interactionStart.y,
        px,
        py,
        targetColor,
        state.shapeFilled,
        state.brushSize,
        state.curveBendPercent
      );

      set((prev) => ({
        lastStrokePoint: { x: px, y: py },
        overlayRevision: prev.overlayRevision + 1,
      }));
    }
  },

  commitToolInteraction: (x, y) => {
    const state = get();
    if (!state.interactionStart) return;

    const endPt =
      typeof x === 'number' && typeof y === 'number'
        ? { x: Math.floor(x), y: Math.floor(y) }
        : (state.lastStrokePoint ?? state.interactionStart);

    if (state.activeTool === 'lasso') {
      if (
        editorRuntime.lassoPoints.length === 0 ||
        editorRuntime.lassoPoints[editorRuntime.lassoPoints.length - 1]!.x !== endPt.x ||
        editorRuntime.lassoPoints[editorRuntime.lassoPoints.length - 1]!.y !== endPt.y
      ) {
        editorRuntime.lassoPoints.push(endPt);
      }
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
      const pts = editorRuntime.lassoPoints;
      const bounds = computeLassoSelectionBounds(pts, state.width, state.height);
      editorRuntime.selectionPolygonMask =
        pts.length >= 3 ? buildPolygonMask(state.width, state.height, pts) : null;
      set((prev) => ({
        interactionStart: null,
        lastStrokePoint: null,
        selectionRect: bounds,
        selectionInverted: false,
        overlayRevision: prev.overlayRevision + 1,
        statusMessage: bounds
          ? `Laço Livre selecionado (${pts.length} vértices — ${bounds.width}×${bounds.height}px).`
          : 'Seleção de Laço vazia.',
      }));
      return;
    }

    if (state.activeTool === 'polygon') {
      if (
        editorRuntime.lassoPoints.length === 0 ||
        editorRuntime.lassoPoints[editorRuntime.lassoPoints.length - 1]!.x !== endPt.x ||
        editorRuntime.lassoPoints[editorRuntime.lassoPoints.length - 1]!.y !== endPt.y
      ) {
        editorRuntime.lassoPoints.push(endPt);
      }
      const pts = [...editorRuntime.lassoPoints];
      editorRuntime.lassoPoints = [];
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);

      const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
      const polyCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
      const targetColor = resolveTargetColor(state, state.activePointerButton);
      const beforeClone = clonePixelBuffer(polyCel.buffer);
      const dirty = drawPolygonOnBuffer(
        polyCel.buffer,
        pts,
        targetColor,
        state.shapeFilled,
        state.brushSize
      );
      if (dirty && activeLayer?.alphaLocked) {
        applyAlphaLockMask(beforeClone, polyCel.buffer);
      }
      if (dirty) {
        bumpEditSequence();
        editorRuntime.commandHistory.push(
          createRasterPatchCommand({
            type: 'PolygonCommand',
            label: `Polígono Livre (${pts.length} pts)`,
            layerId: state.activeLayerId,
            frameId: state.activeFrameId,
            patch: {
              rect: dirty,
              before: extractSubBuffer(beforeClone, dirty),
              after: extractSubBuffer(polyCel.buffer, dirty),
            },
          })
        );
        syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      }
      set((prev) => ({
        interactionStart: null,
        lastStrokePoint: null,
        lastDirtyRect: dirty ?? prev.lastDirtyRect,
        historyStats: editorRuntime.commandHistory.getStats(),
        isDirty: dirty ? true : prev.isDirty,
        canvasRevision: dirty ? prev.canvasRevision + 1 : prev.canvasRevision,
        overlayRevision: prev.overlayRevision + 1,
        statusMessage: `Polígono Livre desenhado (${pts.length} vértices).`,
      }));
      return;
    }

    if (state.activeTool === 'select_rect') {
      const minX = Math.max(0, Math.min(state.interactionStart.x, endPt.x));
      const maxX = Math.min(state.width - 1, Math.max(state.interactionStart.x, endPt.x));
      const minY = Math.max(0, Math.min(state.interactionStart.y, endPt.y));
      const maxY = Math.min(state.height - 1, Math.max(state.interactionStart.y, endPt.y));
      const rect: DirtyRect = {
        x: minX,
        y: minY,
        width: maxX - minX + 1,
        height: maxY - minY + 1,
      };
      set({
        interactionStart: null,
        lastStrokePoint: null,
        selectionRect: rect,
        statusMessage: `Seleção retangular: (${rect.x},${rect.y}) ${rect.width}×${rect.height}px.`,
      });
      return;
    }

    if (state.activeTool === 'move') {
      const dx = endPt.x - state.interactionStart.x;
      const dy = endPt.y - state.interactionStart.y;
      set({
        interactionStart: null,
        lastStrokePoint: null,
      });
      if (dx !== 0 || dy !== 0) {
        get().moveActiveTargetBy(dx, dy);
      }
      return;
    }

    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);

    if (state.activeTool === 'pencil' || state.activeTool === 'eraser') {
      const hadDirty = Boolean(editorRuntime.strokeAccumulatedDirty);
      if (editorRuntime.strokeBeforeBuffer && editorRuntime.strokeAccumulatedDirty) {
        const beforePatch = extractSubBuffer(editorRuntime.strokeBeforeBuffer, editorRuntime.strokeAccumulatedDirty);
        const afterPatch = extractSubBuffer(activeCel.buffer, editorRuntime.strokeAccumulatedDirty);
        editorRuntime.commandHistory.push(
          createRasterPatchCommand({
            type: state.activeTool === 'pencil' ? 'DrawStrokeCommand' : 'EraseStrokeCommand',
            label: state.activeTool === 'pencil' ? 'Traço de Lápis' : 'Borracha',
            layerId: state.activeLayerId,
            frameId: state.activeFrameId,
            patch: {
              rect: editorRuntime.strokeAccumulatedDirty,
              before: beforePatch,
              after: afterPatch,
            },
          })
        );
      }
      editorRuntime.strokeBeforeBuffer = null;
      editorRuntime.strokeAccumulatedDirty = null;
      editorRuntime.strokeShadedPixels.clear();
      if (hadDirty) {
        syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
      }
      if (hadDirty && state.onionSkinConfig.enabled) {
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      }
      set((prev) => ({
        interactionStart: null,
        lastStrokePoint: null,
        historyStats: editorRuntime.commandHistory.getStats(),
        canvasRevision: hadDirty && prev.onionSkinConfig.enabled ? prev.canvasRevision + 1 : prev.canvasRevision,
      }));
      return;
    }

    if (state.activeTool === 'gradient') {
      const targetColor = resolveTargetColor(state, state.activePointerButton);
      const endColor =
        state.activePointerButton === 'secondary' ? state.primaryColor : state.secondaryColor;
      const activeLayer = editorRuntime.currentDocument.layers.find(
        (l) => l.id === state.activeLayerId
      );
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
      const beforeClone = clonePixelBuffer(activeCel.buffer);
      const dirty = drawPixelGradient(
        activeCel.buffer,
        state.interactionStart.x,
        state.interactionStart.y,
        endPt.x,
        endPt.y,
        targetColor,
        endColor,
        {
          mode: state.gradientMode,
          dither: state.gradientDither,
          selectionRect: state.selectionRect,
          selectionInverted: state.selectionInverted,
          alphaLockSource: activeLayer?.alphaLocked ? beforeClone : null,
        }
      );
      if (dirty) {
        bumpEditSequence();
        editorRuntime.commandHistory.push(
          createRasterPatchCommand({
            type: 'GradientCommand',
            label: `Gradiente ${state.gradientMode === 'linear' ? 'Linear' : 'Radial'}`,
            layerId: state.activeLayerId,
            frameId: state.activeFrameId,
            patch: {
              rect: dirty,
              before: extractSubBuffer(beforeClone, dirty),
              after: extractSubBuffer(activeCel.buffer, dirty),
            },
          })
        );
        syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      }
      set((prev) => ({
        interactionStart: null,
        lastStrokePoint: null,
        lastDirtyRect: dirty ?? prev.lastDirtyRect,
        historyStats: editorRuntime.commandHistory.getStats(),
        isDirty: dirty ? true : prev.isDirty,
        canvasRevision: dirty ? prev.canvasRevision + 1 : prev.canvasRevision,
        overlayRevision: prev.overlayRevision + 1,
        statusMessage: `Gradiente ${state.gradientMode === 'linear' ? 'Linear' : 'Radial'} aplicado.`,
      }));
      return;
    }

    if (
      state.activeTool === 'line' ||
      state.activeTool === 'curve' ||
      state.activeTool === 'rectangle' ||
      state.activeTool === 'ellipse'
    ) {
      const targetColor = resolveTargetColor(state, state.activePointerButton);
      const activeLayer = editorRuntime.currentDocument.layers.find(
        (l) => l.id === state.activeLayerId
      );
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);

      const beforeClone = clonePixelBuffer(activeCel.buffer);
      const dirty = drawShapeOnBuffer(
        activeCel.buffer,
        state.activeTool,
        state.interactionStart.x,
        state.interactionStart.y,
        endPt.x,
        endPt.y,
        targetColor,
        state.shapeFilled,
        state.brushSize,
        state.curveBendPercent
      );
      if (dirty && activeLayer?.alphaLocked) {
        applyAlphaLockMask(beforeClone, activeCel.buffer);
      }

      if (dirty) {
        bumpEditSequence();
        const beforePatch = extractSubBuffer(beforeClone, dirty);
        const afterPatch = extractSubBuffer(activeCel.buffer, dirty);
        editorRuntime.commandHistory.push(
          createRasterPatchCommand({
            type: 'DrawShapeCommand',
            label:
              state.activeTool === 'line'
                ? 'Linha'
                : state.activeTool === 'curve'
                  ? 'Curva Bézier'
                  : state.activeTool === 'rectangle'
                    ? 'Retângulo'
                    : 'Elipse',
            layerId: state.activeLayerId,
            frameId: state.activeFrameId,
            patch: { rect: dirty, before: beforePatch, after: afterPatch },
          })
        );
        syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      }

      set((prev) => ({
        interactionStart: null,
        lastStrokePoint: null,
        lastDirtyRect: dirty ?? prev.lastDirtyRect,
        historyStats: editorRuntime.commandHistory.getStats(),
        isDirty: dirty ? true : prev.isDirty,
        canvasRevision: dirty ? prev.canvasRevision + 1 : prev.canvasRevision,
        overlayRevision: prev.overlayRevision + 1,
      }));
      return;
    }

    set({
      interactionStart: null,
      lastStrokePoint: null,
    });
  },

  cancelToolInteraction: () => {
    const state = get();
    const wasInteracting = state.interactionStart !== null;
    if (editorRuntime.strokeBeforeBuffer && wasInteracting) {
      const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
      activeCel.buffer.data.set(editorRuntime.strokeBeforeBuffer.data);
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    }
    editorRuntime.strokeBeforeBuffer = null;
    editorRuntime.strokeAccumulatedDirty = null;
    if (wasInteracting || !state.hasAssistantProposal) {
      clearPixelBuffer(editorRuntime.overlayPixelBuffer);
    }
    set((prev) => ({
      interactionStart: null,
      lastStrokePoint: null,
      selectionRect:
        wasInteracting && prev.activeTool === 'select_rect' ? null : prev.selectionRect,
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
    }));
  },

  paintPixelAt: (x, y, button = 'primary') => {
    get().beginToolInteraction(x, y, button);
    get().commitToolInteraction(x, y);
  },

  clearActiveCanvas: () => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Não é possível limpar uma camada bloqueada.' });
      return;
    }
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = clearPixelBuffer(activeCel.buffer);
    clearPixelBuffer(editorRuntime.overlayPixelBuffer);

    if (dirty) {
      editorRuntime.commandHistory.push(
        createRasterPatchCommand({
          type: 'ClearCelCommand',
          label: `Limpar Camada (${activeLayer.name})`,
          layerId: state.activeLayerId,
          frameId: state.activeFrameId,
          patch: {
            rect: dirty,
            before: extractSubBuffer(beforeClone, dirty),
            after: extractSubBuffer(activeCel.buffer, dirty),
          },
        })
      );
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    }

    set((prev) => ({
      isDirty: dirty ? true : prev.isDirty,
      lastDirtyRect: dirty ?? prev.lastDirtyRect,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: 'Canvas da camada ativa limpo.',
    }));
  },

  setSprayDensity: (density) => {
    const clamped = Math.max(5, Math.min(90, Math.round(density)));
    set({
      sprayDensity: clamped,
      statusMessage: `Densidade do Spray: ${clamped}%`,
    });
  },

  selectBuiltinStamp: (stampId) => {
    const state = get();
    const preset = BUILTIN_STAMP_LIBRARY.find((s) => s.id === stampId);
    if (!preset) return;
    const buf = renderBuiltinStampBuffer(
      stampId,
      state.primaryColor,
      state.secondaryColor,
      state.builtinStampUseActiveColor
    );
    editorRuntime.customBrushBuffer = buf;
    set({
      activeTool: 'pencil',
      hasCustomBrush: true,
      activeBuiltinStampId: stampId,
      customBrushSize: { width: buf.width, height: buf.height },
      statusMessage: `Carimbo "${preset.labelPt}" (${buf.width}×${buf.height}px) ativo!`,
    });
  },

  toggleBuiltinStampTintMode: () => {
    const state = get();
    const nextUseActive = !state.builtinStampUseActiveColor;
    if (state.activeBuiltinStampId) {
      editorRuntime.customBrushBuffer = renderBuiltinStampBuffer(
        state.activeBuiltinStampId,
        state.primaryColor,
        state.secondaryColor,
        nextUseActive
      );
    }
    set({
      builtinStampUseActiveColor: nextUseActive,
      statusMessage: nextUseActive
        ? 'Carimbos: tingidos automaticamente com a sua Cor Ativa (5 tons hue-shifted)!'
        : 'Carimbos: cores artísticas 16-bit originais restauradas!',
    });
  },

  applySelectiveOutlineToActive: () => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de aplicar Selout.' });
      return false;
    }
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const outlined = applySelectiveColoredOutline(activeCel.buffer);
    activeCel.buffer.data.set(outlined.data);
    const dirty: DirtyRect = {
      x: 0,
      y: 0,
      width: activeCel.buffer.width,
      height: activeCel.buffer.height,
    };
    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'SeloutOutlineCommand',
        label: 'Contorno Colorido (Selout)',
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: dirty,
          before: extractSubBuffer(beforeClone, dirty),
          after: extractSubBuffer(activeCel.buffer, dirty),
        },
      })
    );
    syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      isDirty: true,
      lastDirtyRect: dirty,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: 'Contorno Colorido Inteligente (Selout) aplicado com Hue-Shifting!',
    }));
    return true;
  },

  toggleValueCheckMode: () => {
    set((prev) => ({
      valueCheckMode: !prev.valueCheckMode,
      statusMessage: !prev.valueCheckMode
        ? 'Value Check (Escala de Cinza) ATIVADO — avalie contraste e silhueta.'
        : 'Value Check desativado — cores originais restauradas.',
    }));
  },

  applyCombatFxPreset: (preset) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de gerar Efeitos de Combate.' });
      return { ok: false, framesAdded: 0 };
    }
    const beforeSnap = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const fxFrames = generateCombatFxFrames(activeCel.buffer, preset, state.primaryColor);
    if (fxFrames.length === 0) return { ok: false, framesAdded: 0 };

    // Atualiza o frame ativo com o 1º quadro do FX e adiciona os quadros seguintes
    activeCel.buffer.data.set(fxFrames[0]!.buffer.data);
    const activeFrameObj = editorRuntime.currentDocument.frames.find((f) => f.id === state.activeFrameId);
    if (activeFrameObj) activeFrameObj.durationMs = fxFrames[0]!.durationMs;

    let added = 0;
    for (let i = 1; i < fxFrames.length; i++) {
      const item = fxFrames[i]!;
      const newId = `frame-fx-${Date.now()}-${i}-${Math.floor(Math.random() * 9999)}`;
      editorRuntime.currentDocument.frames.push({
        id: newId,
        index: editorRuntime.currentDocument.frames.length,
        durationMs: item.durationMs,
      });
      const cel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, newId);
      cel.buffer.data.set(item.buffer.data);
      added++;
    }
    editorRuntime.currentDocument.frames.forEach((f, idx) => {
      f.index = idx;
    });
    const afterSnap = captureDocumentSnapshot(
      editorRuntime.currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'CombatFxCommand',
        label: `Efeito Combate (${preset})`,
        before: beforeSnap,
        after: afterSnap,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
      timelineVisible: true,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `Efeito de combate "${preset}" gerado com ${fxFrames.length} quadros na Timeline!`,
    }));
    return { ok: true, framesAdded: added };
  },

  setPlaybackSpeed: (speed) => {
    set({
      playbackSpeed: speed,
      statusMessage: `Velocidade da Prévia: ${speed}x`,
    });
  },

  setOnionSkinTintPreset: (preset) => {
    const cfg = ONION_SKIN_TINT_PRESETS[preset];
    if (!cfg) return;
    const state = get();
    const nextOnion: OnionSkinConfig = {
      ...state.onionSkinConfig,
      prevTint: { ...cfg.prevTint },
      nextTint: { ...cfg.nextTint },
    };
    recompositeCurrentFrame(state.activeFrameId, nextOnion);
    set((prev) => ({
      onionSkinTintPreset: preset,
      onionSkinConfig: nextOnion,
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `Cores da Casca de Cebola: ${cfg.labelPt}`,
    }));
  },

  setLayerPivot: (layerId, pivotX, pivotY) => {
    const layer = editorRuntime.currentDocument.layers.find((l) => l.id === layerId);
    if (!layer) return;
    layer.pivotX = pivotX;
    layer.pivotY = pivotY;
    set({
      layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
      statusMessage:
        pivotX != null && pivotY != null
          ? `Pivô da camada "${layer.name}" definido em (${pivotX}, ${pivotY}).`
          : `Pivô da camada "${layer.name}" centralizado.`,
    });
  },

  setCommandPaletteOpen: (open) => {
    set({ isCommandPaletteOpen: open });
  },

  setRetroConsoleProfile: (profile) => {
    const meta = RETRO_CONSOLE_PROFILES.find((p) => p.id === profile);
    set({
      retroConsoleProfile: profile,
      statusMessage:
        profile === 'none'
          ? 'Modo Desafio Retrô desativado (cores livres).'
          : `Desafio Retrô ativo: ${meta?.labelPt ?? profile}`,
    });
  },

  createProjectFromStarterTemplate: async (templateId) => {
    const tpl = PROJECT_STARTER_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return { ok: false, error: 'Template inválido.' };
    const res = await get().createNewProject({
      name: tpl.defaultProjectName,
      width: tpl.width,
      height: tpl.height,
      paletteId: tpl.paletteId,
    });
    if (res.ok && tpl.enableTilemap) {
      set({ tilemapMode: true });
    }
    return res;
  },

  exportWindowsIco: async () => {
    const state = get();
    const icoBytes = encodeMultiResIco(editorRuntime.compositedFrameBuffer);
    const slug = state.projectName.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'studio_pixel_art';
    const fileName = `${slug}.ico`;
    try {
      const blob = new Blob([new Uint8Array(icoBytes)], { type: 'image/x-icon' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Ambiente JSDOM sem Blob URL
    }
    set({ statusMessage: `Ícone Windows "${fileName}" gerado (16/32/48/64/256px, ${icoBytes.byteLength} bytes)!` });
    return { ok: true, icoBytes, fileName };
  },

  exportEmotesKit: async () => {
    const state = get();
    const items = buildEmotesExportKit(editorRuntime.compositedFrameBuffer, state.projectName);
    set({
      statusMessage: `Kit Emotes Twitch/Discord/WhatsApp gerado (${items.map((i) => `${i.size}px`).join(', ')})!`,
    });
    return { ok: true, items };
  },

  exportSpriteSvg: (scale = 8) => {
    const svg = exportSpriteToSvg(editorRuntime.compositedFrameBuffer, scale);
    set({ statusMessage: `SVG Pixel-Perfect gerado (${svg.length} chars)!` });
    return svg;
  },

  exportSpriteCss: (pixelSize = 4) => {
    const css = exportSpriteToCssBoxShadow(editorRuntime.compositedFrameBuffer, pixelSize);
    set({ statusMessage: `CSS box-shadow gerado (${css.length} chars)!` });
    return css;
  },

  exportSpriteCode: (format) => {
    const state = get();
    const code = exportSpriteToCode(editorRuntime.compositedFrameBuffer, format, state.projectName);
    set({ statusMessage: `Código ${format.toUpperCase()} gerado (${code.length} chars)!` });
    return code;
  },

  // --- Pacote Completo v3.6.0 ---
  toggleZenMode: () =>
    set((prev) => ({
      zenMode: !prev.zenMode,
      statusMessage: !prev.zenMode
        ? 'Modo Foco (Tela Zen) ATIVO — pressione F11 ou clique em Sair para restaurar os painéis.'
        : 'Modo Foco desativado — painéis restaurados.',
    })),

  setTileGridOverlaySize: (size) =>
    set({
      tileGridOverlaySize: size,
      statusMessage:
        size === 0
          ? 'Grade de subdivisão de tiles desativada.'
          : `Grade de subdivisão ${size}×${size}px ativada.`,
    }),

  toggleRuleOfThirds: () =>
    set((prev) => ({
      showRuleOfThirds: !prev.showRuleOfThirds,
      statusMessage: !prev.showRuleOfThirds
        ? 'Guia Regra dos Terços ativada.'
        : 'Guia Regra dos Terços ocultada.',
    })),

  setPerspectiveGuideMode: (mode) =>
    set({
      perspectiveGuideMode: mode,
      statusMessage:
        mode === 'none'
          ? 'Guia de perspectiva desativada.'
          : mode === 'one_point'
            ? 'Guia de Perspectiva (1 Ponto de Fuga) ativada.'
            : 'Guia de Perspectiva (2 Pontos de Fuga) ativada.',
    }),

  setColorBlindnessMode: (mode) =>
    set({
      colorBlindnessMode: mode,
      statusMessage:
        mode === 'none'
          ? 'Simulador de daltonismo desativado (cores originais).'
          : `Simulador de daltonismo ativo: ${mode.toUpperCase()}.`,
    }),

  transformCustomBrush: (action) => {
    if (!editorRuntime.customBrushBuffer) return false;
    const next = transformCustomBrushBuffer(editorRuntime.customBrushBuffer, action);
    editorRuntime.customBrushBuffer = next;
    set({
      hasCustomBrush: true,
      customBrushSize: { width: next.width, height: next.height },
      statusMessage: `Carimbo transformado (${action} → ${next.width}×${next.height}px)!`,
    });
    return true;
  },

  saveCurrentCustomBrushToLibrary: (name) => {
    const buf = editorRuntime.customBrushBuffer;
    if (!buf) {
      set({ statusMessage: 'Ative ou capture um carimbo antes de salvar na biblioteca.' });
      return null;
    }
    const stamp: SavedCustomStamp = {
      id: `saved-stamp-${Date.now()}`,
      name: (name?.trim() || `Carimbo ${get().savedCustomStamps.length + 1}`).slice(0, 24),
      width: buf.width,
      height: buf.height,
      rgbaBase64: encodePixelBufferToBase64(buf),
    };
    const next = [stamp, ...get().savedCustomStamps].slice(0, 16);
    persistSavedStampsToStorage(next);
    set({
      savedCustomStamps: next,
      statusMessage: `Carimbo "${stamp.name}" salvo em Meus Carimbos!`,
    });
    return stamp;
  },

  selectSavedCustomStamp: (stampId) => {
    const found = get().savedCustomStamps.find((s) => s.id === stampId);
    if (!found) return false;
    const buf = decodeBase64ToPixelBuffer(found.width, found.height, found.rgbaBase64);
    editorRuntime.customBrushBuffer = buf;
    set({
      activeTool: 'pencil',
      hasCustomBrush: true,
      activeBuiltinStampId: found.id,
      customBrushSize: { width: buf.width, height: buf.height },
      statusMessage: `Carimbo salvo "${found.name}" (${buf.width}×${buf.height}px) ativo!`,
    });
    return true;
  },

  deleteSavedCustomStamp: (stampId) => {
    const next = get().savedCustomStamps.filter((s) => s.id !== stampId);
    persistSavedStampsToStorage(next);
    set({
      savedCustomStamps: next,
      statusMessage: 'Carimbo removido de Meus Carimbos.',
    });
  },

  shearActiveRegion: (shearXPercent, shearYPercent) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return false;
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = shearPixelBufferRegion(
      activeCel.buffer,
      shearXPercent,
      shearYPercent,
      state.selectionRect
    );
    if (!dirty) return false;
    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'ShearRegionCommand',
        label: `Inclinar (${shearXPercent}%, ${shearYPercent}%)`,
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: dirty,
          before: extractSubBuffer(beforeClone, dirty),
          after: extractSubBuffer(activeCel.buffer, dirty),
        },
      })
    );
    syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      isDirty: true,
      lastDirtyRect: dirty,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `Inclinação (${shearXPercent}% X / ${shearYPercent}% Y) aplicada!`,
    }));
    return true;
  },

  squashStretchActiveRegion: (scaleXPercent, scaleYPercent) => {
    const state = get();
    const activeLayer = editorRuntime.currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return false;
    const activeCel = getOrCreateCel(editorRuntime.currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = squashStretchPixelBufferRegion(
      activeCel.buffer,
      scaleXPercent,
      scaleYPercent,
      state.selectionRect
    );
    if (!dirty) return false;
    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createRasterPatchCommand({
        type: 'SquashStretchCommand',
        label: `Squash/Stretch (${scaleXPercent}%×${scaleYPercent}%)`,
        layerId: state.activeLayerId,
        frameId: state.activeFrameId,
        patch: {
          rect: dirty,
          before: extractSubBuffer(beforeClone, dirty),
          after: extractSubBuffer(activeCel.buffer, dirty),
        },
      })
    );
    syncLinkedLayerAcrossFrames(state.activeLayerId, state.activeFrameId);
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      isDirty: true,
      lastDirtyRect: dirty,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `Squash & Stretch (${scaleXPercent}% × ${scaleYPercent}%) aplicado!`,
    }));
    return true;
  },

  generateAmbientVfxLayer: (preset) => {
    const state = get();
    const doc = editorRuntime.currentDocument;
    const beforeSnap = captureDocumentSnapshot(doc, state.activeLayerId, state.activeFrameId);
    const activeCel = getOrCreateCel(doc, state.activeLayerId, state.activeFrameId);
    const fxFrames = generateAmbientVfxFrames(
      doc.width,
      doc.height,
      preset,
      state.primaryColor,
      preset === 'water_wave' ? activeCel.buffer : null,
      6
    );
    if (fxFrames.length === 0) return { ok: false, framesCount: 0 };

    // Garante pelo menos fxFrames.length quadros na timeline
    while (doc.frames.length < fxFrames.length) {
      const prevF = doc.frames[doc.frames.length - 1]!;
      const newFid = `frame-vfx-${Date.now()}-${doc.frames.length}`;
      doc.frames.push({
        id: newFid,
        index: doc.frames.length,
        durationMs: fxFrames[doc.frames.length]?.durationMs ?? 100,
      });
      // Copia conteúdo das camadas existentes para o novo frame
      for (const l of doc.layers) {
        const prevCel = getOrCreateCel(doc, l.id, prevF.id);
        const newCel = getOrCreateCel(doc, l.id, newFid);
        newCel.buffer.data.set(prevCel.buffer.data);
      }
    }

    let targetLayerId = state.activeLayerId;
    if (preset !== 'water_wave') {
      const labelMap = {
        rain: 'VFX Chuva',
        snow: 'VFX Neve',
        magic_dust: 'VFX Poeira Mágica',
      };
      const newLayerId = `layer-vfx-${Date.now()}`;
      doc.layers.unshift({
        id: newLayerId,
        name: labelMap[preset],
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      });
      targetLayerId = newLayerId;
    }

    for (let i = 0; i < doc.frames.length; i++) {
      const frame = doc.frames[i]!;
      const fx = fxFrames[i % fxFrames.length]!;
      const cel = getOrCreateCel(doc, targetLayerId, frame.id);
      cel.buffer.data.set(fx.buffer.data);
    }

    const afterSnap = captureDocumentSnapshot(doc, targetLayerId, state.activeFrameId);
    bumpEditSequence();
    editorRuntime.commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'AmbientVfxCommand',
        label: `VFX Ambiente (${preset})`,
        before: beforeSnap,
        after: afterSnap,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      layers: doc.layers.map((l) => ({ ...l })),
      frames: doc.frames.map((f) => ({ ...f })),
      activeLayerId: targetLayerId,
      timelineVisible: true,
      isDirty: true,
      historyStats: editorRuntime.commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `VFX "${preset}" em loop perfeito (${doc.frames.length} quadros) gerado!`,
    }));
    return { ok: true, framesCount: doc.frames.length };
  },

  exportShowcaseCardPng: async () => {
    const state = get();
    const doc = editorRuntime.currentDocument;
    const frameBuffers = doc.frames.map((f) => {
      const b = createPixelBuffer(doc.width, doc.height);
      compositeFrameLayers(doc, f.id, b);
      return b;
    });
    const res = buildShowcaseCardPng({
      projectName: state.projectName,
      mainBuffer: editorRuntime.compositedFrameBuffer,
      frameBuffers,
    });
    const slug = state.projectName.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'studio_pixel_art';
    const fileName = `${slug}_Showcase_Card.png`;
    try {
      const blob = new Blob([new Uint8Array(res.pngBytes)], { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // JSDOM
    }
    set({
      statusMessage: `Ficha Showcase "${fileName}" gerada (${res.width}×${res.height}px, ${res.pngBytes.byteLength} bytes)!`,
    });
    return { ok: true, pngBytes: res.pngBytes, fileName, width: res.width, height: res.height };
  },

  generateHarmonyPalettePreset: (mode) => {
    const state = get();
    const created = generateHarmonyPalette(state.primaryColor, mode);
    editorRuntime.currentDocument.activePaletteId = created.id;
    set((prev) => ({
      palettes: [...prev.palettes, created],
      activePaletteId: created.id,
      statusMessage: `Paleta "${created.name}" (${created.colors.length} cores) gerada!`,
    }));
    return created;
  },

  mergeUsedColorWithNearest: (targetColor) => {
    const used = analyzeUsedCanvasColors(editorRuntime.compositedFrameBuffer);
    const nearest = findNearestOtherColor(targetColor, used);
    if (!nearest) return 0;
    return get().replaceColorGlobal(targetColor, nearest, 'frame');
  },
});
