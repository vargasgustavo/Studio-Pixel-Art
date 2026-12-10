import type { AppLocale } from '../../core/i18n/translations';
import type { StateCreator } from 'zustand';
import type { AICandidateSprite, AIProviderSettings } from '../../core/ai/aiProvider';
import type { OnionSkinConfig, PlaybackDirection } from '../../core/animation/animationEngine';
import type {
  AnimationStabilityReport,
  AnimationTemplateId,
} from '../../core/assistants/animationAssistant';
import type {
  LightDirection,
  PixelArtAnalysisReport,
  PixelIssueType,
  SilhouetteCategory,
  SilhouettePoseVariant,
} from '../../core/assistants/creationAssistant';
import type { CommandHistoryStats } from '../../core/commands/commandHistory';
import type { AnimationTagModel } from '../../core/document/spriteDocument';
import type {
  EngineExportPreset,
  GeneratedSpritesheetBundle,
  PngSequenceItem,
  SpritesheetConfig,
} from '../../core/io/spritesheetExporter';
import type {
  ImageConversionPresetId,
  ImageToPixelArtOptions,
  ReferenceDisplayMode,
  ReferenceImageSourceMode,
  ReferenceImageState,
} from '../../core/raster/imageReference';
import type {
  ReferenceAutoDrawProgress,
  ReferenceDrawSettings,
} from '../../core/raster/referenceAutoDraw';
import type { DirtyRect, PixelBuffer } from '../../core/raster/pixelBuffer';
import type {
  GameDevExportBundle,
  PixelFontId,
} from '../../core/raster/studioV33Engines';
import type {
  CombatFxPresetId,
  EmoteExportItem,
  OnionSkinTintPresetId,
  PlaybackSpeedRate,
  RetroConsoleProfileId,
  SpriteCodeFormat,
} from '../../core/raster/studioV35Engines';
import type {
  AmbientVfxPresetId,
  ColorBlindnessMode,
  ColorHarmonyMode,
  CustomBrushTransformAction,
  PerspectiveGuideMode,
  SavedCustomStamp,
  TileGridOverlaySize,
} from '../../core/raster/studioV36Engines';
import type {
  BrushInkMode,
  GradientMode,
  PreviewBackdropMode,
  TweenAnimationPreset,
} from '../../core/raster/proTools';
import type { SymmetryMode } from '../../core/raster/transforms';
import type { ProjectGalleryItem } from '../../core/recovery/projectGallery';
import type {
  AutosaveSnapshotEntry,
  PerformanceBenchmarkResult,
} from '../../core/recovery/autosaveRecovery';
import type {
  AppMetadata,
  ColorMode,
  FrameSummary,
  LayerSummary,
  PalettePreset,
  Point2D,
  ProjectValidationResult,
  RGBA,
  ThemeMode,
  ToolId,
  WorkspaceMode,
} from '../../core/types';

export type RightDockTab = 'layers' | 'palettes' | 'reference' | 'assistant';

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
  locale: AppLocale;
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
  previewBackdrop: PreviewBackdropMode;
  previewCrtFilter: boolean;
  previewDynamicLight: boolean;
  previewLightX: number;
  previewLightY: number;
  isTilemapEditorOpen: boolean;
  isHistoryPanelOpen: boolean;
  isComparingBefore: boolean;
  leftHandedLayout: boolean;

  // Texto Pixel Art, Paleta Viva e Áudio na Timeline (v3.3.0)
  pixelTextValue: string;
  pixelTextFont: PixelFontId;
  pixelTextOutline: boolean;
  pixelTextShadow: boolean;
  livePaletteRemap: boolean;
  timelineAudioName: string | null;
  timelineAudioPeaks: number[];
  timelineAudioDurationMs: number;

  // Pacote Completo v3.5.0 (Spray, Value Check, Velocidade, Onion Tint, Retro Limit, Ctrl+K)
  sprayDensity: number;
  activeBuiltinStampId: string | null;
  builtinStampUseActiveColor: boolean;
  valueCheckMode: boolean;
  playbackSpeed: PlaybackSpeedRate;
  onionSkinTintPreset: OnionSkinTintPresetId;
  retroConsoleProfile: RetroConsoleProfileId;
  isCommandPaletteOpen: boolean;

  // Pacote Completo v3.6.0 (Zen Mode, Grades Perspectiva, Daltonismo, Carimbos Salvos)
  zenMode: boolean;
  tileGridOverlaySize: TileGridOverlaySize;
  showRuleOfThirds: boolean;
  perspectiveGuideMode: PerspectiveGuideMode;
  colorBlindnessMode: ColorBlindnessMode;
  savedCustomStamps: SavedCustomStamp[];

  // Ferramentas, Seleções, Simetria e Cores (Fase 6 + v3.2.0)
  activeTool: ToolId;
  brushSize: number;
  pixelPerfect: boolean;
  brushInkMode: BrushInkMode;
  gradientMode: GradientMode;
  gradientDither: boolean;
  curveBendPercent: number;
  fillTolerance: number;
  hasCustomBrush: boolean;
  customBrushSize: { width: number; height: number } | null;
  shapeFilled: boolean;
  symmetryMode: SymmetryMode;
  symmetryAxisX: number | null;
  symmetryAxisY: number | null;
  selectionRect: DirtyRect | null;
  selectionInverted: boolean;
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
  showIsometricGrid: boolean;
  tilemapMode: boolean;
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
  galleryProjects: ProjectGalleryItem[];

  // Conversor Imagem Real -> Pixel Art & Guia de Referência (Do Lado / Por Baixo)
  referenceImage: ReferenceImageState;
  referenceDrawSettings: ReferenceDrawSettings;
  referenceAutoDrawProgress: ReferenceAutoDrawProgress;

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
  sampleReferenceColorAt: (x: number, y: number, button?: 'primary' | 'secondary') => void;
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
    filePath?: string,
    backgroundColor?: RGBA | null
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
  setLocale: (locale: AppLocale) => void;
  toggleLocale: () => void;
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
  setPixelPerfect: (enabled: boolean) => void;
  togglePixelPerfect: () => void;
  setBrushInkMode: (mode: BrushInkMode) => void;
  setGradientMode: (mode: GradientMode) => void;
  setGradientDither: (enabled: boolean) => void;
  setCurveBendPercent: (bend: number) => void;
  setFillTolerance: (tolerance: number) => void;
  captureSelectionAsCustomBrush: () => boolean;
  clearCustomBrush: () => void;
  setShapeFilled: (filled: boolean) => void;
  setSymmetryMode: (mode: SymmetryMode) => void;
  setSymmetryAxis: (axisX: number | null, axisY: number | null) => void;
  resetSymmetryAxis: () => void;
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
    scope?: 'cel' | 'frame' | 'document'
  ) => number;
  adjustHslColors: (options: {
    hueShiftDeg: number;
    satDelta: number;
    lightDelta: number;
    scope?: 'cel' | 'frame' | 'document';
  }) => number;
  generateColorRampToPalette: (steps?: 5 | 7, baseColor?: RGBA) => RGBA[];
  quantizeActiveCelColors: (maxColors: number) => RGBA[];

  // Ações de Seleção e Transformação (Fase 6 + v3.2.0)
  setSelectionRect: (rect: DirtyRect | null) => void;
  clearSelection: () => void;
  invertSelection: () => void;
  setPreviewBackdrop: (mode: PreviewBackdropMode) => void;
  togglePreviewCrtFilter: () => void;
  setPreviewDynamicLight: (enabled: boolean) => void;
  setPreviewLightPosition: (x: number, y: number) => void;
  setTilemapEditorOpen: (open: boolean) => void;
  setHistoryPanelOpen: (open: boolean) => void;
  setComparingBefore: (comparing: boolean) => void;
  captureCompareBaselineNow: () => void;
  jumpToHistoryIndex: (targetIndex: number) => void;
  applyTilemapMapAsProject: (buffer: PixelBuffer, name?: string) => void;
  setPixelTextOptions: (partial: {
    text?: string;
    font?: PixelFontId;
    outline?: boolean;
    shadow?: boolean;
  }) => void;
  stampPixelTextAt: (x: number, y: number, textOverride?: string) => boolean;
  rotateActiveRotSprite: (angleDeg: number) => boolean;
  scaleActiveRegion: (scalePercent: number) => boolean;
  applyQuickFinishFilter: (filter: 'drop_shadow' | 'glow' | 'double_outline') => boolean;
  cleanActiveOrphansAndJaggies: () => { orphansRemoved: number; jaggiesFixed: number };
  toggleLivePaletteRemap: () => void;
  remapPaletteColorLive: (colorIndex: number, newColor: RGBA) => number;
  toggleLeftHandedLayout: () => void;

  // Ações Pacote Completo v3.5.0
  setSprayDensity: (density: number) => void;
  selectBuiltinStamp: (stampId: string) => void;
  toggleBuiltinStampTintMode: () => void;
  applySelectiveOutlineToActive: () => boolean;
  toggleValueCheckMode: () => void;
  applyCombatFxPreset: (preset: CombatFxPresetId) => { ok: boolean; framesAdded: number };
  setPlaybackSpeed: (speed: PlaybackSpeedRate) => void;
  setOnionSkinTintPreset: (preset: OnionSkinTintPresetId) => void;
  setLayerPivot: (layerId: string, pivotX: number | null, pivotY: number | null) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setRetroConsoleProfile: (profile: RetroConsoleProfileId) => void;
  createProjectFromStarterTemplate: (templateId: string) => Promise<{ ok: boolean; error?: string }>;
  exportWindowsIco: () => Promise<{ ok: boolean; icoBytes?: Uint8Array; fileName?: string; error?: string }>;
  exportEmotesKit: () => Promise<{ ok: boolean; items?: EmoteExportItem[]; error?: string }>;
  exportSpriteSvg: (scale?: number) => string;
  exportSpriteCss: (pixelSize?: number) => string;
  exportSpriteCode: (format: SpriteCodeFormat) => string;

  // Ações Pacote Completo v3.6.0
  toggleZenMode: () => void;
  setTileGridOverlaySize: (size: TileGridOverlaySize) => void;
  toggleRuleOfThirds: () => void;
  setPerspectiveGuideMode: (mode: PerspectiveGuideMode) => void;
  setColorBlindnessMode: (mode: ColorBlindnessMode) => void;
  transformCustomBrush: (action: CustomBrushTransformAction) => boolean;
  saveCurrentCustomBrushToLibrary: (name?: string) => SavedCustomStamp | null;
  selectSavedCustomStamp: (stampId: string) => boolean;
  deleteSavedCustomStamp: (stampId: string) => void;
  shearActiveRegion: (shearXPercent: number, shearYPercent: number) => boolean;
  squashStretchActiveRegion: (scaleXPercent: number, scaleYPercent: number) => boolean;
  generateAmbientVfxLayer: (preset: AmbientVfxPresetId) => { ok: boolean; framesCount: number };
  exportShowcaseCardPng: () => Promise<{
    ok: boolean;
    pngBytes?: Uint8Array;
    fileName?: string;
    width?: number;
    height?: number;
  }>;
  generateHarmonyPalettePreset: (mode: ColorHarmonyMode) => PalettePreset;
  mergeUsedColorWithNearest: (targetColor: RGBA) => number;
  loadTimelineAudioBytes: (
    bytes: Uint8Array,
    fileName: string
  ) => { ok: boolean; durationMs: number; peaksCount: number };
  clearTimelineAudio: () => void;
  exportNormalMapPng: () => Promise<{
    ok: boolean;
    pngBytes?: Uint8Array;
    filePath?: string;
    error?: string;
  }>;
  exportGameDevBundle: (preset?: EngineExportPreset) => Promise<{
    ok: boolean;
    bundle?: GameDevExportBundle;
    error?: string;
  }>;
  exportStudioBackupJson: () => string;
  importStudioBackupJson: (rawJson: string) => {
    ok: boolean;
    projectsImported: number;
    palettesImported: number;
    error?: string;
  };
  selectByColorAt: (x: number, y: number) => DirtyRect | null;
  copySelection: () => boolean;
  cutSelection: () => boolean;
  deleteSelection: () => boolean;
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
  toggleIsometricGrid: () => void;
  toggleTilemapMode: () => void;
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
  toggleLayerAlphaLock: (layerId: string) => void;
  toggleLayerClippingMask: (layerId: string) => void;
  setLayerGroup: (layerId: string, groupId: string | null) => void;
  toggleGroupVisibility: (groupId: string) => void;
  toggleLayerLinked: (layerId: string) => void;
  applyTweenAnimationPreset: (
    preset: TweenAnimationPreset,
    frameCount?: number
  ) => { ok: boolean; frameCount: number };
  setLayerOpacity: (layerId: string, opacity: number) => void;
  setLayerBlendMode: (layerId: string, blendMode: LayerSummary['blendMode']) => void;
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
    filePath?: string,
    scale?: number,
    backgroundColor?: RGBA | null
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
    scale?: number,
    backgroundColor?: RGBA | null
  ) => Promise<{ ok: boolean; items?: PngSequenceItem[]; error?: string }>;
  exportTimelapseGif: (
    scale?: number,
    backgroundColor?: RGBA | null
  ) => Promise<{ ok: boolean; gifBytes?: Uint8Array; frameCount?: number; filePath?: string; error?: string }>;
  importAnimatedGifBytes: (
    gifBytes: Uint8Array,
    name?: string
  ) => { ok: boolean; frameCount?: number; error?: string };
  importSpritesheetPngBytes: (
    pngBytes: Uint8Array,
    cols: number,
    rows: number,
    name?: string
  ) => { ok: boolean; frameCount?: number; error?: string };
  saveCurrentToGallery: () => ProjectGalleryItem;
  openProjectFromGallery: (id: string) => { ok: boolean; error?: string };
  duplicateGalleryEntry: (id: string) => void;
  deleteGalleryEntry: (id: string) => void;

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
  updateReferenceDrawSettings: (partial: Partial<ReferenceDrawSettings>) => void;
  drawReferenceToCanvas: (overrideSettings?: Partial<ReferenceDrawSettings>) => boolean;
  startAnimatedReferenceAutoDraw: (overrideSettings?: Partial<ReferenceDrawSettings>) => boolean;
  finishAnimatedReferenceAutoDraw: () => boolean;
  cancelAnimatedReferenceAutoDraw: () => void;
  applyReferenceAsEditableLayer: () => boolean;
  clearReferenceImage: () => void;
}

export type EditorSliceCreator<T extends Partial<EditorState>> = StateCreator<
  EditorState,
  [],
  [],
  T
>;
