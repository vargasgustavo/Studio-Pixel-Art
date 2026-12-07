part of '../main.dart';

extension _TopAndToolBarExt on _PixelForgeMobileHomeState {
  Widget _buildTopBar(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: widget.bgPanel,
        border: Border(bottom: BorderSide(color: widget.borderCol)),
      ),
      child: Row(
        children: [
          InkWell(
            key: const Key('btn-replay-mobile-splash'),
            onTap: () => _refreshUi(() => _isSplashOpen = true),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 22,
                  height: 22,
                  decoration: BoxDecoration(
                    color: const Color(0xFF0A0710),
                    borderRadius: BorderRadius.circular(5),
                    border: Border.all(
                      color: const Color(0xFFF43F5E),
                      width: 1,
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
                const SizedBox(width: 7),
                Text(
                  'PixelForge',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 13,
                    color: widget.textPrimary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          InkWell(
            key: const Key('btn-expand-canvas'),
            onTap: () => _showResizeCanvasDialog(context),
            borderRadius: BorderRadius.circular(99),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: widget.bgElevated,
                borderRadius: BorderRadius.circular(99),
                border: Border.all(color: widget.borderCol),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    '${c.width}×${c.height}px',
                    key: const Key('canvas-dimensions-pill'),
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontWeight: FontWeight.w700,
                      fontSize: 11,
                      color: Color(0xFFF59E0B),
                    ),
                  ),
                  const SizedBox(width: 4),
                  Icon(Icons.open_in_full,
                      size: 11, color: widget.textSecondary),
                ],
              ),
            ),
          ),
          const SizedBox(width: 8),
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
                      tooltip: 'Exportar / .pxforge / GIF / Spritesheet / Autosave',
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
                      key: const Key('btn-theme'),
                      icon: c.isDarkTheme ? Icons.light_mode : Icons.dark_mode,
                      tooltip: 'Alternar Tema',
                      onTap: c.toggleTheme,
                    ),
                    _topIconBtn(
                      key: const Key('btn-mobile-help'),
                      icon: Icons.help_outline,
                      tooltip: 'Central de Ajuda & Tutoriais',
                      active: true,
                      onTap: () => _showMobileHelpDialog(context),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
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
      padding: const EdgeInsets.only(left: 3),
      child: InkWell(
        key: key,
        onTap: enabled ? onTap : null,
        borderRadius: BorderRadius.circular(5),
        child: Container(
          padding: const EdgeInsets.all(5),
          decoration: BoxDecoration(
            color: active
                ? const Color(0x28F59E0B)
                : widget.bgElevated.withValues(alpha: enabled ? 1.0 : 0.4),
            borderRadius: BorderRadius.circular(5),
            border: Border.all(
              color: active ? const Color(0xFFF59E0B) : widget.borderCol,
            ),
          ),
          child: Icon(
            icon,
            size: 15,
            color: active
                ? const Color(0xFFF59E0B)
                : (enabled
                    ? widget.textPrimary
                    : widget.textSecondary.withValues(alpha: 0.4)),
          ),
        ),
      ),
    );
  }

  Widget _buildModeAndToolBar(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: widget.bgPanel,
        border: Border(bottom: BorderSide(color: widget.borderCol)),
      ),
      child: Column(
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                _modeChip('Draw', WorkspaceMode.draw, Icons.brush, 0),
                const SizedBox(width: 4),
                _modeChip(
                    'Animate', WorkspaceMode.animate, Icons.movie_outlined, 1),
                const SizedBox(width: 4),
                _modeChip('Assist', WorkspaceMode.assist, Icons.auto_awesome, 2),
                const SizedBox(width: 10),
                for (final sz in [1, 2, 4])
                  Padding(
                    padding: const EdgeInsets.only(left: 3),
                    child: InkWell(
                      onTap: () => c.setBrushSize(sz),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 6, vertical: 3),
                        decoration: BoxDecoration(
                          color: c.brushSize == sz
                              ? const Color(0x28F59E0B)
                              : widget.bgElevated,
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(
                            color: c.brushSize == sz
                                ? const Color(0xFFF59E0B)
                                : widget.borderCol,
                          ),
                        ),
                        child: Text(
                          '${sz}px',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: c.brushSize == sz
                                ? const Color(0xFFF59E0B)
                                : widget.textSecondary,
                          ),
                        ),
                      ),
                    ),
                  ),
                const SizedBox(width: 6),
                InkWell(
                  key: const Key('btn-swap-colors'),
                  onTap: c.swapColors,
                  child: Row(
                    children: [
                      Container(
                        width: 20,
                        height: 20,
                        decoration: BoxDecoration(
                          color: c.primaryColor.toColor(),
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(color: Colors.white, width: 1.5),
                        ),
                      ),
                      const SizedBox(width: 2),
                      Container(
                        width: 16,
                        height: 16,
                        decoration: BoxDecoration(
                          color: c.secondaryColor.toColor(),
                          borderRadius: BorderRadius.circular(3),
                          border: Border.all(
                              color: const Color(0xFF38BDF8), width: 1.5),
                        ),
                      ),
                      const SizedBox(width: 2),
                      Icon(Icons.swap_horiz,
                          size: 14, color: widget.textSecondary),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 5),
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
                _toolButton(MobileToolId.move, Icons.open_with, 'Mover'),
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
        });
      },
      borderRadius: BorderRadius.circular(5),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: active ? const Color(0x28F59E0B) : widget.bgElevated,
          borderRadius: BorderRadius.circular(5),
          border: Border.all(
            color: active ? const Color(0xFFF59E0B) : widget.borderCol,
          ),
        ),
        child: Row(
          children: [
            Icon(
              icon,
              size: 13,
              color: active ? const Color(0xFFF59E0B) : widget.textSecondary,
            ),
            const SizedBox(width: 4),
            Text(
              label,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: active ? const Color(0xFFF59E0B) : widget.textSecondary,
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
      padding: const EdgeInsets.only(right: 4),
      child: InkWell(
        key: Key('tool-${id.name}'),
        onTap: () => c.setActiveTool(id),
        borderRadius: BorderRadius.circular(5),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
          decoration: BoxDecoration(
            color: selected ? const Color(0x28F59E0B) : widget.bgElevated,
            borderRadius: BorderRadius.circular(5),
            border: Border.all(
              color: selected ? const Color(0xFFF59E0B) : widget.borderCol,
            ),
          ),
          child: Row(
            children: [
              Icon(
                icon,
                size: 14,
                color:
                    selected ? const Color(0xFFF59E0B) : widget.textSecondary,
              ),
              const SizedBox(width: 4),
              Text(
                label,
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  color: selected
                      ? const Color(0xFFF59E0B)
                      : widget.textSecondary,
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
      padding: const EdgeInsets.only(right: 4),
      child: InkWell(
        key: key,
        onTap: onTap,
        borderRadius: BorderRadius.circular(5),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 5),
          decoration: BoxDecoration(
            color: active ? const Color(0x2238BDF8) : widget.bgElevated,
            borderRadius: BorderRadius.circular(5),
            border: Border.all(
              color: active ? const Color(0xFF38BDF8) : widget.borderCol,
            ),
          ),
          child: Row(
            children: [
              Icon(
                icon,
                size: 13,
                color: active ? const Color(0xFF38BDF8) : widget.textSecondary,
              ),
              const SizedBox(width: 3),
              Text(
                label,
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                  color:
                      active ? const Color(0xFF38BDF8) : widget.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
