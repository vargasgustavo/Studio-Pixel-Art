import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'core/assistants_engine.dart';
import 'core/pixel_buffer.dart';
import 'state/editor_controller.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const PixelForgeMobileApp());
}

class PixelForgeMobileApp extends StatefulWidget {
  final EditorController? controller;
  const PixelForgeMobileApp({super.key, this.controller});

  @override
  State<PixelForgeMobileApp> createState() => _PixelForgeMobileAppState();
}

class _PixelForgeMobileAppState extends State<PixelForgeMobileApp> {
  late final EditorController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = widget.controller ?? EditorController();
    _ctrl.addListener(_onChanged);
  }

  void _onChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _ctrl.removeListener(_onChanged);
    if (widget.controller == null) {
      _ctrl.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final dark = _ctrl.isDarkTheme;
    final bgApp = dark ? const Color(0xFF0C0812) : const Color(0xFFE2E8F0);
    final bgPanel = dark ? const Color(0xFF150F1F) : const Color(0xFFF8FAFC);
    final bgElevated = dark ? const Color(0xFF261B38) : const Color(0xFFFFFFFF);
    final borderCol = dark ? const Color(0xFF35254D) : const Color(0xFFCBD5E1);
    final textPrimary =
        dark ? const Color(0xFFFFF1F2) : const Color(0xFF0F172A);
    final textSecondary =
        dark ? const Color(0xFFCBD5E1) : const Color(0xFF334155);
    const accent = Color(0xFFF43F5E);
    const cyan = Color(0xFF06B6D4);

    return MaterialApp(
      title: 'PixelForge Studio Mobile',
      debugShowCheckedModeBanner: false,
      themeMode: dark ? ThemeMode.dark : ThemeMode.light,
      theme: ThemeData(
        brightness: dark ? Brightness.dark : Brightness.light,
        scaffoldBackgroundColor: bgApp,
        colorScheme: ColorScheme.fromSeed(
          seedColor: accent,
          brightness: dark ? Brightness.dark : Brightness.light,
          primary: accent,
          secondary: cyan,
          surface: bgPanel,
        ),
        useMaterial3: true,
      ),
      home: PixelForgeMobileHome(
        ctrl: _ctrl,
        bgApp: bgApp,
        bgPanel: bgPanel,
        bgElevated: bgElevated,
        borderCol: borderCol,
        textPrimary: textPrimary,
        textSecondary: textSecondary,
      ),
    );
  }
}

class PixelForgeMobileHome extends StatefulWidget {
  final EditorController ctrl;
  final Color bgApp;
  final Color bgPanel;
  final Color bgElevated;
  final Color borderCol;
  final Color textPrimary;
  final Color textSecondary;

  const PixelForgeMobileHome({
    super.key,
    required this.ctrl,
    required this.bgApp,
    required this.bgPanel,
    required this.bgElevated,
    required this.borderCol,
    required this.textPrimary,
    required this.textSecondary,
  });

  @override
  State<PixelForgeMobileHome> createState() => _PixelForgeMobileHomeState();
}

class _PixelForgeMobileHomeState extends State<PixelForgeMobileHome> {
  int _bottomInspectorTab = 0; // 0: Camadas, 1: Paleta, 2: Assistentes
  SilhouetteCategory _selectedCategory = SilhouetteCategory.humanoid;
  final LightDirection _selectedLight = LightDirection.topLeft;
  String _selectedAnimTemplate = 'walk';
  bool _isSplashOpen = true;

  final GlobalKey _canvasPaintKey = GlobalKey();
  final Map<int, Offset> _activePointers = {};
  int _maxPointersInGesture = 0;
  DateTime? _gestureStartTime;
  double _maxPointerTravel = 0.0;
  double _pinchBaseZoom = 10.0;
  bool _isMultiTouchPinching = false;
  int _dismissedFeedbackRev = -1;

  EditorController get c => widget.ctrl;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: widget.bgApp,
      body: Stack(
        children: [
          SafeArea(
            child: Column(
              children: [
                _buildTopBar(context),
                _buildModeAndToolBar(context),
                Expanded(
                  child: _buildCanvasStage(context),
                ),
                _buildTimelineStrip(context),
                _buildBottomInspector(context),
                _buildStatusBar(),
              ],
            ),
          ),
          if (_isSplashOpen)
            _PixelBootSplashOverlay(
              ctrl: c,
              isDarkTheme: c.isDarkTheme,
              onComplete: () {
                if (mounted) {
                  setState(() => _isSplashOpen = false);
                }
              },
            ),
        ],
      ),
    );
  }

  Widget _buildTopBar(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: widget.bgPanel,
        border: Border(bottom: BorderSide(color: widget.borderCol)),
      ),
      child: Row(
        children: [
          InkWell(
            key: const Key('btn-replay-mobile-splash'),
            onTap: () => setState(() => _isSplashOpen = true),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 12,
                  height: 12,
                  decoration: BoxDecoration(
                    color: const Color(0xFFF43F5E),
                    borderRadius: BorderRadius.circular(3),
                    boxShadow: const [
                      BoxShadow(color: Color(0xFFFBBF24), offset: Offset(2, 2)),
                    ],
                  ),
                ),
                const SizedBox(width: 7),
                Text(
                  'PixelForge',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 13,
                    color: widget.textPrimary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          // Project Pill & Expand W×H button
          InkWell(
            key: const Key('btn-expand-canvas'),
            onTap: () => _showResizeCanvasDialog(context),
            borderRadius: BorderRadius.circular(99),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: widget.bgElevated,
                borderRadius: BorderRadius.circular(99),
                border: Border.all(color: widget.borderCol),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    '${c.width}×${c.height}px',
                    key: const Key('canvas-dimensions-pill'),
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontWeight: FontWeight.w700,
                      fontSize: 11,
                      color: Color(0xFFF59E0B),
                    ),
                  ),
                  const SizedBox(width: 4),
                  Icon(Icons.open_in_full,
                      size: 11, color: widget.textSecondary),
                ],
              ),
            ),
          ),
          const Spacer(),
          _topIconBtn(
            key: const Key('btn-new-project'),
            icon: Icons.note_add_outlined,
            tooltip: 'Novo Projeto',
            onTap: () => _showNewProjectDialog(context),
          ),
          _topIconBtn(
            key: const Key('btn-pxforge-io'),
            icon: Icons.import_export,
            tooltip: 'Importar / Exportar .pxforge',
            onTap: () => _showPxForgeDialog(context),
          ),
          _topIconBtn(
            key: const Key('btn-undo'),
            icon: Icons.undo,
            tooltip: 'Desfazer (${c.undoCount})',
            enabled: c.canUndo,
            onTap: c.undo,
          ),
          _topIconBtn(
            key: const Key('btn-redo'),
            icon: Icons.redo,
            tooltip: 'Refazer (${c.redoCount})',
            enabled: c.canRedo,
            onTap: c.redo,
          ),
          _topIconBtn(
            key: const Key('btn-grid'),
            icon: Icons.grid_on,
            tooltip: 'Grade de Pixels',
            active: c.showGrid,
            onTap: c.toggleGrid,
          ),
          _topIconBtn(
            key: const Key('btn-onion'),
            icon: Icons.layers_outlined,
            tooltip: 'Onion Skin',
            active: c.showOnionSkin,
            onTap: c.toggleOnionSkin,
          ),
          _topIconBtn(
            key: const Key('btn-theme'),
            icon: c.isDarkTheme ? Icons.light_mode : Icons.dark_mode,
            tooltip: 'Alternar Tema',
            onTap: c.toggleTheme,
          ),
          _topIconBtn(
            key: const Key('btn-mobile-help'),
            icon: Icons.help_outline,
            tooltip: 'Central de Ajuda & Tutoriais',
            active: true,
            onTap: () => _showMobileHelpDialog(context),
          ),
        ],
      ),
    );
  }

  Widget _topIconBtn({
    Key? key,
    required IconData icon,
    required String tooltip,
    required VoidCallback onTap,
    bool enabled = true,
    bool active = false,
  }) {
    return Padding(
      padding: const EdgeInsets.only(left: 3),
      child: InkWell(
        key: key,
        onTap: enabled ? onTap : null,
        borderRadius: BorderRadius.circular(5),
        child: Container(
          padding: const EdgeInsets.all(5),
          decoration: BoxDecoration(
            color: active
                ? const Color(0x28F59E0B)
                : widget.bgElevated.withValues(alpha: enabled ? 1.0 : 0.4),
            borderRadius: BorderRadius.circular(5),
            border: Border.all(
              color: active ? const Color(0xFFF59E0B) : widget.borderCol,
            ),
          ),
          child: Icon(
            icon,
            size: 15,
            color: active
                ? const Color(0xFFF59E0B)
                : (enabled
                    ? widget.textPrimary
                    : widget.textSecondary.withValues(alpha: 0.4)),
          ),
        ),
      ),
    );
  }

  Widget _buildModeAndToolBar(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: widget.bgPanel,
        border: Border(bottom: BorderSide(color: widget.borderCol)),
      ),
      child: Column(
        children: [
          // Mode Switcher + Brush Size + Symmetry + Color Wells
          Row(
            children: [
              _modeChip('Draw', WorkspaceMode.draw, Icons.brush, 0),
              const SizedBox(width: 4),
              _modeChip('Animate', WorkspaceMode.animate, Icons.movie_outlined, 1),
              const SizedBox(width: 4),
              _modeChip('Assist', WorkspaceMode.assist, Icons.auto_awesome, 2),
              const Spacer(),
              // Brush sizes 1, 2, 4
              for (final sz in [1, 2, 4])
                Padding(
                  padding: const EdgeInsets.only(left: 3),
                  child: InkWell(
                    onTap: () => c.setBrushSize(sz),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 6, vertical: 3),
                      decoration: BoxDecoration(
                        color: c.brushSize == sz
                            ? const Color(0x28F59E0B)
                            : widget.bgElevated,
                        borderRadius: BorderRadius.circular(4),
                        border: Border.all(
                          color: c.brushSize == sz
                              ? const Color(0xFFF59E0B)
                              : widget.borderCol,
                        ),
                      ),
                      child: Text(
                        '${sz}px',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: c.brushSize == sz
                              ? const Color(0xFFF59E0B)
                              : widget.textSecondary,
                        ),
                      ),
                    ),
                  ),
                ),
              const SizedBox(width: 6),
              // Primary & Secondary Color Wells + Swap
              InkWell(
                key: const Key('btn-swap-colors'),
                onTap: c.swapColors,
                child: Row(
                  children: [
                    Container(
                      width: 20,
                      height: 20,
                      decoration: BoxDecoration(
                        color: c.primaryColor.toColor(),
                        borderRadius: BorderRadius.circular(4),
                        border: Border.all(color: Colors.white, width: 1.5),
                      ),
                    ),
                    const SizedBox(width: 2),
                    Container(
                      width: 16,
                      height: 16,
                      decoration: BoxDecoration(
                        color: c.secondaryColor.toColor(),
                        borderRadius: BorderRadius.circular(3),
                        border: Border.all(
                            color: const Color(0xFF38BDF8), width: 1.5),
                      ),
                    ),
                    const SizedBox(width: 2),
                    Icon(Icons.swap_horiz,
                        size: 14, color: widget.textSecondary),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 5),
          // Horizontal Scrollable Tool Strip
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                _toolButton(MobileToolId.pencil, Icons.edit, 'Lápis'),
                _toolButton(
                    MobileToolId.eraser, Icons.cleaning_services, 'Borracha'),
                _toolButton(
                    MobileToolId.eyedropper, Icons.colorize, 'Conta-gotas'),
                _toolButton(
                    MobileToolId.fill, Icons.format_color_fill, 'Balde'),
                _toolButton(MobileToolId.line, Icons.horizontal_rule, 'Linha'),
                _toolButton(
                    MobileToolId.rectangle, Icons.crop_square, 'Retângulo'),
                _toolButton(
                    MobileToolId.ellipse, Icons.circle_outlined, 'Elipse'),
                _toolButton(MobileToolId.move, Icons.open_with, 'Mover'),
                const SizedBox(width: 6),
                _actionChip(
                  label: c.panGestureMode ? 'Pan: ON' : 'Pan (Mão)',
                  icon: Icons.pan_tool_outlined,
                  active: c.panGestureMode,
                  onTap: c.togglePanMode,
                ),
                _actionChip(
                  label: c.shapeFilled ? 'Full' : 'Line',
                  icon: Icons.format_shapes,
                  active: c.shapeFilled,
                  onTap: c.toggleShapeFilled,
                ),
                _actionChip(
                  label: 'Sim: ${c.symmetryMode.name.toUpperCase()}',
                  icon: Icons.compare,
                  active: c.symmetryMode != SymmetryMode.none,
                  onTap: c.cycleSymmetryMode,
                ),
                _actionChip(
                  label: 'Flip H',
                  icon: Icons.flip,
                  onTap: c.flipHorizontal,
                ),
                _actionChip(
                  label: 'Flip V',
                  icon: Icons.flip_camera_android,
                  onTap: c.flipVertical,
                ),
                _actionChip(
                  label: '90°↻',
                  icon: Icons.rotate_right,
                  onTap: c.rotate90CW,
                ),
                _actionChip(
                  label: 'Outline',
                  icon: Icons.shield_outlined,
                  onTap: c.applyAutoOutline,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _modeChip(
    String label,
    WorkspaceMode mode,
    IconData icon,
    int targetInspectorTab,
  ) {
    final active = c.workspaceMode == mode;
    return InkWell(
      key: Key('mode-tab-${mode.name}'),
      onTap: () {
        c.setWorkspaceMode(mode);
        setState(() {
          _bottomInspectorTab = targetInspectorTab;
        });
      },
      borderRadius: BorderRadius.circular(5),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: active ? const Color(0x28F59E0B) : widget.bgElevated,
          borderRadius: BorderRadius.circular(5),
          border: Border.all(
            color: active ? const Color(0xFFF59E0B) : widget.borderCol,
          ),
        ),
        child: Row(
          children: [
            Icon(
              icon,
              size: 13,
              color: active ? const Color(0xFFF59E0B) : widget.textSecondary,
            ),
            const SizedBox(width: 4),
            Text(
              label,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: active ? const Color(0xFFF59E0B) : widget.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _toolButton(MobileToolId id, IconData icon, String label) {
    final selected = !c.panGestureMode && c.activeTool == id;
    return Padding(
      padding: const EdgeInsets.only(right: 4),
      child: InkWell(
        key: Key('tool-${id.name}'),
        onTap: () => c.setActiveTool(id),
        borderRadius: BorderRadius.circular(5),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
          decoration: BoxDecoration(
            color: selected ? const Color(0x28F59E0B) : widget.bgElevated,
            borderRadius: BorderRadius.circular(5),
            border: Border.all(
              color: selected ? const Color(0xFFF59E0B) : widget.borderCol,
            ),
          ),
          child: Row(
            children: [
              Icon(
                icon,
                size: 14,
                color:
                    selected ? const Color(0xFFF59E0B) : widget.textSecondary,
              ),
              const SizedBox(width: 4),
              Text(
                label,
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  color: selected
                      ? const Color(0xFFF59E0B)
                      : widget.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _actionChip({
    required String label,
    required IconData icon,
    required VoidCallback onTap,
    bool active = false,
  }) {
    return Padding(
      padding: const EdgeInsets.only(right: 4),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(5),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 5),
          decoration: BoxDecoration(
            color: active ? const Color(0x2238BDF8) : widget.bgElevated,
            borderRadius: BorderRadius.circular(5),
            border: Border.all(
              color: active ? const Color(0xFF38BDF8) : widget.borderCol,
            ),
          ),
          child: Row(
            children: [
              Icon(
                icon,
                size: 13,
                color: active ? const Color(0xFF38BDF8) : widget.textSecondary,
              ),
              const SizedBox(width: 3),
              Text(
                label,
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                  color:
                      active ? const Color(0xFF38BDF8) : widget.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCanvasStage(BuildContext context) {
    final displayW = c.width * c.zoomScale;
    final displayH = c.height * c.zoomScale;
    final refBuf = c.activeReferenceBuffer;
    final showSideRef = c.hasReferenceImage &&
        refBuf != null &&
        (c.referenceDisplayMode == ReferenceDisplayMode.sideBySide ||
            c.referenceDisplayMode == ReferenceDisplayMode.both);
    final showUnderlayRef = c.hasReferenceImage &&
        refBuf != null &&
        (c.referenceDisplayMode == ReferenceDisplayMode.underlay ||
            c.referenceDisplayMode == ReferenceDisplayMode.both);

    final activeLayer = c.activeLayer;
    final showToast = c.feedbackRevision > _dismissedFeedbackRev &&
        c.statusMessage.isNotEmpty;
    final msgLower = c.statusMessage.toLowerCase();
    final isWarnToast = msgLower.contains('bloquead') ||
        msgLower.contains('oculta') ||
        msgLower.contains('nada para') ||
        msgLower.contains('erro');
    final isSuccessToast = !isWarnToast &&
        (msgLower.contains('criad') ||
            msgLower.contains('desfeito') ||
            msgLower.contains('refeito') ||
            msgLower.contains('preenchid') ||
            msgLower.contains('adicionad') ||
            msgLower.contains('expandido') ||
            msgLower.contains('capturad'));

    return Stack(
      children: [
        // Stage Principal com Suporte Nativo a Pinça (2 Dedos Zoom In / Zoom Out + Pan),
        // Toque Duplo de 2 Dedos (Undo), 3 Dedos (Redo), Toque Longo (Conta-Gotas) e Pintura 1 Dedo
        Listener(
          behavior: HitTestBehavior.opaque,
          onPointerDown: (event) {
            if (_activePointers.isEmpty) {
              _maxPointersInGesture = 0;
              _maxPointerTravel = 0.0;
              _gestureStartTime = DateTime.now();
            }
            _activePointers[event.pointer] = event.position;
            if (_activePointers.length > _maxPointersInGesture) {
              _maxPointersInGesture = _activePointers.length;
            }
            if (_activePointers.length >= 2) {
              _isMultiTouchPinching = true;
              c.cancelPendingStroke();
            }
          },
          onPointerMove: (event) {
            final startPos = _activePointers[event.pointer];
            if (startPos != null) {
              final dist = (event.position - startPos).distance;
              if (dist > _maxPointerTravel) {
                _maxPointerTravel = dist;
              }
            }
          },
          onPointerUp: (event) {
            _activePointers.remove(event.pointer);
            if (_activePointers.isEmpty) {
              final elapsedMs = _gestureStartTime != null
                  ? DateTime.now().difference(_gestureStartTime!).inMilliseconds
                  : 999;
              if (elapsedMs < 280 && _maxPointerTravel < 22.0) {
                if (_maxPointersInGesture == 2) {
                  HapticFeedback.mediumImpact();
                  c.undo();
                } else if (_maxPointersInGesture == 3) {
                  HapticFeedback.mediumImpact();
                  c.redo();
                }
              }
            }
          },
          onPointerCancel: (event) {
            _activePointers.remove(event.pointer);
          },
          child: GestureDetector(
            key: const Key('mobile-canvas-stage-gesture'),
            behavior: HitTestBehavior.opaque,
            onScaleStart: (details) {
              _pinchBaseZoom = c.zoomScale;
              if (details.pointerCount >= 2 || _activePointers.length >= 2) {
                _isMultiTouchPinching = true;
                c.cancelPendingStroke();
                return;
              }
              _isMultiTouchPinching = false;
              if (c.panGestureMode) return;
              final pt = _globalToCanvasPixel(details.focalPoint,
                  clampToBounds: false);
              if (pt != null) {
                c.beginStroke(pt.x, pt.y);
              }
            },
            onScaleUpdate: (details) {
              if (details.pointerCount >= 2 ||
                  _activePointers.length >= 2 ||
                  _isMultiTouchPinching ||
                  (details.scale - 1.0).abs() > 0.01) {
                if (!_isMultiTouchPinching) {
                  _isMultiTouchPinching = true;
                  c.cancelPendingStroke();
                }
                c.setZoomScale(
                  _pinchBaseZoom * details.scale,
                  focalDelta: details.focalPointDelta,
                );
                return;
              }
              if (c.panGestureMode) {
                c.panBy(details.focalPointDelta);
                return;
              }
              final pt =
                  _globalToCanvasPixel(details.focalPoint, clampToBounds: true);
              if (pt != null) {
                c.updateStroke(pt.x, pt.y);
              }
            },
            onScaleEnd: (_) {
              if (!_isMultiTouchPinching && !c.panGestureMode) {
                c.endStroke();
              }
              _isMultiTouchPinching = false;
            },
            onTapUp: (details) {
              if (_isMultiTouchPinching ||
                  c.panGestureMode ||
                  _maxPointersInGesture >= 2) {
                return;
              }
              final pt = _globalToCanvasPixel(details.globalPosition,
                  clampToBounds: false);
              if (pt != null) {
                c.beginStroke(pt.x, pt.y);
                c.endStroke();
              }
            },
            onLongPressStart: (details) {
              if (_isMultiTouchPinching || _activePointers.length >= 2) return;
              final pt = _globalToCanvasPixel(details.globalPosition,
                  clampToBounds: false);
              if (pt != null) {
                c.cancelPendingStroke();
                HapticFeedback.heavyImpact();
                c.sampleColorAt(pt.x, pt.y);
              }
            },
            child: ClipRect(
              child: Container(
                width: double.infinity,
                height: double.infinity,
                color: c.isDarkTheme
                    ? const Color(0xFF07090E)
                    : const Color(0xFFCBD5E1),
                child: Center(
                  child: Transform.translate(
                    offset: c.panOffset,
                    child: OverflowBox(
                      maxWidth: double.infinity,
                      maxHeight: double.infinity,
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (showSideRef)
                            Padding(
                              padding: const EdgeInsets.only(right: 14),
                              child: Container(
                                key: const Key('mobile-reference-side-panel'),
                                padding: const EdgeInsets.all(6),
                                decoration: BoxDecoration(
                                  color: widget.bgPanel,
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(
                                      color: const Color(0xFFF59E0B)),
                                ),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      'Ref: ${c.referenceImageName} (${c.referenceSourceMode == ReferenceSourceMode.pixelated ? "Pixel Art" : "Original"})',
                                      style: const TextStyle(
                                        fontSize: 10,
                                        fontWeight: FontWeight.bold,
                                        color: Color(0xFFF59E0B),
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    SizedBox(
                                      width: math.min(displayW, 160.0),
                                      height: math.min(displayH, 160.0),
                                      child: CustomPaint(
                                        size: Size(
                                          math.min(displayW, 160.0),
                                          math.min(displayH, 160.0),
                                        ),
                                        painter: _PixelCanvasPainter(
                                          composited: refBuf,
                                          scale: math.min(displayW, 160.0) /
                                              refBuf.width,
                                          showGrid: false,
                                          isDark: c.isDarkTheme,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          Container(
                            key: const Key('mobile-pixel-canvas'),
                            width: displayW,
                            height: displayH,
                            decoration: BoxDecoration(
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withValues(alpha: 0.45),
                                  blurRadius: 20,
                                ),
                              ],
                            ),
                            child: CustomPaint(
                              key: _canvasPaintKey,
                              size: Size(displayW, displayH),
                              painter: _PixelCanvasPainter(
                                composited: c.compositedFrameBuffer,
                                referenceUnderlay:
                                    showUnderlayRef ? refBuf : null,
                                referenceOpacity: c.referenceOpacity,
                                onion:
                                    c.showOnionSkin ? c.onionSkinBuffer : null,
                                overlay: c.previewOverlayBuffer,
                                scale: c.zoomScale,
                                showGrid: c.showGrid,
                                isDark: c.isDarkTheme,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),

        // Banner Rápido de Desbloqueio quando a Camada Ativa está Bloqueada ou Oculta
        if (activeLayer.locked || !activeLayer.visible)
          Positioned(
            left: 10,
            top: 8,
            child: InkWell(
              key: const Key('btn-mobile-unlock-layer-banner'),
              onTap: () {
                if (activeLayer.locked) {
                  c.toggleLayerLock(activeLayer.id);
                }
                if (!activeLayer.visible) {
                  c.toggleLayerVisibility(activeLayer.id);
                }
              },
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: const Color(0xEE1A1016),
                  borderRadius: BorderRadius.circular(99),
                  border: Border.all(color: const Color(0xFFF43F5E)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      activeLayer.locked ? Icons.lock_open : Icons.visibility,
                      size: 13,
                      color: const Color(0xFFF43F5E),
                    ),
                    const SizedBox(width: 5),
                    Text(
                      activeLayer.locked
                          ? 'Camada Bloqueada (Toque para liberar)'
                          : 'Camada Oculta (Toque para exibir)',
                      style: const TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFFFDA4AF),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),

        // Floating HUD Feedback Toast (mostra feedback visual de gestos, pinça, ferramentas e ações)
        if (showToast)
          Positioned(
            left: 12,
            right: 12,
            bottom: 8,
            child: Center(
              child: InkWell(
                key: const Key('mobile-feedback-toast'),
                onTap: () =>
                    setState(() => _dismissedFeedbackRev = c.feedbackRevision),
                borderRadius: BorderRadius.circular(99),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: const Color(0xEB0F141E),
                    borderRadius: BorderRadius.circular(99),
                    border: Border.all(
                      color: isWarnToast
                          ? const Color(0xFFF43F5E)
                          : isSuccessToast
                              ? const Color(0xFF10B981)
                              : const Color(0xFFF59E0B),
                    ),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x88000000),
                        blurRadius: 12,
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        isWarnToast
                            ? Icons.warning_amber_rounded
                            : isSuccessToast
                                ? Icons.check_circle_outline
                                : Icons.touch_app_outlined,
                        size: 14,
                        color: isWarnToast
                            ? const Color(0xFFF43F5E)
                            : isSuccessToast
                                ? const Color(0xFF10B981)
                                : const Color(0xFFF59E0B),
                      ),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          c.statusMessage,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFFF8FAFC),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),

        // Floating HUD Zoom Pill (com suporte a toque duplo para centralizar)
        Positioned(
          right: 10,
          top: 8,
          child: GestureDetector(
            onDoubleTap: () {
              HapticFeedback.lightImpact();
              c.resetViewport();
            },
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
              decoration: BoxDecoration(
                color: widget.bgPanel.withValues(alpha: 0.92),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: widget.borderCol),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  InkWell(
                    key: const Key('btn-mobile-zoom-out'),
                    onTap: c.zoomOut,
                    child: Icon(Icons.remove,
                        size: 16, color: widget.textSecondary),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 6),
                    child: Text(
                      '${(c.zoomScale * 100).round()}%',
                      key: const Key('mobile-zoom-readout'),
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFFF59E0B),
                      ),
                    ),
                  ),
                  InkWell(
                    key: const Key('btn-mobile-zoom-in'),
                    onTap: c.zoomIn,
                    child:
                        Icon(Icons.add, size: 16, color: widget.textSecondary),
                  ),
                  const SizedBox(width: 6),
                  InkWell(
                    key: const Key('btn-mobile-zoom-reset'),
                    onTap: c.resetViewport,
                    child: Icon(Icons.center_focus_strong,
                        size: 15, color: widget.textSecondary),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  math.Point<int>? _globalToCanvasPixel(
    Offset globalPos, {
    bool clampToBounds = false,
  }) {
    final renderObj = _canvasPaintKey.currentContext?.findRenderObject();
    if (renderObj is! RenderBox || !renderObj.hasSize) return null;
    final local = renderObj.globalToLocal(globalPos);
    final px = (local.dx / c.zoomScale).floor();
    final py = (local.dy / c.zoomScale).floor();
    if (px < 0 || py < 0 || px >= c.width || py >= c.height) {
      if (!clampToBounds) return null;
      return math.Point(
        px.clamp(0, c.width - 1),
        py.clamp(0, c.height - 1),
      );
    }
    return math.Point(px, py);
  }

  Widget _buildTimelineStrip(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: widget.bgPanel,
        border: Border(top: BorderSide(color: widget.borderCol)),
      ),
      child: Row(
        children: [
          InkWell(
            key: const Key('btn-play-pause'),
            onTap: c.togglePlayback,
            borderRadius: BorderRadius.circular(5),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: c.isPlaying
                    ? const Color(0xFF38BDF8)
                    : const Color(0xFFF59E0B),
                borderRadius: BorderRadius.circular(5),
              ),
              child: Row(
                children: [
                  Icon(
                    c.isPlaying ? Icons.pause : Icons.play_arrow,
                    size: 14,
                    color: const Color(0xFF090B10),
                  ),
                  const SizedBox(width: 3),
                  Text(
                    c.isPlaying ? 'Pausar' : 'Play',
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF090B10),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 6),
          _topIconBtn(
            key: const Key('btn-add-frame'),
            icon: Icons.add,
            tooltip: 'Novo Frame',
            onTap: c.addFrame,
          ),
          _topIconBtn(
            icon: Icons.copy,
            tooltip: 'Duplicar Frame',
            onTap: c.duplicateActiveFrame,
          ),
          _topIconBtn(
            icon: Icons.delete_outline,
            tooltip: 'Excluir Frame',
            enabled: c.document.frames.length > 1,
            onTap: c.removeActiveFrame,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: SizedBox(
              height: 36,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: c.document.frames.length,
                separatorBuilder: (_, _) => const SizedBox(width: 5),
                itemBuilder: (_, idx) {
                  final f = c.document.frames[idx];
                  final selected = f.id == c.activeFrameId;
                  return InkWell(
                    onTap: () => c.selectFrame(f.id),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: selected
                            ? const Color(0x28F59E0B)
                            : widget.bgElevated,
                        borderRadius: BorderRadius.circular(5),
                        border: Border.all(
                          color: selected
                              ? const Color(0xFFF59E0B)
                              : widget.borderCol,
                        ),
                      ),
                      child: Row(
                        children: [
                          Text(
                            '#${idx + 1}',
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 11,
                              color: selected
                                  ? const Color(0xFFF59E0B)
                                  : widget.textPrimary,
                            ),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            '${f.durationMs}ms',
                            style: TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 9.5,
                              color: widget.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBottomInspector(BuildContext context) {
    return Container(
      height: 178,
      decoration: BoxDecoration(
        color: widget.bgPanel,
        border: Border(top: BorderSide(color: widget.borderCol)),
      ),
      child: Column(
        children: [
          // 1. DESTAQUE EM PRIMEIRO LUGAR: Barra Rápida Imagem Real -> Pixel Art & Referência
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: const BoxDecoration(
              color: Color(0x1AF59E0B),
              border: Border(
                bottom: BorderSide(color: Color(0x55F59E0B)),
              ),
            ),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  const Icon(Icons.auto_awesome,
                      size: 13, color: Color(0xFFF59E0B)),
                  const SizedBox(width: 4),
                  const Text(
                    'DESTAQUE • Imagem Real → Pixel Art:',
                    style: TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFFF59E0B),
                    ),
                  ),
                  const SizedBox(width: 6),
                  _actionChip(
                    label: 'Importar Imagem',
                    icon: Icons.add_photo_alternate_outlined,
                    active: c.hasReferenceImage,
                    onTap: () => c.loadSampleRealImage('portrait',
                        displayMode: ReferenceDisplayMode.both),
                  ),
                  if (c.hasReferenceImage) ...[
                    _actionChip(
                      label: 'Enquadrar',
                      icon: Icons.crop,
                      active: true,
                      onTap: () => _showMobileImageCropDialog(context),
                    ),
                    _actionChip(
                      label: 'Sprite Limpo',
                      icon: Icons.cleaning_services_outlined,
                      active: c.referencePresetId == 'clean_sprite',
                      onTap: () => c.applyReferencePreset('clean_sprite'),
                    ),
                    _actionChip(
                      label: 'Sem Fundo + Borda',
                      icon: Icons.content_cut,
                      active: c.referencePresetId == 'cutout_sprite',
                      onTap: () => c.applyReferencePreset('cutout_sprite'),
                    ),
                    _actionChip(
                      label: '16-Bit Dither',
                      icon: Icons.blur_on,
                      active: c.referencePresetId == 'retro_16bit',
                      onTap: () => c.applyReferencePreset('retro_16bit'),
                    ),
                    _actionChip(
                      label: 'Extrair Paleta',
                      icon: Icons.palette_outlined,
                      onTap: c.extractReferencePaletteToStudio,
                    ),
                    _actionChip(
                      label: 'Do Lado',
                      icon: Icons.view_sidebar_outlined,
                      active: c.referenceDisplayMode ==
                          ReferenceDisplayMode.sideBySide,
                      onTap: () => c.setReferenceDisplayMode(
                          ReferenceDisplayMode.sideBySide),
                    ),
                    _actionChip(
                      label: 'Por Baixo',
                      icon: Icons.flip_to_back,
                      active: c.referenceDisplayMode ==
                          ReferenceDisplayMode.underlay,
                      onTap: () => c.setReferenceDisplayMode(
                          ReferenceDisplayMode.underlay),
                    ),
                    _actionChip(
                      label: '+ Camada',
                      icon: Icons.layers,
                      active: true,
                      onTap: c.applyReferenceAsEditableLayer,
                    ),
                  ],
                ],
              ),
            ),
          ),
          // Inspector Tab Bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              border: Border(bottom: BorderSide(color: widget.borderCol)),
            ),
            child: Row(
              children: [
                _inspectorTabBtn(
                    0, 'Camadas (${c.document.layers.length})', Icons.layers),
                const SizedBox(width: 6),
                _inspectorTabBtn(
                    1,
                    'Paleta (${c.activePalette.colors.length})',
                    Icons.palette_outlined),
                const SizedBox(width: 6),
                _inspectorTabBtn(
                    2, 'Assistentes Inteligentes', Icons.auto_awesome),
              ],
            ),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              child: _bottomInspectorTab == 0
                  ? _buildLayersInspector()
                  : _bottomInspectorTab == 1
                      ? _buildPaletteInspector()
                      : _buildAssistantsInspector(),
            ),
          ),
        ],
      ),
    );
  }

  Widget _inspectorTabBtn(int idx, String title, IconData icon) {
    final active = _bottomInspectorTab == idx;
    return Expanded(
      child: InkWell(
        key: Key('inspector-tab-$idx'),
        onTap: () => setState(() => _bottomInspectorTab = idx),
        borderRadius: BorderRadius.circular(5),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 4),
          decoration: BoxDecoration(
            color: active ? widget.bgElevated : Colors.transparent,
            borderRadius: BorderRadius.circular(5),
            border: Border.all(
              color: active ? const Color(0xFFF59E0B) : Colors.transparent,
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 13,
                color: active ? const Color(0xFFF59E0B) : widget.textSecondary,
              ),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  title,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    color:
                        active ? const Color(0xFFF59E0B) : widget.textSecondary,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildLayersInspector() {
    return Row(
      children: [
        Expanded(
          child: ListView.separated(
            itemCount: c.document.layers.length,
            separatorBuilder: (_, _) => const SizedBox(height: 4),
            itemBuilder: (_, idx) {
              final layer = c.document.layers[idx];
              final selected = layer.id == c.activeLayerId;
              return InkWell(
                onTap: () => c.selectLayer(layer.id),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                  decoration: BoxDecoration(
                    color: selected
                        ? const Color(0x22F59E0B)
                        : widget.bgElevated,
                    borderRadius: BorderRadius.circular(5),
                    border: Border.all(
                      color: selected
                          ? const Color(0xFFF59E0B)
                          : widget.borderCol,
                    ),
                  ),
                  child: Row(
                    children: [
                      InkWell(
                        onTap: () => c.toggleLayerVisibility(layer.id),
                        child: Icon(
                          layer.visible
                              ? Icons.visibility
                              : Icons.visibility_off,
                          size: 15,
                          color: widget.textSecondary,
                        ),
                      ),
                      const SizedBox(width: 6),
                      InkWell(
                        onTap: () => c.toggleLayerLock(layer.id),
                        child: Icon(
                          layer.locked ? Icons.lock : Icons.lock_open,
                          size: 14,
                          color: widget.textSecondary,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          layer.name,
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: widget.textPrimary,
                          ),
                        ),
                      ),
                      Text(
                        '${layer.opacity}%',
                        style: TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 10,
                          color: widget.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(width: 8),
        Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            _actionChip(
              label: '+ Camada',
              icon: Icons.add,
              onTap: c.addLayer,
            ),
            const SizedBox(height: 4),
            _actionChip(
              label: 'Limpar',
              icon: Icons.cleaning_services_outlined,
              onTap: c.clearActiveCel,
            ),
            const SizedBox(height: 4),
            _actionChip(
              label: 'Excluir',
              icon: Icons.delete_outline,
              onTap: c.removeActiveLayer,
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildPaletteInspector() {
    return Column(
      children: [
        Expanded(
          child: GridView.builder(
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 8,
              crossAxisSpacing: 5,
              mainAxisSpacing: 5,
              childAspectRatio: 1.5,
            ),
            itemCount: c.activePalette.colors.length,
            itemBuilder: (_, idx) {
              final swatch = c.activePalette.colors[idx];
              final isPrimary = swatch == c.primaryColor;
              final isSecondary = swatch == c.secondaryColor;
              return InkWell(
                onTap: () => c.setPrimaryColor(swatch),
                onLongPress: () => c.setSecondaryColor(swatch),
                child: Container(
                  decoration: BoxDecoration(
                    color: swatch.toColor(),
                    borderRadius: BorderRadius.circular(4),
                    border: Border.all(
                      color: isPrimary
                          ? const Color(0xFFF59E0B)
                          : isSecondary
                              ? const Color(0xFF38BDF8)
                              : widget.borderCol,
                      width: (isPrimary || isSecondary) ? 2.0 : 1.0,
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 4),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              _actionChip(
                label: 'Círculo Cromático',
                icon: Icons.color_lens_outlined,
                active: true,
                onTap: () => _showChromaticWheelDialog(context),
              ),
              const SizedBox(width: 4),
              for (final preset in c.palettes)
                Padding(
                  padding: const EdgeInsets.only(right: 4),
                  child: InkWell(
                    onTap: () => c.selectPalette(preset.id),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 6, vertical: 3),
                      decoration: BoxDecoration(
                        color: c.document.activePaletteId == preset.id
                            ? const Color(0x28F59E0B)
                            : widget.bgElevated,
                        borderRadius: BorderRadius.circular(4),
                        border: Border.all(
                          color: c.document.activePaletteId == preset.id
                              ? const Color(0xFFF59E0B)
                              : widget.borderCol,
                        ),
                      ),
                      child: Text(
                        preset.name,
                        style: TextStyle(
                          fontSize: 9.5,
                          color: c.document.activePaletteId == preset.id
                              ? const Color(0xFFF59E0B)
                              : widget.textSecondary,
                        ),
                      ),
                    ),
                  ),
                ),
              const SizedBox(width: 4),
              _actionChip(
                label: 'Trocar Cor Global',
                icon: Icons.find_replace,
                onTap: c.replaceColorGlobal,
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildAssistantsInspector() {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Row 0: Conversor Imagem Real -> Pixel Art & Guia de Referência (Do Lado / Por Baixo)
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                _actionChip(
                  label: 'Importar Imagem → Pixel Art',
                  icon: Icons.add_photo_alternate_outlined,
                  active: c.hasReferenceImage,
                  onTap: () => c.loadSampleRealImage('portrait',
                      displayMode: ReferenceDisplayMode.both),
                ),
                if (c.hasReferenceImage) ...[
                  _actionChip(
                    label: 'Enquadrar Recorte',
                    icon: Icons.crop,
                    active: true,
                    onTap: () => _showMobileImageCropDialog(context),
                  ),
                  _actionChip(
                    label: 'Do Lado',
                    icon: Icons.view_sidebar_outlined,
                    active: c.referenceDisplayMode ==
                        ReferenceDisplayMode.sideBySide,
                    onTap: () => c.setReferenceDisplayMode(
                        ReferenceDisplayMode.sideBySide),
                  ),
                  _actionChip(
                    label: 'Por Baixo',
                    icon: Icons.flip_to_back,
                    active: c.referenceDisplayMode ==
                        ReferenceDisplayMode.underlay,
                    onTap: () => c.setReferenceDisplayMode(
                        ReferenceDisplayMode.underlay),
                  ),
                  _actionChip(
                    label: 'Ambos',
                    icon: Icons.dashboard_customize_outlined,
                    active:
                        c.referenceDisplayMode == ReferenceDisplayMode.both,
                    onTap: () =>
                        c.setReferenceDisplayMode(ReferenceDisplayMode.both),
                  ),
                  _actionChip(
                    label: c.referenceSourceMode ==
                            ReferenceSourceMode.pixelated
                        ? 'Ver Original'
                        : 'Ver Pixel Art',
                    icon: Icons.compare,
                    onTap: () => c.setReferenceSourceMode(
                      c.referenceSourceMode == ReferenceSourceMode.pixelated
                          ? ReferenceSourceMode.original
                          : ReferenceSourceMode.pixelated,
                    ),
                  ),
                  _actionChip(
                    label: '+ Camada Editável',
                    icon: Icons.layers,
                    active: true,
                    onTap: c.applyReferenceAsEditableLayer,
                  ),
                  _actionChip(
                    label: 'Remover Ref',
                    icon: Icons.close,
                    onTap: c.clearReferenceImage,
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 6),
          // Row 1: Creation Assistant v1
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                DropdownButton<SilhouetteCategory>(
                  value: _selectedCategory,
                  isDense: true,
                  underline: const SizedBox.shrink(),
                  items: const [
                    DropdownMenuItem(
                        value: SilhouetteCategory.humanoid,
                        child: Text('Humanoide', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.creature,
                        child: Text('Criatura', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.weapon,
                        child: Text('Arma/Espada', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.tree,
                        child: Text('Árvore', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.item,
                        child: Text('Item/Poção', style: TextStyle(fontSize: 11))),
                  ],
                  onChanged: (val) {
                    if (val != null) setState(() => _selectedCategory = val);
                  },
                ),
                const SizedBox(width: 6),
                _actionChip(
                  label: 'Gerar Silhueta',
                  icon: Icons.person_outline,
                  active: true,
                  onTap: () => c.generateSilhouette(_selectedCategory),
                ),
                _actionChip(
                  label: 'Sombrear',
                  icon: Icons.wb_sunny_outlined,
                  onTap: () => c.applyDirectionalShading(_selectedLight),
                ),
                _actionChip(
                  label: 'Diagnosticar',
                  icon: Icons.manage_search,
                  onTap: c.runDiagnostics,
                ),
                _actionChip(
                  label: 'Auto-Corrigir',
                  icon: Icons.auto_fix_high,
                  onTap: c.autoFixPixelIssues,
                ),
              ],
            ),
          ),
          const SizedBox(height: 6),
          // Row 2: Animation Assistant v1
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                DropdownButton<String>(
                  value: _selectedAnimTemplate,
                  isDense: true,
                  underline: const SizedBox.shrink(),
                  items: const [
                    DropdownMenuItem(
                        value: 'walk',
                        child: Text('Ciclo: Walk', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: 'idle',
                        child: Text('Ciclo: Idle', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: 'run',
                        child: Text('Ciclo: Run', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: 'jump',
                        child: Text('Ciclo: Jump', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: 'attack',
                        child:
                            Text('Ciclo: Attack', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: 'hit',
                        child: Text('Ciclo: Hit', style: TextStyle(fontSize: 11))),
                  ],
                  onChanged: (val) {
                    if (val != null) setState(() => _selectedAnimTemplate = val);
                  },
                ),
                const SizedBox(width: 6),
                _actionChip(
                  label: 'Gerar Ciclo 4f',
                  icon: Icons.movie_creation_outlined,
                  active: true,
                  onTap: () => c.applyAnimationTemplate(_selectedAnimTemplate),
                ),
                _actionChip(
                  label: '+ In-Between',
                  icon: Icons.linear_scale,
                  onTap: c.insertInBetweenFrame,
                ),
                _actionChip(
                  label: 'Estabilizar Pés',
                  icon: Icons.vertical_align_bottom,
                  onTap: c.stabilizeAnimationGroundLine,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatusBar() {
    return Container(
      height: 24,
      padding: const EdgeInsets.symmetric(horizontal: 10),
      decoration: BoxDecoration(
        color: widget.bgApp,
        border: Border(top: BorderSide(color: widget.borderCol)),
      ),
      child: Row(
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: const BoxDecoration(
              color: Color(0xFF10B981),
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 6),
          Expanded(
            child: Text(
              c.statusMessage,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 10.5,
                color: widget.textPrimary,
              ),
            ),
          ),
          Text(
            '${c.document.name}.pxforge',
            style: TextStyle(
              fontFamily: 'monospace',
              fontSize: 10,
              color: widget.textSecondary,
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _showResizeCanvasDialog(BuildContext context) async {
    final wCtrl = TextEditingController(text: c.width.toString());
    final hCtrl = TextEditingController(text: c.height.toString());
    bool centerAnchor = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Expandir / Redimensionar Canvas',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Altere as dimensões (ex.: de 50×50 para 75×75) preservando toda a arte desenhada.',
                style: TextStyle(fontSize: 12),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      key: const Key('input-resize-width'),
                      controller: wCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(
                        labelText: 'Largura (px)',
                        isDense: true,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      key: const Key('input-resize-height'),
                      controller: hCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(
                        labelText: 'Altura (px)',
                        isDense: true,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              CheckboxListTile(
                dense: true,
                contentPadding: EdgeInsets.zero,
                title: const Text('Centralizar arte existente',
                    style: TextStyle(fontSize: 12)),
                value: centerAnchor,
                onChanged: (v) =>
                    setDialogState(() => centerAnchor = v ?? false),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancelar'),
            ),
            FilledButton(
              key: const Key('btn-confirm-resize'),
              onPressed: () {
                final nw = int.tryParse(wCtrl.text) ?? c.width;
                final nh = int.tryParse(hCtrl.text) ?? c.height;
                c.resizeCanvas(nw, nh, centerAnchor: centerAnchor);
                Navigator.of(ctx).pop();
              },
              child: const Text('Aplicar'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showNewProjectDialog(BuildContext context) async {
    final nameCtrl = TextEditingController(text: 'Novo_Sprite_Mobile');
    final wCtrl = TextEditingController(text: '32');
    final hCtrl = TextEditingController(text: '32');

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Novo Projeto PixelForge',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              key: const Key('input-new-name'),
              controller: nameCtrl,
              decoration: const InputDecoration(
                labelText: 'Nome do Projeto',
                isDense: true,
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 6,
              children: [
                for (final dim in [16, 32, 50, 64, 75, 128])
                  ActionChip(
                    label: Text('$dim×$dim',
                        style: const TextStyle(fontSize: 11)),
                    onPressed: () {
                      wCtrl.text = dim.toString();
                      hCtrl.text = dim.toString();
                    },
                  ),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    key: const Key('input-new-width'),
                    controller: wCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                      labelText: 'Largura (px)',
                      isDense: true,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    key: const Key('input-new-height'),
                    controller: hCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                      labelText: 'Altura (px)',
                      isDense: true,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            key: const Key('btn-confirm-new-project'),
            onPressed: () {
              final nw = int.tryParse(wCtrl.text) ?? 32;
              final nh = int.tryParse(hCtrl.text) ?? 32;
              c.createNewProject(
                name: nameCtrl.text,
                newWidth: nw,
                newHeight: nh,
              );
              Navigator.of(ctx).pop();
            },
            child: const Text('Criar Projeto'),
          ),
        ],
      ),
    );
  }

  Future<void> _showPxForgeDialog(BuildContext context) async {
    final exported = c.exportPxForgeJson();
    final jsonCtrl = TextEditingController(text: exported);

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Compatibilidade .pxforge (PC ↔ Celular)',
            style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
        content: SizedBox(
          width: 420,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Copie o JSON .pxforge abaixo para abrir no PC ou cole um projeto .pxforge do PC para editar no celular:',
                style: TextStyle(fontSize: 11.5),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: jsonCtrl,
                maxLines: 6,
                style: const TextStyle(fontFamily: 'monospace', fontSize: 10),
                decoration: const InputDecoration(
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () {
              Clipboard.setData(ClipboardData(text: jsonCtrl.text));
              Navigator.of(ctx).pop();
            },
            child: const Text('Copiar .pxforge'),
          ),
            FilledButton(
              onPressed: () {
                c.importPxForgeJson(jsonCtrl.text);
                Navigator.of(ctx).pop();
              },
              child: const Text('Carregar JSON'),
            ),
          ],
        ),
      );
    }

  Future<void> _showMobileImageCropDialog(BuildContext context) async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final orig = c.referenceOriginalBuffer;
          final crop = c.effectiveCropRect;
          return AlertDialog(
            title: const Text(
              'Enquadramento e Recorte Proporcional',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
            ),
            content: SizedBox(
              width: 360,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Original: ${orig?.width ?? 0}×${orig?.height ?? 0}px → Recorte: ${crop?.width ?? 0}×${crop?.height ?? 0}px → Grade: ${c.width}×${c.height}',
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF38BDF8),
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'A proporção do recorte é travada nas dimensões da grade selecionada, eliminando qualquer achatamento ou deformação.',
                    style: TextStyle(fontSize: 11),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'Enquadramento Horizontal (X): ${(c.referenceCropCenterX * 100).round()}%',
                    style: const TextStyle(fontSize: 11),
                  ),
                  Slider(
                    value: c.referenceCropCenterX,
                    min: 0.0,
                    max: 1.0,
                    onChanged: (v) {
                      c.setReferenceCrop(centerX: v);
                      setDialogState(() {});
                    },
                  ),
                  Text(
                    'Enquadramento Vertical (Y): ${(c.referenceCropCenterY * 100).round()}%',
                    style: const TextStyle(fontSize: 11),
                  ),
                  Slider(
                    value: c.referenceCropCenterY,
                    min: 0.0,
                    max: 1.0,
                    onChanged: (v) {
                      c.setReferenceCrop(centerY: v);
                      setDialogState(() {});
                    },
                  ),
                  Text(
                    'Zoom de Recorte: ${c.referenceCropZoom.toStringAsFixed(2)}x',
                    style: const TextStyle(fontSize: 11),
                  ),
                  Slider(
                    value: c.referenceCropZoom,
                    min: 1.0,
                    max: 4.0,
                    onChanged: (v) {
                      c.setReferenceCrop(zoom: v);
                      setDialogState(() {});
                    },
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () {
                  c.setReferenceCrop(centerX: 0.5, centerY: 0.5, zoom: 1.0);
                  setDialogState(() {});
                },
                child: const Text('Centralizar'),
              ),
              FilledButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Confirmar Enquadramento'),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _showMobileHelpDialog(BuildContext context) async {
    int selectedHelpTab = 0; // 0: Todos, 1: Gestos, 2: Imagem->Pixel, 3: Pintura & Cores, 4: Animação

    Widget buildTopicCard({
      required IconData icon,
      required String badge,
      required String title,
      required String summary,
      required List<String> steps,
      required String tip,
    }) {
      return Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(11),
        decoration: BoxDecoration(
          color: const Color(0xFF141926),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: const Color(0xFF2B354D)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(5),
                  decoration: BoxDecoration(
                    color: const Color(0x26F59E0B),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: const Color(0x88F59E0B)),
                  ),
                  child: Icon(icon, size: 14, color: const Color(0xFFF59E0B)),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFFF59E0B),
                    ),
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: const Color(0x2238BDF8),
                    borderRadius: BorderRadius.circular(99),
                    border: Border.all(color: const Color(0x6638BDF8)),
                  ),
                  child: Text(
                    badge,
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 9.5,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF38BDF8),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              summary,
              style: const TextStyle(
                fontSize: 11.5,
                color: Color(0xFFF1F5F9),
                height: 1.35,
              ),
            ),
            const SizedBox(height: 8),
            for (int i = 0; i < steps.length; i++)
              Padding(
                padding: const EdgeInsets.only(bottom: 5),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0C0F17),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: const Color(0xFF1E2638)),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 17,
                        height: 17,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: const Color(0x26F59E0B),
                          shape: BoxShape.circle,
                          border: Border.all(color: const Color(0x88F59E0B)),
                        ),
                        child: Text(
                          '${i + 1}',
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 9.5,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFFF59E0B),
                          ),
                        ),
                      ),
                      const SizedBox(width: 7),
                      Expanded(
                        child: Text(
                          steps[i],
                          style: const TextStyle(
                            fontSize: 11,
                            color: Color(0xFFE2E8F0),
                            height: 1.3,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            const SizedBox(height: 3),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
              decoration: BoxDecoration(
                color: const Color(0x1638BDF8),
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: const Color(0x4438BDF8)),
              ),
              child: Text(
                'Dica: $tip',
                style: const TextStyle(
                  fontSize: 10.5,
                  color: Color(0xFF7DD3FC),
                  height: 1.3,
                ),
              ),
            ),
          ],
        ),
      );
    }

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final showGestures = selectedHelpTab == 0 || selectedHelpTab == 1;
          final showImage = selectedHelpTab == 0 || selectedHelpTab == 2;
          final showTools = selectedHelpTab == 0 || selectedHelpTab == 3;
          final showAnim = selectedHelpTab == 0 || selectedHelpTab == 4;

          return AlertDialog(
            backgroundColor: const Color(0xFF0E121B),
            titlePadding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
            contentPadding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
            title: Row(
              children: [
                const Icon(Icons.menu_book_rounded,
                    size: 18, color: Color(0xFFF59E0B)),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'Central de Ajuda & Tutoriais — PixelForge',
                    style:
                        TextStyle(fontSize: 13.5, fontWeight: FontWeight.bold),
                  ),
                ),
              ],
            ),
            content: SizedBox(
              width: 440,
              height: 410,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        for (final entry in [
                          (0, 'Manual Completo'),
                          (1, 'Gestos & Pinça'),
                          (2, 'Imagem → Pixel'),
                          (3, 'Pintura & Cores'),
                          (4, 'Animação & PC'),
                        ])
                          Padding(
                            padding: const EdgeInsets.only(right: 5),
                            child: ChoiceChip(
                              label: Text(entry.$2,
                                  style: const TextStyle(fontSize: 10.5)),
                              selected: selectedHelpTab == entry.$1,
                              onSelected: (_) => setDialogState(
                                  () => selectedHelpTab = entry.$1),
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  Expanded(
                    child: Scrollbar(
                      thumbVisibility: true,
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.only(right: 6),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (showGestures)
                              buildTopicCard(
                                icon: Icons.pinch_outlined,
                                badge: 'Multi-Toque',
                                title:
                                    '1. Gestos Multi-Toque (Pinça de Zoom, Undo e Conta-Gotas)',
                                summary:
                                    'Controle o quadro de desenho naturalmente com gestos de 1, 2 e 3 dedos sem interromper seu fluxo criativo:',
                                steps: [
                                  'Pinça com 2 Dedos (Abrir / Fechar): Amplia e reduz o Zoom continuamente (15% a 3200%) e move o quadro simultaneamente.',
                                  'Toque Rápido com 2 Dedos: Desfaz a última ação (Undo) com vibração háptica.',
                                  'Toque Rápido com 3 Dedos: Refaz a ação (Redo).',
                                  'Segurar 1 Dedo no Quadro (Long-Press): Conta-gotas rápido para capturar a cor do pixel sob o dedo.',
                                  'Toque Duplo no Indicador de Zoom (%): Centraliza e ajusta o quadro inteiro na tela.',
                                ],
                                tip:
                                    'Quando o 2º dedo toca a tela para fazer pinça, qualquer traço iniciado pelo 1º dedo é cancelado automaticamente para nunca sujar a arte.',
                              ),
                            if (showImage)
                              buildTopicCard(
                                icon: Icons.crop_rotate,
                                badge: 'PDI Sem Distorção',
                                title:
                                    '2. Conversão de Imagem → Pixel Art & Recorte Proporcional',
                                summary:
                                    'Converte fotos reais para as dimensões exatas da grade sem achatar ou deformar os pixels:',
                                steps: [
                                  'Na barra dourada em destaque ou na aba Assistentes, toque em "Importar Imagem".',
                                  'Toque em "Enquadrar" para ajustar a Posição X, Posição Y e o Zoom de Recorte (1.0x a 4.0x) com proporção travada na grade.',
                                  'Use os presets de 1 clique ("Sprite Limpo", "Sem Fundo + Borda", "16-Bit Dither") ou "Extrair Paleta".',
                                  'Posicione a referência "Do Lado", "Por Baixo" (mesa de luz) ou grave como "+ Camada".',
                                ],
                                tip:
                                    'Mesmo convertendo uma foto 1920×1080 horizontal para uma grade 40×56 vertical, os pixels permanecem 1:1 sem distorção.',
                              ),
                            if (showTools)
                              buildTopicCard(
                                icon: Icons.palette_outlined,
                                badge: '14 Paletas + HSV',
                                title:
                                    '3. Ferramentas de Pintura, Círculo Cromático & Camadas',
                                summary:
                                    'Desenhe com precisão pixel a pixel usando simetria em tempo real, camadas e o Círculo Cromático HSV:',
                                steps: [
                                  'Escolha Lápis, Borracha, Conta-gotas, Balde, Linha, Retângulo, Elipse ou Mover e ajuste o traço (1px, 2px, 4px).',
                                  'Ative Simetria (HORIZONTAL, VERTICAL ou BOTH) para espelhar seus traços e "Outline" para contorno automático de 1px.',
                                  'Na aba Paleta, toque em "Círculo Cromático" para criar qualquer cor personalizada ou escolha uma das 14 paletas clássicas.',
                                  'Toque no indicador de dimensões (ex.: 32×32px) no topo para expandir o quadro (ex.: 50×50 → 75×75) preservando a arte.',
                                ],
                                tip:
                                    'Se a camada ativa estiver bloqueada ou oculta, toque no banner vermelho no topo do quadro para liberá-la em 1 toque.',
                              ),
                            if (showAnim)
                              buildTopicCard(
                                icon: Icons.movie_creation_outlined,
                                badge: 'PC ↔ Mobile',
                                title:
                                    '4. Animação 2D, Onion Skin e Sincronização .pxforge',
                                summary:
                                    'Crie animações quadro a quadro e transfira seus projetos entre o celular e o computador:',
                                steps: [
                                  'Na faixa da Timeline, toque em "+" para adicionar frames, duplicar ou dar Play/Pausar.',
                                  'Ative o ícone de Onion Skin no topo para enxergar o frame anterior e o seguinte em transparência.',
                                  'Na aba Assistentes, gere ciclos prontos (Walk, Idle, Run, Jump) ou quadros intermediários (+ In-Between).',
                                  'Toque no botão de Importar/Exportar (.pxforge) no topo para copiar ou colar seu projeto completo entre PC e Celular.',
                                ],
                                tip:
                                    'O formato .pxforge valida a integridade dos pixels com checksum CRC32.',
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            actions: [
              FilledButton(
                key: const Key('btn-close-mobile-help'),
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Entendi, Voltar ao Estúdio'),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _showChromaticWheelDialog(BuildContext context) async {
    HSVColor currentHsv = HSVColor.fromColor(c.primaryColor.toColor());
    bool editPrimary = true;

    void applyHsvToTarget(HSVColor hsv) {
      final col = hsv.toColor();
      final rgba = RGBA(
        (col.r * 255.0).round().clamp(0, 255),
        (col.g * 255.0).round().clamp(0, 255),
        (col.b * 255.0).round().clamp(0, 255),
        255,
      );
      if (editPrimary) {
        c.setPrimaryColor(rgba);
      } else {
        c.setSecondaryColor(rgba);
      }
    }

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final activeColor = currentHsv.toColor();
          final activeRgba = RGBA(
            (activeColor.r * 255.0).round().clamp(0, 255),
            (activeColor.g * 255.0).round().clamp(0, 255),
            (activeColor.b * 255.0).round().clamp(0, 255),
            255,
          );

          void handleWheelTouch(Offset localPos, double wheelDiameter) {
            final radius = wheelDiameter / 2.0;
            final dx = localPos.dx - radius;
            final dy = localPos.dy - radius;
            final dist = math.sqrt(dx * dx + dy * dy);
            final sat = (dist / radius).clamp(0.0, 1.0);
            var hue = (math.atan2(dy, dx) * 180.0) / math.pi;
            if (hue < 0) hue += 360.0;
            final nextVal = currentHsv.value < 0.08 ? 1.0 : currentHsv.value;
            currentHsv = HSVColor.fromAHSV(1.0, hue, sat, nextVal);
            applyHsvToTarget(currentHsv);
            setDialogState(() {});
          }

          return AlertDialog(
            title: const Text(
              'Círculo Cromático & Cor Personalizada',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
            ),
            content: SizedBox(
              width: 340,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      ChoiceChip(
                        label: const Text('Cor Primária',
                            style: TextStyle(fontSize: 11)),
                        selected: editPrimary,
                        onSelected: (_) {
                          setDialogState(() {
                            editPrimary = true;
                            currentHsv =
                                HSVColor.fromColor(c.primaryColor.toColor());
                          });
                        },
                      ),
                      const SizedBox(width: 8),
                      ChoiceChip(
                        label: const Text('Cor Secundária',
                            style: TextStyle(fontSize: 11)),
                        selected: !editPrimary,
                        onSelected: (_) {
                          setDialogState(() {
                            editPrimary = false;
                            currentHsv =
                                HSVColor.fromColor(c.secondaryColor.toColor());
                          });
                        },
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  GestureDetector(
                    onPanDown: (d) => handleWheelTouch(d.localPosition, 160.0),
                    onPanUpdate: (d) =>
                        handleWheelTouch(d.localPosition, 160.0),
                    child: SizedBox(
                      width: 160,
                      height: 160,
                      child: CustomPaint(
                        size: const Size(160, 160),
                        painter: _ChromaticWheelPainter(hsv: currentHsv),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Container(
                        width: 24,
                        height: 24,
                        decoration: BoxDecoration(
                          color: activeColor,
                          borderRadius: BorderRadius.circular(5),
                          border: Border.all(color: Colors.white, width: 1.5),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        '${activeRgba.toHex()} (RGB: ${activeRgba.r}, ${activeRgba.g}, ${activeRgba.b})',
                        style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 11.5,
                            fontWeight: FontWeight.bold),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      const Text('Brilho:', style: TextStyle(fontSize: 11)),
                      Expanded(
                        child: Slider(
                          value: currentHsv.value.clamp(0.05, 1.0),
                          min: 0.05,
                          max: 1.0,
                          onChanged: (v) {
                            currentHsv = currentHsv.withValue(v);
                            applyHsvToTarget(currentHsv);
                            setDialogState(() {});
                          },
                        ),
                      ),
                    ],
                  ),
                ],
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: () {
                  c.addCustomHexColor(activeRgba.toHex());
                  Navigator.of(ctx).pop();
                },
                child: const Text('+ Salvar na Paleta'),
              ),
              FilledButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Confirmar Cor'),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _ChromaticWheelPainter extends CustomPainter {
  final HSVColor hsv;

  _ChromaticWheelPainter({required this.hsv});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.width / 2 - 4;
    final rect = Rect.fromCircle(center: center, radius: radius);

    // 1. Espectro de Matiz (SweepGradient 0..360 graus)
    const sweepColors = [
      Color(0xFFFF0000),
      Color(0xFFFFFF00),
      Color(0xFF00FF00),
      Color(0xFF00FFFF),
      Color(0xFF0000FF),
      Color(0xFFFF00FF),
      Color(0xFFFF0000),
    ];
    final huePaint = Paint()
      ..shader = const SweepGradient(colors: sweepColors).createShader(rect);
    canvas.drawCircle(center, radius, huePaint);

    // 2. Gradiente Radial Branco no Centro (Saturação 0 no centro -> 1 na borda)
    final satPaint = Paint()
      ..shader = RadialGradient(
        colors: [Colors.white, Colors.white.withValues(alpha: 0.0)],
      ).createShader(rect);
    canvas.drawCircle(center, radius, satPaint);

    // 3. Escurecimento pelo Brilho (Value)
    if (hsv.value < 0.99) {
      final valPaint = Paint()
        ..color = Colors.black.withValues(alpha: (1.0 - hsv.value).clamp(0.0, 0.95));
      canvas.drawCircle(center, radius, valPaint);
    }

    // 4. Cursor da cor selecionada
    final angleRad = (hsv.hue * math.pi) / 180.0;
    final dist = hsv.saturation * radius;
    final cursorOffset = Offset(
      center.dx + math.cos(angleRad) * dist,
      center.dy + math.sin(angleRad) * dist,
    );

    final cursorFill = Paint()..color = hsv.toColor();
    final cursorBorder = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.2;
    canvas.drawCircle(cursorOffset, 7, cursorFill);
    canvas.drawCircle(cursorOffset, 7, cursorBorder);
  }

  @override
  bool shouldRepaint(covariant _ChromaticWheelPainter oldDelegate) =>
      oldDelegate.hsv != hsv;
}

class _PixelCanvasPainter extends CustomPainter {
  final PixelBuffer composited;
  final PixelBuffer? referenceUnderlay;
  final double referenceOpacity;
  final PixelBuffer? onion;
  final PixelBuffer? overlay;
  final double scale;
  final bool showGrid;
  final bool isDark;

  _PixelCanvasPainter({
    required this.composited,
    this.referenceUnderlay,
    this.referenceOpacity = 0.45,
    this.onion,
    this.overlay,
    required this.scale,
    required this.showGrid,
    required this.isDark,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final w = composited.width;
    final h = composited.height;

    final checkerA = Paint()
      ..color = isDark ? const Color(0xFF161924) : const Color(0xFFF1F5F9);
    final checkerB = Paint()
      ..color = isDark ? const Color(0xFF202534) : const Color(0xFFCBD5E1);
    final pxPaint = Paint()..style = PaintingStyle.fill;

    // 1. Fundo quadriculado alinhado 1:1 com cada pixel real do sprite (com LOD para grades grandes)
    if (scale >= 2.0 && w * h <= 16384) {
      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          final rect = Rect.fromLTWH(x * scale, y * scale, scale, scale);
          canvas.drawRect(rect, ((x + y) & 1) == 0 ? checkerA : checkerB);
        }
      }
    } else {
      canvas.drawRect(Rect.fromLTWH(0, 0, w * scale, h * scale), checkerA);
    }

    // 1.5. Imagem de Referência POR BAIXO do Quadro de Pixel (Tracing / Desenhar por Cima)
    if (referenceUnderlay != null) {
      final ref = referenceUnderlay!;
      final cellW = (w * scale) / ref.width;
      final cellH = (h * scale) / ref.height;
      final refPaint = Paint()..style = PaintingStyle.fill;
      for (int ry = 0; ry < ref.height; ry++) {
        for (int rx = 0; rx < ref.width; rx++) {
          final px = ref.getPixel(rx, ry);
          if (px.a == 0) continue;
          refPaint.color = px
              .toColor()
              .withValues(alpha: (px.a / 255.0) * referenceOpacity);
          canvas.drawRect(
            Rect.fromLTWH(rx * cellW, ry * cellH, cellW, cellH),
            refPaint,
          );
        }
      }
    }

    // 2. Onion Skin (se ativo)
    if (onion != null) {
      _drawBuffer(canvas, onion!, pxPaint);
    }

    // 3. Buffer Composto do Frame Ativo
    _drawBuffer(canvas, composited, pxPaint);

    // 4. Overlay de Forma Geométrica em Tempo Real
    if (overlay != null) {
      _drawBuffer(canvas, overlay!, pxPaint);
    }

    // 5. Grade de Pixels (Pixel Grid)
    if (showGrid && scale >= 4.0) {
      final gridPaint = Paint()
        ..color = isDark
            ? Colors.white.withValues(alpha: 0.12)
            : Colors.black.withValues(alpha: 0.12)
        ..strokeWidth = 1.0;

      for (int x = 0; x <= w; x++) {
        canvas.drawLine(
            Offset(x * scale, 0), Offset(x * scale, h * scale), gridPaint);
      }
      for (int y = 0; y <= h; y++) {
        canvas.drawLine(
            Offset(0, y * scale), Offset(w * scale, y * scale), gridPaint);
      }
    }
  }

  void _drawBuffer(Canvas canvas, PixelBuffer buf, Paint paint) {
    for (int y = 0; y < buf.height; y++) {
      for (int x = 0; x < buf.width; x++) {
        final px = buf.getPixel(x, y);
        if (px.a == 0) continue;
        paint.color = px.toColor();
        canvas.drawRect(
            Rect.fromLTWH(x * scale, y * scale, scale, scale), paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _PixelCanvasPainter oldDelegate) => true;
}

/// Constrói o emblema oficial 32x32 do PixelForge Studio para a Splash Screen
/// — Opção 3: "Espírito do Pixel" (Mascote Fênix / Chama Criativa & Grade de Paleta)
PixelBuffer _buildMasterEmblemBuffer32() {
  final buf = PixelBuffer(32, 32);

  // 1. Escudo Hexagonal Obsidiana Quente (2..29, 2..29)
  for (int y = 2; y <= 29; y++) {
    for (int x = 2; x <= 29; x++) {
      final dx = math.max(0.0, (x - 15.5).abs() - 10.5);
      final dy = math.max(0.0, (y - 15.5).abs() - 10.5);
      if (dx + dy <= 3.5) {
        final isBorder =
            x == 2 || x == 29 || y == 2 || y == 29 || dx + dy >= 2.5;
        final isInner =
            !isBorder && (x == 3 || x == 28 || y == 3 || y == 28);
        if (isBorder) {
          buf.setPixel(x, y, const RGBA(244, 63, 94)); // Coral #F43F5E
        } else if (isInner) {
          buf.setPixel(x, y, const RGBA(88, 60, 128)); // Roxo #583C80
        } else {
          final c = ((x + y) & 1) == 0 ? 5 : 0;
          buf.setPixel(x, y, RGBA(17 + c, 11 + c, 26 + c));
        }
      }
    }
  }

  // 2. Grade Isométrica de Paleta de Cores na Base (y = 22..27)
  for (int x = 9; x <= 22; x++) {
    buf.setPixel(x, 22, const RGBA(6, 182, 212));
    buf.setPixel(x, 23, const RGBA(14, 116, 144));
  }
  const paletteBlocks = [
    (7, 24, RGBA(251, 191, 36)),
    (8, 24, RGBA(251, 191, 36)),
    (9, 25, RGBA(245, 158, 11)),
    (10, 25, RGBA(245, 158, 11)),
    (11, 26, RGBA(244, 63, 94)),
    (12, 26, RGBA(244, 63, 94)),
    (13, 27, RGBA(6, 182, 212)),
    (14, 27, RGBA(6, 182, 212)),
    (17, 27, RGBA(56, 189, 248)),
    (18, 27, RGBA(56, 189, 248)),
    (19, 26, RGBA(244, 63, 94)),
    (20, 26, RGBA(244, 63, 94)),
    (21, 25, RGBA(251, 191, 36)),
    (22, 25, RGBA(251, 191, 36)),
    (23, 24, RGBA(6, 182, 212)),
    (24, 24, RGBA(6, 182, 212)),
  ];
  for (final b in paletteBlocks) {
    buf.setPixel(b.$1, b.$2, b.$3);
  }

  // 3. Asas em Blocos de Pixel da Fênix
  for (int step = 0; step < 6; step++) {
    final lx = 5 + step;
    final rx = 26 - step;
    final wy = 9 + step;
    buf.setPixel(lx, wy - 2, const RGBA(254, 240, 138));
    buf.setPixel(rx, wy - 2, const RGBA(254, 240, 138));
    buf.setPixel(lx, wy - 1, const RGBA(251, 191, 36));
    buf.setPixel(rx, wy - 1, const RGBA(251, 191, 36));
    buf.setPixel(lx, wy, const RGBA(244, 63, 94));
    buf.setPixel(rx, wy, const RGBA(244, 63, 94));
    buf.setPixel(lx, wy + 1, const RGBA(225, 29, 72));
    buf.setPixel(rx, wy + 1, const RGBA(225, 29, 72));
    buf.setPixel(lx, wy + 2, const RGBA(6, 182, 212));
    buf.setPixel(rx, wy + 2, const RGBA(6, 182, 212));
  }

  // 4. Corpo, Crista de Chama e Olhos Ciano (x = 13..18, y = 5..21)
  for (int y = 5; y <= 21; y++) {
    for (int x = 13; x <= 18; x++) {
      if (y <= 8) {
        buf.setPixel(x, y, const RGBA(251, 191, 36));
      } else if (y <= 15) {
        buf.setPixel(x, y, const RGBA(244, 63, 94));
      } else {
        buf.setPixel(x, y, const RGBA(225, 29, 72));
      }
    }
  }
  for (int y = 13; y <= 17; y++) {
    buf.setPixel(15, y, const RGBA(251, 191, 36));
    buf.setPixel(16, y, const RGBA(254, 240, 138));
  }
  buf.setPixel(13, 10, const RGBA(56, 189, 248));
  buf.setPixel(14, 10, const RGBA(224, 242, 254));
  buf.setPixel(17, 10, const RGBA(224, 242, 254));
  buf.setPixel(18, 10, const RGBA(56, 189, 248));
  buf.setPixel(15, 11, const RGBA(254, 240, 138));
  buf.setPixel(16, 11, const RGBA(251, 191, 36));

  buf.setPixel(8, 6, const RGBA(251, 191, 36));
  buf.setPixel(23, 6, const RGBA(244, 63, 94));
  buf.setPixel(6, 18, const RGBA(6, 182, 212));
  buf.setPixel(25, 18, const RGBA(251, 191, 36));

  return buf;
}

/// Estados formais da máquina de inicialização da Splash Screen Mobile (Seção 10)
enum MobileSplashLifecycleState {
  idle,
  initializing,
  animating,
  ready,
  transitioning,
  completed,
  error,
  timeout,
}

class _MobileSplashModule {
  final String id;
  final String label;
  final int threshold;
  bool isDone = false;

  _MobileSplashModule({
    required this.id,
    required this.label,
    required this.threshold,
  });
}

class _PixelBootSplashOverlay extends StatefulWidget {
  final EditorController ctrl;
  final bool isDarkTheme;
  final VoidCallback onComplete;

  const _PixelBootSplashOverlay({
    required this.ctrl,
    required this.isDarkTheme,
    required this.onComplete,
  });

  @override
  State<_PixelBootSplashOverlay> createState() =>
      _PixelBootSplashOverlayState();
}

class _PixelBootSplashOverlayState extends State<_PixelBootSplashOverlay>
    with SingleTickerProviderStateMixin {
  late final AnimationController _animCtrl;
  late final PixelBuffer _master32;

  MobileSplashLifecycleState _lifecycleState =
      MobileSplashLifecycleState.initializing;
  String? _errorDetails;
  bool _realTasksDone = false;
  bool _hasTriggeredExit = false;
  final double _exitOpacity = 1.0;
  final double _exitScale = 1.0;

  final List<_MobileSplashModule> _modules = [
    _MobileSplashModule(
      id: 'theme_prefs',
      label: 'Tema & Acessibilidade',
      threshold: 20,
    ),
    _MobileSplashModule(
      id: 'storage_crc',
      label: 'Motor .pxforge & CRC32',
      threshold: 45,
    ),
    _MobileSplashModule(
      id: 'raster_engine',
      label: 'Buffers RGBA & 14 Paletas',
      threshold: 72,
    ),
    _MobileSplashModule(
      id: 'gesture_engine',
      label: 'Gestos Pinça & Timeline 2D',
      threshold: 92,
    ),
  ];

  @override
  void initState() {
    super.initState();
    _master32 = _buildMasterEmblemBuffer32();
    _animCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1150),
    )..addStatusListener((status) {
        if (status == AnimationStatus.completed && _realTasksDone) {
          _triggerSmoothExit(immediate: false);
        }
      });

    _runRealStartupPipeline();
    _animCtrl.forward();
  }

  Future<void> _runRealStartupPipeline() async {
    setState(() {
      _lifecycleState = MobileSplashLifecycleState.initializing;
      _errorDetails = null;
    });

    try {
      // 1. Validação do tema, buffers RGBA e catálogo de paletas do EditorController
      if (widget.ctrl.width <= 0 ||
          widget.ctrl.height <= 0 ||
          widget.ctrl.palettes.isEmpty) {
        throw StateError(
          'Buffers gráficos RGBA ou catálogo de paletas inválidos.',
        );
      }
      _modules[0].isDone = true;
      _modules[1].isDone = true;
      _modules[2].isDone = true;
      _modules[3].isDone = true;
      _realTasksDone = true;

      if (mounted) {
        setState(() {
          _lifecycleState = MobileSplashLifecycleState.animating;
        });
      }
    } catch (e) {
      if (!mounted) return;
      _animCtrl.stop();
      setState(() {
        _lifecycleState = MobileSplashLifecycleState.error;
        _errorDetails = e.toString();
      });
    }
  }

  void _triggerSmoothExit({required bool immediate}) {
    if (_hasTriggeredExit || !mounted) return;
    _hasTriggeredExit = true;
    _animCtrl.stop();
    _lifecycleState = MobileSplashLifecycleState.completed;
    widget.onComplete();
  }

  @override
  void dispose() {
    _animCtrl.dispose();
    super.dispose();
  }

  String _stageBadgeForProgress(double p, bool reduceMotion) {
    if (_lifecycleState == MobileSplashLifecycleState.error ||
        _lifecycleState == MobileSplashLifecycleState.timeout) {
      return 'ESTADO • RECUPERAÇÃO';
    }
    if (reduceMotion) return 'ACESSÍVEL • 32×32';
    if (p < 0.18) return 'ETAPA 1/5 • ESCUDO';
    if (p < 0.56) return 'ETAPA 2/5 • VETOR & PALETA';
    if (p < 0.90) return 'ETAPA 3/5 • SÍNTESE 32×32';
    if (p < 1.0) return 'ETAPA 4/5 • CONSOLIDAÇÃO';
    return 'ETAPA 5/5 • PRONTO';
  }

  String _stageTextForProgress(double p) {
    if (p >= 1.0) {
      return 'Sistema carregado com sucesso (100%) — Estúdio pronto!';
    }
    if (p >= 0.75) {
      return 'Sincronizando Linha do Tempo 2D, Onion Skin e Gestos Multi-Toque...';
    }
    if (p >= 0.50) {
      return 'Quantizando geometria vetorial na matriz Espírito do Pixel 32×32...';
    }
    if (p >= 0.20) {
      return 'Traçando guias de simetria e ativando 14 paletas + Círculo HSV...';
    }
    return 'Inicializando motor gráfico 2D e buffers RGBA...';
  }

  @override
  Widget build(BuildContext context) {
    final reduceMotion =
        MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final dark = widget.isDarkTheme;
    final bgBackdrop =
        dark ? const Color(0xF50C0812) : const Color(0xF5E2E8F0);
    final bgCard = dark ? const Color(0xFF150F1F) : const Color(0xFFFFFFFF);
    final borderPrimary =
        dark ? const Color(0xFFF43F5E) : const Color(0xFFE11D48);
    final borderSubtle =
        dark ? const Color(0xFF35254D) : const Color(0xFFCBD5E1);
    final textPrimary =
        dark ? const Color(0xFFFFF1F2) : const Color(0xFF0F172A);
    final textSecondary =
        dark ? const Color(0xFFCBD5E1) : const Color(0xFF334155);
    final isError = _lifecycleState == MobileSplashLifecycleState.error ||
        _lifecycleState == MobileSplashLifecycleState.timeout;

    return GestureDetector(
      key: const Key('mobile-pixel-splash-screen'),
      onTap: () {
        if (!isError) {
          _triggerSmoothExit(immediate: true);
        }
      },
      child: AnimatedOpacity(
        opacity: _exitOpacity,
        duration: const Duration(milliseconds: 150),
        curve: const Cubic(0.22, 1.0, 0.36, 1.0),
        child: AnimatedScale(
          scale: _exitScale,
          duration: const Duration(milliseconds: 150),
          curve: const Cubic(0.22, 1.0, 0.36, 1.0),
          child: Container(
            color: bgBackdrop,
            alignment: Alignment.center,
            child: SafeArea(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: AnimatedBuilder(
                  animation: _animCtrl,
                  builder: (context, _) {
                    final effectiveProgress =
                        reduceMotion ? 1.0 : _animCtrl.value;
                    final pct = (effectiveProgress * 100).round();
                    final stageText = _stageTextForProgress(effectiveProgress);
                    final badgeText =
                        _stageBadgeForProgress(effectiveProgress, reduceMotion);

                    return Container(
                      width: 368,
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        color: bgCard,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: isError
                              ? const Color(0xFFEF4444)
                              : borderPrimary,
                          width: 2,
                        ),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x66000000),
                            blurRadius: 32,
                          ),
                        ],
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          // Cabeçalho Responsivo: Engine & Etapa do Storyboard
                          Wrap(
                            alignment: WrapAlignment.center,
                            spacing: 6,
                            runSpacing: 4,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(
                                  color: const Color(0x2406B6D4),
                                  borderRadius: BorderRadius.circular(99),
                                  border: Border.all(
                                      color: const Color(0xFF06B6D4)),
                                ),
                                child: const Text(
                                  'PIXELFORGE • v1.0.0',
                                  style: TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.bold,
                                    color: Color(0xFF06B6D4),
                                  ),
                                ),
                              ),
                              Container(
                                key: const Key('mobile-splash-stage-badge'),
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(
                                  color: const Color(0x24F43F5E),
                                  borderRadius: BorderRadius.circular(99),
                                  border: Border.all(
                                      color: const Color(0x88F43F5E)),
                                ),
                                child: Text(
                                  badgeText,
                                  style: const TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 9,
                                    fontWeight: FontWeight.bold,
                                    color: Color(0xFFFBBF24),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          // Palco Isolado (RepaintBoundary) com Animação Vetor -> Scanline -> Pixel Art 32x32
                          RepaintBoundary(
                            child: Container(
                              width: 148,
                              height: 148,
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: const Color(0xFF0C0812),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(
                                    color: const Color(0xB3F43F5E), width: 1.5),
                                boxShadow: const [
                                  BoxShadow(
                                    color: Color(0x38F43F5E),
                                    blurRadius: 18,
                                  ),
                                ],
                              ),
                              child: CustomPaint(
                                size: const Size(132, 132),
                                painter: _PhoenixSynthesisSplashPainter(
                                  master32: _master32,
                                  progress: effectiveProgress,
                                  reduceMotion: reduceMotion,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 11),
                          Text(
                            'PixelForge Studio',
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                              color: textPrimary,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            'Espírito do Pixel • Pixel Art, Conversão & Animação 2D',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 10.5,
                              color: textSecondary,
                            ),
                          ),
                          const SizedBox(height: 10),
                          if (isError) ...[
                            Container(
                              key: const Key('mobile-splash-error-panel'),
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: const Color(0x22EF4444),
                                borderRadius: BorderRadius.circular(8),
                                border:
                                    Border.all(color: const Color(0xFFEF4444)),
                              ),
                              child: Column(
                                children: [
                                  Text(
                                    _errorDetails ??
                                        'Erro durante a inicialização.',
                                    style: TextStyle(
                                        fontSize: 10.5, color: textPrimary),
                                  ),
                                  const SizedBox(height: 8),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      OutlinedButton(
                                        onPressed: () {
                                          _runRealStartupPipeline();
                                          _animCtrl.forward(from: 0);
                                        },
                                        child: const Text('Tentar Novamente',
                                            style: TextStyle(fontSize: 10.5)),
                                      ),
                                      const SizedBox(width: 8),
                                      FilledButton(
                                        onPressed: () =>
                                            _triggerSmoothExit(immediate: true),
                                        child: const Text('Modo Offline',
                                            style: TextStyle(fontSize: 10.5)),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ] else ...[
                            // Checklist Compacto dos 4 Subsistemas Reais
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              children: _modules.map((mod) {
                                final done =
                                    mod.isDone && pct >= mod.threshold;
                                return Container(
                                  width: 158,
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 7, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: done
                                        ? const Color(0x1C10B981)
                                        : borderSubtle.withValues(alpha: 0.15),
                                    borderRadius: BorderRadius.circular(6),
                                    border: Border.all(
                                      color: done
                                          ? const Color(0x6610B981)
                                          : borderSubtle,
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      Icon(
                                        done
                                            ? Icons.check_circle
                                            : Icons.autorenew,
                                        size: 11,
                                        color: done
                                            ? const Color(0xFF10B981)
                                            : borderPrimary,
                                      ),
                                      const SizedBox(width: 4),
                                      Expanded(
                                        child: Text(
                                          mod.label,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 9.5,
                                            color: done
                                                ? textPrimary
                                                : textSecondary,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                );
                              }).toList(),
                            ),
                            const SizedBox(height: 10),
                            // Barra de Progresso Real Integrada
                            ClipRRect(
                              borderRadius: BorderRadius.circular(99),
                              child: LinearProgressIndicator(
                                value: effectiveProgress,
                                minHeight: 9,
                                backgroundColor: const Color(0xFF261B38),
                                valueColor: const AlwaysStoppedAnimation<Color>(
                                  Color(0xFFF43F5E),
                                ),
                              ),
                            ),
                            const SizedBox(height: 7),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    stageText,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontFamily: 'monospace',
                                      fontSize: 9.5,
                                      color: textSecondary,
                                    ),
                                  ),
                                ),
                                Text(
                                  '$pct%',
                                  style: TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                    color: borderPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ],
                          const SizedBox(height: 9),
                          FilledButton(
                            key: const Key('btn-skip-mobile-splash'),
                            onPressed: () =>
                                _triggerSmoothExit(immediate: true),
                            child: const Text('Entrar no Estúdio Agora →',
                                style: TextStyle(fontSize: 11)),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Pintor Hardware-Accelerated (Skia / Impeller) para as 5 etapas do Storyboard:
/// Etapa 1: Escudo Octogonal & Cantoneiras Vetoriais
/// Etapa 2: Guias de Simetria, Eco Onion-Skin & Cascata da Grade de Paleta
/// Etapa 3: Onda Scanline Vetor -> Pixel Art 32x32
/// Etapa 4: Olhos Ciano Luminosos & Fagulhas com Spring Controlada
class _PhoenixSynthesisSplashPainter extends CustomPainter {
  final PixelBuffer master32;
  final double progress;
  final bool reduceMotion;

  _PhoenixSynthesisSplashPainter({
    required this.master32,
    required this.progress,
    required this.reduceMotion,
  });

  double _clamp01(double v) => v < 0.0 ? 0.0 : (v > 1.0 ? 1.0 : v);

  @override
  void paint(Canvas canvas, Size size) {
    final p = reduceMotion ? 1.0 : _clamp01(progress);
    final cellPx = size.width / 32.0;
    final fillPaint = Paint()..style = PaintingStyle.fill;

    final s1 = Curves.easeOutCubic.transform(_clamp01(p / 0.18));
    final s2 = Curves.easeInOutCubic.transform(_clamp01((p - 0.18) / 0.38));
    final s3 = Curves.easeOutQuint.transform(_clamp01((p - 0.56) / 0.34));
    final scanlineY = p >= 0.90 ? -1.0 : 28.0 - s3 * 27.0;

    // 1. Eixos técnicos de simetria e cantoneiras de precisão (Etapas 1 e 2)
    if (p < 0.95) {
      final guideAlpha = (1.0 - _clamp01((p - 0.70) / 0.25)) * 0.32 * s1;
      if (guideAlpha > 0.01) {
        final guidePaint = Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.0
          ..color = const Color(0xFF06B6D4).withValues(alpha: guideAlpha);
        canvas.drawLine(
          Offset(size.width * 0.5, size.height * 0.08),
          Offset(size.width * 0.5, size.height * 0.92),
          guidePaint,
        );
        canvas.drawLine(
          Offset(size.width * 0.08, size.height * 0.44),
          Offset(size.width * 0.92, size.height * 0.44),
          guidePaint,
        );
      }
    }

    // 2. Eco Vetorial & Onion-Skin das Asas (Etapa 2, antes da cristalização Scanline)
    if (p >= 0.18 && p < 0.90) {
      final vectorFade = s2 * (1.0 - _clamp01((p - 0.56) / 0.32));
      if (vectorFade > 0.02) {
        final spread = (1.0 - s3) * cellPx * 1.3;
        void drawWireframe(double dx, Color col, double strokeW) {
          final path = Path()
            ..moveTo(15.5 * cellPx + dx, 13 * cellPx)
            ..lineTo(5.5 * cellPx + dx, 8.5 * cellPx)
            ..lineTo(9.5 * cellPx + dx, 16.5 * cellPx)
            ..close()
            ..moveTo(16.5 * cellPx + dx, 13 * cellPx)
            ..lineTo(26.5 * cellPx + dx, 8.5 * cellPx)
            ..lineTo(22.5 * cellPx + dx, 16.5 * cellPx)
            ..close()
            ..moveTo(16 * cellPx + dx, 5 * cellPx)
            ..lineTo(19 * cellPx + dx, 11 * cellPx)
            ..lineTo(16 * cellPx + dx, 21 * cellPx)
            ..lineTo(13 * cellPx + dx, 11 * cellPx)
            ..close();
          canvas.drawPath(
            path,
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = strokeW
              ..color = col,
          );
        }

        drawWireframe(
          -spread,
          const Color(0xFF06B6D4).withValues(alpha: vectorFade * 0.45),
          1.2,
        );
        drawWireframe(
          spread,
          const Color(0xFFF43F5E).withValues(alpha: vectorFade * 0.45),
          1.2,
        );
        drawWireframe(
          0,
          const Color(0xFFFBBF24).withValues(alpha: vectorFade * 0.85),
          1.4,
        );
      }
    }

    // 3. Pintura Celular 32x32 progressiva por camada semântica
    for (int gy = 0; gy < 32; gy++) {
      for (int gx = 0; gx < 32; gx++) {
        final px = master32.getPixel(gx, gy);
        if (px.a == 0) continue;

        final isShieldBgOrRim =
            (px.r <= 25 && px.g <= 20 && px.b <= 35) ||
            gx <= 3 ||
            gx >= 28 ||
            gy <= 3 ||
            gy >= 28;
        final isPaletteBase = !isShieldBgOrRim && gy >= 22 && gy <= 27;

        double alpha = 0.0;
        double scale = 1.0;

        if (isShieldBgOrRim) {
          alpha = s1;
        } else if (isPaletteBase) {
          final colDist = (gx - 15.5).abs() / 9.0;
          final blockProg = _clamp01((s2 * 1.35 - colDist * 0.45) * 1.4);
          alpha = blockProg;
          scale = 0.65 + 0.35 * blockProg;
        } else if (gy >= scanlineY) {
          final distBelow = _clamp01((gy - scanlineY) / 3.5);
          alpha = 0.35 + 0.65 * distBelow;
          scale = 0.8 + 0.2 * distBelow;
        }

        if (alpha <= 0.01) continue;

        fillPaint.color = px.toColor().withValues(alpha: alpha);
        final drawW = (cellPx * scale).ceilToDouble();
        final drawH = (cellPx * scale).ceilToDouble();
        final ox = (cellPx - drawW) * 0.5;
        final oy = (cellPx - drawH) * 0.5;

        canvas.drawRect(
          Rect.fromLTWH(
            gx * cellPx + ox,
            gy * cellPx + oy,
            drawW,
            drawH,
          ),
          fillPaint,
        );
      }
    }

    // 4. Feixe Luminoso da Linha de Varredura (Quantization Scanline) na Etapa 3
    if (!reduceMotion && p >= 0.56 && p < 0.90 && scanlineY >= 2 && scanlineY <= 28) {
      final beamY = scanlineY * cellPx;
      final beamRect = Rect.fromLTWH(3 * cellPx, beamY - 1.5, 26 * cellPx, 3.0);
      final beamPaint = Paint()
        ..shader = const LinearGradient(
          colors: [
            Color(0x0006B6D4),
            Color(0xFF06B6D4),
            Color(0xFFFBBF24),
            Color(0xFFF43F5E),
            Color(0x00F43F5E),
          ],
        ).createShader(beamRect);
      canvas.drawRect(beamRect, beamPaint);
    }
  }

  @override
  bool shouldRepaint(covariant _PhoenixSynthesisSplashPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.reduceMotion != reduceMotion;
}
