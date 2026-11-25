import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../core/assistants_engine.dart';
import '../core/pixel_buffer.dart';
import '../core/sprite_document.dart';

enum WorkspaceMode { draw, animate, assist }

enum ReferenceDisplayMode { off, underlay, sideBySide, both }

enum ReferenceSourceMode { pixelated, original }

enum MobileToolId {
  pencil,
  eraser,
  eyedropper,
  fill,
  line,
  rectangle,
  ellipse,
  move,
}

class HistoryEntry {
  final String label;
  final SpriteDocumentSnapshot before;
  final SpriteDocumentSnapshot after;

  HistoryEntry({
    required this.label,
    required this.before,
    required this.after,
  });
}

class EditorController extends ChangeNotifier {
  late SpriteDocument document;
  List<PalettePreset> palettes =
      kDefaultPalettes.map((p) => p.clone()).toList();

  WorkspaceMode workspaceMode = WorkspaceMode.draw;
  bool isDarkTheme = true;
  MobileToolId activeTool = MobileToolId.pencil;
  int brushSize = 1;
  bool shapeFilled = false;
  SymmetryMode symmetryMode = SymmetryMode.none;
  bool panGestureMode = false;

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
  Timer? _playbackTimer;

  String statusMessage = 'PixelForge Mobile pronto — Toque para desenhar ou use pinça (2 dedos) para Zoom.';
  int feedbackRevision = 0;
  List<PixelIssue> lastIssues = [];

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

  SpriteDocumentSnapshot? _pendingStrokeBefore;
  math.Point<int>? _strokeStartPt;
  math.Point<int>? _lastStrokePt;
  PixelBuffer? previewOverlayBuffer;

  EditorController() {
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

  PixelBuffer get compositedFrameBuffer =>
      document.compositeFrame(activeFrameId);

  PixelBuffer get onionSkinBuffer => showOnionSkin
      ? document.renderOnionSkin(activeFrameId)
      : PixelBuffer(width, height);

  void _pushHistory(
    String label,
    SpriteDocumentSnapshot before,
    SpriteDocumentSnapshot after,
  ) {
    _undoStack.add(HistoryEntry(label: label, before: before, after: after));
    if (_undoStack.length > 60) {
      _undoStack.removeAt(0);
    }
    _redoStack.clear();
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
    document.restoreSnapshot(entry.before);
    activeLayerId = entry.before.activeLayerId;
    activeFrameId = entry.before.activeFrameId;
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
    document.restoreSnapshot(entry.after);
    activeLayerId = entry.after.activeLayerId;
    activeFrameId = entry.after.activeFrameId;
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
    final w = newWidth.clamp(1, 512);
    final h = newHeight.clamp(1, 512);
    final lId = 'layer-${DateTime.now().millisecondsSinceEpoch}';
    final fId = 'frame-${DateTime.now().millisecondsSinceEpoch}';

    document = SpriteDocument(
      id: 'doc-${DateTime.now().millisecondsSinceEpoch}',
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
    hasReferenceImage = false;
    referenceImageName = '';
    referenceOriginalBuffer = null;
    referencePixelatedBuffer = null;
    referenceCropCenterX = 0.5;
    referenceCropCenterY = 0.5;
    referenceCropZoom = 1.0;
    panOffset = Offset.zero;
    zoomScale = w <= 16
        ? 16.0
        : w <= 32
            ? 10.0
            : w <= 64
                ? 5.5
                : 3.0;
    statusMessage = 'Projeto "${document.name}" ($w×$h) criado.';
    notifyListeners();
  }

  /// Redimensiona ou expande o canvas (ex.: 50x50 -> 75x75) preservando toda a arte desenhada.
  void resizeCanvas(
    int newWidth,
    int newHeight, {
    bool centerAnchor = false,
  }) {
    final targetW = newWidth.clamp(1, 512);
    final targetH = newHeight.clamp(1, 512);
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
    notifyListeners();
  }

  void toggleTheme() {
    isDarkTheme = !isDarkTheme;
    notifyListeners();
  }

  void setActiveTool(MobileToolId tool) {
    activeTool = tool;
    panGestureMode = false;
    previewOverlayBuffer = null;
    statusMessage = 'Ferramenta: ${tool.name.toUpperCase()}';
    feedbackRevision++;
    notifyListeners();
  }

  void togglePanMode() {
    panGestureMode = !panGestureMode;
    statusMessage = panGestureMode
        ? 'Modo Pan (Mão) ativo: arraste para mover o canvas.'
        : 'Modo Desenho ativo.';
    feedbackRevision++;
    notifyListeners();
  }

  void setBrushSize(int size) {
    brushSize = size.clamp(1, 8);
    statusMessage = 'Tamanho do pincel: ${brushSize}px';
    feedbackRevision++;
    notifyListeners();
  }

  void toggleShapeFilled() {
    shapeFilled = !shapeFilled;
    statusMessage = shapeFilled
        ? 'Modo de forma: Preenchida (Full)'
        : 'Modo de forma: Contorno (Line)';
    feedbackRevision++;
    notifyListeners();
  }

  void cycleSymmetryMode() {
    const modes = SymmetryMode.values;
    final nextIdx = (modes.indexOf(symmetryMode) + 1) % modes.length;
    symmetryMode = modes[nextIdx];
    statusMessage = 'Simetria: ${symmetryMode.name.toUpperCase()}';
    feedbackRevision++;
    notifyListeners();
  }

  void setPrimaryColor(RGBA color) {
    primaryColor = color;
    statusMessage = 'Cor Primária: ${color.toHex()}';
    feedbackRevision++;
    notifyListeners();
  }

  void setSecondaryColor(RGBA color) {
    secondaryColor = color;
    statusMessage = 'Cor Secundária: ${color.toHex()}';
    feedbackRevision++;
    notifyListeners();
  }

  void swapColors() {
    final tmp = primaryColor;
    primaryColor = secondaryColor;
    secondaryColor = tmp;
    statusMessage = 'Cores invertidas (Primária: ${primaryColor.toHex()}).';
    feedbackRevision++;
    notifyListeners();
  }

  void addCustomHexColor(String hex) {
    final rgba = RGBA.fromHex(hex);
    if (rgba == null) return;
    primaryColor = rgba;
    if (!activePalette.colors.contains(rgba)) {
      activePalette.colors.add(rgba);
    }
    statusMessage = 'Cor ${rgba.toHex()} adicionada.';
    notifyListeners();
  }

  void selectPalette(String paletteId) {
    document.activePaletteId = paletteId;
    if (activePalette.colors.isNotEmpty) {
      primaryColor = activePalette.colors.first;
    }
    notifyListeners();
  }

  void toggleGrid() {
    showGrid = !showGrid;
    statusMessage = showGrid
        ? 'Grade de pixels ativada.'
        : 'Grade de pixels ocultada.';
    feedbackRevision++;
    notifyListeners();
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
    bool silent = false,
  }) {
    zoomScale = nextScale.clamp(0.15, 32.0);
    if (focalDelta != null) {
      panOffset += focalDelta;
    }
    if (!silent) {
      statusMessage = 'Zoom: ${(zoomScale * 100).round()}% (Pinça 2 dedos)';
      feedbackRevision++;
    }
    notifyListeners();
  }

  void zoomIn() {
    zoomScale = (zoomScale * 1.25).clamp(0.15, 32.0);
    statusMessage = 'Zoom ampliado: ${(zoomScale * 100).round()}%';
    feedbackRevision++;
    notifyListeners();
  }

  void zoomOut() {
    zoomScale = (zoomScale / 1.25).clamp(0.15, 32.0);
    statusMessage = 'Zoom reduzido: ${(zoomScale * 100).round()}%';
    feedbackRevision++;
    notifyListeners();
  }

  void resetViewport() {
    panOffset = Offset.zero;
    final maxDim = math.max(width, height);
    zoomScale = (300.0 / math.max(1, maxDim)).clamp(0.15, 16.0);
    statusMessage =
        'Zoom ajustado e centralizado (${(zoomScale * 100).round()}%).';
    feedbackRevision++;
    notifyListeners();
  }

  void panBy(Offset delta) {
    panOffset += delta;
    notifyListeners();
  }

  void cancelPendingStroke() {
    final before = _pendingStrokeBefore;
    if (before != null) {
      document.restoreSnapshot(before);
    }
    _pendingStrokeBefore = null;
    _strokeStartPt = null;
    _lastStrokePt = null;
    previewOverlayBuffer = null;
    notifyListeners();
  }

  void sampleColorAt(int x, int y, {bool useSecondary = false}) {
    if (!activeCelBuffer.isWithinBounds(x, y)) return;
    var sampled = activeCelBuffer.getPixel(x, y);
    if (sampled.a == 0) {
      sampled = compositedFrameBuffer.getPixel(x, y);
    }
    if (sampled.a > 0) {
      if (useSecondary) {
        secondaryColor = sampled;
      } else {
        primaryColor = sampled;
      }
      statusMessage = 'Conta-gotas rápido ($x, $y): ${sampled.toHex()}';
      feedbackRevision++;
      notifyListeners();
    }
  }

  // --- Interação de Pintura / Ferramentas ---
  void paintSinglePixel(int x, int y, {bool useSecondary = false}) {
    if (activeLayer.locked || !activeLayer.visible) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final color = useSecondary ? secondaryColor : primaryColor;
    _paintSymmetricalPoint(activeCelBuffer, x, y, color);
    final after = document.captureSnapshot(activeLayerId, activeFrameId);
    _pushHistory('Pintar Pixel ($x, $y)', before, after);
    notifyListeners();
  }

  void beginStroke(int x, int y, {bool useSecondary = false}) {
    if (activeLayer.locked || !activeLayer.visible) {
      statusMessage = !activeLayer.visible
          ? 'Ação bloqueada: a camada "${activeLayer.name}" está oculta.'
          : 'Ação bloqueada: a camada "${activeLayer.name}" está bloqueada.';
      feedbackRevision++;
      notifyListeners();
      return;
    }
    if (!activeCelBuffer.isWithinBounds(x, y)) return;

    if (activeTool == MobileToolId.eyedropper) {
      var sampled = activeCelBuffer.getPixel(x, y);
      if (sampled.a == 0) {
        sampled = compositedFrameBuffer.getPixel(x, y);
      }
      if (sampled.a > 0) {
        if (useSecondary) {
          secondaryColor = sampled;
        } else {
          primaryColor = sampled;
        }
        statusMessage = 'Cor capturada: ${sampled.toHex()}';
        notifyListeners();
      }
      return;
    }

    final targetColor = activeTool == MobileToolId.eraser
        ? const RGBA(0, 0, 0, 0)
        : (useSecondary ? secondaryColor : primaryColor);

    if (activeTool == MobileToolId.fill) {
      final before = document.captureSnapshot(activeLayerId, activeFrameId);
      final dirty = activeCelBuffer.floodFillIterative(x, y, targetColor);
      if (dirty != null) {
        final after = document.captureSnapshot(activeLayerId, activeFrameId);
        _pushHistory('Balde de Tinta', before, after);
        statusMessage = 'Região preenchida com ${targetColor.toHex()}.';
        notifyListeners();
      }
      return;
    }

    _pendingStrokeBefore =
        document.captureSnapshot(activeLayerId, activeFrameId);
    _strokeStartPt = math.Point(x, y);
    _lastStrokePt = math.Point(x, y);

    if (activeTool == MobileToolId.pencil ||
        activeTool == MobileToolId.eraser) {
      _paintSymmetricalPoint(activeCelBuffer, x, y, targetColor);
      notifyListeners();
    } else if (activeTool == MobileToolId.line ||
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

    if (activeTool == MobileToolId.pencil ||
        activeTool == MobileToolId.eraser) {
      _paintSymmetricalLine(activeCelBuffer, last.x, last.y, cx, cy, targetColor);
      _lastStrokePt = math.Point(cx, cy);
      notifyListeners();
    } else if (activeTool == MobileToolId.line ||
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
    final before = _pendingStrokeBefore;
    if (start == null || last == null || before == null) return;

    final targetColor = activeTool == MobileToolId.eraser
        ? const RGBA(0, 0, 0, 0)
        : (useSecondary ? secondaryColor : primaryColor);

    if (activeTool == MobileToolId.line ||
        activeTool == MobileToolId.rectangle ||
        activeTool == MobileToolId.ellipse) {
      _drawShapeOn(activeCelBuffer, start.x, start.y, last.x, last.y, targetColor);
      previewOverlayBuffer = null;
    } else if (activeTool == MobileToolId.move) {
      final dx = last.x - start.x;
      final dy = last.y - start.y;
      if (dx != 0 || dy != 0) {
        activeCelBuffer.translateBy(dx, dy);
      }
    }

    final after = document.captureSnapshot(activeLayerId, activeFrameId);
    _pushHistory('Traço (${activeTool.name})', before, after);
    _pendingStrokeBefore = null;
    _strokeStartPt = null;
    _lastStrokePt = null;
    notifyListeners();
  }

  void _paintSymmetricalPoint(PixelBuffer buf, int x, int y, RGBA color) {
    final pts =
        PixelBuffer.computeSymmetryPoints(x, y, width, height, symmetryMode);
    for (final pt in pts) {
      buf.stampBrush(pt.x, pt.y, brushSize, color);
    }
  }

  void _paintSymmetricalLine(
      PixelBuffer buf, int x0, int y0, int x1, int y1, RGBA color) {
    final sPts =
        PixelBuffer.computeSymmetryPoints(x0, y0, width, height, symmetryMode);
    final ePts =
        PixelBuffer.computeSymmetryPoints(x1, y1, width, height, symmetryMode);
    for (int i = 0; i < math.min(sPts.length, ePts.length); i++) {
      buf.drawBresenhamLine(
          sPts[i].x, sPts[i].y, ePts[i].x, ePts[i].y, color, brushSize);
    }
  }

  void _drawShapeOn(
      PixelBuffer buf, int x0, int y0, int x1, int y1, RGBA color) {
    if (activeTool == MobileToolId.line) {
      buf.drawBresenhamLine(x0, y0, x1, y1, color, brushSize);
    } else if (activeTool == MobileToolId.rectangle) {
      buf.drawRectangle(x0, y0, x1, y1, color,
          filled: shapeFilled, brushSize: brushSize);
    } else if (activeTool == MobileToolId.ellipse) {
      buf.drawEllipse(x0, y0, x1, y1, color,
          filled: shapeFilled, brushSize: brushSize);
    }
  }

  // --- Transformações Rápidas ---
  void flipHorizontal() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    activeCelBuffer.flipHorizontal();
    _pushHistory('Espelhar Horizontal', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void flipVertical() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    activeCelBuffer.flipVertical();
    _pushHistory('Espelhar Vertical', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void rotate90CW() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    activeCelBuffer.rotate90CW();
    _pushHistory('Rotacionar 90°', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void applyAutoOutline() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    activeCelBuffer.applyAutoOutline(primaryColor);
    _pushHistory('Contorno Automático 1px', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void clearActiveCel() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    activeCelBuffer.clear();
    _pushHistory('Limpar Camada', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void replaceColorGlobal() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    int changed = 0;
    for (final cel in document.cels.values) {
      changed += cel.buffer.replaceColor(primaryColor, secondaryColor);
    }
    if (changed > 0) {
      _pushHistory('Substituir Cor Global', before,
          document.captureSnapshot(activeLayerId, activeFrameId));
      statusMessage = '$changed pixels tiveram a cor substituída.';
      notifyListeners();
    }
  }

  // --- Camadas ---
  void selectLayer(String layerId) {
    activeLayerId = layerId;
    notifyListeners();
  }

  void addLayer() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final newId = 'layer-${DateTime.now().millisecondsSinceEpoch}';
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

  // --- Timeline & Animação ---
  void selectFrame(String frameId) {
    activeFrameId = frameId;
    notifyListeners();
  }

  void selectCel(String layerId, String frameId) {
    activeLayerId = layerId;
    activeFrameId = frameId;
    notifyListeners();
  }

  void addFrame() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final newId = 'frame-${DateTime.now().millisecondsSinceEpoch}';
    final frame = FrameModel(
      id: newId,
      index: document.frames.length,
      durationMs: activeFrame.durationMs,
    );
    document.frames.add(frame);
    for (final l in document.layers) {
      document.getOrCreateCel(l.id, newId);
    }
    activeFrameId = newId;
    _pushHistory('Novo Frame', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void duplicateActiveFrame() {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final curIdx = document.frames.indexWhere((f) => f.id == activeFrameId);
    final newId = 'frame-${DateTime.now().millisecondsSinceEpoch}';
    final dup = FrameModel(
      id: newId,
      index: curIdx + 1,
      durationMs: activeFrame.durationMs,
    );
    document.frames.insert(curIdx + 1, dup);
    for (final l in document.layers) {
      final src = document.getOrCreateCel(l.id, activeFrameId).buffer;
      document.getOrCreateCel(l.id, newId).buffer = src.clone();
    }
    activeFrameId = newId;
    _pushHistory('Duplicar Frame', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void removeActiveFrame() {
    if (document.frames.length <= 1) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    document.frames.removeWhere((f) => f.id == activeFrameId);
    activeFrameId = document.frames.first.id;
    _pushHistory('Excluir Frame', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    notifyListeners();
  }

  void setActiveFrameDuration(int ms) {
    activeFrame.durationMs = ms.clamp(16, 10000);
    notifyListeners();
  }

  void togglePlayback() {
    if (isPlaying) {
      stopPlayback();
    } else {
      isPlaying = true;
      _scheduleNextTick();
      notifyListeners();
    }
  }

  void stopPlayback() {
    _playbackTimer?.cancel();
    _playbackTimer = null;
    if (isPlaying) {
      isPlaying = false;
      notifyListeners();
    }
  }

  void _scheduleNextTick() {
    _playbackTimer?.cancel();
    if (!isPlaying) return;
    _playbackTimer = Timer(Duration(milliseconds: activeFrame.durationMs), () {
      if (!isPlaying) return;
      final idx = document.frames.indexWhere((f) => f.id == activeFrameId);
      final nextIdx = idx + 1;
      if (nextIdx < document.frames.length) {
        activeFrameId = document.frames[nextIdx].id;
      } else if (loopPlayback) {
        activeFrameId = document.frames.first.id;
      } else {
        isPlaying = false;
        notifyListeners();
        return;
      }
      notifyListeners();
      _scheduleNextTick();
    });
  }

  // --- Creation & Animation Assistants v1 (Offline) ---
  void generateSilhouette(SilhouetteCategory category) {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final generated = AssistantsEngine.generateParametricSilhouette(
      width: width,
      height: height,
      category: category,
      palette: activePalette.colors,
    );
    document.getOrCreateCel(activeLayerId, activeFrameId).buffer = generated;
    _pushHistory('Gerar Silhueta (${category.name})', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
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
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final fixed = AssistantsEngine.autoFixIssues(activeCelBuffer);
    lastIssues = AssistantsEngine.analyzePixelArtIssues(activeCelBuffer);
    if (fixed > 0) {
      _pushHistory('Auto-Corrigir Pixel Art', before,
          document.captureSnapshot(activeLayerId, activeFrameId));
    }
    statusMessage = '$fixed pixel(s) órfão(s) corrigido(s).';
    notifyListeners();
  }

  void applyDirectionalShading(LightDirection dir) {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final count = AssistantsEngine.applyGeometricShading(activeCelBuffer, dir);
    if (count > 0) {
      _pushHistory('Sombreamento Geométrico', before,
          document.captureSnapshot(activeLayerId, activeFrameId));
    }
    statusMessage = 'Luz e sombra aplicadas em $count pixels.';
    notifyListeners();
  }

  void applyAnimationTemplate(String templateId) {
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final baseBuf = activeCelBuffer.clone();
    final cycle = AssistantsEngine.generateAnimationCycle(baseBuf, templateId);
    if (cycle.length <= 1) {
      statusMessage = 'Desenhe um sprite antes de gerar o ciclo de animação.';
      notifyListeners();
      return;
    }

    document.frames.clear();
    for (int i = 0; i < cycle.length; i++) {
      final fId = 'frame-$templateId-$i';
      document.frames.add(
          FrameModel(id: fId, index: i, durationMs: 110, tag: templateId));
      for (final l in document.layers) {
        document.getOrCreateCel(l.id, fId);
      }
      document.getOrCreateCel(activeLayerId, fId).buffer = cycle[i];
    }
    activeFrameId = document.frames.first.id;
    _pushHistory('Ciclo de Animação ($templateId)', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    statusMessage =
        'Ciclo "$templateId" (${cycle.length} frames) gerado com sucesso!';
    notifyListeners();
  }

  void insertInBetweenFrame() {
    if (document.frames.length < 2) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final idx = document.frames.indexWhere((f) => f.id == activeFrameId);
    final nextIdx = (idx + 1) % document.frames.length;
    final bufA =
        document.getOrCreateCel(activeLayerId, document.frames[idx].id).buffer;
    final bufB = document
        .getOrCreateCel(activeLayerId, document.frames[nextIdx].id)
        .buffer;
    final midBuf = AssistantsEngine.generateDiscreteInBetween(bufA, bufB);

    final newId = 'frame-inbetween-${DateTime.now().millisecondsSinceEpoch}';
    document.frames.insert(
      idx + 1,
      FrameModel(
          id: newId, index: idx + 1, durationMs: activeFrame.durationMs),
    );
    for (final l in document.layers) {
      document.getOrCreateCel(l.id, newId);
    }
    document.getOrCreateCel(activeLayerId, newId).buffer = midBuf;
    activeFrameId = newId;
    _pushHistory('Inserir In-Between', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    statusMessage = 'Quadro intermediário (In-Between) inserido.';
    notifyListeners();
  }

  void stabilizeAnimationGroundLine() {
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
          ? referenceOriginalBuffer
          : referencePixelatedBuffer;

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
    notifyListeners();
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
    if (referenceOriginalBuffer == null) return;
    referencePixelatedBuffer = AssistantsEngine.convertImageBufferToPixelArt(
      source: referenceOriginalBuffer!,
      targetWidth: width,
      targetHeight: height,
      palette: activePalette.colors,
      quantizeToPalette: referenceUsePalette,
      dithering: referenceDithering,
      cropCenterX: referenceCropCenterX,
      cropCenterY: referenceCropCenterY,
      cropZoom: referenceCropZoom,
      removeBackground: referenceRemoveBg,
      cleanupOrphans: referenceCleanupOrphans,
      autoOutline: referenceAutoOutline,
    );
  }

  void applyReferencePreset(String presetId) {
    referencePresetId = presetId;
    if (presetId == 'clean_sprite') {
      referenceDithering = false;
      referenceRemoveBg = false;
      referenceCleanupOrphans = true;
      referenceAutoOutline = false;
      statusMessage = 'Perfil aplicado: Sprite Limpo (Cel-Shaded).';
    } else if (presetId == 'cutout_sprite') {
      referenceDithering = false;
      referenceRemoveBg = true;
      referenceCleanupOrphans = true;
      referenceAutoOutline = true;
      statusMessage = 'Perfil aplicado: Recortar Fundo + Contorno 1px.';
    } else if (presetId == 'retro_16bit') {
      referenceDithering = true;
      referenceRemoveBg = false;
      referenceCleanupOrphans = false;
      referenceAutoOutline = false;
      statusMessage = 'Perfil aplicado: Retrô 16-Bit (Dither).';
    }
    _recomputeReferencePixelArt();
    notifyListeners();
  }

  void extractReferencePaletteToStudio() {
    final pix = referencePixelatedBuffer;
    if (pix == null) return;
    final extracted = <RGBA>[];
    for (int y = 0; y < pix.height; y++) {
      for (int x = 0; x < pix.width; x++) {
        final px = pix.getPixel(x, y);
        if (px.a < 16) continue;
        final opaque = RGBA(px.r, px.g, px.b, 255);
        if (!extracted.contains(opaque) && extracted.length < 24) {
          extracted.add(opaque);
        }
      }
    }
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
        'Paleta "${newPal.name}" (${extracted.length} cores) extraída da imagem!';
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
    statusMessage = mode == ReferenceSourceMode.pixelated
        ? 'Exibindo referência transformada em Pixel Art.'
        : 'Exibindo imagem de referência original.';
    notifyListeners();
  }

  void setReferenceOpacity(double opacity) {
    referenceOpacity = opacity.clamp(0.10, 1.0);
    notifyListeners();
  }

  void applyReferenceAsEditableLayer() {
    final pix = referencePixelatedBuffer;
    if (pix == null) return;
    final before = document.captureSnapshot(activeLayerId, activeFrameId);
    final newId = 'layer-ref-${DateTime.now().millisecondsSinceEpoch}';
    final newLayer = LayerModel(
      id: newId,
      name: 'PixelArt ($referenceImageName)',
    );
    document.layers.insert(0, newLayer);
    for (final f in document.frames) {
      document.getOrCreateCel(newId, f.id);
    }
    document.getOrCreateCel(newId, activeFrameId).buffer = pix.clone();
    activeLayerId = newId;
    _pushHistory('Transformar Imagem em Camada', before,
        document.captureSnapshot(activeLayerId, activeFrameId));
    statusMessage =
        'Imagem convertida em camada editável "${newLayer.name}"!';
    notifyListeners();
  }

  void clearReferenceImage() {
    hasReferenceImage = false;
    referenceOriginalBuffer = null;
    referencePixelatedBuffer = null;
    statusMessage = 'Imagem de referência removida.';
    notifyListeners();
  }

  String exportPxForgeJson() => document.serializeToPxForgeJson(palettes);

  bool importPxForgeJson(String rawJson) {
    try {
      stopPlayback();
      final loaded = SpriteDocument.deserializeFromPxForgeJson(rawJson);
      document = loaded;
      activeLayerId = document.layers.first.id;
      activeFrameId = document.frames.first.id;
      _undoStack.clear();
      _redoStack.clear();
      statusMessage =
          'Projeto "${document.name}" (${document.width}×${document.height}) importado com CRC32 válido!';
      notifyListeners();
      return true;
    } catch (e) {
      statusMessage = 'Erro ao importar .pxforge: $e';
      notifyListeners();
      return false;
    }
  }

  @override
  void dispose() {
    _playbackTimer?.cancel();
    super.dispose();
  }
}
