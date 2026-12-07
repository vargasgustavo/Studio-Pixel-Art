part of '../main.dart';

extension _BottomInspectorExt on _PixelForgeMobileHomeState {
  Widget _buildBottomInspector(BuildContext context) {
    final mq = MediaQuery.of(context);
    final usableHeight =
        mq.size.height - mq.padding.top - mq.padding.bottom - mq.viewInsets.bottom;
    if (usableHeight < 290) {
      return const SizedBox.shrink();
    }
    final isCompactHeight = usableHeight < 480;
    final inspectorHeight =
        isCompactHeight ? math.max(106.0, usableHeight * 0.32) : 178.0;

    return Container(
      height: inspectorHeight,
      decoration: BoxDecoration(
        color: widget.bgPanel,
        border: Border(top: BorderSide(color: widget.borderCol)),
      ),
      child: Column(
        children: [
          // 1. DESTAQUE: Barra Rápida Imagem Real -> Pixel Art & PDI Completo (5 perfis + K-Means++)
          if (!isCompactHeight)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: const BoxDecoration(
                color: Color(0x1AF59E0B),
                border: Border(
                  bottom: BorderSide(color: Color(0x55F59E0B)),
                ),
              ),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    const Icon(Icons.auto_awesome,
                        size: 13, color: Color(0xFFF59E0B)),
                    const SizedBox(width: 4),
                    const Text(
                      'DESTAQUE • Imagem Real → Pixel Art:',
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFFF59E0B),
                      ),
                    ),
                    const SizedBox(width: 6),
                    _actionChip(
                      label: 'Importar Imagem',
                      icon: Icons.add_photo_alternate_outlined,
                      active: c.hasReferenceImage,
                      onTap: () => c.loadSampleRealImage('portrait',
                          displayMode: ReferenceDisplayMode.both),
                    ),
                    if (c.hasReferenceImage) ...[
                      _actionChip(
                        label: 'Enquadrar',
                        icon: Icons.crop,
                        active: true,
                        onTap: () => _showMobileImageCropDialog(context),
                      ),
                      _actionChip(
                        key: const Key('pdi-preset-clean_sprite'),
                        label: 'Sprite Limpo',
                        icon: Icons.cleaning_services_outlined,
                        active: c.referencePresetId == 'clean_sprite',
                        onTap: () => c.applyReferencePreset('clean_sprite'),
                      ),
                      _actionChip(
                        key: const Key('pdi-preset-cutout_sprite'),
                        label: 'Sem Fundo + Borda',
                        icon: Icons.content_cut,
                        active: c.referencePresetId == 'cutout_sprite',
                        onTap: () => c.applyReferencePreset('cutout_sprite'),
                      ),
                      _actionChip(
                        key: const Key('pdi-preset-retro_16bit'),
                        label: '16-Bit Atkinson',
                        icon: Icons.blur_on,
                        active: c.referencePresetId == 'retro_16bit',
                        onTap: () => c.applyReferencePreset('retro_16bit'),
                      ),
                      _actionChip(
                        key: const Key('pdi-preset-classic_8bit'),
                        label: '8-Bit Bayer 4×4',
                        icon: Icons.grid_4x4,
                        active: c.referencePresetId == 'classic_8bit',
                        onTap: () => c.applyReferencePreset('classic_8bit'),
                      ),
                      _actionChip(
                        key: const Key('pdi-preset-lineart_guide'),
                        label: 'Lineart Edge',
                        icon: Icons.gesture,
                        active: c.referencePresetId == 'lineart_guide',
                        onTap: () => c.applyReferencePreset('lineart_guide'),
                      ),
                      _actionChip(
                        key: const Key('btn-extract-kmeans'),
                        label: 'Extrair K-Means++',
                        icon: Icons.palette_outlined,
                        onTap: c.extractReferencePaletteToStudio,
                      ),
                      _actionChip(
                        label: 'Do Lado',
                        icon: Icons.view_sidebar_outlined,
                        active: c.referenceDisplayMode ==
                            ReferenceDisplayMode.sideBySide,
                        onTap: () => c.setReferenceDisplayMode(
                            ReferenceDisplayMode.sideBySide),
                      ),
                      _actionChip(
                        label: 'Por Baixo',
                        icon: Icons.flip_to_back,
                        active: c.referenceDisplayMode ==
                            ReferenceDisplayMode.underlay,
                        onTap: () => c.setReferenceDisplayMode(
                            ReferenceDisplayMode.underlay),
                      ),
                      _actionChip(
                        label: '+ Camada',
                        icon: Icons.layers,
                        active: true,
                        onTap: c.applyReferenceAsEditableLayer,
                      ),
                    ],
                  ],
                ),
              ),
            ),
          // Inspector Tab Bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              border: Border(bottom: BorderSide(color: widget.borderCol)),
            ),
            child: Row(
              children: [
                _inspectorTabBtn(
                    0, 'Camadas (${c.document.layers.length})', Icons.layers),
                const SizedBox(width: 6),
                _inspectorTabBtn(
                    1,
                    'Paleta (${c.activePalette.colors.length})',
                    Icons.palette_outlined),
                const SizedBox(width: 6),
                _inspectorTabBtn(
                    2, 'Assistentes Inteligentes', Icons.auto_awesome),
              ],
            ),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              child: _bottomInspectorTab == 0
                  ? _buildLayersInspector()
                  : _bottomInspectorTab == 1
                      ? _buildPaletteInspector()
                      : _buildAssistantsInspector(),
            ),
          ),
        ],
      ),
    );
  }

  Widget _inspectorTabBtn(int idx, String title, IconData icon) {
    final active = _bottomInspectorTab == idx;
    return Expanded(
      child: InkWell(
        key: Key('inspector-tab-$idx'),
        onTap: () => _refreshUi(() => _bottomInspectorTab = idx),
        borderRadius: BorderRadius.circular(5),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 4),
          decoration: BoxDecoration(
            color: active ? widget.bgElevated : Colors.transparent,
            borderRadius: BorderRadius.circular(5),
            border: Border.all(
              color: active ? const Color(0xFFF59E0B) : Colors.transparent,
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 13,
                color: active ? const Color(0xFFF59E0B) : widget.textSecondary,
              ),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  title,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    color:
                        active ? const Color(0xFFF59E0B) : widget.textSecondary,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildLayersInspector() {
    return Row(
      children: [
        Expanded(
          child: ListView.separated(
            itemCount: c.document.layers.length,
            separatorBuilder: (_, _) => const SizedBox(height: 4),
            itemBuilder: (_, idx) {
              final layer = c.document.layers[idx];
              final selected = layer.id == c.activeLayerId;
              return InkWell(
                onTap: () => c.selectLayer(layer.id),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                  decoration: BoxDecoration(
                    color: selected
                        ? const Color(0x22F59E0B)
                        : widget.bgElevated,
                    borderRadius: BorderRadius.circular(5),
                    border: Border.all(
                      color: selected
                          ? const Color(0xFFF59E0B)
                          : widget.borderCol,
                    ),
                  ),
                  child: Row(
                    children: [
                      InkWell(
                        onTap: () => c.toggleLayerVisibility(layer.id),
                        child: Icon(
                          layer.visible
                              ? Icons.visibility
                              : Icons.visibility_off,
                          size: 15,
                          color: widget.textSecondary,
                        ),
                      ),
                      const SizedBox(width: 6),
                      InkWell(
                        onTap: () => c.toggleLayerLock(layer.id),
                        child: Icon(
                          layer.locked ? Icons.lock : Icons.lock_open,
                          size: 14,
                          color: widget.textSecondary,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          layer.name,
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: widget.textPrimary,
                          ),
                        ),
                      ),
                      Text(
                        '${layer.opacity}%',
                        style: TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 10,
                          color: widget.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(width: 8),
        SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              _actionChip(
                label: '+ Camada',
                icon: Icons.add,
                onTap: c.addLayer,
              ),
              const SizedBox(height: 4),
              _actionChip(
                label: 'Limpar',
                icon: Icons.cleaning_services_outlined,
                onTap: c.clearActiveCel,
              ),
              const SizedBox(height: 4),
              _actionChip(
                label: 'Excluir',
                icon: Icons.delete_outline,
                onTap: c.removeActiveLayer,
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildPaletteInspector() {
    return Column(
      children: [
        Expanded(
          child: GridView.builder(
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 8,
              crossAxisSpacing: 5,
              mainAxisSpacing: 5,
              childAspectRatio: 1.5,
            ),
            itemCount: c.activePalette.colors.length,
            itemBuilder: (_, idx) {
              final swatch = c.activePalette.colors[idx];
              final isPrimary = swatch == c.primaryColor;
              final isSecondary = swatch == c.secondaryColor;
              return InkWell(
                onTap: () => c.setPrimaryColor(swatch),
                onLongPress: () => c.setSecondaryColor(swatch),
                child: Container(
                  decoration: BoxDecoration(
                    color: swatch.toColor(),
                    borderRadius: BorderRadius.circular(4),
                    border: Border.all(
                      color: isPrimary
                          ? const Color(0xFFF59E0B)
                          : isSecondary
                              ? const Color(0xFF38BDF8)
                              : widget.borderCol,
                      width: (isPrimary || isSecondary) ? 2.0 : 1.0,
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 4),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              _actionChip(
                label: 'Círculo Cromático',
                icon: Icons.color_lens_outlined,
                active: true,
                onTap: () => _showChromaticWheelDialog(context),
              ),
              const SizedBox(width: 4),
              for (final preset in c.palettes)
                Padding(
                  padding: const EdgeInsets.only(right: 4),
                  child: InkWell(
                    onTap: () => c.selectPalette(preset.id),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 6, vertical: 3),
                      decoration: BoxDecoration(
                        color: c.document.activePaletteId == preset.id
                            ? const Color(0x28F59E0B)
                            : widget.bgElevated,
                        borderRadius: BorderRadius.circular(4),
                        border: Border.all(
                          color: c.document.activePaletteId == preset.id
                              ? const Color(0xFFF59E0B)
                              : widget.borderCol,
                        ),
                      ),
                      child: Text(
                        preset.name,
                        style: TextStyle(
                          fontSize: 9.5,
                          color: c.document.activePaletteId == preset.id
                              ? const Color(0xFFF59E0B)
                              : widget.textSecondary,
                        ),
                      ),
                    ),
                  ),
                ),
              const SizedBox(width: 4),
              _actionChip(
                label: 'Trocar Cor Global',
                icon: Icons.find_replace,
                onTap: c.replaceColorGlobal,
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildAssistantsInspector() {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                _actionChip(
                  label: 'Importar Imagem → Pixel Art',
                  icon: Icons.add_photo_alternate_outlined,
                  active: c.hasReferenceImage,
                  onTap: () => c.loadSampleRealImage('portrait',
                      displayMode: ReferenceDisplayMode.both),
                ),
                if (c.hasReferenceImage) ...[
                  _actionChip(
                    label: 'Enquadrar Recorte',
                    icon: Icons.crop,
                    active: true,
                    onTap: () => _showMobileImageCropDialog(context),
                  ),
                  _actionChip(
                    label: 'Do Lado',
                    icon: Icons.view_sidebar_outlined,
                    active: c.referenceDisplayMode ==
                        ReferenceDisplayMode.sideBySide,
                    onTap: () => c.setReferenceDisplayMode(
                        ReferenceDisplayMode.sideBySide),
                  ),
                  _actionChip(
                    label: 'Por Baixo',
                    icon: Icons.flip_to_back,
                    active: c.referenceDisplayMode ==
                        ReferenceDisplayMode.underlay,
                    onTap: () => c.setReferenceDisplayMode(
                        ReferenceDisplayMode.underlay),
                  ),
                  _actionChip(
                    label: 'Ambos',
                    icon: Icons.dashboard_customize_outlined,
                    active:
                        c.referenceDisplayMode == ReferenceDisplayMode.both,
                    onTap: () =>
                        c.setReferenceDisplayMode(ReferenceDisplayMode.both),
                  ),
                  _actionChip(
                    label: c.referenceSourceMode ==
                            ReferenceSourceMode.pixelated
                        ? 'Ver Original'
                        : 'Ver Pixel Art',
                    icon: Icons.compare,
                    onTap: () => c.setReferenceSourceMode(
                      c.referenceSourceMode == ReferenceSourceMode.pixelated
                          ? ReferenceSourceMode.original
                          : ReferenceSourceMode.pixelated,
                    ),
                  ),
                  _actionChip(
                    label: '+ Camada Editável',
                    icon: Icons.layers,
                    active: true,
                    onTap: c.applyReferenceAsEditableLayer,
                  ),
                  _actionChip(
                    label: 'Remover Ref',
                    icon: Icons.close,
                    onTap: c.clearReferenceImage,
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 6),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                DropdownButton<SilhouetteCategory>(
                  value: _selectedCategory,
                  isDense: true,
                  underline: const SizedBox.shrink(),
                  items: const [
                    DropdownMenuItem(
                        value: SilhouetteCategory.humanoid,
                        child: Text('Humanoide', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.creature,
                        child: Text('Criatura', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.weapon,
                        child: Text('Arma/Espada', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.tree,
                        child: Text('Árvore', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.item,
                        child: Text('Item/Poção', style: TextStyle(fontSize: 11))),
                  ],
                  onChanged: (val) {
                    if (val != null) {
                      _refreshUi(() => _selectedCategory = val);
                    }
                  },
                ),
                const SizedBox(width: 6),
                _actionChip(
                  label: 'Gerar Silhueta',
                  icon: Icons.person_outline,
                  active: true,
                  onTap: () => c.generateSilhouette(_selectedCategory),
                ),
                _actionChip(
                  label: 'Sombrear',
                  icon: Icons.wb_sunny_outlined,
                  onTap: () => c.applyDirectionalShading(_selectedLight),
                ),
                _actionChip(
                  label: 'Diagnosticar',
                  icon: Icons.manage_search,
                  onTap: c.runDiagnostics,
                ),
                _actionChip(
                  label: 'Auto-Corrigir',
                  icon: Icons.auto_fix_high,
                  onTap: c.autoFixPixelIssues,
                ),
              ],
            ),
          ),
          const SizedBox(height: 6),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                DropdownButton<String>(
                  value: _selectedAnimTemplate,
                  isDense: true,
                  underline: const SizedBox.shrink(),
                  items: const [
                    DropdownMenuItem(
                        value: 'walk',
                        child: Text('Ciclo: Walk', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: 'idle',
                        child: Text('Ciclo: Idle', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: 'run',
                        child: Text('Ciclo: Run', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: 'jump',
                        child: Text('Ciclo: Jump', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: 'attack',
                        child:
                            Text('Ciclo: Attack', style: TextStyle(fontSize: 11))),
                    DropdownMenuItem(
                        value: 'hit',
                        child: Text('Ciclo: Hit', style: TextStyle(fontSize: 11))),
                  ],
                  onChanged: (val) {
                    if (val != null) {
                      _refreshUi(() => _selectedAnimTemplate = val);
                    }
                  },
                ),
                const SizedBox(width: 6),
                _actionChip(
                  label: 'Gerar Ciclo 4f',
                  icon: Icons.movie_creation_outlined,
                  active: true,
                  onTap: () => c.applyAnimationTemplate(_selectedAnimTemplate),
                ),
                _actionChip(
                  label: '+ In-Between',
                  icon: Icons.linear_scale,
                  onTap: c.insertInBetweenFrame,
                ),
                _actionChip(
                  label: 'Estabilizar Pés',
                  icon: Icons.vertical_align_bottom,
                  onTap: c.stabilizeAnimationGroundLine,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
