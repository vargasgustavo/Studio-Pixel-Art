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
                          tooltip: '${c.tr('Desfazer', 'Undo')} (${c.undoCount})',
                          enabled: c.canUndo,
                          onTap: c.undo,
                        ),
                        _topIconBtn(
                          key: const Key('btn-redo'),
                          icon: Icons.redo,
                          tooltip: '${c.tr('Refazer', 'Redo')} (${c.redoCount})',
                          enabled: c.canRedo,
                          onTap: c.redo,
                        ),
                        _topIconBtn(
                          key: const Key('btn-mobile-command-search'),
                          icon: Icons.search_rounded,
                          tooltip: c.tr(
                            'Busca Rápida de Comandos (Selout, FX, Spray, Retrô...)',
                            'Quick Command Search (Selout, FX, Spray, Retro...)',
                          ),
                          onTap: () => _showMobileCommandPaletteDialog(context),
                        ),
                        _topIconBtn(
                          key: const Key('btn-pxforge-io'),
                          icon: Icons.ios_share_rounded,
                          tooltip: c.tr(
                            'Exportar PNG / GIF / Folha de Sprites / Salvar .pxforge',
                            'Export PNG / GIF / Spritesheet / Save .pxforge',
                          ),
                          active: true,
                          onTap: () => _showPxForgeDialog(context),
                        ),
                        _topIconBtn(
                          key: const Key('btn-mobile-help'),
                          icon: Icons.help_outline,
                          tooltip: c.tr(
                            'Central de Ajuda & Tutoriais',
                            'Help Center & Tutorials',
                          ),
                          onTap: () => _showMobileHelpDialog(context),
                        ),
                        _topIconBtn(
                          key: const Key('btn-mobile-more-menu'),
                          icon: Icons.tune_rounded,
                          tooltip: c.tr(
                            'Opções do Estúdio (Novo, Idioma, Grade, Lupa, Tema...)',
                            'Studio Options (New, Language, Grid, Loupe, Theme...)',
                          ),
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
                _modeChip(c.tr('Desenhar', 'Draw'), WorkspaceMode.draw, Icons.brush, 1),
                const SizedBox(width: 4),
                _modeChip(c.tr('Animar', 'Animate'), WorkspaceMode.animate,
                    Icons.movie_outlined, 0),
                const SizedBox(width: 4),
                _modeChip(c.tr('Foto & IA', 'Photo & AI'), WorkspaceMode.assist,
                    Icons.auto_awesome, 2),
                const SizedBox(width: 8),
                _quickTogglePill(
                  key: const Key('btn-mobile-locale-pill'),
                  label: localeShortCode(c.locale),
                  tooltip: c.tr(
                    'Idioma: Português (Brasil) — Toque para mudar para Inglês',
                    'Language: English (US) — Tap to switch to Portuguese',
                  ),
                  active: c.isEnglish,
                  onTap: c.toggleLocale,
                ),
                const SizedBox(width: 4),
                _quickTogglePill(
                  key: const Key('btn-mobile-pixel-perfect'),
                  label: 'PP',
                  tooltip: c.tr('Traço Perfeito (Pixel Perfect)', 'Pixel Perfect Stroke'),
                  active: c.pixelPerfect,
                  onTap: c.togglePixelPerfect,
                ),
                const SizedBox(width: 4),
                _quickTogglePill(
                  key: const Key('btn-mobile-tilemap'),
                  label: '3×3',
                  tooltip: c.tr('Modo Mosaico 3×3', 'Tilemap 3×3 Mode'),
                  active: c.tilemapMode,
                  onTap: c.toggleTilemapMode,
                ),
                const SizedBox(width: 4),
                _quickTogglePill(
                  key: const Key('btn-toggle-timeline'),
                  label: c.tr('Quadros', 'Frames'),
                  tooltip: _timelineCollapsed
                      ? c.tr('Mostrar Linha do Tempo', 'Show Timeline')
                      : c.tr('Ocultar Linha do Tempo', 'Hide Timeline'),
                  active: !_timelineCollapsed,
                  onTap: () =>
                      _refreshUi(() => _timelineCollapsed = !_timelineCollapsed),
                ),
                const SizedBox(width: 4),
                _quickTogglePill(
                  key: const Key('btn-toggle-inspector'),
                  label: _inspectorCollapsed
                      ? c.tr('Painel ↑', 'Panel ↑')
                      : c.tr('Painel ↓', 'Panel ↓'),
                  tooltip: _inspectorCollapsed
                      ? c.tr('Expandir Painel Inferior', 'Expand Bottom Panel')
                      : c.tr('Recolher Painel Inferior', 'Collapse Bottom Panel'),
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
                _toolButton(MobileToolId.pencil, Icons.edit, c.tr('Lápis', 'Pencil')),
                _toolButton(MobileToolId.eraser, Icons.cleaning_services,
                    c.tr('Borracha', 'Eraser')),
                _toolButton(MobileToolId.eyedropper, Icons.colorize,
                    c.tr('Conta-gotas', 'Eyedropper')),
                _toolButton(MobileToolId.fill, Icons.format_color_fill,
                    c.tr('Balde', 'Bucket')),
                _toolButton(MobileToolId.gradient, Icons.gradient,
                    c.tr('Gradiente', 'Gradient')),
                _toolButton(MobileToolId.line, Icons.horizontal_rule,
                    c.tr('Linha', 'Line')),
                _toolButton(
                    MobileToolId.curve, Icons.gesture, c.tr('Curva', 'Curve')),
                _toolButton(MobileToolId.rectangle, Icons.crop_square,
                    c.tr('Retângulo', 'Rectangle')),
                _toolButton(MobileToolId.ellipse, Icons.circle_outlined,
                    c.tr('Elipse', 'Ellipse')),
                _toolButton(MobileToolId.polygon, Icons.hexagon_outlined,
                    c.tr('Polígono', 'Polygon')),
                _toolButton(
                    MobileToolId.text, Icons.title, c.tr('Texto', 'Text')),
                _toolButton(MobileToolId.selectRect, Icons.select_all,
                    c.tr('Seleção', 'Select')),
                _toolButton(MobileToolId.lasso, Icons.gesture_outlined,
                    c.tr('Laço', 'Lasso')),
                _toolButton(MobileToolId.magicWand, Icons.auto_fix_high,
                    c.tr('Varinha', 'Magic Wand')),
                _toolButton(
                    MobileToolId.move, Icons.open_with, c.tr('Mover', 'Move')),
                if (c.hasSelection || c.hasSelectionClipboard) ...[
                  const SizedBox(width: 6),
                  if (c.hasSelection) ...[
                    _actionChip(
                      key: const Key('btn-mobile-sel-copy'),
                      label: c.tr('Copiar', 'Copy'),
                      icon: Icons.content_copy,
                      active: true,
                      onTap: c.copySelection,
                    ),
                    _actionChip(
                      key: const Key('btn-mobile-sel-cut'),
                      label: c.tr('Recortar', 'Cut'),
                      icon: Icons.content_cut,
                      onTap: c.cutSelection,
                    ),
                    _actionChip(
                      key: const Key('btn-mobile-sel-delete'),
                      label: c.tr('Apagar Sel.', 'Delete Sel.'),
                      icon: Icons.delete_outline,
                      onTap: c.deleteSelection,
                    ),
                  ],
                  if (c.hasSelectionClipboard)
                    _actionChip(
                      key: const Key('btn-mobile-sel-paste'),
                      label: c.tr('Colar', 'Paste'),
                      icon: Icons.content_paste,
                      active: true,
                      onTap: c.pasteSelection,
                    ),
                  if (c.hasSelection) ...[
                    _actionChip(
                      key: const Key('btn-mobile-sel-invert'),
                      label: c.selectionInverted
                          ? c.tr('Inv: ATIVO', 'Inv: ON')
                          : c.tr('Inverter', 'Invert'),
                      icon: Icons.flip_to_front,
                      active: c.selectionInverted,
                      onTap: c.invertSelection,
                    ),
                    _actionChip(
                      key: const Key('btn-mobile-sel-clear'),
                      label: c.tr('Desmarcar', 'Deselect'),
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
                        ? c.tr('Fonte 3×5', 'Font 3×5')
                        : c.tr('Fonte 5×7', 'Font 5×7'),
                    icon: Icons.font_download_outlined,
                    onTap: () => c.setPixelTextOptions(
                      font: c.pixelTextFont == MobilePixelFontId.f3x5
                          ? MobilePixelFontId.f5x7
                          : MobilePixelFontId.f3x5,
                    ),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-text-outline'),
                    label: c.pixelTextOutline
                        ? c.tr('Borda: ON', 'Outline: ON')
                        : c.tr('Borda', 'Outline'),
                    icon: Icons.border_outer,
                    active: c.pixelTextOutline,
                    onTap: () => c.setPixelTextOptions(
                        outline: !c.pixelTextOutline),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-text-shadow'),
                    label: c.pixelTextShadow
                        ? c.tr('Sombra: ON', 'Shadow: ON')
                        : c.tr('Sombra', 'Shadow'),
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
                    label: c.gradientDither
                        ? c.tr('Pontilhado', 'Dither: ON')
                        : c.tr('Sólido', 'Solid'),
                    icon: Icons.grid_4x4,
                    active: c.gradientDither,
                    onTap: c.toggleGradientDither,
                  ),
                ],
                if (c.activeTool == MobileToolId.curve) ...[
                  const SizedBox(width: 4),
                  _actionChip(
                    key: const Key('btn-mobile-curve-bend'),
                    label: '${c.tr('Arco', 'Arc')} ${c.curveBendPercent}%',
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
                  label: c.panGestureMode
                      ? c.tr('Mão: ATIVA', 'Pan: ON')
                      : c.tr('Mover Tela', 'Pan'),
                  icon: Icons.pan_tool_outlined,
                  active: c.panGestureMode,
                  onTap: c.togglePanMode,
                ),
                _actionChip(
                  label: c.shapeFilled
                      ? c.tr('Cheio', 'Full')
                      : c.tr('Linha', 'Line'),
                  icon: Icons.format_shapes,
                  active: c.shapeFilled,
                  onTap: c.toggleShapeFilled,
                ),
                _actionChip(
                  key: const Key('btn-mobile-ink-mode'),
                  label: switch (c.brushInkMode) {
                    MobileBrushInkMode.normal => c.tr('Tinta: Normal', 'Ink: Normal'),
                    MobileBrushInkMode.shadeLighten => c.tr('Luz +', 'Lighten +'),
                    MobileBrushInkMode.shadeDarken => c.tr('Sombra -', 'Darken -'),
                    MobileBrushInkMode.dither50 => c.tr('Pont. 50%', 'Dith 50%'),
                    MobileBrushInkMode.dither25 => c.tr('Pont. 25%', 'Dith 25%'),
                    MobileBrushInkMode.dither75 => c.tr('Pont. 75%', 'Dith 75%'),
                    MobileBrushInkMode.spray => c.tr('Spray ${c.sprayDensity}%', 'Spray ${c.sprayDensity}%'),
                    MobileBrushInkMode.liveOutline => c.tr('Contorno Vivo', 'Live Outline'),
                    MobileBrushInkMode.colorEraser => c.tr('Apg. Cor', 'Color Erase'),
                  },
                  icon: Icons.gradient,
                  active: c.brushInkMode != MobileBrushInkMode.normal,
                  onTap: () {
                    const modes = MobileBrushInkMode.values;
                    final next = modes[(modes.indexOf(c.brushInkMode) + 1) % modes.length];
                    c.setBrushInkMode(next);
                  },
                ),
                if (c.brushInkMode == MobileBrushInkMode.spray)
                  _actionChip(
                    key: const Key('btn-mobile-spray-density'),
                    label: '${c.tr('Dens.', 'Dens.')} ${c.sprayDensity}%',
                    icon: Icons.grain,
                    active: true,
                    onTap: () {
                      const steps = [15, 35, 60, 85];
                      final next = steps[(steps.indexOf(c.sprayDensity) + 1) % steps.length];
                      c.setSprayDensity(next);
                    },
                  ),
                _actionChip(
                  key: const Key('btn-mobile-custom-brush'),
                  label: c.hasCustomBrush
                      ? c.tr('Carimbo: ATIVO', 'Stamp: ON')
                      : c.tr('Carimbo', 'Stamp'),
                  icon: Icons.approval_outlined,
                  active: c.hasCustomBrush,
                  onTap: c.hasCustomBrush
                      ? c.clearCustomBrush
                      : c.captureSelectionAsCustomBrush,
                ),
                _actionChip(
                  key: const Key('btn-mobile-builtin-stamp'),
                  label: c.activeBuiltinStampId != null
                      ? '★ ${c.tr(kBuiltinStampLibrary.firstWhere((s) => s.id == c.activeBuiltinStampId, orElse: () => kBuiltinStampLibrary.first).labelPt, kBuiltinStampLibrary.firstWhere((s) => s.id == c.activeBuiltinStampId, orElse: () => kBuiltinStampLibrary.first).labelEn)}'
                      : c.tr('Carimbos 16-Bit', '16-Bit Stamps'),
                  icon: Icons.auto_awesome_mosaic_outlined,
                  active: c.activeBuiltinStampId != null,
                  onTap: () => _showMobileStampPickerSheet(context),
                ),
                if (c.hasCustomBrush) ...[
                  _actionChip(
                    key: const Key('btn-mobile-stamp-rot90'),
                    label: '↻90°',
                    icon: Icons.rotate_right,
                    onTap: () => c.transformCustomBrush(MobileCustomBrushTransform.rotate90),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-stamp-fliph'),
                    label: '⇆H',
                    icon: Icons.flip,
                    onTap: () => c.transformCustomBrush(MobileCustomBrushTransform.flipH),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-stamp-scale2x'),
                    label: '2×',
                    icon: Icons.zoom_out_map,
                    onTap: () => c.transformCustomBrush(MobileCustomBrushTransform.scale2x),
                  ),
                ],
                _actionChip(
                  label: switch (c.symmetryMode) {
                    SymmetryMode.none => c.tr('Sim: Desl.', 'Sym: Off'),
                    SymmetryMode.horizontal => c.tr('Sim: H', 'Sym: H'),
                    SymmetryMode.vertical => c.tr('Sim: V', 'Sym: V'),
                    SymmetryMode.both => c.tr('Sim: HV', 'Sym: HV'),
                    SymmetryMode.radial4 => c.tr('Sim: Rad4', 'Sym: Rad4'),
                    SymmetryMode.radial8 => c.tr('Sim: Rad8', 'Sym: Rad8'),
                  },
                  icon: Icons.compare,
                  active: c.symmetryMode != SymmetryMode.none,
                  onTap: c.cycleSymmetryMode,
                ),
                if (c.symmetryMode != SymmetryMode.none) ...[
                  _actionChip(
                    key: const Key('btn-mobile-sym-left'),
                    label: c.tr('Eixo ◀', 'Axis ◀'),
                    icon: Icons.chevron_left,
                    onTap: () => c.setSymmetryAxis(
                      (c.symmetryAxisX ?? (c.width - 1) / 2.0) - 1,
                      c.symmetryAxisY,
                    ),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-sym-right'),
                    label: c.tr('Eixo ▶', 'Axis ▶'),
                    icon: Icons.chevron_right,
                    onTap: () => c.setSymmetryAxis(
                      (c.symmetryAxisX ?? (c.width - 1) / 2.0) + 1,
                      c.symmetryAxisY,
                    ),
                  ),
                ],
                _actionChip(
                  label: c.tr('Espelhar H', 'Flip H'),
                  icon: Icons.flip,
                  onTap: c.flipHorizontal,
                ),
                _actionChip(
                  label: c.tr('Espelhar V', 'Flip V'),
                  icon: Icons.flip_camera_android,
                  onTap: c.flipVertical,
                ),
                _actionChip(
                  label: '90°↻',
                  icon: Icons.rotate_right,
                  onTap: c.rotate90CW,
                ),
                _actionChip(
                  label: c.tr('Contorno', 'Outline'),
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
