import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../theme/studio_theme.dart';

/// Arena tátil interativa dentro da Central de Ajuda Mobile onde o usuário
/// pratica os 5 gestos principais ao vivo com feedback visual e checklist de conclusão.
class MobileGesturePlayground extends StatefulWidget {
  final StudioThemePalette palette;

  const MobileGesturePlayground({
    super.key,
    required this.palette,
  });

  @override
  State<MobileGesturePlayground> createState() =>
      _MobileGesturePlaygroundState();
}

class _MobileGesturePlaygroundState extends State<MobileGesturePlayground> {
  final Map<int, Offset> _pointers = {};
  int _maxPointers = 0;
  double _maxTravel = 0.0;
  DateTime? _startTime;
  bool _didScaleOrPan = false;
  double _baseScale = 1.0;

  double _previewScale = 1.0;
  Offset _previewOffset = Offset.zero;
  Color _sampledColor = const Color(0xFFF43F5E);
  String _sampledHex = '#F43F5E';
  String _liveFeedback =
      'Experimente pinça (2 dedos), toque rápido (2/3 dedos), segurar 1 dedo ou toque duplo!';

  bool _donePinch = false;
  bool _doneTwoFingerUndo = false;
  bool _doneThreeFingerRedo = false;
  bool _doneEyedropper = false;
  bool _doneDoubleTapReset = false;

  static const _trainingColors = <(String hex, Color col)>[
    ('#F43F5E', Color(0xFFF43F5E)),
    ('#06B6D4', Color(0xFF06B6D4)),
    ('#FBBF24', Color(0xFFFBBF24)),
    ('#10B981', Color(0xFF10B981)),
  ];

  int get _completedCount =>
      (_donePinch ? 1 : 0) +
      (_doneTwoFingerUndo ? 1 : 0) +
      (_doneThreeFingerRedo ? 1 : 0) +
      (_doneEyedropper ? 1 : 0) +
      (_doneDoubleTapReset ? 1 : 0);

  void _sampleFromOffset(Offset localPos, Size boxSize) {
    final cx = localPos.dx < boxSize.width / 2 ? 0 : 1;
    final cy = localPos.dy < boxSize.height / 2 ? 0 : 1;
    final idx = (cy * 2 + cx).clamp(0, _trainingColors.length - 1);
    final chosen = _trainingColors[idx];
    setState(() {
      _sampledHex = chosen.$1;
      _sampledColor = chosen.$2;
      _doneEyedropper = true;
      _liveFeedback = 'Conta-gotas ao vivo capturou ${chosen.$1}!';
    });
  }

  void _resetPlayground() {
    setState(() {
      _previewScale = 1.0;
      _previewOffset = Offset.zero;
      _donePinch = false;
      _doneTwoFingerUndo = false;
      _doneThreeFingerRedo = false;
      _doneEyedropper = false;
      _doneDoubleTapReset = false;
      _liveFeedback = 'Treino reiniciado — teste os 5 gestos na arena abaixo!';
    });
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.palette;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Cabeçalho de Progresso
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
          decoration: BoxDecoration(
            color: t.bgElevated,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: t.accentBorder),
          ),
          child: Row(
            children: [
              Icon(Icons.touch_app_rounded, size: 16, color: t.accent),
              const SizedBox(width: 7),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Laboratório Interativo de Gestos ($_completedCount/5)',
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                        color: t.textPrimary,
                      ),
                    ),
                    Text(
                      _liveFeedback,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 10,
                        color: t.turquoise,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
              TextButton(
                key: const Key('btn-reset-gesture-playground'),
                onPressed: _resetPlayground,
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  minimumSize: const Size(0, 28),
                ),
                child: const Text('Reiniciar', style: TextStyle(fontSize: 10)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),

        // Arena Tátil Real
        LayoutBuilder(
          builder: (context, constraints) {
            final arenaSize = Size(constraints.maxWidth, 148);
            return ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Container(
                width: arenaSize.width,
                height: arenaSize.height,
                decoration: BoxDecoration(
                  color: t.bgViewport,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: t.border),
                ),
                child: Listener(
                  behavior: HitTestBehavior.opaque,
                  onPointerDown: (ev) {
                    if (_pointers.isEmpty) {
                      _maxPointers = 0;
                      _maxTravel = 0.0;
                      _didScaleOrPan = false;
                      _startTime = DateTime.now();
                    }
                    _pointers[ev.pointer] = ev.position;
                    if (_pointers.length > _maxPointers) {
                      _maxPointers = _pointers.length;
                    }
                  },
                  onPointerMove: (ev) {
                    final orig = _pointers[ev.pointer];
                    if (orig != null) {
                      _maxTravel = math.max(
                          _maxTravel, (ev.position - orig).distance);
                    }
                  },
                  onPointerUp: (ev) {
                    _pointers.remove(ev.pointer);
                    if (_pointers.isEmpty) {
                      final ms = _startTime != null
                          ? DateTime.now().difference(_startTime!).inMilliseconds
                          : 999;
                      if (!_didScaleOrPan && ms < 300 && _maxTravel < 24.0) {
                        if (_maxPointers == 2) {
                          HapticFeedback.mediumImpact();
                          setState(() {
                            _doneTwoFingerUndo = true;
                            _liveFeedback =
                                'Toque rápido com 2 dedos detectado → Undo!';
                          });
                        } else if (_maxPointers == 3) {
                          HapticFeedback.mediumImpact();
                          setState(() {
                            _doneThreeFingerRedo = true;
                            _liveFeedback =
                                'Toque rápido com 3 dedos detectado → Redo!';
                          });
                        }
                      }
                    }
                  },
                  onPointerCancel: (ev) => _pointers.remove(ev.pointer),
                  child: GestureDetector(
                    key: const Key('mobile-gesture-playground-arena'),
                    behavior: HitTestBehavior.opaque,
                    onScaleStart: (_) {
                      _baseScale = _previewScale;
                    },
                    onScaleUpdate: (details) {
                      if (details.pointerCount >= 2 || _pointers.length >= 2) {
                        if (_maxTravel >= 10.0 ||
                            (details.scale - 1.0).abs() >= 0.04) {
                          _didScaleOrPan = true;
                          setState(() {
                            _previewScale =
                                (_baseScale * details.scale).clamp(0.5, 2.8);
                            _previewOffset += details.focalPointDelta;
                            _donePinch = true;
                            _liveFeedback =
                                'Pinça 2 dedos ativa: ${(_previewScale * 100).round()}%!';
                          });
                        }
                      }
                    },
                    onDoubleTap: () {
                      HapticFeedback.lightImpact();
                      setState(() {
                        _previewScale = 1.0;
                        _previewOffset = Offset.zero;
                        _doneDoubleTapReset = true;
                        _liveFeedback =
                            'Toque duplo detectado → Zoom centralizado em 100%!';
                      });
                    },
                    onLongPressStart: (d) {
                      HapticFeedback.heavyImpact();
                      _sampleFromOffset(d.localPosition, arenaSize);
                    },
                    onLongPressMoveUpdate: (d) {
                      _sampleFromOffset(d.localPosition, arenaSize);
                    },
                    child: Stack(
                      children: [
                        Center(
                          child: Transform.translate(
                            offset: _previewOffset,
                            child: Transform.scale(
                              scale: _previewScale,
                              child: Container(
                                width: 88,
                                height: 88,
                                padding: const EdgeInsets.all(4),
                                decoration: BoxDecoration(
                                  color: t.bgPanel,
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(
                                      color: t.accent, width: 1.5),
                                ),
                                child: GridView.count(
                                  physics: const NeverScrollableScrollPhysics(),
                                  crossAxisCount: 2,
                                  crossAxisSpacing: 4,
                                  mainAxisSpacing: 4,
                                  children: [
                                    for (final entry in _trainingColors)
                                      Container(
                                        decoration: BoxDecoration(
                                          color: entry.$2,
                                          borderRadius:
                                              BorderRadius.circular(4),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                        Positioned(
                          right: 8,
                          top: 8,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 7, vertical: 3),
                            decoration: BoxDecoration(
                              color: t.bgHud,
                              borderRadius: BorderRadius.circular(99),
                              border: Border.all(color: t.border),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(
                                  width: 11,
                                  height: 11,
                                  decoration: BoxDecoration(
                                    color: _sampledColor,
                                    borderRadius: BorderRadius.circular(3),
                                    border: Border.all(color: t.textPrimary),
                                  ),
                                ),
                                const SizedBox(width: 5),
                                Text(
                                  '$_sampledHex • ${(_previewScale * 100).round()}%',
                                  style: TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.bold,
                                    color: t.textPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 8),

        // Checklist Visual das 5 Missões de Gesto
        Wrap(
          spacing: 5,
          runSpacing: 5,
          children: [
            _missionBadge(t, 'Pinça 2 Dedos (Zoom)', _donePinch),
            _missionBadge(t, 'Toque 2 Dedos (Undo)', _doneTwoFingerUndo),
            _missionBadge(t, 'Toque 3 Dedos (Redo)', _doneThreeFingerRedo),
            _missionBadge(t, 'Segurar 1 Dedo (Gota)', _doneEyedropper),
            _missionBadge(t, 'Toque Duplo (Reset)', _doneDoubleTapReset),
          ],
        ),
      ],
    );
  }

  Widget _missionBadge(StudioThemePalette t, String label, bool done) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
      decoration: BoxDecoration(
        color: done ? t.success.withValues(alpha: 0.16) : t.bgElevated,
        borderRadius: BorderRadius.circular(99),
        border: Border.all(
          color: done ? t.success : t.border,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            done ? Icons.check_circle : Icons.radio_button_unchecked,
            size: 12,
            color: done ? t.success : t.textMuted,
          ),
          const SizedBox(width: 4),
          Text(
            label,
            style: TextStyle(
              fontSize: 9.5,
              fontWeight: done ? FontWeight.w700 : FontWeight.w500,
              color: done ? t.success : t.textSecondary,
            ),
          ),
        ],
      ),
    );
  }
}
