part of '../main.dart';

extension _CanvasStageExt on _PixelForgeMobileHomeState {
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
            msgLower.contains('capturad') ||
            msgLower.contains('gerado') ||
            msgLower.contains('gravado') ||
            msgLower.contains('recuperad'));

    return Stack(
      children: [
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
                // Ignora micro-oscilação durante toque rápido de 2/3 dedos (Undo/Redo)
                if (_maxPointerTravel < 12.0 &&
                    (details.scale - 1.0).abs() < 0.04) {
                  return;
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
            onScaleEnd: (details) {
              if (!_isMultiTouchPinching && !c.panGestureMode) {
                c.endStroke();
              }
              _isMultiTouchPinching = false;
              if (details.pointerCount == 0) {
                _activePointers.clear();
              }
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
                                        painter: PixelCanvasPainter(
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
                              painter: PixelCanvasPainter(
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

        // Floating HUD Feedback Toast
        if (showToast)
          Positioned(
            left: 12,
            right: 12,
            bottom: 8,
            child: Center(
              child: InkWell(
                key: const Key('mobile-feedback-toast'),
                onTap: () => _refreshUi(
                    () => _dismissedFeedbackRev = c.feedbackRevision),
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

        // Floating HUD Zoom Pill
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
}
