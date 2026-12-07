part of '../main.dart';

extension _MobileDialogsExt on _PixelForgeMobileHomeState {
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
            content: Column(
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
          title: const Text('Novo Projeto PixelForge',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                key: const Key('input-new-name'),
                controller: nameCtrl,
                decoration: const InputDecoration(
                  labelText: 'Nome do Projeto',
                  isDense: true,
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 6,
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
                      decoration: const InputDecoration(
                        labelText: 'Largura (px)',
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
                      decoration: const InputDecoration(
                        labelText: 'Altura (px)',
                        isDense: true,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancelar'),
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
              child: const Text('Criar Projeto'),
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

    try {
      await showDialog<void>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setDialogState) => AlertDialog(
            title: const Text('Exportação & .pxforge v2.0.0 (PC ↔ Celular)',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
            content: SizedBox(
              width: 440,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Projeto .pxforge Schema 2.0.0 (Cels Zlib + Imagem de Referência + migração automática v1.0.0):',
                      style: TextStyle(fontSize: 11),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: jsonCtrl,
                      maxLines: 5,
                      style: const TextStyle(fontFamily: 'monospace', fontSize: 10),
                      decoration: const InputDecoration(
                        border: OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 10),
                    const Text(
                      'Exportadores de Jogos & Interoperabilidade (Paridade Desktop):',
                      style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        ActionChip(
                          key: const Key('btn-mobile-export-png'),
                          avatar: const Icon(Icons.image_outlined, size: 15),
                          label: const Text('Frame PNG', style: TextStyle(fontSize: 10.5)),
                          onPressed: () {
                            final pngBytes = PngSpritesheetExporter.encodePngRgba(
                              c.compositedFrameBuffer,
                              scale: 1,
                            );
                            Clipboard.setData(ClipboardData(text: base64Encode(pngBytes)));
                            setDialogState(() {
                              exportFeedback =
                                  'Frame PNG (${pngBytes.length} bytes) copiado em Base64!';
                            });
                          },
                        ),
                        ActionChip(
                          key: const Key('btn-mobile-export-gif'),
                          avatar: const Icon(Icons.gif_box_outlined, size: 15),
                          label: const Text('GIF89a', style: TextStyle(fontSize: 10.5)),
                          onPressed: () {
                            final bytes = c.exportAnimatedGifBytes();
                            Clipboard.setData(ClipboardData(text: base64Encode(bytes)));
                            setDialogState(() {
                              exportFeedback =
                                  'GIF89a (${bytes.length} bytes) copiado em Base64!';
                            });
                          },
                        ),
                        ActionChip(
                          key: const Key('btn-mobile-export-spritesheet-godot'),
                          avatar: const Icon(Icons.grid_view_outlined, size: 15),
                          label: const Text('Spritesheet (Godot)',
                              style: TextStyle(fontSize: 10.5)),
                          onPressed: () {
                            final bundle = c.exportSpritesheetBundle(
                              config: const SpritesheetExportConfig(
                                enginePreset: EngineExportPreset.godotSpriteframes,
                              ),
                            );
                            Clipboard.setData(ClipboardData(text: bundle.metadataJson));
                            setDialogState(() {
                              exportFeedback =
                                  'Spritesheet ${bundle.layout.sheetWidth}×${bundle.layout.sheetHeight} (PNG ${bundle.pngBytes.length}B + JSON Godot) copiado!';
                            });
                          },
                        ),
                        ActionChip(
                          key: const Key('btn-mobile-export-spritesheet-unity'),
                          avatar: const Icon(Icons.view_module_outlined, size: 15),
                          label: const Text('Spritesheet (Unity)',
                              style: TextStyle(fontSize: 10.5)),
                          onPressed: () {
                            final bundle = c.exportSpritesheetBundle(
                              config: const SpritesheetExportConfig(
                                enginePreset:
                                    EngineExportPreset.unityTextureImporter,
                              ),
                            );
                            Clipboard.setData(ClipboardData(text: bundle.metadataJson));
                            setDialogState(() {
                              exportFeedback =
                                  'Spritesheet Unity ${bundle.layout.sheetWidth}×${bundle.layout.sheetHeight} (JSON copiado)!';
                            });
                          },
                        ),
                        ActionChip(
                          key: const Key('btn-mobile-export-ase'),
                          avatar: const Icon(Icons.layers_outlined, size: 15),
                          label: const Text('Aseprite (.ase)',
                              style: TextStyle(fontSize: 10.5)),
                          onPressed: () {
                            final bytes = c.exportAsepriteBytes();
                            Clipboard.setData(ClipboardData(text: base64Encode(bytes)));
                            setDialogState(() {
                              exportFeedback =
                                  'Aseprite .ase (${bytes.length} bytes) copiado em Base64!';
                            });
                          },
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    const Text(
                      'Autosave Atômico em Disco (CRC32):',
                      style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        ActionChip(
                          key: const Key('btn-mobile-autosave-write'),
                          avatar: const Icon(Icons.save_outlined, size: 15),
                          label: const Text('Salvar Autosave',
                              style: TextStyle(fontSize: 10.5)),
                          onPressed: () async {
                            final entry = await c.saveAutosaveToDisk();
                            setDialogState(() {
                              exportFeedback =
                                  'Autosave gravado (CRC32: ${entry.checksumCrc32}).';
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
                            });
                          },
                        ),
                        ActionChip(
                          key: const Key('btn-mobile-autosave-discard'),
                          avatar: const Icon(Icons.delete_sweep_outlined, size: 15),
                          label: const Text('Descartar',
                              style: TextStyle(fontSize: 10.5)),
                          onPressed: () async {
                            await c.discardDiskAutosave();
                            setDialogState(() {
                              exportFeedback = 'Autosave descartado do disco.';
                            });
                          },
                        ),
                      ],
                    ),
                    if (exportFeedback.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text(
                        exportFeedback,
                        style: const TextStyle(
                          fontSize: 10.5,
                          color: Color(0xFF38BDF8),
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
                onPressed: () {
                  Clipboard.setData(ClipboardData(text: jsonCtrl.text));
                  Navigator.of(ctx).pop();
                },
                child: const Text('Copiar .pxforge'),
              ),
              FilledButton(
                onPressed: () {
                  c.importPxForgeJson(jsonCtrl.text);
                  Navigator.of(ctx).pop();
                },
                child: const Text('Carregar JSON'),
              ),
            ],
          ),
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
          return AlertDialog(
            title: const Text(
              'Enquadramento e Recorte Proporcional',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
            ),
            content: SizedBox(
              width: 360,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Original: ${orig?.width ?? 0}×${orig?.height ?? 0}px → Recorte: ${crop?.width ?? 0}×${crop?.height ?? 0}px → Grade: ${c.width}×${c.height}',
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF38BDF8),
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'A proporção do recorte é travada nas dimensões da grade selecionada, eliminando qualquer achatamento ou deformação.',
                    style: TextStyle(fontSize: 11),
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
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () {
                  c.setReferenceCrop(centerX: 0.5, centerY: 0.5, zoom: 1.0);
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

    Widget buildTopicCard({
      required IconData icon,
      required String badge,
      required String title,
      required String summary,
      required List<String> steps,
      required String tip,
    }) {
      return Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(11),
        decoration: BoxDecoration(
          color: const Color(0xFF141926),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: const Color(0xFF2B354D)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(5),
                  decoration: BoxDecoration(
                    color: const Color(0x26F59E0B),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: const Color(0x88F59E0B)),
                  ),
                  child: Icon(icon, size: 14, color: const Color(0xFFF59E0B)),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFFF59E0B),
                    ),
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: const Color(0x2238BDF8),
                    borderRadius: BorderRadius.circular(99),
                    border: Border.all(color: const Color(0x6638BDF8)),
                  ),
                  child: Text(
                    badge,
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 9.5,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF38BDF8),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              summary,
              style: const TextStyle(
                fontSize: 11.5,
                color: Color(0xFFF1F5F9),
                height: 1.35,
              ),
            ),
            const SizedBox(height: 8),
            for (int i = 0; i < steps.length; i++)
              Padding(
                padding: const EdgeInsets.only(bottom: 5),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0C0F17),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: const Color(0xFF1E2638)),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 17,
                        height: 17,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: const Color(0x26F59E0B),
                          shape: BoxShape.circle,
                          border: Border.all(color: const Color(0x88F59E0B)),
                        ),
                        child: Text(
                          '${i + 1}',
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 9.5,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFFF59E0B),
                          ),
                        ),
                      ),
                      const SizedBox(width: 7),
                      Expanded(
                        child: Text(
                          steps[i],
                          style: const TextStyle(
                            fontSize: 11,
                            color: Color(0xFFE2E8F0),
                            height: 1.3,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            const SizedBox(height: 3),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
              decoration: BoxDecoration(
                color: const Color(0x1638BDF8),
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: const Color(0x4438BDF8)),
              ),
              child: Text(
                'Dica: $tip',
                style: const TextStyle(
                  fontSize: 10.5,
                  color: Color(0xFF7DD3FC),
                  height: 1.3,
                ),
              ),
            ),
          ],
        ),
      );
    }

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final showGestures = selectedHelpTab == 0 || selectedHelpTab == 1;
          final showImage = selectedHelpTab == 0 || selectedHelpTab == 2;
          final showTools = selectedHelpTab == 0 || selectedHelpTab == 3;
          final showAnim = selectedHelpTab == 0 || selectedHelpTab == 4;

          return AlertDialog(
            backgroundColor: const Color(0xFF0E121B),
            titlePadding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
            contentPadding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
            title: const Row(
              children: [
                Icon(Icons.menu_book_rounded,
                    size: 18, color: Color(0xFFF59E0B)),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Central de Ajuda & Tutoriais — PixelForge',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFFF8FAFC),
                    ),
                  ),
                ),
              ],
            ),
            content: SizedBox(
              width: 440,
              height: 410,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        for (final entry in [
                          (0, 'Manual Completo'),
                          (1, 'Gestos & Pinça'),
                          (2, 'Imagem → Pixel'),
                          (3, 'Pintura & Cores'),
                          (4, 'Animação & PC'),
                        ])
                          Padding(
                            padding: const EdgeInsets.only(right: 5),
                            child: ChoiceChip(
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
                            if (showGestures)
                              buildTopicCard(
                                icon: Icons.pinch_outlined,
                                badge: 'Multi-Toque',
                                title:
                                    '1. Gestos Multi-Toque (Pinça de Zoom, Undo e Conta-Gotas)',
                                summary:
                                    'Controle o quadro de desenho naturalmente com gestos de 1, 2 e 3 dedos sem interromper seu fluxo criativo:',
                                steps: [
                                  'Pinça com 2 Dedos (Abrir / Fechar): Amplia e reduz o Zoom continuamente (15% a 3200%) e move o quadro simultaneamente.',
                                  'Toque Rápido com 2 Dedos: Desfaz a última ação (Undo) com vibração háptica.',
                                  'Toque Rápido com 3 Dedos: Refaz a ação (Redo).',
                                  'Segurar 1 Dedo no Quadro (Long-Press): Conta-gotas rápido para capturar a cor do pixel sob o dedo.',
                                  'Toque Duplo no Indicador de Zoom (%): Centraliza e ajusta o quadro inteiro na tela.',
                                ],
                                tip:
                                    'Quando o 2º dedo toca a tela para fazer pinça, qualquer traço iniciado pelo 1º dedo é cancelado automaticamente para nunca sujar a arte.',
                              ),
                            if (showImage)
                              buildTopicCard(
                                icon: Icons.crop_rotate,
                                badge: 'PDI Completo v2',
                                title:
                                    '2. Conversão de Imagem → Pixel Art & PDI Completo',
                                summary:
                                    'Converte fotos reais para as dimensões exatas da grade sem achatar ou deformar os pixels, com paridade total ao Desktop:',
                                steps: [
                                  'Na barra dourada em destaque ou na aba Assistentes, toque em "Importar Imagem".',
                                  'Toque em "Enquadrar" para ajustar X, Y e Zoom de Recorte (1.0x a 4.0x) com proporção travada.',
                                  'Aplique os 5 perfis PDI: Sprite Limpo, Sem Fundo (Flood-Border) + Borda, 16-Bit Atkinson, 8-Bit Bayer 4×4 ou Lineart Edge.',
                                  'Use "Extrair K-Means++" para gerar uma paleta automática e posicione a guia "Do Lado" ou "Por Baixo".',
                                ],
                                tip:
                                    'A imagem de referência e o enquadramento de recorte agora são salvos automaticamente no arquivo .pxforge v2.0.0!',
                              ),
                            if (showTools)
                              buildTopicCard(
                                icon: Icons.palette_outlined,
                                badge: '14 Paletas + HSV',
                                title:
                                    '3. Ferramentas de Pintura, Círculo Cromático & Camadas',
                                summary:
                                    'Desenhe com precisão pixel a pixel usando simetria em tempo real, camadas e o Círculo Cromático HSV:',
                                steps: [
                                  'Escolha Lápis, Borracha, Conta-gotas, Balde, Linha, Retângulo, Elipse ou Mover e ajuste o traço (1px, 2px, 4px).',
                                  'Ative Simetria (HORIZONTAL, VERTICAL ou BOTH) para espelhar seus traços e "Outline" para contorno automático de 1px.',
                                  'Na aba Paleta, toque em "Círculo Cromático" para criar qualquer cor personalizada ou escolha uma das 14 paletas clássicas.',
                                  'Toque no indicador de dimensões (ex.: 32×32px) no topo para expandir o quadro preservando a arte.',
                                ],
                                tip:
                                    'Se a camada ativa estiver bloqueada ou oculta, toque no banner vermelho no topo do quadro para liberá-la em 1 toque.',
                              ),
                            if (showAnim)
                              buildTopicCard(
                                icon: Icons.movie_creation_outlined,
                                badge: 'PC ↔ Mobile v2',
                                title:
                                    '4. Animação 2D, GIF89a, Spritesheet, .ase & Autosave',
                                summary:
                                    'Crie animações quadro a quadro, exporte para engines 2D e sincronize seus projetos com o PC:',
                                steps: [
                                  'Na faixa da Timeline, toque em "+" para adicionar frames, duplicar ou dar Play/Pausar.',
                                  'Ative o ícone de Onion Skin no topo para enxergar o frame anterior e o seguinte em transparência.',
                                  'No menu de Exportação (.pxforge), gere GIF89a animado, Spritesheet PNG+JSON (Godot/Unity) ou Aseprite (.ase).',
                                  'Use o Autosave Atômico em Disco com CRC32 para salvar e recuperar sua sessão com segurança.',
                                ],
                                tip:
                                    'O formato .pxforge v2.0.0 usa compressão Zlib nos Cels e migra projetos v1.0.0 automaticamente.',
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
              FilledButton(
                key: const Key('btn-close-mobile-help'),
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Entendi, Voltar ao Estúdio'),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _showChromaticWheelDialog(BuildContext context) async {
    HSVColor currentHsv = HSVColor.fromColor(c.primaryColor.toColor());
    bool editPrimary = true;

    void applyHsvToTarget(HSVColor hsv) {
      final col = hsv.toColor();
      final rgba = RGBA(
        (col.r * 255.0).round().clamp(0, 255),
        (col.g * 255.0).round().clamp(0, 255),
        (col.b * 255.0).round().clamp(0, 255),
        255,
      );
      if (editPrimary) {
        c.setPrimaryColor(rgba);
      } else {
        c.setSecondaryColor(rgba);
      }
    }

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final activeColor = currentHsv.toColor();
          final activeRgba = RGBA(
            (activeColor.r * 255.0).round().clamp(0, 255),
            (activeColor.g * 255.0).round().clamp(0, 255),
            (activeColor.b * 255.0).round().clamp(0, 255),
            255,
          );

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
            title: const Text(
              'Círculo Cromático & Cor Personalizada',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
            ),
            content: SizedBox(
              width: 340,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        ChoiceChip(
                          label: const Text('Cor Primária',
                              style: TextStyle(fontSize: 11)),
                          selected: editPrimary,
                          onSelected: (_) {
                            setDialogState(() {
                              editPrimary = true;
                              currentHsv =
                                  HSVColor.fromColor(c.primaryColor.toColor());
                            });
                          },
                        ),
                        const SizedBox(width: 8),
                        ChoiceChip(
                          label: const Text('Cor Secundária',
                              style: TextStyle(fontSize: 11)),
                          selected: !editPrimary,
                          onSelected: (_) {
                            setDialogState(() {
                              editPrimary = false;
                              currentHsv = HSVColor.fromColor(
                                  c.secondaryColor.toColor());
                            });
                          },
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    GestureDetector(
                      onPanDown: (d) =>
                          handleWheelTouch(d.localPosition, 160.0),
                      onPanUpdate: (d) =>
                          handleWheelTouch(d.localPosition, 160.0),
                      child: SizedBox(
                        width: 160,
                        height: 160,
                        child: CustomPaint(
                          size: const Size(160, 160),
                          painter: ChromaticWheelPainter(hsv: currentHsv),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 24,
                          height: 24,
                          decoration: BoxDecoration(
                            color: activeColor,
                            borderRadius: BorderRadius.circular(5),
                            border: Border.all(color: Colors.white, width: 1.5),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          '${activeRgba.toHex()} (RGB: ${activeRgba.r}, ${activeRgba.g}, ${activeRgba.b})',
                          style: const TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 11.5,
                              fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        const Text('Brilho:', style: TextStyle(fontSize: 11)),
                        Expanded(
                          child: Slider(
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
                child: const Text('+ Salvar na Paleta'),
              ),
              FilledButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Confirmar Cor'),
              ),
            ],
          );
        },
      ),
    );
  }
}
