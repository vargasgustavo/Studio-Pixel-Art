part of '../main.dart';

extension _TopAndToolBarExt on _PixelForgeMobileHomeState {
  Widget _buildTopBar(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
      decoration: BoxDecoration(
        color: t.bgPanel,
        border: Border(bottom: BorderSide(color: t.border)),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isNarrow = constraints.maxWidth < 420;
          return Row(
            children: [
              ConstrainedBox(
                constraints: BoxConstraints(
                  maxWidth: constraints.maxWidth * (isNarrow ? 0.62 : 0.55),
                ),
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      InkWell(
                        key: const Key('btn-replay-mobile-splash'),
                        onTap: () => _refreshUi(() => _isSplashOpen = true),
                        borderRadius: BorderRadius.circular(6),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                              vertical: 2, horizontal: 2),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                width: 22,
                                height: 22,
                                decoration: BoxDecoration(
                                  color: const Color(0xFF0A0710),
                                  borderRadius: BorderRadius.circular(5.5),
                                  border: Border.all(
                                    color: t.accent,
                                    width: 1.2,
                                  ),
                                ),
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(4),
                                  child: Image.memory(
                                    kOfficialBrandEmblemPng,
                                    width: 20,
                                    height: 20,
                                    fit: BoxFit.cover,
                                    filterQuality: FilterQuality.medium,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 6),
                              Text(
                                'Studio Pixel Art',
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: isNarrow ? 11.5 : 13,
                                  color: t.textPrimary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      InkWell(
                        key: const Key('btn-expand-canvas'),
                        onTap: () => _showResizeCanvasDialog(context),
                        borderRadius: BorderRadius.circular(99),
                        child: Container(
                          padding: EdgeInsets.symmetric(
                            horizontal: isNarrow ? 7 : 9,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: t.bgElevated,
                            borderRadius: BorderRadius.circular(99),
                            border: Border.all(color: t.accentBorder),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                '${c.width}×${c.height}px',
                                key: const Key('canvas-dimensions-pill'),
                                style: TextStyle(
                                  fontFamily: 'monospace',
                                  fontWeight: FontWeight.w700,
                                  fontSize: isNarrow ? 10 : 11,
                                  color: t.accent,
                                ),
                              ),
                              const SizedBox(width: 3),
                              Icon(Icons.open_in_full,
                                  size: 11, color: t.textSecondary),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Align(
                  alignment: Alignment.centerRight,
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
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
                          key: const Key('btn-pxforge-io'),
                          icon: Icons.ios_share_rounded,
                          tooltip: 'Exportar PNG / GIF / Spritesheet / Salvar .pxforge',
                          active: true,
                          onTap: () => _showPxForgeDialog(context),
                        ),
                        _topIconBtn(
                          key: const Key('btn-mobile-help'),
                          icon: Icons.help_outline,
                          tooltip: 'Central de Ajuda & Tutoriais',
                          onTap: () => _showMobileHelpDialog(context),
                        ),
                        _topIconBtn(
                          key: const Key('btn-mobile-more-menu'),
                          icon: Icons.tune_rounded,
                          tooltip: 'Opções do Estúdio (Novo, Grade, Lupa, Tema...)',
                          onTap: () => _showMobileStudioOptionsSheet(context),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          );
        },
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
      padding: const EdgeInsets.only(left: 4),
      child: Tooltip(
        message: tooltip,
        child: InkWell(
          key: key,
          onTap: enabled ? onTap : null,
          borderRadius: BorderRadius.circular(7),
          child: Container(
            constraints: const BoxConstraints(minWidth: 34, minHeight: 34),
            padding: const EdgeInsets.all(7),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: active
                  ? t.accentSoft
                  : t.bgElevated.withValues(alpha: enabled ? 1.0 : 0.45),
              borderRadius: BorderRadius.circular(7),
              border: Border.all(
                color: active ? t.accent : t.border,
              ),
            ),
            child: Icon(
              icon,
              size: 17,
              color: active
                  ? t.accent
                  : (enabled
                      ? t.textPrimary
                      : t.textSecondary.withValues(alpha: 0.4)),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildModeAndToolBar(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
      decoration: BoxDecoration(
        color: t.bgPanelHeader,
        border: Border(bottom: BorderSide(color: t.border)),
      ),
      child: Column(
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                _modeChip('Desenhar', WorkspaceMode.draw, Icons.brush, 1),
                const SizedBox(width: 4),
                _modeChip('Animar', WorkspaceMode.animate,
                    Icons.movie_outlined, 0),
                const SizedBox(width: 4),
                _modeChip('Foto & IA', WorkspaceMode.assist,
                    Icons.auto_awesome, 2),
                const SizedBox(width: 8),
                _quickTogglePill(
                  key: const Key('btn-mobile-pixel-perfect'),
                  label: 'PP',
                  tooltip: 'Lápis Pixel Perfect',
                  active: c.pixelPerfect,
                  onTap: c.togglePixelPerfect,
                ),
                const SizedBox(width: 4),
                _quickTogglePill(
                  key: const Key('btn-mobile-tilemap'),
                  label: '3×3',
                  tooltip: 'Modo Tilemap 3×3',
                  active: c.tilemapMode,
                  onTap: c.toggleTilemapMode,
                ),
                const SizedBox(width: 4),
                _quickTogglePill(
                  key: const Key('btn-toggle-timeline'),
                  label: 'Frames',
                  tooltip: _timelineCollapsed
                      ? 'Mostrar Timeline'
                      : 'Ocultar Timeline',
                  active: !_timelineCollapsed,
                  onTap: () =>
                      _refreshUi(() => _timelineCollapsed = !_timelineCollapsed),
                ),
                const SizedBox(width: 4),
                _quickTogglePill(
                  key: const Key('btn-toggle-inspector'),
                  label: _inspectorCollapsed ? 'Painel ↑' : 'Painel ↓',
                  tooltip: _inspectorCollapsed
                      ? 'Expandir Painel Inferior'
                      : 'Recolher Painel Inferior',
                  active: !_inspectorCollapsed,
                  onTap: () => _refreshUi(
                      () => _inspectorCollapsed = !_inspectorCollapsed),
                ),
                const SizedBox(width: 8),
                for (final sz in [1, 2, 4])
                  Padding(
                    padding: const EdgeInsets.only(left: 4),
                    child: InkWell(
                      onTap: () => c.setBrushSize(sz),
                      borderRadius: BorderRadius.circular(6),
                      child: Container(
                        constraints:
                            const BoxConstraints(minWidth: 34, minHeight: 30),
                        alignment: Alignment.center,
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 5),
                        decoration: BoxDecoration(
                          color: c.brushSize == sz ? t.accentSoft : t.bgElevated,
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(
                            color: c.brushSize == sz ? t.accent : t.border,
                          ),
                        ),
                        child: Text(
                          '${sz}px',
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.bold,
                            color: c.brushSize == sz
                                ? t.accent
                                : t.textSecondary,
                          ),
                        ),
                      ),
                    ),
                  ),
                const SizedBox(width: 8),
                InkWell(
                  key: const Key('btn-swap-colors'),
                  onTap: c.swapColors,
                  borderRadius: BorderRadius.circular(6),
                  child: Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
                    decoration: BoxDecoration(
                      color: t.bgElevated,
                      borderRadius: BorderRadius.circular(6),
                      border: Border.all(color: t.border),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 22,
                          height: 22,
                          decoration: BoxDecoration(
                            color: c.primaryColor.toColor(),
                            borderRadius: BorderRadius.circular(4),
                            border: Border.all(color: t.textPrimary, width: 1.5),
                          ),
                        ),
                        const SizedBox(width: 3),
                        Container(
                          width: 18,
                          height: 18,
                          decoration: BoxDecoration(
                            color: c.secondaryColor.toColor(),
                            borderRadius: BorderRadius.circular(3.5),
                            border: Border.all(color: t.turquoise, width: 1.5),
                          ),
                        ),
                        const SizedBox(width: 3),
                        Icon(Icons.swap_horiz, size: 15, color: t.textSecondary),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 6),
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
                _toolButton(
                    MobileToolId.gradient, Icons.gradient, 'Gradiente'),
                _toolButton(MobileToolId.line, Icons.horizontal_rule, 'Linha'),
                _toolButton(MobileToolId.curve, Icons.gesture, 'Curva'),
                _toolButton(
                    MobileToolId.rectangle, Icons.crop_square, 'Retângulo'),
                _toolButton(
                    MobileToolId.ellipse, Icons.circle_outlined, 'Elipse'),
                _toolButton(
                    MobileToolId.polygon, Icons.hexagon_outlined, 'Polígono'),
                _toolButton(
                    MobileToolId.text, Icons.title, 'Texto'),
                _toolButton(
                    MobileToolId.selectRect, Icons.select_all, 'Seleção'),
                _toolButton(
                    MobileToolId.lasso, Icons.gesture_outlined, 'Laço'),
                _toolButton(
                    MobileToolId.magicWand, Icons.auto_fix_high, 'Varinha'),
                _toolButton(MobileToolId.move, Icons.open_with, 'Mover'),
                if (c.hasSelection || c.hasSelectionClipboard) ...[
                  const SizedBox(width: 6),
                  if (c.hasSelection) ...[
                    _actionChip(
                      key: const Key('btn-mobile-sel-copy'),
                      label: 'Copiar',
                      icon: Icons.content_copy,
                      active: true,
                      onTap: c.copySelection,
                    ),
                    _actionChip(
                      key: const Key('btn-mobile-sel-cut'),
                      label: 'Recortar',
                      icon: Icons.content_cut,
                      onTap: c.cutSelection,
                    ),
                    _actionChip(
                      key: const Key('btn-mobile-sel-delete'),
                      label: 'Apagar Sel.',
                      icon: Icons.delete_outline,
                      onTap: c.deleteSelection,
                    ),
                  ],
                  if (c.hasSelectionClipboard)
                    _actionChip(
                      key: const Key('btn-mobile-sel-paste'),
                      label: 'Colar',
                      icon: Icons.content_paste,
                      active: true,
                      onTap: c.pasteSelection,
                    ),
                  if (c.hasSelection) ...[
                    _actionChip(
                      key: const Key('btn-mobile-sel-invert'),
                      label: c.selectionInverted ? 'Inv: ON' : 'Inverter',
                      icon: Icons.flip_to_front,
                      active: c.selectionInverted,
                      onTap: c.invertSelection,
                    ),
                    _actionChip(
                      key: const Key('btn-mobile-sel-clear'),
                      label: 'Desmarcar',
                      icon: Icons.deselect,
                      onTap: c.clearSelection,
                    ),
                  ],
                ],
                if (c.activeTool == MobileToolId.text) ...[
                  const SizedBox(width: 4),
                  _actionChip(
                    key: const Key('btn-mobile-text-edit'),
                    label: '"${c.pixelTextValue}"',
                    icon: Icons.edit_note,
                    active: true,
                    onTap: () => unawaited(_showMobilePixelTextDialog(context)),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-text-font'),
                    label: c.pixelTextFont == MobilePixelFontId.f3x5
                        ? 'Fonte 3×5'
                        : 'Fonte 5×7',
                    icon: Icons.font_download_outlined,
                    onTap: () => c.setPixelTextOptions(
                      font: c.pixelTextFont == MobilePixelFontId.f3x5
                          ? MobilePixelFontId.f5x7
                          : MobilePixelFontId.f3x5,
                    ),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-text-outline'),
                    label: c.pixelTextOutline ? 'Borda: ON' : 'Borda',
                    icon: Icons.border_outer,
                    active: c.pixelTextOutline,
                    onTap: () => c.setPixelTextOptions(
                        outline: !c.pixelTextOutline),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-text-shadow'),
                    label: c.pixelTextShadow ? 'Sombra: ON' : 'Sombra',
                    icon: Icons.blur_on,
                    active: c.pixelTextShadow,
                    onTap: () => c.setPixelTextOptions(
                        shadow: !c.pixelTextShadow),
                  ),
                ],
                if (c.activeTool == MobileToolId.gradient) ...[
                  const SizedBox(width: 4),
                  _actionChip(
                    key: const Key('btn-mobile-gradient-mode'),
                    label: c.gradientMode == MobileGradientMode.linear
                        ? 'Grad: Lin'
                        : 'Grad: Rad',
                    icon: Icons.gradient,
                    active: true,
                    onTap: () => c.setGradientMode(
                      c.gradientMode == MobileGradientMode.linear
                          ? MobileGradientMode.radial
                          : MobileGradientMode.linear,
                    ),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-gradient-dither'),
                    label: c.gradientDither ? 'Dither: ON' : 'Sólido',
                    icon: Icons.grid_4x4,
                    active: c.gradientDither,
                    onTap: c.toggleGradientDither,
                  ),
                ],
                if (c.activeTool == MobileToolId.curve) ...[
                  const SizedBox(width: 4),
                  _actionChip(
                    key: const Key('btn-mobile-curve-bend'),
                    label: 'Arco ${c.curveBendPercent}%',
                    icon: Icons.gesture,
                    active: true,
                    onTap: () {
                      const steps = [35, 70, -35, -70, 0];
                      final idx = steps.indexOf(c.curveBendPercent);
                      c.setCurveBendPercent(steps[(idx + 1) % steps.length]);
                    },
                  ),
                ],
                if (c.activeTool == MobileToolId.fill ||
                    c.activeTool == MobileToolId.magicWand) ...[
                  const SizedBox(width: 4),
                  _actionChip(
                    key: const Key('btn-mobile-fill-tolerance'),
                    label: 'Tol: ${c.fillTolerance}',
                    icon: Icons.tune,
                    active: c.fillTolerance > 0,
                    onTap: () {
                      const steps = [0, 12, 24, 40, 64];
                      final idx = steps.indexOf(c.fillTolerance);
                      c.setFillTolerance(steps[(idx + 1) % steps.length]);
                    },
                  ),
                ],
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
                  key: const Key('btn-mobile-ink-mode'),
                  label: switch (c.brushInkMode) {
                    MobileBrushInkMode.normal => 'Tinta: Normal',
                    MobileBrushInkMode.shadeLighten => 'Luz +',
                    MobileBrushInkMode.shadeDarken => 'Sombra -',
                    MobileBrushInkMode.dither50 => 'Dith 50%',
                    MobileBrushInkMode.dither25 => 'Dith 25%',
                    MobileBrushInkMode.dither75 => 'Dith 75%',
                  },
                  icon: Icons.gradient,
                  active: c.brushInkMode != MobileBrushInkMode.normal,
                  onTap: () {
                    const modes = MobileBrushInkMode.values;
                    final next = modes[(modes.indexOf(c.brushInkMode) + 1) % modes.length];
                    c.setBrushInkMode(next);
                  },
                ),
                _actionChip(
                  key: const Key('btn-mobile-custom-brush'),
                  label: c.hasCustomBrush ? 'Carimbo: ON' : 'Carimbo',
                  icon: Icons.approval_outlined,
                  active: c.hasCustomBrush,
                  onTap: c.hasCustomBrush
                      ? c.clearCustomBrush
                      : c.captureSelectionAsCustomBrush,
                ),
                _actionChip(
                  label: switch (c.symmetryMode) {
                    SymmetryMode.none => 'Sim: OFF',
                    SymmetryMode.horizontal => 'Sim: H',
                    SymmetryMode.vertical => 'Sim: V',
                    SymmetryMode.both => 'Sim: HV',
                    SymmetryMode.radial4 => 'Sim: Rad4',
                    SymmetryMode.radial8 => 'Sim: Rad8',
                  },
                  icon: Icons.compare,
                  active: c.symmetryMode != SymmetryMode.none,
                  onTap: c.cycleSymmetryMode,
                ),
                if (c.symmetryMode != SymmetryMode.none) ...[
                  _actionChip(
                    key: const Key('btn-mobile-sym-left'),
                    label: 'Eixo ◀',
                    icon: Icons.chevron_left,
                    onTap: () => c.setSymmetryAxis(
                      (c.symmetryAxisX ?? (c.width - 1) / 2.0) - 1,
                      c.symmetryAxisY,
                    ),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-sym-right'),
                    label: 'Eixo ▶',
                    icon: Icons.chevron_right,
                    onTap: () => c.setSymmetryAxis(
                      (c.symmetryAxisX ?? (c.width - 1) / 2.0) + 1,
                      c.symmetryAxisY,
                    ),
                  ),
                ],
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
        _refreshUi(() {
          _bottomInspectorTab = targetInspectorTab;
          if (_inspectorCollapsed) {
            _inspectorCollapsed = false;
          }
        });
      },
      borderRadius: BorderRadius.circular(6),
      child: Container(
        constraints: const BoxConstraints(minHeight: 30),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: active ? t.accentSoft : t.bgElevated,
          borderRadius: BorderRadius.circular(6),
          border: Border.all(
            color: active ? t.accent : t.border,
          ),
        ),
        child: Row(
          children: [
            Icon(
              icon,
              size: 14,
              color: active ? t.accent : t.textSecondary,
            ),
            const SizedBox(width: 4),
            Text(
              label,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: active ? t.accent : t.textSecondary,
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
      padding: const EdgeInsets.only(right: 5),
      child: InkWell(
        key: Key('tool-${id.name}'),
        onTap: () => c.setActiveTool(id),
        borderRadius: BorderRadius.circular(6),
        child: Container(
          constraints: const BoxConstraints(minHeight: 32),
          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
          decoration: BoxDecoration(
            color: selected ? t.accentSoft : t.bgElevated,
            borderRadius: BorderRadius.circular(6),
            border: Border.all(
              color: selected ? t.accent : t.border,
            ),
          ),
          child: Row(
            children: [
              Icon(
                icon,
                size: 15,
                color: selected ? t.accent : t.textSecondary,
              ),
              const SizedBox(width: 4),
              Text(
                label,
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  color: selected ? t.accent : t.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _quickTogglePill({
    Key? key,
    required String label,
    required String tooltip,
    required bool active,
    required VoidCallback onTap,
  }) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        key: key,
        onTap: onTap,
        borderRadius: BorderRadius.circular(6),
        child: Container(
          constraints: const BoxConstraints(minHeight: 30),
          alignment: Alignment.center,
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
          decoration: BoxDecoration(
            color: active ? t.accentSoft : t.bgElevated,
            borderRadius: BorderRadius.circular(6),
            border: Border.all(
              color: active ? t.accent : t.border,
            ),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w700,
              color: active ? t.accent : t.textSecondary,
            ),
          ),
        ),
      ),
    );
  }

  Widget _actionChip({
    Key? key,
    required String label,
    required IconData icon,
    required VoidCallback onTap,
    bool active = false,
  }) {
    return Padding(
      padding: const EdgeInsets.only(right: 5),
      child: InkWell(
        key: key,
        onTap: onTap,
        borderRadius: BorderRadius.circular(6),
        child: Container(
          constraints: const BoxConstraints(minHeight: 30),
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
          decoration: BoxDecoration(
            color: active ? t.turquoiseSoft : t.bgElevated,
            borderRadius: BorderRadius.circular(6),
            border: Border.all(
              color: active ? t.turquoise : t.border,
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 14,
                color: active ? t.turquoise : t.textSecondary,
              ),
              const SizedBox(width: 4),
              Text(
                label,
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w600,
                  color: active ? t.turquoise : t.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
