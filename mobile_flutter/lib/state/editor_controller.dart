import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import '../core/app_i18n.dart';
import '../core/aseprite_codec.dart';
import '../core/assistants_engine.dart';
import '../core/autosave_service.dart';
import '../core/gif_codec.dart';
import '../core/pdi_engine.dart';
import '../core/pixel_buffer.dart';
import '../core/png_spritesheet_exporter.dart';
import '../core/pro_tools.dart';
import '../core/project_gallery.dart';
import '../core/reference_auto_draw.dart';
import '../core/sprite_document.dart';
import '../core/studio_v33_engines.dart';
import '../core/studio_v35_engines.dart';
import '../core/studio_v36_engines.dart';

enum WorkspaceMode { draw, animate, assist }

enum ReferenceDisplayMode { off, underlay, sideBySide, both }

enum ReferenceSourceMode { pixelated, original }

enum PlaybackDirection { forward, reverse, pingPong }

enum MobileToolId {
  pencil,
  eraser,
  eyedropper,
  fill,
  gradient,
  line,
  curve,
  rectangle,
  ellipse,
  polygon,
  text,
  selectRect,
  lasso,
  magicWand,
  move,
}

class HistoryEntry {
  final String label;
  final SpriteDocumentSnapshot? before;
  final SpriteDocumentSnapshot? after;
  final String? celLayerId;
  final String? celFrameId;
  final Uint8List? celBeforeBytes;
  final Uint8List? celAfterBytes;

  HistoryEntry.snapshot({
    required this.label,
    required SpriteDocumentSnapshot beforeSnap,
    required SpriteDocumentSnapshot afterSnap,
  })  : before = beforeSnap,
        after = afterSnap,
        celLayerId = null,
        celFrameId = null,
        celBeforeBytes = null,
        celAfterBytes = null;

  HistoryEntry.celPatch({
    required this.label,
    required String layerId,
    required String frameId,
    required Uint8List beforeBytes,
    required Uint8List afterBytes,
  })  : before = null,
        after = null,
        celLayerId = layerId,
        celFrameId = frameId,
        celBeforeBytes = beforeBytes,
        celAfterBytes = afterBytes;

  int get estimatedBytes {
    if (celBeforeBytes != null && celAfterBytes != null) {
      return celBeforeBytes!.lengthInBytes + celAfterBytes!.lengthInBytes + 128;
    }
    return (before?.estimatedBytes ?? 0) + (after?.estimatedBytes ?? 0);
  }
}

class EditorController extends ChangeNotifier {
  static const int maxHistoryEntries = 60;
  static const int maxHistoryBytes = 48 * 1024 * 1024; // 48 MB
  static int _idCounter = 1;
  static String _nextId(String prefix) =>
      '$prefix-${DateTime.now().millisecondsSinceEpoch}-${_idCounter++}';
  late SpriteDocument document;
  List<PalettePreset> palettes =
      kDefaultPalettes.map((p) => p.clone()).toList();

  WorkspaceMode workspaceMode = WorkspaceMode.draw;
  MobileAppLocale locale = MobileAppLocale.ptBr;
  bool isDarkTheme = true;

  bool get isEnglish => locale == MobileAppLocale.enUs;
  String tr(String ptBr, String enUs) => trMobile(locale, ptBr, enUs);

  void setLocale(MobileAppLocale next) {
    if (locale == next) return;
    locale = next;
    statusMessage = next == MobileAppLocale.enUs
        ? 'Language switched to English (US).'
        : 'Idioma alterado para Português (Brasil).';
    feedbackRevision++;
    notifyListeners();
  }

  void toggleLocale() {
    setLocale(
      locale == MobileAppLocale.ptBr
          ? MobileAppLocale.enUs
          : MobileAppLocale.ptBr,
    );
  }
  MobileToolId activeTool = MobileToolId.pencil;
  int brushSize = 1;
  MobileBrushInkMode brushInkMode = MobileBrushInkMode.normal;
  MobileGradientMode gradientMode = MobileGradientMode.linear;
  bool gradientDither = true;
  int curveBendPercent = 35;
  int fillTolerance = 0;
  PixelBuffer? customBrushBuffer;
  bool get hasCustomBrush => customBrushBuffer != null;
  bool pixelPerfect = false;
  bool shapeFilled = false;
  SymmetryMode symmetryMode = SymmetryMode.none;
  double? symmetryAxisX;
  double? symmetryAxisY;
  bool selectionInverted = false;
  MobilePreviewBackdrop previewBackdrop = MobilePreviewBackdrop.checker;
  bool previewCrtFilter = false;
  bool previewDynamicLight = false;
  double previewLightX = 0.25;
  double previewLightY = 0.25;

  // Estado Pacote Completo v3.5.0
  int sprayDensity = 35;
  String? activeBuiltinStampId;
  bool builtinStampUseActiveColor = false;
  bool valueCheckMode = false;
  double playbackSpeed = 1.0; // 0.25, 0.5, 1.0, 2.0
  MobileOnionTintPreset onionSkinTintPreset = MobileOnionTintPreset.classic;
  MobileRetroConsoleProfile retroConsoleProfile = MobileRetroConsoleProfile.none;

  // Estado Pacote Completo v3.6.0
  bool zenMode = false;
  int tileGridOverlaySize = 0; // 0, 8, 16, 32
  bool showRuleOfThirds = false;
  MobilePerspectiveGuide perspectiveGuide = MobilePerspectiveGuide.none;
  MobileColorBlindnessMode colorBlindnessMode = MobileColorBlindnessMode.none;
  final List<MobileSavedCustomStamp> savedCustomStamps = [];
  bool leftHandedMode = false;
  List<String> thumbQuickActions = [
    'undo',
    'eyedropper',
    'alphaLock',
    'swapColors',
  ];
  String pixelTextValue = 'PIXEL';
  MobilePixelFontId pixelTextFont = MobilePixelFontId.f5x7;
  bool pixelTextOutline = false;
  bool pixelTextShadow = false;
  bool livePaletteRemap = false;
  String? timelineAudioName;
  List<double> timelineAudioPeaks = [];
  int timelineAudioDurationMs = 0;
  final List<math.Point<int>> _lassoPoints = [];
  Uint8List? selectionPolygonMask;
  bool isComparingBefore = false;
  PixelBuffer? compareBaselineBuffer;
  bool panGestureMode = false;
  bool showIsometricGrid = false;
  bool tilemapMode = false;
  bool showFingerLoupe = true;
  final List<math.Point<int>> _strokeRawPoints = [];
  final Set<int> _strokeShadedPixels = {};
  final List<MobileGalleryProjectItem> galleryProjects = [];

  RGBA primaryColor = const RGBA(245, 158, 11);
  RGBA secondaryColor = const RGBA(18, 19, 26);

  String activeLayerId = 'layer-1';
  String activeFrameId = 'frame-1';

  double zoomScale = 10.0;
  Offset panOffset = Offset.zero;
  bool showGrid = true;
  bool showOnionSkin = false;

  bool isPlaying = false;
  bool loopPlayback = true;
  PlaybackDirection playbackDirection = PlaybackDirection.forward;
  int _pingPongDelta = 1;
  bool showLivePreview = false;
  int livePreviewScale = 2;
  Timer? _playbackTimer;

  // Seleção retangular & área de transferência de pixels (Paridade Desktop)
  DirtyRect? selectionRect;
  PixelBuffer? _selectionClipboard;
  bool get hasSelection => selectionRect != null;
  bool get hasSelectionClipboard => _selectionClipboard != null;

  String statusMessage = 'Studio Pixel Art Mobile pronto — Toque para desenhar ou use pinça (2 dedos) para Zoom.';
  int feedbackRevision = 0;
  int renderRevision = 1;
  int referenceRevision = 0;
  List<PixelIssue> lastIssues = [];

  PixelBuffer? _cachedComposited;
  String? _cachedCompositedFrameId;
  int _cachedCompositedRev = -1;

  PixelBuffer? _cachedOnion;
  String? _cachedOnionFrameId;
  int _cachedOnionRev = -1;
  bool _cachedOnionEnabled = false;

  PixelBuffer? _cachedCroppedOriginalRef;
  List<ReferencePaletteSwatch> _cachedRefPaletteBreakdown = const [];
  int _cachedRefPaletteRev = -1;

  // Configurações & Estado do Auto-Desenho da Referência (Pacote Completo v2.3.0)
  MobileReferenceDrawTarget referenceDrawTarget =
      MobileReferenceDrawTarget.newLayer;
  bool referenceApplyToAllFrames = false;
  bool referenceHideUnderlayAfterDraw = true;
  bool referenceAutoDrawOnImport = false;
  bool referenceExtractPaletteOnDraw = false;
  MobileReferenceAutoDrawOrder referenceAutoDrawOrder =
      MobileReferenceAutoDrawOrder.artistic;
  int referenceStampScalePercent = 100;
  int referenceStampOffsetXPercent = 50;
  int referenceStampOffsetYPercent = 50;

  bool isAutoDrawingReference = false;
  int autoDrawDrawnPixels = 0;
  int autoDrawTotalPixels = 0;
  String autoDrawCurrentHex = '#000000';
  String autoDrawStageLabel = '';
  Timer? _autoDrawTimer;
  SpriteDocumentSnapshot? _autoDrawBefore;
  List<AutoDrawPixelStep> _autoDrawSteps = const [];
  int _autoDrawCursor = 0;
  List<String> _autoDrawTargetFrameIds = const [];
  String? _autoDrawSingleLayerId;
  ({String outline, String shading, String base})? _autoDrawSeparatedIds;
  String _autoDrawFinalActiveLayerId = '';
  String _autoDrawCommandLabel = '';
  bool _autoDrawHideUnderlay = true;
  bool _autoDrawExtractPalette = false;

  List<ReferencePaletteSwatch> get referencePaletteBreakdown {
    final pix = referencePixelatedBuffer;
    if (!hasReferenceImage || pix == null) return const [];
    if (_cachedRefPaletteRev != referenceRevision) {
      _cachedRefPaletteBreakdown =
          ReferenceAutoDrawEngine.extractPaletteBreakdown(pix, maxEntries: 64);
      _cachedRefPaletteRev = referenceRevision;
    }
    return _cachedRefPaletteBreakdown;
  }

  // Estado do Conversor Imagem Real -> Pixel Art & Guia de Referência (Do Lado / Por Baixo)
  bool hasReferenceImage = false;
  String referenceImageName = '';
  PixelBuffer? referenceOriginalBuffer;
  PixelBuffer? referencePixelatedBuffer;
  ReferenceDisplayMode referenceDisplayMode = ReferenceDisplayMode.both;
  ReferenceSourceMode referenceSourceMode = ReferenceSourceMode.pixelated;
  double referenceOpacity = 0.45;
  bool referenceUsePalette = false;
  bool referenceDithering = false;
  bool referenceRemoveBg = false;
  bool referenceCleanupOrphans = true;
  bool referenceAutoOutline = false;
  String referencePresetId = 'clean_sprite';
  double referenceCropCenterX = 0.5;
  double referenceCropCenterY = 0.5;
  double referenceCropZoom = 1.0;
  MobilePdiOptions referencePdiOptions = const MobilePdiOptions();

  // Autosave em disco e recuperação de falhas
  final MobileAutosaveService autosaveService;
  MobileAutosaveEntry? availableDiskRecovery;

  ({int x, int y, int width, int height})? get effectiveCropRect {
    final orig = referenceOriginalBuffer;
    if (orig == null) return null;
    return AssistantsEngine.computeAspectLockedCropRect(
      srcWidth: orig.width,
      srcHeight: orig.height,
      targetWidth: width,
      targetHeight: height,
      zoom: referenceCropZoom,
      normCenterX: referenceCropCenterX,
      normCenterY: referenceCropCenterY,
    );
  }

  final List<HistoryEntry> _undoStack = [];
  final List<HistoryEntry> _redoStack = [];

  Uint8List? _pendingStrokeCelBefore;
  String? _pendingStrokeLayerId;
  String? _pendingStrokeFrameId;
  math.Point<int>? _strokeStartPt;
  math.Point<int>? _lastStrokePt;
  PixelBuffer? previewOverlayBuffer;

  EditorController({MobileAutosaveService? autosaveService})
      : autosaveService = autosaveService ?? MobileAutosaveService() {
    _initDefaultProject();
  }

  void _initDefaultProject() {
    final l1 = LayerModel(id: 'layer-1', name: 'Camada 1');
    final f1 = FrameModel(id: 'frame-1', index: 0, durationMs: 100);

    document = SpriteDocument(
      id: 'doc-mobile-init',
      name: 'Novo_Projeto_01',
      width: 32,
      height: 32,
      activePaletteId: palettes.first.id,
      layers: [l1],
      frames: [f1],
      cels: {},
      tags: [],
    );

    document.getOrCreateCel('layer-1', 'frame-1');
  }

  int get width => document.width;
  int get height => document.height;
  bool get canUndo => _undoStack.isNotEmpty;
  bool get canRedo => _redoStack.isNotEmpty;
  int get undoCount => _undoStack.length;
  int get redoCount => _redoStack.length;
  int get historyEstimatedBytes =>
      _undoStack.fold<int>(0, (s, e) => s + e.estimatedBytes) +
      _redoStack.fold<int>(0, (s, e) => s + e.estimatedBytes);

  PalettePreset get activePalette =>
      palettes.firstWhere((p) => p.id == document.activePaletteId,
          orElse: () => palettes.first);

  LayerModel get activeLayer => document.layers.firstWhere(
        (l) => l.id == activeLayerId,
        orElse: () => document.layers.first,
      );

  FrameModel get activeFrame => document.frames.firstWhere(
        (f) => f.id == activeFrameId,
        orElse: () => document.frames.first,
      );

  PixelBuffer get activeCelBuffer =>
      document.getOrCreateCel(activeLayerId, activeFrameId).buffer;

  PixelBuffer get compositedFrameBuffer {
    if (_cachedComposited != null &&
        _cachedCompositedRev == renderRevision &&
        _cachedCompositedFrameId == activeFrameId &&
        _cachedComposited!.width == width &&
        _cachedComposited!.height == height) {
      return _cachedComposited!;
    }
    final buf = document.compositeFrame(activeFrameId);
    _cachedComposited = buf;
    _cachedCompositedFrameId = activeFrameId;
    _cachedCompositedRev = renderRevision;
    return buf;
  }

  PixelBuffer get onionSkinBuffer {
    if (!showOnionSkin) {
      return PixelBuffer(width, height);
    }
    if (_cachedOnion != null &&
        _cachedOnionRev == renderRevision &&
        _cachedOnionFrameId == activeFrameId &&
        _cachedOnionEnabled == showOnionSkin &&
        _cachedOnion!.width == width &&
        _cachedOnion!.height == height) {
      return _cachedOnion!;
    }
    final tintMeta = kOnionSkinTintPresets[onionSkinTintPreset]!;
    final buf = document.renderOnionSkin(
      activeFrameId,
      prevTint: tintMeta.prevTint,
      nextTint: tintMeta.nextTint,
    );
    _cachedOnion = buf;
    _cachedOnionFrameId = activeFrameId;
    _cachedOnionRev = renderRevision;
    _cachedOnionEnabled = showOnionSkin;
    return buf;
  }

  @override
  void notifyListeners() {
    renderRevision++;
    super.notifyListeners();
  }

  /// Notifica ouvintes de UI/viewport sem invalidar caches de pixels do canvas.
  void _notifyViewportOnly() {
    super.notifyListeners();
  }

  void _enforceHistoryBudget() {
    while (_undoStack.length > maxHistoryEntries) {
      _undoStack.removeAt(0);
    }
    int total = _undoStack.fold<int>(0, (s, e) => s + e.estimatedBytes);
    while (_undoStack.length > 1 && total > maxHistoryBytes) {
      final removed = _undoStack.removeAt(0);
      total -= removed.estimatedBytes;
    }
  }

  void _pushHistory(
    String label,
    SpriteDocumentSnapshot before,
    SpriteDocumentSnapshot after,
  ) {
    _undoStack.add(HistoryEntry.snapshot(
      label: label,
      beforeSnap: before,
      afterSnap: after,
    ));
    _redoStack.clear();
    _enforceHistoryBudget();
  }

  void _pushCelHistory(
    String label,
    String layerId,
    String frameId,
    Uint8List beforeBytes,
    Uint8List afterBytes,
  ) {
    _undoStack.add(HistoryEntry.celPatch(
      label: label,
      layerId: layerId,
      frameId: frameId,
      beforeBytes: beforeBytes,
      afterBytes: afterBytes,
    ));
    _redoStack.clear();
    _enforceHistoryBudget();
  }

  void undo() {
    if (_undoStack.isEmpty) {
      statusMessage = 'Nada para desfazer.';
      feedbackRevision++;
      notifyListeners();
      return;
    }
    final entry = _undoStack.removeLast();
    _redoStack.add(entry);
    if (entry.celBeforeBytes != null &&
        entry.celLayerId != null &&
        entry.celFrameId != null) {
      final cel = document.getOrCreateCel(entry.celLayerId!, entry.celFrameId!);
      if (cel.buffer.data.length == entry.celBeforeBytes!.length) {
        cel.buffer.data.setAll(0, entry.celBeforeBytes!);
      }
      activeLayerId = entry.celLayerId!;
      activeFrameId = entry.celFrameId!;
    } else if (entry.before != null) {
      final prevW = document.width;
      final prevH = document.height;
      document.restoreSnapshot(entry.before!);
      activeLayerId = entry.before!.activeLayerId;
      activeFrameId = entry.before!.activeFrameId;
      if ((prevW != document.width || prevH != document.height) &&
          referenceOriginalBuffer != null) {
        _recomputeReferencePixelArt();
      }
    }
    statusMessage = 'Desfeito: ${entry.label}';
    feedbackRevision++;
    notifyListeners();
  }

  void redo() {
    if (_redoStack.isEmpty) {
      statusMessage = 'Nada para refazer.';
      feedbackRevision++;
      notifyListeners();
      return;
    }
    final entry = _redoStack.removeLast();
    _undoStack.add(entry);
    if (entry.celAfterBytes != null &&
        entry.celLayerId != null &&
        entry.celFrameId != null) {
      final cel = document.getOrCreateCel(entry.celLayerId!, entry.celFrameId!);
      if (cel.buffer.data.length == entry.celAfterBytes!.length) {
        cel.buffer.data.setAll(0, entry.celAfterBytes!);
      }
      activeLayerId = entry.celLayerId!;
      activeFrameId = entry.celFrameId!;
    } else if (entry.after != null) {
      final prevW = document.width;
      final prevH = document.height;
      document.restoreSnapshot(entry.after!);
      activeLayerId = entry.after!.activeLayerId;
      activeFrameId = entry.after!.activeFrameId;
      if ((prevW != document.width || prevH != document.height) &&
          referenceOriginalBuffer != null) {
        _recomputeReferencePixelArt();
      }
    }
    statusMessage = 'Refeito: ${entry.label}';
    feedbackRevision++;
    notifyListeners();
  }

  void createNewProject({
    required String name,
    required int newWidth,
    required int newHeight,
    String? paletteId,
  }) {
    stopPlayback();
    final w = newWidth.clamp(1, 2048);
    final h = newHeight.clamp(1, 2048);
    final lId = _nextId('layer');
    final fId = _nextId('frame');

    document = SpriteDocument(
      id: _nextId('doc'),
      name: name.trim().isEmpty ? 'Novo_Sprite' : name.trim(),
      width: w,
      height: h,
      activePaletteId: paletteId ?? document.activePaletteId,
      layers: [LayerModel(id: lId, name: 'Camada 1')],
      frames: [FrameModel(id: fId, index: 0, durationMs: 100)],
      cels: {},
      tags: [],
    );
    document.getOrCreateCel(lId, fId);

    activeLayerId = lId;
    activeFrameId = fId;
    _undoStack.clear();
    _redoStack.clear();
    lastIssues = [];
    previewOverlayBuffer = null;
    selectionRect = null;
    hasReferenceImage = false;
    referenceImageName = '';
    referenceOriginalBuffer = null;
    referencePixelatedBuffer = null;
    _cachedCroppedOriginalRef = null;
    referenceRevision++;
    referenceCropCenterX = 0.5;
    referenceCropCenterY = 0.5;
    referenceCropZoom = 1.0;
    panOffset = Offset.zero;
    final maxDim = math.max(w, h);
    zoomScale = maxDim <= 16
        ? 16.0
        : maxDim <= 32
            ? 10.0
            : maxDim <= 64
                ? 5.5
                : (300.0 / maxDim).clamp(0.15, 3.0);
    statusMessage = 'Projeto "${document.name}" ($w×$h) criado.';
    notifyListeners();
  }

  /// Redimensiona ou expande o canvas (ex.: 50x50 -> 75x75) preservando toda a arte desenhada.
  void resizeCanvas(
    int newWidth,
    int newHeight, {
    bool centerAnchor = false,
  }) {
    final targetW = newWidth.clamp(1, 2048);
    final targetH = newHeight.clamp(1, 2048);
    if (targetW == width && targetH == height) return;

    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    document.resizeCanvas(targetW, targetH, centerAnchor: centerAnchor);
    final after = document.captureSnapshot(activeLayerId, activeFrameId);

    _pushHistory(
      'Expandir Canvas (${before.width}×${before.height} → $targetW×$targetH)',
      before,
      after,
    );
    if (referenceOriginalBuffer != null) {
      _recomputeReferencePixelArt();
    }
    statusMessage =
        'Canvas expandido de ${before.width}×${before.height} para $targetW×${targetH}px.';
    notifyListeners();
  }

  void setWorkspaceMode(WorkspaceMode mode) {
    workspaceMode = mode;
    _notifyViewportOnly();
  }

  void toggleTheme() {
    isDarkTheme = !isDarkTheme;
    _notifyViewportOnly();
  }

  void setActiveTool(MobileToolId tool) {
    final hadPending = _pendingStrokeCelBefore != null;
    final hadOverlay = previewOverlayBuffer != null;
    if (hadPending) {
      cancelPendingStroke();
    }
    activeTool = tool;
    panGestureMode = false;
    previewOverlayBuffer = null;
    statusMessage = 'Ferramenta: ${tool.name.toUpperCase()}';
    feedbackRevision++;
    if (hadPending || hadOverlay) {
      notifyListeners();
    } else {
      _notifyViewportOnly();
    }
  }

  void togglePanMode() {
    panGestureMode = !panGestureMode;
    statusMessage = panGestureMode
        ? 'Modo Pan (Mão) ativo: arraste para mover o canvas.'
        : 'Modo Desenho ativo.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setBrushSize(int size) {
    brushSize = size.clamp(1, 8);
    statusMessage = 'Tamanho do pincel: ${brushSize}px';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setBrushInkMode(MobileBrushInkMode mode) {
    brushInkMode = mode;
    final label = switch (mode) {
      MobileBrushInkMode.normal => 'Normal',
      MobileBrushInkMode.shadeLighten => 'Luz + (Rampa/Hue-Shift)',
      MobileBrushInkMode.shadeDarken => 'Sombra - (Rampa/Hue-Shift)',
      MobileBrushInkMode.dither50 => 'Dither 50% (Xadrez)',
      MobileBrushInkMode.dither25 => 'Dither 25% (Bayer 4×4)',
      MobileBrushInkMode.dither75 => 'Dither 75% (Bayer 4×4)',
      MobileBrushInkMode.spray => 'Spray / Aerógrafo (Texturas)',
      MobileBrushInkMode.liveOutline => 'Contorno ao Vivo (Primária + Borda)',
      MobileBrushInkMode.colorEraser => 'Borracha por Cor (Só Primária)',
    };
    statusMessage = 'Modo de tinta: $label.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  bool captureSelectionAsCustomBrush() {
    final rect = selectionRect ??
        DirtyRect(x: 0, y: 0, width: width, height: height);
    final sub = activeCelBuffer.extractSubRect(
      rect.x,
      rect.y,
      rect.width,
      rect.height,
    );
    var hasOpaque = false;
    for (int i = 3; i < sub.data.length; i += 4) {
      if (sub.data[i] > 0) {
        hasOpaque = true;
        break;
      }
    }
    if (!hasOpaque) {
      statusMessage = 'Área vazia — desenhe algo antes de criar o Carimbo.';
      feedbackRevision++;
      _notifyViewportOnly();
      return false;
    }
    customBrushBuffer = sub;
    activeBuiltinStampId = null;
    activeTool = MobileToolId.pencil;
    panGestureMode = false;
    statusMessage =
        'Carimbo capturado (${sub.width}×${sub.height}px)! Toque para carimbar.';
    feedbackRevision++;
    _notifyViewportOnly();
    return true;
  }

  void clearCustomBrush() {
    customBrushBuffer = null;
    activeBuiltinStampId = null;
    statusMessage = 'Carimbo limpo — voltando ao Lápis padrão.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  // --- Pacote Completo v3.5.0 ---
  void setSprayDensity(int density) {
    sprayDensity = density.clamp(5, 90);
    statusMessage = tr('Densidade do Spray: $sprayDensity%', 'Spray Density: $sprayDensity%');
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void selectBuiltinStamp(String stampId) {
    final preset = kBuiltinStampLibrary.firstWhere(
      (s) => s.id == stampId,
      orElse: () => kBuiltinStampLibrary.first,
    );
    final buf = StudioV35Engines.renderBuiltinStampBuffer(
      preset.id,
      primaryColor,
      secondaryColor,
      useActiveColorTint: builtinStampUseActiveColor,
    );
    customBrushBuffer = buf;
    activeBuiltinStampId = preset.id;
    activeTool = MobileToolId.pencil;
    panGestureMode = false;
    statusMessage = tr(
      'Carimbo "${preset.labelPt}" (${buf.width}×${buf.height}px) ativo!',
      'Stamp "${preset.labelEn}" (${buf.width}×${buf.height}px) active!',
    );
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void toggleBuiltinStampTintMode() {
    builtinStampUseActiveColor = !builtinStampUseActiveColor;
    if (activeBuiltinStampId != null) {
      customBrushBuffer = StudioV35Engines.renderBuiltinStampBuffer(
        activeBuiltinStampId!,
        primaryColor,
        secondaryColor,
        useActiveColorTint: builtinStampUseActiveColor,
      );
    }
    statusMessage = builtinStampUseActiveColor
        ? tr(
            'Carimbos: tingidos com a sua Cor Ativa (5 tons hue-shifted)!',
            'Stamps: tinted with your Active Color (5 hue-shifted tones)!',
          )
        : tr(
            'Carimbos: cores artísticas 16-bit originais restauradas!',
            'Stamps: original 16-bit artistic colors restored!',
          );
    feedbackRevision++;
    _notifyViewportOnly();
  }

  bool applySelectiveOutlineToActive() {
    if (activeLayer.locked || !activeLayer.visible) return false;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final outlined = StudioV35Engines.applySelectiveColoredOutline(activeCelBuffer);
    activeCelBuffer.data.setAll(0, outlined.data);
    _pushCelHistory(
      'Contorno Colorido (Selout)',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    statusMessage = tr(
      'Contorno Colorido Inteligente (Selout) aplicado!',
      'Smart Colored Outline (Selout) applied!',
    );
    feedbackRevision++;
    notifyListeners();
    return true;
  }

  void toggleValueCheckMode() {
    valueCheckMode = !valueCheckMode;
    statusMessage = valueCheckMode
        ? tr('Value Check (Escala de Cinza P&B) ATIVO!', 'Value Check (Grayscale B&W) ON!')
        : tr('Value Check desativado.', 'Value Check OFF.');
    feedbackRevision++;
    notifyListeners();
  }

  ({bool ok, int framesAdded}) applyCombatFxPreset(MobileCombatFxPreset preset) {
    if (activeLayer.locked || !activeLayer.visible) {
      return (ok: false, framesAdded: 0);
    }
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final fxFrames = StudioV35Engines.generateCombatFxFrames(
      activeCelBuffer,
      preset,
      primaryColor,
    );
    if (fxFrames.isEmpty) return (ok: false, framesAdded: 0);
    activeCelBuffer.data.setAll(0, fxFrames.first.buffer.data);
    activeFrame.durationMs = fxFrames.first.durationMs;
    int added = 0;
    for (int i = 1; i < fxFrames.length; i++) {
      final fId = _nextId('frame-fx-$i');
      document.frames.add(
        FrameModel(
          id: fId,
          index: document.frames.length,
          durationMs: fxFrames[i].durationMs,
        ),
      );
      final cel = document.getOrCreateCel(activeLayerId, fId);
      cel.buffer.data.setAll(0, fxFrames[i].buffer.data);
      added++;
    }
    for (int i = 0; i < document.frames.length; i++) {
      document.frames[i].index = i;
    }
    _pushHistory(
      'Combate FX (${preset.name})',
      before,
      document.captureSnapshot(activeLayerId, activeFrameId),
    );
    statusMessage = tr(
      'Efeito Combate FX gerado com ${fxFrames.length} quadros!',
      'Combat FX generated with ${fxFrames.length} frames!',
    );
    feedbackRevision++;
    notifyListeners();
    return (ok: true, framesAdded: added);
  }

  void setPlaybackSpeed(double speed) {
    playbackSpeed = speed.clamp(0.25, 2.0);
    statusMessage = tr('Velocidade da prévia: ${playbackSpeed}x', 'Preview speed: ${playbackSpeed}x');
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void cyclePlaybackSpeed() {
    const speeds = [0.25, 0.5, 1.0, 2.0];
    final idx = speeds.indexWhere((s) => (s - playbackSpeed).abs() < 0.01);
    final next = speeds[(idx + 1) % speeds.length];
    setPlaybackSpeed(next);
  }

  void setOnionSkinTintPreset(MobileOnionTintPreset preset) {
    onionSkinTintPreset = preset;
    final meta = kOnionSkinTintPresets[preset]!;
    statusMessage = tr(
      'Casca de Cebola: ${meta.labelPt}',
      'Onion Skin Tint: ${meta.labelEn}',
    );
    feedbackRevision++;
    notifyListeners();
  }

  void cycleOnionSkinTintPreset() {
    const all = MobileOnionTintPreset.values;
    final next = all[(all.indexOf(onionSkinTintPreset) + 1) % all.length];
    setOnionSkinTintPreset(next);
  }

  void setLayerPivot(String layerId, int? pivotX, int? pivotY) {
    final idx = document.layers.indexWhere((l) => l.id == layerId);
    if (idx < 0) return;
    final layer = document.layers[idx];
    layer.pivotX = pivotX?.clamp(0, width - 1);
    layer.pivotY = pivotY?.clamp(0, height - 1);
    statusMessage = (layer.pivotX != null && layer.pivotY != null)
        ? tr(
            'Pivô de "${layer.name}" em (${layer.pivotX}, ${layer.pivotY}).',
            'Pivot of "${layer.name}" set to (${layer.pivotX}, ${layer.pivotY}).',
          )
        : tr(
            'Pivô de "${layer.name}" centralizado.',
            'Pivot of "${layer.name}" centered.',
          );
    feedbackRevision++;
    notifyListeners();
  }

  void setRetroConsoleProfile(MobileRetroConsoleProfile profile) {
    retroConsoleProfile = profile;
    final meta = kRetroConsoleProfiles.firstWhere((p) => p.id == profile);
    statusMessage = profile == MobileRetroConsoleProfile.none
        ? tr('Desafio Retrô desativado (cores livres).', 'Retro Challenge OFF (unlimited).')
        : tr('Desafio Retrô: ${meta.labelPt}', 'Retro Challenge: ${meta.labelEn}');
    feedbackRevision++;
    notifyListeners();
  }

  RetroConsoleEvaluation evaluateRetroConsoleStatus() =>
      StudioV35Engines.evaluateRetroConsoleLimit(
        compositedFrameBuffer,
        retroConsoleProfile,
      );

  void createProjectFromStarterTemplate(String templateId) {
    final tpl = kProjectStarterTemplates.firstWhere(
      (t) => t.id == templateId,
      orElse: () => kProjectStarterTemplates.first,
    );
    createNewProject(
      name: tpl.defaultProjectName,
      newWidth: tpl.width,
      newHeight: tpl.height,
    );
    if (tpl.enableTilemap) {
      tilemapMode = true;
      notifyListeners();
    }
  }

  Uint8List exportWindowsIcoBytes() {
    final bytes = StudioV35Engines.encodeMultiResIco(compositedFrameBuffer);
    statusMessage = tr(
      'Ícone Windows .ICO gerado (16/32/48/64/256px, ${bytes.length} bytes)!',
      'Windows .ICO generated (16/32/48/64/256px, ${bytes.length} bytes)!',
    );
    feedbackRevision++;
    _notifyViewportOnly();
    return bytes;
  }

  List<MobileEmoteExportItem> exportEmotesKit() {
    final items = StudioV35Engines.buildEmotesExportKit(compositedFrameBuffer, document.name);
    statusMessage = tr(
      'Kit Emotes pronto (${items.map((e) => '${e.size}px').join(', ')})!',
      'Emotes Kit ready (${items.map((e) => '${e.size}px').join(', ')})!',
    );
    feedbackRevision++;
    _notifyViewportOnly();
    return items;
  }

  String exportSpriteSvg({int scale = 8}) =>
      StudioV35Engines.exportSpriteToSvg(compositedFrameBuffer, scale: scale);

  String exportSpriteCss({int pixelSize = 4}) =>
      StudioV35Engines.exportSpriteToCssBoxShadow(compositedFrameBuffer, pixelSize: pixelSize);

  String exportSpriteCode(MobileSpriteCodeFormat format) =>
      StudioV35Engines.exportSpriteToCode(compositedFrameBuffer, format, varName: document.name);

  // --- Pacote Completo v3.6.0 ---
  void toggleZenMode() {
    zenMode = !zenMode;
    statusMessage = zenMode
        ? tr('Modo Foco (Tela Zen) ATIVO!', 'Zen Focus Mode ON!')
        : tr('Modo Foco desativado.', 'Zen Focus Mode OFF.');
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void cycleTileGridOverlaySize() {
    const steps = [0, 8, 16, 32];
    final next = steps[(steps.indexOf(tileGridOverlaySize) + 1) % steps.length];
    tileGridOverlaySize = next;
    statusMessage = next == 0
        ? tr('Grade de Tiles desativada.', 'Tile Grid OFF.')
        : tr('Grade de Tiles $next×${next}px ativa.', 'Tile Grid $next×${next}px ON.');
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void toggleRuleOfThirds() {
    showRuleOfThirds = !showRuleOfThirds;
    statusMessage = showRuleOfThirds
        ? tr('Regra dos Terços ativa.', 'Rule of Thirds ON.')
        : tr('Regra dos Terços ocultada.', 'Rule of Thirds OFF.');
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void cyclePerspectiveGuide() {
    const all = MobilePerspectiveGuide.values;
    perspectiveGuide = all[(all.indexOf(perspectiveGuide) + 1) % all.length];
    statusMessage = tr(
      'Perspectiva: ${perspectiveGuide.name}',
      'Perspective: ${perspectiveGuide.name}',
    );
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void cycleColorBlindnessMode() {
    const all = MobileColorBlindnessMode.values;
    colorBlindnessMode = all[(all.indexOf(colorBlindnessMode) + 1) % all.length];
    statusMessage = colorBlindnessMode == MobileColorBlindnessMode.none
        ? tr('Simulador de daltonismo desativado.', 'Color blindness sim OFF.')
        : tr('Daltonismo: ${colorBlindnessMode.name.toUpperCase()}', 'Color Blindness: ${colorBlindnessMode.name.toUpperCase()}');
    feedbackRevision++;
    notifyListeners();
  }

  void setColorBlindnessMode(MobileColorBlindnessMode mode) {
    colorBlindnessMode = mode;
    feedbackRevision++;
    notifyListeners();
  }

  bool transformCustomBrush(MobileCustomBrushTransform action) {
    if (customBrushBuffer == null) return false;
    customBrushBuffer = StudioV36Engines.transformCustomBrush(customBrushBuffer!, action);
    statusMessage = tr(
      'Carimbo transformado (${action.name} → ${customBrushBuffer!.width}×${customBrushBuffer!.height}px)!',
      'Stamp transformed (${action.name} → ${customBrushBuffer!.width}×${customBrushBuffer!.height}px)!',
    );
    feedbackRevision++;
    _notifyViewportOnly();
    return true;
  }

  MobileSavedCustomStamp? saveCurrentCustomBrushToLibrary({String? name}) {
    final buf = customBrushBuffer;
    if (buf == null) return null;
    final stamp = MobileSavedCustomStamp(
      id: _nextId('saved-stamp'),
      name: (name?.trim().isNotEmpty == true)
          ? name!.trim()
          : 'Carimbo ${savedCustomStamps.length + 1}',
      buffer: buf.clone(),
    );
    savedCustomStamps.insert(0, stamp);
    if (savedCustomStamps.length > 16) savedCustomStamps.removeLast();
    statusMessage = tr('Carimbo "${stamp.name}" salvo!', 'Stamp "${stamp.name}" saved!');
    feedbackRevision++;
    _notifyViewportOnly();
    return stamp;
  }

  bool selectSavedCustomStamp(String stampId) {
    final idx = savedCustomStamps.indexWhere((s) => s.id == stampId);
    if (idx < 0) return false;
    final s = savedCustomStamps[idx];
    customBrushBuffer = s.buffer.clone();
    activeBuiltinStampId = s.id;
    activeTool = MobileToolId.pencil;
    panGestureMode = false;
    statusMessage = tr('Carimbo salvo "${s.name}" ativo!', 'Saved stamp "${s.name}" active!');
    feedbackRevision++;
    _notifyViewportOnly();
    return true;
  }

  void deleteSavedCustomStamp(String stampId) {
    savedCustomStamps.removeWhere((s) => s.id == stampId);
    feedbackRevision++;
    _notifyViewportOnly();
  }

  bool shearActiveRegion(double shearXPercent, double shearYPercent) {
    if (activeLayer.locked || !activeLayer.visible) return false;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final dirty = StudioV36Engines.shearPixelBufferRegion(
      activeCelBuffer,
      shearXPercent,
      shearYPercent,
      region: selectionRect,
    );
    if (dirty == null) return false;
    _pushCelHistory(
      'Inclinar (${shearXPercent.round()}%, ${shearYPercent.round()}%)',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    statusMessage = tr('Inclinação aplicada!', 'Shear applied!');
    feedbackRevision++;
    notifyListeners();
    return true;
  }

  bool squashStretchActiveRegion(double scaleXPercent, double scaleYPercent) {
    if (activeLayer.locked || !activeLayer.visible) return false;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final dirty = StudioV36Engines.squashStretchPixelBufferRegion(
      activeCelBuffer,
      scaleXPercent,
      scaleYPercent,
      region: selectionRect,
    );
    if (dirty == null) return false;
    _pushCelHistory(
      'Squash/Stretch (${scaleXPercent.round()}×${scaleYPercent.round()}%)',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    statusMessage = tr('Squash & Stretch aplicado!', 'Squash & Stretch applied!');
    feedbackRevision++;
    notifyListeners();
    return true;
  }

  ({bool ok, int framesCount}) generateAmbientVfxLayer(MobileAmbientVfxPreset preset) {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final fxFrames = StudioV36Engines.generateAmbientVfxFrames(
      width,
      height,
      preset,
      primaryColor,
      sourceBuffer: preset == MobileAmbientVfxPreset.waterWave ? activeCelBuffer : null,
      frameCount: 6,
    );
    if (fxFrames.isEmpty) return (ok: false, framesCount: 0);

    while (document.frames.length < fxFrames.length) {
      final prevF = document.frames.last;
      final fId = _nextId('frame-vfx');
      document.frames.add(
        FrameModel(
          id: fId,
          index: document.frames.length,
          durationMs: fxFrames[document.frames.length].durationMs,
        ),
      );
      for (final l in document.layers) {
        final prevCel = document.getOrCreateCel(l.id, prevF.id);
        final newCel = document.getOrCreateCel(l.id, fId);
        newCel.buffer.data.setAll(0, prevCel.buffer.data);
      }
    }

    String targetLayerId = activeLayerId;
    if (preset != MobileAmbientVfxPreset.waterWave) {
      final newLId = _nextId('layer-vfx');
      final name = switch (preset) {
        MobileAmbientVfxPreset.rain => 'VFX Chuva',
        MobileAmbientVfxPreset.snow => 'VFX Neve',
        MobileAmbientVfxPreset.magicDust => 'VFX Poeira Mágica',
        MobileAmbientVfxPreset.waterWave => 'VFX Onda',
      };
      document.layers.insert(0, LayerModel(id: newLId, name: name));
      targetLayerId = newLId;
    }

    for (int i = 0; i < document.frames.length; i++) {
      final f = document.frames[i];
      final fx = fxFrames[i % fxFrames.length];
      final cel = document.getOrCreateCel(targetLayerId, f.id);
      cel.buffer.data.setAll(0, fx.buffer.data);
    }

    activeLayerId = targetLayerId;
    _pushHistory(
      'VFX Clima (${preset.name})',
      before,
      document.captureSnapshot(activeLayerId, activeFrameId),
    );
    statusMessage = tr(
      'VFX "${preset.name}" gerado (${document.frames.length} quadros)!',
      'VFX "${preset.name}" generated (${document.frames.length} frames)!',
    );
    feedbackRevision++;
    notifyListeners();
    return (ok: true, framesCount: document.frames.length);
  }

  ({Uint8List pngBytes, int width, int height}) exportShowcaseCardPng() {
    final frameBufs = document.frames.map((f) => document.compositeFrame(f.id)).toList();
    final res = StudioV36Engines.buildShowcaseCardPng(
      projectName: document.name,
      mainBuffer: compositedFrameBuffer,
      frameBuffers: frameBufs,
    );
    statusMessage = tr(
      'Ficha Showcase PNG gerada (${res.width}×${res.height}px)!',
      'Showcase Card PNG generated (${res.width}×${res.height}px)!',
    );
    feedbackRevision++;
    _notifyViewportOnly();
    return res;
  }

  PalettePreset generateHarmonyPalettePreset(MobileColorHarmonyMode mode) {
    final created = StudioV36Engines.generateHarmonyPalette(primaryColor, mode);
    palettes.add(created);
    document.activePaletteId = created.id;
    statusMessage = tr(
      'Paleta "${created.name}" (${created.colors.length} cores) gerada!',
      'Palette "${created.name}" (${created.colors.length} colors) generated!',
    );
    feedbackRevision++;
    _notifyViewportOnly();
    return created;
  }

  List<MobileUsedColorEntry> getUsedCanvasColors() =>
      StudioV36Engines.analyzeUsedCanvasColors(compositedFrameBuffer);

  int mergeUsedColorWithNearest(RGBA targetColor) {
    final used = getUsedCanvasColors();
    final nearest = StudioV36Engines.findNearestOtherColor(targetColor, used);
    if (nearest == null) return 0;
    return replaceColorGlobal(
      fromColor: targetColor,
      toColor: nearest,
      scope: MobileReplaceScope.frame,
    );
  }

  void toggleIsometricGrid() {
    showIsometricGrid = !showIsometricGrid;
    statusMessage = showIsometricGrid
        ? 'Grade Isométrica 2:1 ativada!'
        : 'Grade Isométrica 2:1 desativada.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setGradientMode(MobileGradientMode mode) {
    gradientMode = mode;
    statusMessage = 'Gradiente: ${mode == MobileGradientMode.linear ? "Linear" : "Radial"}.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void toggleGradientDither() {
    gradientDither = !gradientDither;
    statusMessage = gradientDither
        ? 'Gradiente Dither Bayer 4×4 ativado.'
        : 'Gradiente sólido suave ativado.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setCurveBendPercent(int bend) {
    curveBendPercent = bend.clamp(-100, 100);
    statusMessage = 'Curvatura Bézier: $curveBendPercent%.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setFillTolerance(int tolerance) {
    fillTolerance = tolerance.clamp(0, 64);
    statusMessage = 'Tolerância Balde/Varinha: $fillTolerance.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setSymmetryAxis(double? axisX, double? axisY) {
    symmetryAxisX = axisX?.clamp(0.0, (width - 1).toDouble());
    symmetryAxisY = axisY?.clamp(0.0, (height - 1).toDouble());
    statusMessage =
        'Eixo de simetria: X=${symmetryAxisX?.round() ?? "Centro"}, Y=${symmetryAxisY?.round() ?? "Centro"}.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void resetSymmetryAxis() {
    symmetryAxisX = null;
    symmetryAxisY = null;
    statusMessage = 'Eixo de simetria centralizado.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void toggleLayerAlphaLock(String layerId) {
    final idx = document.layers.indexWhere((l) => l.id == layerId);
    if (idx < 0) return;
    final layer = document.layers[idx];
    layer.alphaLocked = !layer.alphaLocked;
    statusMessage = layer.alphaLocked
        ? 'Alpha Lock ATIVO em "${layer.name}" — não pinta fora da silhueta!'
        : 'Alpha Lock desativado em "${layer.name}".';
    feedbackRevision++;
    notifyListeners();
  }

  void invertSelection() {
    if (selectionRect == null) {
      selectionRect = DirtyRect(x: 0, y: 0, width: width, height: height);
      selectionInverted = false;
      statusMessage = 'Seleção aplicada ao quadro inteiro.';
    } else {
      selectionInverted = !selectionInverted;
      statusMessage = selectionInverted
          ? 'Seleção invertida — edições afetam o exterior!'
          : 'Seleção restaurada para o interior.';
    }
    feedbackRevision++;
    _notifyViewportOnly();
  }

  int adjustHslColors({
    required double hueShiftDeg,
    required double satDelta,
    required double lightDelta,
    MobileReplaceScope scope = MobileReplaceScope.cel,
  }) {
    if (hueShiftDeg == 0 && satDelta == 0 && lightDelta == 0) return 0;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    int total = 0;

    void process(String lId, String fId) {
      final layer = document.layers.firstWhere((l) => l.id == lId);
      if (layer.locked) return;
      total += ProToolsEngine.adjustBufferHsl(
        document.getOrCreateCel(lId, fId).buffer,
        hueShiftDeg: hueShiftDeg,
        satDelta: satDelta,
        lightDelta: lightDelta,
        selectionRect: selectionRect,
        selectionInverted: selectionInverted,
      );
    }

    if (scope == MobileReplaceScope.cel) {
      process(activeLayerId, activeFrameId);
      _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    } else if (scope == MobileReplaceScope.frame) {
      for (final l in document.layers) {
        process(l.id, activeFrameId);
      }
    } else {
      for (final l in document.layers) {
        for (final f in document.frames) {
          process(l.id, f.id);
        }
      }
    }

    if (total > 0) {
      _pushHistory(
        'Skin HSL (H:${hueShiftDeg.round()}° S:${satDelta.round()}% L:${lightDelta.round()}%)',
        before,
        document.captureSnapshot(activeLayerId, activeFrameId),
      );
      statusMessage = 'Skin HSL aplicada ($total px alterados)!';
      feedbackRevision++;
      notifyListeners();
    }
    return total;
  }

  List<RGBA> generateColorRampToPalette({int steps = 5, RGBA? baseColor}) {
    final base = baseColor ?? primaryColor;
    final ramp = ProToolsEngine.generateHueShiftedRamp(base, steps: steps);
    for (final c in ramp) {
      if (!activePalette.colors.contains(c)) {
        activePalette.colors.add(c);
      }
    }
    statusMessage = 'Rampa Hue-Shifting de $steps cores adicionada à paleta!';
    feedbackRevision++;
    _notifyViewportOnly();
    return ramp;
  }

  bool applyTweenAnimationPreset(
    MobileTweenPreset preset, {
    int frameCount = 6,
  }) {
    bool hasPixels = false;
    for (int i = 3; i < activeCelBuffer.data.length; i += 4) {
      if (activeCelBuffer.data[i] > 0) {
        hasPixels = true;
        break;
      }
    }
    if (!hasPixels) {
      statusMessage = 'Desenhe na camada ativa antes de gerar Tweening.';
      feedbackRevision++;
      _notifyViewportOnly();
      return false;
    }

    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final generated = ProToolsEngine.generateTweenFrames(
      activeCelBuffer,
      preset,
      frameCount: frameCount,
    );
    final startIdx = math.max(
      0,
      document.frames.indexWhere((f) => f.id == activeFrameId),
    );
    while (document.frames.length < startIdx + generated.length) {
      final fId = _nextId('frame-tween');
      document.frames.add(FrameModel(
        id: fId,
        index: document.frames.length,
        durationMs: 110,
      ));
      for (final l in document.layers) {
        final cel = document.getOrCreateCel(l.id, fId);
        if (l.linkedAcrossFrames) {
          final src = document.getOrCreateCel(l.id, activeFrameId).buffer;
          cel.buffer.data.setAll(0, src.data);
        }
      }
    }
    for (int i = 0; i < generated.length; i++) {
      final targetFrame = document.frames[startIdx + i];
      final dst = document.getOrCreateCel(activeLayerId, targetFrame.id).buffer;
      dst.data.setAll(0, generated[i].data);
    }

    _pushHistory(
      'Tween ${preset.name} (${generated.length}f)',
      before,
      document.captureSnapshot(activeLayerId, activeFrameId),
    );
    statusMessage = 'Animação Tween (${preset.name}) gerada em ${generated.length} frames!';
    feedbackRevision++;
    notifyListeners();
    return true;
  }

  void setPreviewBackdrop(MobilePreviewBackdrop mode) {
    previewBackdrop = mode;
    statusMessage = 'Cenário Preview: ${mode.name.toUpperCase()}.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void togglePreviewCrtFilter() {
    previewCrtFilter = !previewCrtFilter;
    statusMessage = previewCrtFilter
        ? 'Filtro Retrô CRT ativado no Preview!'
        : 'Filtro Retrô CRT desativado.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  // --- Studio Pixel Art v3.3.0: Luz Dinâmica 2D, Modo Canhoto, Barra de Polegar,
  // Texto Pixel, RotSprite, Escala, Filtros, Cleaner, Paleta Viva, Pastas/Clipping,
  // Áudio Waveform, Normal Map, Game Dev Bundle & Backup .pxbackup ---

  void setPreviewDynamicLight(bool enabled) {
    previewDynamicLight = enabled;
    statusMessage = enabled
        ? 'Luz Dinâmica 2D (Normal Map) ativada no Preview!'
        : 'Luz Dinâmica 2D desativada.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setPreviewLightPosition(double x, double y) {
    previewLightX = x.clamp(0.0, 1.0);
    previewLightY = y.clamp(0.0, 1.0);
    _notifyViewportOnly();
  }

  void toggleLeftHandedMode() {
    leftHandedMode = !leftHandedMode;
    statusMessage = leftHandedMode
        ? 'Modo Canhoto ativado — Barra de Polegar na direita!'
        : 'Modo Destro restaurado — Barra de Polegar na esquerda.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setThumbQuickActions(List<String> actions) {
    if (actions.isEmpty) return;
    thumbQuickActions = actions.take(5).toList();
    statusMessage = 'Barra de Polegar atualizada (${thumbQuickActions.length} atalhos).';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void executeThumbQuickAction(String actionId) {
    switch (actionId) {
      case 'undo':
        undo();
        break;
      case 'redo':
        redo();
        break;
      case 'eyedropper':
        setActiveTool(MobileToolId.eyedropper);
        break;
      case 'eraser':
        setActiveTool(MobileToolId.eraser);
        break;
      case 'pencil':
        setActiveTool(MobileToolId.pencil);
        break;
      case 'alphaLock':
        toggleLayerAlphaLock(activeLayerId);
        break;
      case 'swapColors':
        swapColors();
        break;
      case 'grid':
        toggleGrid();
        break;
      case 'onion':
        toggleOnionSkin();
        break;
      case 'clean':
        cleanActiveOrphansAndJaggies();
        break;
    }
  }

  void setPixelTextOptions({
    String? text,
    MobilePixelFontId? font,
    bool? outline,
    bool? shadow,
  }) {
    if (text != null) pixelTextValue = text;
    if (font != null) pixelTextFont = font;
    if (outline != null) pixelTextOutline = outline;
    if (shadow != null) pixelTextShadow = shadow;
    feedbackRevision++;
    _notifyViewportOnly();
  }

  bool stampPixelTextAt(int x, int y, {String? textOverride}) {
    if (activeLayer.locked || !activeLayer.visible) {
      statusMessage = 'Desbloqueie/exiba a camada ativa para carimbar texto pixel.';
      feedbackRevision++;
      _notifyViewportOnly();
      return false;
    }
    final text = (textOverride ?? pixelTextValue).trim();
    if (text.isEmpty) return false;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final dirty = StudioV33Engines.stampPixelText(
      activeCelBuffer,
      text,
      x,
      y,
      primaryColor,
      font: pixelTextFont,
      scale: 1,
      outlineColor: pixelTextOutline ? secondaryColor : null,
      shadowColor: pixelTextShadow ? const RGBA(10, 12, 22, 185) : null,
    );
    if (dirty != null && activeLayer.alphaLocked) {
      ProToolsEngine.applyAlphaLockMask(beforeBytes, activeCelBuffer);
    }
    if (dirty == null) return false;
    _pushCelHistory(
      'Texto Pixel "$text"',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    statusMessage = 'Texto "$text" carimbado em ($x, $y)!';
    feedbackRevision++;
    notifyListeners();
    return true;
  }

  bool rotateActiveRotSprite(double angleDeg) {
    if (activeLayer.locked || !activeLayer.visible) return false;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    if (selectionRect == null &&
        activeLayer.pivotX != null &&
        activeLayer.pivotY != null) {
      final rotated = StudioV35Engines.rotateBufferAroundPivot(
        activeCelBuffer,
        angleDeg,
        activeLayer.pivotX!,
        activeLayer.pivotY!,
      );
      activeCelBuffer.data.setAll(0, rotated.data);
    } else {
      final dirty = StudioV33Engines.rotateBufferRotSprite(
        activeCelBuffer,
        angleDeg,
        region: selectionRect,
      );
      if (dirty == null) return false;
    }
    _pushCelHistory(
      'RotSprite (${angleDeg.round()}°)',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    statusMessage = 'Rotação RotSprite (${angleDeg.round()}°) aplicada!';
    feedbackRevision++;
    notifyListeners();
    return true;
  }

  bool scaleActiveRegion(double scalePercent) {
    if (activeLayer.locked || !activeLayer.visible) return false;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final dirty = StudioV33Engines.scaleBufferRegion(
      activeCelBuffer,
      scalePercent,
      region: selectionRect,
    );
    if (dirty == null) return false;
    _pushCelHistory(
      'Escala (${scalePercent.round()}%)',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    statusMessage = 'Região redimensionada para ${scalePercent.round()}%.';
    feedbackRevision++;
    notifyListeners();
    return true;
  }

  bool applyQuickFinishFilter(String filter) {
    if (activeLayer.locked || !activeLayer.visible) return false;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    DirtyRect? dirty;
    String label = '';
    if (filter == 'drop_shadow') {
      dirty = StudioV33Engines.applyDropShadow(activeCelBuffer);
      label = 'Filtro: Drop Shadow';
    } else if (filter == 'glow') {
      dirty = StudioV33Engines.applyOuterGlow(activeCelBuffer, color: primaryColor);
      label = 'Filtro: Brilho (Glow)';
    } else {
      dirty = StudioV33Engines.applyDoubleOutline(
        activeCelBuffer,
        primaryColor,
        secondaryColor,
      );
      label = 'Filtro: Borda Dupla';
    }
    if (dirty == null) {
      statusMessage = 'Desenhe na camada antes de aplicar o filtro.';
      feedbackRevision++;
      _notifyViewportOnly();
      return false;
    }
    _pushCelHistory(
      label,
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    statusMessage = '$label aplicado!';
    feedbackRevision++;
    notifyListeners();
    return true;
  }

  ({int orphansRemoved, int jaggiesFixed}) cleanActiveOrphansAndJaggies() {
    if (activeLayer.locked || !activeLayer.visible) {
      return (orphansRemoved: 0, jaggiesFixed: 0);
    }
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final res = StudioV33Engines.cleanPixelArtOrphansAndJaggies(activeCelBuffer);
    if (res.dirty != null) {
      _pushCelHistory(
        'Limpeza (${res.orphansRemoved} órfãos, ${res.jaggiesFixed} jaggies)',
        activeLayerId,
        activeFrameId,
        beforeBytes,
        Uint8List.fromList(activeCelBuffer.data),
      );
      _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
      statusMessage =
          'Limpeza: ${res.orphansRemoved} órfão(s) e ${res.jaggiesFixed} serrilhado(s) corrigidos!';
      feedbackRevision++;
      notifyListeners();
    } else {
      statusMessage = 'Sprite já está limpo — nenhum órfão ou serrilhado detectado.';
      feedbackRevision++;
      _notifyViewportOnly();
    }
    return (
      orphansRemoved: res.orphansRemoved,
      jaggiesFixed: res.jaggiesFixed,
    );
  }

  void toggleLivePaletteRemap() {
    livePaletteRemap = !livePaletteRemap;
    statusMessage = livePaletteRemap
        ? 'Paleta Viva ATIVA — editar uma cor atualiza toda a animação ao vivo!'
        : 'Paleta Viva desativada.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  int remapPaletteColorLive(int colorIndex, RGBA newColor) {
    final pal = activePalette;
    if (colorIndex < 0 || colorIndex >= pal.colors.length) return 0;
    final oldColor = pal.colors[colorIndex];
    if (oldColor == newColor) return 0;
    pal.colors[colorIndex] = newColor;
    if (primaryColor == oldColor) {
      primaryColor = newColor;
    }
    if (livePaletteRemap) {
      return replaceColorGlobal(
        fromColor: oldColor,
        toColor: newColor,
        scope: MobileReplaceScope.document,
      );
    }
    feedbackRevision++;
    _notifyViewportOnly();
    return 0;
  }

  void toggleLayerClippingMask(String layerId) {
    final idx = document.layers.indexWhere((l) => l.id == layerId);
    if (idx < 0) return;
    final layer = document.layers[idx];
    layer.clippingMask = !layer.clippingMask;
    statusMessage = layer.clippingMask
        ? 'Clipping Mask ATIVO em "${layer.name}" (recortada pela camada abaixo).'
        : 'Clipping Mask desativado em "${layer.name}".';
    feedbackRevision++;
    notifyListeners();
  }

  void setLayerGroup(String layerId, String? groupId) {
    final idx = document.layers.indexWhere((l) => l.id == layerId);
    if (idx < 0) return;
    final layer = document.layers[idx];
    final clean = groupId?.trim();
    layer.groupId = (clean != null && clean.isNotEmpty) ? clean : null;
    statusMessage = layer.groupId != null
        ? 'Camada "${layer.name}" movida para pasta "${layer.groupId}".'
        : 'Camada "${layer.name}" removida da pasta.';
    feedbackRevision++;
    notifyListeners();
  }

  void toggleGroupVisibility(String groupId) {
    final members = document.layers.where((l) => l.groupId == groupId).toList();
    if (members.isEmpty) return;
    final anyVisible = members.any((l) => l.visible);
    for (final l in members) {
      l.visible = !anyVisible;
    }
    statusMessage = !anyVisible
        ? 'Pasta "$groupId" exibida (${members.length} camadas).'
        : 'Pasta "$groupId" ocultada (${members.length} camadas).';
    feedbackRevision++;
    notifyListeners();
  }

  ({bool ok, int durationMs, int peaksCount}) loadTimelineAudioBytes(
    Uint8List bytes,
    String fileName,
  ) {
    final extracted = StudioV33Engines.extractAudioWaveformPeaks(bytes, barCount: 40);
    timelineAudioName = fileName;
    timelineAudioPeaks = extracted.peaks;
    timelineAudioDurationMs = extracted.durationMs;
    statusMessage =
        'Áudio "$fileName" sincronizado na timeline (${(extracted.durationMs / 1000).toStringAsFixed(1)}s).';
    feedbackRevision++;
    _notifyViewportOnly();
    return (
      ok: true,
      durationMs: extracted.durationMs,
      peaksCount: extracted.peaks.length,
    );
  }

  void clearTimelineAudio() {
    timelineAudioName = null;
    timelineAudioPeaks = [];
    timelineAudioDurationMs = 0;
    statusMessage = 'Faixa de áudio removida da linha do tempo.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  Uint8List exportNormalMapPngBytes() {
    final comp = compositedFrameBuffer;
    final normalMap = StudioV33Engines.generateNormalMapBuffer(comp, strength: 2.4);
    statusMessage = 'Normal Map 2D gerado (${comp.width}×${comp.height}px)!';
    feedbackRevision++;
    _notifyViewportOnly();
    return PngSpritesheetExporter.encodePngRgba(normalMap);
  }

  ({
    String baseName,
    Uint8List spritesheetPng,
    String spritesheetJson,
    Uint8List normalMapPng,
    Uint8List previewGif,
    String manifestJson,
  }) buildGameDevExportBundle({
    EngineExportPreset preset = EngineExportPreset.godotSpriteframes,
  }) {
    final bundle = StudioV33Engines.buildGameDevBundle(document, preset: preset);
    statusMessage =
        'Pacote Game Dev (${preset.name}) pronto: Sheet + JSON + Normal Map + GIF 4×!';
    feedbackRevision++;
    _notifyViewportOnly();
    return bundle;
  }

  String exportStudioBackupJson() {
    final raw = StudioV33Engines.serializeStudioBackup(
      galleryProjects: galleryProjects,
      palettes: palettes,
    );
    statusMessage =
        'Backup .pxbackup gerado (${galleryProjects.length} projeto(s), ${palettes.length} paleta(s)).';
    feedbackRevision++;
    _notifyViewportOnly();
    return raw;
  }

  ({bool ok, int projectsImported, int palettesImported, String? error})
      importStudioBackupJson(String rawJson) {
    try {
      final parsed = StudioV33Engines.deserializeStudioBackup(rawJson);
      int pAdded = 0;
      for (final proj in parsed.galleryProjects) {
        if (!galleryProjects.any((g) => g.id == proj.id)) {
          galleryProjects.insert(0, proj);
          pAdded++;
        }
      }
      if (galleryProjects.length > MobileProjectGalleryEngine.maxProjects) {
        galleryProjects.removeRange(
          MobileProjectGalleryEngine.maxProjects,
          galleryProjects.length,
        );
      }
      int palAdded = 0;
      for (final pal in parsed.palettes) {
        if (!palettes.any((p) => p.id == pal.id)) {
          palettes.add(pal);
          palAdded++;
        }
      }
      statusMessage =
          'Backup .pxbackup importado: $pAdded projeto(s) e $palAdded paleta(s)!';
      feedbackRevision++;
      notifyListeners();
      return (ok: true, projectsImported: pAdded, palettesImported: palAdded, error: null);
    } catch (err) {
      final msg = err.toString();
      statusMessage = 'Erro ao importar .pxbackup: $msg';
      feedbackRevision++;
      _notifyViewportOnly();
      return (ok: false, projectsImported: 0, palettesImported: 0, error: msg);
    }
  }

  ({List<({int index, String label, bool applied})> entries, int activeIndex})
      getHistoryTimeline() {
    final entries = <({int index, String label, bool applied})>[];
    for (int i = 0; i < _undoStack.length; i++) {
      entries.add((index: i, label: _undoStack[i].label, applied: true));
    }
    for (int j = _redoStack.length - 1; j >= 0; j--) {
      entries.add((
        index: entries.length,
        label: _redoStack[j].label,
        applied: false,
      ));
    }
    return (entries: entries, activeIndex: _undoStack.length - 1);
  }

  void jumpToHistoryIndex(int targetIndex) {
    final tl = getHistoryTimeline();
    final clamped = targetIndex.clamp(-1, tl.entries.length - 1);
    final delta = clamped - tl.activeIndex;
    if (delta == 0) return;
    if (delta < 0) {
      for (int i = 0; i < delta.abs(); i++) {
        undo();
      }
    } else {
      for (int i = 0; i < delta; i++) {
        redo();
      }
    }
    statusMessage = clamped < 0
        ? 'Histórico: estado inicial.'
        : 'Histórico: passo #${clamped + 1}.';
    feedbackRevision++;
    notifyListeners();
  }

  void captureCompareBaselineNow() {
    compareBaselineBuffer = compositedFrameBuffer.clone();
    statusMessage = 'Snapshot "Antes" salvo! Ative "Comparar Antes" para comparar.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setComparingBefore(bool comparing) {
    if (comparing && compareBaselineBuffer == null) {
      compareBaselineBuffer = PixelBuffer(width, height);
    }
    isComparingBefore = comparing;
    statusMessage = comparing
        ? 'Comparando: estado ANTES (não-destrutivo).'
        : 'Voltando ao estado ATUAL.';
    feedbackRevision++;
    notifyListeners();
  }

  void applyTilemapMapAsProject(PixelBuffer mapBuffer, {String name = 'Mapa_Tilemap'}) {
    stopPlayback();
    final lId = _nextId('layer');
    final fId = _nextId('frame');
    document = SpriteDocument(
      id: _nextId('doc'),
      name: name,
      width: mapBuffer.width,
      height: mapBuffer.height,
      activePaletteId: document.activePaletteId,
      layers: [LayerModel(id: lId, name: 'Mapa de Tiles')],
      frames: [FrameModel(id: fId, index: 0, durationMs: 100)],
      cels: {
        '$lId::$fId': CelModel(
          id: _nextId('cel'),
          layerId: lId,
          frameId: fId,
          buffer: mapBuffer.clone(),
        ),
      },
      tags: [],
    );
    activeLayerId = lId;
    activeFrameId = fId;
    selectionRect = null;
    selectionInverted = false;
    _undoStack.clear();
    _redoStack.clear();
    resetViewport();
    statusMessage =
        'Mapa Tilemap criado (${mapBuffer.width}×${mapBuffer.height}px)!';
    feedbackRevision++;
    notifyListeners();
  }

  void setReferenceStampSettings({
    int? scalePercent,
    int? offsetXPercent,
    int? offsetYPercent,
  }) {
    if (scalePercent != null) {
      referenceStampScalePercent = scalePercent.clamp(25, 100);
    }
    if (offsetXPercent != null) {
      referenceStampOffsetXPercent = offsetXPercent.clamp(0, 100);
    }
    if (offsetYPercent != null) {
      referenceStampOffsetYPercent = offsetYPercent.clamp(0, 100);
    }
    statusMessage =
        'Carimbo Referência: $referenceStampScalePercent% (X:$referenceStampOffsetXPercent%, Y:$referenceStampOffsetYPercent%)';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  bool _syncLinkedLayerAcrossFrames(String layerId, String sourceFrameId) {
    final idx = document.layers.indexWhere((l) => l.id == layerId);
    if (idx < 0 || !document.layers[idx].linkedAcrossFrames) return false;
    final src = document.getOrCreateCel(layerId, sourceFrameId).buffer;
    for (final f in document.frames) {
      if (f.id == sourceFrameId) continue;
      final dst = document.getOrCreateCel(layerId, f.id).buffer;
      if (dst.data.length == src.data.length) {
        dst.data.setAll(0, src.data);
      }
    }
    return true;
  }

  void toggleLayerLinked(String layerId) {
    final idx = document.layers.indexWhere((l) => l.id == layerId);
    if (idx < 0) return;
    final layer = document.layers[idx];
    final nextLinked = !layer.linkedAcrossFrames;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    layer.linkedAcrossFrames = nextLinked;
    if (nextLinked) {
      _syncLinkedLayerAcrossFrames(layerId, activeFrameId);
    }
    _pushHistory(
      nextLinked
          ? 'Vincular Células ("${layer.name}")'
          : 'Desvincular Células ("${layer.name}")',
      before,
      document.captureSnapshot(activeLayerId, activeFrameId),
    );
    statusMessage = nextLinked
        ? 'Células Vinculadas ATIVAS em "${layer.name}" — sincronizado em todos os frames.'
        : 'Células Vinculadas desativadas em "${layer.name}".';
    feedbackRevision++;
    notifyListeners();
  }

  void toggleShapeFilled() {
    shapeFilled = !shapeFilled;
    statusMessage = shapeFilled
        ? 'Modo de forma: Preenchida (Full)'
        : 'Modo de forma: Contorno (Line)';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void cycleSymmetryMode() {
    const modes = SymmetryMode.values;
    final nextIdx = (modes.indexOf(symmetryMode) + 1) % modes.length;
    symmetryMode = modes[nextIdx];
    statusMessage = 'Simetria: ${symmetryMode.name.toUpperCase()}';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setPrimaryColor(RGBA color) {
    primaryColor = color;
    if (activeBuiltinStampId != null && builtinStampUseActiveColor) {
      customBrushBuffer = StudioV35Engines.renderBuiltinStampBuffer(
        activeBuiltinStampId!,
        primaryColor,
        secondaryColor,
        useActiveColorTint: true,
      );
    }
    statusMessage = 'Cor Primária: ${color.toHex()}';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setSecondaryColor(RGBA color) {
    secondaryColor = color;
    if (activeBuiltinStampId != null && builtinStampUseActiveColor) {
      customBrushBuffer = StudioV35Engines.renderBuiltinStampBuffer(
        activeBuiltinStampId!,
        primaryColor,
        secondaryColor,
        useActiveColorTint: true,
      );
    }
    statusMessage = 'Cor Secundária: ${color.toHex()}';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void swapColors() {
    final tmp = primaryColor;
    primaryColor = secondaryColor;
    secondaryColor = tmp;
    if (activeBuiltinStampId != null && builtinStampUseActiveColor) {
      customBrushBuffer = StudioV35Engines.renderBuiltinStampBuffer(
        activeBuiltinStampId!,
        primaryColor,
        secondaryColor,
        useActiveColorTint: true,
      );
    }
    statusMessage = 'Cores invertidas (Primária: ${primaryColor.toHex()}).';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void addCustomHexColor(String hex, {bool applyToSecondary = false}) {
    final rgba = RGBA.fromHex(hex);
    if (rgba == null) return;
    if (applyToSecondary) {
      secondaryColor = rgba;
    } else {
      primaryColor = rgba;
    }
    if (!activePalette.colors.contains(rgba)) {
      activePalette.colors.add(rgba);
    }
    statusMessage = 'Cor ${rgba.toHex()} adicionada.';
    _notifyViewportOnly();
  }

  void selectPalette(String paletteId) {
    document.activePaletteId = paletteId;
    if (activePalette.colors.isNotEmpty) {
      primaryColor = activePalette.colors.first;
    }
    _notifyViewportOnly();
  }

  void toggleGrid() {
    showGrid = !showGrid;
    statusMessage = showGrid
        ? 'Grade de pixels ativada.'
        : 'Grade de pixels ocultada.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void togglePixelPerfect() {
    pixelPerfect = !pixelPerfect;
    statusMessage = pixelPerfect
        ? 'Lápis Pixel Perfect ativado — remove pixels duplos em "L" (1px).'
        : 'Lápis Pixel Perfect desativado.';
    feedbackRevision++;
    notifyListeners();
  }

  void toggleTilemapMode() {
    tilemapMode = !tilemapMode;
    statusMessage = tilemapMode
        ? 'Modo Tilemap 3×3 ativado — visualize texturas contínuas ao vivo!'
        : 'Modo Tilemap 3×3 desativado.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void toggleFingerLoupe() {
    showFingerLoupe = !showFingerLoupe;
    statusMessage = showFingerLoupe
        ? 'Lupa de Dedo ativada — precisão ampliada enquanto desenha!'
        : 'Lupa de Dedo ocultada.';
    feedbackRevision++;
    notifyListeners();
  }

  int replaceColorGlobal({
    RGBA? fromColor,
    RGBA? toColor,
    MobileReplaceScope scope = MobileReplaceScope.document,
  }) {
    final srcColor = fromColor ?? primaryColor;
    final dstColor = toColor ?? secondaryColor;
    if (srcColor == dstColor) return 0;

    if (scope == MobileReplaceScope.cel) {
      if (activeLayer.locked) {
        statusMessage = 'Desbloqueie a camada ativa antes de substituir cores.';
        feedbackRevision++;
        notifyListeners();
        return 0;
      }
      final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
      final changed = ProToolsEngine.replaceColorInBuffer(
        activeCelBuffer,
        srcColor,
        dstColor,
      );
      if (changed > 0) {
        _pushCelHistory(
          'Substituir Cor na Camada',
          activeLayerId,
          activeFrameId,
          beforeBytes,
          Uint8List.fromList(activeCelBuffer.data),
        );
        statusMessage =
            'Cor ${srcColor.toHex()} → ${dstColor.toHex()} substituída ($changed px na camada)!';
        feedbackRevision++;
        notifyListeners();
      } else {
        statusMessage = 'Nenhum pixel ${srcColor.toHex()} encontrado nesta camada.';
        feedbackRevision++;
        notifyListeners();
      }
      return changed;
    }

    final lockedLayerIds = document.layers
        .where((l) => l.locked)
        .map((l) => l.id)
        .toSet();
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    var totalPixels = 0;
    var celsChanged = 0;

    for (final entry in document.cels.entries) {
      final parts = entry.key.split('::');
      final layerId = parts.isNotEmpty ? parts[0] : '';
      final frameId = parts.length > 1 ? parts[1] : '';
      if (lockedLayerIds.contains(layerId)) continue;
      if (scope == MobileReplaceScope.frame && frameId != activeFrameId) {
        continue;
      }
      final changed = ProToolsEngine.replaceColorInBuffer(
        entry.value.buffer,
        srcColor,
        dstColor,
      );
      if (changed > 0) {
        totalPixels += changed;
        celsChanged++;
      }
    }

    if (celsChanged > 0) {
      final label = scope == MobileReplaceScope.frame
          ? 'Substituir Cor no Frame'
          : 'Substituir Cor na Animação';
      _pushHistory(
        label,
        before,
        document.captureSnapshot(activeLayerId, activeFrameId),
      );
      statusMessage =
          'Cor ${srcColor.toHex()} → ${dstColor.toHex()} substituída ($totalPixels px em $celsChanged cel(s))!';
      feedbackRevision++;
      notifyListeners();
    } else {
      statusMessage = 'Nenhum pixel ${srcColor.toHex()} encontrado para substituir.';
      feedbackRevision++;
      notifyListeners();
    }
    return totalPixels;
  }

  void toggleOnionSkin() {
    showOnionSkin = !showOnionSkin;
    statusMessage = showOnionSkin
        ? 'Onion Skin ativado.'
        : 'Onion Skin desativado.';
    feedbackRevision++;
    notifyListeners();
  }

  void setZoomScale(
    double nextScale, {
    Offset? focalDelta,
    Offset? focalLocalOffset,
    bool silent = false,
  }) {
    final prevScale = zoomScale;
    final clamped = nextScale.clamp(0.15, 32.0);
    if (focalLocalOffset != null && prevScale > 0) {
      final ratio = clamped / prevScale;
      panOffset = focalLocalOffset - (focalLocalOffset - panOffset) * ratio;
    }
    zoomScale = clamped;
    if (focalDelta != null) {
      panOffset += focalDelta;
    }
    if (!silent) {
      statusMessage = 'Zoom: ${(zoomScale * 100).round()}% (Pinça 2 dedos)';
      feedbackRevision++;
    }
    _notifyViewportOnly();
  }

  void zoomIn() {
    zoomScale = (zoomScale * 1.25).clamp(0.15, 32.0);
    statusMessage = 'Zoom ampliado: ${(zoomScale * 100).round()}%';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void zoomOut() {
    zoomScale = (zoomScale / 1.25).clamp(0.15, 32.0);
    statusMessage = 'Zoom reduzido: ${(zoomScale * 100).round()}%';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void resetViewport() {
    panOffset = Offset.zero;
    final maxDim = math.max(width, height);
    zoomScale = (300.0 / math.max(1, maxDim)).clamp(0.15, 16.0);
    statusMessage =
        'Zoom ajustado e centralizado (${(zoomScale * 100).round()}%).';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void panBy(Offset delta) {
    panOffset += delta;
    _notifyViewportOnly();
  }

  void cancelPendingStroke() {
    final beforeBytes = _pendingStrokeCelBefore;
    final lId = _pendingStrokeLayerId;
    final fId = _pendingStrokeFrameId;
    if (beforeBytes != null && lId != null && fId != null) {
      final cel = document.getOrCreateCel(lId, fId);
      if (cel.buffer.data.length == beforeBytes.length) {
        cel.buffer.data.setAll(0, beforeBytes);
      }
    }
    _pendingStrokeCelBefore = null;
    _pendingStrokeLayerId = null;
    _pendingStrokeFrameId = null;
    _strokeStartPt = null;
    _lastStrokePt = null;
    previewOverlayBuffer = null;
    notifyListeners();
  }

  void sampleColorAt(int x, int y, {bool useSecondary = false}) {
    if (!activeCelBuffer.isWithinBounds(x, y)) return;
    var sampled = activeCelBuffer.getPixel(x, y);
    bool fromReference = false;
    if (sampled.a == 0) {
      sampled = compositedFrameBuffer.getPixel(x, y);
    }

    // Fallback para imagem de referência quando visível POR BAIXO (underlay / both)
    if (sampled.a == 0 &&
        hasReferenceImage &&
        (referenceDisplayMode == ReferenceDisplayMode.underlay ||
            referenceDisplayMode == ReferenceDisplayMode.both)) {
      final refBuf = activeReferenceBuffer;
      if (refBuf != null &&
          refBuf.width > 0 &&
          refBuf.height > 0 &&
          width > 0 &&
          height > 0) {
        final rx = (((x + 0.5) * refBuf.width) / width)
            .floor()
            .clamp(0, refBuf.width - 1)
            .toInt();
        final ry = (((y + 0.5) * refBuf.height) / height)
            .floor()
            .clamp(0, refBuf.height - 1)
            .toInt();
        final refPx = refBuf.getPixel(rx, ry);
        if (refPx.a > 0) {
          sampled = RGBA(refPx.r, refPx.g, refPx.b, 255);
          fromReference = true;
        }
      }
    }

    if (sampled.a > 0) {
      if (useSecondary) {
        secondaryColor = sampled;
      } else {
        primaryColor = sampled;
      }
      final origin = fromReference ? ' da Referência' : '';
      statusMessage =
          'Conta-gotas$origin ($x, $y): ${sampled.toHex()}';
      feedbackRevision++;
      _notifyViewportOnly();
    }
  }

  /// Amostra cor diretamente da imagem de referência (painel lateral "Do Lado").
  void sampleReferenceColorAt(int rx, int ry, {bool useSecondary = false}) {
    if (!hasReferenceImage) return;
    final refBuf = activeReferenceBuffer;
    if (refBuf == null || !refBuf.isWithinBounds(rx, ry)) return;
    final refPx = refBuf.getPixel(rx, ry);
    if (refPx.a == 0) return;

    final sampled = RGBA(refPx.r, refPx.g, refPx.b, 255);
    if (useSecondary) {
      secondaryColor = sampled;
    } else {
      primaryColor = sampled;
    }
    final targetLabel = useSecondary ? 'Secundária' : 'Primária';
    statusMessage =
        'Cor $targetLabel da Referência ($rx, $ry): ${sampled.toHex()}';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  // --- Interação de Pintura / Ferramentas ---
  void paintSinglePixel(int x, int y, {bool useSecondary = false}) {
    if (activeLayer.locked || !activeLayer.visible) return;
    if (!activeCelBuffer.isWithinBounds(x, y)) return;
    stopPlayback();
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final color = useSecondary ? secondaryColor : primaryColor;
    _paintSymmetricalPoint(activeCelBuffer, x, y, color);
    final afterBytes = Uint8List.fromList(activeCelBuffer.data);
    _pushCelHistory(
      'Pintar Pixel ($x, $y)',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      afterBytes,
    );
    notifyListeners();
  }

  void beginStroke(int x, int y, {bool useSecondary = false}) {
    if (activeTool == MobileToolId.selectRect) {
      if (!activeCelBuffer.isWithinBounds(x, y)) return;
      stopPlayback();
      _lassoPoints.clear();
      selectionPolygonMask = null;
      _strokeStartPt = math.Point(x, y);
      _lastStrokePt = math.Point(x, y);
      selectionRect = DirtyRect(x: x, y: y, width: 1, height: 1);
      _notifyViewportOnly();
      return;
    }

    if (activeTool == MobileToolId.lasso) {
      if (!activeCelBuffer.isWithinBounds(x, y)) return;
      stopPlayback();
      _lassoPoints
        ..clear()
        ..add(math.Point<int>(x, y));
      selectionPolygonMask = null;
      _strokeStartPt = math.Point(x, y);
      _lastStrokePt = math.Point(x, y);
      previewOverlayBuffer = PixelBuffer(width, height);
      previewOverlayBuffer!.setPixel(x, y, const RGBA(56, 189, 248, 220));
      notifyListeners();
      return;
    }

    if (activeTool == MobileToolId.text) {
      if (!activeCelBuffer.isWithinBounds(x, y)) return;
      stopPlayback();
      stampPixelTextAt(x, y);
      return;
    }

    if (activeTool == MobileToolId.eyedropper) {
      if (!activeCelBuffer.isWithinBounds(x, y)) return;
      stopPlayback();
      _strokeStartPt = math.Point(x, y);
      _lastStrokePt = math.Point(x, y);
      sampleColorAt(x, y, useSecondary: useSecondary);
      return;
    }

    if (activeTool == MobileToolId.magicWand) {
      if (!activeCelBuffer.isWithinBounds(x, y)) return;
      stopPlayback();
      final rect = activeCelBuffer.selectMagicWandConnected(
        x,
        y,
        tolerance: fillTolerance,
      );
      selectionRect = rect;
      selectionInverted = false;
      statusMessage = rect != null
          ? 'Varinha Mágica (tol $fillTolerance): área (${rect.width}×${rect.height}px em ${rect.x},${rect.y}).'
          : 'Varinha Mágica: nenhum pixel opaco nesse ponto.';
      feedbackRevision++;
      _notifyViewportOnly();
      return;
    }

    if (activeLayer.locked || !activeLayer.visible) {
      statusMessage = !activeLayer.visible
          ? 'Ação bloqueada: a camada "${activeLayer.name}" está oculta.'
          : 'Ação bloqueada: a camada "${activeLayer.name}" está bloqueada.';
      feedbackRevision++;
      notifyListeners();
      return;
    }
    if (!activeCelBuffer.isWithinBounds(x, y)) return;
    stopPlayback();

    final targetColor = activeTool == MobileToolId.eraser
        ? const RGBA(0, 0, 0, 0)
        : (useSecondary ? secondaryColor : primaryColor);

    if (activeTool == MobileToolId.fill) {
      final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
      final dirty = activeCelBuffer.floodFillIterative(
        x,
        y,
        targetColor,
        tolerance: fillTolerance,
      );
      if (dirty != null && activeLayer.alphaLocked) {
        ProToolsEngine.applyAlphaLockMask(beforeBytes, activeCelBuffer);
      }
      if (dirty != null) {
        final afterBytes = Uint8List.fromList(activeCelBuffer.data);
        _pushCelHistory(
          'Balde de Tinta',
          activeLayerId,
          activeFrameId,
          beforeBytes,
          afterBytes,
        );
        _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
        statusMessage = 'Região preenchida com ${targetColor.toHex()}.';
        notifyListeners();
      }
      return;
    }

    _pendingStrokeCelBefore = Uint8List.fromList(activeCelBuffer.data);
    _pendingStrokeLayerId = activeLayerId;
    _pendingStrokeFrameId = activeFrameId;
    _strokeStartPt = math.Point(x, y);
    _lastStrokePt = math.Point(x, y);
    _strokeRawPoints
      ..clear()
      ..add(math.Point<int>(x, y));
    _strokeShadedPixels.clear();

    if (activeTool == MobileToolId.pencil ||
        activeTool == MobileToolId.eraser) {
      _paintSpecialOrNormalPoint(
        activeCelBuffer,
        x,
        y,
        targetColor,
        useSecondary: useSecondary,
      );
      if (activeLayer.alphaLocked && _pendingStrokeCelBefore != null) {
        ProToolsEngine.applyAlphaLockMask(_pendingStrokeCelBefore!, activeCelBuffer);
      }
      notifyListeners();
    } else if (activeTool == MobileToolId.gradient) {
      previewOverlayBuffer = PixelBuffer(width, height);
      final endColor = useSecondary ? primaryColor : secondaryColor;
      ProToolsEngine.drawPixelGradient(
        previewOverlayBuffer!,
        x,
        y,
        x,
        y,
        targetColor,
        endColor,
        mode: gradientMode,
        dither: gradientDither,
        selectionRect: selectionRect,
        selectionInverted: selectionInverted,
        alphaLockSource: activeLayer.alphaLocked ? activeCelBuffer : null,
      );
      notifyListeners();
    } else if (activeTool == MobileToolId.polygon) {
      _lassoPoints
        ..clear()
        ..add(math.Point<int>(x, y));
      previewOverlayBuffer = PixelBuffer(width, height);
      previewOverlayBuffer!.setPixel(x, y, targetColor);
      notifyListeners();
    } else if (activeTool == MobileToolId.line ||
        activeTool == MobileToolId.curve ||
        activeTool == MobileToolId.rectangle ||
        activeTool == MobileToolId.ellipse) {
      previewOverlayBuffer = PixelBuffer(width, height);
      _drawShapeOn(previewOverlayBuffer!, x, y, x, y, targetColor);
      notifyListeners();
    }
  }

  void updateStroke(int x, int y, {bool useSecondary = false}) {
    final start = _strokeStartPt;
    final last = _lastStrokePt;
    if (start == null || last == null) return;

    final cx = x.clamp(0, width - 1);
    final cy = y.clamp(0, height - 1);
    final targetColor = activeTool == MobileToolId.eraser
        ? const RGBA(0, 0, 0, 0)
        : (useSecondary ? secondaryColor : primaryColor);

    if (activeTool == MobileToolId.eyedropper) {
      _lastStrokePt = math.Point(cx, cy);
      sampleColorAt(cx, cy, useSecondary: useSecondary);
      return;
    }

    if (activeTool == MobileToolId.lasso) {
      if (_lassoPoints.isEmpty || _lassoPoints.last.x != cx || _lassoPoints.last.y != cy) {
        _lassoPoints.add(math.Point<int>(cx, cy));
        previewOverlayBuffer = PixelBuffer(width, height);
        StudioV33Engines.drawPolygonOnBuffer(
          previewOverlayBuffer!,
          _lassoPoints,
          const RGBA(56, 189, 248, 210),
          filled: false,
          brushSize: 1,
        );
        _lastStrokePt = math.Point(cx, cy);
        notifyListeners();
      }
      return;
    }

    if (activeTool == MobileToolId.polygon) {
      if (_lassoPoints.isEmpty ||
          math.sqrt(math.pow(cx - _lassoPoints.last.x, 2) +
                  math.pow(cy - _lassoPoints.last.y, 2)) >=
              2.0) {
        _lassoPoints.add(math.Point<int>(cx, cy));
        previewOverlayBuffer = PixelBuffer(width, height);
        StudioV33Engines.drawPolygonOnBuffer(
          previewOverlayBuffer!,
          _lassoPoints,
          targetColor,
          filled: shapeFilled,
          brushSize: brushSize,
        );
        _lastStrokePt = math.Point(cx, cy);
        notifyListeners();
      }
      return;
    }

    if (activeTool == MobileToolId.selectRect) {
      final minX = math.min(start.x, cx);
      final minY = math.min(start.y, cy);
      final maxX = math.max(start.x, cx);
      final maxY = math.max(start.y, cy);
      selectionRect = DirtyRect(
        x: minX,
        y: minY,
        width: maxX - minX + 1,
        height: maxY - minY + 1,
      );
      _lastStrokePt = math.Point(cx, cy);
      _notifyViewportOnly();
      return;
    }

    if (activeTool == MobileToolId.pencil ||
        activeTool == MobileToolId.eraser) {
      final isSpecialPencil = activeTool == MobileToolId.pencil &&
          (customBrushBuffer != null || brushInkMode != MobileBrushInkMode.normal);
      if (isSpecialPencil) {
        final seg = ProToolsEngine.sampleLinePoints(last.x, last.y, cx, cy);
        for (final sp in seg) {
          _paintSpecialOrNormalPoint(
            activeCelBuffer,
            sp.x,
            sp.y,
            targetColor,
            useSecondary: useSecondary,
          );
        }
      } else if (activeTool == MobileToolId.pencil &&
          pixelPerfect &&
          brushSize == 1 &&
          _pendingStrokeCelBefore != null) {
        final seg = ProToolsEngine.sampleLinePoints(last.x, last.y, cx, cy);
        for (final pt in seg) {
          if (_strokeRawPoints.isEmpty || _strokeRawPoints.last != pt) {
            _strokeRawPoints.add(pt);
          }
        }
        activeCelBuffer.data.setAll(0, _pendingStrokeCelBefore!);
        final filtered = ProToolsEngine.filterPixelPerfectPath(_strokeRawPoints);
        for (final fp in filtered) {
          _paintSymmetricalPoint(activeCelBuffer, fp.x, fp.y, targetColor);
        }
      } else {
        _paintSymmetricalLine(activeCelBuffer, last.x, last.y, cx, cy, targetColor);
      }
      if (activeLayer.alphaLocked && _pendingStrokeCelBefore != null) {
        ProToolsEngine.applyAlphaLockMask(_pendingStrokeCelBefore!, activeCelBuffer);
      }
      _lastStrokePt = math.Point(cx, cy);
      notifyListeners();
    } else if (activeTool == MobileToolId.gradient) {
      previewOverlayBuffer = PixelBuffer(width, height);
      final endColor = useSecondary ? primaryColor : secondaryColor;
      ProToolsEngine.drawPixelGradient(
        previewOverlayBuffer!,
        start.x,
        start.y,
        cx,
        cy,
        targetColor,
        endColor,
        mode: gradientMode,
        dither: gradientDither,
        selectionRect: selectionRect,
        selectionInverted: selectionInverted,
        alphaLockSource: activeLayer.alphaLocked ? activeCelBuffer : null,
      );
      _lastStrokePt = math.Point(cx, cy);
      notifyListeners();
    } else if (activeTool == MobileToolId.line ||
        activeTool == MobileToolId.curve ||
        activeTool == MobileToolId.rectangle ||
        activeTool == MobileToolId.ellipse) {
      previewOverlayBuffer = PixelBuffer(width, height);
      _drawShapeOn(previewOverlayBuffer!, start.x, start.y, cx, cy, targetColor);
      _lastStrokePt = math.Point(cx, cy);
      notifyListeners();
    } else if (activeTool == MobileToolId.move) {
      _lastStrokePt = math.Point(cx, cy);
    }
  }

  void endStroke({bool useSecondary = false}) {
    final start = _strokeStartPt;
    final last = _lastStrokePt;
    if (activeTool == MobileToolId.eyedropper) {
      _strokeStartPt = null;
      _lastStrokePt = null;
      return;
    }
    if (activeTool == MobileToolId.lasso && start != null && last != null) {
      if (_lassoPoints.isEmpty || _lassoPoints.last != last) {
        _lassoPoints.add(last);
      }
      previewOverlayBuffer = null;
      selectionRect =
          StudioV33Engines.computeLassoSelectionBounds(_lassoPoints, width, height);
      selectionPolygonMask = _lassoPoints.length >= 3
          ? StudioV33Engines.buildPolygonMask(width, height, _lassoPoints)
          : null;
      selectionInverted = false;
      _strokeStartPt = null;
      _lastStrokePt = null;
      statusMessage = selectionRect != null
          ? 'Laço Livre (${_lassoPoints.length} vértices — ${selectionRect!.width}×${selectionRect!.height}px).'
          : 'Seleção de Laço vazia.';
      feedbackRevision++;
      notifyListeners();
      return;
    }

    if (activeTool == MobileToolId.selectRect && start != null && last != null) {
      final minX = math.min(start.x, last.x);
      final minY = math.min(start.y, last.y);
      final maxX = math.max(start.x, last.x);
      final maxY = math.max(start.y, last.y);
      selectionRect = DirtyRect(
        x: minX,
        y: minY,
        width: maxX - minX + 1,
        height: maxY - minY + 1,
      );
      _strokeStartPt = null;
      _lastStrokePt = null;
      statusMessage =
          'Seleção: ${selectionRect!.width}×${selectionRect!.height}px em (${selectionRect!.x}, ${selectionRect!.y}).';
      feedbackRevision++;
      _notifyViewportOnly();
      return;
    }

    final beforeBytes = _pendingStrokeCelBefore;
    final lId = _pendingStrokeLayerId ?? activeLayerId;
    final fId = _pendingStrokeFrameId ?? activeFrameId;
    if (start == null || last == null || beforeBytes == null) return;

    final targetColor = activeTool == MobileToolId.eraser
        ? const RGBA(0, 0, 0, 0)
        : (useSecondary ? secondaryColor : primaryColor);

    if (activeTool == MobileToolId.gradient) {
      final endColor = useSecondary ? primaryColor : secondaryColor;
      ProToolsEngine.drawPixelGradient(
        activeCelBuffer,
        start.x,
        start.y,
        last.x,
        last.y,
        targetColor,
        endColor,
        mode: gradientMode,
        dither: gradientDither,
        selectionRect: selectionRect,
        selectionInverted: selectionInverted,
        alphaLockSource: activeLayer.alphaLocked
            ? PixelBuffer(width, height, Uint8List.fromList(beforeBytes))
            : null,
      );
      previewOverlayBuffer = null;
    } else if (activeTool == MobileToolId.polygon) {
      if (_lassoPoints.isEmpty || _lassoPoints.last != last) {
        _lassoPoints.add(last);
      }
      StudioV33Engines.drawPolygonOnBuffer(
        activeCelBuffer,
        _lassoPoints,
        targetColor,
        filled: shapeFilled,
        brushSize: brushSize,
      );
      if (activeLayer.alphaLocked) {
        ProToolsEngine.applyAlphaLockMask(beforeBytes, activeCelBuffer);
      }
      _lassoPoints.clear();
      previewOverlayBuffer = null;
    } else if (activeTool == MobileToolId.line ||
        activeTool == MobileToolId.curve ||
        activeTool == MobileToolId.rectangle ||
        activeTool == MobileToolId.ellipse) {
      _drawShapeOn(activeCelBuffer, start.x, start.y, last.x, last.y, targetColor);
      if (activeLayer.alphaLocked) {
        ProToolsEngine.applyAlphaLockMask(beforeBytes, activeCelBuffer);
      }
      previewOverlayBuffer = null;
    } else if (activeTool == MobileToolId.move) {
      final dx = last.x - start.x;
      final dy = last.y - start.y;
      if (dx != 0 || dy != 0) {
        final sel = selectionRect;
        if (sel != null) {
          final cut = activeCelBuffer.extractSubRect(
            sel.x,
            sel.y,
            sel.width,
            sel.height,
          );
          for (int sy = 0; sy < sel.height; sy++) {
            for (int sx = 0; sx < sel.width; sx++) {
              activeCelBuffer.setPixel(
                sel.x + sx,
                sel.y + sy,
                const RGBA(0, 0, 0, 0),
              );
            }
          }
          final dstX = sel.x + dx;
          final dstY = sel.y + dy;
          for (int sy = 0; sy < cut.height; sy++) {
            for (int sx = 0; sx < cut.width; sx++) {
              final px = cut.getPixel(sx, sy);
              if (px.a > 0) {
                activeCelBuffer.setPixel(dstX + sx, dstY + sy, px);
              }
            }
          }
          final nx = dstX.clamp(0, math.max(0, width - 1)).toInt();
          final ny = dstY.clamp(0, math.max(0, height - 1)).toInt();
          selectionRect = DirtyRect(
            x: nx,
            y: ny,
            width: math.min(sel.width, width - nx),
            height: math.min(sel.height, height - ny),
          );
        } else {
          activeCelBuffer.translateBy(dx, dy);
        }
      }
    }

    final afterBytes = Uint8List.fromList(
      document.getOrCreateCel(lId, fId).buffer.data,
    );
    _pushCelHistory('Traço (${activeTool.name})', lId, fId, beforeBytes, afterBytes);
    _syncLinkedLayerAcrossFrames(lId, fId);
    _strokeShadedPixels.clear();
    _pendingStrokeCelBefore = null;
    _pendingStrokeLayerId = null;
    _pendingStrokeFrameId = null;
    _strokeStartPt = null;
    _lastStrokePt = null;
    notifyListeners();
  }

  void _paintSpecialOrNormalPoint(
    PixelBuffer buf,
    int x,
    int y,
    RGBA color, {
    bool useSecondary = false,
  }) {
    if (activeTool == MobileToolId.pencil && customBrushBuffer != null) {
      final pts =
          PixelBuffer.computeSymmetryPoints(x, y, width, height, symmetryMode);
      for (final pt in pts) {
        ProToolsEngine.stampCustomBrush(buf, customBrushBuffer!, pt.x, pt.y);
      }
      return;
    }
    if (activeTool == MobileToolId.pencil &&
        (brushInkMode == MobileBrushInkMode.shadeLighten ||
            brushInkMode == MobileBrushInkMode.shadeDarken)) {
      final lighten = brushInkMode == MobileBrushInkMode.shadeLighten;
      final pts =
          PixelBuffer.computeSymmetryPoints(x, y, width, height, symmetryMode);
      final half = brushSize ~/ 2;
      final palColors = activePalette.colors;
      for (final pt in pts) {
        for (int oy = -half; oy < brushSize - half; oy++) {
          for (int ox = -half; ox < brushSize - half; ox++) {
            final dx = pt.x + ox;
            final dy = pt.y + oy;
            if (!buf.isWithinBounds(dx, dy)) continue;
            final key = (dy << 16) ^ dx;
            if (_strokeShadedPixels.contains(key)) continue;
            final cur = buf.getPixel(dx, dy);
            if (cur.a == 0) continue;
            _strokeShadedPixels.add(key);
            final shaded = ProToolsEngine.computeShadedColor(
              cur,
              lighten: lighten,
              palette: palColors,
              usePaletteRamp: true,
            );
            buf.setPixel(dx, dy, shaded);
          }
        }
      }
      return;
    }
    if (activeTool == MobileToolId.pencil &&
        (brushInkMode == MobileBrushInkMode.dither50 ||
            brushInkMode == MobileBrushInkMode.dither25 ||
            brushInkMode == MobileBrushInkMode.dither75)) {
      final pts =
          PixelBuffer.computeSymmetryPoints(x, y, width, height, symmetryMode);
      final half = brushSize ~/ 2;
      final altColor = useSecondary ? primaryColor : secondaryColor;
      for (final pt in pts) {
        for (int oy = -half; oy < brushSize - half; oy++) {
          for (int ox = -half; ox < brushSize - half; ox++) {
            final dx = pt.x + ox;
            final dy = pt.y + oy;
            if (!buf.isWithinBounds(dx, dy)) continue;
            final usePrim =
                ProToolsEngine.shouldPaintDitherPixel(dx, dy, brushInkMode);
            buf.setPixel(dx, dy, usePrim ? color : altColor);
          }
        }
      }
      return;
    }
    if (activeTool == MobileToolId.pencil &&
        brushInkMode == MobileBrushInkMode.spray) {
      final pts = PixelBuffer.computeSymmetryPoints(
        x,
        y,
        width,
        height,
        symmetryMode,
        axisX: symmetryAxisX,
        axisY: symmetryAxisY,
      );
      final radius = math.max(2, brushSize * 2);
      final nowSeed = DateTime.now().microsecondsSinceEpoch;
      for (final pt in pts) {
        final sprayPts = StudioV35Engines.computePixelSprayPoints(
          pt.x,
          pt.y,
          radius,
          sprayDensity,
          nowSeed ^ (pt.x * 73856093) ^ (pt.y * 19349663),
        );
        for (final sp in sprayPts) {
          if (buf.isWithinBounds(sp.x, sp.y)) {
            buf.setPixel(sp.x, sp.y, color);
          }
        }
      }
      return;
    }
    if (activeTool == MobileToolId.pencil &&
        brushInkMode == MobileBrushInkMode.liveOutline) {
      final pts = PixelBuffer.computeSymmetryPoints(
        x,
        y,
        width,
        height,
        symmetryMode,
        axisX: symmetryAxisX,
        axisY: symmetryAxisY,
      );
      final outlineCol = useSecondary ? primaryColor : secondaryColor;
      for (final pt in pts) {
        StudioV36Engines.paintLiveOutlinePoint(
          buf,
          pt.x,
          pt.y,
          brushSize,
          color,
          outlineCol,
        );
      }
      return;
    }
    if (activeTool == MobileToolId.pencil &&
        brushInkMode == MobileBrushInkMode.colorEraser) {
      final pts = PixelBuffer.computeSymmetryPoints(
        x,
        y,
        width,
        height,
        symmetryMode,
        axisX: symmetryAxisX,
        axisY: symmetryAxisY,
      );
      for (final pt in pts) {
        StudioV36Engines.eraseMatchingColorPoint(
          buf,
          pt.x,
          pt.y,
          brushSize,
          primaryColor,
          tolerance: fillTolerance,
        );
      }
      return;
    }
    _paintSymmetricalPoint(buf, x, y, color);
  }

  void _paintSymmetricalPoint(PixelBuffer buf, int x, int y, RGBA color) {
    final pts = PixelBuffer.computeSymmetryPoints(
      x,
      y,
      width,
      height,
      symmetryMode,
      axisX: symmetryAxisX,
      axisY: symmetryAxisY,
    );
    for (final pt in pts) {
      buf.stampBrush(pt.x, pt.y, brushSize, color);
    }
  }

  void _paintSymmetricalLine(
      PixelBuffer buf, int x0, int y0, int x1, int y1, RGBA color) {
    final sPts = PixelBuffer.computeSymmetryPoints(
      x0,
      y0,
      width,
      height,
      symmetryMode,
      axisX: symmetryAxisX,
      axisY: symmetryAxisY,
    );
    final ePts = PixelBuffer.computeSymmetryPoints(
      x1,
      y1,
      width,
      height,
      symmetryMode,
      axisX: symmetryAxisX,
      axisY: symmetryAxisY,
    );
    for (int i = 0; i < math.min(sPts.length, ePts.length); i++) {
      buf.drawBresenhamLine(
          sPts[i].x, sPts[i].y, ePts[i].x, ePts[i].y, color, brushSize);
    }
  }

  void _drawShapeOn(
      PixelBuffer buf, int x0, int y0, int x1, int y1, RGBA color) {
    if (activeTool == MobileToolId.line) {
      buf.drawBresenhamLine(x0, y0, x1, y1, color, brushSize);
    } else if (activeTool == MobileToolId.curve) {
      final mx = (x0 + x1) / 2.0;
      final my = (y0 + y1) / 2.0;
      final dx = x1 - x0;
      final dy = y1 - y0;
      final bend = (curveBendPercent / 100.0) * 0.6;
      final cx = (mx - dy * bend).round();
      final cy = (my + dx * bend).round();
      buf.drawQuadraticBezierCurve(x0, y0, cx, cy, x1, y1, color, brushSize);
    } else if (activeTool == MobileToolId.rectangle) {
      buf.drawRectangle(x0, y0, x1, y1, color,
          filled: shapeFilled, brushSize: brushSize);
    } else if (activeTool == MobileToolId.ellipse) {
      buf.drawEllipse(x0, y0, x1, y1, color,
          filled: shapeFilled, brushSize: brushSize);
    }
  }

  // --- Seleção Retangular: Copiar / Recortar / Colar / Apagar ---
  void clearSelection() {
    if (selectionRect == null && selectionPolygonMask == null) return;
    selectionRect = null;
    selectionInverted = false;
    selectionPolygonMask = null;
    _lassoPoints.clear();
    statusMessage = 'Seleção limpa.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void copySelection() {
    final sel = selectionRect;
    if (sel == null) return;
    _selectionClipboard = activeCelBuffer.extractSubRect(
      sel.x,
      sel.y,
      sel.width,
      sel.height,
    );
    statusMessage = 'Seleção ${sel.width}×${sel.height}px copiada.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void cutSelection() {
    final sel = selectionRect;
    if (sel == null || activeLayer.locked || !activeLayer.visible) return;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    _selectionClipboard = activeCelBuffer.extractSubRect(
      sel.x,
      sel.y,
      sel.width,
      sel.height,
    );
    for (int sy = 0; sy < sel.height; sy++) {
      for (int sx = 0; sx < sel.width; sx++) {
        activeCelBuffer.setPixel(
          sel.x + sx,
          sel.y + sy,
          const RGBA(0, 0, 0, 0),
        );
      }
    }
    _pushCelHistory(
      'Recortar Seleção',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    statusMessage = 'Seleção ${sel.width}×${sel.height}px recortada.';
    feedbackRevision++;
    notifyListeners();
  }

  void deleteSelection() {
    final sel = selectionRect;
    if (sel == null || activeLayer.locked || !activeLayer.visible) return;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final polyMask = selectionPolygonMask;
    if (polyMask != null && polyMask.length == width * height) {
      for (int y = 0; y < height; y++) {
        for (int x = 0; x < width; x++) {
          final inside = polyMask[y * width + x] == 1;
          if (selectionInverted ? !inside : inside) {
            activeCelBuffer.setPixel(x, y, const RGBA(0, 0, 0, 0));
          }
        }
      }
    } else if (selectionInverted) {
      for (int y = 0; y < height; y++) {
        for (int x = 0; x < width; x++) {
          if (ProToolsEngine.isPointInSelection(x, y,
              selectionRect: sel, selectionInverted: true)) {
            activeCelBuffer.setPixel(x, y, const RGBA(0, 0, 0, 0));
          }
        }
      }
    } else {
      for (int sy = 0; sy < sel.height; sy++) {
        for (int sx = 0; sx < sel.width; sx++) {
          activeCelBuffer.setPixel(
            sel.x + sx,
            sel.y + sy,
            const RGBA(0, 0, 0, 0),
          );
        }
      }
    }
    _pushCelHistory(
      'Apagar Seleção',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    statusMessage = 'Pixels da seleção apagados.';
    feedbackRevision++;
    notifyListeners();
  }

  void pasteSelection() {
    final clip = _selectionClipboard;
    if (clip == null || activeLayer.locked || !activeLayer.visible) return;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final dstX = (selectionRect?.x ?? 0).clamp(0, math.max(0, width - 1)).toInt();
    final dstY = (selectionRect?.y ?? 0).clamp(0, math.max(0, height - 1)).toInt();
    for (int sy = 0; sy < clip.height; sy++) {
      for (int sx = 0; sx < clip.width; sx++) {
        final px = clip.getPixel(sx, sy);
        if (px.a > 0) {
          activeCelBuffer.setPixel(dstX + sx, dstY + sy, px);
        }
      }
    }
    selectionRect = DirtyRect(
      x: dstX,
      y: dstY,
      width: math.min(clip.width, width - dstX),
      height: math.min(clip.height, height - dstY),
    );
    _pushCelHistory(
      'Colar Seleção',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    statusMessage = 'Seleção ${clip.width}×${clip.height}px colada em ($dstX, $dstY).';
    feedbackRevision++;
    notifyListeners();
  }

  /// Reduz as cores da camada ativa via K-Means++ (paridade com "Reduzir 8 cores" do Desktop).
  void quantizeActiveCel({int maxColors = 8}) {
    if (activeLayer.locked || !activeLayer.visible) return;
    final extracted = PdiEngine.extractPaletteKMeansPlusPlus(
      activeCelBuffer,
      maxColors: maxColors,
    );
    if (extracted.isEmpty) {
      statusMessage = 'Desenhe na camada ativa antes de quantizar cores.';
      feedbackRevision++;
      _notifyViewportOnly();
      return;
    }
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    for (int y = 0; y < height; y++) {
      for (int x = 0; x < width; x++) {
        final px = activeCelBuffer.getPixel(x, y);
        if (px.a == 0) continue;
        RGBA nearest = extracted.first;
        int bestDist = 1 << 30;
        for (final cand in extracted) {
          final dr = px.r - cand.r;
          final dg = px.g - cand.g;
          final db = px.b - cand.b;
          final d = dr * dr + dg * dg + db * db;
          if (d < bestDist) {
            bestDist = d;
            nearest = cand;
          }
        }
        activeCelBuffer.setPixel(
          x,
          y,
          RGBA(nearest.r, nearest.g, nearest.b, px.a),
        );
      }
    }
    _pushCelHistory(
      'Quantizar ($maxColors cores)',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(activeCelBuffer.data),
    );
    statusMessage = 'Camada reduzida para ${extracted.length} cores (K-Means++).';
    feedbackRevision++;
    notifyListeners();
  }

  // --- Transformações Rápidas (respeitam seleção quando ativa) ---
  void flipHorizontal() {
    if (activeLayer.locked || !activeLayer.visible) return;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    activeCelBuffer.flipHorizontal(selectionRect);
    final afterBytes = Uint8List.fromList(activeCelBuffer.data);
    _pushCelHistory(
      selectionRect != null ? 'Espelhar Seleção H' : 'Espelhar Horizontal',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      afterBytes,
    );
    _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    notifyListeners();
  }

  void flipVertical() {
    if (activeLayer.locked || !activeLayer.visible) return;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    activeCelBuffer.flipVertical(selectionRect);
    final afterBytes = Uint8List.fromList(activeCelBuffer.data);
    _pushCelHistory(
      selectionRect != null ? 'Espelhar Seleção V' : 'Espelhar Vertical',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      afterBytes,
    );
    _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    notifyListeners();
  }

  void rotate90CW() {
    if (activeLayer.locked || !activeLayer.visible) return;
    if (selectionRect == null && width != height) {
      final before = document.captureSnapshot(activeLayerId, activeFrameId);
      document.rotateDocument90CW();
      final after = document.captureSnapshot(activeLayerId, activeFrameId);
      _pushHistory('Rotacionar Canvas 90° ($width×$height)', before, after);
      if (referenceOriginalBuffer != null) {
        _recomputeReferencePixelArt();
      }
      statusMessage = 'Canvas rotacionado em 90° para $width×${height}px.';
      notifyListeners();
      return;
    }
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    activeCelBuffer.rotate90CW(selectionRect);
    final afterBytes = Uint8List.fromList(activeCelBuffer.data);
    _pushCelHistory(
      selectionRect != null ? 'Rotacionar Seleção 90°' : 'Rotacionar 90°',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      afterBytes,
    );
    _syncLinkedLayerAcrossFrames(activeLayerId, activeFrameId);
    notifyListeners();
  }

  void applyAutoOutline() {
    if (activeLayer.locked || !activeLayer.visible) return;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    activeCelBuffer.applyAutoOutline(primaryColor);
    final afterBytes = Uint8List.fromList(activeCelBuffer.data);
    _pushCelHistory(
      'Contorno Automático 1px',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      afterBytes,
    );
    notifyListeners();
  }

  void clearActiveCel() {
    if (activeLayer.locked || !activeLayer.visible) return;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    activeCelBuffer.clear();
    final afterBytes = Uint8List.fromList(activeCelBuffer.data);
    _pushCelHistory(
      'Limpar Camada',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      afterBytes,
    );
    notifyListeners();
  }

  // --- Camadas ---
  void selectLayer(String layerId) {
    if (!document.layers.any((l) => l.id == layerId)) return;
    activeLayerId = layerId;
    notifyListeners();
  }

  void addLayer() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final newId = _nextId('layer');
    final layer =
        LayerModel(id: newId, name: 'Camada ${document.layers.length + 1}');
    document.layers.insert(0, layer);
    for (final f in document.frames) {
      document.getOrCreateCel(newId, f.id);
    }
    activeLayerId = newId;
    _pushHistory('Nova Camada', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void removeActiveLayer() {
    if (document.layers.length <= 1) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    document.layers.removeWhere((l) => l.id == activeLayerId);
    document.pruneOrphanCels();
    activeLayerId = document.layers.first.id;
    _pushHistory('Remover Camada', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void toggleLayerVisibility(String layerId) {
    final l = document.layers.firstWhere((e) => e.id == layerId);
    l.visible = !l.visible;
    notifyListeners();
  }

  void toggleLayerLock(String layerId) {
    final l = document.layers.firstWhere((e) => e.id == layerId);
    l.locked = !l.locked;
    notifyListeners();
  }

  void setLayerOpacity(String layerId, int opacity) {
    final l = document.layers.firstWhere((e) => e.id == layerId);
    l.opacity = opacity.clamp(0, 100);
    notifyListeners();
  }

  void setLayerBlendMode(String layerId, String blendMode) {
    final l = document.layers.firstWhere((e) => e.id == layerId);
    const allowed = {'normal', 'multiply', 'add', 'overlay'};
    final safeMode = allowed.contains(blendMode) ? blendMode : 'normal';
    if (l.blendMode == safeMode) return;
    l.blendMode = safeMode;
    statusMessage = 'Modo de mesclagem de "${l.name}": ${safeMode.toUpperCase()}.';
    feedbackRevision++;
    notifyListeners();
  }

  void renameLayer(String layerId, String newName) {
    final trimmed = newName.trim();
    if (trimmed.isEmpty) return;
    final l = document.layers.firstWhere((e) => e.id == layerId);
    if (l.name == trimmed) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    l.name = trimmed;
    _pushHistory(
      'Renomear Camada',
      before,
      document.captureSnapshot(activeLayerId, activeFrameId),
    );
    statusMessage = 'Camada renomeada para "$trimmed".';
    feedbackRevision++;
    notifyListeners();
  }

  void duplicateActiveLayer() {
    final curIdx = document.layers.indexWhere((l) => l.id == activeLayerId);
    if (curIdx < 0) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final srcLayer = document.layers[curIdx];
    final newId = _nextId('layer-dup');
    final copyLayer = LayerModel(
      id: newId,
      name: '${srcLayer.name} (Cópia)',
      visible: srcLayer.visible,
      locked: false,
      opacity: srcLayer.opacity,
      blendMode: srcLayer.blendMode,
    );
    document.layers.insert(curIdx, copyLayer);
    for (final f in document.frames) {
      final srcCel = document.getOrCreateCel(srcLayer.id, f.id);
      final dstCel = document.getOrCreateCel(newId, f.id);
      dstCel.buffer = srcCel.buffer.clone();
      dstCel.offsetX = srcCel.offsetX;
      dstCel.offsetY = srcCel.offsetY;
    }
    activeLayerId = newId;
    _pushHistory(
      'Duplicar Camada',
      before,
      document.captureSnapshot(activeLayerId, activeFrameId),
    );
    statusMessage = 'Camada "${copyLayer.name}" duplicada.';
    feedbackRevision++;
    notifyListeners();
  }

  void moveActiveLayerUp() {
    final idx = document.layers.indexWhere((l) => l.id == activeLayerId);
    if (idx <= 0) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final layer = document.layers.removeAt(idx);
    document.layers.insert(idx - 1, layer);
    _pushHistory(
      'Subir Camada',
      before,
      document.captureSnapshot(activeLayerId, activeFrameId),
    );
    statusMessage = 'Camada "${layer.name}" movida para cima.';
    feedbackRevision++;
    notifyListeners();
  }

  void moveActiveLayerDown() {
    final idx = document.layers.indexWhere((l) => l.id == activeLayerId);
    if (idx < 0 || idx >= document.layers.length - 1) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final layer = document.layers.removeAt(idx);
    document.layers.insert(idx + 1, layer);
    _pushHistory(
      'Descer Camada',
      before,
      document.captureSnapshot(activeLayerId, activeFrameId),
    );
    statusMessage = 'Camada "${layer.name}" movida para baixo.';
    feedbackRevision++;
    notifyListeners();
  }

  void mergeActiveLayerDown() {
    final idx = document.layers.indexWhere((l) => l.id == activeLayerId);
    if (idx < 0 || idx >= document.layers.length - 1) return;
    final top = document.layers[idx];
    final bottom = document.layers[idx + 1];
    if (top.locked || bottom.locked) {
      statusMessage = 'Desbloqueie as camadas antes de mesclar abaixo.';
      feedbackRevision++;
      _notifyViewportOnly();
      return;
    }
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    for (final f in document.frames) {
      final topCel = document.getOrCreateCel(top.id, f.id);
      final bottomCel = document.getOrCreateCel(bottom.id, f.id);
      if (top.visible) {
        SpriteDocument.blendBufferSourceOver(
          bottomCel.buffer,
          topCel.buffer,
          top.opacity,
          blendMode: top.blendMode,
          offsetX: topCel.offsetX,
          offsetY: topCel.offsetY,
        );
      }
    }
    document.layers.removeAt(idx);
    document.pruneOrphanCels();
    activeLayerId = bottom.id;
    _pushHistory(
      'Mesclar Camada Abaixo',
      before,
      document.captureSnapshot(activeLayerId, activeFrameId),
    );
    statusMessage = 'Camada "${top.name}" mesclada em "${bottom.name}".';
    feedbackRevision++;
    notifyListeners();
  }

  // --- Timeline & Animação ---
  void selectFrame(String frameId) {
    if (!document.frames.any((f) => f.id == frameId)) return;
    activeFrameId = frameId;
    notifyListeners();
  }

  void selectCel(String layerId, String frameId) {
    if (!document.layers.any((l) => l.id == layerId) ||
        !document.frames.any((f) => f.id == frameId)) {
      return;
    }
    activeLayerId = layerId;
    activeFrameId = frameId;
    notifyListeners();
  }

  void addFrame() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final newId = _nextId('frame');
    final frame = FrameModel(
      id: newId,
      index: document.frames.length,
      durationMs: activeFrame.durationMs,
    );
    document.frames.add(frame);
    for (final l in document.layers) {
      final cel = document.getOrCreateCel(l.id, newId);
      if (l.linkedAcrossFrames) {
        final src = document.getOrCreateCel(l.id, activeFrameId).buffer;
        if (cel.buffer.data.length == src.data.length) {
          cel.buffer.data.setAll(0, src.data);
        }
      }
    }
    activeFrameId = newId;
    _pushHistory('Novo Frame', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void duplicateActiveFrame() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final curIdx = document.frames.indexWhere((f) => f.id == activeFrameId);
    final safeIdx = curIdx < 0 ? 0 : curIdx;
    final newId = _nextId('frame-dup');
    final dup = FrameModel(
      id: newId,
      index: safeIdx + 1,
      durationMs: activeFrame.durationMs,
    );
    document.frames.insert(safeIdx + 1, dup);
    for (int i = 0; i < document.frames.length; i++) {
      document.frames[i].index = i;
    }
    for (final l in document.layers) {
      final src = document.getOrCreateCel(l.id, activeFrameId);
      final dst = document.getOrCreateCel(l.id, newId);
      dst.buffer = src.buffer.clone();
      dst.offsetX = src.offsetX;
      dst.offsetY = src.offsetY;
    }
    document.clampTagsToFrameCount();
    activeFrameId = newId;
    _pushHistory('Duplicar Frame', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void removeActiveFrame() {
    if (document.frames.length <= 1) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    document.frames.removeWhere((f) => f.id == activeFrameId);
    for (int i = 0; i < document.frames.length; i++) {
      document.frames[i].index = i;
    }
    document.pruneOrphanCels();
    document.clampTagsToFrameCount();
    activeFrameId = document.frames.first.id;
    _pushHistory('Excluir Frame', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void setActiveFrameDuration(int ms) {
    activeFrame.durationMs = ms.clamp(16, 10000);
    statusMessage = 'Duração do frame: ${activeFrame.durationMs}ms.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void toggleLoopPlayback() {
    loopPlayback = !loopPlayback;
    statusMessage = loopPlayback ? 'Loop de animação ativado.' : 'Loop desativado.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void cyclePlaybackDirection() {
    const dirs = PlaybackDirection.values;
    final nextIdx = (dirs.indexOf(playbackDirection) + 1) % dirs.length;
    playbackDirection = dirs[nextIdx];
    _pingPongDelta = playbackDirection == PlaybackDirection.reverse ? -1 : 1;
    final label = switch (playbackDirection) {
      PlaybackDirection.forward => 'Avanço (→)',
      PlaybackDirection.reverse => 'Reverso (←)',
      PlaybackDirection.pingPong => 'Ping-Pong (⇄)',
    };
    statusMessage = 'Direção da reprodução: $label.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void restartPlayback() {
    if (document.frames.isEmpty) return;
    activeFrameId = playbackDirection == PlaybackDirection.reverse
        ? document.frames.last.id
        : document.frames.first.id;
    _pingPongDelta = playbackDirection == PlaybackDirection.reverse ? -1 : 1;
    notifyListeners();
  }

  void toggleLivePreview() {
    showLivePreview = !showLivePreview;
    statusMessage = showLivePreview
        ? 'Painel de Preview Ao Vivo ativado (${livePreviewScale}x).'
        : 'Painel de Preview Ao Vivo ocultado.';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setLivePreviewScale(int sc) {
    livePreviewScale = sc.clamp(1, 4);
    _notifyViewportOnly();
  }

  void togglePlayback() {
    if (isPlaying) {
      stopPlayback();
    } else {
      isPlaying = true;
      _pingPongDelta = playbackDirection == PlaybackDirection.reverse ? -1 : 1;
      _scheduleNextTick();
      _notifyViewportOnly();
    }
  }

  void stopPlayback() {
    _playbackTimer?.cancel();
    _playbackTimer = null;
    if (isPlaying) {
      isPlaying = false;
      _notifyViewportOnly();
    }
  }

  void _scheduleNextTick() {
    _playbackTimer?.cancel();
    if (!isPlaying) return;
    final delayMs = math.max(16, (activeFrame.durationMs / playbackSpeed).round());
    _playbackTimer = Timer(Duration(milliseconds: delayMs), () {
      if (!isPlaying) return;
      final total = document.frames.length;
      if (total <= 1) {
        if (!loopPlayback) {
          isPlaying = false;
          _notifyViewportOnly();
          return;
        }
        _scheduleNextTick();
        return;
      }

      final idx = document.frames.indexWhere((f) => f.id == activeFrameId);
      final cur = idx < 0 ? 0 : idx;
      int nextIdx = cur;

      switch (playbackDirection) {
        case PlaybackDirection.forward:
          if (cur + 1 < total) {
            nextIdx = cur + 1;
          } else if (loopPlayback) {
            nextIdx = 0;
          } else {
            isPlaying = false;
            _notifyViewportOnly();
            return;
          }
          break;
        case PlaybackDirection.reverse:
          if (cur - 1 >= 0) {
            nextIdx = cur - 1;
          } else if (loopPlayback) {
            nextIdx = total - 1;
          } else {
            isPlaying = false;
            _notifyViewportOnly();
            return;
          }
          break;
        case PlaybackDirection.pingPong:
          var candidate = cur + _pingPongDelta;
          if (candidate >= total) {
            _pingPongDelta = -1;
            candidate = math.max(0, total - 2);
          } else if (candidate < 0) {
            if (!loopPlayback) {
              isPlaying = false;
              _notifyViewportOnly();
              return;
            }
            _pingPongDelta = 1;
            candidate = math.min(total - 1, 1);
          }
          nextIdx = candidate;
          break;
      }

      activeFrameId = document.frames[nextIdx].id;
      notifyListeners();
      _scheduleNextTick();
    });
  }

  // --- Creation & Animation Assistants v1 (Offline) ---
  void generateSilhouette(SilhouetteCategory category) {
    if (activeLayer.locked || !activeLayer.visible) return;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final generated = AssistantsEngine.generateParametricSilhouette(
      width: width,
      height: height,
      category: category,
      palette: activePalette.colors,
    );
    document.getOrCreateCel(activeLayerId, activeFrameId).buffer = generated;
    _pushCelHistory(
      'Gerar Silhueta (${category.name})',
      activeLayerId,
      activeFrameId,
      beforeBytes,
      Uint8List.fromList(generated.data),
    );
    statusMessage = 'Silhueta ${category.name} gerada no quadro ativo.';
    notifyListeners();
  }

  void runDiagnostics() {
    lastIssues = AssistantsEngine.analyzePixelArtIssues(activeCelBuffer);
    statusMessage = lastIssues.isEmpty
        ? 'Diagnóstico concluído: nenhum ruído ou serrilhado detectado!'
        : '${lastIssues.length} ocorrência(s) técnica(s) detectada(s).';
    notifyListeners();
  }

  void autoFixPixelIssues() {
    if (activeLayer.locked || !activeLayer.visible) return;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final fixed = AssistantsEngine.autoFixIssues(activeCelBuffer);
    lastIssues = AssistantsEngine.analyzePixelArtIssues(activeCelBuffer);
    if (fixed > 0) {
      _pushCelHistory(
        'Auto-Corrigir Pixel Art',
        activeLayerId,
        activeFrameId,
        beforeBytes,
        Uint8List.fromList(activeCelBuffer.data),
      );
    }
    statusMessage = '$fixed pixel(s) órfão(s) corrigido(s).';
    notifyListeners();
  }

  void applyDirectionalShading(LightDirection dir) {
    if (activeLayer.locked || !activeLayer.visible) return;
    final beforeBytes = Uint8List.fromList(activeCelBuffer.data);
    final count = AssistantsEngine.applyGeometricShading(activeCelBuffer, dir);
    if (count > 0) {
      _pushCelHistory(
        'Sombreamento Geométrico',
        activeLayerId,
        activeFrameId,
        beforeBytes,
        Uint8List.fromList(activeCelBuffer.data),
      );
    }
    statusMessage = 'Luz e sombra aplicadas em $count pixels.';
    notifyListeners();
  }

  void applyAnimationTemplate(String templateId) {
    if (activeLayer.locked || !activeLayer.visible) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final baseBuf = activeCelBuffer.clone();
    final cycle = AssistantsEngine.generateAnimationCycle(baseBuf, templateId);
    if (cycle.length <= 1) {
      statusMessage = 'Desenhe um sprite antes de gerar o ciclo de animação.';
      notifyListeners();
      return;
    }

    final oldFirstFrameId = document.frames.first.id;
    final staticLayerBackups = <String, PixelBuffer>{};
    for (final l in document.layers) {
      if (l.id != activeLayerId) {
        staticLayerBackups[l.id] =
            document.getOrCreateCel(l.id, oldFirstFrameId).buffer.clone();
      }
    }

    document.frames.clear();
    for (int i = 0; i < cycle.length; i++) {
      final fId = _nextId('frame-$templateId-$i');
      document.frames.add(
          FrameModel(id: fId, index: i, durationMs: 110, tag: templateId));
      for (final l in document.layers) {
        final cel = document.getOrCreateCel(l.id, fId);
        if (l.id == activeLayerId) {
          cel.buffer = cycle[i];
        } else if (staticLayerBackups.containsKey(l.id)) {
          cel.buffer = staticLayerBackups[l.id]!.clone();
        }
      }
    }
    document.pruneOrphanCels();
    document.clampTagsToFrameCount();
    activeFrameId = document.frames.first.id;
    _pushHistory('Ciclo de Animação ($templateId)', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    statusMessage =
        'Ciclo "$templateId" (${cycle.length} frames) gerado com sucesso!';
    notifyListeners();
  }

  void insertInBetweenFrame() {
    if (document.frames.length < 2) return;
    if (activeLayer.locked || !activeLayer.visible) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final idx = document.frames.indexWhere((f) => f.id == activeFrameId);
    final safeIdx = idx < 0 ? 0 : idx;
    final nextIdx = (safeIdx + 1) % document.frames.length;
    final bufA = document
        .getOrCreateCel(activeLayerId, document.frames[safeIdx].id)
        .buffer;
    final bufB = document
        .getOrCreateCel(activeLayerId, document.frames[nextIdx].id)
        .buffer;
    final midBuf = AssistantsEngine.generateDiscreteInBetween(bufA, bufB);

    final newId = _nextId('frame-inbetween');
    document.frames.insert(
      safeIdx + 1,
      FrameModel(
          id: newId, index: safeIdx + 1, durationMs: activeFrame.durationMs),
    );
    for (int i = 0; i < document.frames.length; i++) {
      document.frames[i].index = i;
    }
    for (final l in document.layers) {
      final cel = document.getOrCreateCel(l.id, newId);
      if (l.linkedAcrossFrames) {
        final src = document.getOrCreateCel(l.id, activeFrameId).buffer;
        if (cel.buffer.data.length == src.data.length) {
          cel.buffer.data.setAll(0, src.data);
        }
      }
    }
    document.getOrCreateCel(activeLayerId, newId).buffer = midBuf;
    document.clampTagsToFrameCount();
    activeFrameId = newId;
    _pushHistory('Inserir In-Between', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    statusMessage = 'Quadro intermediário (In-Between) inserido.';
    notifyListeners();
  }

  void stabilizeAnimationGroundLine() {
    if (activeLayer.locked || !activeLayer.visible) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final buffers = document.frames
        .map((f) => document.getOrCreateCel(activeLayerId, f.id).buffer)
        .toList();
    final adjusted = AssistantsEngine.stabilizeGroundLine(buffers);
    if (adjusted > 0) {
      _pushHistory('Estabilizar Linha dos Pés', before,
          document.captureSnapshot(activeLayerId, activeFrameId));
    }
    statusMessage = '$adjusted frame(s) alinhado(s) à linha do chão.';
    notifyListeners();
  }

  // --- Conversor Imagem Real -> Pixel Art & Guia de Referência (Do Lado / Por Baixo) ---
  PixelBuffer? get activeReferenceBuffer =>
      referenceSourceMode == ReferenceSourceMode.original
          ? (_cachedCroppedOriginalRef ?? referenceOriginalBuffer)
          : referencePixelatedBuffer;

  /// Decodifica bytes PNG/JPG/WebP reais (da galeria/arquivos Android) via engine Flutter
  /// e carrega no conversor Imagem Real -> Pixel Art com limite seguro de 512px no maior lado.
  Future<bool> importRealImageBytes(
    Uint8List encodedBytes,
    String fileName, {
    ReferenceDisplayMode? displayMode,
  }) async {
    ui.ImmutableBuffer? immBuf;
    ui.ImageDescriptor? descriptor;
    ui.Codec? codec;
    ui.Image? decoded;
    try {
      immBuf = await ui.ImmutableBuffer.fromUint8List(encodedBytes);
      descriptor = await ui.ImageDescriptor.encoded(immBuf);
      final srcW = descriptor.width;
      final srcH = descriptor.height;
      if (srcW <= 0 || srcH <= 0) {
        statusMessage = 'Imagem inválida ou vazia.';
        feedbackRevision++;
        _notifyViewportOnly();
        return false;
      }

      const maxEdge = 512;
      int targetW = srcW;
      int targetH = srcH;
      if (srcW > maxEdge || srcH > maxEdge) {
        final scale = maxEdge / math.max(srcW, srcH);
        targetW = math.max(1, (srcW * scale).round());
        targetH = math.max(1, (srcH * scale).round());
      }

      codec = await descriptor.instantiateCodec(
        targetWidth: targetW,
        targetHeight: targetH,
      );
      final frameInfo = await codec.getNextFrame();
      decoded = frameInfo.image;
      final byteData =
          await decoded.toByteData(format: ui.ImageByteFormat.rawRgba);
      if (byteData == null) {
        statusMessage = 'Falha ao extrair pixels RGBA da imagem.';
        feedbackRevision++;
        _notifyViewportOnly();
        return false;
      }

      final rgba = byteData.buffer.asUint8List(
        byteData.offsetInBytes,
        byteData.lengthInBytes,
      );
      final cleanName = fileName.replaceAll(RegExp(r'\.[^.]+$'), '').trim();
      final buf = PixelBuffer(
        decoded.width,
        decoded.height,
        Uint8List.fromList(rgba),
      );
      referenceCropCenterX = 0.5;
      referenceCropCenterY = 0.5;
      referenceCropZoom = 1.0;
      loadReferenceImageBuffer(
        buf,
        cleanName.isNotEmpty ? cleanName : 'Foto_Importada',
        displayMode: displayMode ?? ReferenceDisplayMode.both,
      );
      return true;
    } catch (e) {
      statusMessage = 'Erro ao decodificar imagem "$fileName": $e';
      feedbackRevision++;
      _notifyViewportOnly();
      return false;
    } finally {
      decoded?.dispose();
      codec?.dispose();
      descriptor?.dispose();
      immBuf?.dispose();
    }
  }

  void loadReferenceImageBuffer(
    PixelBuffer sourceBuf,
    String name, {
    ReferenceDisplayMode? displayMode,
  }) {
    referenceOriginalBuffer = sourceBuf.clone();
    referenceImageName = name;
    hasReferenceImage = true;
    if (displayMode != null) {
      referenceDisplayMode = displayMode;
    } else if (referenceDisplayMode == ReferenceDisplayMode.off) {
      referenceDisplayMode = ReferenceDisplayMode.both;
    }
    _recomputeReferencePixelArt();
    statusMessage =
        'Imagem "$name" (${sourceBuf.width}×${sourceBuf.height}) convertida para Pixel Art ($width×$height).';
    feedbackRevision++;
    notifyListeners();
    if (referenceAutoDrawOnImport) {
      drawReferenceToCanvas();
    }
  }

  void loadSampleRealImage(
    String preset, {
    ReferenceDisplayMode? displayMode,
  }) {
    final sample = AssistantsEngine.generateSampleRealImage(preset, size: 72);
    loadReferenceImageBuffer(
      sample,
      preset == 'landscape' ? 'Paisagem_Real' : 'Retrato_Cavaleiro_Real',
      displayMode: displayMode,
    );
  }

  void _recomputeReferencePixelArt() {
    if (referenceOriginalBuffer == null) {
      _cachedCroppedOriginalRef = null;
      return;
    }
    final syncedOpts = referencePdiOptions.copyWith(
      presetId: referencePresetId,
      quantizeToActivePalette: referenceUsePalette,
      cleanupOrphans: referenceCleanupOrphans,
      autoOutline: referenceAutoOutline,
      cropCenterX: referenceCropCenterX,
      cropCenterY: referenceCropCenterY,
      cropZoom: referenceCropZoom,
    );
    referencePdiOptions = syncedOpts;
    final crop = effectiveCropRect;
    if (crop != null) {
      _cachedCroppedOriginalRef = referenceOriginalBuffer!.extractSubRect(
        crop.x,
        crop.y,
        crop.width,
        crop.height,
      );
    } else {
      _cachedCroppedOriginalRef = referenceOriginalBuffer!.clone();
    }
    referencePixelatedBuffer = PdiEngine.convertImageToPixelArt(
      source: referenceOriginalBuffer!,
      targetWidth: width,
      targetHeight: height,
      options: syncedOpts,
      activePalette: activePalette.colors,
    );
    referenceRevision++;
  }

  void updateReferencePdiOptions(MobilePdiOptions next) {
    referencePdiOptions = next;
    referencePresetId = next.presetId;
    referenceUsePalette = next.quantizeToActivePalette;
    referenceDithering = next.ditherMode != MobileDitherMode.none;
    referenceRemoveBg = next.removeBackground != MobileBackgroundRemovalMode.none;
    referenceCleanupOrphans = next.cleanupOrphans;
    referenceAutoOutline = next.autoOutline;
    referenceCropZoom = next.cropZoom;
    referenceCropCenterX = next.cropCenterX;
    referenceCropCenterY = next.cropCenterY;
    _recomputeReferencePixelArt();
    notifyListeners();
  }

  void applyReferencePreset(String presetId) {
    final preset = kMobilePdiPresets[presetId] ?? kMobilePdiPresets['clean_sprite']!;
    final merged = preset.copyWith(
      cropZoom: referenceCropZoom,
      cropCenterX: referenceCropCenterX,
      cropCenterY: referenceCropCenterY,
    );
    updateReferencePdiOptions(merged);
    final label = switch (presetId) {
      'cutout_sprite' => 'Recortar Fundo (Flood-Border) + Contorno 1px',
      'retro_16bit' => 'Retrô 16-Bit (Dither Atkinson)',
      'classic_8bit' => 'Clássico 8-Bit (Bayer 4×4)',
      'lineart_guide' => 'Guia de Traço / Lineart (Edge-Aware)',
      _ => 'Sprite Limpo (K-Means++ Cel-Shaded)',
    };
    statusMessage = 'Perfil PDI aplicado: $label.';
    notifyListeners();
  }

  void extractReferencePaletteToStudio() {
    final pix = referencePixelatedBuffer;
    if (pix == null) return;
    final extracted = PdiEngine.extractPaletteKMeansPlusPlus(
      pix,
      maxColors: referencePdiOptions.maxColors,
    );
    if (extracted.isEmpty) return;
    final newPal = PalettePreset(
      id: 'pal-ref-${DateTime.now().millisecondsSinceEpoch}',
      name: 'Ref: $referenceImageName',
      colors: extracted,
    );
    palettes.insert(0, newPal);
    document.activePaletteId = newPal.id;
    primaryColor = extracted.first;
    statusMessage =
        'Paleta K-Means++ "${newPal.name}" (${extracted.length} cores) extraída!';
    notifyListeners();
  }

  void setReferenceCrop({
    double? centerX,
    double? centerY,
    double? zoom,
  }) {
    if (centerX != null) {
      referenceCropCenterX = centerX.clamp(0.0, 1.0);
    }
    if (centerY != null) {
      referenceCropCenterY = centerY.clamp(0.0, 1.0);
    }
    if (zoom != null) {
      referenceCropZoom = zoom.clamp(1.0, 4.0);
    }
    _recomputeReferencePixelArt();
    final crop = effectiveCropRect;
    if (crop != null) {
      statusMessage =
          'Enquadramento atualizado: recorte ${crop.width}×${crop.height}px → grade $width×$height.';
    }
    notifyListeners();
  }

  void setReferenceDisplayMode(ReferenceDisplayMode mode) {
    referenceDisplayMode = mode;
    statusMessage = mode == ReferenceDisplayMode.underlay
        ? 'Referência posicionada POR BAIXO do quadro para desenhar por cima.'
        : mode == ReferenceDisplayMode.sideBySide
            ? 'Referência posicionada DO LADO do quadro de pixel.'
            : mode == ReferenceDisplayMode.both
                ? 'Referência exibida DO LADO e POR BAIXO do quadro.'
                : 'Guia de referência ocultada.';
    notifyListeners();
  }

  void setReferenceSourceMode(ReferenceSourceMode mode) {
    referenceSourceMode = mode;
    referenceRevision++;
    statusMessage = mode == ReferenceSourceMode.pixelated
        ? 'Exibindo referência transformada em Pixel Art.'
        : 'Exibindo imagem de referência original (recorte sincronizado).';
    feedbackRevision++;
    _notifyViewportOnly();
  }

  void setReferenceOpacity(double opacity) {
    referenceOpacity = opacity.clamp(0.10, 1.0);
    _notifyViewportOnly();
  }

  void setReferenceDrawSettings({
    MobileReferenceDrawTarget? target,
    bool? applyToAllFrames,
    bool? hideUnderlayAfterDraw,
    bool? autoDrawOnImport,
    bool? extractPaletteOnDraw,
    MobileReferenceAutoDrawOrder? animatedOrder,
  }) {
    if (target != null) referenceDrawTarget = target;
    if (applyToAllFrames != null) referenceApplyToAllFrames = applyToAllFrames;
    if (hideUnderlayAfterDraw != null) {
      referenceHideUnderlayAfterDraw = hideUnderlayAfterDraw;
    }
    if (autoDrawOnImport != null) referenceAutoDrawOnImport = autoDrawOnImport;
    if (extractPaletteOnDraw != null) {
      referenceExtractPaletteOnDraw = extractPaletteOnDraw;
    }
    if (animatedOrder != null) referenceAutoDrawOrder = animatedOrder;
    notifyListeners();
  }

  void drawReferenceToCanvas({
    MobileReferenceDrawTarget? targetOverride,
    bool? applyToAllFramesOverride,
    bool? hideUnderlayOverride,
    bool? extractPaletteOverride,
  }) {
    if (isAutoDrawingReference) {
      finishAnimatedReferenceAutoDraw();
    }
    final pix = referencePixelatedBuffer;
    if (pix == null) return;

    final target = targetOverride ?? referenceDrawTarget;
    final allFrames = applyToAllFramesOverride ?? referenceApplyToAllFrames;
    final hideUnderlay = hideUnderlayOverride ?? referenceHideUnderlayAfterDraw;
    final extractPal = extractPaletteOverride ?? referenceExtractPaletteOnDraw;

    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final refName =
        referenceImageName.isNotEmpty ? referenceImageName : 'Imagem';
    final targetFrameIds = allFrames
        ? document.frames.map((f) => f.id).toList()
        : <String>[activeFrameId];

    String finalLayerId = activeLayerId;
    String historyLabel = 'Desenhar Referência "$refName"';
    String msg = '';

    if (target == MobileReferenceDrawTarget.separatedLayers) {
      final smart = ReferenceAutoDrawEngine.decomposeIntoSmartLayers(pix);
      final outlineId = _nextId('layer-ref-outline');
      final shadingId = _nextId('layer-ref-shading');
      final baseId = _nextId('layer-ref-base');

      document.layers.insertAll(0, [
        LayerModel(id: outlineId, name: 'Contorno ($refName)'),
        LayerModel(id: shadingId, name: 'Sombras & Luzes ($refName)'),
        LayerModel(id: baseId, name: 'Cores Base ($refName)'),
      ]);
      for (final f in document.frames) {
        document.getOrCreateCel(outlineId, f.id);
        document.getOrCreateCel(shadingId, f.id);
        document.getOrCreateCel(baseId, f.id);
      }
      for (final fid in targetFrameIds) {
        ReferenceAutoDrawEngine.blitOntoTarget(
          smart.outline,
          document.getOrCreateCel(outlineId, fid).buffer,
          merge: false,
        );
        ReferenceAutoDrawEngine.blitOntoTarget(
          smart.shading,
          document.getOrCreateCel(shadingId, fid).buffer,
          merge: false,
        );
        ReferenceAutoDrawEngine.blitOntoTarget(
          smart.base,
          document.getOrCreateCel(baseId, fid).buffer,
          merge: false,
        );
      }
      finalLayerId = smart.outlineCount > 0 ? outlineId : baseId;
      historyLabel = 'Desenhar Referência em 3 Camadas';
      msg =
          'Referência desenhada em 3 camadas: Contorno (${smart.outlineCount}px), Base (${smart.baseCount}px) e Sombras/Luzes (${smart.shadingCount}px)!';
    } else if (target == MobileReferenceDrawTarget.activeLayerMerge ||
        target == MobileReferenceDrawTarget.activeLayerReplace) {
      final cur = activeLayer;
      if (cur.locked) {
        final newId = _nextId('layer-ref');
        final newLayer = LayerModel(id: newId, name: 'PixelArt ($refName)');
        document.layers.insert(0, newLayer);
        for (final f in document.frames) {
          document.getOrCreateCel(newId, f.id);
        }
        for (final fid in targetFrameIds) {
          final dst = document.getOrCreateCel(newId, fid).buffer;
          if (referenceStampScalePercent < 100) {
            ProToolsEngine.blitReferenceStampedOntoTarget(
              pix,
              dst,
              scalePercent: referenceStampScalePercent,
              offsetXPercent: referenceStampOffsetXPercent,
              offsetYPercent: referenceStampOffsetYPercent,
              merge: false,
            );
          } else {
            ReferenceAutoDrawEngine.blitOntoTarget(pix, dst, merge: false);
          }
        }
        finalLayerId = newId;
        msg =
            'Camada ativa bloqueada — desenhado em nova camada "${newLayer.name}"!';
      } else {
        if (!cur.visible) cur.visible = true;
        final isMerge = target == MobileReferenceDrawTarget.activeLayerMerge;
        for (final fid in targetFrameIds) {
          final dst = document.getOrCreateCel(cur.id, fid).buffer;
          if (referenceStampScalePercent < 100) {
            ProToolsEngine.blitReferenceStampedOntoTarget(
              pix,
              dst,
              scalePercent: referenceStampScalePercent,
              offsetXPercent: referenceStampOffsetXPercent,
              offsetYPercent: referenceStampOffsetYPercent,
              merge: isMerge,
            );
          } else {
            ReferenceAutoDrawEngine.blitOntoTarget(pix, dst, merge: isMerge);
          }
        }
        finalLayerId = cur.id;
        historyLabel = isMerge
            ? 'Mesclar Referência em "${cur.name}"'
            : 'Substituir "${cur.name}" pela Referência';
        msg = isMerge
            ? 'Referência mesclada na camada "${cur.name}"!'
            : 'Referência desenhada substituindo "${cur.name}"!';
      }
    } else {
      final newId = _nextId('layer-ref');
      final newLayer = LayerModel(id: newId, name: 'PixelArt ($refName)');
      document.layers.insert(0, newLayer);
      for (final f in document.frames) {
        document.getOrCreateCel(newId, f.id);
      }
      for (final fid in targetFrameIds) {
        final dst = document.getOrCreateCel(newId, fid).buffer;
        if (referenceStampScalePercent < 100) {
          ProToolsEngine.blitReferenceStampedOntoTarget(
            pix,
            dst,
            scalePercent: referenceStampScalePercent,
            offsetXPercent: referenceStampOffsetXPercent,
            offsetYPercent: referenceStampOffsetYPercent,
            merge: false,
          );
        } else {
          ReferenceAutoDrawEngine.blitOntoTarget(pix, dst, merge: false);
        }
      }
      finalLayerId = newId;
      historyLabel = 'Transformar Imagem em Camada';
      msg = 'Referência desenhada na nova camada "${newLayer.name}"!';
    }

    activeLayerId = finalLayerId;
    _pushHistory(
      historyLabel,
      before,
      document.captureSnapshot(activeLayerId, activeFrameId),
    );

    if (hideUnderlay) {
      if (referenceDisplayMode == ReferenceDisplayMode.underlay) {
        referenceDisplayMode = ReferenceDisplayMode.off;
      } else if (referenceDisplayMode == ReferenceDisplayMode.both) {
        referenceDisplayMode = ReferenceDisplayMode.sideBySide;
      }
    }

    statusMessage = msg;
    feedbackRevision++;
    notifyListeners();

    if (extractPal) {
      extractReferencePaletteToStudio();
    }
  }

  void startAnimatedReferenceAutoDraw({
    MobileReferenceDrawTarget? targetOverride,
    bool? applyToAllFramesOverride,
    bool? hideUnderlayOverride,
    bool? extractPaletteOverride,
    MobileReferenceAutoDrawOrder? orderOverride,
  }) {
    if (isAutoDrawingReference) {
      cancelAnimatedReferenceAutoDraw();
    }
    final pix = referencePixelatedBuffer;
    if (pix == null) return;

    final target = targetOverride ?? referenceDrawTarget;
    final allFrames = applyToAllFramesOverride ?? referenceApplyToAllFrames;
    final hideUnderlay = hideUnderlayOverride ?? referenceHideUnderlayAfterDraw;
    final extractPal = extractPaletteOverride ?? referenceExtractPaletteOnDraw;
    final order = orderOverride ?? referenceAutoDrawOrder;

    final steps = ReferenceAutoDrawEngine.buildAutoDrawSequence(
      pix,
      order: order,
    );
    if (steps.isEmpty) return;

    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final refName =
        referenceImageName.isNotEmpty ? referenceImageName : 'Imagem';
    final targetFrameIds = allFrames
        ? document.frames.map((f) => f.id).toList()
        : <String>[activeFrameId];

    String? singleId;
    ({String outline, String shading, String base})? sepIds;
    String finalLayerId = activeLayerId;
    String label = 'Auto-Desenhar Referência "$refName"';

    if (target == MobileReferenceDrawTarget.separatedLayers) {
      final oId = _nextId('layer-ref-outline');
      final sId = _nextId('layer-ref-shading');
      final bId = _nextId('layer-ref-base');
      document.layers.insertAll(0, [
        LayerModel(id: oId, name: 'Contorno ($refName)'),
        LayerModel(id: sId, name: 'Sombras & Luzes ($refName)'),
        LayerModel(id: bId, name: 'Cores Base ($refName)'),
      ]);
      for (final f in document.frames) {
        document.getOrCreateCel(oId, f.id);
        document.getOrCreateCel(sId, f.id);
        document.getOrCreateCel(bId, f.id);
      }
      sepIds = (outline: oId, shading: sId, base: bId);
      finalLayerId = oId;
      label = 'Auto-Desenhar em 3 Camadas';
    } else if (target == MobileReferenceDrawTarget.activeLayerMerge ||
        target == MobileReferenceDrawTarget.activeLayerReplace) {
      final cur = activeLayer;
      if (cur.locked) {
        final newId = _nextId('layer-ref');
        document.layers.insert(0, LayerModel(id: newId, name: 'PixelArt ($refName)'));
        for (final f in document.frames) {
          document.getOrCreateCel(newId, f.id);
        }
        singleId = newId;
        finalLayerId = newId;
      } else {
        if (!cur.visible) cur.visible = true;
        if (target == MobileReferenceDrawTarget.activeLayerReplace) {
          for (final fid in targetFrameIds) {
            document.getOrCreateCel(cur.id, fid).buffer.clear();
          }
        }
        singleId = cur.id;
        finalLayerId = cur.id;
      }
    } else {
      final newId = _nextId('layer-ref');
      document.layers.insert(0, LayerModel(id: newId, name: 'PixelArt ($refName)'));
      for (final f in document.frames) {
        document.getOrCreateCel(newId, f.id);
      }
      singleId = newId;
      finalLayerId = newId;
    }

    _autoDrawBefore = before;
    _autoDrawSteps = steps;
    _autoDrawCursor = 0;
    _autoDrawTargetFrameIds = targetFrameIds;
    _autoDrawSingleLayerId = singleId;
    _autoDrawSeparatedIds = sepIds;
    _autoDrawFinalActiveLayerId = finalLayerId;
    _autoDrawCommandLabel = label;
    _autoDrawHideUnderlay = hideUnderlay;
    _autoDrawExtractPalette = extractPal;

    activeLayerId = finalLayerId;
    isAutoDrawingReference = true;
    autoDrawDrawnPixels = 0;
    autoDrawTotalPixels = steps.length;
    autoDrawCurrentHex = steps.first.hex;
    autoDrawStageLabel = _stageLabel(steps.first.bucket);

    final batchSize = math.max(1, (steps.length / 70).ceil());
    _paintAutoDrawBatch(batchSize);

    if (isAutoDrawingReference) {
      _autoDrawTimer = Timer.periodic(
        const Duration(milliseconds: 16),
        (_) => _paintAutoDrawBatch(batchSize),
      );
    }
  }

  String _stageLabel(String bucket) {
    if (bucket == 'outline') return 'Contorno / Lineart';
    if (bucket == 'shading') return 'Sombras & Luzes';
    return 'Cores Base';
  }

  void _paintAutoDrawBatch(int count) {
    if (!isAutoDrawingReference) return;
    final end = math.min(_autoDrawSteps.length, _autoDrawCursor + count);
    AutoDrawPixelStep? lastStep;
    for (var i = _autoDrawCursor; i < end; i++) {
      final step = _autoDrawSteps[i];
      lastStep = step;
      final layerId = _autoDrawSeparatedIds != null
          ? (step.bucket == 'outline'
              ? _autoDrawSeparatedIds!.outline
              : step.bucket == 'shading'
                  ? _autoDrawSeparatedIds!.shading
                  : _autoDrawSeparatedIds!.base)
          : _autoDrawSingleLayerId!;
      for (final fid in _autoDrawTargetFrameIds) {
        final buf = document.getOrCreateCel(layerId, fid).buffer;
        if (buf.isWithinBounds(step.x, step.y)) {
          buf.setPixel(step.x, step.y, step.rgba);
        }
      }
    }
    _autoDrawCursor = end;
    autoDrawDrawnPixels = end;
    if (lastStep != null) {
      autoDrawCurrentHex = lastStep.hex;
      autoDrawStageLabel = _stageLabel(lastStep.bucket);
    }

    if (_autoDrawCursor >= _autoDrawSteps.length) {
      finishAnimatedReferenceAutoDraw();
    } else {
      notifyListeners();
    }
  }

  void finishAnimatedReferenceAutoDraw() {
    if (!isAutoDrawingReference) return;
    _autoDrawTimer?.cancel();
    _autoDrawTimer = null;

    for (var i = _autoDrawCursor; i < _autoDrawSteps.length; i++) {
      final step = _autoDrawSteps[i];
      final layerId = _autoDrawSeparatedIds != null
          ? (step.bucket == 'outline'
              ? _autoDrawSeparatedIds!.outline
              : step.bucket == 'shading'
                  ? _autoDrawSeparatedIds!.shading
                  : _autoDrawSeparatedIds!.base)
          : _autoDrawSingleLayerId!;
      for (final fid in _autoDrawTargetFrameIds) {
        final buf = document.getOrCreateCel(layerId, fid).buffer;
        if (buf.isWithinBounds(step.x, step.y)) {
          buf.setPixel(step.x, step.y, step.rgba);
        }
      }
    }

    final total = _autoDrawSteps.length;
    final before = _autoDrawBefore;
    final hideUnderlay = _autoDrawHideUnderlay;
    final extractPal = _autoDrawExtractPalette;
    final label = _autoDrawCommandLabel;
    activeLayerId = _autoDrawFinalActiveLayerId;

    isAutoDrawingReference = false;
    autoDrawDrawnPixels = 0;
    autoDrawTotalPixels = 0;
    _autoDrawBefore = null;
    _autoDrawSteps = const [];
    _autoDrawCursor = 0;

    if (before != null) {
      _pushHistory(
        label,
        before,
        document.captureSnapshot(activeLayerId, activeFrameId),
      );
    }

    if (hideUnderlay) {
      if (referenceDisplayMode == ReferenceDisplayMode.underlay) {
        referenceDisplayMode = ReferenceDisplayMode.off;
      } else if (referenceDisplayMode == ReferenceDisplayMode.both) {
        referenceDisplayMode = ReferenceDisplayMode.sideBySide;
      }
    }

    statusMessage =
        'Auto-desenho concluído ($total pixels pintados — 1 toque com 2 dedos desfaz tudo)!';
    feedbackRevision++;
    notifyListeners();

    if (extractPal) {
      extractReferencePaletteToStudio();
    }
  }

  void cancelAnimatedReferenceAutoDraw() {
    if (!isAutoDrawingReference) return;
    _autoDrawTimer?.cancel();
    _autoDrawTimer = null;
    final before = _autoDrawBefore;
    isAutoDrawingReference = false;
    autoDrawDrawnPixels = 0;
    autoDrawTotalPixels = 0;
    _autoDrawBefore = null;
    _autoDrawSteps = const [];
    _autoDrawCursor = 0;

    if (before != null) {
      document.restoreSnapshot(before);
      activeLayerId = before.activeLayerId;
      activeFrameId = before.activeFrameId;
    }
    statusMessage = 'Auto-desenho cancelado — quadro restaurado.';
    feedbackRevision++;
    notifyListeners();
  }

  void applyReferenceAsEditableLayer() => drawReferenceToCanvas(
        targetOverride: MobileReferenceDrawTarget.newLayer,
        applyToAllFramesOverride: false,
        hideUnderlayOverride: false,
        extractPaletteOverride: false,
      );

  void clearReferenceImage() {
    hasReferenceImage = false;
    referenceOriginalBuffer = null;
    referencePixelatedBuffer = null;
    _cachedCroppedOriginalRef = null;
    referenceRevision++;
    statusMessage = 'Imagem de referência removida.';
    feedbackRevision++;
    notifyListeners();
  }

  PxForgeReferenceSnapshot? _captureReferenceSnapshot() {
    if (!hasReferenceImage || referenceOriginalBuffer == null) return null;
    final dmWire = switch (referenceDisplayMode) {
      ReferenceDisplayMode.off => 'off',
      ReferenceDisplayMode.underlay => 'underlay',
      ReferenceDisplayMode.sideBySide => 'side_by_side',
      ReferenceDisplayMode.both => 'both',
    };
    final smWire = referenceSourceMode == ReferenceSourceMode.original
        ? 'original'
        : 'pixelated';
    return PxForgeReferenceSnapshot(
      name: referenceImageName.isNotEmpty
          ? referenceImageName
          : 'Imagem_Referencia',
      originalBuffer: referenceOriginalBuffer!,
      displayMode: dmWire,
      sourceMode: smWire,
      opacity: (referenceOpacity * 100).round().clamp(10, 100),
      effectiveCropRect: effectiveCropRect,
      options: referencePdiOptions.copyWith(
        cropZoom: referenceCropZoom,
        cropCenterX: referenceCropCenterX,
        cropCenterY: referenceCropCenterY,
      ),
    );
  }

  void _applyRestoredReference(PxForgeReferenceSnapshot? snap) {
    if (snap == null) {
      hasReferenceImage = false;
      referenceImageName = '';
      referenceOriginalBuffer = null;
      referencePixelatedBuffer = null;
      return;
    }
    hasReferenceImage = true;
    referenceImageName = snap.name;
    referenceOriginalBuffer = snap.originalBuffer.clone();
    referenceDisplayMode = switch (snap.displayMode) {
      'off' => ReferenceDisplayMode.off,
      'underlay' => ReferenceDisplayMode.underlay,
      'side_by_side' => ReferenceDisplayMode.sideBySide,
      _ => ReferenceDisplayMode.both,
    };
    referenceSourceMode = snap.sourceMode == 'original'
        ? ReferenceSourceMode.original
        : ReferenceSourceMode.pixelated;
    referenceOpacity = (snap.opacity / 100.0).clamp(0.10, 1.0);
    updateReferencePdiOptions(snap.options);
  }

  String exportPxForgeJson({bool compressZlib = true}) =>
      document.serializeToPxForgeJson(
        palettes,
        referenceImage: _captureReferenceSnapshot(),
        compressZlib: compressZlib,
      );

  bool importPxForgeJson(String rawJson) {
    try {
      stopPlayback();
      final res = SpriteDocument.deserializeFromPxForgeJsonDetailed(rawJson);
      document = res.document;
      if (res.palettes.isNotEmpty) {
        palettes = res.palettes;
      }
      activeLayerId = document.layers.first.id;
      activeFrameId = document.frames.first.id;
      _undoStack.clear();
      _redoStack.clear();
      _applyRestoredReference(res.referenceImage);
      final migInfo = res.migratedFromVersion != null
          ? ' [migrado de v${res.migratedFromVersion} → v2.0.0]'
          : ' (v2.0.0 Zlib)';
      statusMessage =
          'Projeto "${document.name}" (${document.width}×${document.height}) importado com CRC32 válido$migInfo!';
      notifyListeners();
      return true;
    } catch (e) {
      statusMessage = 'Erro ao importar .pxforge: $e';
      notifyListeners();
      return false;
    }
  }

  // --- Exportadores de Jogos & Interoperabilidade (Paridade Mobile <-> Desktop) ---
  Uint8List exportActiveFramePngBytes({
    int scale = 1,
    RGBA? backgroundColor,
  }) {
    final safeScale = scale.clamp(1, 16);
    final prepared = ProToolsEngine.prepareBufferForScaledExport(
      compositedFrameBuffer,
      scale: safeScale,
      backgroundColor: backgroundColor,
    );
    final bytes = PngSpritesheetExporter.encodePngRgba(prepared, scale: 1);
    statusMessage =
        'PNG exportado (${prepared.width}×${prepared.height}px, ${safeScale}x${backgroundColor != null ? ', fundo sólido' : ''}).';
    feedbackRevision++;
    notifyListeners();
    return bytes;
  }

  Uint8List exportAnimatedGifBytes({
    bool loop = true,
    int scale = 1,
    RGBA? backgroundColor,
  }) {
    final safeScale = scale.clamp(1, 16);
    final gifFrames = document.frames.map((f) {
      final comp = document.compositeFrame(f.id);
      final prepared = (safeScale > 1 || backgroundColor != null)
          ? ProToolsEngine.prepareBufferForScaledExport(
              comp,
              scale: safeScale,
              backgroundColor: backgroundColor,
            )
          : comp;
      return GifFrameInput(
        buffer: prepared,
        durationMs: f.durationMs,
      );
    }).toList();
    final bytes = GifCodec.encodeAnimatedGif(gifFrames, loop: loop);
    final outW = width * safeScale;
    final outH = height * safeScale;
    statusMessage =
        'GIF89a animado gerado ($outW×${outH}px, ${safeScale}x, ${gifFrames.length} frames, ${bytes.length} bytes).';
    feedbackRevision++;
    notifyListeners();
    return bytes;
  }

  GeneratedSpritesheetBundle exportSpritesheetBundle({
    SpritesheetExportConfig config = const SpritesheetExportConfig(),
  }) {
    final bundle = PngSpritesheetExporter.generateSpritesheet(document, config);
    statusMessage =
        'Spritesheet ${bundle.layout.sheetWidth}×${bundle.layout.sheetHeight} (${config.enginePreset.name}) gerado!';
    notifyListeners();
    return bundle;
  }

  Uint8List exportAsepriteBytes() {
    final bytes = AsepriteCodec.exportAsepriteBinary(
      document,
      paletteColors: activePalette.colors,
    );
    statusMessage =
        'Arquivo Aseprite (.ase) exportado (${bytes.length} bytes, ${document.frames.length} frames).';
    notifyListeners();
    return bytes;
  }

  bool importAsepriteBytes(Uint8List bytes, {String fallbackName = 'Sprite_Aseprite'}) {
    try {
      stopPlayback();
      final res = AsepriteCodec.importAsepriteBinary(
        bytes,
        fallbackName: fallbackName,
      );
      document = res.document;
      if (res.palette != null) {
        palettes.insert(0, res.palette!);
        document.activePaletteId = res.palette!.id;
      }
      activeLayerId = document.layers.first.id;
      activeFrameId = document.frames.first.id;
      _undoStack.clear();
      _redoStack.clear();
      statusMessage =
          'Arquivo Aseprite "${document.name}" importado (${document.layers.length} camadas, ${document.frames.length} frames).';
      notifyListeners();
      return true;
    } catch (e) {
      statusMessage = 'Erro ao importar .aseprite: $e';
      notifyListeners();
      return false;
    }
  }

  // --- Importar GIF Animado, Spritesheet Fatiado, Timelapse GIF & Galeria Visual (v3.1.0) ---
  bool importAnimatedGifBytes(Uint8List gifBytes, {String name = 'GIF_Importado'}) {
    try {
      stopPlayback();
      final decoded = GifCodec.decodeAnimatedGif(gifBytes);
      final layerId = _nextId('layer');
      final frames = <FrameModel>[];
      final cels = <String, CelModel>{};
      for (int i = 0; i < decoded.frames.length; i++) {
        final fId = _nextId('frame');
        frames.add(FrameModel(
          id: fId,
          index: i,
          durationMs: decoded.frames[i].durationMs,
        ));
        cels['$layerId::$fId'] = CelModel(
          id: _nextId('cel'),
          layerId: layerId,
          frameId: fId,
          buffer: decoded.frames[i].buffer.clone(),
        );
      }
      document = SpriteDocument(
        id: _nextId('doc'),
        name: name.trim().isEmpty ? 'GIF_Importado' : name.trim(),
        width: decoded.width,
        height: decoded.height,
        activePaletteId: palettes.first.id,
        layers: [LayerModel(id: layerId, name: 'Camada GIF')],
        frames: frames,
        cels: cels,
        tags: [],
      );
      activeLayerId = layerId;
      activeFrameId = frames.first.id;
      selectionRect = null;
      _undoStack.clear();
      _redoStack.clear();
      resetViewport();
      statusMessage =
          'GIF "${document.name}" importado com ${frames.length} frames (${decoded.width}×${decoded.height}px)!';
      feedbackRevision++;
      notifyListeners();
      return true;
    } catch (e) {
      statusMessage = 'Erro ao importar GIF: $e';
      feedbackRevision++;
      notifyListeners();
      return false;
    }
  }

  bool importSpritesheetPngBytes(
    Uint8List pngBytes,
    int cols,
    int rows, {
    String name = 'Spritesheet_Importado',
  }) {
    try {
      stopPlayback();
      final sheet = PngSpritesheetExporter.decodePngRgba(pngBytes);
      final sliced = ProToolsEngine.sliceSpritesheetToFrames(sheet, cols, rows);
      if (sliced.isEmpty) {
        statusMessage = 'Não foi possível fatiar o Spritesheet.';
        notifyListeners();
        return false;
      }
      final fw = sliced.first.width;
      final fh = sliced.first.height;
      final layerId = _nextId('layer');
      final frames = <FrameModel>[];
      final cels = <String, CelModel>{};
      for (int i = 0; i < sliced.length; i++) {
        final fId = _nextId('frame');
        frames.add(FrameModel(id: fId, index: i, durationMs: 100));
        cels['$layerId::$fId'] = CelModel(
          id: _nextId('cel'),
          layerId: layerId,
          frameId: fId,
          buffer: sliced[i],
        );
      }
      document = SpriteDocument(
        id: _nextId('doc'),
        name: name.trim().isEmpty ? 'Spritesheet_Importado' : name.trim(),
        width: fw,
        height: fh,
        activePaletteId: palettes.first.id,
        layers: [LayerModel(id: layerId, name: 'Spritesheet')],
        frames: frames,
        cels: cels,
        tags: [],
      );
      activeLayerId = layerId;
      activeFrameId = frames.first.id;
      selectionRect = null;
      _undoStack.clear();
      _redoStack.clear();
      resetViewport();
      statusMessage =
          'Spritesheet fatiado em ${frames.length} frames ($fw×${fh}px, $cols×$rows)!';
      feedbackRevision++;
      notifyListeners();
      return true;
    } catch (e) {
      statusMessage = 'Erro ao fatiar Spritesheet PNG: $e';
      feedbackRevision++;
      notifyListeners();
      return false;
    }
  }

  Uint8List exportTimelapseGifBytes({
    int scale = 2,
    RGBA? backgroundColor,
  }) {
    final safeScale = scale.clamp(1, 16);
    final rawFrames = <PixelBuffer>[];

    // Reconstrói etapas históricas de forma não-destrutiva a partir da pilha de Undo
    if (_undoStack.isNotEmpty) {
      for (final entry in _undoStack) {
        if (entry.celAfterBytes != null &&
            entry.celAfterBytes!.length == width * height * 4) {
          rawFrames.add(PixelBuffer(
            width,
            height,
            Uint8List.fromList(entry.celAfterBytes!),
          ));
        } else if (entry.after != null &&
            entry.after!.width == width &&
            entry.after!.height == height) {
          final snapDoc = SpriteDocument(
            id: 'tmp',
            name: 'tmp',
            width: entry.after!.width,
            height: entry.after!.height,
            activePaletteId: document.activePaletteId,
            layers: entry.after!.layers.map((l) => l.clone()).toList(),
            frames: entry.after!.frames.map((f) => f.clone()).toList(),
            cels: entry.after!.cels.map((k, v) => MapEntry(k, v.clone())),
            tags: [],
          );
          rawFrames.add(snapDoc.compositeFrame(entry.after!.activeFrameId));
        }
      }
    }

    final currentComp = document.compositeFrame(activeFrameId);
    rawFrames.add(currentComp);

    final gifInputs = rawFrames.asMap().entries.map((e) {
      final isLast = e.key == rawFrames.length - 1;
      final prepared = (safeScale > 1 || backgroundColor != null)
          ? ProToolsEngine.prepareBufferForScaledExport(
              e.value,
              scale: safeScale,
              backgroundColor: backgroundColor,
            )
          : e.value;
      return GifFrameInput(
        buffer: prepared,
        durationMs: isLast ? 900 : 180,
      );
    }).toList();

    final bytes = GifCodec.encodeAnimatedGif(gifInputs, loop: true);
    statusMessage =
        'Timelapse GIF gerado (${gifInputs.length} etapas, ${width * safeScale}×${height * safeScale}px, ${bytes.length} bytes)!';
    feedbackRevision++;
    notifyListeners();
    return bytes;
  }

  MobileGalleryProjectItem saveCurrentToGallery() {
    final comp = document.compositeFrame(activeFrameId);
    final thumbPng = MobileProjectGalleryEngine.buildThumbnailPng(comp);
    final rawJson = exportPxForgeJson(compressZlib: true);
    final item = MobileGalleryProjectItem(
      id: document.id,
      name: document.name,
      width: width,
      height: height,
      frameCount: document.frames.length,
      layerCount: document.layers.length,
      savedAt: DateTime.now().toIso8601String(),
      thumbnailPng: thumbPng,
      pxforgeJson: rawJson,
    );
    galleryProjects.removeWhere((e) => e.id == item.id);
    galleryProjects.insert(0, item);
    if (galleryProjects.length > MobileProjectGalleryEngine.maxProjects) {
      galleryProjects.removeRange(
        MobileProjectGalleryEngine.maxProjects,
        galleryProjects.length,
      );
    }
    statusMessage = 'Projeto "${item.name}" salvo na Galeria Visual!';
    feedbackRevision++;
    notifyListeners();
    return item;
  }

  bool openProjectFromGallery(String id) {
    final idx = galleryProjects.indexWhere((e) => e.id == id);
    if (idx < 0) return false;
    return importPxForgeJson(galleryProjects[idx].pxforgeJson);
  }

  void duplicateGalleryEntry(String id) {
    final idx = galleryProjects.indexWhere((e) => e.id == id);
    if (idx < 0) return;
    final src = galleryProjects[idx];
    final dup = MobileGalleryProjectItem(
      id: _nextId('gal'),
      name: '${src.name} (Cópia)',
      width: src.width,
      height: src.height,
      frameCount: src.frameCount,
      layerCount: src.layerCount,
      savedAt: DateTime.now().toIso8601String(),
      thumbnailPng: Uint8List.fromList(src.thumbnailPng),
      pxforgeJson: src.pxforgeJson,
    );
    galleryProjects.insert(0, dup);
    statusMessage = 'Projeto "${dup.name}" duplicado na Galeria!';
    feedbackRevision++;
    notifyListeners();
  }

  void deleteGalleryEntry(String id) {
    galleryProjects.removeWhere((e) => e.id == id);
    statusMessage = 'Projeto removido da Galeria Visual.';
    feedbackRevision++;
    notifyListeners();
  }

  // --- Autosave Atômico em Disco & Recuperação de Falhas ---
  Future<MobileAutosaveEntry> saveAutosaveToDisk() async {
    final entry = await autosaveService.writeAutosaveSnapshot(
      document: document,
      palettes: palettes,
      referenceImage: _captureReferenceSnapshot(),
    );
    availableDiskRecovery = entry;
    statusMessage =
        'Autosave gravado em disco com CRC32 (${entry.projectName}).';
    notifyListeners();
    return entry;
  }

  Future<MobileAutosaveEntry?> checkDiskRecovery() async {
    availableDiskRecovery = await autosaveService.checkAvailableRecovery();
    notifyListeners();
    return availableDiskRecovery;
  }

  Future<bool> recoverFromDiskAutosave() async {
    try {
      final session = await autosaveService.recoverFromAutosaveSnapshot();
      stopPlayback();
      document = session.deserialized.document;
      if (session.deserialized.palettes.isNotEmpty) {
        palettes = session.deserialized.palettes;
      }
      activeLayerId = document.layers.first.id;
      activeFrameId = document.frames.first.id;
      _undoStack.clear();
      _redoStack.clear();
      _applyRestoredReference(session.deserialized.referenceImage);
      availableDiskRecovery = session.entry;
      statusMessage =
          'Sessão "${session.entry.projectName}" recuperada do disco com integridade CRC32!';
      notifyListeners();
      return true;
    } catch (e) {
      statusMessage = 'Falha ao recuperar autosave do disco: $e';
      notifyListeners();
      return false;
    }
  }

  Future<void> discardDiskAutosave() async {
    await autosaveService.discardAutosaveSnapshot();
    availableDiskRecovery = null;
    statusMessage = 'Snapshot de autosave em disco descartado.';
    notifyListeners();
  }

  @override
  void dispose() {
    _playbackTimer?.cancel();
    _autoDrawTimer?.cancel();
    super.dispose();
  }
}
