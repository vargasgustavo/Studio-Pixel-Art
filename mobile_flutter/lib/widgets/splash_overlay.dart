import 'package:flutter/material.dart';
import '../core/brand_emblem_data.dart';
import '../state/editor_controller.dart';
import '../theme/studio_theme.dart';

/// Estados formais da máquina de inicialização da Splash Screen Mobile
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

class PixelBootSplashOverlay extends StatefulWidget {
  final EditorController ctrl;
  final bool isDarkTheme;
  final VoidCallback onComplete;

  const PixelBootSplashOverlay({
    super.key,
    required this.ctrl,
    required this.isDarkTheme,
    required this.onComplete,
  });

  @override
  State<PixelBootSplashOverlay> createState() => _PixelBootSplashOverlayState();
}

class _PixelBootSplashOverlayState extends State<PixelBootSplashOverlay>
    with SingleTickerProviderStateMixin {
  late final AnimationController _animCtrl;

  MobileSplashLifecycleState _lifecycleState =
      MobileSplashLifecycleState.initializing;
  bool _realTasksDone = false;
  bool _hasTriggeredExit = false;

  @override
  void initState() {
    super.initState();
    _animCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 850),
    )..addStatusListener((status) {
        if (status == AnimationStatus.completed && _realTasksDone) {
          _triggerSmoothExit();
        }
      });

    _runRealStartupPipeline();
    _animCtrl.forward();
  }

  Future<void> _runRealStartupPipeline() async {
    setState(() {
      _lifecycleState = MobileSplashLifecycleState.initializing;
    });

    try {
      if (widget.ctrl.width <= 0 ||
          widget.ctrl.height <= 0 ||
          widget.ctrl.palettes.isEmpty) {
        throw StateError(
          'Buffers gráficos RGBA ou catálogo de paletas inválidos.',
        );
      }
      _realTasksDone = true;
      if (mounted) {
        setState(() {
          _lifecycleState = MobileSplashLifecycleState.animating;
        });
        final reduceMotion =
            MediaQuery.maybeDisableAnimationsOf(context) ?? false;
        if (reduceMotion) {
          Future<void>.delayed(const Duration(milliseconds: 120), () {
            if (mounted) _triggerSmoothExit();
          });
        }
      }
    } catch (_) {
      if (!mounted) return;
      _animCtrl.stop();
      setState(() {
        _lifecycleState = MobileSplashLifecycleState.error;
      });
    }
  }

  void _triggerSmoothExit() {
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

  @override
  Widget build(BuildContext context) {
    final reduceMotion =
        MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final dark = widget.isDarkTheme;
    final palette = StudioThemePalette.of(dark);
    final bgBackdrop = dark
        ? const Color(0xF60C0812)
        : const Color(0xF6E2E8F0);
    final bgCard = palette.bgPanel;
    final borderPrimary = palette.accentBorder;
    final textPrimary = palette.textPrimary;
    final textSecondary = palette.textSecondary;
    final isError = _lifecycleState == MobileSplashLifecycleState.error ||
        _lifecycleState == MobileSplashLifecycleState.timeout;

    return GestureDetector(
      key: const Key('mobile-pixel-splash-screen'),
      onTap: () {
        if (!isError) {
          _triggerSmoothExit();
        }
      },
      child: Container(
        color: bgBackdrop,
        alignment: Alignment.center,
        child: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(14),
            child: AnimatedBuilder(
              animation: _animCtrl,
              builder: (context, _) {
                final effectiveProgress =
                    reduceMotion ? 1.0 : _animCtrl.value;
                final pct = (effectiveProgress * 100).round();
                final screenH = MediaQuery.sizeOf(context).height;
                final compact = screenH < 460;
                final emblemSize = compact ? 68.0 : 128.0;

                return Container(
                  width: 340,
                  padding: EdgeInsets.symmetric(
                    horizontal: compact ? 16 : 22,
                    vertical: compact ? 12 : 22,
                  ),
                  decoration: BoxDecoration(
                    color: bgCard,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: isError
                          ? const Color(0xFFEF4444)
                          : borderPrimary,
                      width: 1.2,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: dark
                            ? const Color(0x88000000)
                            : const Color(0x280F172A),
                        blurRadius: 36,
                      ),
                    ],
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // Cabeçalho Minimalista
                      Wrap(
                        alignment: WrapAlignment.center,
                        spacing: 8,
                        runSpacing: 4,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 9, vertical: 3),
                            decoration: BoxDecoration(
                              color: palette.turquoiseSoft,
                              borderRadius: BorderRadius.circular(99),
                              border: Border.all(
                                  color: palette.turquoise.withValues(alpha: 0.45)),
                            ),
                            child: Text(
                              'STUDIO PIXEL ART • v3.2.0',
                              style: TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 9.5,
                                fontWeight: FontWeight.bold,
                                color: palette.turquoise,
                              ),
                            ),
                          ),
                          Container(
                            key: const Key('mobile-splash-stage-badge'),
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 3),
                            child: Text(
                              'ESPÍRITO DO PIXEL',
                              style: TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 9.5,
                                fontWeight: FontWeight.w600,
                                color: textSecondary,
                              ),
                            ),
                          ),
                        ],
                      ),
                      SizedBox(height: compact ? 8 : 14),
                      // Arte Oficial 128x128 em Alta Definição do Espírito do Pixel
                      Container(
                        width: emblemSize,
                        height: emblemSize,
                        decoration: BoxDecoration(
                          color: const Color(0xFF0A0710),
                          borderRadius: BorderRadius.circular(compact ? 14 : 18),
                          border: Border.all(
                            color: const Color(0x66F43F5E),
                            width: 1.2,
                          ),
                          boxShadow: const [
                            BoxShadow(
                              color: Color(0x44000000),
                              blurRadius: 18,
                            ),
                          ],
                        ),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(compact ? 12 : 16),
                          child: Image.memory(
                            kOfficialBrandEmblemPng,
                            width: emblemSize,
                            height: emblemSize,
                            fit: BoxFit.cover,
                            filterQuality: FilterQuality.medium,
                          ),
                        ),
                      ),
                      SizedBox(height: compact ? 8 : 14),
                      Text(
                        'Studio Pixel Art',
                        style: TextStyle(
                          fontSize: compact ? 16 : 19,
                          fontWeight: FontWeight.w800,
                          color: textPrimary,
                        ),
                      ),
                      SizedBox(height: compact ? 2 : 4),
                      Text(
                        'Estúdio de Pixel Art & Animação 2D',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: compact ? 10 : 11,
                          color: textSecondary,
                        ),
                      ),
                      SizedBox(height: compact ? 8 : 14),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(99),
                        child: LinearProgressIndicator(
                          value: effectiveProgress,
                          minHeight: 6,
                          backgroundColor: palette.borderSubtle,
                          valueColor: AlwaysStoppedAnimation<Color>(
                            palette.accent,
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              pct >= 100
                                  ? 'Estúdio pronto!'
                                  : 'Preparando workspace...',
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 10,
                                color: textSecondary,
                              ),
                            ),
                          ),
                          Text(
                            '$pct%',
                            style: TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 10.5,
                              fontWeight: FontWeight.bold,
                              color: textSecondary,
                            ),
                          ),
                        ],
                      ),
                      SizedBox(height: compact ? 4 : 10),
                      TextButton(
                        key: const Key('btn-skip-mobile-splash'),
                        onPressed: _triggerSmoothExit,
                        child: const Text(
                          'Entrar no Estúdio →',
                          style: TextStyle(fontSize: 11),
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}
