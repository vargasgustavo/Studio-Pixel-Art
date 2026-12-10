import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'core/android_file_bridge.dart';
import 'core/app_i18n.dart';
import 'core/assistants_engine.dart';
import 'core/brand_emblem_data.dart';
import 'core/pixel_buffer.dart';
import 'core/png_spritesheet_exporter.dart';
import 'core/pro_tools.dart';
import 'core/reference_auto_draw.dart';
import 'core/sprite_document.dart';
import 'core/studio_v33_engines.dart';
import 'core/studio_v35_engines.dart';
import 'core/studio_v36_engines.dart';
import 'state/editor_controller.dart';
import 'theme/studio_theme.dart';
import 'widgets/canvas_painters.dart';
import 'widgets/mobile_gesture_playground.dart';
import 'widgets/splash_overlay.dart';

export 'widgets/splash_overlay.dart' show MobileSplashLifecycleState;

part 'widgets/top_and_tool_bar.dart';
part 'widgets/canvas_stage.dart';
part 'widgets/timeline_strip.dart';
part 'widgets/bottom_inspector.dart';
part 'widgets/mobile_dialogs.dart';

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
    final palette = StudioThemePalette.of(dark);

    final themeData = ThemeData(
      brightness: dark ? Brightness.dark : Brightness.light,
      scaffoldBackgroundColor: palette.bgApp,
      colorScheme: ColorScheme.fromSeed(
        seedColor: palette.accent,
        brightness: dark ? Brightness.dark : Brightness.light,
        primary: palette.accent,
        secondary: palette.turquoise,
        surface: palette.bgPanel,
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: palette.bgPanel,
        surfaceTintColor: Colors.transparent,
        titleTextStyle: TextStyle(
          color: palette.textPrimary,
          fontSize: 15,
          fontWeight: FontWeight.bold,
        ),
        contentTextStyle: TextStyle(
          color: palette.textPrimary,
          fontSize: 12,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: palette.border),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: palette.bgElevated,
        selectedColor: palette.accentSoft,
        side: BorderSide(color: palette.border),
        labelStyle: TextStyle(
          color: palette.textPrimary,
          fontSize: 11,
        ),
        secondaryLabelStyle: TextStyle(
          color: palette.accent,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
        checkmarkColor: palette.accent,
      ),
      useMaterial3: true,
    );

    return MaterialApp(
      title: 'Studio Pixel Art',
      debugShowCheckedModeBanner: false,
      themeMode: dark ? ThemeMode.dark : ThemeMode.light,
      theme: themeData,
      darkTheme: themeData,
      home: PixelForgeMobileHome(
        ctrl: _ctrl,
        palette: palette,
      ),
    );
  }
}

class PixelForgeMobileHome extends StatefulWidget {
  final EditorController ctrl;
  final StudioThemePalette palette;

  const PixelForgeMobileHome({
    super.key,
    required this.ctrl,
    required this.palette,
  });

  @override
  State<PixelForgeMobileHome> createState() => _PixelForgeMobileHomeState();
}

class _PixelForgeMobileHomeState extends State<PixelForgeMobileHome>
    with WidgetsBindingObserver {
  int _bottomInspectorTab = 1; // 0: Camadas, 1: Cores (padrão), 2: Foto & IA
  SilhouetteCategory _selectedCategory = SilhouetteCategory.humanoid;
  LightDirection _selectedLight = LightDirection.topLeft;
  String _selectedAnimTemplate = 'walk';
  bool _isSplashOpen = true;
  bool _inspectorCollapsed = false;
  bool _timelineCollapsed = false;
  bool _mobileHintDismissed = false;
  math.Point<int>? _loupePixel;
  bool _loupeOnRight = true;
  MobileReplaceScope _replaceScope = MobileReplaceScope.document;

  final GlobalKey _stageAreaKey = GlobalKey();
  final GlobalKey _canvasPaintKey = GlobalKey();
  final Map<int, Offset> _activePointers = {};
  int _maxPointersInGesture = 0;
  DateTime? _gestureStartTime;
  double _maxPointerTravel = 0.0;
  double _pinchBaseZoom = 10.0;
  bool _isMultiTouchPinching = false;
  bool _didPinchZoomInGesture = false;

  late int _dismissedFeedbackRev;
  int _lastObservedFeedbackRev = 0;
  Timer? _toastAutoDismissTimer;

  // Caches GPU (ui.Image) — evita dezenas de milhares de drawRect por frame
  final PixelRasterSlot _compositedSlot = PixelRasterSlot();
  final PixelRasterSlot _onionSlot = PixelRasterSlot();
  final PixelRasterSlot _overlaySlot = PixelRasterSlot();
  final PixelRasterSlot _referenceSlot = PixelRasterSlot();
  final CheckerboardTileCache _checkerCache = CheckerboardTileCache();
  int _overlayRevision = 0;
  PixelBuffer? _lastOverlayRef;

  EditorController get c => widget.ctrl;
  StudioThemePalette get t => widget.palette;

  @override
  void initState() {
    super.initState();
    _dismissedFeedbackRev = c.feedbackRevision;
    _lastObservedFeedbackRev = c.feedbackRevision;
    c.addListener(_onControllerNotification);
    WidgetsBinding.instance.addObserver(this);
    unawaited(c.checkDiskRecovery());
  }

  void _onControllerNotification() {
    if (!mounted) return;
    if (c.feedbackRevision != _lastObservedFeedbackRev) {
      _lastObservedFeedbackRev = c.feedbackRevision;
      _scheduleToastAutoDismiss(c.feedbackRevision);
    }
  }

  void _scheduleToastAutoDismiss(int rev) {
    _toastAutoDismissTimer?.cancel();
    _toastAutoDismissTimer = Timer(const Duration(milliseconds: 2600), () {
      if (!mounted) return;
      if (c.feedbackRevision == rev && _dismissedFeedbackRev < rev) {
        setState(() {
          _dismissedFeedbackRev = rev;
        });
      }
    });
  }

  @override
  void dispose() {
    _toastAutoDismissTimer?.cancel();
    c.removeListener(_onControllerNotification);
    WidgetsBinding.instance.removeObserver(this);
    _compositedSlot.dispose();
    _onionSlot.dispose();
    _overlaySlot.dispose();
    _referenceSlot.dispose();
    _checkerCache.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive ||
        state == AppLifecycleState.paused ||
        state == AppLifecycleState.hidden) {
      _activePointers.clear();
      _isMultiTouchPinching = false;
      c.cancelPendingStroke();
      c.stopPlayback();
      if (c.canUndo) {
        unawaited(c.saveAutosaveToDisk());
      }
    }
  }

  void _refreshUi(VoidCallback fn) {
    if (mounted) {
      setState(fn);
    }
  }

  void _syncGpuCaches() {
    void onDecoded() {
      if (mounted) setState(() {});
    }

    _checkerCache.ensureLoaded(t.isDark, onDecoded);
    _compositedSlot.sync(c.compositedFrameBuffer, c.renderRevision, onDecoded);
    _onionSlot.sync(
      c.showOnionSkin ? c.onionSkinBuffer : null,
      c.renderRevision,
      onDecoded,
    );
    if (!identical(c.previewOverlayBuffer, _lastOverlayRef)) {
      _lastOverlayRef = c.previewOverlayBuffer;
      _overlayRevision++;
    }
    _overlaySlot.sync(c.previewOverlayBuffer, _overlayRevision, onDecoded);
    _referenceSlot.sync(
      c.hasReferenceImage ? c.activeReferenceBuffer : null,
      c.referenceRevision,
      onDecoded,
    );
  }

  @override
  Widget build(BuildContext context) {
    _syncGpuCaches();
    final overlayStyle = t.isDark
        ? SystemUiOverlayStyle.light.copyWith(
            statusBarColor: t.bgApp,
            systemNavigationBarColor: t.bgApp,
            systemNavigationBarIconBrightness: Brightness.light,
          )
        : SystemUiOverlayStyle.dark.copyWith(
            statusBarColor: t.bgApp,
            systemNavigationBarColor: t.bgApp,
            systemNavigationBarIconBrightness: Brightness.dark,
          );

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: overlayStyle,
      child: Focus(
        autofocus: true,
        onKeyEvent: (node, event) {
          if (event is! KeyDownEvent) return KeyEventResult.ignored;
          // Não intercepta teclas quando algum diálogo/TextField tem foco
          final primaryFocus = FocusManager.instance.primaryFocus;
          if (primaryFocus != null && primaryFocus != node) {
            return KeyEventResult.ignored;
          }
          final ctrlPressed = HardwareKeyboard.instance.isControlPressed ||
              HardwareKeyboard.instance.isMetaPressed;
          final altPressed = HardwareKeyboard.instance.isAltPressed;
          final shiftPressed = HardwareKeyboard.instance.isShiftPressed;
          final key = event.logicalKey;

          if (altPressed && !ctrlPressed) {
            if (key == LogicalKeyboardKey.keyP) {
              c.togglePixelPerfect();
              return KeyEventResult.handled;
            }
            if (key == LogicalKeyboardKey.keyM) {
              c.toggleTilemapMode();
              return KeyEventResult.handled;
            }
            if (key == LogicalKeyboardKey.keyI) {
              c.toggleIsometricGrid();
              return KeyEventResult.handled;
            }
            if (key == LogicalKeyboardKey.keyA && c.hasReferenceImage) {
              if (shiftPressed) {
                c.startAnimatedReferenceAutoDraw();
              } else {
                c.drawReferenceToCanvas();
              }
              return KeyEventResult.handled;
            }
          }

          if (ctrlPressed) {
            if (key == LogicalKeyboardKey.keyZ) {
              if (shiftPressed) {
                c.redo();
              } else {
                c.undo();
              }
              return KeyEventResult.handled;
            }
            if (key == LogicalKeyboardKey.keyY) {
              c.redo();
              return KeyEventResult.handled;
            }
            if (key == LogicalKeyboardKey.keyC && c.hasSelection) {
              c.copySelection();
              return KeyEventResult.handled;
            }
            if (key == LogicalKeyboardKey.keyX && c.hasSelection) {
              c.cutSelection();
              return KeyEventResult.handled;
            }
            if (key == LogicalKeyboardKey.keyV && c.hasSelectionClipboard) {
              c.pasteSelection();
              return KeyEventResult.handled;
            }
            if (key == LogicalKeyboardKey.keyD && c.hasSelection) {
              c.clearSelection();
              return KeyEventResult.handled;
            }
            if (key == LogicalKeyboardKey.keyI && shiftPressed) {
              c.invertSelection();
              return KeyEventResult.handled;
            }
            return KeyEventResult.ignored;
          }

          if (key == LogicalKeyboardKey.keyB || key == LogicalKeyboardKey.keyP) {
            c.setActiveTool(MobileToolId.pencil);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyE) {
            c.setActiveTool(MobileToolId.eraser);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyI) {
            c.setActiveTool(MobileToolId.eyedropper);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyG) {
            if (shiftPressed) {
              c.toggleGrid();
            } else {
              c.setActiveTool(MobileToolId.fill);
            }
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyD) {
            c.setActiveTool(MobileToolId.gradient);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyL) {
            c.setActiveTool(MobileToolId.line);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyC) {
            c.setActiveTool(MobileToolId.curve);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyU) {
            c.setActiveTool(MobileToolId.rectangle);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyO) {
            c.setActiveTool(MobileToolId.ellipse);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyY) {
            c.setActiveTool(MobileToolId.polygon);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyT) {
            c.setActiveTool(MobileToolId.text);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyM) {
            c.setActiveTool(MobileToolId.selectRect);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyQ) {
            c.setActiveTool(MobileToolId.lasso);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyW) {
            c.setActiveTool(MobileToolId.magicWand);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyV) {
            c.setActiveTool(MobileToolId.move);
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyX) {
            c.swapColors();
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.keyK) {
            c.toggleOnionSkin();
            return KeyEventResult.handled;
          }
          if (key == LogicalKeyboardKey.digit0) {
            c.resetViewport();
            return KeyEventResult.handled;
          }
          return KeyEventResult.ignored;
        },
        child: Scaffold(
          backgroundColor: t.bgApp,
          body: Stack(
            children: [
              SafeArea(
                child: Column(
                  children: [
                    if (!c.zenMode) _buildTopBar(context),
                    if (!c.zenMode) _buildModeAndToolBar(context),
                    Expanded(
                      child: _buildCanvasStage(context),
                    ),
                    if (!c.zenMode && !_timelineCollapsed)
                      _buildTimelineStrip(context),
                    if (!c.zenMode && !_inspectorCollapsed)
                      _buildBottomInspector(context),
                    if (!c.zenMode) _buildStatusBar(),
                  ],
                ),
              ),
              if (c.zenMode)
                Positioned(
                  top: 10,
                  right: 10,
                  child: SafeArea(
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        FilledButton.tonalIcon(
                          key: const Key('mobile-zen-undo-btn'),
                          onPressed: c.canUndo ? c.undo : null,
                          icon: const Icon(Icons.undo, size: 15),
                          label: Text(c.tr('Desfazer', 'Undo'),
                              style: const TextStyle(fontSize: 11)),
                        ),
                        const SizedBox(width: 6),
                        FilledButton.icon(
                          key: const Key('mobile-zen-exit-btn'),
                          onPressed: c.toggleZenMode,
                          icon: const Icon(Icons.fullscreen_exit, size: 15),
                          label: Text(c.tr('Sair Zen', 'Exit Zen'),
                              style: const TextStyle(fontSize: 11)),
                        ),
                      ],
                    ),
                  ),
                ),
              if (_isSplashOpen)
                PixelBootSplashOverlay(
                  ctrl: c,
                  isDarkTheme: c.isDarkTheme,
                  onComplete: () => _refreshUi(() => _isSplashOpen = false),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
