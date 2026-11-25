import { create } from 'zustand';
import { getAppConfig } from '../config/appConfig';
import { computeAutoFitZoomPercent, ZOOM_STEPS } from '../core/geometry/coordinates';
import {
  DEFAULT_AI_PROVIDER_SETTINGS,
  generateAICandidatesSynthesized,
  type AICandidateSprite,
  type AIProviderSettings,
} from '../core/ai/aiProvider';
import {
  checkAvailableRecovery,
  discardAutosaveSnapshot,
  recoverFromAutosaveSnapshot,
  runRasterPerformanceBenchmark,
  writeAutosaveSnapshot,
  type AutosaveSnapshotEntry,
  type PerformanceBenchmarkResult,
} from '../core/recovery/autosaveRecovery';
import {
  computeNextPlaybackStep,
  DEFAULT_ONION_SKIN_CONFIG,
  renderOnionSkinBuffer,
  resolvePlaybackRange,
  type OnionSkinConfig,
  type PlaybackDirection,
} from '../core/animation/animationEngine';
import {
  analyzeAnimationStability,
  ANIMATION_TEMPLATES,
  buildFrameDiffBuffer,
  generateAnimationCycleFrames,
  generateDiscreteInBetweenBuffer,
  type AnimationStabilityReport,
  type AnimationTemplateId,
} from '../core/assistants/animationAssistant';
import {
  analyzePixelArtIssues,
  buildProposedCorrectionsBuffer,
  generateGeometricShadingSuggestion,
  generateParametricSilhouette,
  remapBufferToPaletteRamp,
  type LightDirection,
  type PixelArtAnalysisReport,
  type PixelIssueType,
  type SilhouetteCategory,
  type SilhouettePoseVariant,
} from '../core/assistants/creationAssistant';
import {
  CommandHistory,
  createDocumentSnapshotCommand,
  createRasterPatchCommand,
  type CommandHistoryStats,
} from '../core/commands/commandHistory';
import {
  blendBufferSourceOver,
  captureDocumentSnapshot,
  compositeFrameLayers,
  createSpriteDocument,
  getOrCreateCel,
  resizeSpriteDocument,
  type AnimationTagModel,
  type SpriteDocument,
} from '../core/document/spriteDocument';
import {
  instantiateDocumentFromTemplate,
  PROJECT_TEMPLATE_LIBRARY,
} from '../core/assets/assetLibrary';
import {
  exportAsepriteBinary,
  importAsepriteBinary,
} from '../core/io/asepriteCodec';
import { decodePng, encodePng } from '../core/io/pngCodec';
import { encodeAnimatedGif } from '../core/io/gifCodec';
import {
  generatePngSequence,
  generateSpritesheet,
  type GeneratedSpritesheetBundle,
  type PngSequenceItem,
  type SpritesheetConfig,
} from '../core/io/spritesheetExporter';
import {
  deserializePxForgeProject,
  serializePxForgeProject,
} from '../core/io/pxforgeFormat';
import { DEFAULT_PALETTES, rgbaEquals, rgbaToHex } from '../core/palettes/defaultPalettes';
import {
  exportPaletteToText,
  parsePaletteFromText,
  quantizeBufferToCount,
  replaceColorInBuffer,
} from '../core/palettes/paletteFormats';
import {
  drawBresenhamLine,
  drawEllipse,
  drawRectangle,
  floodFillIterative,
} from '../core/raster/algorithms';
import {
  clearPixelBuffer,
  clonePixelBuffer,
  createPixelBuffer,
  extractSubBuffer,
  getPixel,
  isWithinBounds,
  mergeDirtyRects,
  setPixel,
  stampBrush,
  type DirtyRect,
  type PixelBuffer,
} from '../core/raster/pixelBuffer';
import {
  applyAutoOutline,
  computeSymmetryPoints,
  flipBufferHorizontal,
  flipBufferVertical,
  rotateBuffer90,
  selectBoundsByColor,
  translateBufferRegion,
  type SymmetryMode,
} from '../core/raster/transforms';
import {
  computeAspectLockedCropRect,
  convertImageBufferToPixelArt,
  DEFAULT_IMAGE_TO_PIXEL_OPTIONS,
  extractPaletteFromReferenceBuffer,
  generateSampleRealImage,
  hasAspectRatioMismatch,
  IMAGE_CONVERSION_PRESETS,
  type ImageConversionPresetId,
  type ImageToPixelArtOptions,
  type ReferenceDisplayMode,
  type ReferenceImageSourceMode,
  type ReferenceImageState,
} from '../core/raster/imageReference';
import {
  TOOL_DEFINITIONS,
  type AppMetadata,
  type ColorMode,
  type FrameSummary,
  type LayerSummary,
  type PalettePreset,
  type Point2D,
  type ProjectValidationResult,
  type RGBA,
  type ThemeMode,
  type ToolId,
  type WorkspaceMode,
} from '../core/types';
import {
  computeLocalProjectValidation,
  exportGifNative,
  exportJsonMetadataNative,
  exportPngNative,
  fetchAppMetadata,
  isTauriRuntimeAvailable,
  loadPxForgeProjectNative,
  sanitizeProjectNameLocal,
  savePxForgeProjectNative,
  validateProjectDimensionsNative,
} from '../services/tauriBridge';

export type RightDockTab = 'layers' | 'palettes' | 'assistant';

export type HelpCategoryId =
  | 'overview'
  | 'tools'
  | 'image_conversion'
  | 'grid_zoom'
  | 'layers_palette'
  | 'animation'
  | 'export_files'
  | 'shortcuts';

export interface RecentProjectEntry {
  filePath: string;
  name: string;
  width: number;
  height: number;
  lastOpenedAt: string;
}

const RECENT_PROJECTS_STORAGE_KEY = 'pixelforge.recentProjects.v1';

function loadRecentProjectsFromStorage(): RecentProjectEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RECENT_PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

function saveRecentProjectsToStorage(entries: RecentProjectEntry[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(RECENT_PROJECTS_STORAGE_KEY, JSON.stringify(entries.slice(0, 10)));
  } catch {
    // Ignora falha de localStorage em ambientes restritos
  }
}

const initialLayers: LayerSummary[] = [
  {
    id: 'layer-1',
    name: 'Camada 1',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
  },
];

const initialFrames: FrameSummary[] = [
  { id: 'frame-1', index: 0, durationMs: 100 },
];

const defaultPalette = DEFAULT_PALETTES[0]!;

let currentDocument: SpriteDocument = createSpriteDocument({
  name: 'Novo_Projeto_01',
  width: 32,
  height: 32,
  paletteId: defaultPalette.id,
  initialLayers,
  initialFrames,
});

currentDocument.tags = [];

let compositedFrameBuffer: PixelBuffer = createPixelBuffer(32, 32);
let onionSkinBuffer: PixelBuffer = createPixelBuffer(32, 32);
let overlayPixelBuffer: PixelBuffer = createPixelBuffer(32, 32);
let copiedCelClipboard: PixelBuffer | null = null;
let selectionPixelClipboard: PixelBuffer | null = null;
let assistantPreviewBuffer: PixelBuffer | null = null;
const commandHistory = new CommandHistory({ maxEntries: 100, maxBytes: 64 * 1024 * 1024 });

let strokeBeforeBuffer: PixelBuffer | null = null;
let strokeAccumulatedDirty: DirtyRect | null = null;

getOrCreateCel(currentDocument, 'layer-1', 'frame-1');
compositeFrameLayers(currentDocument, 'frame-1', compositedFrameBuffer);

export function getCurrentDocument(): SpriteDocument {
  return currentDocument;
}

export function getCommandHistory(): CommandHistory {
  return commandHistory;
}

export function getActivePixelBuffer(): PixelBuffer {
  const state = useEditorStore.getState();
  return getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId).buffer;
}

export function getCompositedPixelBuffer(): PixelBuffer {
  return compositedFrameBuffer;
}

export function getOnionSkinPixelBuffer(): PixelBuffer {
  return onionSkinBuffer;
}

export function getOverlayPixelBuffer(): PixelBuffer {
  return overlayPixelBuffer;
}

export function getActiveCelBuffer(): Uint8ClampedArray {
  return compositedFrameBuffer.data;
}

export function getOnionSkinCelBuffer(): Uint8ClampedArray {
  return onionSkinBuffer.data;
}

export function getOverlayCelBuffer(): Uint8ClampedArray {
  return overlayPixelBuffer.data;
}

function recompositeCurrentFrame(frameId: string, onionConfig?: OnionSkinConfig): void {
  if (
    compositedFrameBuffer.width !== currentDocument.width ||
    compositedFrameBuffer.height !== currentDocument.height
  ) {
    compositedFrameBuffer = createPixelBuffer(currentDocument.width, currentDocument.height);
  }
  if (
    onionSkinBuffer.width !== currentDocument.width ||
    onionSkinBuffer.height !== currentDocument.height
  ) {
    onionSkinBuffer = createPixelBuffer(currentDocument.width, currentDocument.height);
  }

  compositeFrameLayers(currentDocument, frameId, compositedFrameBuffer);

  const cfg =
    onionConfig ?? useEditorStore?.getState?.()?.onionSkinConfig ?? DEFAULT_ONION_SKIN_CONFIG;
  renderOnionSkinBuffer(currentDocument, frameId, cfg, onionSkinBuffer);
}

export interface EditorState {
  // Identidade e Projeto
  projectName: string;
  currentFilePath: string | null;
  recentProjects: RecentProjectEntry[];
  width: number;
  height: number;
  colorMode: ColorMode;
  isDirty: boolean;
  canvasRevision: number;
  overlayRevision: number;
  lastDirtyRect: DirtyRect | null;
  statusMessage: string;

  // Histórico (Fase 3)
  historyStats: CommandHistoryStats;

  // Modos e Interface
  workspaceMode: WorkspaceMode;
  theme: ThemeMode;
  rightDockTab: RightDockTab;
  rightDockCollapsed: boolean;
  timelineVisible: boolean;
  isNewProjectDialogOpen: boolean;
  isPersistenceModalOpen: boolean;
  isHelpDialogOpen: boolean;
  helpCategoryId: HelpCategoryId;
  isGuidedTourOpen: boolean;
  guidedTourStep: number;
  previewScale: 1 | 2 | 4;

  // Ferramentas, Seleções, Simetria e Cores (Fase 6)
  activeTool: ToolId;
  brushSize: number;
  shapeFilled: boolean;
  symmetryMode: SymmetryMode;
  selectionRect: DirtyRect | null;
  hasSelectionClipboard: boolean;
  primaryColor: RGBA;
  secondaryColor: RGBA;
  palettes: PalettePreset[];
  activePaletteId: string;

  // Estado de Interação de Desenho
  interactionStart: Point2D | null;
  lastStrokePoint: Point2D | null;
  activePointerButton: 'primary' | 'secondary';

  // Viewport, Navegação e Onion Skin
  zoom: number;
  pan: Point2D;
  showGrid: boolean;
  showOnionSkin: boolean;
  onionSkinConfig: OnionSkinConfig;
  cursorPosition: Point2D | null;

  // Camadas
  layers: LayerSummary[];
  activeLayerId: string;

  // Timeline, Frames, Tags e Playback (Fase 5)
  frames: FrameSummary[];
  activeFrameId: string;
  selectedFrameIds: string[];
  tags: AnimationTagModel[];
  activeTagId: string | null;
  isPlaying: boolean;
  loopPlayback: boolean;
  playbackDirection: PlaybackDirection;
  pingPongSign: 1 | -1;
  hasCelClipboard: boolean;

  // Creation & Animation Assistants v1 (Fases 7 & 8)
  assistantAnalysisReport: PixelArtAnalysisReport | null;
  stabilityReport: AnimationStabilityReport | null;
  hasAssistantProposal: boolean;
  assistantProposalLabel: string | null;

  // Gestão de Assets e Compatibilidade (Fase 10)
  favoriteTemplateIds: string[];
  lastCompatibilityWarnings: string[];

  // Integração Opcional de IA Generativa (Fase 11)
  aiSettings: AIProviderSettings;
  aiCandidates: AICandidateSprite[];
  acceptedAIHistory: { id: string; prompt: string; variantLabel: string; acceptedAt: string }[];

  // Autosave, Recuperação e Qualidade (Fase 12)
  availableRecovery: AutosaveSnapshotEntry | null;
  lastBenchmark: PerformanceBenchmarkResult | null;

  // Conversor Imagem Real -> Pixel Art & Guia de Referência (Do Lado / Por Baixo)
  referenceImage: ReferenceImageState;

  // Metadados Nativos e Validação
  appMetadata: AppMetadata | null;
  validationInfo: ProjectValidationResult;

  // Ações de Projeto e Persistência (Fase 4)
  initializeNativeContext: () => Promise<void>;
  createNewProject: (params: {
    name: string;
    width: number;
    height: number;
    paletteId?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  resizeCanvas: (
    newWidth: number,
    newHeight: number,
    anchor?: 'top-left' | 'center'
  ) => { ok: boolean; error?: string };
  sampleColorAt: (x: number, y: number, button?: 'primary' | 'secondary') => void;
  setNewProjectDialogOpen: (open: boolean) => void;
  setPersistenceModalOpen: (open: boolean) => void;
  setPreviewScale: (scale: 1 | 2 | 4) => void;
  markSaved: () => void;
  saveProject: (filePath?: string) => Promise<{
    ok: boolean;
    filePath?: string;
    serializedJson?: string;
    error?: string;
  }>;
  saveProjectAs: (filePath: string) => Promise<{
    ok: boolean;
    filePath?: string;
    serializedJson?: string;
    error?: string;
  }>;
  openProjectFromContent: (
    rawJson: string,
    filePath?: string
  ) => { ok: boolean; error?: string };
  openProjectFromPath: (filePath: string) => Promise<{ ok: boolean; error?: string }>;
  exportActiveFramePng: (
    scale?: number,
    filePath?: string
  ) => Promise<{ ok: boolean; pngBytes?: Uint8Array; filePath?: string; error?: string }>;
  importPngBytes: (
    pngBytes: Uint8Array,
    mode?: 'layer' | 'document',
    layerOrDocName?: string
  ) => { ok: boolean; error?: string };

  // Ações de Histórico (Fase 3)
  undo: () => boolean;
  redo: () => boolean;
  setHistoryLimits: (options: { maxEntries?: number; maxBytes?: number }) => void;

  // Ações de Workspace e Tema
  setWorkspaceMode: (mode: WorkspaceMode) => void;
  toggleTheme: () => void;
  setRightDockTab: (tab: RightDockTab) => void;
  toggleRightDock: () => void;
  toggleTimeline: () => void;
  openHelpDialog: (category?: HelpCategoryId) => void;
  closeHelpDialog: () => void;
  startGuidedTour: (step?: number) => void;
  setGuidedTourStep: (step: number) => void;
  closeGuidedTour: () => void;

  // Ações de Ferramentas, Paletas e Cores (Fase 6)
  setActiveTool: (tool: ToolId) => void;
  setBrushSize: (size: number) => void;
  setShapeFilled: (filled: boolean) => void;
  setSymmetryMode: (mode: SymmetryMode) => void;
  setPrimaryColor: (color: RGBA) => void;
  setSecondaryColor: (color: RGBA) => void;
  swapColors: () => void;
  setActivePalette: (paletteId: string) => void;
  addColorToActivePalette: (color: RGBA) => void;
  removeColorFromActivePalette: (colorIndex: number) => void;
  importPaletteFromText: (
    rawText: string,
    name?: string
  ) => { ok: boolean; paletteId?: string; error?: string };
  exportActivePaletteToText: (format: 'gpl' | 'pal' | 'hex') => string;
  replaceColorGlobal: (
    fromColor: RGBA,
    toColor: RGBA,
    scope?: 'cel' | 'document'
  ) => number;
  quantizeActiveCelColors: (maxColors: number) => RGBA[];

  // Ações de Seleção e Transformação (Fase 6)
  setSelectionRect: (rect: DirtyRect | null) => void;
  clearSelection: () => void;
  selectByColorAt: (x: number, y: number) => DirtyRect | null;
  copySelection: () => boolean;
  cutSelection: () => boolean;
  pasteSelection: (offsetX?: number, offsetY?: number) => boolean;
  flipActiveTarget: (axis: 'horizontal' | 'vertical') => void;
  rotateActiveTarget90: (direction: 'cw' | 'ccw') => void;
  moveActiveTargetBy: (dx: number, dy: number) => void;
  applyAutoOutlineToActive: (connectivity?: 4 | 8) => void;

  // Ações de Viewport, Canvas e Onion Skin
  setZoom: (zoom: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetViewport: () => void;
  setPan: (pan: Point2D) => void;
  panBy: (dx: number, dy: number) => void;
  toggleGrid: () => void;
  toggleOnionSkin: () => void;
  setOnionSkinConfig: (partial: Partial<OnionSkinConfig>) => void;
  setCursorPosition: (pos: Point2D | null) => void;

  // Pipeline de Interação Raster e Comandos
  beginToolInteraction: (x: number, y: number, button?: 'primary' | 'secondary') => void;
  updateToolInteraction: (x: number, y: number) => void;
  commitToolInteraction: (x?: number, y?: number) => void;
  cancelToolInteraction: () => void;
  paintPixelAt: (x: number, y: number, button?: 'primary' | 'secondary') => void;
  clearActiveCanvas: () => void;

  // Ações de Camadas (incluindo Merge Down na Fase 6)
  selectLayer: (layerId: string) => void;
  addLayer: (name?: string) => void;
  duplicateLayer: (layerId: string) => void;
  removeLayer: (layerId: string) => void;
  mergeLayerDown: (layerId: string) => boolean;
  toggleLayerVisibility: (layerId: string) => void;
  toggleLayerLock: (layerId: string) => void;
  setLayerOpacity: (layerId: string, opacity: number) => void;
  renameLayer: (layerId: string, name: string) => void;
  moveLayerOrder: (layerId: string, direction: 'up' | 'down') => void;

  // Ações de Timeline / Frames / Tags / Cels (Fase 5)
  selectFrame: (frameId: string, extendSelection?: boolean) => void;
  selectCel: (layerId: string, frameId: string) => void;
  addFrame: () => void;
  duplicateFrame: (frameId: string) => void;
  removeFrame: (frameId: string) => void;
  moveFrameOrder: (frameId: string, direction: 'left' | 'right') => void;
  setFrameDuration: (frameId: string, durationMs: number) => void;
  setBatchFrameDuration: (durationMs: number, frameIds?: string[]) => void;
  copyActiveCel: () => boolean;
  pasteToActiveCel: () => boolean;
  addAnimationTag: (params: {
    name: string;
    fromFrameIndex: number;
    toFrameIndex: number;
    direction?: PlaybackDirection;
  }) => void;
  removeAnimationTag: (tagId: string) => void;
  setActiveAnimationTag: (tagId: string | null) => void;
  setPlaybackDirection: (direction: PlaybackDirection) => void;
  togglePlayback: () => void;
  restartPlayback: () => void;
  advancePlaybackTick: () => void;
  toggleLoopPlayback: () => void;
  stepFrame: (direction: 'prev' | 'next') => void;

  // Ações do Creation Assistant v1 (Fase 7)
  runPixelArtDiagnostics: () => PixelArtAnalysisReport;
  previewSilhouetteTemplate: (params: {
    category: SilhouetteCategory;
    widthRatio?: number;
    heightRatio?: number;
    poseVariant?: SilhouettePoseVariant;
    colorRegions?: boolean;
  }) => void;
  previewAutoFixIssues: (selectedTypes?: PixelIssueType[]) => number;
  previewShadingSuggestion: (direction?: LightDirection, intensity?: number) => number;
  previewPaletteAlternative: (targetPaletteId: string) => void;
  acceptAssistantProposal: () => boolean;
  rejectAssistantProposal: () => void;

  // Ações do Animation Assistant v1 (Fase 8)
  applyAnimationTemplate: (
    templateId: AnimationTemplateId,
    amplitude?: number
  ) => { ok: boolean; framesGenerated?: number; error?: string };
  insertDiscreteInBetweenFrame: () => { ok: boolean; newFrameId?: string; error?: string };
  runAnimationStabilityAnalysis: () => AnimationStabilityReport;
  stabilizeFramesGroundLine: () => number;
  previewFrameDiffWithPrevious: () => number;

  // Ações de Exportação para Jogos (Fase 9)
  exportAnimatedGif: (
    filePath?: string
  ) => Promise<{ ok: boolean; gifBytes?: Uint8Array; filePath?: string; error?: string }>;
  exportSpritesheetBundle: (
    config: SpritesheetConfig,
    baseFilePath?: string
  ) => Promise<{
    ok: boolean;
    bundle?: GeneratedSpritesheetBundle;
    pngPath?: string;
    jsonPath?: string;
    error?: string;
  }>;
  exportPngSequenceFiles: (
    scale?: number
  ) => Promise<{ ok: boolean; items?: PngSequenceItem[]; error?: string }>;

  // Ações de Gestão de Assets e Compatibilidade Aseprite (Fase 10)
  toggleFavoriteTemplate: (templateId: string) => void;
  createProjectFromTemplate: (
    templateId: string,
    customName?: string
  ) => { ok: boolean; error?: string };
  importPngBatch: (
    items: { name: string; bytes: Uint8Array }[],
    mode?: 'frames' | 'layers'
  ) => { ok: boolean; importedCount: number; error?: string };
  importAsepriteFile: (
    bytes: Uint8Array,
    fileName?: string
  ) => {
    ok: boolean;
    warnings: string[];
    unsupportedFeatures: string[];
    error?: string;
  };
  exportAsepriteFile: () => {
    ok: boolean;
    bytes?: Uint8Array;
    fileName?: string;
    error?: string;
  };

  // Ações de IA Generativa Opcional (Fase 11)
  configureAIProvider: (partial: Partial<AIProviderSettings>) => void;
  generateAICandidatesFromPrompt: (
    prompt: string,
    maxColors?: number
  ) => { ok: boolean; count: number; error?: string };
  previewAICandidate: (candidateId: string) => boolean;
  acceptAICandidate: (candidateId: string, asNewLayer?: boolean) => boolean;
  clearAICandidates: () => void;

  // Ações de Autosave, Recuperação e Benchmarks (Fase 12)
  triggerAutosaveSnapshot: () => AutosaveSnapshotEntry;
  recoverFromAutosave: () => { ok: boolean; error?: string };
  discardAutosave: () => void;
  runPerformanceBenchmark: () => PerformanceBenchmarkResult;

  // Ações do Conversor Imagem Real -> Pixel Art & Guia de Referência
  loadReferenceImageBuffer: (
    buffer: PixelBuffer,
    name?: string,
    displayMode?: ReferenceDisplayMode,
    openCropperOnMismatch?: boolean
  ) => void;
  loadSampleReferenceImage: (
    preset: 'portrait' | 'landscape' | 'crystal',
    displayMode?: ReferenceDisplayMode
  ) => void;
  updateReferenceImageOptions: (partial: Partial<ImageToPixelArtOptions>) => void;
  applyReferenceConversionPreset: (presetId: ImageConversionPresetId) => void;
  extractReferencePaletteToStudio: () => PalettePreset | null;
  setReferenceCropDialogOpen: (open: boolean) => void;
  resetReferenceCrop: () => void;
  setReferenceDisplayMode: (mode: ReferenceDisplayMode) => void;
  setReferenceSourceMode: (mode: ReferenceImageSourceMode) => void;
  setReferenceOpacity: (opacity: number) => void;
  applyReferenceAsEditableLayer: () => boolean;
  clearReferenceImage: () => void;
}

function resolveTargetColor(
  state: Pick<EditorState, 'activeTool' | 'primaryColor' | 'secondaryColor'>,
  button: 'primary' | 'secondary'
): RGBA {
  if (state.activeTool === 'eraser') {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  return button === 'secondary' ? state.secondaryColor : state.primaryColor;
}

function drawShapeOnBuffer(
  buffer: PixelBuffer,
  tool: ToolId,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: RGBA,
  filled: boolean,
  brushSize: number
): DirtyRect | null {
  if (tool === 'line') {
    return drawBresenhamLine(buffer, x0, y0, x1, y1, color, brushSize);
  }
  if (tool === 'rectangle') {
    return drawRectangle(buffer, x0, y0, x1, y1, color, filled, brushSize);
  }
  if (tool === 'ellipse') {
    return drawEllipse(buffer, x0, y0, x1, y1, color, filled, brushSize);
  }
  return null;
}

function paintSymmetricalPoint(
  buffer: PixelBuffer,
  x: number,
  y: number,
  brushSize: number,
  color: RGBA,
  symmetryMode: SymmetryMode
): DirtyRect | null {
  const pts = computeSymmetryPoints(x, y, buffer.width, buffer.height, symmetryMode);
  let dirty: DirtyRect | null = null;
  for (const pt of pts) {
    const r =
      brushSize <= 1
        ? setPixel(buffer, pt.x, pt.y, color)
        : stampBrush(buffer, pt.x, pt.y, brushSize, color);
    dirty = mergeDirtyRects(dirty, r);
  }
  return dirty;
}

function paintSymmetricalSegment(
  buffer: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  brushSize: number,
  color: RGBA,
  symmetryMode: SymmetryMode
): DirtyRect | null {
  const startPts = computeSymmetryPoints(x0, y0, buffer.width, buffer.height, symmetryMode);
  const endPts = computeSymmetryPoints(x1, y1, buffer.width, buffer.height, symmetryMode);
  const count = Math.min(startPts.length, endPts.length);

  let dirty: DirtyRect | null = null;
  for (let i = 0; i < count; i++) {
    const s = startPts[i]!;
    const e = endPts[i]!;
    const r = drawBresenhamLine(buffer, s.x, s.y, e.x, e.y, color, brushSize);
    dirty = mergeDirtyRects(dirty, r);
  }
  return dirty;
}

function pushRecentProject(
  existing: RecentProjectEntry[],
  entry: RecentProjectEntry
): RecentProjectEntry[] {
  const filtered = existing.filter((e) => e.filePath !== entry.filePath);
  const updated = [entry, ...filtered].slice(0, 10);
  saveRecentProjectsToStorage(updated);
  return updated;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  projectName: currentDocument.name,
  currentFilePath: null,
  recentProjects: loadRecentProjectsFromStorage(),
  width: currentDocument.width,
  height: currentDocument.height,
  colorMode: currentDocument.colorMode,
  isDirty: false,
  canvasRevision: 1,
  overlayRevision: 0,
  lastDirtyRect: null,
  statusMessage: 'Workspace inicializada. Paletas e ferramentas avançadas ativas.',

  historyStats: commandHistory.getStats(),

  workspaceMode: 'draw',
  theme: 'dark',
  rightDockTab: 'layers',
  rightDockCollapsed: false,
  timelineVisible: true,
  isNewProjectDialogOpen: false,
  isPersistenceModalOpen: false,
  isHelpDialogOpen: false,
  helpCategoryId: 'overview',
  isGuidedTourOpen: false,
  guidedTourStep: 0,
  previewScale: 2,

  activeTool: 'pencil',
  brushSize: 1,
  shapeFilled: false,
  symmetryMode: 'none',
  selectionRect: null,
  hasSelectionClipboard: false,
  primaryColor: defaultPalette.colors[6] ?? { r: 245, g: 158, b: 11, a: 255 },
  secondaryColor: defaultPalette.colors[0] ?? { r: 18, g: 19, b: 26, a: 255 },
  palettes: DEFAULT_PALETTES.map((p) => ({ ...p, colors: [...p.colors] })),
  activePaletteId: defaultPalette.id,

  interactionStart: null,
  lastStrokePoint: null,
  activePointerButton: 'primary',

  zoom: 1200,
  pan: { x: 0, y: 0 },
  showGrid: true,
  showOnionSkin: false,
  onionSkinConfig: { ...DEFAULT_ONION_SKIN_CONFIG },
  cursorPosition: null,

  layers: currentDocument.layers.map((l) => ({ ...l })),
  activeLayerId: 'layer-1',

  frames: currentDocument.frames.map((f) => ({ ...f })),
  activeFrameId: 'frame-1',
  selectedFrameIds: ['frame-1'],
  tags: currentDocument.tags.map((t) => ({ ...t })),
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
    initialLayers.length,
    initialFrames.length
  ),

  initializeNativeContext: async () => {
    if (!isTauriRuntimeAvailable()) return;
    const metadata = await fetchAppMetadata();
    const state = get();
    const validation = await validateProjectDimensionsNative(
      state.width,
      state.height,
      state.layers.length,
      state.frames.length
    );
    set({
      appMetadata: metadata,
      validationInfo: validation,
    });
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
    const baseLayerId = `layer-${Date.now()}`;
    const baseFrameId = `frame-${Date.now()}`;

    currentDocument = createSpriteDocument({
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

    compositedFrameBuffer = createPixelBuffer(width, height);
    onionSkinBuffer = createPixelBuffer(width, height);
    overlayPixelBuffer = createPixelBuffer(width, height);
    strokeBeforeBuffer = null;
    strokeAccumulatedDirty = null;
    assistantPreviewBuffer = null;
    copiedCelClipboard = null;
    selectionPixelClipboard = null;
    commandHistory.clear();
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
      historyStats: commandHistory.getStats(),
      interactionStart: null,
      lastStrokePoint: null,
      activePaletteId: chosenPaletteId,
      layers: currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: baseLayerId,
      frames: currentDocument.frames.map((f) => ({ ...f })),
      activeFrameId: baseFrameId,
      selectedFrameIds: [baseFrameId],
      tags: currentDocument.tags.map((t) => ({ ...t })),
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
      currentDocument.layers.length,
      currentDocument.frames.length
    );
    if (!validation.valid) {
      set({ statusMessage: `Dimensões inválidas: ${validation.message}` });
      return { ok: false, error: validation.message };
    }

    if (targetW === currentDocument.width && targetH === currentDocument.height) {
      return { ok: true };
    }

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    resizeSpriteDocument(currentDocument, targetW, targetH, anchor);

    const after = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'ResizeCanvasCommand',
        label: `Redimensionar Canvas (${before.width}×${before.height} → ${targetW}×${targetH})`,
        before,
        after,
      })
    );

    compositedFrameBuffer = createPixelBuffer(targetW, targetH);
    onionSkinBuffer = createPixelBuffer(targetW, targetH);
    overlayPixelBuffer = createPixelBuffer(targetW, targetH);
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    const autoZoom = computeAutoFitZoomPercent(targetW, targetH);

    set((prev) => ({
      width: targetW,
      height: targetH,
      zoom: autoZoom,
      pan: { x: 0, y: 0 },
      selectionRect: null,
      isDirty: true,
      historyStats: commandHistory.getStats(),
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

  sampleColorAt: (x, y, button = 'primary') => {
    const state = get();
    const px = Math.floor(x);
    const py = Math.floor(y);
    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    if (!isWithinBounds(activeCel.buffer, px, py)) return;

    let sampled = getPixel(activeCel.buffer, px, py);
    if (sampled.a === 0) {
      sampled = getPixel(compositedFrameBuffer, px, py);
    }
    if (sampled.a > 0) {
      const hex = rgbaToHex(sampled);
      if (button === 'secondary') {
        set({
          secondaryColor: sampled,
          statusMessage: `Cor secundária capturada em (${px}, ${py}): ${hex} — rgba(${sampled.r}, ${sampled.g}, ${sampled.b}, ${sampled.a})`,
        });
      } else {
        set({
          primaryColor: sampled,
          statusMessage: `Cor primária capturada em (${px}, ${py}): ${hex} — rgba(${sampled.r}, ${sampled.g}, ${sampled.b}, ${sampled.a})`,
        });
      }
    }
  },

  setNewProjectDialogOpen: (open) => set({ isNewProjectDialogOpen: open }),
  setPersistenceModalOpen: (open) => set({ isPersistenceModalOpen: open }),
  setPreviewScale: (scale) => set({ previewScale: scale }),

  markSaved: () => {
    void get().saveProject();
  },

  saveProject: async (explicitPath) => {
    const state = get();
    const targetPath =
      explicitPath?.trim() || state.currentFilePath || `${state.projectName}.pxforge`;

    try {
      currentDocument.name = state.projectName;
      const serializedJson = serializePxForgeProject(currentDocument, state.palettes);
      const receipt = await savePxForgeProjectNative(targetPath, serializedJson);

      const entry: RecentProjectEntry = {
        filePath: receipt.filePath,
        name: currentDocument.name,
        width: currentDocument.width,
        height: currentDocument.height,
        lastOpenedAt: new Date().toISOString(),
      };

      set((prev) => ({
        currentFilePath: receipt.filePath,
        recentProjects: pushRecentProject(prev.recentProjects, entry),
        isDirty: false,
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
      const { document: loadedDoc, palettes: loadedPalettes } =
        deserializePxForgeProject(rawJson);

      currentDocument = loadedDoc;
      compositedFrameBuffer = createPixelBuffer(loadedDoc.width, loadedDoc.height);
      onionSkinBuffer = createPixelBuffer(loadedDoc.width, loadedDoc.height);
      overlayPixelBuffer = createPixelBuffer(loadedDoc.width, loadedDoc.height);
      strokeBeforeBuffer = null;
      strokeAccumulatedDirty = null;
      commandHistory.clear();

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

      set((prev) => ({
        projectName: loadedDoc.name,
        currentFilePath: resolvedPath,
        recentProjects: pushRecentProject(prev.recentProjects, entry),
        width: loadedDoc.width,
        height: loadedDoc.height,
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
        isDirty: false,
        isPlaying: false,
        pingPongSign: 1,
        isPersistenceModalOpen: false,
        historyStats: commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        overlayRevision: prev.overlayRevision + 1,
        validationInfo: computeLocalProjectValidation(
          loadedDoc.width,
          loadedDoc.height,
          loadedDoc.layers.length,
          loadedDoc.frames.length
        ),
        statusMessage: `Projeto "${loadedDoc.name}" carregado com sucesso (${loadedDoc.layers.length} camadas, ${loadedDoc.frames.length} frames).`,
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

  exportActiveFramePng: async (scale = 1, filePath) => {
    const state = get();
    try {
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      const pngBytes = encodePng(compositedFrameBuffer, scale);
      const targetPath =
        filePath?.trim() || `${state.projectName}_frame_${state.activeFrameId}.png`;
      const receipt = await exportPngNative(targetPath, pngBytes);
      set({
        statusMessage: `PNG exportado com sucesso: "${receipt.filePath}" (${receipt.bytesWritten} bytes, escala ${scale}x).`,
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
        const layerId = `layer-${Date.now()}`;
        const frameId = `frame-${Date.now()}`;

        currentDocument = createSpriteDocument({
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

        const cel = getOrCreateCel(currentDocument, layerId, frameId);
        cel.buffer.data.set(decodedBuffer.data);

        compositedFrameBuffer = createPixelBuffer(decodedBuffer.width, decodedBuffer.height);
        onionSkinBuffer = createPixelBuffer(decodedBuffer.width, decodedBuffer.height);
        overlayPixelBuffer = createPixelBuffer(decodedBuffer.width, decodedBuffer.height);
        commandHistory.clear();
        recompositeCurrentFrame(frameId, state.onionSkinConfig);

        set((prev) => ({
          projectName: docName,
          currentFilePath: null,
          width: decodedBuffer.width,
          height: decodedBuffer.height,
          layers: currentDocument.layers.map((l) => ({ ...l })),
          activeLayerId: layerId,
          frames: currentDocument.frames.map((f) => ({ ...f })),
          activeFrameId: frameId,
          selectedFrameIds: [frameId],
          tags: currentDocument.tags.map((t) => ({ ...t })),
          activeTagId: null,
          selectionRect: null,
          isDirty: true,
          historyStats: commandHistory.getStats(),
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
        currentDocument,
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

      currentDocument.layers = [newLayer, ...currentDocument.layers];
      for (const frame of currentDocument.frames) {
        getOrCreateCel(currentDocument, newLayerId, frame.id);
      }

      const targetCel = getOrCreateCel(currentDocument, newLayerId, state.activeFrameId);
      const copyW = Math.min(currentDocument.width, decodedBuffer.width);
      const copyH = Math.min(currentDocument.height, decodedBuffer.height);

      for (let y = 0; y < copyH; y++) {
        for (let x = 0; x < copyW; x++) {
          setPixel(targetCel.buffer, x, y, getPixel(decodedBuffer, x, y));
        }
      }

      const after = captureDocumentSnapshot(currentDocument, newLayerId, state.activeFrameId);
      commandHistory.push(
        createDocumentSnapshotCommand({
          type: 'ImportPngLayerCommand',
          label: `Importar PNG "${newLayerName}"`,
          before,
          after,
        })
      );

      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

      set((prev) => ({
        layers: currentDocument.layers.map((l) => ({ ...l })),
        activeLayerId: newLayerId,
        isDirty: true,
        historyStats: commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        validationInfo: computeLocalProjectValidation(
          prev.width,
          prev.height,
          currentDocument.layers.length,
          currentDocument.frames.length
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
    const state = get();
    const outcome = commandHistory.undo(currentDocument);
    if (!outcome) {
      set({ statusMessage: 'Nada para desfazer.' });
      return false;
    }

    const nextLayerId =
      outcome.result && outcome.result.activeLayerId
        ? outcome.result.activeLayerId
        : state.activeLayerId;
    const nextFrameId =
      outcome.result && outcome.result.activeFrameId
        ? outcome.result.activeFrameId
        : state.activeFrameId;

    const validLayerId = currentDocument.layers.some((l) => l.id === nextLayerId)
      ? nextLayerId
      : (currentDocument.layers[0]?.id ?? '');
    const validFrameId = currentDocument.frames.some((f) => f.id === nextFrameId)
      ? nextFrameId
      : (currentDocument.frames[0]?.id ?? '');

    if (
      overlayPixelBuffer.width !== currentDocument.width ||
      overlayPixelBuffer.height !== currentDocument.height
    ) {
      overlayPixelBuffer = createPixelBuffer(currentDocument.width, currentDocument.height);
    }
    recompositeCurrentFrame(validFrameId, state.onionSkinConfig);
    const stats = commandHistory.getStats();

    set((prev) => ({
      width: currentDocument.width,
      height: currentDocument.height,
      layers: currentDocument.layers.map((l) => ({ ...l })),
      frames: currentDocument.frames.map((f) => ({ ...f })),
      tags: currentDocument.tags.map((t) => ({ ...t })),
      activeLayerId: validLayerId,
      activeFrameId: validFrameId,
      selectedFrameIds: [validFrameId],
      historyStats: stats,
      isDirty: stats.canUndo,
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Desfeito: ${outcome.command.label}`,
    }));
    return true;
  },

  redo: () => {
    const state = get();
    const outcome = commandHistory.redo(currentDocument);
    if (!outcome) {
      set({ statusMessage: 'Nada para refazer.' });
      return false;
    }

    const nextLayerId =
      outcome.result && outcome.result.activeLayerId
        ? outcome.result.activeLayerId
        : state.activeLayerId;
    const nextFrameId =
      outcome.result && outcome.result.activeFrameId
        ? outcome.result.activeFrameId
        : state.activeFrameId;

    const validLayerId = currentDocument.layers.some((l) => l.id === nextLayerId)
      ? nextLayerId
      : (currentDocument.layers[0]?.id ?? '');
    const validFrameId = currentDocument.frames.some((f) => f.id === nextFrameId)
      ? nextFrameId
      : (currentDocument.frames[0]?.id ?? '');

    if (
      overlayPixelBuffer.width !== currentDocument.width ||
      overlayPixelBuffer.height !== currentDocument.height
    ) {
      overlayPixelBuffer = createPixelBuffer(currentDocument.width, currentDocument.height);
    }
    recompositeCurrentFrame(validFrameId, state.onionSkinConfig);
    const stats = commandHistory.getStats();

    set((prev) => ({
      width: currentDocument.width,
      height: currentDocument.height,
      layers: currentDocument.layers.map((l) => ({ ...l })),
      frames: currentDocument.frames.map((f) => ({ ...f })),
      tags: currentDocument.tags.map((t) => ({ ...t })),
      activeLayerId: validLayerId,
      activeFrameId: validFrameId,
      selectedFrameIds: [validFrameId],
      historyStats: stats,
      isDirty: true,
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Refeito: ${outcome.command.label}`,
    }));
    return true;
  },

  setHistoryLimits: (options) => {
    commandHistory.setLimits(options);
    set({
      historyStats: commandHistory.getStats(),
    });
  },

  setWorkspaceMode: (mode) =>
    set((state) => ({
      workspaceMode: mode,
      rightDockTab: mode === 'assist' ? 'assistant' : state.rightDockTab,
      timelineVisible: mode === 'animate' ? true : state.timelineVisible,
      statusMessage:
        mode === 'draw'
          ? 'Modo Desenho (Draw Mode) ativo.'
          : mode === 'animate'
            ? 'Modo Animação (Animate Mode) ativo — foco na Timeline.'
            : 'Modo Assistente (Assist Mode) ativo — análise determinística offline.',
    })),

  toggleTheme: () =>
    set((state) => {
      const nextTheme: ThemeMode = state.theme === 'dark' ? 'light' : 'dark';
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', nextTheme);
      }
      return {
        theme: nextTheme,
        statusMessage: `Tema visual alterado para ${nextTheme === 'dark' ? 'Escuro' : 'Claro'}.`,
      };
    }),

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
    clearPixelBuffer(overlayPixelBuffer);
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

  setPrimaryColor: (color) =>
    set({
      primaryColor: color,
      statusMessage: `Cor Primária selecionada: ${rgbaToHex(color)}`,
    }),
  setSecondaryColor: (color) =>
    set({
      secondaryColor: color,
      statusMessage: `Cor Secundária selecionada: ${rgbaToHex(color)}`,
    }),

  swapColors: () =>
    set((state) => ({
      primaryColor: state.secondaryColor,
      secondaryColor: state.primaryColor,
      statusMessage: 'Cores primária e secundária invertidas (X).',
    })),

  setActivePalette: (paletteId) =>
    set((state) => {
      const found = state.palettes.find((p) => p.id === paletteId);
      if (!found) return state;
      currentDocument.activePaletteId = found.id;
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
      currentDocument.activePaletteId = imported.id;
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

    if (scope === 'document') {
      const before = captureDocumentSnapshot(
        currentDocument,
        state.activeLayerId,
        state.activeFrameId
      );
      let celsChanged = 0;
      for (const cel of Object.values(currentDocument.cels)) {
        const dirty = replaceColorInBuffer(cel.buffer, fromColor, toColor);
        if (dirty) celsChanged++;
      }
      if (celsChanged > 0) {
        const after = captureDocumentSnapshot(
          currentDocument,
          state.activeLayerId,
          state.activeFrameId
        );
        commandHistory.push(
          createDocumentSnapshotCommand({
            type: 'GlobalReplaceColorCommand',
            label: 'Substituir Cor no Documento',
            before,
            after,
          })
        );
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
        set((prev) => ({
          isDirty: true,
          historyStats: commandHistory.getStats(),
          canvasRevision: prev.canvasRevision + 1,
          statusMessage: `Cor substituída em ${celsChanged} cel(s) do documento.`,
        }));
      }
      return celsChanged;
    }

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = replaceColorInBuffer(activeCel.buffer, fromColor, toColor);
    if (!dirty) return 0;

    commandHistory.push(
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
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: 'Cor substituída na célula ativa.',
    }));
    return 1;
  },

  quantizeActiveCelColors: (maxColors) => {
    const state = get();
    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const { dirty, resultingPalette } = quantizeBufferToCount(activeCel.buffer, maxColors);

    if (dirty) {
      commandHistory.push(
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
        historyStats: commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: `Cores do Cel reduzidas para ${resultingPalette.length} cores.`,
      }));
    }
    return resultingPalette;
  },

  setSelectionRect: (rect) =>
    set({
      selectionRect: rect,
      statusMessage: rect
        ? `Seleção ativa: (${rect.x},${rect.y}) ${rect.width}×${rect.height}px.`
        : 'Seleção limpa.',
    }),

  clearSelection: () =>
    set({
      selectionRect: null,
      statusMessage: 'Seleção desfeita.',
    }),

  selectByColorAt: (x, y) => {
    const state = get();
    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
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
    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const targetRect = state.selectionRect ?? {
      x: 0,
      y: 0,
      width: currentDocument.width,
      height: currentDocument.height,
    };
    const subBytes = extractSubBuffer(activeCel.buffer, targetRect);
    if (subBytes.length === 0) return false;

    selectionPixelClipboard = createPixelBuffer(targetRect.width, targetRect.height, subBytes);
    set({
      hasSelectionClipboard: true,
      statusMessage: `Seleção (${targetRect.width}×${targetRect.height}) copiada.`,
    });
    return true;
  },

  cutSelection: () => {
    const state = get();
    if (!get().copySelection()) return false;

    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return false;

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const targetRect = state.selectionRect ?? {
      x: 0,
      y: 0,
      width: currentDocument.width,
      height: currentDocument.height,
    };

    const beforeClone = clonePixelBuffer(activeCel.buffer);
    for (let y = targetRect.y; y < targetRect.y + targetRect.height; y++) {
      for (let x = targetRect.x; x < targetRect.x + targetRect.width; x++) {
        setPixel(activeCel.buffer, x, y, { r: 0, g: 0, b: 0, a: 0 });
      }
    }

    commandHistory.push(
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
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: 'Seleção recortada.',
    }));
    return true;
  },

  pasteSelection: (offsetX, offsetY) => {
    const state = get();
    if (!selectionPixelClipboard) return false;

    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return false;

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const dstX = typeof offsetX === 'number' ? Math.floor(offsetX) : (state.selectionRect?.x ?? 0);
    const dstY = typeof offsetY === 'number' ? Math.floor(offsetY) : (state.selectionRect?.y ?? 0);

    const beforeClone = clonePixelBuffer(activeCel.buffer);
    let dirty: DirtyRect | null = null;

    for (let ry = 0; ry < selectionPixelClipboard.height; ry++) {
      for (let rx = 0; rx < selectionPixelClipboard.width; rx++) {
        const px = getPixel(selectionPixelClipboard, rx, ry);
        if (px.a === 0) continue;
        const r = setPixel(activeCel.buffer, dstX + rx, dstY + ry, px);
        dirty = mergeDirtyRects(dirty, r);
      }
    }

    if (dirty) {
      commandHistory.push(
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
        historyStats: commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: `Seleção colada em (${dstX}, ${dstY}).`,
      }));
    }
    return true;
  },

  flipActiveTarget: (axis) => {
    const state = get();
    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return;

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty =
      axis === 'horizontal'
        ? flipBufferHorizontal(activeCel.buffer, state.selectionRect)
        : flipBufferVertical(activeCel.buffer, state.selectionRect);

    if (dirty) {
      commandHistory.push(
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
        historyStats: commandHistory.getStats(),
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
    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return;

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = rotateBuffer90(activeCel.buffer, direction, state.selectionRect);

    if (dirty) {
      commandHistory.push(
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
        historyStats: commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: `Rotação de 90° (${direction.toUpperCase()}) aplicada.`,
      }));
    }
  },

  moveActiveTargetBy: (dx, dy) => {
    const state = get();
    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return;

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = translateBufferRegion(activeCel.buffer, dx, dy, state.selectionRect);

    if (dirty) {
      commandHistory.push(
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
              x: Math.max(0, Math.min(prev.width - 1, prev.selectionRect.x + Math.round(dx))),
              y: Math.max(0, Math.min(prev.height - 1, prev.selectionRect.y + Math.round(dy))),
            }
          : null,
        historyStats: commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        statusMessage: `Conteúdo movido por (${dx}, ${dy})px.`,
      }));
    }
  },

  applyAutoOutlineToActive: (connectivity = 4) => {
    const state = get();
    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) return;

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = applyAutoOutline(
      activeCel.buffer,
      state.primaryColor,
      connectivity,
      state.selectionRect
    );

    if (dirty) {
      commandHistory.push(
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
        historyStats: commandHistory.getStats(),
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

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    if (!isWithinBounds(activeCel.buffer, px, py)) return;

    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked || !activeLayer.visible) {
      set({
        statusMessage:
          activeLayer && !activeLayer.visible
            ? `Ação bloqueada: a camada "${activeLayer.name}" está oculta (clique no ícone de olho para exibir).`
            : `Ação bloqueada: a camada "${activeLayer?.name ?? 'ativa'}" está bloqueada (clique no cadeado para desbloquear).`,
      });
      return;
    }

    if (state.activeTool === 'select_rect' || state.activeTool === 'move') {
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

    if (state.activeTool === 'eyedropper') {
      let sampled = getPixel(activeCel.buffer, px, py);
      if (sampled.a === 0) {
        sampled = getPixel(compositedFrameBuffer, px, py);
      }
      if (sampled.a > 0) {
        if (button === 'secondary') {
          set({
            secondaryColor: sampled,
            statusMessage: `Cor secundária capturada em (${px}, ${py}): rgba(${sampled.r}, ${sampled.g}, ${sampled.b}, ${sampled.a})`,
          });
        } else {
          set({
            primaryColor: sampled,
            statusMessage: `Cor capturada em (${px}, ${py}): rgba(${sampled.r}, ${sampled.g}, ${sampled.b}, ${sampled.a})`,
          });
        }
      }
      return;
    }

    const targetColor = resolveTargetColor(state, button);

    if (state.activeTool === 'fill') {
      const beforeClone = clonePixelBuffer(activeCel.buffer);
      const dirty = floodFillIterative(activeCel.buffer, px, py, targetColor);
      if (dirty) {
        const beforePatch = extractSubBuffer(beforeClone, dirty);
        const afterPatch = extractSubBuffer(activeCel.buffer, dirty);
        commandHistory.push(
          createRasterPatchCommand({
            type: 'FillCommand',
            label: `Preenchimento (${dirty.width}×${dirty.height})`,
            layerId: state.activeLayerId,
            frameId: state.activeFrameId,
            patch: { rect: dirty, before: beforePatch, after: afterPatch },
          })
        );
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
        set((prev) => ({
          isDirty: true,
          lastDirtyRect: dirty,
          historyStats: commandHistory.getStats(),
          canvasRevision: prev.canvasRevision + 1,
          statusMessage: `Preenchimento concluído na região (${dirty.x},${dirty.y}) [${dirty.width}×${dirty.height}].`,
        }));
      }
      return;
    }

    if (state.activeTool === 'pencil' || state.activeTool === 'eraser') {
      strokeBeforeBuffer = clonePixelBuffer(activeCel.buffer);
      const dirty = paintSymmetricalPoint(
        activeCel.buffer,
        px,
        py,
        state.brushSize,
        targetColor,
        state.symmetryMode
      );

      strokeAccumulatedDirty = dirty;
      if (dirty) {
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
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

    if (
      state.activeTool === 'line' ||
      state.activeTool === 'rectangle' ||
      state.activeTool === 'ellipse'
    ) {
      clearPixelBuffer(overlayPixelBuffer);
      drawShapeOnBuffer(
        overlayPixelBuffer,
        state.activeTool,
        px,
        py,
        px,
        py,
        targetColor,
        state.shapeFilled,
        state.brushSize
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

    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked || !activeLayer.visible) return;

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const targetColor = resolveTargetColor(state, state.activePointerButton);

    if (state.activeTool === 'pencil' || state.activeTool === 'eraser') {
      const fromPt = state.lastStrokePoint ?? state.interactionStart;
      const dirty = paintSymmetricalSegment(
        activeCel.buffer,
        fromPt.x,
        fromPt.y,
        px,
        py,
        state.brushSize,
        targetColor,
        state.symmetryMode
      );

      strokeAccumulatedDirty = mergeDirtyRects(strokeAccumulatedDirty, dirty);
      if (dirty) {
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      }

      set((prev) => ({
        lastStrokePoint: { x: px, y: py },
        lastDirtyRect: mergeDirtyRects(prev.lastDirtyRect, dirty),
        isDirty: dirty ? true : prev.isDirty,
        canvasRevision: dirty ? prev.canvasRevision + 1 : prev.canvasRevision,
      }));
      return;
    }

    if (
      state.activeTool === 'line' ||
      state.activeTool === 'rectangle' ||
      state.activeTool === 'ellipse'
    ) {
      clearPixelBuffer(overlayPixelBuffer);
      drawShapeOnBuffer(
        overlayPixelBuffer,
        state.activeTool,
        state.interactionStart.x,
        state.interactionStart.y,
        px,
        py,
        targetColor,
        state.shapeFilled,
        state.brushSize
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

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);

    if (state.activeTool === 'pencil' || state.activeTool === 'eraser') {
      if (strokeBeforeBuffer && strokeAccumulatedDirty) {
        const beforePatch = extractSubBuffer(strokeBeforeBuffer, strokeAccumulatedDirty);
        const afterPatch = extractSubBuffer(activeCel.buffer, strokeAccumulatedDirty);
        commandHistory.push(
          createRasterPatchCommand({
            type: state.activeTool === 'pencil' ? 'DrawStrokeCommand' : 'EraseStrokeCommand',
            label: state.activeTool === 'pencil' ? 'Traço de Lápis' : 'Borracha',
            layerId: state.activeLayerId,
            frameId: state.activeFrameId,
            patch: {
              rect: strokeAccumulatedDirty,
              before: beforePatch,
              after: afterPatch,
            },
          })
        );
      }
      strokeBeforeBuffer = null;
      strokeAccumulatedDirty = null;
      set({
        interactionStart: null,
        lastStrokePoint: null,
        historyStats: commandHistory.getStats(),
      });
      return;
    }

    if (
      state.activeTool === 'line' ||
      state.activeTool === 'rectangle' ||
      state.activeTool === 'ellipse'
    ) {
      const targetColor = resolveTargetColor(state, state.activePointerButton);
      clearPixelBuffer(overlayPixelBuffer);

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
        state.brushSize
      );

      if (dirty) {
        const beforePatch = extractSubBuffer(beforeClone, dirty);
        const afterPatch = extractSubBuffer(activeCel.buffer, dirty);
        commandHistory.push(
          createRasterPatchCommand({
            type: 'DrawShapeCommand',
            label:
              state.activeTool === 'line'
                ? 'Linha'
                : state.activeTool === 'rectangle'
                  ? 'Retângulo'
                  : 'Elipse',
            layerId: state.activeLayerId,
            frameId: state.activeFrameId,
            patch: { rect: dirty, before: beforePatch, after: afterPatch },
          })
        );
        recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
      }

      set((prev) => ({
        interactionStart: null,
        lastStrokePoint: null,
        lastDirtyRect: dirty ?? prev.lastDirtyRect,
        historyStats: commandHistory.getStats(),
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
    if (strokeBeforeBuffer && state.interactionStart) {
      const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
      activeCel.buffer.data.set(strokeBeforeBuffer.data);
      recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    }
    strokeBeforeBuffer = null;
    strokeAccumulatedDirty = null;
    clearPixelBuffer(overlayPixelBuffer);
    set((prev) => ({
      interactionStart: null,
      lastStrokePoint: null,
      selectionRect: null,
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
    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Não é possível limpar uma camada bloqueada.' });
      return;
    }
    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const dirty = clearPixelBuffer(activeCel.buffer);
    clearPixelBuffer(overlayPixelBuffer);

    if (dirty) {
      commandHistory.push(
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
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: 'Canvas da camada ativa limpo.',
    }));
  },

  selectLayer: (layerId) =>
    set((state) => {
      const exists = currentDocument.layers.some((l) => l.id === layerId);
      if (!exists) return state;
      return { activeLayerId: layerId };
    }),

  addLayer: (name) => {
    const state = get();
    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const nextIndex = currentDocument.layers.length + 1;
    const newLayer: LayerSummary = {
      id: `layer-${Date.now()}-${nextIndex}`,
      name: name?.trim() || `Camada ${nextIndex}`,
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'normal',
    };

    currentDocument.layers = [newLayer, ...currentDocument.layers];
    for (const frame of currentDocument.frames) {
      getOrCreateCel(currentDocument, newLayer.id, frame.id);
    }

    const after = captureDocumentSnapshot(currentDocument, newLayer.id, state.activeFrameId);
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'AddLayerCommand',
        label: `Criar Camada "${newLayer.name}"`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: newLayer.id,
      isDirty: true,
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        currentDocument.layers.length,
        currentDocument.frames.length
      ),
      statusMessage: `Camada "${newLayer.name}" adicionada.`,
    }));
  },

  duplicateLayer: (layerId) => {
    const state = get();
    const source = currentDocument.layers.find((l) => l.id === layerId);
    if (!source) return;

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const copy: LayerSummary = {
      ...source,
      id: `layer-${Date.now()}-copy`,
      name: `${source.name} (Cópia)`,
    };
    const idx = currentDocument.layers.findIndex((l) => l.id === layerId);
    currentDocument.layers.splice(idx, 0, copy);

    for (const frame of currentDocument.frames) {
      const srcCel = getOrCreateCel(currentDocument, source.id, frame.id);
      const dstCel = getOrCreateCel(currentDocument, copy.id, frame.id);
      dstCel.buffer.data.set(srcCel.buffer.data);
    }

    const after = captureDocumentSnapshot(currentDocument, copy.id, state.activeFrameId);
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'DuplicateLayerCommand',
        label: `Duplicar Camada "${source.name}"`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: copy.id,
      isDirty: true,
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        currentDocument.layers.length,
        currentDocument.frames.length
      ),
      statusMessage: `Camada "${source.name}" duplicada.`,
    }));
  },

  removeLayer: (layerId) => {
    const state = get();
    if (currentDocument.layers.length <= 1) {
      set({
        statusMessage: 'O documento deve possuir pelo menos uma camada.',
      });
      return;
    }

    const removedLayer = currentDocument.layers.find((l) => l.id === layerId);
    if (!removedLayer) return;

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    currentDocument.layers = currentDocument.layers.filter((l) => l.id !== layerId);
    for (const key of Object.keys(currentDocument.cels)) {
      if (key.startsWith(`${layerId}::`)) {
        delete currentDocument.cels[key];
      }
    }

    const nextActive =
      state.activeLayerId === layerId
        ? (currentDocument.layers[0]?.id ?? '')
        : state.activeLayerId;

    const after = captureDocumentSnapshot(currentDocument, nextActive, state.activeFrameId);
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'RemoveLayerCommand',
        label: `Remover Camada "${removedLayer.name}"`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: nextActive,
      isDirty: true,
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        currentDocument.layers.length,
        currentDocument.frames.length
      ),
      statusMessage: 'Camada removida.',
    }));
  },

  mergeLayerDown: (layerId) => {
    const state = get();
    const upperIdx = currentDocument.layers.findIndex((l) => l.id === layerId);
    if (upperIdx === -1 || upperIdx + 1 >= currentDocument.layers.length) {
      set({ statusMessage: 'Não há camada inferior para mesclar.' });
      return false;
    }

    const upperLayer = currentDocument.layers[upperIdx]!;
    const lowerLayer = currentDocument.layers[upperIdx + 1]!;
    if (upperLayer.locked || lowerLayer.locked) {
      set({ statusMessage: 'Desbloqueie as camadas antes de mesclar.' });
      return false;
    }

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    // Mescla os Cels da camada superior sobre a inferior em cada frame
    for (const frame of currentDocument.frames) {
      const upperCel = getOrCreateCel(currentDocument, upperLayer.id, frame.id);
      const lowerCel = getOrCreateCel(currentDocument, lowerLayer.id, frame.id);
      if (upperLayer.visible) {
        blendBufferSourceOver(lowerCel.buffer, upperCel.buffer, upperLayer.opacity);
      }
    }

    // Remove a camada superior e seus Cels
    currentDocument.layers = currentDocument.layers.filter((l) => l.id !== upperLayer.id);
    for (const key of Object.keys(currentDocument.cels)) {
      if (key.startsWith(`${upperLayer.id}::`)) {
        delete currentDocument.cels[key];
      }
    }

    const after = captureDocumentSnapshot(currentDocument, lowerLayer.id, state.activeFrameId);
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'MergeLayerDownCommand',
        label: `Mesclar "${upperLayer.name}" em "${lowerLayer.name}"`,
        before,
        after,
      })
    );

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: lowerLayer.id,
      isDirty: true,
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        currentDocument.layers.length,
        currentDocument.frames.length
      ),
      statusMessage: `Camada "${upperLayer.name}" mesclada em "${lowerLayer.name}".`,
    }));
    return true;
  },

  toggleLayerVisibility: (layerId) => {
    const state = get();
    currentDocument.layers = currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, visible: !l.visible } : l
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      layers: currentDocument.layers.map((l) => ({ ...l })),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
    }));
  },

  toggleLayerLock: (layerId) => {
    currentDocument.layers = currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, locked: !l.locked } : l
    );
    set({
      layers: currentDocument.layers.map((l) => ({ ...l })),
      isDirty: true,
    });
  },

  setLayerOpacity: (layerId, opacity) => {
    const state = get();
    const clamped = Math.max(0, Math.min(100, Math.round(opacity)));
    currentDocument.layers = currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, opacity: clamped } : l
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      layers: currentDocument.layers.map((l) => ({ ...l })),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
    }));
  },

  renameLayer: (layerId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const state = get();
    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    currentDocument.layers = currentDocument.layers.map((l) =>
      l.id === layerId ? { ...l, name: trimmed } : l
    );
    const after = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'RenameLayerCommand',
        label: `Renomear Camada para "${trimmed}"`,
        before,
        after,
      })
    );
    set({
      layers: currentDocument.layers.map((l) => ({ ...l })),
      historyStats: commandHistory.getStats(),
      isDirty: true,
    });
  },

  moveLayerOrder: (layerId, direction) => {
    const state = get();
    const idx = currentDocument.layers.findIndex((l) => l.id === layerId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= currentDocument.layers.length) return;

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const nextLayers = [...currentDocument.layers];
    const current = nextLayers[idx]!;
    nextLayers[idx] = nextLayers[targetIdx]!;
    nextLayers[targetIdx] = current;
    currentDocument.layers = nextLayers;

    const after = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'MoveLayerCommand',
        label: `Mover Camada "${current.name}"`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: currentDocument.layers.map((l) => ({ ...l })),
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
    }));
  },

  selectFrame: (frameId, extendSelection = false) =>
    set((state) => {
      if (!currentDocument.frames.some((f) => f.id === frameId)) return state;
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
        !currentDocument.layers.some((l) => l.id === layerId) ||
        !currentDocument.frames.some((f) => f.id === frameId)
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
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const nextIndex = currentDocument.frames.length;
    const newFrame: FrameSummary = {
      id: `frame-${Date.now()}-${nextIndex}`,
      index: nextIndex,
      durationMs: 100,
    };
    currentDocument.frames = [...currentDocument.frames, newFrame];
    for (const layer of currentDocument.layers) {
      getOrCreateCel(currentDocument, layer.id, newFrame.id);
    }

    const after = captureDocumentSnapshot(currentDocument, state.activeLayerId, newFrame.id);
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'AddFrameCommand',
        label: `Adicionar Frame #${nextIndex + 1}`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(newFrame.id, state.onionSkinConfig);

    set((prev) => ({
      frames: currentDocument.frames.map((f) => ({ ...f })),
      activeFrameId: newFrame.id,
      selectedFrameIds: [newFrame.id],
      isDirty: true,
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        currentDocument.layers.length,
        currentDocument.frames.length
      ),
      statusMessage: `Frame #${nextIndex + 1} adicionado.`,
    }));
  },

  duplicateFrame: (frameId) => {
    const state = get();
    const sourceIdx = currentDocument.frames.findIndex((f) => f.id === frameId);
    if (sourceIdx === -1) return;

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const source = currentDocument.frames[sourceIdx]!;
    const clone: FrameSummary = {
      ...source,
      id: `frame-${Date.now()}-dup`,
    };
    const rawFrames = [...currentDocument.frames];
    rawFrames.splice(sourceIdx + 1, 0, clone);
    currentDocument.frames = rawFrames.map((f, index) => ({ ...f, index }));

    for (const layer of currentDocument.layers) {
      const srcCel = getOrCreateCel(currentDocument, layer.id, source.id);
      const dstCel = getOrCreateCel(currentDocument, layer.id, clone.id);
      dstCel.buffer.data.set(srcCel.buffer.data);
    }

    const after = captureDocumentSnapshot(currentDocument, state.activeLayerId, clone.id);
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'DuplicateFrameCommand',
        label: `Duplicar Frame #${sourceIdx + 1}`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(clone.id, state.onionSkinConfig);

    set((prev) => ({
      frames: currentDocument.frames.map((f) => ({ ...f })),
      activeFrameId: clone.id,
      selectedFrameIds: [clone.id],
      isDirty: true,
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        currentDocument.layers.length,
        currentDocument.frames.length
      ),
      statusMessage: `Frame #${sourceIdx + 1} duplicado.`,
    }));
  },

  removeFrame: (frameId) => {
    const state = get();
    if (currentDocument.frames.length <= 1) {
      set({
        statusMessage: 'A animação deve conter pelo menos um frame.',
      });
      return;
    }

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    currentDocument.frames = currentDocument.frames
      .filter((f) => f.id !== frameId)
      .map((f, index) => ({ ...f, index }));

    for (const key of Object.keys(currentDocument.cels)) {
      if (key.endsWith(`::${frameId}`)) {
        delete currentDocument.cels[key];
      }
    }

    const nextActive =
      state.activeFrameId === frameId
        ? (currentDocument.frames[0]?.id ?? '')
        : state.activeFrameId;

    const after = captureDocumentSnapshot(currentDocument, state.activeLayerId, nextActive);
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'DeleteFrameCommand',
        label: 'Remover Frame',
        before,
        after,
      })
    );
    recompositeCurrentFrame(nextActive, state.onionSkinConfig);

    set((prev) => ({
      frames: currentDocument.frames.map((f) => ({ ...f })),
      activeFrameId: nextActive,
      selectedFrameIds: [nextActive],
      isDirty: true,
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        currentDocument.layers.length,
        currentDocument.frames.length
      ),
      statusMessage: 'Frame removido.',
    }));
  },

  moveFrameOrder: (frameId, direction) => {
    const state = get();
    const idx = currentDocument.frames.findIndex((f) => f.id === frameId);
    if (idx === -1) return;
    const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= currentDocument.frames.length) return;

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const nextFrames = [...currentDocument.frames];
    const current = nextFrames[idx]!;
    nextFrames[idx] = nextFrames[targetIdx]!;
    nextFrames[targetIdx] = current;
    currentDocument.frames = nextFrames.map((f, index) => ({ ...f, index }));

    const after = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'MoveFrameOrderCommand',
        label: `Reordenar Frame #${idx + 1} para #${targetIdx + 1}`,
        before,
        after,
      })
    );
    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      frames: currentDocument.frames.map((f) => ({ ...f })),
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      isDirty: true,
      statusMessage: `Frame movido para a posição #${targetIdx + 1}.`,
    }));
  },

  setFrameDuration: (frameId, durationMs) => {
    const clamped = Math.max(16, Math.min(10000, Math.round(durationMs)));
    currentDocument.frames = currentDocument.frames.map((f) =>
      f.id === frameId ? { ...f, durationMs: clamped } : f
    );
    set({
      frames: currentDocument.frames.map((f) => ({ ...f })),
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

    currentDocument.frames = currentDocument.frames.map((f) =>
      targets.has(f.id) ? { ...f, durationMs: clamped } : f
    );

    set({
      frames: currentDocument.frames.map((f) => ({ ...f })),
      isDirty: true,
      statusMessage: `Duração de ${targets.size} frame(s) definida para ${clamped}ms.`,
    });
  },

  copyActiveCel: () => {
    const state = get();
    const cel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    copiedCelClipboard = clonePixelBuffer(cel.buffer);
    set({
      hasCelClipboard: true,
      statusMessage: 'Cel copiado para a área de transferência.',
    });
    return true;
  },

  pasteToActiveCel: () => {
    const state = get();
    if (!copiedCelClipboard) {
      set({ statusMessage: 'Nenhum Cel copiado na área de transferência.' });
      return false;
    }

    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Não é possível colar em uma camada bloqueada.' });
      return false;
    }

    const targetCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(targetCel.buffer);
    const fullRect: DirtyRect = {
      x: 0,
      y: 0,
      width: currentDocument.width,
      height: currentDocument.height,
    };

    const copyW = Math.min(currentDocument.width, copiedCelClipboard.width);
    const copyH = Math.min(currentDocument.height, copiedCelClipboard.height);
    clearPixelBuffer(targetCel.buffer);
    for (let y = 0; y < copyH; y++) {
      for (let x = 0; x < copyW; x++) {
        setPixel(targetCel.buffer, x, y, getPixel(copiedCelClipboard, x, y));
      }
    }

    commandHistory.push(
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
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: 'Cel colado com sucesso.',
    }));
    return true;
  },

  addAnimationTag: ({ name, fromFrameIndex, toFrameIndex, direction = 'forward' }) => {
    const state = get();
    const trimmed = name.trim();
    if (!trimmed) return;
    const maxIdx = Math.max(0, currentDocument.frames.length - 1);
    const start = Math.max(0, Math.min(maxIdx, Math.floor(fromFrameIndex)));
    const end = Math.max(start, Math.min(maxIdx, Math.floor(toFrameIndex)));

    const newTag: AnimationTagModel = {
      id: `tag-${Date.now()}`,
      name: trimmed,
      fromFrameIndex: start,
      toFrameIndex: end,
      direction,
    };

    currentDocument.tags = [...currentDocument.tags, newTag];
    const targetIdx = direction === 'reverse' ? end : start;
    const startFrame = currentDocument.frames[targetIdx];
    if (startFrame) {
      recompositeCurrentFrame(startFrame.id, state.onionSkinConfig);
    }

    set((prev) => ({
      tags: currentDocument.tags.map((t) => ({ ...t })),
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
    currentDocument.tags = currentDocument.tags.filter((t) => t.id !== tagId);
    set((state) => ({
      tags: currentDocument.tags.map((t) => ({ ...t })),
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
      const tag = currentDocument.tags.find((t) => t.id === tagId);
      if (!tag) return state;
      const startFrame = currentDocument.frames[tag.fromFrameIndex];
      if (startFrame) {
        recompositeCurrentFrame(startFrame.id, state.onionSkinConfig);
      }
      return {
        activeTagId: tag.id,
        playbackDirection: tag.direction,
        activeFrameId: startFrame ? startFrame.id : state.activeFrameId,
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
    const { startIndex, endIndex } = resolvePlaybackRange(currentDocument, state.activeTagId);
    const targetIdx = state.playbackDirection === 'reverse' ? endIndex : startIndex;
    const targetFrame = currentDocument.frames[targetIdx];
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
    if (currentDocument.frames.length === 0) return;

    const currentIdx = currentDocument.frames.findIndex((f) => f.id === state.activeFrameId);
    const safeCurrentIdx = currentIdx === -1 ? 0 : currentIdx;
    const { startIndex, endIndex } = resolvePlaybackRange(currentDocument, state.activeTagId);

    const step = computeNextPlaybackStep({
      currentIndex: safeCurrentIdx,
      startIndex,
      endIndex,
      direction: state.playbackDirection,
      loop: state.loopPlayback,
      pingPongSign: state.pingPongSign,
    });

    const targetFrame = currentDocument.frames[step.nextIndex];
    if (!targetFrame) return;

    recompositeCurrentFrame(targetFrame.id, state.onionSkinConfig);
    set((prev) => ({
      activeFrameId: targetFrame.id,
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
      const idx = currentDocument.frames.findIndex((f) => f.id === state.activeFrameId);
      if (idx === -1 || currentDocument.frames.length === 0) return state;
      const { startIndex, endIndex } = resolvePlaybackRange(currentDocument, state.activeTagId);

      let nextIdx = direction === 'next' ? idx + 1 : idx - 1;
      if (nextIdx > endIndex) {
        nextIdx = state.loopPlayback ? startIndex : endIndex;
      } else if (nextIdx < startIndex) {
        nextIdx = state.loopPlayback ? endIndex : startIndex;
      }
      const target = currentDocument.frames[nextIdx];
      if (!target) return state;
      recompositeCurrentFrame(target.id, state.onionSkinConfig);
      return {
        activeFrameId: target.id,
        selectedFrameIds: [target.id],
        canvasRevision: state.canvasRevision + 1,
      };
    }),

  runPixelArtDiagnostics: () => {
    const state = get();
    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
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

    assistantPreviewBuffer = generated;
    if (
      overlayPixelBuffer.width !== state.width ||
      overlayPixelBuffer.height !== state.height
    ) {
      overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    overlayPixelBuffer.data.set(generated.data);

    set((prev) => ({
      hasAssistantProposal: true,
      assistantProposalLabel: `Silhueta (${category})`,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Preview não destrutivo gerado: Silhueta "${category}". Aceite ou descarte no Assistente.`,
    }));
  },

  previewAutoFixIssues: (selectedTypes) => {
    const state = get();
    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const report = state.assistantAnalysisReport ?? analyzePixelArtIssues(activeCel.buffer);
    const { correctedBuffer, modifiedCount } = buildProposedCorrectionsBuffer(
      activeCel.buffer,
      report,
      selectedTypes
    );

    assistantPreviewBuffer = correctedBuffer;
    if (
      overlayPixelBuffer.width !== state.width ||
      overlayPixelBuffer.height !== state.height
    ) {
      overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    overlayPixelBuffer.data.set(correctedBuffer.data);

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
    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const { shadedBuffer, shadedPixelCount } = generateGeometricShadingSuggestion(
      activeCel.buffer,
      direction,
      intensity
    );

    assistantPreviewBuffer = shadedBuffer;
    if (
      overlayPixelBuffer.width !== state.width ||
      overlayPixelBuffer.height !== state.height
    ) {
      overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    overlayPixelBuffer.data.set(shadedBuffer.data);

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

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const remapped = remapBufferToPaletteRamp(activeCel.buffer, targetPalette.colors);

    assistantPreviewBuffer = remapped;
    if (
      overlayPixelBuffer.width !== state.width ||
      overlayPixelBuffer.height !== state.height
    ) {
      overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    overlayPixelBuffer.data.set(remapped.data);

    set((prev) => ({
      hasAssistantProposal: true,
      assistantProposalLabel: `Alternativa de Paleta (${targetPalette.name})`,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Preview de rampa de cores "${targetPalette.name}" pronto.`,
    }));
  },

  acceptAssistantProposal: () => {
    const state = get();
    if (!assistantPreviewBuffer) return false;

    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      set({ statusMessage: 'Desbloqueie a camada ativa antes de aplicar a proposta.' });
      return false;
    }

    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const beforeClone = clonePixelBuffer(activeCel.buffer);
    const fullRect: DirtyRect = {
      x: 0,
      y: 0,
      width: currentDocument.width,
      height: currentDocument.height,
    };

    activeCel.buffer.data.set(assistantPreviewBuffer.data);
    clearPixelBuffer(overlayPixelBuffer);
    const label = state.assistantProposalLabel ?? 'Proposta do Assistente';
    assistantPreviewBuffer = null;

    commandHistory.push(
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
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `${label} aceita e consolidada com suporte a Undo/Redo.`,
    }));
    return true;
  },

  rejectAssistantProposal: () => {
    assistantPreviewBuffer = null;
    clearPixelBuffer(overlayPixelBuffer);
    set((prev) => ({
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: 'Proposta do assistente descartada sem alterar a arte original.',
    }));
  },

  applyAnimationTemplate: (templateId, amplitude = 1) => {
    const state = get();
    const activeLayer = currentDocument.layers.find((l) => l.id === state.activeLayerId);
    if (!activeLayer || activeLayer.locked) {
      const msg = 'Desbloqueie a camada ativa antes de gerar animação assistida.';
      set({ statusMessage: msg });
      return { ok: false, error: msg };
    }

    const sourceCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);
    const generation = generateAnimationCycleFrames(sourceCel.buffer, templateId, amplitude);
    if (!generation.applicable || generation.frames.length === 0) {
      const err = generation.reason ?? 'Template não aplicável ao quadro atual.';
      set({ statusMessage: err });
      return { ok: false, error: err };
    }

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const templateDef = ANIMATION_TEMPLATES.find((t) => t.id === templateId);
    const newFrames: FrameSummary[] = generation.frames.map((gen, idx) => ({
      id: idx === 0 ? state.activeFrameId : `frame-${Date.now()}-${templateId}-${idx}`,
      index: idx,
      durationMs: gen.durationMs,
      tag: templateId,
    }));

    // Limpa cels órfãos anteriores e reconstrói os frames do ciclo preservando as demais camadas
    const oldFrames = [...currentDocument.frames];
    currentDocument.frames = newFrames;

    for (let idx = 0; idx < newFrames.length; idx++) {
      const frame = newFrames[idx]!;
      const genFrame = generation.frames[idx]!;

      for (const layer of currentDocument.layers) {
        const cel = getOrCreateCel(currentDocument, layer.id, frame.id);
        if (layer.id === state.activeLayerId) {
          cel.buffer.data.set(genFrame.buffer.data);
        } else if (oldFrames[0]) {
          // Propaga camada de fundo/referência estática para todos os frames do ciclo
          const refCel = getOrCreateCel(currentDocument, layer.id, oldFrames[0].id);
          cel.buffer.data.set(refCel.buffer.data);
        }
      }
    }

    const tagModel: AnimationTagModel = {
      id: `tag-${templateId}-${Date.now()}`,
      name: templateId,
      fromFrameIndex: 0,
      toFrameIndex: newFrames.length - 1,
      direction: 'forward',
    };
    currentDocument.tags = [
      ...currentDocument.tags.filter((t) => t.name !== templateId),
      tagModel,
    ];

    const after = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      newFrames[0]!.id
    );
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'ApplyAnimationTemplateCommand',
        label: `Aplicar Template de Animação "${templateDef?.name ?? templateId}"`,
        before,
        after,
      })
    );

    recompositeCurrentFrame(newFrames[0]!.id, state.onionSkinConfig);

    set((prev) => ({
      frames: currentDocument.frames.map((f) => ({ ...f })),
      tags: currentDocument.tags.map((t) => ({ ...t })),
      activeFrameId: newFrames[0]!.id,
      selectedFrameIds: [newFrames[0]!.id],
      activeTagId: tagModel.id,
      isDirty: true,
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        currentDocument.layers.length,
        currentDocument.frames.length
      ),
      statusMessage: `Ciclo "${templateDef?.name ?? templateId}" gerado (${newFrames.length} frames editáveis).`,
    }));

    return { ok: true, framesGenerated: newFrames.length };
  },

  insertDiscreteInBetweenFrame: () => {
    const state = get();
    if (currentDocument.frames.length < 2) {
      const msg = 'São necessários pelo menos 2 frames para gerar um quadro intermediário.';
      set({ statusMessage: msg });
      return { ok: false, error: msg };
    }

    const currIdx = currentDocument.frames.findIndex((f) => f.id === state.activeFrameId);
    const safeIdx = currIdx === -1 ? 0 : currIdx;
    const nextIdx = (safeIdx + 1) % currentDocument.frames.length;

    const frameA = currentDocument.frames[safeIdx]!;
    const frameB = currentDocument.frames[nextIdx]!;

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const newFrameId = `frame-inbetween-${Date.now()}`;
    const avgDuration = Math.round((frameA.durationMs + frameB.durationMs) / 2);
    const inBetweenFrame: FrameSummary = {
      id: newFrameId,
      index: safeIdx + 1,
      durationMs: avgDuration,
    };

    const rawFrames = [...currentDocument.frames];
    rawFrames.splice(safeIdx + 1, 0, inBetweenFrame);
    currentDocument.frames = rawFrames.map((f, index) => ({ ...f, index }));

    for (const layer of currentDocument.layers) {
      const celA = getOrCreateCel(currentDocument, layer.id, frameA.id);
      const celB = getOrCreateCel(currentDocument, layer.id, frameB.id);
      const midCel = getOrCreateCel(currentDocument, layer.id, newFrameId);
      const interpolated = generateDiscreteInBetweenBuffer(celA.buffer, celB.buffer, 0.5);
      midCel.buffer.data.set(interpolated.data);
    }

    const after = captureDocumentSnapshot(currentDocument, state.activeLayerId, newFrameId);
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'InsertInBetweenFrameCommand',
        label: `Inserir Frame Intermediário (#${safeIdx + 1} → #${nextIdx + 1})`,
        before,
        after,
      })
    );

    recompositeCurrentFrame(newFrameId, state.onionSkinConfig);

    set((prev) => ({
      frames: currentDocument.frames.map((f) => ({ ...f })),
      activeFrameId: newFrameId,
      selectedFrameIds: [newFrameId],
      isDirty: true,
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        currentDocument.layers.length,
        currentDocument.frames.length
      ),
      statusMessage: `Frame intermediário discreto inserido na posição #${safeIdx + 2}.`,
    }));

    return { ok: true, newFrameId };
  },

  runAnimationStabilityAnalysis: () => {
    const state = get();
    const frameBuffers = currentDocument.frames.map((f) => ({
      id: f.id,
      buffer: getOrCreateCel(currentDocument, state.activeLayerId, f.id).buffer,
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
    const report = get().runAnimationStabilityAnalysis();
    const jitterAnomalies = report.anomalies.filter(
      (a) => a.type === 'foot_jitter' && a.suggestedDy !== 0
    );

    if (jitterAnomalies.length === 0) {
      set({ statusMessage: 'Todos os frames já estão alinhados à linha de base dos pés.' });
      return 0;
    }

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    for (const anomaly of jitterAnomalies) {
      const targetFrame = currentDocument.frames[anomaly.frameIndex];
      if (!targetFrame) continue;
      const cel = getOrCreateCel(currentDocument, state.activeLayerId, targetFrame.id);
      translateBufferRegion(cel.buffer, 0, anomaly.suggestedDy);
    }

    const after = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );
    commandHistory.push(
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
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `${jitterAnomalies.length} frame(s) estabilizado(s) na linha de base Y=${report.referenceGroundY}.`,
    }));

    return jitterAnomalies.length;
  },

  previewFrameDiffWithPrevious: () => {
    const state = get();
    const currIdx = currentDocument.frames.findIndex((f) => f.id === state.activeFrameId);
    const prevIdx =
      currIdx > 0 ? currIdx - 1 : Math.max(0, currentDocument.frames.length - 1);

    const prevFrame = currentDocument.frames[prevIdx];
    const currFrame = currentDocument.frames[currIdx >= 0 ? currIdx : 0];
    if (!prevFrame || !currFrame) return 0;

    const prevCel = getOrCreateCel(currentDocument, state.activeLayerId, prevFrame.id);
    const currCel = getOrCreateCel(currentDocument, state.activeLayerId, currFrame.id);

    const { diffBuffer, changedPixelsCount } = buildFrameDiffBuffer(
      prevCel.buffer,
      currCel.buffer
    );

    if (
      overlayPixelBuffer.width !== state.width ||
      overlayPixelBuffer.height !== state.height
    ) {
      overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    overlayPixelBuffer.data.set(diffBuffer.data);
    assistantPreviewBuffer = null;

    set((prev) => ({
      hasAssistantProposal: true,
      assistantProposalLabel: `Diff View (${changedPixelsCount}px alterados)`,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: `Diff View: ${changedPixelsCount} pixel(s) alterados entre Frame #${prevIdx + 1} e Frame #${currIdx + 1} (Verde=Novo, Vermelho=Removido).`,
    }));
    return changedPixelsCount;
  },

  exportAnimatedGif: async (filePath) => {
    const state = get();
    try {
      const gifFrames = currentDocument.frames.map((frame) => {
        const buf = createPixelBuffer(currentDocument.width, currentDocument.height);
        compositeFrameLayers(currentDocument, frame.id, buf);
        return {
          buffer: buf,
          durationMs: frame.durationMs,
        };
      });

      const gifBytes = encodeAnimatedGif(gifFrames, state.loopPlayback);
      const targetPath = filePath?.trim() || `${state.projectName}.gif`;
      const receipt = await exportGifNative(targetPath, gifBytes);

      set({
        statusMessage: `GIF animado exportado com sucesso: "${receipt.filePath}" (${gifFrames.length} frames, ${receipt.bytesWritten} bytes).`,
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

      const bundle = generateSpritesheet(currentDocument, {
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

  exportPngSequenceFiles: async (scale = 1) => {
    try {
      const items = generatePngSequence(currentDocument, scale);
      for (const item of items) {
        await exportPngNative(item.fileName, item.pngBytes);
      }
      set({
        statusMessage: `Sequência de ${items.length} arquivo(s) PNG exportada com sucesso.`,
      });
      return { ok: true, items };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ statusMessage: `Erro ao exportar sequência PNG: ${msg}` });
      return { ok: false, error: msg };
    }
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
    currentDocument = instantiated;
    compositedFrameBuffer = createPixelBuffer(instantiated.width, instantiated.height);
    onionSkinBuffer = createPixelBuffer(instantiated.width, instantiated.height);
    overlayPixelBuffer = createPixelBuffer(instantiated.width, instantiated.height);
    strokeBeforeBuffer = null;
    strokeAccumulatedDirty = null;
    assistantPreviewBuffer = null;
    commandHistory.clear();

    const firstLayerId =
      instantiated.layers.length > 1
        ? instantiated.layers[1]!.id
        : (instantiated.layers[0]?.id ?? '');
    const firstFrameId = instantiated.frames[0]?.id ?? '';
    recompositeCurrentFrame(firstFrameId, get().onionSkinConfig);

    set((prev) => ({
      projectName: instantiated.name,
      currentFilePath: null,
      width: instantiated.width,
      height: instantiated.height,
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
      isDirty: false,
      isPlaying: false,
      isNewProjectDialogOpen: false,
      historyStats: commandHistory.getStats(),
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

    try {
      const before = captureDocumentSnapshot(
        currentDocument,
        state.activeLayerId,
        state.activeFrameId
      );

      let importedCount = 0;

      if (mode === 'frames') {
        for (const item of items) {
          const decoded = decodePng(item.bytes);
          const nextIdx = currentDocument.frames.length;
          const newFrameId = `frame-batch-${Date.now()}-${nextIdx}`;
          currentDocument.frames.push({
            id: newFrameId,
            index: nextIdx,
            durationMs: 100,
          });

          for (const layer of currentDocument.layers) {
            getOrCreateCel(currentDocument, layer.id, newFrameId);
          }

          const targetCel = getOrCreateCel(currentDocument, state.activeLayerId, newFrameId);
          const copyW = Math.min(currentDocument.width, decoded.width);
          const copyH = Math.min(currentDocument.height, decoded.height);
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
          currentDocument.layers = [newLayer, ...currentDocument.layers];
          for (const frame of currentDocument.frames) {
            getOrCreateCel(currentDocument, newLayerId, frame.id);
          }
          const targetCel = getOrCreateCel(
            currentDocument,
            newLayerId,
            state.activeFrameId
          );
          const copyW = Math.min(currentDocument.width, decoded.width);
          const copyH = Math.min(currentDocument.height, decoded.height);
          for (let y = 0; y < copyH; y++) {
            for (let x = 0; x < copyW; x++) {
              setPixel(targetCel.buffer, x, y, getPixel(decoded, x, y));
            }
          }
          importedCount++;
        }
      }

      const lastFrameId =
        currentDocument.frames[currentDocument.frames.length - 1]?.id ?? state.activeFrameId;
      const topLayerId = currentDocument.layers[0]?.id ?? state.activeLayerId;

      const after = captureDocumentSnapshot(currentDocument, topLayerId, lastFrameId);
      commandHistory.push(
        createDocumentSnapshotCommand({
          type: 'ImportPngBatchCommand',
          label: `Importar Lote PNG (${importedCount} arquivos)`,
          before,
          after,
        })
      );

      recompositeCurrentFrame(lastFrameId, state.onionSkinConfig);

      set((prev) => ({
        layers: currentDocument.layers.map((l) => ({ ...l })),
        frames: currentDocument.frames.map((f) => ({ ...f })),
        activeLayerId: topLayerId,
        activeFrameId: lastFrameId,
        selectedFrameIds: [lastFrameId],
        isDirty: true,
        historyStats: commandHistory.getStats(),
        canvasRevision: prev.canvasRevision + 1,
        validationInfo: computeLocalProjectValidation(
          prev.width,
          prev.height,
          currentDocument.layers.length,
          currentDocument.frames.length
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

      currentDocument = result.document;
      compositedFrameBuffer = createPixelBuffer(
        result.document.width,
        result.document.height
      );
      onionSkinBuffer = createPixelBuffer(result.document.width, result.document.height);
      overlayPixelBuffer = createPixelBuffer(
        result.document.width,
        result.document.height
      );
      strokeBeforeBuffer = null;
      strokeAccumulatedDirty = null;
      assistantPreviewBuffer = null;
      commandHistory.clear();

      const firstLayerId = result.document.layers[0]?.id ?? '';
      const firstFrameId = result.document.frames[0]?.id ?? '';
      recompositeCurrentFrame(firstFrameId, get().onionSkinConfig);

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
          palettes: nextPalettes,
          activePaletteId: activePalId,
          layers: result.document.layers.map((l) => ({ ...l })),
          activeLayerId: firstLayerId,
          frames: result.document.frames.map((f) => ({ ...f })),
          activeFrameId: firstFrameId,
          selectedFrameIds: [firstFrameId],
          tags: result.document.tags.map((t) => ({ ...t })),
          activeTagId: result.document.tags[0]?.id ?? null,
          lastCompatibilityWarnings: result.warnings,
          isDirty: true,
          isPersistenceModalOpen: false,
          historyStats: commandHistory.getStats(),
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
        currentDocument,
        activePal ? activePal.colors : []
      );
      const fileName = `${state.projectName}.aseprite`;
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
    const activeCel = getOrCreateCel(currentDocument, state.activeLayerId, state.activeFrameId);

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

    assistantPreviewBuffer = clonePixelBuffer(found.buffer);
    if (
      overlayPixelBuffer.width !== state.width ||
      overlayPixelBuffer.height !== state.height
    ) {
      overlayPixelBuffer = createPixelBuffer(state.width, state.height);
    }
    overlayPixelBuffer.data.set(found.buffer.data);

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

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    let targetLayerId = state.activeLayerId;
    if (asNewLayer) {
      const newLayer: LayerSummary = {
        id: `layer-ai-${Date.now()}`,
        name: `IA: ${found.variantLabel}`,
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      };
      currentDocument.layers = [newLayer, ...currentDocument.layers];
      for (const frame of currentDocument.frames) {
        getOrCreateCel(currentDocument, newLayer.id, frame.id);
      }
      targetLayerId = newLayer.id;
    }

    const targetCel = getOrCreateCel(currentDocument, targetLayerId, state.activeFrameId);
    targetCel.buffer.data.set(found.buffer.data);

    assistantPreviewBuffer = null;
    clearPixelBuffer(overlayPixelBuffer);

    const after = captureDocumentSnapshot(
      currentDocument,
      targetLayerId,
      state.activeFrameId
    );
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'AcceptAICandidateCommand',
        label: `Importar Candidato IA (${found.variantLabel})`,
        before,
        after,
      })
    );

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);

    set((prev) => ({
      layers: currentDocument.layers.map((l) => ({ ...l })),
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
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      overlayRevision: prev.overlayRevision + 1,
      validationInfo: computeLocalProjectValidation(
        prev.width,
        prev.height,
        currentDocument.layers.length,
        currentDocument.frames.length
      ),
      statusMessage: `Candidato "${found.variantLabel}" importado como camada editável (reversível via Undo).`,
    }));

    return true;
  },

  clearAICandidates: () => {
    assistantPreviewBuffer = null;
    clearPixelBuffer(overlayPixelBuffer);
    set((prev) => ({
      aiCandidates: [],
      hasAssistantProposal: false,
      assistantProposalLabel: null,
      overlayRevision: prev.overlayRevision + 1,
      statusMessage: 'Candidatos de IA descartados.',
    }));
  },

  triggerAutosaveSnapshot: () => {
    const state = get();
    currentDocument.name = state.projectName;
    const entry = writeAutosaveSnapshot(
      currentDocument,
      state.palettes,
      state.currentFilePath
    );
    set({
      availableRecovery: entry,
      statusMessage: `Autosave gravado com sucesso (${new Date(entry.savedAt).toLocaleTimeString()}).`,
    });
    return entry;
  },

  recoverFromAutosave: () => {
    try {
      const { document: recoveredDoc, palettes: recoveredPalettes, entry } =
        recoverFromAutosaveSnapshot();

      currentDocument = recoveredDoc;
      compositedFrameBuffer = createPixelBuffer(recoveredDoc.width, recoveredDoc.height);
      onionSkinBuffer = createPixelBuffer(recoveredDoc.width, recoveredDoc.height);
      overlayPixelBuffer = createPixelBuffer(recoveredDoc.width, recoveredDoc.height);
      commandHistory.clear();

      const firstLayerId = recoveredDoc.layers[0]?.id ?? '';
      const firstFrameId = recoveredDoc.frames[0]?.id ?? '';
      recompositeCurrentFrame(firstFrameId, get().onionSkinConfig);

      set((prev) => ({
        projectName: recoveredDoc.name,
        currentFilePath: entry.originPath,
        width: recoveredDoc.width,
        height: recoveredDoc.height,
        palettes: recoveredPalettes,
        activePaletteId: recoveredDoc.activePaletteId,
        layers: recoveredDoc.layers.map((l) => ({ ...l })),
        activeLayerId: firstLayerId,
        frames: recoveredDoc.frames.map((f) => ({ ...f })),
        activeFrameId: firstFrameId,
        selectedFrameIds: [firstFrameId],
        tags: recoveredDoc.tags.map((t) => ({ ...t })),
        isDirty: true,
        historyStats: commandHistory.getStats(),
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
    const result = runRasterPerformanceBenchmark(currentDocument);
    set({
      lastBenchmark: result,
      statusMessage: `Benchmark (${result.resolution}): Stroke ${result.strokeLatencyMs}ms | Fill ${result.floodFillLatencyMs}ms | Comp ${result.compositionLatencyMs}ms (${result.estimatedViewportFps} FPS).`,
    });
    return result;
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
      currentDocument.width,
      currentDocument.height
    );
    const cropRect = computeAspectLockedCropRect(
      buffer.width,
      buffer.height,
      currentDocument.width,
      currentDocument.height,
      opts.cropZoom,
      opts.cropCenterX,
      opts.cropCenterY
    );
    const pixelated = convertImageBufferToPixelArt(
      buffer,
      currentDocument.width,
      currentDocument.height,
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
        ? `Imagem "${name}" (${buffer.width}×${buffer.height}) recortada proporcionalmente (${cropRect.width}×${cropRect.height}) e convertida para ${currentDocument.width}×${currentDocument.height} células sem deformação.`
        : `Imagem "${name}" (${buffer.width}×${buffer.height}) convertida para Pixel Art (${currentDocument.width}×${currentDocument.height}).`,
    });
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
      currentDocument.width,
      currentDocument.height
    );
    const cropRect = computeAspectLockedCropRect(
      orig.width,
      orig.height,
      currentDocument.width,
      currentDocument.height,
      nextOptions.cropZoom,
      nextOptions.cropCenterX,
      nextOptions.cropCenterY
    );

    const activePal =
      state.palettes.find((p) => p.id === state.activePaletteId) ?? state.palettes[0];
    const pixelated = convertImageBufferToPixelArt(
      orig,
      currentDocument.width,
      currentDocument.height,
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
      statusMessage: `Enquadramento (${cropRect.width}×${cropRect.height} @ ${cropRect.x},${cropRect.y}) convertido para ${currentDocument.width}×${currentDocument.height} células.`,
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
      id: `pal-ref-${Date.now()}`,
      name: `Ref: ${cleanName}`,
      author: 'PixelForge PDI',
      license: 'Custom',
      colors: extractedColors,
    };

    currentDocument.activePaletteId = newPalette.id;
    set((prev) => ({
      palettes: [newPalette, ...prev.palettes],
      activePaletteId: newPalette.id,
      primaryColor: extractedColors[Math.floor(extractedColors.length / 2)] ?? prev.primaryColor,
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

  applyReferenceAsEditableLayer: () => {
    const state = get();
    const pixBuf = state.referenceImage.pixelatedBuffer;
    if (!pixBuf) return false;

    const before = captureDocumentSnapshot(
      currentDocument,
      state.activeLayerId,
      state.activeFrameId
    );

    const newLayerId = `layer-ref-${Date.now()}`;
    const newLayerName = `PixelArt (${state.referenceImage.name || 'Imagem'})`;
    const newLayer: LayerSummary = {
      id: newLayerId,
      name: newLayerName,
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'normal',
    };

    currentDocument.layers = [newLayer, ...currentDocument.layers];
    for (const frame of currentDocument.frames) {
      getOrCreateCel(currentDocument, newLayerId, frame.id);
    }

    const targetCel = getOrCreateCel(currentDocument, newLayerId, state.activeFrameId);
    const copyW = Math.min(currentDocument.width, pixBuf.width);
    const copyH = Math.min(currentDocument.height, pixBuf.height);
    for (let y = 0; y < copyH; y++) {
      for (let x = 0; x < copyW; x++) {
        setPixel(targetCel.buffer, x, y, getPixel(pixBuf, x, y));
      }
    }

    const after = captureDocumentSnapshot(currentDocument, newLayerId, state.activeFrameId);
    commandHistory.push(
      createDocumentSnapshotCommand({
        type: 'ApplyImageToPixelArtLayerCommand',
        label: `Transformar Imagem em Camada "${newLayerName}"`,
        before,
        after,
      })
    );

    recompositeCurrentFrame(state.activeFrameId, state.onionSkinConfig);
    set((prev) => ({
      layers: currentDocument.layers.map((l) => ({ ...l })),
      activeLayerId: newLayerId,
      isDirty: true,
      historyStats: commandHistory.getStats(),
      canvasRevision: prev.canvasRevision + 1,
      statusMessage: `Imagem transformada em camada editável "${newLayerName}"!`,
    }));

    return true;
  },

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
}));
