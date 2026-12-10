part of '../main.dart';

extension _MobileDialogsExt on _PixelForgeMobileHomeState {
  String _safeFileSlug(String raw) {
    final cleaned = raw.trim().replaceAll(RegExp(r'[^a-zA-Z0-9_\-]+'), '_');
    return cleaned.isEmpty ? 'studio_pixel_art' : cleaned;
  }

  Future<String> _saveOrFallbackExport({
    required String suggestedName,
    required String mimeType,
    required Uint8List bytes,
    String? clipboardFallbackText,
    required String successLabel,
  }) async {
    final res = await AndroidFileBridge.saveBytes(
      suggestedName: suggestedName,
      mimeType: mimeType,
      bytes: bytes,
    );
    switch (res.status) {
      case NativeIoStatus.ok:
        final savedName = res.data?.name ?? suggestedName;
        c.statusMessage = '$successLabel salvo em "$savedName" (${bytes.length} bytes)!';
        c.feedbackRevision++;
        return 'Salvo em "$savedName" (${bytes.length} bytes).';
      case NativeIoStatus.cancelled:
        return 'Exportação cancelada pelo usuário.';
      case NativeIoStatus.unavailable:
        // Fallback em ambiente de teste / desktop sem SAF Android
        if (clipboardFallbackText != null &&
            clipboardFallbackText.length <= 262144) {
          await Clipboard.setData(ClipboardData(text: clipboardFallbackText));
          return '$successLabel (${bytes.length} bytes) pronto (copiado no modo desktop/teste).';
        }
        return '$successLabel gerado (${bytes.length} bytes).';
      case NativeIoStatus.error:
        return 'Erro ao salvar $suggestedName: ${res.errorMessage ?? "falha de I/O"}';
    }
  }

  Future<void> _showMobileStudioOptionsSheet(BuildContext context) async {
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: t.bgPanel,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          Widget buildOptionTile({
            Key? key,
            required IconData icon,
            required String title,
            required String subtitle,
            bool? toggleValue,
            required VoidCallback onTap,
          }) {
            return ListTile(
              key: key,
              dense: true,
              leading: Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: (toggleValue == true) ? t.accentSoft : t.bgElevated,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: (toggleValue == true) ? t.accent : t.border,
                  ),
                ),
                child: Icon(
                  icon,
                  size: 17,
                  color: (toggleValue == true) ? t.accent : t.textPrimary,
                ),
              ),
              title: Text(
                title,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: t.textPrimary,
                ),
              ),
              subtitle: Text(
                subtitle,
                style: TextStyle(fontSize: 10.5, color: t.textSecondary),
              ),
              trailing: toggleValue != null
                  ? Switch(
                      value: toggleValue,
                      activeThumbColor: t.accent,
                      onChanged: (_) {
                        onTap();
                        setSheetState(() {});
                      },
                    )
                  : Icon(Icons.chevron_right, size: 18, color: t.textSecondary),
              onTap: () {
                onTap();
                setSheetState(() {});
              },
            );
          }

          return SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(8, 10, 8, 12),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 6),
                    child: Row(
                      children: [
                        Icon(Icons.tune_rounded, size: 16, color: t.accent),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            c.tr('Opções do Estúdio', 'Studio Options'),
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w800,
                              color: t.textPrimary,
                            ),
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          icon: Icon(Icons.close,
                              size: 18, color: t.textSecondary),
                        ),
                      ],
                    ),
                  ),
                  Divider(height: 1, color: t.border),
                  buildOptionTile(
                    key: const Key('btn-new-project'),
                    icon: Icons.note_add_outlined,
                    title: c.tr('Novo Projeto', 'New Project'),
                    subtitle: c.tr(
                      'Criar um quadro em branco (16×16 até 1920×1080)',
                      'Create a blank canvas (16×16 up to 1920×1080)',
                    ),
                    onTap: () {
                      Navigator.of(ctx).pop();
                      unawaited(_showNewProjectDialog(context));
                    },
                  ),
                  buildOptionTile(
                    key: const Key('btn-grid'),
                    icon: Icons.grid_on,
                    title: c.tr('Grade de Pixels', 'Pixel Grid'),
                    subtitle: c.tr(
                      'Mostrar linhas guia entre cada pixel',
                      'Show guide lines between pixels',
                    ),
                    toggleValue: c.showGrid,
                    onTap: c.toggleGrid,
                  ),
                  buildOptionTile(
                    key: const Key('btn-iso-grid'),
                    icon: Icons.grid_4x4,
                    title: c.tr('Grade Isométrica (2:1)', 'Isometric Grid (2:1)'),
                    subtitle: c.tr(
                      'Guia diagonal 2:1 para cenários isométricos e RPG',
                      '2:1 diagonal guide for isometric & RPG scenes',
                    ),
                    toggleValue: c.showIsometricGrid,
                    onTap: c.toggleIsometricGrid,
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-finger-loupe'),
                    icon: Icons.search_rounded,
                    title: c.tr('Lupa de Dedo (9×9)', 'Finger Loupe (9×9)'),
                    subtitle: c.tr(
                      'Amplia a área sob o dedo enquanto você desenha',
                      'Magnifies the area under your finger while drawing',
                    ),
                    toggleValue: c.showFingerLoupe,
                    onTap: c.toggleFingerLoupe,
                  ),
                  buildOptionTile(
                    key: const Key('btn-onion'),
                    icon: Icons.layers_outlined,
                    title: c.tr('Casca de Cebola (Animação)', 'Onion Skin (Animation)'),
                    subtitle: c.tr(
                      'Ver sombra transparente dos quadros vizinhos',
                      'Show translucent ghosts of adjacent frames',
                    ),
                    toggleValue: c.showOnionSkin,
                    onTap: c.toggleOnionSkin,
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-tilemap-editor'),
                    icon: Icons.map_outlined,
                    title: c.tr('Editor de Mapa de Blocos', 'Tilemap Painter Editor'),
                    subtitle: c.tr(
                      'Monte uma fase pintando seus quadros como blocos',
                      'Build a level painting your frames as tiles',
                    ),
                    onTap: () {
                      Navigator.of(ctx).pop();
                      unawaited(_showMobileTilemapEditorDialog(context));
                    },
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-history-panel'),
                    icon: Icons.history,
                    title: c.tr('Histórico Visual & Antes/Depois', 'Visual History & Before/After'),
                    subtitle: c.tr(
                      'Salte para qualquer passo ou compare versões',
                      'Jump to any step or compare snapshots',
                    ),
                    onTap: () {
                      Navigator.of(ctx).pop();
                      unawaited(_showMobileHistoryDialog(context));
                    },
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-preview-backdrop'),
                    icon: Icons.landscape_outlined,
                    title:
                        '${c.tr('Cenário Prévia', 'Preview Backdrop')} (${c.previewBackdrop.name})',
                    subtitle: c.tr(
                      'Alternar Grade / Dia / Noite / Caverna na Prévia',
                      'Cycle Grid / Day / Night / Dungeon in Preview',
                    ),
                    onTap: () {
                      const vals = MobilePreviewBackdrop.values;
                      final next = vals[(vals.indexOf(c.previewBackdrop) + 1) % vals.length];
                      c.setPreviewBackdrop(next);
                    },
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-preview-crt'),
                    icon: Icons.tv_outlined,
                    title: c.tr('Filtro Retrô CRT na Prévia', 'Retro CRT Filter in Preview'),
                    subtitle: c.tr(
                      'Simular tela clássica com scanlines',
                      'Simulate classic screen with scanlines',
                    ),
                    toggleValue: c.previewCrtFilter,
                    onTap: c.togglePreviewCrtFilter,
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-preview-light'),
                    icon: Icons.wb_sunny_outlined,
                    title: c.tr('Luz Dinâmica 2D (Mapa de Normais)', '2D Dynamic Light (Normal Map)'),
                    subtitle: c.tr(
                      'Ilumine o sprite ao vivo arrastando na Prévia',
                      'Relight the sprite live by dragging in Preview',
                    ),
                    toggleValue: c.previewDynamicLight,
                    onTap: () => c.setPreviewDynamicLight(!c.previewDynamicLight),
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-left-handed'),
                    icon: Icons.back_hand_outlined,
                    title: c.tr('Modo Canhoto (Barra de Polegar)', 'Left-Handed Mode (Thumb Bar)'),
                    subtitle: c.tr(
                      'Move a barra rápida de polegar para a direita',
                      'Moves the quick thumb bar to the right side',
                    ),
                    toggleValue: c.leftHandedMode,
                    onTap: c.toggleLeftHandedMode,
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-customize-thumb-bar'),
                    icon: Icons.tune_rounded,
                    title:
                        '${c.tr('Personalizar Barra de Polegar', 'Customize Thumb Bar')} (${c.thumbQuickActions.length})',
                    subtitle: c.tr(
                      'Escolha até 5 atalhos rápidos na lateral da tela',
                      'Pick up to 5 quick shortcuts on the side of screen',
                    ),
                    onTap: () {
                      Navigator.of(ctx).pop();
                      unawaited(_showCustomizeThumbBarDialog(context));
                    },
                  ),
                  buildOptionTile(
                    key: const Key('btn-options-open-help'),
                    icon: Icons.menu_book_rounded,
                    title: c.tr('Central de Ajuda, Tutoriais & Gestos', 'Help Center, Tutorials & Gestures'),
                    subtitle: c.tr(
                      'Manual completo, laboratório de gestos e novidades',
                      'Full manual, gesture lab, and latest features',
                    ),
                    onTap: () {
                      Navigator.of(ctx).pop();
                      unawaited(_showMobileHelpDialog(context));
                    },
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-compare-before'),
                    icon: Icons.compare,
                    title: c.tr('Comparar Antes / Depois', 'Compare Before / After'),
                    subtitle: c.tr(
                      'Alterna com o estado salvo sem perder a arte atual',
                      'Toggle saved baseline without losing current art',
                    ),
                    toggleValue: c.isComparingBefore,
                    onTap: () => c.setComparingBefore(!c.isComparingBefore),
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-value-check'),
                    icon: Icons.contrast,
                    title: c.tr('Value Check (Escala de Cinza P&B)', 'Value Check (Grayscale B&W)'),
                    subtitle: c.tr(
                      'Verifica contraste e silhueta sem alterar as cores',
                      'Inspect contrast & silhouette non-destructively',
                    ),
                    toggleValue: c.valueCheckMode,
                    onTap: c.toggleValueCheckMode,
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-retro-console'),
                    icon: Icons.sports_esports_outlined,
                    title:
                        '${c.tr('Desafio Retrô', 'Retro Challenge')}: ${c.tr(kRetroConsoleProfiles.firstWhere((p) => p.id == c.retroConsoleProfile).labelPt, kRetroConsoleProfiles.firstWhere((p) => p.id == c.retroConsoleProfile).labelEn)}',
                    subtitle: c.tr(
                      'Toque para alternar Livre / Game Boy 4 / NES 16 / PICO-8 / SNES 32',
                      'Tap to cycle Free / Game Boy 4 / NES 16 / PICO-8 / SNES 32',
                    ),
                    onTap: () {
                      const vals = MobileRetroConsoleProfile.values;
                      final next =
                          vals[(vals.indexOf(c.retroConsoleProfile) + 1) % vals.length];
                      c.setRetroConsoleProfile(next);
                    },
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-zen-mode'),
                    icon: Icons.fullscreen,
                    title: c.tr('Modo Foco / Tela Zen', 'Zen Focus Mode'),
                    subtitle: c.tr(
                      'Esconde painéis para desenhar com ~95% da tela livre',
                      'Hide panels to draw with ~95% full-screen canvas',
                    ),
                    toggleValue: c.zenMode,
                    onTap: () {
                      c.toggleZenMode();
                      Navigator.of(ctx).pop();
                    },
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-tile-grid'),
                    icon: Icons.grid_goldenratio,
                    title:
                        '${c.tr('Grade de Tiles', 'Tile Grid')}: ${c.tileGridOverlaySize == 0 ? c.tr('Desl.', 'Off') : '${c.tileGridOverlaySize}×${c.tileGridOverlaySize}'}',
                    subtitle: c.tr(
                      'Alternar subdivisão 8×8 / 16×16 / 32×32',
                      'Cycle 8×8 / 16×16 / 32×32 subdivision',
                    ),
                    onTap: c.cycleTileGridOverlaySize,
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-rule-thirds'),
                    icon: Icons.grid_3x3,
                    title: c.tr('Regra dos Terços', 'Rule of Thirds'),
                    subtitle: c.tr(
                      'Linhas guia de composição artística no canvas',
                      'Artistic composition guide lines on canvas',
                    ),
                    toggleValue: c.showRuleOfThirds,
                    onTap: c.toggleRuleOfThirds,
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-perspective'),
                    icon: Icons.architecture,
                    title:
                        '${c.tr('Perspectiva', 'Perspective')}: ${c.perspectiveGuide.name}',
                    subtitle: c.tr(
                      'Alternar Desligado / 1 Ponto / 2 Pontos de fuga',
                      'Cycle Off / 1-Point / 2-Point perspective',
                    ),
                    onTap: c.cyclePerspectiveGuide,
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-color-blindness'),
                    icon: Icons.visibility_outlined,
                    title:
                        '${c.tr('Daltonismo', 'Color Blindness')}: ${c.colorBlindnessMode.name}',
                    subtitle: c.tr(
                      'Simular Protanopia / Deuteranopia / Tritanopia',
                      'Simulate Protanopia / Deuteranopia / Tritanopia',
                    ),
                    onTap: c.cycleColorBlindnessMode,
                  ),
                  buildOptionTile(
                    key: const Key('btn-mobile-locale'),
                    icon: Icons.translate_rounded,
                    title: c.tr(
                      'Idioma: Português (Brasil)',
                      'Language: English (US)',
                    ),
                    subtitle: c.tr(
                      'Toque para alternar para English (US)',
                      'Tap to switch to Português (Brasil)',
                    ),
                    onTap: () {
                      c.toggleLocale();
                    },
                  ),
                  buildOptionTile(
                    key: const Key('btn-theme'),
                    icon: c.isDarkTheme ? Icons.light_mode : Icons.dark_mode,
                    title: c.isDarkTheme
                        ? c.tr('Tema Claro', 'Light Theme')
                        : c.tr('Tema Escuro', 'Dark Theme'),
                    subtitle: c.tr(
                      'Alternar entre Espírito do Pixel e Slate Clean',
                      'Switch between Spirit of Pixel and Slate Clean',
                    ),
                    onTap: () {
                      c.toggleTheme();
                      Navigator.of(ctx).pop();
                    },
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Future<void> _showCustomizeThumbBarDialog(BuildContext context) async {
    final selected = List<String>.from(c.thumbQuickActions);
    final catalog = <(String id, String label)>[
      ('undo', c.tr('Desfazer', 'Undo')),
      ('redo', c.tr('Refazer', 'Redo')),
      ('eyedropper', c.tr('Conta-Gotas', 'Eyedropper')),
      ('eraser', c.tr('Borracha', 'Eraser')),
      ('pencil', c.tr('Lápis', 'Pencil')),
      ('alphaLock', c.tr('Trava Alpha', 'Alpha Lock')),
      ('swapColors', c.tr('Trocar Cores', 'Swap Colors')),
      ('grid', c.tr('Grade', 'Grid')),
      ('onion', c.tr('Casca Cebola', 'Onion Skin')),
      ('clean', c.tr('Limpar Serrilh.', 'Clean Jaggies')),
    ];
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(
            c.tr('Personalizar Barra de Polegar', 'Customize Thumb Bar'),
            style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.bold),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  c.tr(
                    'Selecione de 1 a 5 atalhos para a barra flutuante (${selected.length}/5):',
                    'Select 1 to 5 shortcuts for the floating bar (${selected.length}/5):',
                  ),
                  style: TextStyle(fontSize: 11, color: t.textSecondary),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final item in catalog)
                      FilterChip(
                        key: Key('thumb-opt-${item.$1}'),
                        label: Text(item.$2, style: const TextStyle(fontSize: 10.5)),
                        selected: selected.contains(item.$1),
                        onSelected: (isSel) {
                          setDialogState(() {
                            if (isSel) {
                              if (selected.length < 5) selected.add(item.$1);
                            } else if (selected.length > 1) {
                              selected.remove(item.$1);
                            }
                          });
                        },
                      ),
                  ],
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(c.tr('Cancelar', 'Cancel')),
            ),
            FilledButton(
              key: const Key('btn-save-thumb-bar'),
              onPressed: () {
                c.setThumbQuickActions(selected);
                Navigator.of(ctx).pop();
              },
              child: Text(c.tr('Salvar Barra', 'Save Bar')),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showMobilePixelTextDialog(BuildContext context) async {
    final textCtrl = TextEditingController(text: c.pixelTextValue);
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(c.tr('Texto Pixel Art', 'Pixel Art Text'),
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
        content: TextField(
          key: const Key('mobile-pixel-text-field'),
          controller: textCtrl,
          decoration: InputDecoration(
            labelText: c.tr('Texto para carimbar no quadro', 'Text to stamp on canvas'),
            isDense: true,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: Text(c.tr('Cancelar', 'Cancel')),
          ),
          FilledButton(
            onPressed: () {
              c.setPixelTextOptions(text: textCtrl.text);
              Navigator.of(ctx).pop();
            },
            child: Text(c.tr('Aplicar', 'Apply')),
          ),
        ],
      ),
    );
    textCtrl.dispose();
  }

  Future<void> _showMobileHslDialog(BuildContext context) async {
    double hueShift = 0;
    double satDelta = 0;
    double lightDelta = 0;
    MobileReplaceScope scope = MobileReplaceScope.cel;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(c.tr('Ajuste de Cores (HSL)', 'HSL Skins & Color Shift'),
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 6,
                  children: [
                    for (final entry in [
                      (MobileReplaceScope.cel, c.tr('Camada', 'Layer')),
                      (MobileReplaceScope.frame, c.tr('Quadro', 'Frame')),
                      (MobileReplaceScope.document, c.tr('Animação', 'Animation')),
                    ])
                      ChoiceChip(
                        label: Text(entry.$2, style: const TextStyle(fontSize: 10.5)),
                        selected: scope == entry.$1,
                        onSelected: (_) => setDialogState(() => scope = entry.$1),
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                Text('${c.tr('Matiz', 'Hue')}: ${hueShift.round()}°',
                    style: const TextStyle(fontSize: 11)),
                Slider(
                  min: -180,
                  max: 180,
                  value: hueShift,
                  onChanged: (v) => setDialogState(() => hueShift = v),
                ),
                Text('${c.tr('Saturação', 'Saturation')}: ${satDelta.round()}%',
                    style: const TextStyle(fontSize: 11)),
                Slider(
                  min: -100,
                  max: 100,
                  value: satDelta,
                  onChanged: (v) => setDialogState(() => satDelta = v),
                ),
                Text('${c.tr('Brilho', 'Lightness')}: ${lightDelta.round()}%',
                    style: const TextStyle(fontSize: 11)),
                Slider(
                  min: -100,
                  max: 100,
                  value: lightDelta,
                  onChanged: (v) => setDialogState(() => lightDelta = v),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(c.tr('Cancelar', 'Cancel')),
            ),
            FilledButton(
              key: const Key('btn-mobile-apply-hsl'),
              onPressed: () {
                c.adjustHslColors(
                  hueShiftDeg: hueShift,
                  satDelta: satDelta,
                  lightDelta: lightDelta,
                  scope: scope,
                );
                Navigator.of(ctx).pop();
              },
              child: Text(c.tr('Aplicar Cores', 'Apply Shift')),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showMobileHistoryDialog(BuildContext context) async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final tl = c.getHistoryTimeline();
          return AlertDialog(
            title: Text('Histórico Visual (${tl.entries.length})',
                style:
                    const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
            content: SizedBox(
              width: math.min(380.0, MediaQuery.sizeOf(ctx).width * 0.85),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Wrap(
                    spacing: 6,
                    children: [
                      ActionChip(
                        key: const Key('btn-mobile-capture-before'),
                        avatar: const Icon(Icons.camera_alt_outlined, size: 14),
                        label: const Text('Marcar "Antes"',
                            style: TextStyle(fontSize: 10.5)),
                        onPressed: () {
                          c.captureCompareBaselineNow();
                          setDialogState(() {});
                        },
                      ),
                      ChoiceChip(
                        key: const Key('btn-mobile-toggle-compare'),
                        label: Text(
                          c.isComparingBefore ? 'Vendo: ANTES' : 'Comparar Antes',
                          style: const TextStyle(fontSize: 10.5),
                        ),
                        selected: c.isComparingBefore,
                        onSelected: (_) {
                          c.setComparingBefore(!c.isComparingBefore);
                          setDialogState(() {});
                        },
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxHeight: 240),
                    child: ListView(
                      shrinkWrap: true,
                      children: [
                        ListTile(
                          dense: true,
                          selected: tl.activeIndex == -1,
                          title: const Text('0. Estado Inicial',
                              style: TextStyle(fontSize: 12)),
                          onTap: () {
                            c.jumpToHistoryIndex(-1);
                            setDialogState(() {});
                          },
                        ),
                        for (final e in tl.entries)
                          ListTile(
                            dense: true,
                            selected: e.index == tl.activeIndex,
                            title: Text('${e.index + 1}. ${e.label}',
                                style: const TextStyle(fontSize: 12)),
                            trailing: Text(
                              e.index == tl.activeIndex
                                  ? 'Atual'
                                  : (e.applied ? 'Aplicado' : 'Refazer'),
                              style: const TextStyle(fontSize: 10),
                            ),
                            onTap: () {
                              c.jumpToHistoryIndex(e.index);
                              setDialogState(() {});
                            },
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Fechar'),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _showMobileUsedColorsDialog(BuildContext context) async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final used = c.getUsedCanvasColors();
          return AlertDialog(
            key: const Key('mobile-used-colors-dialog'),
            title: Text(
              '${c.tr('Cores Usadas no Canvas', 'Used Canvas Colors')} (${used.length})',
              style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.bold),
            ),
            content: SizedBox(
              width: math.min(380.0, MediaQuery.sizeOf(ctx).width * 0.86),
              child: used.isEmpty
                  ? Text(c.tr('Nenhuma cor pintada ainda.', 'No colors painted yet.'))
                  : ConstrainedBox(
                      constraints: const BoxConstraints(maxHeight: 280),
                      child: ListView.builder(
                        shrinkWrap: true,
                        itemCount: used.length,
                        itemBuilder: (_, idx) {
                          final item = used[idx];
                          return ListTile(
                            dense: true,
                            contentPadding: EdgeInsets.zero,
                            leading: Container(
                              width: 22,
                              height: 22,
                              decoration: BoxDecoration(
                                color: item.rgba.toColor(),
                                borderRadius: BorderRadius.circular(5),
                                border: Border.all(color: t.border),
                              ),
                            ),
                            title: Text('${item.hex} · ${item.percent}% (${item.count}px)',
                                style: const TextStyle(fontFamily: 'monospace', fontSize: 11)),
                            trailing: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                TextButton(
                                  onPressed: () {
                                    c.setPrimaryColor(item.rgba);
                                    Navigator.of(ctx).pop();
                                  },
                                  child: Text(c.tr('Usar', 'Pick'),
                                      style: const TextStyle(fontSize: 10.5)),
                                ),
                                TextButton(
                                  onPressed: () {
                                    c.mergeUsedColorWithNearest(item.rgba);
                                    setDialogState(() {});
                                  },
                                  child: Text(c.tr('Mesclar', 'Merge'),
                                      style: const TextStyle(fontSize: 10.5)),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: Text(c.tr('Fechar', 'Close')),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _showMobileStampPickerSheet(BuildContext context) async {
    String selectedCat = 'all';
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: t.bgPanel,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          final filteredBuiltins = selectedCat == 'all'
              ? kBuiltinStampLibrary
              : kBuiltinStampLibrary
                  .where((s) => s.category.name == selectedCat)
                  .toList();
          final previews = filteredBuiltins.map((st) {
            final buf = StudioV35Engines.renderBuiltinStampBuffer(
              st.id,
              c.primaryColor,
              c.secondaryColor,
              useActiveColorTint: c.builtinStampUseActiveColor,
            );
            return (
              preset: st,
              width: buf.width,
              height: buf.height,
              png: PngSpritesheetExporter.encodePngRgba(buf, scale: 2),
            );
          }).toList();

          return SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 14),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.auto_awesome_mosaic_outlined,
                          size: 16, color: t.accent),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                          c.tr('Biblioteca de Carimbos 16-Bit', '16-Bit Stamp Library'),
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w800,
                            color: t.textPrimary,
                          ),
                        ),
                      ),
                      ChoiceChip(
                        key: const Key('btn-mobile-stamp-tint-toggle'),
                        label: Text(
                          c.builtinStampUseActiveColor
                              ? c.tr('Cor: Ativa', 'Color: Active')
                              : c.tr('Cor: 16-Bit', 'Color: 16-Bit'),
                          style: const TextStyle(fontSize: 10.5),
                        ),
                        selected: c.builtinStampUseActiveColor,
                        onSelected: (_) {
                          c.toggleBuiltinStampTintMode();
                          setSheetState(() {});
                        },
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 5,
                    children: [
                      for (final cat in [
                        ('all', c.tr('Todos (12)', 'All (12)')),
                        ('rpg', 'RPG'),
                        ('nature', c.tr('Natureza', 'Nature')),
                        ('ui', 'UI'),
                        ('saved', '★ ${c.savedCustomStamps.length}'),
                      ])
                        ChoiceChip(
                          label: Text(cat.$2, style: const TextStyle(fontSize: 10)),
                          selected: selectedCat == cat.$1,
                          onSelected: (_) => setSheetState(() => selectedCat = cat.$1),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  if (selectedCat == 'saved')
                    c.savedCustomStamps.isEmpty
                        ? Padding(
                            padding: const EdgeInsets.all(14),
                            child: Text(
                              c.tr('Salve qualquer carimbo ativo tocando em "★ Salvar" abaixo.', 'Save any active stamp tapping "★ Save" below.'),
                              style: TextStyle(fontSize: 11, color: t.textSecondary),
                            ),
                          )
                        : GridView.builder(
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 4,
                              crossAxisSpacing: 8,
                              mainAxisSpacing: 8,
                              childAspectRatio: 0.86,
                            ),
                            itemCount: c.savedCustomStamps.length,
                            itemBuilder: (_, idx) {
                              final sv = c.savedCustomStamps[idx];
                              final png = PngSpritesheetExporter.encodePngRgba(sv.buffer, scale: 2);
                              return InkWell(
                                onTap: () {
                                  c.selectSavedCustomStamp(sv.id);
                                  Navigator.of(ctx).pop();
                                },
                                onLongPress: () {
                                  c.deleteSavedCustomStamp(sv.id);
                                  setSheetState(() {});
                                },
                                child: Container(
                                  padding: const EdgeInsets.all(6),
                                  decoration: BoxDecoration(
                                    color: t.bgElevated,
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(color: t.border),
                                  ),
                                  child: Column(
                                    children: [
                                      Expanded(
                                        child: Image.memory(png, filterQuality: FilterQuality.none),
                                      ),
                                      Text(sv.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 9)),
                                    ],
                                  ),
                                ),
                              );
                            },
                          )
                  else
                    GridView.builder(
                      key: const Key('mobile-stamp-picker-grid'),
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 4,
                        crossAxisSpacing: 8,
                        mainAxisSpacing: 8,
                        childAspectRatio: 0.86,
                      ),
                      itemCount: previews.length,
                      itemBuilder: (_, idx) {
                        final item = previews[idx];
                        final selected = c.hasCustomBrush &&
                            c.activeBuiltinStampId == item.preset.id;
                        return InkWell(
                          key: Key('mobile-stamp-item-${item.preset.id}'),
                          borderRadius: BorderRadius.circular(10),
                          onTap: () {
                            if (selected) {
                              c.clearCustomBrush();
                            } else {
                              c.selectBuiltinStamp(item.preset.id);
                            }
                            Navigator.of(ctx).pop();
                          },
                          child: Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: selected ? t.accentSoft : t.bgElevated,
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(
                                color: selected ? t.accent : t.border,
                                width: selected ? 1.8 : 1,
                              ),
                            ),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Expanded(
                                  child: Image.memory(
                                    item.png,
                                    filterQuality: FilterQuality.none,
                                    fit: BoxFit.contain,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  c.tr(item.preset.labelPt, item.preset.labelEn),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.w700,
                                    color: selected ? t.accent : t.textPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      OutlinedButton.icon(
                        onPressed: () {
                          Navigator.of(ctx).pop();
                          c.captureSelectionAsCustomBrush();
                        },
                        icon: const Icon(Icons.crop, size: 15),
                        label: Text(
                          c.tr('Capturar Seleção', 'Capture Selection'),
                          style: const TextStyle(fontSize: 11),
                        ),
                      ),
                      if (c.hasCustomBrush) ...[
                        OutlinedButton.icon(
                          onPressed: () {
                            c.saveCurrentCustomBrushToLibrary();
                            setSheetState(() {});
                          },
                          icon: const Icon(Icons.star_border, size: 15),
                          label: Text(c.tr('★ Salvar', '★ Save'),
                              style: const TextStyle(fontSize: 11)),
                        ),
                        FilledButton.icon(
                          onPressed: () {
                            c.clearCustomBrush();
                            Navigator.of(ctx).pop();
                          },
                          icon: const Icon(Icons.edit_outlined, size: 15),
                          label: Text(
                            c.tr('Voltar ao Lápis', 'Back to Pencil'),
                            style: const TextStyle(fontSize: 11),
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Future<void> _showMobileCommandPaletteDialog(BuildContext context) async {
    final queryCtrl = TextEditingController();
    String query = '';
    final entries = <({String id, String cat, String label, String keys, VoidCallback run})>[
      (
        id: 'selout',
        cat: c.tr('Acabamento', 'Finishing'),
        label: c.tr('Contorno Colorido Inteligente (Selout)', 'Smart Colored Outline (Selout)'),
        keys: 'selout outline contorno colorido hue',
        run: c.applySelectiveOutlineToActive,
      ),
      (
        id: 'value_check',
        cat: c.tr('Visualizar', 'View'),
        label: c.tr('Alternar Value Check (Escala de Cinza P&B)', 'Toggle Value Check (B&W)'),
        keys: 'value check grayscale preto branco cinza contraste',
        run: c.toggleValueCheckMode,
      ),
      (
        id: 'spray',
        cat: c.tr('Pincel', 'Brush'),
        label: c.tr('Ativar Tinta Spray / Aerógrafo', 'Enable Pixel Spray / Airbrush'),
        keys: 'spray aerografo textura pincel',
        run: () {
          c.setActiveTool(MobileToolId.pencil);
          c.clearCustomBrush();
          c.setBrushInkMode(MobileBrushInkMode.spray);
        },
      ),
      (
        id: 'fx_hitflash',
        cat: c.tr('Combate FX', 'Combat FX'),
        label: c.tr('Gerar Hit-Flash (Piscada de Dano)', 'Generate Hit-Flash'),
        keys: 'combat fx hit flash dano piscada',
        run: () => c.applyCombatFxPreset(MobileCombatFxPreset.hitFlash),
      ),
      (
        id: 'fx_dash',
        cat: c.tr('Combate FX', 'Combat FX'),
        label: c.tr('Gerar Rastro de Dash (Afterimage)', 'Generate Dash Trail'),
        keys: 'combat fx dash afterimage rastro',
        run: () => c.applyCombatFxPreset(MobileCombatFxPreset.dashAfterimage),
      ),
      (
        id: 'fx_shake',
        cat: c.tr('Combate FX', 'Combat FX'),
        label: c.tr('Gerar Tremor de Impacto (Shake)', 'Generate Impact Shake'),
        keys: 'combat fx shake tremor impacto',
        run: () => c.applyCombatFxPreset(MobileCombatFxPreset.impactShake),
      ),
      (
        id: 'fx_smear',
        cat: c.tr('Combate FX', 'Combat FX'),
        label: c.tr('Gerar Arco de Golpe (Sword Smear)', 'Generate Sword Smear'),
        keys: 'combat fx smear espada corte',
        run: () => c.applyCombatFxPreset(MobileCombatFxPreset.swordSmear),
      ),
      for (final st in kBuiltinStampLibrary)
        (
          id: 'stamp_${st.id}',
          cat: c.tr('Carimbo', 'Stamp'),
          label: '${c.tr('Carimbo', 'Stamp')}: ${c.tr(st.labelPt, st.labelEn)}',
          keys: 'carimbo stamp ${st.labelPt} ${st.labelEn} ${st.id}'.toLowerCase(),
          run: () => c.selectBuiltinStamp(st.id),
        ),
      for (final p in kRetroConsoleProfiles)
        (
          id: 'retro_${p.id.name}',
          cat: c.tr('Desafio Retrô', 'Retro'),
          label: c.tr(p.labelPt, p.labelEn),
          keys: 'retro console desafio ${p.id.name} ${p.labelPt} ${p.labelEn}'.toLowerCase(),
          run: () => c.setRetroConsoleProfile(p.id),
        ),
      (
        id: 'tilemap',
        cat: c.tr('Mapa', 'Tilemap'),
        label: c.tr('Abrir Editor de Mapa (Auto-Tile 9-Slice)', 'Open Tilemap Painter (Auto-Tile)'),
        keys: 'tilemap mapa blocos auto tile 9 slice',
        run: () => unawaited(_showMobileTilemapEditorDialog(context)),
      ),
      (
        id: 'export',
        cat: c.tr('Exportar', 'Export'),
        label: c.tr('Exportar (.ICO, Emotes, SVG, CSS, Código)', 'Export (.ICO, Emotes, SVG, CSS, Code)'),
        keys: 'exportar ico emotes svg css codigo arduino pico8',
        run: () => unawaited(_showPxForgeDialog(context)),
      ),
      (
        id: 'theme',
        cat: c.tr('Aparência', 'Theme'),
        label: c.tr('Alternar Tema Claro / Escuro', 'Toggle Light / Dark Theme'),
        keys: 'tema theme claro escuro dark light',
        run: c.toggleTheme,
      ),
      (
        id: 'locale',
        cat: c.tr('Idioma', 'Language'),
        label: c.tr('Alternar Idioma (PT-BR ↔ EN-US)', 'Switch Language (PT-BR ↔ EN-US)'),
        keys: 'idioma language portugues english',
        run: c.toggleLocale,
      ),
    ];

    try {
      await showDialog<void>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setDialogState) {
            final q = query.trim().toLowerCase();
            final matches = q.isEmpty
                ? entries
                : entries
                    .where((e) =>
                        '${e.cat} ${e.label} ${e.keys}'.toLowerCase().contains(q))
                    .toList();
            return AlertDialog(
              key: const Key('mobile-command-palette-dialog'),
              title: Row(
                children: [
                  Icon(Icons.search_rounded, size: 18, color: t.accent),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      c.tr('Busca Rápida de Comandos', 'Quick Command Search'),
                      style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.bold),
                    ),
                  ),
                ],
              ),
              content: SizedBox(
                width: math.min(400.0, MediaQuery.sizeOf(ctx).width * 0.88),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    TextField(
                      key: const Key('input-mobile-command-search'),
                      controller: queryCtrl,
                      autofocus: true,
                      decoration: InputDecoration(
                        isDense: true,
                        hintText: c.tr(
                          'Buscar Selout, Spray, Combate FX, Retrô...',
                          'Search Selout, Spray, Combat FX, Retro...',
                        ),
                        prefixIcon: const Icon(Icons.search, size: 16),
                      ),
                      onChanged: (v) => setDialogState(() => query = v),
                    ),
                    const SizedBox(height: 8),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxHeight: 260),
                      child: ListView.builder(
                        shrinkWrap: true,
                        itemCount: matches.length,
                        itemBuilder: (_, idx) {
                          final item = matches[idx];
                          return ListTile(
                            key: Key('mobile-cmd-${item.id}'),
                            dense: true,
                            contentPadding: const EdgeInsets.symmetric(horizontal: 6),
                            title: Text(item.label, style: const TextStyle(fontSize: 12)),
                            trailing: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(
                                color: t.bgElevated,
                                borderRadius: BorderRadius.circular(4),
                              ),
                              child: Text(item.cat, style: TextStyle(fontSize: 9.5, color: t.textSecondary)),
                            ),
                            onTap: () {
                              Navigator.of(ctx).pop();
                              item.run();
                            },
                          );
                        },
                      ),
                    ),
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  child: Text(c.tr('Fechar', 'Close')),
                ),
              ],
            );
          },
        ),
      );
    } finally {
      WidgetsBinding.instance.addPostFrameCallback((_) => queryCtrl.dispose());
    }
  }

  Future<void> _showMobileTilemapEditorDialog(BuildContext context) async {
    int cols = 6;
    int rows = 4;
    int selectedTile = 0;
    bool eraseMode = false;
    bool autoTile9Slice = false;
    final tiles = c.document.frames
        .map((f) => c.document.compositeFrame(f.id))
        .toList();
    final tilePngs = tiles
        .map((b) => PngSpritesheetExporter.encodePngRgba(b, scale: 1))
        .toList();
    List<int> grid = List<int>.filled(cols * rows, -1);

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Editor de Mapa de Tiles',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
          content: SizedBox(
            width: math.min(400.0, MediaQuery.sizeOf(ctx).width * 0.88),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    spacing: 6,
                    children: [
                      ActionChip(
                        label: Text('Cols: $cols',
                            style: const TextStyle(fontSize: 10.5)),
                        onPressed: () => setDialogState(() {
                          cols = cols >= 10 ? 3 : cols + 1;
                          grid = List<int>.filled(cols * rows, -1);
                        }),
                      ),
                      ActionChip(
                        label: Text('Lin: $rows',
                            style: const TextStyle(fontSize: 10.5)),
                        onPressed: () => setDialogState(() {
                          rows = rows >= 10 ? 3 : rows + 1;
                          grid = List<int>.filled(cols * rows, -1);
                        }),
                      ),
                      ChoiceChip(
                        label: const Text('Apagar',
                            style: TextStyle(fontSize: 10.5)),
                        selected: eraseMode,
                        onSelected: (_) =>
                            setDialogState(() => eraseMode = !eraseMode),
                      ),
                      ChoiceChip(
                        key: const Key('btn-mobile-autotile-9slice'),
                        label: Text(
                          autoTile9Slice ? 'Auto-Tile 9-Slice: ON' : 'Auto-Tile 9-Slice',
                          style: const TextStyle(fontSize: 10.5),
                        ),
                        selected: autoTile9Slice,
                        onSelected: (_) => setDialogState(() {
                          autoTile9Slice = !autoTile9Slice;
                          if (autoTile9Slice) {
                            grid = StudioV35Engines.applyAutoTiling9Slice(
                              grid,
                              cols,
                              rows,
                              math.max(1, tiles.length),
                            );
                          }
                        }),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  SizedBox(
                    height: 44,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: tilePngs.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 6),
                      itemBuilder: (_, idx) => InkWell(
                        onTap: () => setDialogState(() {
                          eraseMode = false;
                          selectedTile = idx;
                        }),
                        child: Container(
                          width: 40,
                          height: 40,
                          padding: const EdgeInsets.all(2),
                          decoration: BoxDecoration(
                            border: Border.all(
                              color: (!eraseMode && selectedTile == idx)
                                  ? t.accent
                                  : t.border,
                              width: 1.5,
                            ),
                            borderRadius: BorderRadius.circular(5),
                          ),
                          child: Image.memory(
                            tilePngs[idx],
                            filterQuality: FilterQuality.none,
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  GridView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: cols,
                      crossAxisSpacing: 2,
                      mainAxisSpacing: 2,
                    ),
                    itemCount: cols * rows,
                    itemBuilder: (_, cellIdx) {
                      final tIdx = grid[cellIdx];
                      return InkWell(
                        onTap: () => setDialogState(() {
                          grid[cellIdx] = eraseMode ? -1 : selectedTile;
                          if (autoTile9Slice) {
                            grid = StudioV35Engines.applyAutoTiling9Slice(
                              grid,
                              cols,
                              rows,
                              math.max(1, tiles.length),
                            );
                          }
                        }),
                        child: Container(
                          decoration: BoxDecoration(
                            color: t.bgElevated,
                            border: Border.all(color: t.border),
                          ),
                          child: tIdx >= 0 && tIdx < tilePngs.length
                              ? Image.memory(
                                  tilePngs[tIdx],
                                  filterQuality: FilterQuality.none,
                                  fit: BoxFit.contain,
                                )
                              : null,
                        ),
                      );
                    },
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancelar'),
            ),
            FilledButton(
              key: const Key('btn-mobile-apply-tilemap'),
              onPressed: () {
                final rendered = ProToolsEngine.renderTilemapGridToBuffer(
                  tiles,
                  grid,
                  cols,
                  rows,
                );
                c.applyTilemapMapAsProject(
                  rendered,
                  name: '${c.document.name}_Mapa_${cols}x$rows',
                );
                Navigator.of(ctx).pop();
              },
              child: const Text('Criar Mapa'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showResizeCanvasDialog(BuildContext context) async {
    final wCtrl = TextEditingController(text: c.width.toString());
    final hCtrl = TextEditingController(text: c.height.toString());
    bool centerAnchor = false;

    try {
      await showDialog<void>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setDialogState) => AlertDialog(
            title: const Text('Expandir / Redimensionar Canvas',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'Altere as dimensões (ex.: de 50×50 para 75×75) preservando toda a arte desenhada.',
                    style: TextStyle(fontSize: 12),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          key: const Key('input-resize-width'),
                          controller: wCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: 'Largura (px)',
                            isDense: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          key: const Key('input-resize-height'),
                          controller: hCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: 'Altura (px)',
                            isDense: true,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  CheckboxListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Centralizar arte existente',
                        style: TextStyle(fontSize: 12)),
                    value: centerAnchor,
                    onChanged: (v) =>
                        setDialogState(() => centerAnchor = v ?? false),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Cancelar'),
              ),
              FilledButton(
                key: const Key('btn-confirm-resize'),
                onPressed: () {
                  final nw = int.tryParse(wCtrl.text) ?? c.width;
                  final nh = int.tryParse(hCtrl.text) ?? c.height;
                  c.resizeCanvas(nw, nh, centerAnchor: centerAnchor);
                  Navigator.of(ctx).pop();
                },
                child: const Text('Aplicar'),
              ),
            ],
          ),
        ),
      );
    } finally {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        wCtrl.dispose();
        hCtrl.dispose();
      });
    }
  }

  Future<void> _showNewProjectDialog(BuildContext context) async {
    final nameCtrl = TextEditingController(text: 'Novo_Sprite_Mobile');
    final wCtrl = TextEditingController(text: '32');
    final hCtrl = TextEditingController(text: '32');

    try {
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(
            c.tr('Novo Projeto — Studio Pixel Art', 'New Project — Studio Pixel Art'),
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  c.tr('Templates Prontos (1 Toque):', 'Quick-Start Templates (1 Tap):'),
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: t.textSecondary),
                ),
                const SizedBox(height: 5),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    for (final tpl in kProjectStarterTemplates)
                      ActionChip(
                        key: Key('btn-mobile-starter-${tpl.id}'),
                        label: Text(
                          c.tr(tpl.namePt, tpl.nameEn),
                          style: const TextStyle(fontSize: 10),
                        ),
                        onPressed: () {
                          c.createProjectFromStarterTemplate(tpl.id);
                          Navigator.of(ctx).pop();
                        },
                      ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  key: const Key('input-new-name'),
                  controller: nameCtrl,
                  decoration: InputDecoration(
                    labelText: c.tr('Nome do Projeto', 'Project Name'),
                    isDense: true,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    for (final dim in [16, 32, 50, 64, 75, 128])
                      ActionChip(
                        label: Text('$dim×$dim',
                            style: const TextStyle(fontSize: 11)),
                        onPressed: () {
                          wCtrl.text = dim.toString();
                          hCtrl.text = dim.toString();
                        },
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        key: const Key('input-new-width'),
                        controller: wCtrl,
                        keyboardType: TextInputType.number,
                        decoration: InputDecoration(
                          labelText: c.tr('Largura (px)', 'Width (px)'),
                          isDense: true,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        key: const Key('input-new-height'),
                        controller: hCtrl,
                        keyboardType: TextInputType.number,
                        decoration: InputDecoration(
                          labelText: c.tr('Altura (px)', 'Height (px)'),
                          isDense: true,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(c.tr('Cancelar', 'Cancel')),
            ),
            FilledButton(
              key: const Key('btn-confirm-new-project'),
              onPressed: () {
                final nw = int.tryParse(wCtrl.text) ?? 32;
                final nh = int.tryParse(hCtrl.text) ?? 32;
                c.createNewProject(
                  name: nameCtrl.text,
                  newWidth: nw,
                  newHeight: nh,
                );
                Navigator.of(ctx).pop();
              },
              child: Text(c.tr('Criar Projeto', 'Create Project')),
            ),
          ],
        ),
      );
    } finally {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        nameCtrl.dispose();
        wCtrl.dispose();
        hCtrl.dispose();
      });
    }
  }

  Future<void> _showPxForgeDialog(BuildContext context) async {
    final exported = c.exportPxForgeJson();
    final jsonCtrl = TextEditingController(text: exported);
    String exportFeedback = '';
    bool feedbackIsError = false;
    int exportScale = 4;
    bool useSolidBg = false;
    bool trimSpritesheet = false;
    RGBA solidBgColor = const RGBA(20, 16, 28);
    int sliceCols = 4;
    int sliceRows = 1;
    final slug = _safeFileSlug(c.document.name);

    try {
      await showDialog<void>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setDialogState) {
            final maxW = math.min(440.0, MediaQuery.sizeOf(ctx).width * 0.88);
            return AlertDialog(
              title: Text(
                c.tr('Arquivos, Galeria & Exportação (.pxforge)', 'Files, Gallery & Export (.pxforge)'),
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
              ),
              content: SizedBox(
                width: maxW,
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Galeria Visual — Meus Projetos com Miniaturas
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              'Galeria Visual — Meus Projetos (${c.galleryProjects.length}):',
                              style: const TextStyle(
                                  fontSize: 11, fontWeight: FontWeight.bold),
                            ),
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-save-gallery'),
                            avatar: const Icon(Icons.collections_bookmark_outlined,
                                size: 14),
                            label: const Text('Salvar na Galeria',
                                style: TextStyle(fontSize: 10)),
                            onPressed: () {
                              final saved = c.saveCurrentToGallery();
                              setDialogState(() {
                                exportFeedback =
                                    'Projeto "${saved.name}" salvo na Galeria Visual!';
                                feedbackIsError = false;
                              });
                            },
                          ),
                        ],
                      ),
                      if (c.galleryProjects.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        SizedBox(
                          height: 108,
                          child: ListView.separated(
                            scrollDirection: Axis.horizontal,
                            itemCount: c.galleryProjects.length,
                            separatorBuilder: (_, _) => const SizedBox(width: 6),
                            itemBuilder: (_, idx) {
                              final item = c.galleryProjects[idx];
                              return Container(
                                width: 96,
                                padding: const EdgeInsets.all(5),
                                decoration: BoxDecoration(
                                  color: t.bgElevated,
                                  borderRadius: BorderRadius.circular(7),
                                  border: Border.all(color: t.border),
                                ),
                                child: Column(
                                  children: [
                                    Expanded(
                                      child: InkWell(
                                        onTap: () {
                                          c.openProjectFromGallery(item.id);
                                          Navigator.of(ctx).pop();
                                        },
                                        child: Image.memory(
                                          item.thumbnailPng,
                                          filterQuality: FilterQuality.none,
                                          fit: BoxFit.contain,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 3),
                                    Text(
                                      item.name,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 9.5,
                                        fontWeight: FontWeight.bold,
                                        color: t.textPrimary,
                                      ),
                                    ),
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text(
                                          '${item.width}×${item.height}',
                                          style: TextStyle(
                                            fontSize: 8.5,
                                            color: t.textSecondary,
                                          ),
                                        ),
                                        Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            InkWell(
                                              onTap: () {
                                                c.duplicateGalleryEntry(item.id);
                                                setDialogState(() {});
                                              },
                                              child: Icon(Icons.copy,
                                                  size: 13,
                                                  color: t.textSecondary),
                                            ),
                                            const SizedBox(width: 4),
                                            InkWell(
                                              onTap: () {
                                                c.deleteGalleryEntry(item.id);
                                                setDialogState(() {});
                                              },
                                              child: Icon(Icons.delete_outline,
                                                  size: 13, color: t.danger),
                                            ),
                                          ],
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                        ),
                      ],
                      const SizedBox(height: 10),
                      const Text(
                        'Abrir / Salvar Arquivos Reais no Celular (Android SAF):',
                        style: TextStyle(
                            fontSize: 11, fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          ActionChip(
                            key: const Key('btn-mobile-save-pxforge-file'),
                            avatar: const Icon(Icons.save_as_outlined, size: 15),
                            label: const Text('Salvar .pxforge',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final raw = c.exportPxForgeJson();
                              final msg = await _saveOrFallbackExport(
                                suggestedName: '$slug.pxforge',
                                mimeType: 'application/json',
                                bytes: Uint8List.fromList(utf8.encode(raw)),
                                clipboardFallbackText: raw,
                                successLabel: 'Projeto .pxforge',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-open-pxforge-file'),
                            avatar: const Icon(Icons.folder_open_outlined,
                                size: 15),
                            label: const Text('Abrir .pxforge',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final picked =
                                  await AndroidFileBridge.pickAnyDocument();
                              if (picked.status == NativeIoStatus.ok) {
                                final text = utf8.decode(
                                  picked.data!.bytes,
                                  allowMalformed: true,
                                );
                                final ok = c.importPxForgeJson(text);
                                if (ok && ctx.mounted) {
                                  Navigator.of(ctx).pop();
                                  return;
                                }
                                setDialogState(() {
                                  exportFeedback = c.statusMessage;
                                  feedbackIsError = true;
                                });
                              } else if (picked.status ==
                                  NativeIoStatus.unavailable) {
                                setDialogState(() {
                                  exportFeedback =
                                      'Cole o JSON .pxforge abaixo e toque em "Carregar JSON".';
                                  feedbackIsError = false;
                                });
                              } else if (picked.status ==
                                  NativeIoStatus.error) {
                                setDialogState(() {
                                  exportFeedback =
                                      'Erro ao abrir arquivo: ${picked.errorMessage}';
                                  feedbackIsError = true;
                                });
                              }
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-import-ase'),
                            avatar: const Icon(Icons.file_open_outlined,
                                size: 15),
                            label: const Text('Importar .aseprite',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final picked =
                                  await AndroidFileBridge.pickAnyDocument();
                              if (picked.status == NativeIoStatus.ok) {
                                final ok = c.importAsepriteBytes(
                                  picked.data!.bytes,
                                  fallbackName: picked.data!.name
                                      .replaceAll(RegExp(r'\.[^.]+$'), ''),
                                );
                                if (ok && ctx.mounted) {
                                  Navigator.of(ctx).pop();
                                  return;
                                }
                                setDialogState(() {
                                  exportFeedback = c.statusMessage;
                                  feedbackIsError = true;
                                });
                              } else if (picked.status ==
                                  NativeIoStatus.error) {
                                setDialogState(() {
                                  exportFeedback =
                                      'Erro ao abrir .aseprite: ${picked.errorMessage}';
                                  feedbackIsError = true;
                                });
                              }
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-import-gif'),
                            avatar: const Icon(Icons.gif_outlined, size: 15),
                            label: const Text('Importar GIF',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final picked =
                                  await AndroidFileBridge.pickAnyDocument();
                              if (picked.status == NativeIoStatus.ok) {
                                final ok = c.importAnimatedGifBytes(
                                  picked.data!.bytes,
                                  name: picked.data!.name
                                      .replaceAll(RegExp(r'\.[^.]+$'), ''),
                                );
                                if (ok && ctx.mounted) {
                                  Navigator.of(ctx).pop();
                                  return;
                                }
                                setDialogState(() {
                                  exportFeedback = c.statusMessage;
                                  feedbackIsError = true;
                                });
                              } else if (picked.status ==
                                  NativeIoStatus.error) {
                                setDialogState(() {
                                  exportFeedback =
                                      'Erro ao abrir GIF: ${picked.errorMessage}';
                                  feedbackIsError = true;
                                });
                              }
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-import-spritesheet'),
                            avatar: const Icon(Icons.view_comfy_alt_outlined,
                                size: 15),
                            label: Text('Fatiar Sheet ($sliceCols×$sliceRows)',
                                style: const TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final picked = await AndroidFileBridge.pickImage();
                              if (picked.status == NativeIoStatus.ok) {
                                final ok = c.importSpritesheetPngBytes(
                                  picked.data!.bytes,
                                  sliceCols,
                                  sliceRows,
                                  name: picked.data!.name
                                      .replaceAll(RegExp(r'\.[^.]+$'), ''),
                                );
                                if (ok && ctx.mounted) {
                                  Navigator.of(ctx).pop();
                                  return;
                                }
                                setDialogState(() {
                                  exportFeedback = c.statusMessage;
                                  feedbackIsError = true;
                                });
                              }
                            },
                          ),
                          ActionChip(
                            label: Text('Cols: $sliceCols',
                                style: const TextStyle(fontSize: 10)),
                            onPressed: () => setDialogState(() {
                              sliceCols = sliceCols >= 8 ? 1 : sliceCols + 1;
                            }),
                          ),
                          ActionChip(
                            label: Text('Lin: $sliceRows',
                                style: const TextStyle(fontSize: 10)),
                            onPressed: () => setDialogState(() {
                              sliceRows = sliceRows >= 8 ? 1 : sliceRows + 1;
                            }),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      const Text(
                        'Exportar Imagens, Animação & Spritesheets (Arquivos Reais):',
                        style: TextStyle(
                            fontSize: 11, fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 5,
                        runSpacing: 5,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Text(
                            'Escala PNG/GIF (${c.width * exportScale}×${c.height * exportScale}px):',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.bold,
                              color: t.textSecondary,
                            ),
                          ),
                          for (final sc in ProToolsEngine.allowedExportScales)
                            ChoiceChip(
                              key: Key('mobile-export-scale-${sc}x'),
                              label: Text('${sc}x',
                                  style: const TextStyle(fontSize: 10)),
                              selected: exportScale == sc,
                              onSelected: (_) =>
                                  setDialogState(() => exportScale = sc),
                            ),
                          ChoiceChip(
                            key: const Key('mobile-export-solid-bg'),
                            label: Text(
                              useSolidBg ? 'Fundo: Sólido' : 'Fundo: Transp.',
                              style: const TextStyle(fontSize: 10),
                            ),
                            selected: useSolidBg,
                            onSelected: (_) =>
                                setDialogState(() => useSolidBg = !useSolidBg),
                          ),
                          ChoiceChip(
                            key: const Key('mobile-export-auto-trim'),
                            label: Text(
                              trimSpritesheet
                                  ? c.tr('Recorte Auto: ATIVO', 'Auto-Trim: ON')
                                  : c.tr('Recorte Auto', 'Auto-Trim'),
                              style: const TextStyle(fontSize: 10),
                            ),
                            selected: trimSpritesheet,
                            onSelected: (_) => setDialogState(
                                () => trimSpritesheet = !trimSpritesheet),
                          ),
                        ],
                      ),
                      if (useSolidBg) ...[
                        const SizedBox(height: 5),
                        Wrap(
                          spacing: 6,
                          children: [
                            for (final bgOpt in [
                              ('Escuro', const RGBA(20, 16, 28)),
                              ('Branco', const RGBA(255, 255, 255)),
                              ('Preto', const RGBA(0, 0, 0)),
                              ('Primária', c.primaryColor),
                            ])
                              ActionChip(
                                avatar: Container(
                                  width: 12,
                                  height: 12,
                                  decoration: BoxDecoration(
                                    color: bgOpt.$2.toColor(),
                                    borderRadius: BorderRadius.circular(3),
                                    border: Border.all(color: t.border),
                                  ),
                                ),
                                label: Text(bgOpt.$1,
                                    style: const TextStyle(fontSize: 9.5)),
                                onPressed: () => setDialogState(
                                    () => solidBgColor = bgOpt.$2),
                              ),
                          ],
                        ),
                      ],
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          ActionChip(
                            key: const Key('btn-mobile-export-png'),
                            avatar:
                                const Icon(Icons.image_outlined, size: 15),
                            label: Text('Frame PNG (${exportScale}x)',
                                style: const TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final pngBytes = c.exportActiveFramePngBytes(
                                scale: exportScale,
                                backgroundColor:
                                    useSolidBg ? solidBgColor : null,
                              );
                              final msg = await _saveOrFallbackExport(
                                suggestedName: '${slug}_${exportScale}x.png',
                                mimeType: 'image/png',
                                bytes: pngBytes,
                                clipboardFallbackText: base64Encode(pngBytes),
                                successLabel:
                                    'Frame PNG (${c.width * exportScale}×${c.height * exportScale}px)',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-gif'),
                            avatar:
                                const Icon(Icons.gif_box_outlined, size: 15),
                            label: Text('GIF89a (${exportScale}x)',
                                style: const TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final bytes = c.exportAnimatedGifBytes(
                                scale: exportScale,
                                backgroundColor:
                                    useSolidBg ? solidBgColor : null,
                              );
                              final msg = await _saveOrFallbackExport(
                                suggestedName: '${slug}_${exportScale}x.gif',
                                mimeType: 'image/gif',
                                bytes: bytes,
                                clipboardFallbackText: base64Encode(bytes),
                                successLabel:
                                    'GIF89a (${c.width * exportScale}×${c.height * exportScale}px)',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-timelapse'),
                            avatar: const Icon(Icons.timelapse_outlined, size: 15),
                            label: Text('Timelapse GIF (${exportScale}x)',
                                style: const TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final bytes = c.exportTimelapseGifBytes(
                                scale: exportScale,
                                backgroundColor:
                                    useSolidBg ? solidBgColor : null,
                              );
                              final msg = await _saveOrFallbackExport(
                                suggestedName:
                                    '${slug}_timelapse_${exportScale}x.gif',
                                mimeType: 'image/gif',
                                bytes: bytes,
                                clipboardFallbackText: base64Encode(bytes),
                                successLabel: 'Timelapse GIF',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-spritesheet-png'),
                            avatar:
                                const Icon(Icons.grid_on_outlined, size: 15),
                            label: const Text('Spritesheet PNG',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final bundle = c.exportSpritesheetBundle(
                                config: SpritesheetExportConfig(
                                  trimTransparent: trimSpritesheet,
                                ),
                              );
                              final msg = await _saveOrFallbackExport(
                                suggestedName: '${slug}_sheet.png',
                                mimeType: 'image/png',
                                bytes: bundle.pngBytes,
                                clipboardFallbackText:
                                    base64Encode(bundle.pngBytes),
                                successLabel:
                                    'Spritesheet PNG (${bundle.layout.sheetWidth}×${bundle.layout.sheetHeight})',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key(
                                'btn-mobile-export-spritesheet-godot'),
                            avatar:
                                const Icon(Icons.grid_view_outlined, size: 15),
                            label: const Text('Godot (PNG + JSON)',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final bundle = c.exportSpritesheetBundle(
                                config: SpritesheetExportConfig(
                                  enginePreset:
                                      EngineExportPreset.godotSpriteframes,
                                  trimTransparent: trimSpritesheet,
                                ),
                              );
                              final pngMsg = await _saveOrFallbackExport(
                                suggestedName: '${slug}_godot.png',
                                mimeType: 'image/png',
                                bytes: bundle.pngBytes,
                                successLabel: 'Spritesheet PNG',
                              );
                              final jsonMsg = await _saveOrFallbackExport(
                                suggestedName: '${slug}_godot.json',
                                mimeType: 'application/json',
                                bytes: Uint8List.fromList(
                                    utf8.encode(bundle.metadataJson)),
                                clipboardFallbackText: bundle.metadataJson,
                                successLabel: 'Metadados Godot',
                              );
                              setDialogState(() {
                                exportFeedback =
                                    'Godot ${bundle.layout.sheetWidth}×${bundle.layout.sheetHeight}: $pngMsg | $jsonMsg';
                                feedbackIsError = false;
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key(
                                'btn-mobile-export-spritesheet-unity'),
                            avatar: const Icon(Icons.view_module_outlined,
                                size: 15),
                            label: const Text('Unity (PNG + JSON)',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final bundle = c.exportSpritesheetBundle(
                                config: const SpritesheetExportConfig(
                                  enginePreset:
                                      EngineExportPreset.unityTextureImporter,
                                ),
                              );
                              final pngMsg = await _saveOrFallbackExport(
                                suggestedName: '${slug}_unity.png',
                                mimeType: 'image/png',
                                bytes: bundle.pngBytes,
                                successLabel: 'Spritesheet PNG',
                              );
                              final jsonMsg = await _saveOrFallbackExport(
                                suggestedName: '${slug}_unity.json',
                                mimeType: 'application/json',
                                bytes: Uint8List.fromList(
                                    utf8.encode(bundle.metadataJson)),
                                clipboardFallbackText: bundle.metadataJson,
                                successLabel: 'Metadados Unity',
                              );
                              setDialogState(() {
                                exportFeedback =
                                    'Unity ${bundle.layout.sheetWidth}×${bundle.layout.sheetHeight}: $pngMsg | $jsonMsg';
                                feedbackIsError = false;
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-ase'),
                            avatar:
                                const Icon(Icons.layers_outlined, size: 15),
                            label: const Text('Aseprite (.ase)',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final bytes = c.exportAsepriteBytes();
                              final msg = await _saveOrFallbackExport(
                                suggestedName: '$slug.aseprite',
                                mimeType: 'application/octet-stream',
                                bytes: bytes,
                                clipboardFallbackText: base64Encode(bytes),
                                successLabel: 'Arquivo Aseprite (.ase)',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-normal-map'),
                            avatar: const Icon(Icons.wb_sunny_outlined, size: 15),
                            label: const Text('Normal Map 2D',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final bytes = c.exportNormalMapPngBytes();
                              final msg = await _saveOrFallbackExport(
                                suggestedName: '${slug}_normal.png',
                                mimeType: 'image/png',
                                bytes: bytes,
                                clipboardFallbackText: base64Encode(bytes),
                                successLabel: 'Normal Map 2D PNG',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-showcase-card'),
                            avatar: const Icon(Icons.badge_outlined, size: 15),
                            label: Text(
                              c.tr('Ficha Showcase PNG', 'Showcase Card PNG'),
                              style: const TextStyle(fontSize: 10.5),
                            ),
                            onPressed: () async {
                              final card = c.exportShowcaseCardPng();
                              final msg = await _saveOrFallbackExport(
                                suggestedName: '${slug}_Showcase_Card.png',
                                mimeType: 'image/png',
                                bytes: card.pngBytes,
                                clipboardFallbackText: base64Encode(card.pngBytes),
                                successLabel: 'Ficha Showcase (${card.width}×${card.height}px)',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-ico'),
                            avatar: const Icon(Icons.apps_rounded, size: 15),
                            label: Text(
                              c.tr('.ICO Windows', 'Windows .ICO'),
                              style: const TextStyle(fontSize: 10.5),
                            ),
                            onPressed: () async {
                              final bytes = c.exportWindowsIcoBytes();
                              final msg = await _saveOrFallbackExport(
                                suggestedName: '$slug.ico',
                                mimeType: 'image/x-icon',
                                bytes: bytes,
                                clipboardFallbackText: base64Encode(bytes),
                                successLabel: 'Ícone Windows .ICO (16..256px)',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-emotes'),
                            avatar: const Icon(Icons.emoji_emotions_outlined, size: 15),
                            label: Text(
                              c.tr('Kit Emotes (28..512)', 'Emotes Kit (28..512)'),
                              style: const TextStyle(fontSize: 10.5),
                            ),
                            onPressed: () async {
                              final items = c.exportEmotesKit();
                              final last = items.last;
                              final msg = await _saveOrFallbackExport(
                                suggestedName: last.fileName,
                                mimeType: 'image/png',
                                bytes: last.pngBytes,
                                clipboardFallbackText: base64Encode(last.pngBytes),
                                successLabel: 'Kit Emotes (${items.map((e) => '${e.size}px').join('/')})',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-svg'),
                            avatar: const Icon(Icons.code_rounded, size: 15),
                            label: const Text('SVG Pixel', style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final svg = c.exportSpriteSvg(scale: 8);
                              await Clipboard.setData(ClipboardData(text: svg));
                              setDialogState(() {
                                exportFeedback = c.tr(
                                  'SVG Pixel-Perfect copiado (${svg.length} chars)!',
                                  'Pixel-Perfect SVG copied (${svg.length} chars)!',
                                );
                                feedbackIsError = false;
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-css'),
                            avatar: const Icon(Icons.css_rounded, size: 15),
                            label: const Text('CSS Shadow', style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final css = c.exportSpriteCss(pixelSize: 4);
                              await Clipboard.setData(ClipboardData(text: css));
                              setDialogState(() {
                                exportFeedback = c.tr(
                                  'CSS box-shadow copiado (${css.length} chars)!',
                                  'CSS box-shadow copied (${css.length} chars)!',
                                );
                                feedbackIsError = false;
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-code'),
                            avatar: const Icon(Icons.memory_rounded, size: 15),
                            label: Text(
                              c.tr('Código C/OLED', 'C/OLED Code'),
                              style: const TextStyle(fontSize: 10.5),
                            ),
                            onPressed: () async {
                              final code = c.exportSpriteCode(MobileSpriteCodeFormat.arduinoOled);
                              await Clipboard.setData(ClipboardData(text: code));
                              setDialogState(() {
                                exportFeedback = c.tr(
                                  'Código Arduino OLED PROGMEM copiado (${code.length} chars)!',
                                  'Arduino OLED PROGMEM code copied (${code.length} chars)!',
                                );
                                feedbackIsError = false;
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-gamedev-bundle'),
                            avatar: const Icon(Icons.rocket_launch_outlined, size: 15),
                            label: const Text('Pacote Game Dev (1 Clique)',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final bundle = c.buildGameDevExportBundle();
                              final sMsg = await _saveOrFallbackExport(
                                suggestedName: '${bundle.baseName}_sheet.png',
                                mimeType: 'image/png',
                                bytes: bundle.spritesheetPng,
                                successLabel: 'Game Dev Sheet PNG',
                              );
                              final nMsg = await _saveOrFallbackExport(
                                suggestedName: '${bundle.baseName}_normal.png',
                                mimeType: 'image/png',
                                bytes: bundle.normalMapPng,
                                successLabel: 'Normal Map PNG',
                              );
                              final gMsg = await _saveOrFallbackExport(
                                suggestedName: '${bundle.baseName}_preview_4x.gif',
                                mimeType: 'image/gif',
                                bytes: bundle.previewGif,
                                successLabel: 'Preview GIF 4x',
                              );
                              setDialogState(() {
                                exportFeedback = 'Pacote Game Dev: $sMsg | $nMsg | $gMsg';
                                feedbackIsError = false;
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-export-backup'),
                            avatar: const Icon(Icons.backup_outlined, size: 15),
                            label: const Text('Backup .pxbackup',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final raw = c.exportStudioBackupJson();
                              final msg = await _saveOrFallbackExport(
                                suggestedName: 'Studio_Pixel_Art_Backup.pxbackup',
                                mimeType: 'application/json',
                                bytes: Uint8List.fromList(utf8.encode(raw)),
                                clipboardFallbackText: raw,
                                successLabel: 'Backup Portátil .pxbackup',
                              );
                              setDialogState(() {
                                exportFeedback = msg;
                                feedbackIsError = msg.startsWith('Erro');
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-import-backup'),
                            avatar: const Icon(Icons.restore_page_outlined, size: 15),
                            label: const Text('Restaurar .pxbackup',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final picked = await AndroidFileBridge.pickAnyDocument();
                              if (picked.status == NativeIoStatus.ok && picked.data != null) {
                                final raw = utf8.decode(picked.data!.bytes, allowMalformed: true);
                                final res = c.importStudioBackupJson(raw);
                                setDialogState(() {
                                  exportFeedback = res.ok
                                      ? 'Backup importado: ${res.projectsImported} proj., ${res.palettesImported} pal.'
                                      : (res.error ?? 'Backup inválido.');
                                  feedbackIsError = !res.ok;
                                });
                              }
                            },
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      const Text(
                        'Autosave Atômico em Disco (CRC32):',
                        style: TextStyle(
                            fontSize: 11, fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          ActionChip(
                            key: const Key('btn-mobile-autosave-write'),
                            avatar:
                                const Icon(Icons.save_outlined, size: 15),
                            label: const Text('Salvar Autosave',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final entry = await c.saveAutosaveToDisk();
                              setDialogState(() {
                                exportFeedback =
                                    'Autosave gravado (CRC32: ${entry.checksumCrc32}).';
                                feedbackIsError = false;
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-autosave-recover'),
                            avatar: const Icon(Icons.restore, size: 15),
                            label: const Text('Recuperar do Disco',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              final ok = await c.recoverFromDiskAutosave();
                              setDialogState(() {
                                exportFeedback = ok
                                    ? 'Sessão recuperada com sucesso!'
                                    : c.statusMessage;
                                feedbackIsError = !ok;
                              });
                            },
                          ),
                          ActionChip(
                            key: const Key('btn-mobile-autosave-discard'),
                            avatar: const Icon(Icons.delete_sweep_outlined,
                                size: 15),
                            label: const Text('Descartar',
                                style: TextStyle(fontSize: 10.5)),
                            onPressed: () async {
                              await c.discardDiskAutosave();
                              setDialogState(() {
                                exportFeedback =
                                    'Autosave descartado do disco.';
                                feedbackIsError = false;
                              });
                            },
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      const Text(
                        'Transferência Rápida via JSON (.pxforge Schema 2.0.0):',
                        style: TextStyle(fontSize: 10.5),
                      ),
                      const SizedBox(height: 5),
                      TextField(
                        controller: jsonCtrl,
                        maxLines: 4,
                        style: const TextStyle(
                            fontFamily: 'monospace', fontSize: 10),
                        decoration: const InputDecoration(
                          border: OutlineInputBorder(),
                          isDense: true,
                        ),
                      ),
                      if (exportFeedback.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Text(
                          exportFeedback,
                          style: TextStyle(
                            fontSize: 10.5,
                            color: feedbackIsError ? t.danger : t.turquoise,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  child: const Text('Fechar'),
                ),
                TextButton(
                  onPressed: () async {
                    if (jsonCtrl.text.length > 512 * 1024) {
                      setDialogState(() {
                        exportFeedback =
                            'Projeto grande demais para a área de transferência — use "Salvar .pxforge".';
                        feedbackIsError = true;
                      });
                      return;
                    }
                    await Clipboard.setData(ClipboardData(text: jsonCtrl.text));
                    setDialogState(() {
                      exportFeedback = 'JSON .pxforge copiado!';
                      feedbackIsError = false;
                    });
                  },
                  child: const Text('Copiar JSON'),
                ),
                FilledButton(
                  key: const Key('btn-mobile-load-pxforge-json'),
                  onPressed: () {
                    final ok = c.importPxForgeJson(jsonCtrl.text);
                    if (ok) {
                      Navigator.of(ctx).pop();
                    } else {
                      setDialogState(() {
                        exportFeedback = c.statusMessage;
                        feedbackIsError = true;
                      });
                    }
                  },
                  child: const Text('Carregar JSON'),
                ),
              ],
            );
          },
        ),
      );
    } finally {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        jsonCtrl.dispose();
      });
    }
  }

  Future<void> _showMobileImageCropDialog(BuildContext context) async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final orig = c.referenceOriginalBuffer;
          final crop = c.effectiveCropRect;
          final maxW = math.min(360.0, MediaQuery.sizeOf(ctx).width * 0.88);
          return AlertDialog(
            title: const Text(
              'Enquadramento, Recorte & Opacidade',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
            ),
            content: SizedBox(
              width: maxW,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Original: ${orig?.width ?? 0}×${orig?.height ?? 0}px → Recorte: ${crop?.width ?? 0}×${crop?.height ?? 0}px → Grade: ${c.width}×${c.height}',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: t.turquoise,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'A proporção do recorte é travada nas dimensões da grade selecionada, preservando o enquadramento tanto no modo Pixel Art quanto no Original.',
                      style: TextStyle(fontSize: 11, color: t.textSecondary),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'Enquadramento Horizontal (X): ${(c.referenceCropCenterX * 100).round()}%',
                      style: const TextStyle(fontSize: 11),
                    ),
                    Slider(
                      value: c.referenceCropCenterX,
                      min: 0.0,
                      max: 1.0,
                      onChanged: (v) {
                        c.setReferenceCrop(centerX: v);
                        setDialogState(() {});
                      },
                    ),
                    Text(
                      'Enquadramento Vertical (Y): ${(c.referenceCropCenterY * 100).round()}%',
                      style: const TextStyle(fontSize: 11),
                    ),
                    Slider(
                      value: c.referenceCropCenterY,
                      min: 0.0,
                      max: 1.0,
                      onChanged: (v) {
                        c.setReferenceCrop(centerY: v);
                        setDialogState(() {});
                      },
                    ),
                    Text(
                      'Zoom de Recorte: ${c.referenceCropZoom.toStringAsFixed(2)}x',
                      style: const TextStyle(fontSize: 11),
                    ),
                    Slider(
                      value: c.referenceCropZoom,
                      min: 1.0,
                      max: 4.0,
                      onChanged: (v) {
                        c.setReferenceCrop(zoom: v);
                        setDialogState(() {});
                      },
                    ),
                    Text(
                      'Opacidade da Guia Por Baixo: ${(c.referenceOpacity * 100).round()}%',
                      style: const TextStyle(fontSize: 11),
                    ),
                    Slider(
                      value: c.referenceOpacity.clamp(0.10, 1.0),
                      min: 0.10,
                      max: 1.0,
                      onChanged: (v) {
                        c.setReferenceOpacity(v);
                        setDialogState(() {});
                      },
                    ),
                  ],
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: () {
                  c.setReferenceCrop(centerX: 0.5, centerY: 0.5, zoom: 1.0);
                  c.setReferenceOpacity(0.45);
                  setDialogState(() {});
                },
                child: const Text('Centralizar'),
              ),
              FilledButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Confirmar Enquadramento'),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _showMobileHelpDialog(BuildContext context) async {
    int selectedHelpTab = 0;
    final Set<String> expandedCards = {'gestures'};

    Widget buildRichStepText(String raw) {
      final colonIdx = raw.indexOf(':');
      final hasLead = colonIdx > 0 && colonIdx <= 42;
      if (!hasLead) {
        return Text(
          raw,
          style: TextStyle(
            fontSize: 11.5,
            color: t.textSecondary,
            height: 1.48,
          ),
        );
      }
      return RichText(
        text: TextSpan(
          style: TextStyle(
            fontSize: 11.5,
            color: t.textSecondary,
            height: 1.48,
          ),
          children: [
            TextSpan(
              text: raw.substring(0, colonIdx + 1),
              style: TextStyle(
                color: t.textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
            TextSpan(text: raw.substring(colonIdx + 1)),
          ],
        ),
      );
    }

    Widget buildTopicCard({
      required String id,
      required bool forceOpen,
      required VoidCallback onToggle,
      required IconData icon,
      required String badge,
      required String title,
      required String summary,
      required List<String> steps,
      required String tip,
      String? tryLabel,
      VoidCallback? onTryNow,
    }) {
      final isOpen = forceOpen || expandedCards.contains(id);
      return Container(
        margin: const EdgeInsets.only(bottom: 10),
        decoration: BoxDecoration(
          color: t.bgElevated,
          borderRadius: BorderRadius.circular(11),
          border: Border.all(
            color: isOpen ? t.accentBorder : t.border,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            InkWell(
              onTap: onToggle,
              borderRadius: BorderRadius.circular(10),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: isOpen ? t.accentSoft : t.bgPanelHeader,
                        borderRadius: BorderRadius.circular(7),
                        border: Border.all(
                          color: isOpen ? t.accentBorder : t.borderSubtle,
                        ),
                      ),
                      child: Icon(
                        icon,
                        size: 15,
                        color: isOpen ? t.accent : t.textSecondary,
                      ),
                    ),
                    const SizedBox(width: 9),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            title,
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w800,
                              color: t.textPrimary,
                              height: 1.3,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            summary,
                            maxLines: isOpen ? 4 : 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 11.5,
                              color: t.textSecondary,
                              height: 1.4,
                            ),
                          ),
                          const SizedBox(height: 5),
                          Wrap(
                            spacing: 6,
                            runSpacing: 4,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 7, vertical: 2),
                                decoration: BoxDecoration(
                                  color: t.turquoiseSoft,
                                  borderRadius: BorderRadius.circular(99),
                                  border: Border.all(
                                      color: t.turquoise.withValues(alpha: 0.4)),
                                ),
                                child: Text(
                                  badge,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.bold,
                                    color: t.turquoise,
                                  ),
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(
                                  color: t.bgPanelHeader,
                                  borderRadius: BorderRadius.circular(99),
                                  border: Border.all(color: t.borderSubtle),
                                ),
                                child: Text(
                                  '${steps.length} ${c.tr('passos', 'steps')}',
                                  style: TextStyle(
                                    fontSize: 9.5,
                                    color: t.textSecondary,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 4),
                    Icon(
                      isOpen ? Icons.expand_less : Icons.expand_more,
                      size: 18,
                      color: t.textSecondary,
                    ),
                  ],
                ),
              ),
            ),
            if (isOpen) ...[
              Divider(height: 1, color: t.borderSubtle),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (int i = 0; i < steps.length; i++)
                      Padding(
                        padding: EdgeInsets.only(
                            bottom: i == steps.length - 1 ? 0 : 9),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              width: 20,
                              height: 20,
                              margin: const EdgeInsets.only(top: 1),
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: t.bgPanelHeader,
                                shape: BoxShape.circle,
                                border: Border.all(color: t.border),
                              ),
                              child: Text(
                                '${i + 1}',
                                style: TextStyle(
                                  fontFamily: 'monospace',
                                  fontSize: 9.5,
                                  fontWeight: FontWeight.bold,
                                  color: t.textPrimary,
                                ),
                              ),
                            ),
                            const SizedBox(width: 9),
                            Expanded(child: buildRichStepText(steps[i])),
                          ],
                        ),
                      ),
                    const SizedBox(height: 10),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 8),
                      decoration: BoxDecoration(
                        color: t.turquoiseSoft.withValues(alpha: 0.55),
                        borderRadius: BorderRadius.circular(7),
                        border: Border(
                          left: BorderSide(color: t.turquoise, width: 3),
                        ),
                      ),
                      child: RichText(
                        text: TextSpan(
                          style: TextStyle(
                            fontSize: 11,
                            color: t.textSecondary,
                            height: 1.42,
                          ),
                          children: [
                            TextSpan(
                              text: '${c.tr('Dica:', 'Tip:')} ',
                              style: TextStyle(
                                color: t.turquoise,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            TextSpan(text: tip),
                          ],
                        ),
                      ),
                    ),
                    if (tryLabel != null && onTryNow != null) ...[
                      const SizedBox(height: 9),
                      Align(
                        alignment: Alignment.centerRight,
                        child: FilledButton.tonalIcon(
                          onPressed: onTryNow,
                          icon: Icon(Icons.play_arrow_rounded,
                              size: 16, color: t.accent),
                          label: Text(
                            tryLabel,
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: t.accent,
                            ),
                          ),
                          style: FilledButton.styleFrom(
                            backgroundColor: t.accentSoft,
                            padding: const EdgeInsets.symmetric(
                                horizontal: 11, vertical: 5),
                            minimumSize: const Size(0, 32),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ],
        ),
      );
    }

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final showPlayground = selectedHelpTab == 1;
          final showGestures = selectedHelpTab == 0 || selectedHelpTab == 2;
          final showImage = selectedHelpTab == 0 || selectedHelpTab == 3;
          final showTools = selectedHelpTab == 0 || selectedHelpTab == 4;
          final showAnim = selectedHelpTab == 0 || selectedHelpTab == 5;
          final showProFinish = selectedHelpTab == 0 || selectedHelpTab == 6;
          final screen = MediaQuery.sizeOf(ctx);
          final dialogW = math.min(460.0, screen.width * 0.90);
          final dialogH =
              math.max(190.0, math.min(440.0, screen.height * 0.62));

          return AlertDialog(
            backgroundColor: t.bgPanel,
            titlePadding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
            contentPadding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
            title: Row(
              children: [
                Icon(Icons.menu_book_rounded, size: 18, color: t.accent),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    c.tr(
                      'Central de Ajuda & Tutoriais — Studio Pixel Art',
                      'Help Center & Tutorials — Studio Pixel Art',
                    ),
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.bold,
                      color: t.textPrimary,
                    ),
                  ),
                ),
              ],
            ),
            content: SizedBox(
              width: dialogW,
              height: dialogH,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        for (final entry in [
                          (0, c.tr('Manual Completo', 'Full Manual')),
                          (1, c.tr('Treinar Gestos (Ao Vivo)', 'Gesture Lab (Live)')),
                          (2, c.tr('Gestos & Teclado', 'Gestures & Keys')),
                          (3, c.tr('Foto → Pixel & #HEX', 'Photo → Pixel & #HEX')),
                          (4, c.tr('Pintura, Camadas & Cores', 'Paint, Layers & Colors')),
                          (5, c.tr('Animação, Áudio & Export', 'Anim, Audio & Export')),
                          (6, c.tr('Pro: RotSprite & Luz 2D', 'Pro: RotSprite & 2D Light')),
                        ])
                          Padding(
                            padding: const EdgeInsets.only(right: 5),
                            child: ChoiceChip(
                              key: Key('mobile-help-tab-${entry.$1}'),
                              label: Text(entry.$2,
                                  style: const TextStyle(fontSize: 10.5)),
                              selected: selectedHelpTab == entry.$1,
                              onSelected: (_) => setDialogState(
                                  () => selectedHelpTab = entry.$1),
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  Expanded(
                    child: Scrollbar(
                      thumbVisibility: true,
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.only(right: 6),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (showPlayground)
                              MobileGesturePlayground(palette: t),
                            if (showGestures)
                              buildTopicCard(
                                id: 'gestures',
                                forceOpen: selectedHelpTab != 0,
                                onToggle: () => setDialogState(() {
                                  if (expandedCards.contains('gestures')) {
                                    expandedCards.remove('gestures');
                                  } else {
                                    expandedCards.add('gestures');
                                  }
                                }),
                                icon: Icons.pinch_outlined,
                                badge: 'Multi-Toque + Modo Canhoto',
                                title:
                                    '1. Gestos Multi-Toque, Barra de Polegar & Teclado Físico',
                                summary:
                                    'Domine os gestos táteis sem sair do canvas — e pratique todos ao vivo na aba "Treinar Gestos":',
                                steps: [
                                  'Pinça com 2 Dedos: amplia/reduz Zoom (15%–3200%) ancorado sob seus dedos; arrastar 2 dedos move o quadro (Pan).',
                                  'Toque Rápido 2 Dedos = Desfazer (Undo) | Toque Rápido 3 Dedos = Refazer (Redo) com vibração háptica.',
                                  'Segurar e Deslizar 1 Dedo (Long-Press): Conta-Gotas ao vivo com Lupa de Dedo 9×9 (captura do canvas ou da referência por baixo).',
                                  'Barra de Polegar & Modo Canhoto: use os atalhos flutuantes na lateral e personalize até 5 botões ou mova a barra para a direita em Opções do Estúdio (⚙).',
                                  'Teclado Físico (Tablets): B/P (Lápis), E (Borracha), I (Gota), G (Balde), D (Gradiente), C (Curva), Y (Polígono), T (Texto), Q (Laço), W (Varinha), M (Seleção), V (Mover), Ctrl+Shift+I (Inverter), Alt+I (Iso 2:1), Alt+P (Pixel Perfect), Alt+M (Tilemap 3×3).',
                                ],
                                tip:
                                    'Use "Frames" e "Painel ↓" na barra de ferramentas para liberar mais de 70% da tela para desenhar.',
                                tryLabel: 'Abrir Laboratório de Gestos →',
                                onTryNow: () =>
                                    setDialogState(() => selectedHelpTab = 1),
                              ),
                            if (showImage)
                              buildTopicCard(
                                id: 'image',
                                forceOpen: selectedHelpTab != 0,
                                onToggle: () => setDialogState(() {
                                  if (expandedCards.contains('image')) {
                                    expandedCards.remove('image');
                                  } else {
                                    expandedCards.add('image');
                                  }
                                }),
                                icon: Icons.auto_fix_high,
                                badge: 'Auto-Desenho + Paleta #HEX',
                                title:
                                    '2. Foto → Pixel Art, Carimbo Ajustável, 3 Camadas & Paleta #HEX',
                                summary:
                                    'Importe fotos reais, copie códigos #HEX da paleta convertida e desenhe a pixel art direto no quadro:',
                                steps: [
                                  'Paleta da Referência (#HEX): veja cada cor convertida com #RRGGBB e porcentagem. Toque = Primária, Segure = Secundária (e copia o #HEX!) ou toque em "Copiar #HEX".',
                                  'Desenhar no Quadro & 3 Camadas: aplique em Nova Camada, Mesclar, Substituir ou "3 Camadas" (Contorno + Base + Sombras/Luzes), com Carimbo ajustável (25%–100%).',
                                  'Auto-Desenhar (Animado) & Auto ao Importar: assista à pintura pixel a pixel (Ordem Artística ou Por Cor) com Undo único, ou ligue "Auto ao Importar: ON".',
                                  'Conta-Gotas na Referência: toque na foto "Do Lado" ou segure 1 dedo sobre a guia "Por Baixo" para copiar cores (mesmo com camada bloqueada).',
                                ],
                                tip:
                                    'Com "Ocultar Guia: ON", a imagem por baixo é ocultada após desenhar para a Borracha funcionar perfeitamente!',
                                tryLabel: 'Carregar Exemplo + Ver Paleta #HEX →',
                                onTryNow: () {
                                  if (!c.hasReferenceImage) {
                                    c.loadSampleRealImage('portrait',
                                        displayMode: ReferenceDisplayMode.both);
                                  }
                                  Navigator.of(ctx).pop();
                                },
                              ),
                            if (showTools)
                              buildTopicCard(
                                id: 'tools',
                                forceOpen: selectedHelpTab != 0,
                                onToggle: () => setDialogState(() {
                                  if (expandedCards.contains('tools')) {
                                    expandedCards.remove('tools');
                                  } else {
                                    expandedCards.add('tools');
                                  }
                                }),
                                icon: Icons.palette_outlined,
                                badge: 'Texto + Laço + Clipping + Paleta Viva',
                                title:
                                    '3. Ferramentas Pro, Camadas (Alpha Lock / Clipping) & 20 Paletas',
                                summary:
                                    'Paridade 100% com o Desktop: ferramentas vetoriais/seleção avançadas, máscara não-destrutiva e Paleta Viva:',
                                steps: [
                                  'Novas Ferramentas: Gradiente (Linear/Radial + Dither Bayer), Curva Bézier, Polígono Livre, Texto Pixel Art (fontes 3×5 e 5×7 com Borda/Sombra), Laço Livre e Varinha Mágica (com Tolerância e Inverter Seleção).',
                                  'Modos de Tinta & Simetria: alterne Tinta (Normal, Luz +, Sombra -, Dither 25/50/75%), Pincel Carimbo, Pixel Perfect (PP) e Simetria até Radial 4× / 8× com eixo ajustável (◀ ▶ Centro).',
                                  'Camadas Pro: ative Alpha Lock (gota — não borra fora), Clipping Mask (↳ — recorta pela camada abaixo), Pastas/Grupos (📁), Linked Cels (🔗) e Blend Modes (Multiply/Add/Overlay).',
                                  '20 Paletas + Paleta Viva + Skins HSL: explore PICO-8, Sweetie 16, Endesga 32, Apollo, GameBoy Pocket, Resurrect 32, gere "+ Rampa 5/7", abra "Skins HSL" ou ative "Paleta Viva" para atualizar toda a animação ao vivo!',
                                ],
                                tip:
                                    'Na barra superior de Opções (⚙), ative também a Grade Isométrica (2:1) e o Editor de Mapa de Tiles!',
                                tryLabel: 'Abrir Círculo Cromático →',
                                onTryNow: () {
                                  Navigator.of(ctx).pop();
                                  _refreshUi(() => _bottomInspectorTab = 1);
                                  unawaited(_showChromaticWheelDialog(context));
                                },
                              ),
                            if (showProFinish)
                              buildTopicCard(
                                id: 'pro_finish',
                                forceOpen: selectedHelpTab != 0,
                                onToggle: () => setDialogState(() {
                                  if (expandedCards.contains('pro_finish')) {
                                    expandedCards.remove('pro_finish');
                                  } else {
                                    expandedCards.add('pro_finish');
                                  }
                                }),
                                icon: Icons.auto_awesome,
                                badge: 'RotSprite + Filtros + Normal Map 2D',
                                title:
                                    '4. RotSprite, Filtros Rápidos, Cleaner & Luz Dinâmica 2D',
                                summary:
                                    'Na aba "Foto & IA" (faixa Acabamento) e no Preview Ao Vivo, finalize sprites com qualidade profissional:',
                                steps: [
                                  'RotSprite (+15° / +45°) & Escala (125%): gire e redimensione sprites com upscale EPX preservando diagonais limpas sem borrar.',
                                  'Filtros em 1 Toque: aplique Sombra Projetada (Drop Shadow), Brilho Externo (Glow) ou Borda Dupla (Sticker) com Undo instantâneo.',
                                  'Limpar Órfãos/Jaggies: remove pixels isolados e suaviza cantos duplos em "L" automaticamente (mantendo blocos sólidos 2×2).',
                                  'Luz Dinâmica 2D (Normal Map): ligue em Opções (⚙) → "Luz Dinâmica 2D", abra o Preview Ao Vivo e arraste o dedo sobre o sprite para testar a iluminação 2D!',
                                ],
                                tip:
                                    'Use "Histórico Visual & Antes/Depois" em Opções (⚙) para pular para qualquer passo ou comparar versões.',
                                tryLabel: 'Abrir Aba Foto & IA (Acabamento) →',
                                onTryNow: () {
                                  Navigator.of(ctx).pop();
                                  _refreshUi(() {
                                    _inspectorCollapsed = false;
                                    _bottomInspectorTab = 2;
                                  });
                                },
                              ),
                            if (showAnim)
                              buildTopicCard(
                                id: 'anim',
                                forceOpen: selectedHelpTab != 0,
                                onToggle: () => setDialogState(() {
                                  if (expandedCards.contains('anim')) {
                                    expandedCards.remove('anim');
                                  } else {
                                    expandedCards.add('anim');
                                  }
                                }),
                                icon: Icons.movie_creation_outlined,
                                badge: 'Tween + Áudio + Game Dev + .pxbackup',
                                title:
                                    '5. Animação, Áudio Waveform, Game Dev 1-Clique & Backup PC ↔ Celular',
                                summary:
                                    'Crie animações completas com áudio sincronizado e exporte pacotes prontos para Godot, Unity e Unreal:',
                                steps: [
                                  'Timeline, Tweening & Áudio: gere 5 presets de Tweening/Partículas (Flutuar, Quicar, Pulso, Brilho, Fumaça), toque no ícone ♪ na Timeline para carregar áudio (.wav/.mp3) com Waveform e ajuste Loop/Ping-Pong.',
                                  'Preview Ao Vivo com Cenários & CRT: alterne cenários (Grade/Dia/Noite/Caverna), filtro retrô CRT e Luz Dinâmica 2D nas Opções do Estúdio (⚙).',
                                  'Pacote Game Dev (1 Clique) & Auto-Trim: em Arquivos (⇅), exporte de uma vez Spritesheet empacotado (Auto-Trim) + JSON + Normal Map 2D + GIF 4×, além de PNG 1x–16x, Timelapse GIF e Aseprite (.ase).',
                                  'Galeria Visual & Backup (.pxbackup): salve projetos com miniatura na Galeria e use "Backup .pxbackup" / "Restaurar .pxbackup" para transferir suas criações e paletas entre PC e Celular!',
                                ],
                                tip:
                                    'O Autosave Atômico em Disco (CRC32) protege automaticamente sua sessão quando o app é minimizado.',
                                tryLabel: 'Ativar Preview Ao Vivo →',
                                onTryNow: () {
                                  if (!c.showLivePreview) {
                                    c.toggleLivePreview();
                                  }
                                  Navigator.of(ctx).pop();
                                },
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            actions: [
              if (selectedHelpTab != 1)
                TextButton.icon(
                  key: const Key('btn-open-mobile-gesture-lab'),
                  onPressed: () => setDialogState(() => selectedHelpTab = 1),
                  icon: const Icon(Icons.touch_app_outlined, size: 15),
                  label: Text(c.tr('Treinar Gestos', 'Gesture Lab')),
                ),
              FilledButton(
                key: const Key('btn-close-mobile-help'),
                onPressed: () => Navigator.of(ctx).pop(),
                child: Text(c.tr('Entendi, Voltar ao Estúdio', 'Got it, Back to Studio')),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _showRenameLayerDialog(
    BuildContext context,
    LayerModel layer,
  ) async {
    final nameCtrl = TextEditingController(text: layer.name);
    try {
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text(
            'Renomear Camada',
            style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
          ),
          content: TextField(
            key: const Key('input-rename-layer'),
            controller: nameCtrl,
            autofocus: true,
            decoration: const InputDecoration(
              labelText: 'Nome da Camada',
              isDense: true,
            ),
            onSubmitted: (val) {
              c.renameLayer(layer.id, val);
              Navigator.of(ctx).pop();
            },
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancelar'),
            ),
            FilledButton(
              key: const Key('btn-confirm-rename-layer'),
              onPressed: () {
                c.renameLayer(layer.id, nameCtrl.text);
                Navigator.of(ctx).pop();
              },
              child: const Text('Salvar Nome'),
            ),
          ],
        ),
      );
    } finally {
      WidgetsBinding.instance.addPostFrameCallback((_) => nameCtrl.dispose());
    }
  }

  Future<void> _showFrameDurationDialog(BuildContext context) async {
    final msCtrl =
        TextEditingController(text: c.activeFrame.durationMs.toString());
    try {
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text(
            'Duração do Frame (Timing)',
            style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Ajuste o tempo de exibição do quadro ativo (16ms a 10000ms):',
                  style: TextStyle(fontSize: 11, color: t.textSecondary),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    for (final preset in [60, 100, 125, 180, 250, 500])
                      ActionChip(
                        label: Text('${preset}ms',
                            style: const TextStyle(fontSize: 10.5)),
                        onPressed: () => msCtrl.text = preset.toString(),
                      ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  key: const Key('input-frame-duration-ms'),
                  controller: msCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Duração (ms)',
                    isDense: true,
                    border: OutlineInputBorder(),
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancelar'),
            ),
            FilledButton(
              key: const Key('btn-confirm-frame-duration'),
              onPressed: () {
                final parsed =
                    int.tryParse(msCtrl.text.trim()) ?? c.activeFrame.durationMs;
                c.setActiveFrameDuration(parsed);
                Navigator.of(ctx).pop();
              },
              child: const Text('Aplicar'),
            ),
          ],
        ),
      );
    } finally {
      WidgetsBinding.instance.addPostFrameCallback((_) => msCtrl.dispose());
    }
  }

  Future<void> _showChromaticWheelDialog(BuildContext context) async {
    HSVColor currentHsv = HSVColor.fromColor(c.primaryColor.toColor());
    bool editPrimary = true;
    final hexCtrl = TextEditingController(text: c.primaryColor.toHex());

    RGBA hsvToRgba(HSVColor hsv) {
      final col = hsv.toColor();
      return RGBA(
        (col.r * 255.0).round().clamp(0, 255),
        (col.g * 255.0).round().clamp(0, 255),
        (col.b * 255.0).round().clamp(0, 255),
        255,
      );
    }

    void applyHsvToTarget(HSVColor hsv, {bool syncHex = true}) {
      final rgba = hsvToRgba(hsv);
      if (syncHex) {
        hexCtrl.text = rgba.toHex();
      }
      if (editPrimary) {
        c.setPrimaryColor(rgba);
      } else {
        c.setSecondaryColor(rgba);
      }
    }

    try {
      await showDialog<void>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setDialogState) {
            final activeColor = currentHsv.toColor();
            final activeRgba = hsvToRgba(currentHsv);
            final maxW = math.min(350.0, MediaQuery.sizeOf(ctx).width * 0.88);

            // Harmonias cromáticas (Paridade Desktop PalettePanel)
            final harmonies = <(String label, HSVColor hsv)>[
              (
                'Comp.',
                currentHsv.withHue((currentHsv.hue + 180.0) % 360.0),
              ),
              (
                'Anál.-',
                currentHsv.withHue((currentHsv.hue + 330.0) % 360.0),
              ),
              (
                'Anál.+',
                currentHsv.withHue((currentHsv.hue + 30.0) % 360.0),
              ),
              (
                'Luz',
                currentHsv
                    .withValue((currentHsv.value + 0.22).clamp(0.05, 1.0))
                    .withSaturation(
                        (currentHsv.saturation - 0.14).clamp(0.0, 1.0)),
              ),
              (
                'Sombra',
                currentHsv
                    .withValue((currentHsv.value - 0.25).clamp(0.05, 1.0))
                    .withSaturation(
                        (currentHsv.saturation + 0.12).clamp(0.0, 1.0)),
              ),
            ];

            void handleWheelTouch(Offset localPos, double wheelDiameter) {
              final radius = wheelDiameter / 2.0;
              final dx = localPos.dx - radius;
              final dy = localPos.dy - radius;
              final dist = math.sqrt(dx * dx + dy * dy);
              final sat = (dist / radius).clamp(0.0, 1.0);
              var hue = (math.atan2(dy, dx) * 180.0) / math.pi;
              if (hue < 0) hue += 360.0;
              final nextVal = currentHsv.value < 0.08 ? 1.0 : currentHsv.value;
              currentHsv = HSVColor.fromAHSV(1.0, hue, sat, nextVal);
              applyHsvToTarget(currentHsv);
              setDialogState(() {});
            }

            return AlertDialog(
              title: Text(
                c.tr('Círculo Cromático, HEX & Harmonias', 'Color Wheel, HEX & Harmonies'),
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
              ),
              content: SizedBox(
                width: maxW,
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Wrap(
                        alignment: WrapAlignment.center,
                        spacing: 8,
                        children: [
                          ChoiceChip(
                            label: const Text('Cor Primária',
                                style: TextStyle(fontSize: 11)),
                            selected: editPrimary,
                            onSelected: (_) {
                              setDialogState(() {
                                editPrimary = true;
                                currentHsv = HSVColor.fromColor(
                                    c.primaryColor.toColor());
                                hexCtrl.text = c.primaryColor.toHex();
                              });
                            },
                          ),
                          ChoiceChip(
                            label: const Text('Cor Secundária',
                                style: TextStyle(fontSize: 11)),
                            selected: !editPrimary,
                            onSelected: (_) {
                              setDialogState(() {
                                editPrimary = false;
                                currentHsv = HSVColor.fromColor(
                                    c.secondaryColor.toColor());
                                hexCtrl.text = c.secondaryColor.toHex();
                              });
                            },
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      GestureDetector(
                        onPanDown: (d) =>
                            handleWheelTouch(d.localPosition, 150.0),
                        onPanUpdate: (d) =>
                            handleWheelTouch(d.localPosition, 150.0),
                        child: SizedBox(
                          width: 150,
                          height: 150,
                          child: CustomPaint(
                            size: const Size(150, 150),
                            painter: ChromaticWheelPainter(hsv: currentHsv),
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Container(
                            width: 28,
                            height: 28,
                            decoration: BoxDecoration(
                              color: activeColor,
                              borderRadius: BorderRadius.circular(6),
                              border:
                                  Border.all(color: t.textPrimary, width: 1.5),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextField(
                              key: const Key('input-chromatic-hex'),
                              controller: hexCtrl,
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                              ),
                              decoration: const InputDecoration(
                                labelText: 'Código HEX (#RRGGBB)',
                                isDense: true,
                                border: OutlineInputBorder(),
                              ),
                              onChanged: (raw) {
                                final parsed = RGBA.fromHex(raw.trim());
                                if (parsed != null) {
                                  currentHsv =
                                      HSVColor.fromColor(parsed.toColor());
                                  applyHsvToTarget(currentHsv, syncHex: false);
                                  setDialogState(() {});
                                }
                              },
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          const SizedBox(
                            width: 58,
                            child: Text('Saturação:',
                                style: TextStyle(fontSize: 10.5)),
                          ),
                          Expanded(
                            child: Slider(
                              key: const Key('slider-chromatic-saturation'),
                              value: currentHsv.saturation.clamp(0.0, 1.0),
                              min: 0.0,
                              max: 1.0,
                              onChanged: (s) {
                                currentHsv = currentHsv.withSaturation(s);
                                applyHsvToTarget(currentHsv);
                                setDialogState(() {});
                              },
                            ),
                          ),
                        ],
                      ),
                      Row(
                        children: [
                          const SizedBox(
                            width: 58,
                            child: Text('Brilho:',
                                style: TextStyle(fontSize: 10.5)),
                          ),
                          Expanded(
                            child: Slider(
                              key: const Key('slider-chromatic-value'),
                              value: currentHsv.value.clamp(0.05, 1.0),
                              min: 0.05,
                              max: 1.0,
                              onChanged: (v) {
                                currentHsv = currentHsv.withValue(v);
                                applyHsvToTarget(currentHsv);
                                setDialogState(() {});
                              },
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Align(
                        alignment: Alignment.centerLeft,
                        child: Text(
                          'Harmonias (toque para aplicar):',
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            color: t.textSecondary,
                          ),
                        ),
                      ),
                      const SizedBox(height: 5),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          for (final h in harmonies)
                            Expanded(
                              child: Padding(
                                padding:
                                    const EdgeInsets.symmetric(horizontal: 2),
                                child: InkWell(
                                  onTap: () {
                                    currentHsv = h.$2;
                                    applyHsvToTarget(currentHsv);
                                    setDialogState(() {});
                                  },
                                  borderRadius: BorderRadius.circular(6),
                                  child: Column(
                                    children: [
                                      Container(
                                        height: 24,
                                        decoration: BoxDecoration(
                                          color: h.$2.toColor(),
                                          borderRadius:
                                              BorderRadius.circular(5),
                                          border: Border.all(color: t.border),
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        h.$1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 9,
                                          color: t.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () {
                    c.addCustomHexColor(
                      activeRgba.toHex(),
                      applyToSecondary: !editPrimary,
                    );
                    Navigator.of(ctx).pop();
                  },
                  child: Text(c.tr('+ Salvar na Paleta', '+ Save to Palette')),
                ),
                FilledButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  child: Text(c.tr('Confirmar Cor', 'Confirm Color')),
                ),
              ],
            );
          },
        ),
      );
    } finally {
      WidgetsBinding.instance.addPostFrameCallback((_) => hexCtrl.dispose());
    }
  }
}
