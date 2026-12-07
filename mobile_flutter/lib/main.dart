import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'core/android_file_bridge.dart';
import 'core/assistants_engine.dart';
import 'core/brand_emblem_data.dart';
import 'core/pixel_buffer.dart';
import 'core/png_spritesheet_exporter.dart';
import 'core/sprite_document.dart';
import 'state/editor_controller.dart';
import 'theme/studio_theme.dart';
import 'widgets/canvas_painters.dart';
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
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: palette.border),
        ),
      ),
      useMaterial3: true,
    );

    return MaterialApp(
      title: 'PixelForge Studio Mobile',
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
  int _bottomInspectorTab = 0; // 0: Camadas, 1: Paleta, 2: Assistentes
  SilhouetteCategory _selectedCategory = SilhouetteCategory.humanoid;
  LightDirection _selectedLight = LightDirection.topLeft;
  String _selectedAnimTemplate = 'walk';
  bool _isSplashOpen = true;
  bool _inspectorCollapsed = false;
  bool _timelineCollapsed = false;

  final GlobalKey _stageAreaKey = GlobalKey();
  final GlobalKey _canvasPaintKey = GlobalKey();
  final Map<int, Offset> _activePointers = {};
  int _maxPointersInGesture = 0;
  DateTime? _gestureStartTime;
  double _maxPointerTravel = 0.0;
  double _pinchBaseZoom = 10.0;
  bool _isMultiTouchPinching = false;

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
      child: Scaffold(
        backgroundColor: t.bgApp,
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
                  if (!_timelineCollapsed) _buildTimelineStrip(context),
                  if (!_inspectorCollapsed) _buildBottomInspector(context),
                  _buildStatusBar(),
                ],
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
    );
  }
}
