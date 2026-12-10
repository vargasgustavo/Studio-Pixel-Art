part of '../main.dart';

extension _BottomInspectorExt on _PixelForgeMobileHomeState {
  Future<void> _handleImportRealImage(BuildContext context) async {
    final picked = await AndroidFileBridge.pickImage();
    if (!mounted) return;

    switch (picked.status) {
      case NativeIoStatus.ok:
        final file = picked.data!;
        await c.importRealImageBytes(
          file.bytes,
          file.name,
          displayMode: ReferenceDisplayMode.both,
        );
        return;
      case NativeIoStatus.cancelled:
        return;
      case NativeIoStatus.unavailable:
        // Fallback em ambiente sem Activity Android (ex.: testes automatizados / desktop preview)
        c.loadSampleRealImage('portrait', displayMode: ReferenceDisplayMode.both);
        return;
      case NativeIoStatus.error:
        c.statusMessage =
            'Falha ao abrir imagem da galeria: ${picked.errorMessage ?? "erro desconhecido"}';
        c.feedbackRevision++;
        _refreshUi(() {});
        return;
    }
  }

  Widget _buildBottomInspector(BuildContext context) {
    final mq = MediaQuery.of(context);
    final usableHeight =
        mq.size.height - mq.padding.top - mq.padding.bottom - mq.viewInsets.bottom;
    if (usableHeight < 290) {
      return const SizedBox.shrink();
    }
    final isCompactHeight = usableHeight < 480;
    final inspectorHeight = isCompactHeight
        ? math.max(106.0, usableHeight * 0.32)
        : (c.hasReferenceImage ? 214.0 : 162.0);

    return Container(
      height: inspectorHeight,
      decoration: BoxDecoration(
        color: t.bgPanel,
        border: Border(top: BorderSide(color: t.border)),
      ),
      child: Column(
        children: [
          // Barra de Referência aparece SOMENTE quando há foto ativa (zero poluição no canvas limpo!)
          if (!isCompactHeight && c.hasReferenceImage)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
              decoration: BoxDecoration(
                color: t.bgPanelHeader,
                border: Border(
                  bottom: BorderSide(color: t.border),
                ),
              ),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    Icon(Icons.image_outlined, size: 13, color: t.accent),
                    const SizedBox(width: 4),
                    Text(
                      'Foto → Pixel:',
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                        color: t.textPrimary,
                      ),
                    ),
                    const SizedBox(width: 6),
                    _actionChip(
                      key: const Key('btn-mobile-import-real-image'),
                      label: 'Trocar Foto',
                      icon: Icons.add_photo_alternate_outlined,
                      active: true,
                      onTap: () => unawaited(_handleImportRealImage(context)),
                    ),
                    _actionChip(
                      key: const Key('btn-mobile-import-sample-image'),
                      label: 'Exemplo',
                      icon: Icons.photo_library_outlined,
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
                        key: const Key('btn-mobile-draw-ref'),
                        label: 'Desenhar no Quadro',
                        icon: Icons.auto_fix_high,
                        active: true,
                        onTap: () => c.drawReferenceToCanvas(),
                      ),
                      _actionChip(
                        key: const Key('btn-mobile-autodraw-ref'),
                        label: 'Auto-Desenhar',
                        icon: Icons.play_arrow_rounded,
                        onTap: () => c.startAnimatedReferenceAutoDraw(),
                      ),
                      _actionChip(
                        key: const Key('btn-mobile-draw-3layers'),
                        label: '3 Camadas',
                        icon: Icons.layers,
                        onTap: () => c.drawReferenceToCanvas(
                          targetOverride:
                              MobileReferenceDrawTarget.separatedLayers,
                        ),
                      ),
                      _actionChip(
                        key: const Key('btn-mobile-ref-stamp-scale'),
                        label: 'Carimbo ${c.referenceStampScalePercent}%',
                        icon: Icons.photo_size_select_large,
                        active: c.referenceStampScalePercent < 100,
                        onTap: () {
                          const steps = [100, 75, 50, 25];
                          final idx = steps.indexOf(c.referenceStampScalePercent);
                          final next = steps[(idx + 1) % steps.length];
                          c.setReferenceStampSettings(scalePercent: next);
                        },
                      ),
                    ],
                  ],
                ),
              ),
            ),
          // Faixa Rápida da Paleta da Referência com Códigos #HEX clicáveis
          if (c.hasReferenceImage && c.referencePaletteBreakdown.isNotEmpty)
            Container(
              key: const Key('mobile-reference-hex-palette'),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: t.bgPanel,
                border: Border(bottom: BorderSide(color: t.border)),
              ),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    Icon(Icons.palette_outlined, size: 12, color: t.accent),
                    const SizedBox(width: 4),
                    Text(
                      'Paleta Ref (${c.referencePaletteBreakdown.length}):',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                        color: t.textPrimary,
                      ),
                    ),
                    const SizedBox(width: 5),
                    InkWell(
                      key: const Key('btn-mobile-copy-all-ref-hex'),
                      onTap: () {
                        final allHex = c.referencePaletteBreakdown
                            .map((s) => s.hex)
                            .join(', ');
                        Clipboard.setData(ClipboardData(text: allHex));
                        c.statusMessage =
                            'Copiados ${c.referencePaletteBreakdown.length} códigos #HEX da referência!';
                        c.feedbackRevision++;
                        _refreshUi(() {});
                      },
                      borderRadius: BorderRadius.circular(5),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 6, vertical: 3),
                        margin: const EdgeInsets.only(right: 5),
                        decoration: BoxDecoration(
                          color: t.accentSoft,
                          borderRadius: BorderRadius.circular(5),
                          border: Border.all(color: t.accentBorder),
                        ),
                        child: Text(
                          'Copiar #HEX',
                          style: TextStyle(
                            fontSize: 9.5,
                            fontWeight: FontWeight.bold,
                            color: t.accent,
                          ),
                        ),
                      ),
                    ),
                    for (final sw in c.referencePaletteBreakdown)
                      Padding(
                        padding: const EdgeInsets.only(right: 4),
                        child: InkWell(
                          key: Key('mobile-ref-hex-${sw.hex}'),
                          onTap: () {
                            c.setPrimaryColor(sw.rgba);
                            Clipboard.setData(ClipboardData(text: sw.hex));
                            c.statusMessage =
                                'Cor Primária ${sw.hex} (${sw.percentage}%) — #HEX copiado!';
                            c.feedbackRevision++;
                            _refreshUi(() {});
                          },
                          onLongPress: () {
                            c.setSecondaryColor(sw.rgba);
                            Clipboard.setData(ClipboardData(text: sw.hex));
                            c.statusMessage =
                                'Cor Secundária ${sw.hex} (${sw.percentage}%) — #HEX copiado!';
                            c.feedbackRevision++;
                            _refreshUi(() {});
                          },
                          borderRadius: BorderRadius.circular(5),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 5, vertical: 3),
                            decoration: BoxDecoration(
                              color: t.bgElevated,
                              borderRadius: BorderRadius.circular(5),
                              border: Border.all(color: t.border),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(
                                  width: 11,
                                  height: 11,
                                  decoration: BoxDecoration(
                                    color: sw.rgba.toColor(),
                                    borderRadius: BorderRadius.circular(2.5),
                                    border: Border.all(
                                      color: t.textPrimary.withValues(alpha: 0.45),
                                      width: 0.8,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 4),
                                Text(
                                  '${sw.hex} ${sw.percentage}%',
                                  style: TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.w700,
                                    color: t.textPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          // Inspector Tab Bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: t.bgPanelHeader,
              border: Border(bottom: BorderSide(color: t.border)),
            ),
            child: Row(
              children: [
                _inspectorTabBtn(
                    1,
                    '${c.tr('Cores', 'Colors')} (${c.activePalette.colors.length})',
                    Icons.palette_outlined),
                const SizedBox(width: 5),
                _inspectorTabBtn(
                    0,
                    '${c.tr('Camadas', 'Layers')} (${c.document.layers.length})',
                    Icons.layers),
                const SizedBox(width: 5),
                _inspectorTabBtn(
                    2, c.tr('Foto & IA', 'Photo & AI'), Icons.auto_awesome),
                if (!c.hasReferenceImage) ...[
                  const SizedBox(width: 5),
                  Tooltip(
                    message: c.tr(
                      'Importar Foto da Galeria → Pixel Art',
                      'Import Gallery Photo → Pixel Art',
                    ),
                    child: InkWell(
                      key: const Key('btn-mobile-import-real-image'),
                      onTap: () => unawaited(_handleImportRealImage(context)),
                      borderRadius: BorderRadius.circular(6),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 5),
                        decoration: BoxDecoration(
                          color: t.accentSoft,
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: t.accentBorder),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.add_photo_alternate_outlined,
                                size: 13, color: t.accent),
                            const SizedBox(width: 4),
                            Text(
                              c.tr('Foto', 'Photo'),
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                                color: t.accent,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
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
        borderRadius: BorderRadius.circular(6),
        child: Container(
          constraints: const BoxConstraints(minHeight: 28),
          padding: const EdgeInsets.symmetric(vertical: 5, horizontal: 6),
          decoration: BoxDecoration(
            color: active ? t.accentSoft : Colors.transparent,
            borderRadius: BorderRadius.circular(6),
            border: Border.all(
              color: active ? t.accent : Colors.transparent,
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 14,
                color: active ? t.accent : t.textSecondary,
              ),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  title,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    color: active ? t.accent : t.textSecondary,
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
    final active = c.activeLayer;
    final activeIdx =
        c.document.layers.indexWhere((l) => l.id == c.activeLayerId);
    final canMoveUp = activeIdx > 0;
    final canMoveDown =
        activeIdx >= 0 && activeIdx < c.document.layers.length - 1;

    return Column(
      children: [
        // Barra de Propriedades da Camada Ativa (Opacidade, Blend Mode, Renomear, Duplicar, Ordem, Mesclar)
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              Text(
                'Opac. ${active.opacity}%',
                style: TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 10,
                  fontWeight: FontWeight.w700,
                  color: t.textSecondary,
                ),
              ),
              SizedBox(
                width: 92,
                height: 28,
                child: SliderTheme(
                  data: SliderTheme.of(context).copyWith(
                    trackHeight: 2.5,
                    thumbShape:
                        const RoundSliderThumbShape(enabledThumbRadius: 6),
                    overlayShape:
                        const RoundSliderOverlayShape(overlayRadius: 12),
                  ),
                  child: Slider(
                    key: const Key('slider-mobile-layer-opacity'),
                    value: active.opacity.toDouble(),
                    min: 0,
                    max: 100,
                    onChanged: (v) =>
                        c.setLayerOpacity(active.id, v.round()),
                  ),
                ),
              ),
              const SizedBox(width: 4),
              _styledDropdown<String>(
                value: const {'normal', 'multiply', 'add', 'overlay'}
                        .contains(active.blendMode)
                    ? active.blendMode
                    : 'normal',
                items: [
                  DropdownMenuItem(
                      value: 'normal',
                      child: Text(blendModeLabelMobile(c.locale, 'normal'))),
                  DropdownMenuItem(
                      value: 'multiply',
                      child: Text(blendModeLabelMobile(c.locale, 'multiply'))),
                  DropdownMenuItem(
                      value: 'add',
                      child: Text(blendModeLabelMobile(c.locale, 'add'))),
                  DropdownMenuItem(
                      value: 'overlay',
                      child: Text(blendModeLabelMobile(c.locale, 'overlay'))),
                ],
                onChanged: (mode) {
                  if (mode != null) {
                    c.setLayerBlendMode(active.id, mode);
                  }
                },
              ),
              const SizedBox(width: 6),
              _actionChip(
                key: const Key('btn-mobile-layer-rename'),
                label: c.tr('Renomear', 'Rename'),
                icon: Icons.edit_outlined,
                onTap: () => _showRenameLayerDialog(context, active),
              ),
              _actionChip(
                key: const Key('btn-mobile-layer-duplicate'),
                label: c.tr('Duplicar', 'Duplicate'),
                icon: Icons.copy_all_outlined,
                onTap: c.duplicateActiveLayer,
              ),
              _actionChip(
                key: const Key('btn-mobile-layer-pivot'),
                label: c.activeLayer.pivotX != null
                    ? '${c.tr('Pivô', 'Pivot')} (${c.activeLayer.pivotX},${c.activeLayer.pivotY})'
                    : '${c.tr('Pivô', 'Pivot')}: ${c.tr('Centro', 'Center')}',
                icon: Icons.gps_fixed,
                active: c.activeLayer.pivotX != null,
                onTap: () {
                  final l = c.activeLayer;
                  if (l.pivotX == null) {
                    c.setLayerPivot(l.id, c.width ~/ 2, (c.height * 0.85).round());
                  } else if (l.pivotY != 0) {
                    c.setLayerPivot(l.id, 0, 0);
                  } else {
                    c.setLayerPivot(l.id, null, null);
                  }
                },
              ),
              if (canMoveUp)
                _actionChip(
                  key: const Key('btn-mobile-layer-up'),
                  label: c.tr('Subir', 'Up'),
                  icon: Icons.arrow_upward,
                  onTap: c.moveActiveLayerUp,
                ),
              if (canMoveDown) ...[
                _actionChip(
                  key: const Key('btn-mobile-layer-down'),
                  label: c.tr('Descer', 'Down'),
                  icon: Icons.arrow_downward,
                  onTap: c.moveActiveLayerDown,
                ),
                _actionChip(
                  key: const Key('btn-mobile-layer-merge'),
                  label: c.tr('Mesclar ↓', 'Merge ↓'),
                  icon: Icons.merge_type,
                  active: true,
                  onTap: c.mergeActiveLayerDown,
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 5),
        Expanded(
          child: Row(
            children: [
              Expanded(
                child: ListView.separated(
                  itemCount: c.document.layers.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 5),
                  itemBuilder: (_, idx) {
                    final layer = c.document.layers[idx];
                    final selected = layer.id == c.activeLayerId;
                    return InkWell(
                      onTap: () => c.selectLayer(layer.id),
                      borderRadius: BorderRadius.circular(6),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 6, vertical: 3),
                        decoration: BoxDecoration(
                          color: selected ? t.accentSoft : t.bgElevated,
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(
                            color: selected ? t.accent : t.border,
                          ),
                        ),
                        child: Row(
                          children: [
                            InkWell(
                              onTap: () => c.toggleLayerVisibility(layer.id),
                              borderRadius: BorderRadius.circular(6),
                              child: Padding(
                                padding: const EdgeInsets.all(6),
                                child: Icon(
                                  layer.visible
                                      ? Icons.visibility
                                      : Icons.visibility_off,
                                  size: 16,
                                  color: layer.visible
                                      ? t.textSecondary
                                      : t.danger,
                                ),
                              ),
                            ),
                            InkWell(
                              onTap: () => c.toggleLayerLock(layer.id),
                              borderRadius: BorderRadius.circular(6),
                              child: Padding(
                                padding: const EdgeInsets.all(6),
                                child: Icon(
                                  layer.locked ? Icons.lock : Icons.lock_open,
                                  size: 15,
                                  color: layer.locked
                                      ? t.danger
                                      : t.textSecondary,
                                ),
                              ),
                            ),
                            InkWell(
                              key: Key('btn-mobile-layer-alphalock-${layer.id}'),
                              onTap: () => c.toggleLayerAlphaLock(layer.id),
                              borderRadius: BorderRadius.circular(6),
                              child: Padding(
                                padding: const EdgeInsets.all(6),
                                child: Icon(
                                  Icons.water_drop_outlined,
                                  size: 15,
                                  color: layer.alphaLocked
                                      ? t.turquoise
                                      : t.textSecondary.withValues(alpha: 0.45),
                                ),
                              ),
                            ),
                            InkWell(
                              key: Key('btn-mobile-layer-clipmask-${layer.id}'),
                              onTap: () => c.toggleLayerClippingMask(layer.id),
                              borderRadius: BorderRadius.circular(6),
                              child: Padding(
                                padding: const EdgeInsets.all(6),
                                child: Icon(
                                  Icons.subdirectory_arrow_right,
                                  size: 15,
                                  color: layer.clippingMask
                                      ? t.accent
                                      : t.textSecondary.withValues(alpha: 0.45),
                                ),
                              ),
                            ),
                            InkWell(
                              key: Key('btn-mobile-layer-group-${layer.id}'),
                              onTap: () {
                                final next = layer.groupId == null
                                    ? 'Personagem'
                                    : (layer.groupId == 'Personagem' ? 'FX' : null);
                                c.setLayerGroup(layer.id, next);
                              },
                              borderRadius: BorderRadius.circular(6),
                              child: Padding(
                                padding: const EdgeInsets.all(6),
                                child: Icon(
                                  Icons.folder_outlined,
                                  size: 15,
                                  color: layer.groupId != null
                                      ? t.turquoise
                                      : t.textSecondary.withValues(alpha: 0.45),
                                ),
                              ),
                            ),
                            InkWell(
                              key: Key('btn-mobile-layer-link-${layer.id}'),
                              onTap: () => c.toggleLayerLinked(layer.id),
                              borderRadius: BorderRadius.circular(6),
                              child: Padding(
                                padding: const EdgeInsets.all(6),
                                child: Icon(
                                  Icons.link,
                                  size: 15,
                                  color: layer.linkedAcrossFrames
                                      ? t.accent
                                      : t.textSecondary.withValues(alpha: 0.45),
                                ),
                              ),
                            ),
                            const SizedBox(width: 4),
                            Expanded(
                              child: Text(
                                '${layer.clippingMask ? "↳ " : ""}${layer.name}${layer.groupId != null ? " [${layer.groupId}]" : ""}',
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: t.textPrimary,
                                ),
                              ),
                            ),
                            if (layer.blendMode != 'normal')
                              Padding(
                                padding: const EdgeInsets.only(right: 5),
                                child: Text(
                                  layer.blendMode.toUpperCase(),
                                  style: TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 9,
                                    fontWeight: FontWeight.bold,
                                    color: t.turquoise,
                                  ),
                                ),
                              ),
                            Padding(
                              padding: const EdgeInsets.only(right: 4),
                              child: Text(
                                '${layer.opacity}%',
                                style: TextStyle(
                                  fontFamily: 'monospace',
                                  fontSize: 10,
                                  color: t.textSecondary,
                                ),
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
                      label: c.tr('+ Camada', '+ Layer'),
                      icon: Icons.add,
                      onTap: c.addLayer,
                    ),
                    const SizedBox(height: 4),
                    _actionChip(
                      label: c.tr('Limpar', 'Clear'),
                      icon: Icons.cleaning_services_outlined,
                      onTap: c.clearActiveCel,
                    ),
                    const SizedBox(height: 4),
                    _actionChip(
                      label: c.tr('Excluir', 'Delete'),
                      icon: Icons.delete_outline,
                      onTap: c.removeActiveLayer,
                    ),
                  ],
                ),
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
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 46,
              crossAxisSpacing: 5,
              mainAxisSpacing: 5,
              childAspectRatio: 1.35,
            ),
            itemCount: c.activePalette.colors.length,
            itemBuilder: (_, idx) {
              final swatch = c.activePalette.colors[idx];
              final isPrimary = swatch == c.primaryColor;
              final isSecondary = swatch == c.secondaryColor;
              return InkWell(
                onTap: () => c.setPrimaryColor(swatch),
                onLongPress: () => c.setSecondaryColor(swatch),
                borderRadius: BorderRadius.circular(5),
                child: Container(
                  decoration: BoxDecoration(
                    color: swatch.toColor(),
                    borderRadius: BorderRadius.circular(5),
                    border: Border.all(
                      color: isPrimary
                          ? t.accent
                          : isSecondary
                              ? t.turquoise
                              : t.border,
                      width: (isPrimary || isSecondary) ? 2.2 : 1.0,
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 5),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              _actionChip(
                label: c.tr('Círculo Cromático', 'Color Wheel'),
                icon: Icons.color_lens_outlined,
                active: true,
                onTap: () => _showChromaticWheelDialog(context),
              ),
              const SizedBox(width: 4),
              _actionChip(
                key: const Key('btn-mobile-live-palette'),
                label: c.livePaletteRemap
                    ? c.tr('Paleta Viva: ATIVA', 'Live Palette: ON')
                    : c.tr('Paleta Viva', 'Live Palette'),
                icon: Icons.bolt,
                active: c.livePaletteRemap,
                onTap: c.toggleLivePaletteRemap,
              ),
              const SizedBox(width: 4),
              _actionChip(
                key: const Key('btn-mobile-ramp-5'),
                label: c.tr('+ Rampa 5', '+ Ramp 5'),
                icon: Icons.gradient,
                onTap: () => c.generateColorRampToPalette(steps: 5),
              ),
              const SizedBox(width: 4),
              _actionChip(
                key: const Key('btn-mobile-ramp-7'),
                label: c.tr('+ Rampa 7', '+ Ramp 7'),
                icon: Icons.gradient,
                onTap: () => c.generateColorRampToPalette(steps: 7),
              ),
              const SizedBox(width: 4),
              _actionChip(
                key: const Key('btn-mobile-hsl-skins'),
                label: c.tr('Cores HSL', 'HSL Skins'),
                icon: Icons.palette_outlined,
                onTap: () => _showMobileHslDialog(context),
              ),
              const SizedBox(width: 4),
              for (final ratio in [0.25, 0.5, 0.75]) ...[
                Builder(builder: (_) {
                  final mixed = StudioV36Engines.mixColorsRgb(c.primaryColor, c.secondaryColor, ratio);
                  return InkWell(
                    key: Key('btn-mobile-mixer-${(ratio * 100).round()}'),
                    onTap: () => c.setPrimaryColor(mixed),
                    borderRadius: BorderRadius.circular(5),
                    child: Container(
                      width: 24,
                      height: 24,
                      margin: const EdgeInsets.only(right: 3),
                      decoration: BoxDecoration(
                        color: mixed.toColor(),
                        borderRadius: BorderRadius.circular(5),
                        border: Border.all(color: t.border),
                      ),
                    ),
                  );
                }),
              ],
              _actionChip(
                key: const Key('btn-mobile-harmony-compl'),
                label: c.tr('Harmonia', 'Harmony'),
                icon: Icons.auto_awesome,
                onTap: () => c.generateHarmonyPalettePreset(MobileColorHarmonyMode.complementary),
              ),
              const SizedBox(width: 4),
              _actionChip(
                key: const Key('btn-mobile-used-colors'),
                label: c.tr('Cores Usadas', 'Used Colors'),
                icon: Icons.analytics_outlined,
                onTap: () => _showMobileUsedColorsDialog(context),
              ),
              const SizedBox(width: 4),
              _actionChip(
                key: const Key('btn-mobile-replace-scope'),
                label: switch (_replaceScope) {
                  MobileReplaceScope.cel => c.tr('Escopo: Camada', 'Scope: Layer'),
                  MobileReplaceScope.frame => c.tr('Escopo: Quadro', 'Scope: Frame'),
                  MobileReplaceScope.document => c.tr('Escopo: Animação', 'Scope: Anim'),
                },
                icon: Icons.tune,
                onTap: () => _refreshUi(() {
                  _replaceScope = switch (_replaceScope) {
                    MobileReplaceScope.cel => MobileReplaceScope.frame,
                    MobileReplaceScope.frame => MobileReplaceScope.document,
                    MobileReplaceScope.document => MobileReplaceScope.cel,
                  };
                }),
              ),
              const SizedBox(width: 4),
              _actionChip(
                key: const Key('btn-mobile-replace-color'),
                label:
                    '${c.tr('Trocar', 'Swap')} ${c.primaryColor.toHex()}→${c.secondaryColor.toHex()}',
                icon: Icons.find_replace_rounded,
                active: true,
                onTap: () => c.replaceColorGlobal(
                  fromColor: c.primaryColor,
                  toColor: c.secondaryColor,
                  scope: _replaceScope,
                ),
              ),
              const SizedBox(width: 4),
              for (final preset in c.palettes)
                Padding(
                  padding: const EdgeInsets.only(right: 4),
                  child: InkWell(
                    onTap: () => c.selectPalette(preset.id),
                    borderRadius: BorderRadius.circular(6),
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 28),
                      alignment: Alignment.center,
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: c.document.activePaletteId == preset.id
                            ? t.accentSoft
                            : t.bgElevated,
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(
                          color: c.document.activePaletteId == preset.id
                              ? t.accent
                              : t.border,
                        ),
                      ),
                      child: Text(
                        preset.name,
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: c.document.activePaletteId == preset.id
                              ? FontWeight.w700
                              : FontWeight.w500,
                          color: c.document.activePaletteId == preset.id
                              ? t.accent
                              : t.textSecondary,
                        ),
                      ),
                    ),
                  ),
                ),
              const SizedBox(width: 4),
              _actionChip(
                key: const Key('btn-mobile-quantize-8'),
                label: c.tr('Reduzir 8 cores', 'Reduce 8 colors'),
                icon: Icons.auto_fix_normal,
                onTap: () => c.quantizeActiveCel(maxColors: 8),
              ),
              _actionChip(
                label: c.tr('Trocar Cor Global', 'Global Swap'),
                icon: Icons.find_replace,
                onTap: c.replaceColorGlobal,
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _styledDropdown<T>({
    required T value,
    required List<DropdownMenuItem<T>> items,
    required ValueChanged<T?> onChanged,
  }) {
    return Container(
      height: 30,
      padding: const EdgeInsets.symmetric(horizontal: 8),
      decoration: BoxDecoration(
        color: t.bgElevated,
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: t.border),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<T>(
          value: value,
          isDense: true,
          dropdownColor: t.bgElevated,
          iconEnabledColor: t.textSecondary,
          style: TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color: t.textPrimary,
          ),
          items: items,
          onChanged: onChanged,
        ),
      ),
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
                  label: 'Abrir Foto da Galeria',
                  icon: Icons.add_photo_alternate_outlined,
                  active: c.hasReferenceImage,
                  onTap: () => unawaited(_handleImportRealImage(context)),
                ),
                _actionChip(
                  label: 'Foto Exemplo',
                  icon: Icons.photo_library_outlined,
                  onTap: () => c.loadSampleRealImage('portrait',
                      displayMode: ReferenceDisplayMode.both),
                ),
                if (c.hasReferenceImage) ...[
                  _actionChip(
                    label: 'Enquadrar & Opacidade',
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
                    key: const Key('btn-mobile-assist-draw-ref'),
                    label: 'Desenhar no Quadro',
                    icon: Icons.auto_fix_high,
                    active: true,
                    onTap: () => c.drawReferenceToCanvas(),
                  ),
                  _actionChip(
                    key: const Key('btn-mobile-assist-autodraw'),
                    label: 'Auto-Desenhar (Animado)',
                    icon: Icons.play_arrow_rounded,
                    onTap: () => c.startAnimatedReferenceAutoDraw(),
                  ),
                  _actionChip(
                    label: 'Remover Ref',
                    icon: Icons.close,
                    onTap: c.clearReferenceImage,
                  ),
                ],
                _actionChip(
                  key: const Key('btn-mobile-toggle-auto-import'),
                  label: c.referenceAutoDrawOnImport
                      ? 'Auto ao Importar: ON'
                      : 'Auto ao Importar: OFF',
                  icon: Icons.bolt,
                  active: c.referenceAutoDrawOnImport,
                  onTap: () => c.setReferenceDrawSettings(
                    autoDrawOnImport: !c.referenceAutoDrawOnImport,
                  ),
                ),
              ],
            ),
          ),
          if (c.hasReferenceImage) ...[
            const SizedBox(height: 5),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  Text(
                    'Destino:',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.bold,
                      color: t.textSecondary,
                    ),
                  ),
                  const SizedBox(width: 5),
                  _actionChip(
                    label: 'Nova Camada',
                    icon: Icons.add_box_outlined,
                    active: c.referenceDrawTarget ==
                        MobileReferenceDrawTarget.newLayer,
                    onTap: () => c.setReferenceDrawSettings(
                      target: MobileReferenceDrawTarget.newLayer,
                    ),
                  ),
                  _actionChip(
                    label: 'Mesclar Ativa',
                    icon: Icons.merge_type,
                    active: c.referenceDrawTarget ==
                        MobileReferenceDrawTarget.activeLayerMerge,
                    onTap: () => c.setReferenceDrawSettings(
                      target: MobileReferenceDrawTarget.activeLayerMerge,
                    ),
                  ),
                  _actionChip(
                    label: 'Substituir Ativa',
                    icon: Icons.find_replace,
                    active: c.referenceDrawTarget ==
                        MobileReferenceDrawTarget.activeLayerReplace,
                    onTap: () => c.setReferenceDrawSettings(
                      target: MobileReferenceDrawTarget.activeLayerReplace,
                    ),
                  ),
                  _actionChip(
                    label: 'Separar 3 Camadas',
                    icon: Icons.layers,
                    active: c.referenceDrawTarget ==
                        MobileReferenceDrawTarget.separatedLayers,
                    onTap: () => c.setReferenceDrawSettings(
                      target: MobileReferenceDrawTarget.separatedLayers,
                    ),
                  ),
                  _actionChip(
                    label: c.referenceHideUnderlayAfterDraw
                        ? 'Ocultar Guia: ON'
                        : 'Ocultar Guia: OFF',
                    icon: Icons.visibility_off_outlined,
                    active: c.referenceHideUnderlayAfterDraw,
                    onTap: () => c.setReferenceDrawSettings(
                      hideUnderlayAfterDraw: !c.referenceHideUnderlayAfterDraw,
                    ),
                  ),
                  _actionChip(
                    label: c.referenceApplyToAllFrames
                        ? 'Todos Frames: ON'
                        : 'Frame Atual',
                    icon: Icons.burst_mode_outlined,
                    active: c.referenceApplyToAllFrames,
                    onTap: () => c.setReferenceDrawSettings(
                      applyToAllFrames: !c.referenceApplyToAllFrames,
                    ),
                  ),
                  _actionChip(
                    label: c.referenceAutoDrawOrder ==
                            MobileReferenceAutoDrawOrder.artistic
                        ? 'Ordem: Artística'
                        : 'Ordem: Por Cor',
                    icon: Icons.sort,
                    onTap: () => c.setReferenceDrawSettings(
                      animatedOrder: c.referenceAutoDrawOrder ==
                              MobileReferenceAutoDrawOrder.artistic
                          ? MobileReferenceAutoDrawOrder.byColor
                          : MobileReferenceAutoDrawOrder.artistic,
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 6),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                Text(
                  c.tr('Anim. Auto:', 'Tween:'),
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: t.textSecondary,
                  ),
                ),
                const SizedBox(width: 4),
                _actionChip(
                  key: const Key('btn-mobile-tween-float'),
                  label: c.tr('Flutuar', 'Float'),
                  icon: Icons.air,
                  onTap: () => c.applyTweenAnimationPreset(MobileTweenPreset.float),
                ),
                _actionChip(
                  key: const Key('btn-mobile-tween-bounce'),
                  label: c.tr('Quicar', 'Bounce'),
                  icon: Icons.sports_basketball_outlined,
                  onTap: () => c.applyTweenAnimationPreset(MobileTweenPreset.bounce),
                ),
                _actionChip(
                  key: const Key('btn-mobile-tween-pulse'),
                  label: c.tr('Pulso', 'Pulse'),
                  icon: Icons.flare,
                  onTap: () => c.applyTweenAnimationPreset(MobileTweenPreset.pulse),
                ),
                _actionChip(
                  key: const Key('btn-mobile-tween-shimmer'),
                  label: c.tr('Brilho', 'Shimmer'),
                  icon: Icons.auto_awesome,
                  onTap: () =>
                      c.applyTweenAnimationPreset(MobileTweenPreset.spinShimmer),
                ),
                _actionChip(
                  key: const Key('btn-mobile-tween-smoke'),
                  label: c.tr('Fumaça', 'Smoke'),
                  icon: Icons.cloud_outlined,
                  onTap: () => c.applyTweenAnimationPreset(MobileTweenPreset.smoke),
                ),
                const SizedBox(width: 6),
                Text(
                  c.tr('Combate FX:', 'Combat FX:'),
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: t.textSecondary,
                  ),
                ),
                const SizedBox(width: 4),
                _actionChip(
                  key: const Key('btn-mobile-fx-hitflash'),
                  label: '⚡ Hit-Flash',
                  icon: Icons.flash_on,
                  onTap: () => c.applyCombatFxPreset(MobileCombatFxPreset.hitFlash),
                ),
                _actionChip(
                  key: const Key('btn-mobile-fx-dash'),
                  label: c.tr('💨 Dash', '💨 Dash'),
                  icon: Icons.double_arrow,
                  onTap: () => c.applyCombatFxPreset(MobileCombatFxPreset.dashAfterimage),
                ),
                _actionChip(
                  key: const Key('btn-mobile-fx-shake'),
                  label: c.tr('💥 Shake', '💥 Shake'),
                  icon: Icons.vibration,
                  onTap: () => c.applyCombatFxPreset(MobileCombatFxPreset.impactShake),
                ),
                _actionChip(
                  key: const Key('btn-mobile-fx-smear'),
                  label: c.tr('⚔️ Smear', '⚔️ Smear'),
                  icon: Icons.gesture,
                  onTap: () => c.applyCombatFxPreset(MobileCombatFxPreset.swordSmear),
                ),
                const SizedBox(width: 6),
                Text(
                  c.tr('Clima VFX:', 'Weather VFX:'),
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: t.textSecondary,
                  ),
                ),
                const SizedBox(width: 4),
                _actionChip(
                  key: const Key('btn-mobile-vfx-rain'),
                  label: c.tr('🌧️ Chuva', '🌧️ Rain'),
                  icon: Icons.water_drop_outlined,
                  onTap: () => c.generateAmbientVfxLayer(MobileAmbientVfxPreset.rain),
                ),
                _actionChip(
                  key: const Key('btn-mobile-vfx-snow'),
                  label: c.tr('❄️ Neve', '❄️ Snow'),
                  icon: Icons.ac_unit,
                  onTap: () => c.generateAmbientVfxLayer(MobileAmbientVfxPreset.snow),
                ),
                _actionChip(
                  key: const Key('btn-mobile-vfx-dust'),
                  label: c.tr('✨ Poeira', '✨ Dust'),
                  icon: Icons.auto_awesome,
                  onTap: () => c.generateAmbientVfxLayer(MobileAmbientVfxPreset.magicDust),
                ),
                _actionChip(
                  key: const Key('btn-mobile-vfx-wave'),
                  label: c.tr('🌊 Onda', '🌊 Wave'),
                  icon: Icons.waves,
                  onTap: () => c.generateAmbientVfxLayer(MobileAmbientVfxPreset.waterWave),
                ),
              ],
            ),
          ),
          const SizedBox(height: 6),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                Text(
                  c.tr('Acabamento:', 'Finishing:'),
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: t.textSecondary,
                  ),
                ),
                const SizedBox(width: 4),
                _actionChip(
                  key: const Key('btn-mobile-filter-selout'),
                  label: 'Selout',
                  icon: Icons.auto_fix_high,
                  active: true,
                  onTap: c.applySelectiveOutlineToActive,
                ),
                _actionChip(
                  key: const Key('btn-mobile-rotsprite-15'),
                  label: 'RotSprite +15°',
                  icon: Icons.rotate_right,
                  onTap: () => c.rotateActiveRotSprite(15),
                ),
                _actionChip(
                  key: const Key('btn-mobile-rotsprite-45'),
                  label: 'RotSprite +45°',
                  icon: Icons.rotate_90_degrees_cw,
                  onTap: () => c.rotateActiveRotSprite(45),
                ),
                _actionChip(
                  key: const Key('btn-mobile-scale-125'),
                  label: c.tr('Escala 125%', 'Scale 125%'),
                  icon: Icons.zoom_out_map,
                  onTap: () => c.scaleActiveRegion(125),
                ),
                _actionChip(
                  key: const Key('btn-mobile-squash'),
                  label: 'Squash 120×80',
                  icon: Icons.compress,
                  onTap: () => c.squashStretchActiveRegion(120, 80),
                ),
                _actionChip(
                  key: const Key('btn-mobile-stretch'),
                  label: 'Stretch 80×125',
                  icon: Icons.expand,
                  onTap: () => c.squashStretchActiveRegion(80, 125),
                ),
                _actionChip(
                  key: const Key('btn-mobile-shear-pos'),
                  label: c.tr('Inclinar +25%', 'Shear +25%'),
                  icon: Icons.transform,
                  onTap: () => c.shearActiveRegion(25, 0),
                ),
                _actionChip(
                  key: const Key('btn-mobile-filter-shadow'),
                  label: c.tr('Sombra', 'Shadow'),
                  icon: Icons.layers_outlined,
                  onTap: () => c.applyQuickFinishFilter('drop_shadow'),
                ),
                _actionChip(
                  key: const Key('btn-mobile-filter-glow'),
                  label: c.tr('Brilho', 'Glow'),
                  icon: Icons.flare,
                  onTap: () => c.applyQuickFinishFilter('glow'),
                ),
                _actionChip(
                  key: const Key('btn-mobile-filter-double-outline'),
                  label: c.tr('Borda 2×', '2× Outline'),
                  icon: Icons.border_outer,
                  onTap: () => c.applyQuickFinishFilter('double_outline'),
                ),
                _actionChip(
                  key: const Key('btn-mobile-clean-jaggies'),
                  label: c.tr('Limpar Órfãos/Serrilh.', 'Clean Orphans/Jaggies'),
                  icon: Icons.cleaning_services,
                  active: true,
                  onTap: () => c.cleanActiveOrphansAndJaggies(),
                ),
              ],
            ),
          ),
          const SizedBox(height: 6),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                _styledDropdown<SilhouetteCategory>(
                  value: _selectedCategory,
                  items: [
                    DropdownMenuItem(
                        value: SilhouetteCategory.humanoid,
                        child: Text(c.tr('Humanoide', 'Humanoid'))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.creature,
                        child: Text(c.tr('Criatura', 'Creature'))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.weapon,
                        child: Text(c.tr('Arma/Espada', 'Weapon/Sword'))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.tree,
                        child: Text(c.tr('Árvore', 'Tree'))),
                    DropdownMenuItem(
                        value: SilhouetteCategory.item,
                        child: Text(c.tr('Item/Poção', 'Item/Potion'))),
                  ],
                  onChanged: (val) {
                    if (val != null) {
                      _refreshUi(() => _selectedCategory = val);
                    }
                  },
                ),
                const SizedBox(width: 6),
                _actionChip(
                  label: c.tr('Gerar Silhueta', 'Silhouette'),
                  icon: Icons.person_outline,
                  active: true,
                  onTap: () => c.generateSilhouette(_selectedCategory),
                ),
                _styledDropdown<LightDirection>(
                  value: _selectedLight,
                  items: [
                    DropdownMenuItem(
                        value: LightDirection.topLeft,
                        child: Text(c.tr('Luz ↖ Topo-Esq', 'Light ↖ Top-Left'))),
                    DropdownMenuItem(
                        value: LightDirection.top,
                        child: Text(c.tr('Luz ↑ Topo', 'Light ↑ Top'))),
                    DropdownMenuItem(
                        value: LightDirection.topRight,
                        child: Text(c.tr('Luz ↗ Topo-Dir', 'Light ↗ Top-Right'))),
                    DropdownMenuItem(
                        value: LightDirection.left,
                        child: Text(c.tr('Luz ← Esq', 'Light ← Left'))),
                    DropdownMenuItem(
                        value: LightDirection.right,
                        child: Text(c.tr('Luz → Dir', 'Light → Right'))),
                  ],
                  onChanged: (val) {
                    if (val != null) {
                      _refreshUi(() => _selectedLight = val);
                    }
                  },
                ),
                const SizedBox(width: 5),
                _actionChip(
                  label: c.tr('Sombrear', 'Shade'),
                  icon: Icons.wb_sunny_outlined,
                  onTap: () => c.applyDirectionalShading(_selectedLight),
                ),
                _actionChip(
                  label: c.tr('Diagnosticar', 'Diagnose'),
                  icon: Icons.manage_search,
                  onTap: c.runDiagnostics,
                ),
                _actionChip(
                  label: c.tr('Auto-Corrigir', 'Auto-Fix'),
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
                _styledDropdown<String>(
                  value: _selectedAnimTemplate,
                  items: [
                    DropdownMenuItem(
                        value: 'walk',
                        child: Text(c.tr('Ciclo: Caminhada', 'Cycle: Walk'))),
                    DropdownMenuItem(
                        value: 'idle',
                        child: Text(c.tr('Ciclo: Parado', 'Cycle: Idle'))),
                    DropdownMenuItem(
                        value: 'run',
                        child: Text(c.tr('Ciclo: Corrida', 'Cycle: Run'))),
                    DropdownMenuItem(
                        value: 'jump',
                        child: Text(c.tr('Ciclo: Pulo', 'Cycle: Jump'))),
                    DropdownMenuItem(
                        value: 'attack',
                        child: Text(c.tr('Ciclo: Ataque', 'Cycle: Attack'))),
                    DropdownMenuItem(
                        value: 'hit',
                        child: Text(c.tr('Ciclo: Dano', 'Cycle: Hit'))),
                  ],
                  onChanged: (val) {
                    if (val != null) {
                      _refreshUi(() => _selectedAnimTemplate = val);
                    }
                  },
                ),
                const SizedBox(width: 6),
                _actionChip(
                  label: c.tr('Gerar Ciclo 4q', 'Generate 4f Cycle'),
                  icon: Icons.movie_creation_outlined,
                  active: true,
                  onTap: () => c.applyAnimationTemplate(_selectedAnimTemplate),
                ),
                _actionChip(
                  label: c.tr('Quadro Interm.', 'In-Between'),
                  icon: Icons.linear_scale,
                  onTap: c.insertInBetweenFrame,
                ),
                _actionChip(
                  label: c.tr('Estabilizar Pés', 'Ground Lock'),
                  icon: Icons.align_vertical_bottom,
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
