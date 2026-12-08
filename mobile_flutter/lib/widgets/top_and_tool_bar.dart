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
                                'PixelForge',
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: isNarrow ? 12 : 13,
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
                          key: const Key('btn-new-project'),
                          icon: Icons.note_add_outlined,
                          tooltip: 'Novo Projeto',
                          onTap: () => _showNewProjectDialog(context),
                        ),
                        _topIconBtn(
                          key: const Key('btn-pxforge-io'),
                          icon: Icons.import_export,
                          tooltip:
                              'Exportar / Abrir .pxforge / GIF / Spritesheet / .ase',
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
                          key: const Key('btn-mobile-pixel-perfect'),
                          icon: Icons.auto_fix_normal,
                          tooltip: c.pixelPerfect
                              ? 'Pixel Perfect: ON (Remove "L" duplos)'
                              : 'Pixel Perfect: OFF',
                          active: c.pixelPerfect,
                          onTap: c.togglePixelPerfect,
                        ),
                        _topIconBtn(
                          key: const Key('btn-mobile-tilemap'),
                          icon: Icons.apps_rounded,
                          tooltip: c.tilemapMode
                              ? 'Tilemap 3×3: ON (Textura Contínua)'
                              : 'Tilemap 3×3: OFF',
                          active: c.tilemapMode,
                          onTap: c.toggleTilemapMode,
                        ),
                        _topIconBtn(
                          key: const Key('btn-mobile-finger-loupe'),
                          icon: Icons.search_rounded,
                          tooltip: c.showFingerLoupe
                              ? 'Lupa de Dedo: ON'
                              : 'Lupa de Dedo: OFF',
                          active: c.showFingerLoupe,
                          onTap: c.toggleFingerLoupe,
                        ),
                        _topIconBtn(
                          key: const Key('btn-toggle-timeline'),
                          icon: Icons.movie_filter_outlined,
                          tooltip: _timelineCollapsed
                              ? 'Mostrar Timeline'
                              : 'Ocultar Timeline',
                          active: !_timelineCollapsed,
                          onTap: () => _refreshUi(
                            () => _timelineCollapsed = !_timelineCollapsed,
                          ),
                        ),
                        _topIconBtn(
                          key: const Key('btn-toggle-inspector'),
                          icon: _inspectorCollapsed
                              ? Icons.expand_less
                              : Icons.expand_more,
                          tooltip: _inspectorCollapsed
                              ? 'Expandir Painel Inferior'
                              : 'Recolher Painel Inferior (Mais Área de Desenho)',
                          active: !_inspectorCollapsed,
                          onTap: () => _refreshUi(
                            () => _inspectorCollapsed = !_inspectorCollapsed,
                          ),
                        ),
                        _topIconBtn(
                          key: const Key('btn-theme'),
                          icon: c.isDarkTheme
                              ? Icons.light_mode
                              : Icons.dark_mode,
                          tooltip: c.isDarkTheme
                              ? 'Mudar para Tema Claro'
                              : 'Mudar para Tema Escuro',
                          onTap: c.toggleTheme,
                        ),
                        _topIconBtn(
                          key: const Key('btn-mobile-help'),
                          icon: Icons.help_outline,
                          tooltip: 'Central de Ajuda & Tutoriais',
                          onTap: () => _showMobileHelpDialog(context),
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
                _modeChip('Draw', WorkspaceMode.draw, Icons.brush, 0),
                const SizedBox(width: 5),
                _modeChip(
                    'Animate', WorkspaceMode.animate, Icons.movie_outlined, 1),
                const SizedBox(width: 5),
                _modeChip('Assist', WorkspaceMode.assist, Icons.auto_awesome, 2),
                const SizedBox(width: 10),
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
                _toolButton(MobileToolId.line, Icons.horizontal_rule, 'Linha'),
                _toolButton(
                    MobileToolId.rectangle, Icons.crop_square, 'Retângulo'),
                _toolButton(
                    MobileToolId.ellipse, Icons.circle_outlined, 'Elipse'),
                _toolButton(
                    MobileToolId.selectRect, Icons.select_all, 'Seleção'),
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
                  if (c.hasSelection)
                    _actionChip(
                      key: const Key('btn-mobile-sel-clear'),
                      label: 'Desmarcar',
                      icon: Icons.deselect,
                      onTap: c.clearSelection,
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
