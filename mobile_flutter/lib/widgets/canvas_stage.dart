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

    // Dimensões proporcionais da caixa de referência lateral (sem distorção)
    double sideRefW = 120.0;
    double sideRefH = 120.0;
    double sideRefScale = 1.0;
    if (refBuf != null && refBuf.width > 0 && refBuf.height > 0) {
      const maxBox = 160.0;
      final fitW = math.min(displayW, maxBox);
      final fitH = math.min(displayH, maxBox);
      final sX = fitW / refBuf.width;
      final sY = fitH / refBuf.height;
      sideRefScale = math.max(0.05, math.min(sX, sY));
      sideRefW = math.max(16.0, refBuf.width * sideRefScale);
      sideRefH = math.max(16.0, refBuf.height * sideRefScale);
    }

    final activeLayer = c.activeLayer;
    final showToast = c.feedbackRevision > _dismissedFeedbackRev &&
        c.statusMessage.isNotEmpty;
    final msgLower = c.statusMessage.toLowerCase();
    final isWarnToast = msgLower.contains('bloquead') ||
        msgLower.contains('oculta') ||
        msgLower.contains('nada para') ||
        msgLower.contains('erro') ||
        msgLower.contains('falha');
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
            msgLower.contains('salvo') ||
            msgLower.contains('importad') ||
            msgLower.contains('convertida') ||
            msgLower.contains('recuperad'));

    final toastAccent = isWarnToast
        ? t.danger
        : isSuccessToast
            ? t.success
            : t.accent;
    final toastHexMatch = RegExp(r'#[0-9A-Fa-f]{6}').firstMatch(c.statusMessage);
    final toastSwatchColor = toastHexMatch != null
        ? RGBA.fromHex(toastHexMatch.group(0)!)?.toColor()
        : null;

    return Stack(
      key: _stageAreaKey,
      children: [
        Listener(
          behavior: HitTestBehavior.opaque,
          onPointerDown: (event) {
            if (_activePointers.isEmpty) {
              _maxPointersInGesture = 0;
              _maxPointerTravel = 0.0;
              _didPinchZoomInGesture = false;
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
              if (!_didPinchZoomInGesture &&
                  elapsedMs < 280 &&
                  _maxPointerTravel < 22.0) {
                if (_maxPointersInGesture == 2) {
                  HapticFeedback.mediumImpact();
                  c.undo();
                } else if (_maxPointersInGesture == 3) {
                  HapticFeedback.mediumImpact();
                  c.redo();
                }
              }
              _didPinchZoomInGesture = false;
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
                final stageBox =
                    _stageAreaKey.currentContext?.findRenderObject();
                final stageW =
                    (stageBox is RenderBox && stageBox.hasSize) ? stageBox.size.width : 360.0;
                final localX = (stageBox is RenderBox && stageBox.hasSize)
                    ? stageBox.globalToLocal(details.focalPoint).dx
                    : details.focalPoint.dx;
                if (c.showFingerLoupe) {
                  _refreshUi(() {
                    _loupePixel = pt;
                    _loupeOnRight = localX < stageW * 0.55;
                  });
                }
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
                _didPinchZoomInGesture = true;
                // Se os 2 dedos apenas arrastaram (sem alterar zoom), faz pan fluido sem spamar toast de Zoom
                if ((details.scale - 1.0).abs() < 0.02) {
                  c.panBy(details.focalPointDelta);
                  return;
                }
                // Calcula pivô focal relativo ao centro do stage para o sprite não fugir dos dedos
                Offset? focalLocalOffset;
                final stageBox =
                    _stageAreaKey.currentContext?.findRenderObject();
                if (stageBox is RenderBox && stageBox.hasSize) {
                  final localFocal = stageBox.globalToLocal(details.focalPoint);
                  final stageCenter = Offset(
                    stageBox.size.width / 2.0,
                    stageBox.size.height / 2.0,
                  );
                  focalLocalOffset = localFocal - stageCenter;
                }
                c.setZoomScale(
                  _pinchBaseZoom * details.scale,
                  focalDelta: details.focalPointDelta,
                  focalLocalOffset: focalLocalOffset,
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
                if (c.showFingerLoupe) {
                  final stageBox =
                      _stageAreaKey.currentContext?.findRenderObject();
                  final stageW =
                      (stageBox is RenderBox && stageBox.hasSize) ? stageBox.size.width : 360.0;
                  final localX = (stageBox is RenderBox && stageBox.hasSize)
                      ? stageBox.globalToLocal(details.focalPoint).dx
                      : details.focalPoint.dx;
                  _refreshUi(() {
                    _loupePixel = pt;
                    _loupeOnRight = localX < stageW * 0.55;
                  });
                }
                c.updateStroke(pt.x, pt.y);
              }
            },
            onScaleEnd: (details) {
              if (!_isMultiTouchPinching && !c.panGestureMode) {
                c.endStroke();
              }
              if (_loupePixel != null) {
                _refreshUi(() => _loupePixel = null);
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
            onDoubleTap: c.panGestureMode
                ? () {
                    HapticFeedback.lightImpact();
                    c.resetViewport();
                  }
                : null,
            onLongPressStart: (details) {
              if (_isMultiTouchPinching || _activePointers.length >= 2) return;
              final pt = _globalToCanvasPixel(details.globalPosition,
                  clampToBounds: false);
              if (pt != null) {
                c.cancelPendingStroke();
                HapticFeedback.heavyImpact();
                if (c.showFingerLoupe) {
                  _refreshUi(() => _loupePixel = pt);
                }
                c.sampleColorAt(pt.x, pt.y);
              }
            },
            onLongPressMoveUpdate: (details) {
              if (_isMultiTouchPinching || _activePointers.length >= 2) return;
              final pt = _globalToCanvasPixel(details.globalPosition,
                  clampToBounds: false);
              if (pt != null) {
                if (c.showFingerLoupe) {
                  _refreshUi(() => _loupePixel = pt);
                }
                c.sampleColorAt(pt.x, pt.y);
              }
            },
            onLongPressEnd: (_) {
              if (_loupePixel != null) {
                _refreshUi(() => _loupePixel = null);
              }
            },
            child: ClipRect(
              child: Container(
                width: double.infinity,
                height: double.infinity,
                color: t.bgViewport,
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
                                  color: t.bgPanel,
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: t.accentBorder),
                                ),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    ConstrainedBox(
                                      constraints:
                                          const BoxConstraints(maxWidth: 168),
                                      child: Text(
                                        'Ref: ${c.referenceImageName} • ${c.tr('Toque = Gota', 'Tap = Pick')}',
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 9.5,
                                          fontWeight: FontWeight.bold,
                                          color: t.accent,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    GestureDetector(
                                      key: const Key(
                                          'mobile-reference-side-canvas-gesture'),
                                      behavior: HitTestBehavior.opaque,
                                      onTapUp: (details) {
                                        if (_isMultiTouchPinching ||
                                            _maxPointersInGesture >= 2) {
                                          return;
                                        }
                                        final rx = (details.localPosition.dx /
                                                sideRefScale)
                                            .floor()
                                            .clamp(0, refBuf.width - 1)
                                            .toInt();
                                        final ry = (details.localPosition.dy /
                                                sideRefScale)
                                            .floor()
                                            .clamp(0, refBuf.height - 1)
                                            .toInt();
                                        HapticFeedback.selectionClick();
                                        c.sampleReferenceColorAt(rx, ry);
                                      },
                                      onLongPressStart: (details) {
                                        if (_isMultiTouchPinching ||
                                            _activePointers.length >= 2) {
                                          return;
                                        }
                                        final rx = (details.localPosition.dx /
                                                sideRefScale)
                                            .floor()
                                            .clamp(0, refBuf.width - 1)
                                            .toInt();
                                        final ry = (details.localPosition.dy /
                                                sideRefScale)
                                            .floor()
                                            .clamp(0, refBuf.height - 1)
                                            .toInt();
                                        HapticFeedback.heavyImpact();
                                        c.sampleReferenceColorAt(
                                          rx,
                                          ry,
                                          useSecondary: true,
                                        );
                                      },
                                      onLongPressMoveUpdate: (details) {
                                        if (_isMultiTouchPinching ||
                                            _activePointers.length >= 2) {
                                          return;
                                        }
                                        final rx = (details.localPosition.dx /
                                                sideRefScale)
                                            .floor()
                                            .clamp(0, refBuf.width - 1)
                                            .toInt();
                                        final ry = (details.localPosition.dy /
                                                sideRefScale)
                                            .floor()
                                            .clamp(0, refBuf.height - 1)
                                            .toInt();
                                        c.sampleReferenceColorAt(
                                          rx,
                                          ry,
                                          useSecondary: true,
                                        );
                                      },
                                      child: SizedBox(
                                        width: sideRefW,
                                        height: sideRefH,
                                        child: CustomPaint(
                                          size: Size(sideRefW, sideRefH),
                                          painter: PixelCanvasPainter(
                                            composited: refBuf,
                                            compositedImage:
                                                _referenceSlot.image,
                                            checkerTile:
                                                _checkerCache.tileFor(t.isDark),
                                            scale: sideRefScale,
                                            showGrid: false,
                                            isDark: t.isDark,
                                            renderRevision: c.referenceRevision,
                                          ),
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
                              border: Border.all(
                                color: t.accent.withValues(alpha: 0.65),
                                width: 1,
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: t.isDark
                                      ? t.accent.withValues(alpha: 0.22)
                                      : Colors.black.withValues(alpha: 0.16),
                                  blurRadius: 20,
                                ),
                                BoxShadow(
                                  color: Colors.black
                                      .withValues(alpha: t.isDark ? 0.55 : 0.14),
                                  blurRadius: 24,
                                  offset: const Offset(0, 8),
                                ),
                              ],
                            ),
                            child: Stack(
                              children: [
                                CustomPaint(
                                  key: _canvasPaintKey,
                                  size: Size(displayW, displayH),
                                  painter: PixelCanvasPainter(
                                    composited: (() {
                                      var baseBuf = (c.isComparingBefore &&
                                              c.compareBaselineBuffer != null &&
                                              c.compareBaselineBuffer!.width == c.width &&
                                              c.compareBaselineBuffer!.height == c.height)
                                          ? c.compareBaselineBuffer!
                                          : c.compositedFrameBuffer;
                                      if (c.colorBlindnessMode != MobileColorBlindnessMode.none) {
                                        baseBuf = StudioV36Engines.simulateColorBlindness(
                                            baseBuf, c.colorBlindnessMode);
                                      }
                                      return c.valueCheckMode
                                          ? StudioV35Engines.convertBufferToGrayscaleLuminance(baseBuf)
                                          : baseBuf;
                                    })(),
                                    compositedImage: (c.isComparingBefore ||
                                            c.valueCheckMode ||
                                            c.colorBlindnessMode != MobileColorBlindnessMode.none)
                                        ? null
                                        : _compositedSlot.image,
                                    referenceUnderlay:
                                        showUnderlayRef ? refBuf : null,
                                    referenceUnderlayImage: showUnderlayRef
                                        ? _referenceSlot.image
                                        : null,
                                    referenceOpacity: c.referenceOpacity,
                                    onion: c.showOnionSkin
                                        ? c.onionSkinBuffer
                                        : null,
                                    onionImage:
                                        c.showOnionSkin ? _onionSlot.image : null,
                                    overlay: c.previewOverlayBuffer,
                                    overlayImage: _overlaySlot.image,
                                    checkerTile: _checkerCache.tileFor(t.isDark),
                                    selectionRect: c.selectionRect,
                                    selectionInverted: c.selectionInverted,
                                    scale: c.zoomScale,
                                    showGrid: c.showGrid,
                                    showIsometricGrid: c.showIsometricGrid,
                                    tilemapMode: c.tilemapMode,
                                    symmetryMode: c.symmetryMode,
                                    symmetryAxisX: c.symmetryAxisX,
                                    symmetryAxisY: c.symmetryAxisY,
                                    isDark: t.isDark,
                                    renderRevision: c.renderRevision,
                                  ),
                                ),
                                if (c.tileGridOverlaySize > 0 ||
                                    c.showRuleOfThirds ||
                                    c.perspectiveGuide != MobilePerspectiveGuide.none)
                                  IgnorePointer(
                                    child: CustomPaint(
                                      key: const Key('mobile-composition-guides'),
                                      size: Size(displayW, displayH),
                                      painter: _MobileCompositionGuidesPainter(
                                        canvasW: c.width,
                                        canvasH: c.height,
                                        scale: c.zoomScale,
                                        tileGridSize: c.tileGridOverlaySize,
                                        showRuleOfThirds: c.showRuleOfThirds,
                                        perspective: c.perspectiveGuide,
                                      ),
                                    ),
                                  ),
                              ],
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

        // Badge Flutuante Value Check / Desafio Retrô / Daltonismo (v3.5.0 + v3.6.0)
        if (c.valueCheckMode ||
            c.retroConsoleProfile != MobileRetroConsoleProfile.none ||
            c.colorBlindnessMode != MobileColorBlindnessMode.none)
          Positioned(
            top: 8,
            left: 8,
            child: Builder(
              builder: (_) {
                final retro = c.retroConsoleProfile != MobileRetroConsoleProfile.none
                    ? c.evaluateRetroConsoleStatus()
                    : null;
                return Wrap(
                  spacing: 6,
                  children: [
                    if (c.colorBlindnessMode != MobileColorBlindnessMode.none)
                      InkWell(
                        key: const Key('mobile-color-blindness-hud'),
                        onTap: () => c.setColorBlindnessMode(MobileColorBlindnessMode.none),
                        borderRadius: BorderRadius.circular(99),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: t.bgHud,
                            borderRadius: BorderRadius.circular(99),
                            border: Border.all(color: t.turquoise),
                          ),
                          child: Text(
                            '${c.colorBlindnessMode.name.toUpperCase()} ×',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: t.turquoise,
                            ),
                          ),
                        ),
                      ),
                    if (c.valueCheckMode)
                      InkWell(
                        key: const Key('mobile-value-check-hud'),
                        onTap: c.toggleValueCheckMode,
                        borderRadius: BorderRadius.circular(99),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: t.bgHud,
                            borderRadius: BorderRadius.circular(99),
                            border: Border.all(color: t.accent),
                          ),
                          child: Text(
                            c.tr('Value Check (P&B)', 'Value Check (B&W)'),
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: t.accent,
                            ),
                          ),
                        ),
                      ),
                    if (retro != null && retro.profile.maxColors > 0)
                      InkWell(
                        key: const Key('mobile-retro-console-hud'),
                        onTap: retro.exceeded
                            ? () => c.quantizeActiveCel(
                                  maxColors: retro.profile.maxColors,
                                )
                            : null,
                        borderRadius: BorderRadius.circular(99),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: t.bgHud,
                            borderRadius: BorderRadius.circular(99),
                            border: Border.all(
                              color: retro.exceeded ? t.danger : t.success,
                            ),
                          ),
                          child: Text(
                            '${retro.profile.shortLabel} · ${retro.uniqueColors}/${retro.profile.maxColors}${retro.exceeded ? ' ! (${c.tr('Quantizar', 'Quantize')})' : ' ✓'}',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: retro.exceeded ? t.danger : t.success,
                            ),
                          ),
                        ),
                      ),
                  ],
                );
              },
            ),
          ),

        // Lupa de Dedo (Finger Loupe) — amplia 9×9 pixels ao redor do toque em tempo real
        if (c.showFingerLoupe && _loupePixel != null && !_isMultiTouchPinching)
          Positioned(
            top: 46,
            left: _loupeOnRight ? null : 10,
            right: _loupeOnRight ? 10 : null,
            child: IgnorePointer(
              child: Container(
                key: const Key('mobile-finger-loupe'),
                width: 96,
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: t.bgHud,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: t.accent, width: 1.6),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: t.isDark ? 0.6 : 0.22),
                      blurRadius: 14,
                    ),
                  ],
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: SizedBox(
                        width: 86,
                        height: 86,
                        child: CustomPaint(
                          painter: FingerLoupePainter(
                            buffer: c.compositedFrameBuffer,
                            centerX: _loupePixel!.x,
                            centerY: _loupePixel!.y,
                            isDark: t.isDark,
                            accentColor: t.accent,
                            renderRevision: c.renderRevision,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 3),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 9,
                          height: 9,
                          decoration: BoxDecoration(
                            color: c.compositedFrameBuffer
                                    .isWithinBounds(_loupePixel!.x, _loupePixel!.y)
                                ? c.compositedFrameBuffer
                                    .getPixel(_loupePixel!.x, _loupePixel!.y)
                                    .toColor()
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(2),
                            border: Border.all(color: t.border),
                          ),
                        ),
                        const SizedBox(width: 4),
                        Text(
                          '(${_loupePixel!.x},${_loupePixel!.y})',
                          style: TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 9.5,
                            fontWeight: FontWeight.bold,
                            color: t.textPrimary,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),

        // Banner ao vivo durante Auto-Desenho Animado da Referência
        if (c.isAutoDrawingReference)
          Positioned(
            left: 10,
            right: 10,
            top: 8,
            child: Center(
              child: Container(
                key: const Key('mobile-autodraw-hud'),
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: t.bgHud,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: t.accent, width: 1.3),
                  boxShadow: [
                    BoxShadow(
                      color:
                          Colors.black.withValues(alpha: t.isDark ? 0.5 : 0.16),
                      blurRadius: 12,
                    ),
                  ],
                ),
                child: Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  alignment: WrapAlignment.center,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          width: 11,
                          height: 11,
                          decoration: BoxDecoration(
                            color: RGBA.fromHex(c.autoDrawCurrentHex)
                                    ?.toColor() ??
                                t.accent,
                            borderRadius: BorderRadius.circular(2.5),
                            border: Border.all(color: t.border),
                          ),
                        ),
                        const SizedBox(width: 5),
                        Text(
                          '${c.autoDrawStageLabel} • ${c.autoDrawCurrentHex} (${((c.autoDrawDrawnPixels / math.max(1, c.autoDrawTotalPixels)) * 100).round()}%)',
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.bold,
                            color: t.textPrimary,
                          ),
                        ),
                      ],
                    ),
                    InkWell(
                      key: const Key('btn-mobile-finish-autodraw'),
                      onTap: c.finishAnimatedReferenceAutoDraw,
                      borderRadius: BorderRadius.circular(6),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: t.accent,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          c.tr('Concluir', 'Finish'),
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: t.onAccent,
                          ),
                        ),
                      ),
                    ),
                    InkWell(
                      key: const Key('btn-mobile-cancel-autodraw'),
                      onTap: c.cancelAnimatedReferenceAutoDraw,
                      borderRadius: BorderRadius.circular(6),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: t.bgElevated,
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: t.border),
                        ),
                        child: Text(
                          c.tr('Cancelar', 'Cancel'),
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: t.textPrimary,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),

        // Banner Rápido de Desbloqueio (respeita margem direita do Zoom Pill em telas estreitas)
        if (!c.isAutoDrawingReference && (activeLayer.locked || !activeLayer.visible))
          Positioned(
            left: 10,
            right: 170,
            top: 8,
            child: Align(
              alignment: Alignment.centerLeft,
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
                borderRadius: BorderRadius.circular(99),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: t.dangerBg,
                    borderRadius: BorderRadius.circular(99),
                    border: Border.all(color: t.danger),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        activeLayer.locked ? Icons.lock_open : Icons.visibility,
                        size: 14,
                        color: t.danger,
                      ),
                      const SizedBox(width: 5),
                      Flexible(
                        child: Text(
                          activeLayer.locked
                              ? c.tr('Camada Bloqueada (Liberar)', 'Layer Locked (Unlock)')
                              : c.tr('Camada Oculta (Exibir)', 'Layer Hidden (Show)'),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.bold,
                            color: t.dangerText,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),

        // Dica sutil de primeiros passos sobre o canvas vazio (some no 1º traço)
        if (!c.canUndo &&
            !c.hasReferenceImage &&
            !_mobileHintDismissed &&
            !showToast &&
            !c.isAutoDrawingReference)
          Positioned(
            left: 12,
            right: 12,
            bottom: 10,
            child: Center(
              child: Container(
                key: const Key('mobile-empty-canvas-hint'),
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: t.bgHud,
                  borderRadius: BorderRadius.circular(99),
                  border: Border.all(color: t.border),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.brush_outlined, size: 13, color: t.accent),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        c.tr(
                          'Toque para desenhar · 2 dedos: Zoom / Desfazer',
                          'Tap to draw · 2 fingers: Zoom / Undo',
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w600,
                          color: t.textPrimary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    InkWell(
                      onTap: () =>
                          _refreshUi(() => _mobileHintDismissed = true),
                      child: Icon(Icons.close,
                          size: 13, color: t.textSecondary),
                    ),
                  ],
                ),
              ),
            ),
          ),

        // Floating HUD Feedback Toast (auto-dismiss após 2.6s + fechamento por toque)
        if (showToast)
          Positioned(
            left: 12,
            right: 12,
            bottom: 10,
            child: Center(
              child: InkWell(
                key: const Key('mobile-feedback-toast'),
                onTap: () {
                  _toastAutoDismissTimer?.cancel();
                  _refreshUi(
                      () => _dismissedFeedbackRev = c.feedbackRevision);
                },
                borderRadius: BorderRadius.circular(99),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                  decoration: BoxDecoration(
                    color: t.bgHud,
                    borderRadius: BorderRadius.circular(99),
                    border: Border.all(color: toastAccent),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black
                            .withValues(alpha: t.isDark ? 0.5 : 0.16),
                        blurRadius: 12,
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (toastSwatchColor != null) ...[
                        Container(
                          width: 14,
                          height: 14,
                          decoration: BoxDecoration(
                            color: toastSwatchColor,
                            borderRadius: BorderRadius.circular(3.5),
                            border: Border.all(
                              color: t.textPrimary.withValues(alpha: 0.75),
                              width: 1.2,
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                      ] else ...[
                        Icon(
                          isWarnToast
                              ? Icons.warning_amber_rounded
                              : isSuccessToast
                                  ? Icons.check_circle_outline
                                  : Icons.touch_app_outlined,
                          size: 15,
                          color: toastAccent,
                        ),
                        const SizedBox(width: 6),
                      ],
                      Flexible(
                        child: Text(
                          c.statusMessage,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: t.textPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),

        // Floating HUD Zoom Pill (alvos de toque confortáveis >= 30x30dp)
        Positioned(
          right: 10,
          top: 8,
          child: GestureDetector(
            onDoubleTap: () {
              HapticFeedback.lightImpact();
              c.resetViewport();
            },
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
              decoration: BoxDecoration(
                color: t.bgHud,
                borderRadius: BorderRadius.circular(9),
                border: Border.all(color: t.border),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: t.isDark ? 0.35 : 0.1),
                    blurRadius: 8,
                  ),
                ],
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  InkWell(
                    key: const Key('btn-mobile-zoom-out'),
                    onTap: c.zoomOut,
                    borderRadius: BorderRadius.circular(6),
                    child: Padding(
                      padding: const EdgeInsets.all(6),
                      child: Icon(Icons.remove, size: 17, color: t.textSecondary),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    child: Text(
                      '${(c.zoomScale * 100).round()}%',
                      key: const Key('mobile-zoom-readout'),
                      style: TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: t.accent,
                      ),
                    ),
                  ),
                  InkWell(
                    key: const Key('btn-mobile-zoom-in'),
                    onTap: c.zoomIn,
                    borderRadius: BorderRadius.circular(6),
                    child: Padding(
                      padding: const EdgeInsets.all(6),
                      child: Icon(Icons.add, size: 17, color: t.textSecondary),
                    ),
                  ),
                  InkWell(
                    key: const Key('btn-mobile-zoom-reset'),
                    onTap: c.resetViewport,
                    borderRadius: BorderRadius.circular(6),
                    child: Padding(
                      padding: const EdgeInsets.all(6),
                      child: Icon(Icons.center_focus_strong,
                          size: 16, color: t.textSecondary),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),

        // Barra Flutuante de Polegar Customizável (Esquerda no Destro / Direita no Modo Canhoto)
        Positioned(
          left: c.leftHandedMode ? null : 8,
          right: c.leftHandedMode ? 8 : null,
          top: 52,
          child: Container(
            key: const Key('mobile-thumb-quick-bar'),
            padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 3),
            decoration: BoxDecoration(
              color: t.bgHud,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: t.border),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: t.isDark ? 0.35 : 0.12),
                  blurRadius: 8,
                ),
              ],
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final act in c.thumbQuickActions)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 2),
                    child: InkWell(
                      key: Key('thumb-act-$act'),
                      onTap: () {
                        HapticFeedback.selectionClick();
                        c.executeThumbQuickAction(act);
                      },
                      borderRadius: BorderRadius.circular(6),
                      child: Container(
                        width: 30,
                        height: 30,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: (act == 'alphaLock' && c.activeLayer.alphaLocked) ||
                                  (act == 'eyedropper' &&
                                      c.activeTool == MobileToolId.eyedropper)
                              ? t.accentSoft
                              : t.bgElevated,
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: t.border),
                        ),
                        child: Icon(
                          switch (act) {
                            'undo' => Icons.undo,
                            'redo' => Icons.redo,
                            'eyedropper' => Icons.colorize,
                            'eraser' => Icons.cleaning_services,
                            'pencil' => Icons.edit,
                            'alphaLock' => Icons.water_drop_outlined,
                            'swapColors' => Icons.swap_horiz,
                            'grid' => Icons.grid_on,
                            'onion' => Icons.layers_outlined,
                            'clean' => Icons.auto_fix_high,
                            _ => Icons.bolt,
                          },
                          size: 15,
                          color: (act == 'alphaLock' && c.activeLayer.alphaLocked)
                              ? t.turquoise
                              : t.textPrimary,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),

        // Mini Painel Flutuante de Preview Ao Vivo (Paridade com AnimationPreviewPanel do Desktop)
        if (c.showLivePreview)
          Positioned(
            right: c.leftHandedMode ? null : 10,
            left: c.leftHandedMode ? 10 : null,
            bottom: 10,
            child: _buildLivePreviewCard(),
          ),
      ],
    );
  }

  Widget _buildLivePreviewCard() {
    final maxDim = math.max(1, math.max(c.width, c.height));
    final desiredScale = c.livePreviewScale.toDouble();
    final clampedScale = math.min(desiredScale, 96.0 / maxDim);
    final pvW = math.max(24.0, c.width * clampedScale);
    final pvH = math.max(24.0, c.height * clampedScale);
    final frameIdx =
        c.document.frames.indexWhere((f) => f.id == c.activeFrameId);
    final safeIdx = frameIdx < 0 ? 0 : frameIdx;

    return Container(
      key: const Key('mobile-live-preview-panel'),
      padding: const EdgeInsets.all(7),
      decoration: BoxDecoration(
        color: t.bgHud,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: t.accentBorder),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: t.isDark ? 0.5 : 0.16),
            blurRadius: 14,
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.visibility_outlined, size: 12, color: t.accent),
              const SizedBox(width: 4),
              Text(
                '${c.tr('Prévia', 'Preview')} ${c.livePreviewScale}x',
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w800,
                  color: t.textPrimary,
                ),
              ),
              const SizedBox(width: 6),
              for (final sc in [1, 2, 4])
                Padding(
                  padding: const EdgeInsets.only(left: 2),
                  child: InkWell(
                    onTap: () => c.setLivePreviewScale(sc),
                    borderRadius: BorderRadius.circular(4),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 4, vertical: 2),
                      decoration: BoxDecoration(
                        color: c.livePreviewScale == sc
                            ? t.accentSoft
                            : t.bgElevated,
                        borderRadius: BorderRadius.circular(4),
                        border: Border.all(
                          color:
                              c.livePreviewScale == sc ? t.accent : t.border,
                        ),
                      ),
                      child: Text(
                        '${sc}x',
                        style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.bold,
                          color: c.livePreviewScale == sc
                              ? t.accent
                              : t.textSecondary,
                        ),
                      ),
                    ),
                  ),
                ),
              const SizedBox(width: 4),
              InkWell(
                key: const Key('btn-mobile-close-live-preview'),
                onTap: c.toggleLivePreview,
                child: Padding(
                  padding: const EdgeInsets.all(2),
                  child: Icon(Icons.close, size: 13, color: t.textSecondary),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: switch (c.previewBackdrop) {
                MobilePreviewBackdrop.checker => t.bgViewport,
                MobilePreviewBackdrop.day => const Color(0xFF38BDF8),
                MobilePreviewBackdrop.night => const Color(0xFF0F172A),
                MobilePreviewBackdrop.dungeon => const Color(0xFF27272A),
              },
              gradient: switch (c.previewBackdrop) {
                MobilePreviewBackdrop.checker => null,
                MobilePreviewBackdrop.day => const LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Color(0xFF38BDF8), Color(0xFF93C5FD), Color(0xFF15803D)],
                    stops: [0.0, 0.62, 1.0],
                  ),
                MobilePreviewBackdrop.night => const LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Color(0xFF0F172A), Color(0xFF1E1B4B), Color(0xFF020617)],
                    stops: [0.0, 0.62, 1.0],
                  ),
                MobilePreviewBackdrop.dungeon => const LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Color(0xFF3F3F46), Color(0xFF18181B)],
                  ),
              },
              borderRadius: BorderRadius.circular(c.previewCrtFilter ? 10 : 6),
              border: Border.all(
                  color: c.previewCrtFilter ? t.accent : t.border),
            ),
            child: SizedBox(
              width: pvW,
              height: pvH,
              child: GestureDetector(
                onPanUpdate: c.previewDynamicLight
                    ? (d) => c.setPreviewLightPosition(
                          d.localPosition.dx / pvW,
                          d.localPosition.dy / pvH,
                        )
                    : null,
                child: Stack(
                  children: [
                    CustomPaint(
                      size: Size(pvW, pvH),
                      painter: PixelCanvasPainter(
                        composited: c.previewDynamicLight
                            ? StudioV33Engines.renderDynamicLitPreview(
                                c.compositedFrameBuffer,
                                StudioV33Engines.generateNormalMapBuffer(
                                    c.compositedFrameBuffer),
                                c.previewLightX,
                                c.previewLightY,
                              )
                            : c.compositedFrameBuffer,
                        compositedImage:
                            c.previewDynamicLight ? null : _compositedSlot.image,
                        checkerTile: c.previewBackdrop == MobilePreviewBackdrop.checker
                            ? _checkerCache.tileFor(t.isDark)
                            : null,
                        scale: clampedScale,
                        showGrid: false,
                        isDark: t.isDark,
                        renderRevision: c.renderRevision,
                      ),
                    ),
                    if (c.previewCrtFilter)
                      IgnorePointer(
                        child: Container(
                          decoration: BoxDecoration(
                            border: Border.all(
                              color: Colors.black.withValues(alpha: 0.35),
                              width: 1.5,
                            ),
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [
                                Colors.black.withValues(alpha: 0.14),
                                Colors.transparent,
                                Colors.black.withValues(alpha: 0.22),
                              ],
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 5),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '#${safeIdx + 1}/${c.document.frames.length} • ${c.activeFrame.durationMs}ms',
                style: TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 9.5,
                  color: t.textSecondary,
                ),
              ),
              const SizedBox(width: 6),
              InkWell(
                onTap: c.togglePlayback,
                borderRadius: BorderRadius.circular(4),
                child: Padding(
                  padding: const EdgeInsets.all(3),
                  child: Icon(
                    c.isPlaying ? Icons.pause : Icons.play_arrow,
                    size: 14,
                    color: t.accent,
                  ),
                ),
              ),
              InkWell(
                onTap: c.restartPlayback,
                borderRadius: BorderRadius.circular(4),
                child: Padding(
                  padding: const EdgeInsets.all(3),
                  child: Icon(Icons.replay, size: 13, color: t.textSecondary),
                ),
              ),
            ],
          ),
        ],
      ),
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

class _MobileCompositionGuidesPainter extends CustomPainter {
  final int canvasW;
  final int canvasH;
  final double scale;
  final int tileGridSize;
  final bool showRuleOfThirds;
  final MobilePerspectiveGuide perspective;

  const _MobileCompositionGuidesPainter({
    required this.canvasW,
    required this.canvasH,
    required this.scale,
    required this.tileGridSize,
    required this.showRuleOfThirds,
    required this.perspective,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (tileGridSize > 0) {
      final p = Paint()
        ..color = const Color(0x8C38BDF8)
        ..strokeWidth = 1.2;
      for (int gx = tileGridSize; gx < canvasW; gx += tileGridSize) {
        final x = gx * scale;
        canvas.drawLine(Offset(x, 0), Offset(x, size.height), p);
      }
      for (int gy = tileGridSize; gy < canvasH; gy += tileGridSize) {
        final y = gy * scale;
        canvas.drawLine(Offset(0, y), Offset(size.width, y), p);
      }
    }
    if (showRuleOfThirds) {
      final p = Paint()
        ..color = const Color(0xA6FBBF24)
        ..strokeWidth = 1.0;
      canvas.drawLine(Offset(size.width / 3, 0), Offset(size.width / 3, size.height), p);
      canvas.drawLine(Offset(size.width * 2 / 3, 0), Offset(size.width * 2 / 3, size.height), p);
      canvas.drawLine(Offset(0, size.height / 3), Offset(size.width, size.height / 3), p);
      canvas.drawLine(Offset(0, size.height * 2 / 3), Offset(size.width, size.height * 2 / 3), p);
    }
    if (perspective == MobilePerspectiveGuide.onePoint) {
      final horizon = Paint()
        ..color = const Color(0x99F43F5E)
        ..strokeWidth = 1.0;
      final ray = Paint()
        ..color = const Color(0x66F43F5E)
        ..strokeWidth = 1.0;
      final vp = Offset(size.width / 2, size.height / 2);
      canvas.drawLine(Offset(0, vp.dy), Offset(size.width, vp.dy), horizon);
      for (final f in [0.0, 0.25, 0.5, 0.75, 1.0]) {
        canvas.drawLine(vp, Offset(size.width * f, 0), ray);
        canvas.drawLine(vp, Offset(size.width * f, size.height), ray);
      }
    } else if (perspective == MobilePerspectiveGuide.twoPoint) {
      final rayL = Paint()
        ..color = const Color(0x6638BDF8)
        ..strokeWidth = 1.0;
      final rayR = Paint()
        ..color = const Color(0x66F43F5E)
        ..strokeWidth = 1.0;
      final midY = size.height / 2;
      for (final f in [0.1, 0.35, 0.65, 0.9]) {
        canvas.drawLine(Offset(0, midY), Offset(size.width, size.height * f), rayL);
        canvas.drawLine(Offset(size.width, midY), Offset(0, size.height * f), rayR);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _MobileCompositionGuidesPainter old) =>
      old.tileGridSize != tileGridSize ||
      old.showRuleOfThirds != showRuleOfThirds ||
      old.perspective != perspective ||
      old.scale != scale;
}
