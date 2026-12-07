import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'core/assistants_engine.dart';
import 'core/brand_emblem_data.dart';
import 'core/pixel_buffer.dart';
import 'core/png_spritesheet_exporter.dart';
import 'state/editor_controller.dart';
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

class _PixelForgeMobileHomeState extends State<PixelForgeMobileHome>
    with WidgetsBindingObserver {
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
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(c.checkDiskRecovery());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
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
            PixelBootSplashOverlay(
              ctrl: c,
              isDarkTheme: c.isDarkTheme,
              onComplete: () => _refreshUi(() => _isSplashOpen = false),
            ),
        ],
      ),
    );
  }
}
