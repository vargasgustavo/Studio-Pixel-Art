import { loadSavedLocale } from '../core/i18n/translations';
import { loadSavedStampsFromStorage } from '../core/raster/studioV36Engines';
import { create } from 'zustand';
import { getAppConfig } from '../config/appConfig';
import { DEFAULT_AI_PROVIDER_SETTINGS } from '../core/ai/aiProvider';
import { DEFAULT_ONION_SKIN_CONFIG } from '../core/animation/animationEngine';
import { getOrCreateCel } from '../core/document/spriteDocument';
import { DEFAULT_PALETTES } from '../core/palettes/defaultPalettes';
import { DEFAULT_IMAGE_TO_PIXEL_OPTIONS } from '../core/raster/imageReference';
import {
  DEFAULT_REFERENCE_DRAW_SETTINGS,
  IDLE_REFERENCE_AUTO_DRAW_PROGRESS,
} from '../core/raster/referenceAutoDraw';
import type { PixelBuffer } from '../core/raster/pixelBuffer';
import { checkAvailableRecovery } from '../core/recovery/autosaveRecovery';
import { listGalleryProjects } from '../core/recovery/projectGallery';
import { computeLocalProjectValidation } from '../services/tauriBridge';
import {
  DEFAULT_PALETTE,
  editorRuntime,
  getActiveCelBuffer,
  getCompareBaselineBuffer,
  getCommandHistory,
  getCompositedPixelBuffer,
  getCurrentDocument,
  getOnionSkinCelBuffer,
  getOnionSkinPixelBuffer,
  getOverlayCelBuffer,
  getOverlayPixelBuffer,
  INITIAL_FRAMES,
  INITIAL_LAYERS,
  loadRecentProjectsFromStorage,
} from './editorRuntime';
import { createAssistantsReferenceSlice } from './slices/assistantsReferenceSlice';
import { createDrawingToolsSlice } from './slices/drawingToolsSlice';
import { createLayersTimelineSlice } from './slices/layersTimelineSlice';
import { createProjectPersistenceSlice } from './slices/projectPersistenceSlice';
import type {
  EditorState,
  HelpCategoryId,
  RecentProjectEntry,
  RightDockTab,
} from './slices/types';

export type { EditorState, HelpCategoryId, RecentProjectEntry, RightDockTab };

export {
  getActiveCelBuffer,
  getCompareBaselineBuffer,
  getCommandHistory,
  getCompositedPixelBuffer,
  getCurrentDocument,
  getOnionSkinCelBuffer,
  getOnionSkinPixelBuffer,
  getOverlayCelBuffer,
  getOverlayPixelBuffer,
};

export function getActivePixelBuffer(): PixelBuffer {
  const state = useEditorStore.getState();
  return getOrCreateCel(
    editorRuntime.currentDocument,
    state.activeLayerId,
    state.activeFrameId
  ).buffer;
}

export const useEditorStore = create<EditorState>()((set, get, api) => ({
  projectName: editorRuntime.currentDocument.name,
  currentFilePath: null,
  recentProjects: loadRecentProjectsFromStorage(),
  width: editorRuntime.currentDocument.width,
  height: editorRuntime.currentDocument.height,
  colorMode: editorRuntime.currentDocument.colorMode,
  isDirty: false,
  canvasRevision: 1,
  overlayRevision: 0,
  lastDirtyRect: null,
  statusMessage: 'Workspace inicializada. Paletas e ferramentas avançadas ativas.',

  historyStats: editorRuntime.commandHistory.getStats(),

  workspaceMode: 'draw',
  theme: 'dark',
  locale: loadSavedLocale(),
  rightDockTab: 'palettes',
  rightDockCollapsed: false,
  timelineVisible: false,
  isNewProjectDialogOpen: false,
  isPersistenceModalOpen: false,
  isHelpDialogOpen: false,
  helpCategoryId: 'overview',
  isGuidedTourOpen: false,
  guidedTourStep: 0,
  previewScale: 2,
  previewBackdrop: 'checker',
  previewCrtFilter: false,
  previewDynamicLight: false,
  previewLightX: 0.35,
  previewLightY: 0.3,
  isTilemapEditorOpen: false,
  isHistoryPanelOpen: false,
  isComparingBefore: false,
  leftHandedLayout: false,
  pixelTextValue: 'PIXEL',
  pixelTextFont: '5x7',
  pixelTextOutline: true,
  pixelTextShadow: false,
  livePaletteRemap: false,
  timelineAudioName: null,
  timelineAudioPeaks: [],
  timelineAudioDurationMs: 0,
  sprayDensity: 35,
  activeBuiltinStampId: null,
  builtinStampUseActiveColor: false,
  valueCheckMode: false,
  playbackSpeed: 1,
  onionSkinTintPreset: 'classic',
  retroConsoleProfile: 'none',
  isCommandPaletteOpen: false,
  zenMode: false,
  tileGridOverlaySize: 0,
  showRuleOfThirds: false,
  perspectiveGuideMode: 'none',
  colorBlindnessMode: 'none',
  savedCustomStamps: loadSavedStampsFromStorage(),

  activeTool: 'pencil',
  brushSize: 1,
  pixelPerfect: false,
  brushInkMode: 'normal',
  gradientMode: 'linear',
  gradientDither: true,
  curveBendPercent: 35,
  fillTolerance: 0,
  hasCustomBrush: false,
  customBrushSize: null,
  shapeFilled: false,
  symmetryMode: 'none',
  symmetryAxisX: null,
  symmetryAxisY: null,
  selectionRect: null,
  selectionInverted: false,
  hasSelectionClipboard: false,
  primaryColor: DEFAULT_PALETTE.colors[6] ?? { r: 245, g: 158, b: 11, a: 255 },
  secondaryColor: DEFAULT_PALETTE.colors[0] ?? { r: 18, g: 19, b: 26, a: 255 },
  palettes: DEFAULT_PALETTES.map((p) => ({ ...p, colors: [...p.colors] })),
  activePaletteId: DEFAULT_PALETTE.id,

  interactionStart: null,
  lastStrokePoint: null,
  activePointerButton: 'primary',

  zoom: 1200,
  pan: { x: 0, y: 0 },
  showGrid: true,
  showIsometricGrid: false,
  tilemapMode: false,
  showOnionSkin: false,
  onionSkinConfig: { ...DEFAULT_ONION_SKIN_CONFIG },
  cursorPosition: null,

  layers: editorRuntime.currentDocument.layers.map((l) => ({ ...l })),
  activeLayerId: 'layer-1',

  frames: editorRuntime.currentDocument.frames.map((f) => ({ ...f })),
  activeFrameId: 'frame-1',
  selectedFrameIds: ['frame-1'],
  tags: editorRuntime.currentDocument.tags.map((t) => ({ ...t })),
  activeTagId: null,
  isPlaying: false,
  loopPlayback: true,
  playbackDirection: 'forward',
  pingPongSign: 1,
  hasCelClipboard: false,

  assistantAnalysisReport: null,
  stabilityReport: null,
  hasAssistantProposal: false,
  assistantProposalLabel: null,

  favoriteTemplateIds: ['tpl-rpg-hero-32'],
  lastCompatibilityWarnings: [],

  aiSettings: { ...DEFAULT_AI_PROVIDER_SETTINGS },
  aiCandidates: [],
  acceptedAIHistory: [],

  availableRecovery: checkAvailableRecovery(),
  lastBenchmark: null,
  galleryProjects: listGalleryProjects(),

  referenceImage: {
    hasReference: false,
    name: '',
    originalBuffer: null,
    pixelatedBuffer: null,
    effectiveCropRect: null,
    hasAspectMismatch: false,
    isCropDialogOpen: false,
    displayMode: 'both',
    sourceMode: 'pixelated',
    opacity: 45,
    options: { ...DEFAULT_IMAGE_TO_PIXEL_OPTIONS },
  },
  referenceDrawSettings: { ...DEFAULT_REFERENCE_DRAW_SETTINGS },
  referenceAutoDrawProgress: { ...IDLE_REFERENCE_AUTO_DRAW_PROGRESS },

  appMetadata: {
    productName: getAppConfig().appName,
    version: getAppConfig().version,
    formatExtension: getAppConfig().nativeProjectExtension,
    formatSchemaVersion: getAppConfig().schemaVersion,
    platform: 'windows',
    arch: 'x86_64',
    maxRecommendedDimension: 512,
    maxHardDimension: 2048,
    offlineReady: true,
  },
  validationInfo: computeLocalProjectValidation(
    32,
    32,
    INITIAL_LAYERS.length,
    INITIAL_FRAMES.length
  ),

  ...createProjectPersistenceSlice(set, get, api),
  ...createDrawingToolsSlice(set, get, api),
  ...createLayersTimelineSlice(set, get, api),
  ...createAssistantsReferenceSlice(set, get, api),
}));
