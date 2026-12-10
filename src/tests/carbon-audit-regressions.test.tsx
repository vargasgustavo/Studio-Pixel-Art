import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../app/App';
import globalCss from '../styles/global.css?raw';
import { zoomToScale, pixelToScreenRect } from '../core/geometry/coordinates';
import { getPixel, createPixelBuffer, setPixel } from '../core/raster/pixelBuffer';
import { decodePng } from '../core/io/pngCodec';
import { filterPixelPerfectPath } from '../core/raster/proTools';
import {
  applyAutoTiling9Slice,
  BUILTIN_STAMP_LIBRARY,
  evaluateRetroConsoleLimit,
  renderBuiltinStampBuffer,
} from '../core/raster/studioV35Engines';
import {
  analyzeUsedCanvasColors,
  mixColorsRgb,
  simulateColorBlindnessBuffer,
} from '../core/raster/studioV36Engines';
import { extractReferencePaletteBreakdown } from '../core/raster/referenceAutoDraw';
import {
  getExportedAsepriteFromLocalVault,
  getExportedGifFromLocalVault,
  getExportedJsonFromLocalVault,
  getExportedPngFromLocalVault,
  validateSafeFilePathLocal,
} from '../services/tauriBridge';
import {
  getCompositedPixelBuffer,
  getCurrentDocument,
  useEditorStore,
} from '../store/editorStore';

describe('Auditoria Carbon v2.0.1 — Regressões Desktop (I/O, Blend Modes, Rotação Retangular, Undo/Dirty e Atalhos)', () => {
  it('persiste GIF, Spritesheet JSON e Aseprite no cofre/disco e aceita pontos duplos legítimos no nome', async () => {
    expect(validateSafeFilePathLocal('heroi_v1..2.pxforge', '.pxforge').ok).toBe(true);
    expect(validateSafeFilePathLocal('../escape.pxforge', '.pxforge').ok).toBe(false);

    await useEditorStore.getState().createNewProject({
      name: 'Teste_Export_Carbon',
      width: 16,
      height: 16,
    });
    useEditorStore.getState().setPrimaryColor({ r: 244, g: 63, b: 94, a: 255 });
    useEditorStore.getState().paintPixelAt(4, 4);

    const gifRes = await useEditorStore.getState().exportAnimatedGif('Teste_Export_Carbon.gif');
    expect(gifRes.ok).toBe(true);

    const sheetRes = await useEditorStore.getState().exportSpritesheetBundle({
      layoutMode: 'horizontal',
      columns: 1,
      padding: 0,
      spacing: 0,
      scale: 1,
      enginePreset: 'godot_spriteframes',
    });
    expect(sheetRes.ok).toBe(true);

    const aseRes = useEditorStore.getState().exportAsepriteFile();
    expect(aseRes.ok).toBe(true);

    // Aguarda gravação assíncrona do .aseprite no vault
    await new Promise((r) => setTimeout(r, 20));
    expect(getExportedGifFromLocalVault('Teste_Export_Carbon.gif')).toBeDefined();
    expect(getExportedPngFromLocalVault('Teste_Export_Carbon_spritesheet.png')).toBeDefined();
    expect(getExportedJsonFromLocalVault('Teste_Export_Carbon_spritesheet.json')).toBeDefined();
    expect(getExportedAsepriteFromLocalVault('Teste_Export_Carbon.aseprite')).toBeDefined();
  });

  it('aplica modos de mesclagem reais (multiply, add, overlay) na composição e no mergeLayerDown', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_BlendModes',
      width: 8,
      height: 8,
    });
    // Camada base: cinza médio (128, 128, 128)
    useEditorStore.getState().setPrimaryColor({ r: 128, g: 128, b: 128, a: 255 });
    useEditorStore.getState().paintPixelAt(2, 2);

    // Camada superior: vermelho puro (200, 50, 50) em modo multiply
    useEditorStore.getState().addLayer('Luz Multiply');
    const topId = useEditorStore.getState().activeLayerId;
    useEditorStore.getState().setPrimaryColor({ r: 200, g: 50, b: 50, a: 255 });
    useEditorStore.getState().paintPixelAt(2, 2);
    useEditorStore.getState().setLayerBlendMode(topId, 'multiply');

    const compMultiply = getPixel(getCompositedPixelBuffer(), 2, 2);
    expect(compMultiply.r).toBeLessThan(128);
    expect(compMultiply.g).toBeLessThan(50);

    // Alterna para modo Add -> deve clarear acima de 128
    useEditorStore.getState().setLayerBlendMode(topId, 'add');
    const compAdd = getPixel(getCompositedPixelBuffer(), 2, 2);
    expect(compAdd.r).toBe(255);
    expect(compAdd.g).toBe(178);

    // Merge down deve preservar o resultado do blend mode Add
    expect(useEditorStore.getState().mergeLayerDown(topId)).toBe(true);
    const mergedPx = getPixel(getCompositedPixelBuffer(), 2, 2);
    expect(mergedPx.r).toBe(255);
    expect(mergedPx.g).toBe(178);
  });

  it('rotaciona canvas retangular 64x32 em 90 graus trocando dimensões para 32x64 sem perder pixels nas bordas', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Sprite_Retangular_64x32',
      width: 64,
      height: 32,
    });
    const GOLD = { r: 251, g: 191, b: 36, a: 255 };
    useEditorStore.getState().setPrimaryColor(GOLD);
    // Pinta no extremo direito x=63, y=5 (que seria cortado na implementação antiga)
    useEditorStore.getState().paintPixelAt(63, 5);

    useEditorStore.getState().rotateActiveTarget90('cw');
    expect(useEditorStore.getState().width).toBe(32);
    expect(useEditorStore.getState().height).toBe(64);
    expect(getCurrentDocument().width).toBe(32);
    expect(getCurrentDocument().height).toBe(64);
    // (x=63, y=5) em 64x32 rotacionado 90° CW -> (newW - 1 - y = 32 - 1 - 5 = 26, newY = x = 63)
    expect(getPixel(getCompositedPixelBuffer(), 26, 63)).toEqual(GOLD);

    // Undo restaura 64x32 e o pixel original em (63, 5)
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().width).toBe(64);
    expect(useEditorStore.getState().height).toBe(32);
    expect(getPixel(getCompositedPixelBuffer(), 63, 5)).toEqual(GOLD);
  });

  it('rastreia isDirty corretamente após Save -> Undo -> Redo e preserva clipboard ao apagar seleção (Delete)', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Dirty_Delete',
      width: 16,
      height: 16,
    });
    const CYAN = { r: 6, g: 182, b: 212, a: 255 };
    const RED = { r: 239, g: 68, b: 68, a: 255 };

    useEditorStore.getState().setPrimaryColor(CYAN);
    useEditorStore.getState().paintPixelAt(1, 1);
    useEditorStore.getState().setSelectionRect({ x: 1, y: 1, width: 1, height: 1 });
    expect(useEditorStore.getState().copySelection()).toBe(true);

    // Desenha outro pixel em (5, 5), seleciona e apaga via deleteSelection -> clipboard deve continuar com CYAN!
    useEditorStore.getState().setPrimaryColor(RED);
    useEditorStore.getState().paintPixelAt(5, 5);
    useEditorStore.getState().setSelectionRect({ x: 5, y: 5, width: 1, height: 1 });
    expect(useEditorStore.getState().deleteSelection()).toBe(true);
    expect(getPixel(getCompositedPixelBuffer(), 5, 5).a).toBe(0);

    expect(useEditorStore.getState().pasteSelection(10, 10)).toBe(true);
    expect(getPixel(getCompositedPixelBuffer(), 10, 10)).toEqual(CYAN);

    // Salva projeto -> isDirty vira false
    const saveRes = await useEditorStore.getState().saveProjectAs('Teste_Dirty_Delete.pxforge');
    expect(saveRes.ok).toBe(true);
    expect(useEditorStore.getState().isDirty).toBe(false);

    // Undo após salvar diverge do estado salvo -> isDirty deve ser true!
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().isDirty).toBe(true);

    // Redo retorna exatamente ao comando salvo -> isDirty volta para false!
    useEditorStore.getState().redo();
    expect(useEditorStore.getState().isDirty).toBe(false);
  });

  it('preserva escala fracionária 150% (1.5x), isola atalhos com modal aberto e mantém Tab nativo em botões focados', () => {
    expect(zoomToScale(150)).toBeCloseTo(1.5, 5);
    expect(pixelToScreenRect(4, 2, zoomToScale(150))).toEqual({
      left: 6,
      top: 3,
      width: 1.5,
      height: 1.5,
    });

    render(<App />);
    act(() => {
      useEditorStore.getState().setActiveTool('pencil');
      useEditorStore.getState().setNewProjectDialogOpen(true);
    });

    // Com modal aberto, pressionar 'E' não deve trocar a ferramenta para borracha
    fireEvent.keyDown(window, { key: 'e' });
    expect(useEditorStore.getState().activeTool).toBe('pencil');

    // Escape fecha o modal
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useEditorStore.getState().isNewProjectDialogOpen).toBe(false);

    // Quando um botão interativo está focado, Tab não deve sequestrar o foco recolhendo o dock
    const dockBefore = useEditorStore.getState().rightDockCollapsed;
    const anyBtn = screen.getAllByRole('button')[0]!;
    anyBtn.focus();
    fireEvent.keyDown(anyBtn, { key: 'Tab' });
    expect(useEditorStore.getState().rightDockCollapsed).toBe(dockBefore);
  });

  it('conta-gotas captura cores da imagem de referência (Por Baixo e Do Lado) mesmo com camada bloqueada', async () => {
    const store = useEditorStore.getState();
    await store.createNewProject({ name: 'RefDropper', width: 16, height: 16 });

    // Carrega referência sólida turquesa (#06B6D4) em modo 'both' (Do Lado + Por Baixo)
    const refData = new Uint8ClampedArray(16 * 16 * 4);
    for (let i = 0; i < 16 * 16; i++) {
      refData[i * 4] = 6;
      refData[i * 4 + 1] = 182;
      refData[i * 4 + 2] = 212;
      refData[i * 4 + 3] = 255;
    }
    store.loadReferenceImageBuffer(
      { width: 16, height: 16, data: refData },
      'Ref_Turquesa',
      'both'
    );
    store.setReferenceSourceMode('original');

    // Muda cor primária para outra e bloqueia a camada ativa
    store.setPrimaryColor({ r: 255, g: 0, b: 0, a: 255 });
    const layerId = useEditorStore.getState().activeLayerId;
    store.toggleLayerLock(layerId);

    // 1. Conta-gotas no canvas transparente (referência Por Baixo) captura turquesa mesmo bloqueado
    store.setActiveTool('eyedropper');
    store.beginToolInteraction(4, 4, 'primary');
    expect(useEditorStore.getState().primaryColor).toEqual({ r: 6, g: 182, b: 212, a: 255 });

    // 2. Amostragem direta na referência Do Lado (cor secundária)
    store.setSecondaryColor({ r: 10, g: 10, b: 10, a: 255 });
    store.sampleReferenceColorAt(8, 8, 'secondary');
    expect(useEditorStore.getState().secondaryColor).toEqual({ r: 6, g: 182, b: 212, a: 255 });

    // 3. Clique no canvas da referência lateral no DOM captura a cor
    store.setPrimaryColor({ r: 20, g: 20, b: 20, a: 255 });
    render(<App />);
    const sideCanvas = screen.getByTestId('pixel-reference-side-canvas') as HTMLCanvasElement;
    vi.spyOn(sideCanvas, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 160,
      height: 160,
      right: 160,
      bottom: 160,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const ptrEvent = new MouseEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: 45,
      clientY: 45,
      button: 0,
    });
    fireEvent(sideCanvas, ptrEvent);
    expect(useEditorStore.getState().primaryColor).toEqual({ r: 6, g: 182, b: 212, a: 255 });
  });

  it('novos atalhos ABNT2 (P, Shift+G, Shift+T, Alt+R/W/Q/V/L/T) e Laboratório Interativo do Tutorial funcionam', async () => {
    const store = useEditorStore.getState();
    await store.createNewProject({ name: 'Shortcuts_Lab', width: 16, height: 16 });
    store.loadSampleReferenceImage('portrait', 'both');
    render(<App />);

    // P ativa Lápis, Shift+G alterna Grade, Shift+T alterna Timeline, Alt+T alterna Tema
    store.setActiveTool('eraser');
    fireEvent.keyDown(window, { key: 'p' });
    expect(useEditorStore.getState().activeTool).toBe('pencil');

    const gridBefore = useEditorStore.getState().showGrid;
    fireEvent.keyDown(window, { key: 'G', shiftKey: true });
    expect(useEditorStore.getState().showGrid).toBe(!gridBefore);

    const tlBefore = useEditorStore.getState().timelineVisible;
    fireEvent.keyDown(window, { key: 'T', shiftKey: true });
    expect(useEditorStore.getState().timelineVisible).toBe(!tlBefore);

    const themeBefore = useEditorStore.getState().theme;
    fireEvent.keyDown(window, { key: 't', altKey: true });
    expect(useEditorStore.getState().theme).not.toBe(themeBefore);

    // Alt+R alterna referência (both -> off -> both) e Alt+Q alterna pixel art <-> original
    fireEvent.keyDown(window, { key: 'r', altKey: true });
    expect(useEditorStore.getState().referenceImage.displayMode).toBe('off');
    fireEvent.keyDown(window, { key: 'r', altKey: true });
    expect(useEditorStore.getState().referenceImage.displayMode).toBe('both');
    fireEvent.keyDown(window, { key: 'q', altKey: true });
    expect(useEditorStore.getState().referenceImage.sourceMode).toBe('original');

    // Alt+L bloqueia camada ativa e Alt+V oculta
    fireEvent.keyDown(window, { key: 'l', altKey: true });
    expect(useEditorStore.getState().layers[0]?.locked).toBe(true);
    fireEvent.keyDown(window, { key: 'l', altKey: true });
    expect(useEditorStore.getState().layers[0]?.locked).toBe(false);

    // Abre Central de Ajuda na aba de Atalhos e usa o Testador Interativo Ao Vivo
    act(() => {
      useEditorStore.getState().openHelpDialog('shortcuts');
    });
    const testerBox = screen.getByTestId('shortcut-live-tester');
    fireEvent.keyDown(testerBox, { key: 'G', shiftKey: true });
    expect(testerBox.textContent).toContain('Grade de Pixels');

    // Muda para aba Ferramentas e clica em "Testar Conta-Gotas [I] ->"
    fireEvent.click(screen.getByTestId('help-category-tab-tools'));
    fireEvent.click(screen.getByTestId('help-try-action-topic-pencil-eraser-fill'));
    expect(useEditorStore.getState().isHelpDialogOpen).toBe(false);
    expect(useEditorStore.getState().activeTool).toBe('eyedropper');
  });

  it('Tema Claro sincroniza data-theme no documento e no workspace sem ser sobrescrito por data-identity', () => {
    // Garante que identidades escuras exigem [data-theme='dark'] e nunca sobrescrevem o Tema Claro
    expect(globalCss).not.toMatch(/\.pf-workspace\[data-identity='spirit'\]\s*\{/);
    expect(globalCss).toContain(".pf-workspace[data-theme='dark'][data-identity='spirit']");
    expect(globalCss).toContain(".pf-workspace[data-theme='light']");

    act(() => {
      useEditorStore.setState({ theme: 'dark' });
    });

    render(<App />);
    const workspace = screen.getByTestId('pixelforge-workspace');
    expect(workspace.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    act(() => {
      useEditorStore.getState().toggleTheme();
    });

    expect(workspace.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    act(() => {
      useEditorStore.getState().toggleTheme();
    });

    expect(workspace.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('Pacote Completo Referência: Paleta #HEX clicável, 3 Camadas fiéis, Merge, Auto-Desenho Animado e Auto ao Importar', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_AutoDraw_Ref',
      width: 8,
      height: 8,
    });
    useEditorStore.getState().setWorkspaceMode('assist');
    useEditorStore.getState().setRightDockTab('assistant');

    // Cria imagem 8x8 com 3 faixas de luminância: contorno escuro, base vermelha, luz amarela
    const refBuf = createPixelBuffer(8, 8);
    const dark = { r: 20, g: 20, b: 30, a: 255 }; // #14141E
    const mid = { r: 200, g: 60, b: 80, a: 255 }; // #C83C50
    const light = { r: 250, g: 240, b: 180, a: 255 }; // #FAF0B4
    for (let y = 1; y <= 6; y++) {
      for (let x = 1; x <= 6; x++) {
        const isBorder = x === 1 || x === 6 || y === 1 || y === 6;
        const isHighlight = x === 3 && y === 2;
        setPixel(refBuf, x, y, isBorder ? dark : isHighlight ? light : mid);
      }
    }

    render(<App />);

    act(() => {
      useEditorStore.getState().updateReferenceImageOptions({
        maxColors: 16,
        ditherMode: 'none',
        contrastBoost: 0,
        saturationBoost: 0,
        edgeSharpness: 0,
        cleanupOrphans: false,
        autoOutline: false,
        downsampleMethod: 'nearest',
      });
      useEditorStore.getState().loadReferenceImageBuffer(refBuf, 'Escudo_Ref', 'both', false);
    });

    const pixBuf = useEditorStore.getState().referenceImage.pixelatedBuffer!;
    const breakdown = extractReferencePaletteBreakdown(pixBuf);
    expect(breakdown.length).toBeGreaterThanOrEqual(2);
    expect(breakdown[0]!.hex).toMatch(/^#[0-9A-F]{6}$/);

    // UI exibe a Paleta da Referência com #HEX e clique no chip altera a cor primária
    const hexPanel = screen.getByTestId('reference-hex-palette');
    expect(hexPanel).toBeInTheDocument();
    const firstChip = screen.getByTestId(`ref-hex-chip-${breakdown[0]!.hex}`);
    fireEvent.click(firstChip);
    expect(useEditorStore.getState().primaryColor).toEqual(breakdown[0]!.rgba);

    // 1. Separar em 3 Camadas + ocultar underlay automaticamente
    act(() => {
      useEditorStore.getState().drawReferenceToCanvas({
        target: 'separated_layers',
        hideUnderlayAfterDraw: true,
      });
    });
    expect(useEditorStore.getState().layers.length).toBe(4); // 1 original + 3 separadas
    expect(useEditorStore.getState().referenceImage.displayMode).toBe('side_by_side');

    // Composição das 3 camadas bate 100% pixel a pixel com o buffer pixelizado
    const compAfter3 = getCompositedPixelBuffer();
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        expect(getPixel(compAfter3, x, y)).toEqual(getPixel(pixBuf, x, y));
      }
    }

    // 1 único Ctrl+Z desfaz as 3 camadas de uma vez
    act(() => {
      useEditorStore.getState().undo();
    });
    expect(useEditorStore.getState().layers.length).toBe(1);

    // 2. Mesclar na camada ativa preserva pixels existentes em áreas transparentes da referência
    act(() => {
      useEditorStore.getState().setActiveTool('pencil');
      useEditorStore.getState().setPrimaryColor({ r: 0, g: 255, b: 0, a: 255 });
      useEditorStore.getState().paintPixelAt(0, 0, 'primary');
      useEditorStore.getState().drawReferenceToCanvas({
        target: 'active_layer_merge',
        hideUnderlayAfterDraw: false,
      });
    });
    expect(getPixel(getCompositedPixelBuffer(), 0, 0)).toEqual({ r: 0, g: 255, b: 0, a: 255 });
    expect(getPixel(getCompositedPixelBuffer(), 3, 3)).toEqual(getPixel(pixBuf, 3, 3));

    // 3. Auto-Desenho Animado + Concluir Agora + Undo único + Cancelar
    const layersBeforeAnim = useEditorStore.getState().layers.length;
    act(() => {
      useEditorStore.getState().startAnimatedReferenceAutoDraw({
        target: 'new_layer',
        hideUnderlayAfterDraw: false,
      });
    });
    act(() => {
      useEditorStore.getState().finishAnimatedReferenceAutoDraw();
    });
    expect(useEditorStore.getState().referenceAutoDrawProgress.active).toBe(false);
    expect(useEditorStore.getState().layers.length).toBe(layersBeforeAnim + 1);
    act(() => {
      useEditorStore.getState().undo();
    });
    expect(useEditorStore.getState().layers.length).toBe(layersBeforeAnim);

    // Cancelar restaura intacto
    act(() => {
      useEditorStore.getState().startAnimatedReferenceAutoDraw({ target: 'new_layer' });
      useEditorStore.getState().cancelAnimatedReferenceAutoDraw();
    });
    expect(useEditorStore.getState().layers.length).toBe(layersBeforeAnim);

    // 4. Auto-desenhar ao importar + atalho Alt+A
    act(() => {
      useEditorStore.getState().updateReferenceDrawSettings({
        autoDrawOnImport: true,
        target: 'new_layer',
      });
      useEditorStore.getState().loadReferenceImageBuffer(refBuf, 'AutoImport_Ref', 'both', false);
    });
    expect(useEditorStore.getState().layers.length).toBe(layersBeforeAnim + 1);

    const layersBeforeAltA = useEditorStore.getState().layers.length;
    fireEvent.keyDown(window, { key: 'a', altKey: true });
    expect(useEditorStore.getState().layers.length).toBe(layersBeforeAltA + 1);
  });

  it('Pacote v2.4.0 Desktop: Pixel Perfect, Color Replace (3 escopos), Tilemap 3×3 e Exportação Escalada 1x-16x + Fundo Sólido', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Pro_v240',
      width: 8,
      height: 8,
    });

    // 1. Pixel Perfect remove canto em "L" (1,0) no caminho (0,0) -> (1,0) -> (1,1)
    const filtered = filterPixelPerfectPath([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ]);
    expect(filtered).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ]);

    render(<App />);
    const red = { r: 220, g: 40, b: 60, a: 255 };
    const cyan = { r: 10, g: 210, b: 230, a: 255 };

    // Atalho Alt+P ativa Pixel Perfect e Alt+M ativa Tilemap 3×3
    expect(useEditorStore.getState().pixelPerfect).toBe(false);
    fireEvent.keyDown(window, { key: 'p', altKey: true });
    expect(useEditorStore.getState().pixelPerfect).toBe(true);

    expect(useEditorStore.getState().tilemapMode).toBe(false);
    fireEvent.keyDown(window, { key: 'm', altKey: true });
    expect(useEditorStore.getState().tilemapMode).toBe(true);
    expect(screen.getByTestId('pixel-tilemap-canvas')).toBeInTheDocument();

    // Desenho livre com Pixel Perfect ativo elimina o pixel "L" (1,0)
    act(() => {
      useEditorStore.getState().setActiveTool('pencil');
      useEditorStore.getState().setBrushSize(1);
      useEditorStore.getState().setPrimaryColor(red);
      useEditorStore.getState().beginToolInteraction(0, 0, 'primary');
      useEditorStore.getState().updateToolInteraction(1, 0);
      useEditorStore.getState().updateToolInteraction(1, 1);
      useEditorStore.getState().commitToolInteraction(1, 1);
    });
    expect(getPixel(getCompositedPixelBuffer(), 0, 0)).toEqual(red);
    expect(getPixel(getCompositedPixelBuffer(), 1, 0).a).toBe(0); // L-corner removido!
    expect(getPixel(getCompositedPixelBuffer(), 1, 1)).toEqual(red);

    // 2. Color Replace no escopo 'frame' substitui em múltiplas camadas do frame ativo sem afetar frame 2
    act(() => {
      useEditorStore.getState().addFrame();
      useEditorStore.getState().paintPixelAt(2, 2, 'primary'); // frame 2 tem pixel vermelho
      const firstFrameId = useEditorStore.getState().frames[0]!.id;
      useEditorStore.getState().selectFrame(firstFrameId);
      useEditorStore.getState().replaceColorGlobal(red, cyan, 'frame');
    });
    expect(getPixel(getCompositedPixelBuffer(), 0, 0)).toEqual(cyan);
    // Frame 2 continua vermelho até usarmos scope='document'
    act(() => {
      const secondFrameId = useEditorStore.getState().frames[1]!.id;
      useEditorStore.getState().selectFrame(secondFrameId);
    });
    expect(getPixel(getCompositedPixelBuffer(), 2, 2)).toEqual(red);
    act(() => {
      useEditorStore.getState().replaceColorGlobal(red, cyan, 'document');
    });
    expect(getPixel(getCompositedPixelBuffer(), 2, 2)).toEqual(cyan);

    // 3. Exportação PNG e GIF escalada 4x com fundo sólido
    const bgSolid = { r: 20, g: 16, b: 28, a: 255 };
    const pngRes = await useEditorStore.getState().exportActiveFramePng(4, 'teste_4x.png', bgSolid);
    expect(pngRes.ok).toBe(true);
    const decodedPng = decodePng(pngRes.pngBytes!);
    expect(decodedPng.width).toBe(32);
    expect(decodedPng.height).toBe(32);
    expect(getPixel(decodedPng, 0, 0)).toEqual(bgSolid); // área transparente recebeu fundo sólido

    const gifRes = await useEditorStore.getState().exportAnimatedGif('teste_4x.gif', 4, bgSolid);
    expect(gifRes.ok).toBe(true);
    expect(gifRes.gifBytes![6]! | (gifRes.gifBytes![7]! << 8)).toBe(32);
    expect(gifRes.gifBytes![8]! | (gifRes.gifBytes![9]! << 8)).toBe(32);
  });

  it('Redesign Studio Clean v3.0.0 Desktop: 4 abas focadas, menu Visualizar, Timeline sob demanda e Boas-Vindas', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Clean_v300',
      width: 16,
      height: 16,
    });
    act(() => {
      useEditorStore.setState({
        workspaceMode: 'draw',
        rightDockTab: 'palettes',
        timelineVisible: false,
      });
    });

    render(<App />);

    // Timeline começa recolhida em modo Desenhar, liberando o canvas
    expect(screen.getByTestId('timeline-collapsed-bar')).toBeInTheDocument();
    expect(screen.getByTestId('empty-canvas-welcome-bar')).toBeInTheDocument();

    // Popover "Visualizar" agrupa ações secundárias de forma limpa
    fireEvent.click(screen.getByTestId('topbar-view-menu-btn'));
    expect(screen.getByTestId('topbar-view-menu')).toBeInTheDocument();

    // 4 abas focadas no RightDock alternam 1 painel por vez
    fireEvent.click(screen.getByTestId('right-dock-tab-reference'));
    expect(useEditorStore.getState().rightDockTab).toBe('reference');
    fireEvent.click(screen.getByTestId('right-dock-tab-layers'));
    expect(useEditorStore.getState().rightDockTab).toBe('layers');

    // Mudar para modo Animar expande a Linha do Tempo automaticamente
    act(() => {
      useEditorStore.getState().setWorkspaceMode('animate');
    });
    expect(useEditorStore.getState().timelineVisible).toBe(true);
    expect(screen.queryByTestId('timeline-collapsed-bar')).not.toBeInTheDocument();
  });

  it('Super Pacote Pro v3.1.0 Desktop: 6 paletas clássicas, Shading, Dither, Varinha, Carimbo, Radial 4x/8x, Iso 2:1, Linked Cels, GIF/Spritesheet, Timelapse, Stamp & Fit e Galeria', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Pro_v310',
      width: 16,
      height: 16,
    });

    // 1. 6 Paletas clássicas embutidas
    const palIds = useEditorStore.getState().palettes.map((p) => p.id);
    expect(palIds).toContain('classic-pico8-16');
    expect(palIds).toContain('classic-sweetie16');
    expect(palIds).toContain('classic-endesga32');
    expect(palIds).toContain('classic-apollo');
    expect(palIds).toContain('classic-gb-pocket');
    expect(palIds).toContain('classic-resurrect32');

    // 2. Simetria Radial 8x (Mandala)
    const blue = { r: 40, g: 120, b: 220, a: 255 };
    const gold = { r: 245, g: 190, b: 40, a: 255 };
    act(() => {
      useEditorStore.getState().setPrimaryColor(blue);
      useEditorStore.getState().setSecondaryColor(gold);
      useEditorStore.getState().setSymmetryMode('radial8');
      useEditorStore.getState().paintPixelAt(2, 5);
    });
    // Deve pintar pontos simétricos nos octantes
    expect(getPixel(getCompositedPixelBuffer(), 2, 5)).toEqual(blue);
    expect(getPixel(getCompositedPixelBuffer(), 13, 10)).toEqual(blue);

    // 3. Pincel Shading (Luz +) altera brilho do pixel já pintado
    act(() => {
      useEditorStore.getState().setSymmetryMode('none');
      useEditorStore.getState().setBrushInkMode('shade_lighten');
      useEditorStore.getState().paintPixelAt(2, 5);
    });
    const shaded = getPixel(getCompositedPixelBuffer(), 2, 5);
    expect(shaded.a).toBe(255);
    expect(shaded.r + shaded.g + shaded.b).toBeGreaterThan(blue.r + blue.g + blue.b);

    // 4. Pincel Dither 50% alterna cor primária e secundária em xadrez
    act(() => {
      useEditorStore.getState().setBrushInkMode('dither_50');
      useEditorStore.getState().setBrushSize(2);
      useEditorStore.getState().paintPixelAt(8, 8);
      useEditorStore.getState().setBrushInkMode('normal');
      useEditorStore.getState().setBrushSize(1);
    });
    const d0 = getPixel(getCompositedPixelBuffer(), 8, 8);
    const d1 = getPixel(getCompositedPixelBuffer(), 9, 8);
    expect(d0).not.toEqual(d1);

    // 5. Varinha Mágica (BFS conectado) + Carimbo (Custom Brush)
    act(() => {
      useEditorStore.getState().setPrimaryColor(gold);
      useEditorStore.getState().paintPixelAt(0, 0);
      useEditorStore.getState().paintPixelAt(1, 0);
      useEditorStore.getState().setActiveTool('magic_wand');
      useEditorStore.getState().beginToolInteraction(0, 0);
    });
    expect(useEditorStore.getState().selectionRect).toEqual({ x: 0, y: 0, width: 2, height: 1 });
    expect(useEditorStore.getState().captureSelectionAsCustomBrush()).toBe(true);
    expect(useEditorStore.getState().hasCustomBrush).toBe(true);
    act(() => {
      useEditorStore.getState().paintPixelAt(10, 10);
      useEditorStore.getState().clearCustomBrush();
    });
    expect(getPixel(getCompositedPixelBuffer(), 10, 10)).toEqual(gold);

    // 6. Grade Isométrica 2:1
    act(() => {
      useEditorStore.getState().toggleIsometricGrid();
    });
    expect(useEditorStore.getState().showIsometricGrid).toBe(true);

    // 7. Células Vinculadas (Linked Cels) sincronizam entre frames
    const layerId = useEditorStore.getState().activeLayerId;
    act(() => {
      useEditorStore.getState().toggleLayerLinked(layerId);
      useEditorStore.getState().addFrame();
      useEditorStore.getState().setPrimaryColor(blue);
      useEditorStore.getState().paintPixelAt(15, 15);
    });
    const f1Id = useEditorStore.getState().frames[0]!.id;
    act(() => {
      useEditorStore.getState().selectFrame(f1Id);
    });
    expect(getPixel(getCompositedPixelBuffer(), 15, 15)).toEqual(blue);

    // 8. Exportar Timelapse GIF + Importar GIF animado (round-trip)
    const tl = await useEditorStore.getState().exportTimelapseGif(2);
    expect(tl.ok).toBe(true);
    expect(tl.gifBytes!.byteLength).toBeGreaterThan(64);
    const gifImport = useEditorStore.getState().importAnimatedGifBytes(tl.gifBytes!, 'RoundTrip_GIF');
    expect(gifImport.ok).toBe(true);
    expect(gifImport.frameCount).toBeGreaterThanOrEqual(1);

    // 9. Importar Spritesheet PNG Fatiado (2×1)
    const sheetRes = await useEditorStore.getState().exportActiveFramePng(1, 'sheet.png');
    expect(sheetRes.ok).toBe(true);
    const sliceRes = useEditorStore.getState().importSpritesheetPngBytes(sheetRes.pngBytes!, 2, 1, 'Fatiado');
    expect(sliceRes.ok).toBe(true);
    expect(sliceRes.frameCount).toBe(2);

    // 10. Galeria Visual (Salvar, Duplicar, Abrir, Excluir)
    const savedItem = useEditorStore.getState().saveCurrentToGallery();
    expect(savedItem.thumbnailDataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(useEditorStore.getState().galleryProjects.length).toBeGreaterThanOrEqual(1);
    const countBefore = useEditorStore.getState().galleryProjects.length;
    act(() => {
      useEditorStore.getState().duplicateGalleryEntry(savedItem.id);
    });
    expect(useEditorStore.getState().galleryProjects.length).toBe(countBefore + 1);
    const opened = useEditorStore.getState().openProjectFromGallery(savedItem.id);
    expect(opened.ok).toBe(true);
    act(() => {
      useEditorStore.getState().deleteGalleryEntry(savedItem.id);
    });
    expect(useEditorStore.getState().galleryProjects.some((g) => g.id === savedItem.id)).toBe(false);
  });

  it('Mega Pacote v3.2.0 Desktop: Alpha Lock, Gradiente Dither, Curva Bézier, Eixo Simetria, Skins HSL, Rampas, Tolerância/Inverter Seleção, Tweening, Auto-Trim, Preview CRT, Tilemap Painter e Histórico Visual', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Mega_v320',
      width: 16,
      height: 16,
    });

    const red = { r: 220, g: 50, b: 50, a: 255 };
    const blue = { r: 40, g: 120, b: 240, a: 255 };
    const nearRed = { r: 210, g: 55, b: 55, a: 255 };

    // 1. Alpha Lock impede pintar sobre pixels transparentes e permite repintar opacos
    const layerId = useEditorStore.getState().activeLayerId;
    act(() => {
      useEditorStore.getState().setPrimaryColor(red);
      useEditorStore.getState().paintPixelAt(4, 4);
      useEditorStore.getState().toggleLayerAlphaLock(layerId);
      useEditorStore.getState().setPrimaryColor(blue);
      useEditorStore.getState().paintPixelAt(4, 4); // opaco -> muda para azul
      useEditorStore.getState().paintPixelAt(5, 5); // transparente -> continua transparente
    });
    expect(getPixel(getCompositedPixelBuffer(), 4, 4)).toEqual(blue);
    expect(getPixel(getCompositedPixelBuffer(), 5, 5).a).toBe(0);
    act(() => {
      useEditorStore.getState().toggleLayerAlphaLock(layerId);
    });

    // 2. Eixo de Simetria Arrastável (axisX = 3 -> x=2 espelha em x=4)
    act(() => {
      useEditorStore.getState().setSymmetryMode('horizontal');
      useEditorStore.getState().setSymmetryAxis(3, null);
      useEditorStore.getState().paintPixelAt(2, 2);
      useEditorStore.getState().setSymmetryMode('none');
      useEditorStore.getState().resetSymmetryAxis();
    });
    expect(getPixel(getCompositedPixelBuffer(), 2, 2)).toEqual(blue);
    expect(getPixel(getCompositedPixelBuffer(), 4, 2)).toEqual(blue);

    // 3. Gradiente Pixel Art (Linear + Bayer Dither)
    act(() => {
      useEditorStore.getState().setPrimaryColor(red);
      useEditorStore.getState().setSecondaryColor(blue);
      useEditorStore.getState().setActiveTool('gradient');
      useEditorStore.getState().setGradientMode('linear');
      useEditorStore.getState().setGradientDither(true);
      useEditorStore.getState().beginToolInteraction(0, 0);
      useEditorStore.getState().commitToolInteraction(15, 0);
    });
    expect(getPixel(getCompositedPixelBuffer(), 0, 0)).toEqual(red);
    expect(getPixel(getCompositedPixelBuffer(), 15, 0)).toEqual(blue);

    // 4. Curva Bézier (C)
    act(() => {
      useEditorStore.getState().clearActiveCanvas();
      useEditorStore.getState().setActiveTool('curve');
      useEditorStore.getState().setCurveBendPercent(60);
      useEditorStore.getState().beginToolInteraction(1, 8);
      useEditorStore.getState().commitToolInteraction(14, 8);
    });
    expect(getPixel(getCompositedPixelBuffer(), 1, 8)).toEqual(red);
    expect(getPixel(getCompositedPixelBuffer(), 14, 8)).toEqual(red);

    // 5. Tolerância na Varinha / Balde + Inverter Seleção
    act(() => {
      useEditorStore.getState().clearActiveCanvas();
      useEditorStore.getState().setActiveTool('pencil');
      useEditorStore.getState().setPrimaryColor(red);
      useEditorStore.getState().paintPixelAt(1, 1);
      useEditorStore.getState().setPrimaryColor(nearRed);
      useEditorStore.getState().paintPixelAt(2, 1);
      useEditorStore.getState().setPrimaryColor(blue);
      useEditorStore.getState().paintPixelAt(10, 10);
      useEditorStore.getState().setFillTolerance(20);
      useEditorStore.getState().setActiveTool('magic_wand');
      useEditorStore.getState().beginToolInteraction(1, 1);
    });
    expect(useEditorStore.getState().selectionRect).toEqual({ x: 1, y: 1, width: 2, height: 1 });
    act(() => {
      useEditorStore.getState().invertSelection();
      useEditorStore.getState().deleteSelection();
    });
    // Pixel (1,1) dentro do retângulo foi preservado; pixel (10,10) fora foi apagado!
    expect(getPixel(getCompositedPixelBuffer(), 1, 1)).toEqual(red);
    expect(getPixel(getCompositedPixelBuffer(), 10, 10).a).toBe(0);
    act(() => {
      useEditorStore.getState().clearSelection();
    });

    // 6. Skins HSL + Gerador Automático de Rampas Hue-Shifting (5 e 7)
    const beforePalLen = useEditorStore.getState().palettes.find(
      (p) => p.id === useEditorStore.getState().activePaletteId
    )!.colors.length;
    const ramp5 = useEditorStore.getState().generateColorRampToPalette(5, red);
    expect(ramp5.length).toBe(5);
    const afterPalLen = useEditorStore.getState().palettes.find(
      (p) => p.id === useEditorStore.getState().activePaletteId
    )!.colors.length;
    expect(afterPalLen).toBeGreaterThanOrEqual(beforePalLen);

    const hslChanged = useEditorStore.getState().adjustHslColors({
      hueShiftDeg: 120,
      satDelta: 0,
      lightDelta: 0,
      scope: 'cel',
    });
    expect(hslChanged).toBeGreaterThanOrEqual(2);
    expect(getPixel(getCompositedPixelBuffer(), 1, 1)).not.toEqual(red);

    // 7. Gerador de Tweening & Partículas (Flutuar 6 frames)
    const tweenRes = useEditorStore.getState().applyTweenAnimationPreset('float', 6);
    expect(tweenRes.ok).toBe(true);
    expect(useEditorStore.getState().frames.length).toBeGreaterThanOrEqual(6);

    // 8. Spritesheet Empacotado Auto-Trim (reduz dimensões frente à folha não-trimada)
    const trimmedRes = await useEditorStore.getState().exportSpritesheetBundle({
      layoutMode: 'grid',
      columns: 3,
      padding: 0,
      spacing: 0,
      scale: 1,
      enginePreset: 'godot_spriteframes',
      trimTransparent: true,
    });
    expect(trimmedRes.ok).toBe(true);
    expect(trimmedRes.bundle!.layout.sheetWidth).toBeLessThan(16 * 3);
    expect(trimmedRes.bundle!.metadata.frames[0]!.trimmed).toBe(true);

    // 9. Preview em Cenário + CRT + Histórico Visual Jump + Antes/Depois + Tilemap Painter
    act(() => {
      useEditorStore.getState().setPreviewBackdrop('night');
      useEditorStore.getState().togglePreviewCrtFilter();
      useEditorStore.getState().captureCompareBaselineNow();
      useEditorStore.getState().setComparingBefore(true);
    });
    expect(useEditorStore.getState().previewBackdrop).toBe('night');
    expect(useEditorStore.getState().previewCrtFilter).toBe(true);
    expect(useEditorStore.getState().isComparingBefore).toBe(true);

    const undoCountBeforeJump = useEditorStore.getState().historyStats.undoCount;
    expect(undoCountBeforeJump).toBeGreaterThanOrEqual(2);
    act(() => {
      useEditorStore.getState().jumpToHistoryIndex(0);
    });
    expect(useEditorStore.getState().historyStats.undoCount).toBe(1);

    const tileA = createPixelBuffer(4, 4);
    setPixel(tileA, 0, 0, blue);
    const mapBuf = createPixelBuffer(8, 4);
    setPixel(mapBuf, 0, 0, blue);
    act(() => {
      useEditorStore.getState().applyTilemapMapAsProject(mapBuf, 'Fase_01');
    });
    expect(useEditorStore.getState().width).toBe(8);
    expect(useEditorStore.getState().height).toBe(4);
    expect(useEditorStore.getState().projectName).toBe('Fase_01');
  });

  it('Mega Atualização v3.3.0 Desktop: Texto Pixel, Laço/Polígono, RotSprite/Escala, Filtros, Normal Map 2D + Luz, Paleta Viva, Cleaner, Pastas/Clipping, Áudio Waveform, Game Dev Bundle, Backup .pxbackup e Modo Canhoto', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Pro_v330',
      width: 24,
      height: 24,
    });

    const red = { r: 230, g: 50, b: 60, a: 255 };
    const blue = { r: 40, g: 130, b: 240, a: 255 };
    const green = { r: 20, g: 210, b: 120, a: 255 };

    // 1. Texto Pixel Art (3x5 + contorno + sombra)
    act(() => {
      useEditorStore.getState().setPrimaryColor(red);
      useEditorStore.getState().setSecondaryColor(blue);
      useEditorStore.getState().setPixelTextOptions({
        text: 'HI',
        font: '3x5',
        outline: true,
        shadow: true,
      });
      useEditorStore.getState().setActiveTool('text');
      useEditorStore.getState().beginToolInteraction(4, 4, 'primary');
    });
    expect(getPixel(getCompositedPixelBuffer(), 4, 4)).toEqual(red);

    // 2. Laço Livre & Polígono Livre
    act(() => {
      useEditorStore.getState().clearActiveCanvas();
      useEditorStore.getState().setShapeFilled(true);
      useEditorStore.getState().setActiveTool('polygon');
      useEditorStore.getState().beginToolInteraction(4, 4, 'primary');
      useEditorStore.getState().updateToolInteraction(14, 4);
      useEditorStore.getState().updateToolInteraction(14, 14);
      useEditorStore.getState().updateToolInteraction(4, 14);
      useEditorStore.getState().commitToolInteraction(4, 14);
    });
    expect(getPixel(getCompositedPixelBuffer(), 9, 9)).toEqual(red);

    act(() => {
      useEditorStore.getState().setActiveTool('lasso');
      useEditorStore.getState().beginToolInteraction(6, 6, 'primary');
      useEditorStore.getState().updateToolInteraction(12, 6);
      useEditorStore.getState().updateToolInteraction(12, 12);
      useEditorStore.getState().updateToolInteraction(6, 12);
      useEditorStore.getState().commitToolInteraction(6, 12);
      useEditorStore.getState().deleteSelection();
      useEditorStore.getState().clearSelection();
    });
    expect(getPixel(getCompositedPixelBuffer(), 9, 9).a).toBe(0);
    expect(getPixel(getCompositedPixelBuffer(), 4, 4)).toEqual(red);

    // 3. RotSprite Livre + Escala + Filtros Rápidos (Drop Shadow / Glow / Borda Dupla)
    expect(useEditorStore.getState().rotateActiveRotSprite(30)).toBe(true);
    expect(useEditorStore.getState().scaleActiveRegion(125)).toBe(true);
    expect(useEditorStore.getState().applyQuickFinishFilter('drop_shadow')).toBe(true);
    expect(useEditorStore.getState().applyQuickFinishFilter('glow')).toBe(true);
    expect(useEditorStore.getState().applyQuickFinishFilter('double_outline')).toBe(true);

    // 4. Cleaner (Orphans & Jaggies)
    act(() => {
      useEditorStore.getState().clearActiveCanvas();
      useEditorStore.getState().setActiveTool('pencil');
      useEditorStore.getState().setBrushSize(1);
      useEditorStore.getState().paintPixelAt(1, 1); // órfão isolado
      useEditorStore.getState().paintPixelAt(10, 10);
      useEditorStore.getState().paintPixelAt(11, 10);
      useEditorStore.getState().paintPixelAt(11, 11);
      useEditorStore.getState().paintPixelAt(10, 11);
    });
    const cleanRes = useEditorStore.getState().cleanActiveOrphansAndJaggies();
    expect(cleanRes.orphansRemoved).toBeGreaterThanOrEqual(1);
    expect(getPixel(getCompositedPixelBuffer(), 1, 1).a).toBe(0);

    // 5. Pastas de Camadas & Clipping Mask não-destrutiva
    act(() => {
      const baseLayerId = useEditorStore.getState().activeLayerId;
      useEditorStore.getState().setLayerGroup(baseLayerId, 'Personagem');
      useEditorStore.getState().addLayer('Sombra Clip');
      const topId = useEditorStore.getState().activeLayerId;
      useEditorStore.getState().setLayerGroup(topId, 'Personagem');
      useEditorStore.getState().toggleLayerClippingMask(topId);
      useEditorStore.getState().setPrimaryColor(green);
      useEditorStore.getState().paintPixelAt(10, 10); // sobre base opaca -> aparece verde
      useEditorStore.getState().paintPixelAt(2, 2);   // fora da base -> recortado!
    });
    expect(getPixel(getCompositedPixelBuffer(), 10, 10)).toEqual(green);
    expect(getPixel(getCompositedPixelBuffer(), 2, 2).a).toBe(0);

    act(() => {
      useEditorStore.getState().toggleGroupVisibility('Personagem');
    });
    expect(useEditorStore.getState().layers.every((l) => !l.visible)).toBe(true);
    act(() => {
      useEditorStore.getState().toggleGroupVisibility('Personagem');
    });
    expect(useEditorStore.getState().layers.every((l) => l.visible)).toBe(true);

    // 6. Paleta Viva (Live Palette Remap)
    const activePal = useEditorStore.getState().palettes.find(
      (p) => p.id === useEditorStore.getState().activePaletteId
    )!;
    const baseSwatch = activePal.colors[0]!;
    act(() => {
      useEditorStore.getState().setPrimaryColor(baseSwatch);
      useEditorStore.getState().paintPixelAt(10, 10);
      useEditorStore.getState().toggleLivePaletteRemap();
    });
    expect(useEditorStore.getState().livePaletteRemap).toBe(true);
    const remapped = useEditorStore.getState().remapPaletteColorLive(0, { r: 255, g: 0, b: 255, a: 255 });
    expect(remapped).toBeGreaterThanOrEqual(1);
    expect(getPixel(getCompositedPixelBuffer(), 10, 10)).toEqual({ r: 255, g: 0, b: 255, a: 255 });

    // 7. Normal Map 2D + Preview Luz Dinâmica + Pacote Game Dev 1-Clique
    act(() => {
      useEditorStore.getState().setPreviewDynamicLight(true);
      useEditorStore.getState().setPreviewLightPosition(0.75, 0.25);
    });
    expect(useEditorStore.getState().previewDynamicLight).toBe(true);
    const nmRes = await useEditorStore.getState().exportNormalMapPng();
    expect(nmRes.ok).toBe(true);
    expect(nmRes.pngBytes!.byteLength).toBeGreaterThan(32);

    const gdRes = await useEditorStore.getState().exportGameDevBundle('godot_spriteframes');
    expect(gdRes.ok).toBe(true);
    expect(gdRes.bundle!.spritesheetPng.byteLength).toBeGreaterThan(32);
    expect(gdRes.bundle!.normalMapPng.byteLength).toBeGreaterThan(32);
    expect(gdRes.bundle!.previewGif.byteLength).toBeGreaterThan(32);
    expect(gdRes.bundle!.manifestJson).toContain('Studio Pixel Art');

    // 8. Áudio na Timeline (Waveform)
    const fakeWav = new Uint8Array(256);
    fakeWav[0] = 0x52; fakeWav[1] = 0x49; fakeWav[2] = 0x46; fakeWav[3] = 0x46; // RIFF
    fakeWav[22] = 1; fakeWav[24] = 0x40; fakeWav[25] = 0x1f; fakeWav[34] = 16; // 1ch 8000Hz 16bit
    fakeWav[36] = 0x64; fakeWav[37] = 0x61; fakeWav[38] = 0x74; fakeWav[39] = 0x61; // data
    fakeWav[40] = 200;
    for (let i = 44; i < 244; i += 2) { fakeWav[i] = 0x00; fakeWav[i + 1] = 0x40; }
    const audioRes = useEditorStore.getState().loadTimelineAudioBytes(fakeWav, 'fx_jump.wav');
    expect(audioRes.ok).toBe(true);
    expect(useEditorStore.getState().timelineAudioPeaks.length).toBeGreaterThan(0);

    // 9. Backup Portátil PC ↔ Celular (.pxbackup)
    useEditorStore.getState().saveCurrentToGallery();
    const backupJson = useEditorStore.getState().exportStudioBackupJson();
    expect(backupJson).toContain('STUDIO_PIXEL_ART_BACKUP');
    const importRes = useEditorStore.getState().importStudioBackupJson(backupJson);
    expect(importRes.ok).toBe(true);

    // 10. Modo Canhoto (Left-Handed Layout)
    expect(useEditorStore.getState().leftHandedLayout).toBe(false);
    act(() => {
      useEditorStore.getState().toggleLeftHandedLayout();
    });
    expect(useEditorStore.getState().leftHandedLayout).toBe(true);
  });

  it('Central de Ajuda, Tutoriais, Atalhos e Configurações v3.3.1 Desktop refletem Studio Pixel Art e todas as novidades', () => {
    render(<App />);
    // Abre Central de Ajuda pelo menu Visualizar -> Central de Ajuda & Tutoriais
    fireEvent.click(screen.getByTestId('topbar-view-menu-btn'));
    fireEvent.click(screen.getByTestId('topbar-menu-help-btn'));
    expect(screen.getByTestId('help-center-dialog')).toBeInTheDocument();
    expect(screen.getByText(/Central de Ajuda, Tutoriais & Manual do Studio Pixel Art/i)).toBeInTheDocument();

    // Pesquisa pelas novas funcionalidades v3.3 (RotSprite, Normal Map, Paleta Viva, Clipping Mask)
    const searchInput = screen.getByTestId('help-search-input');
    fireEvent.change(searchInput, { target: { value: 'RotSprite' } });
    expect(screen.getByTestId('help-topics-container').textContent).toMatch(/RotSprite/i);
    fireEvent.change(searchInput, { target: { value: 'Paleta Viva' } });
    expect(screen.getByTestId('help-topics-container').textContent).toMatch(/Paleta Viva/i);
    fireEvent.change(searchInput, { target: { value: '' } });

    // Testa novos atalhos (T -> Texto Pixel, D -> Gradiente, Q -> Laço) no Testador Ao Vivo
    fireEvent.click(screen.getByTestId('help-category-tab-shortcuts'));
    const testerBox = screen.getByTestId('shortcut-live-tester');
    fireEvent.keyDown(testerBox, { key: 't' });
    expect(testerBox.textContent).toMatch(/Texto Pixel Art/i);
    fireEvent.keyDown(testerBox, { key: 'd' });
    expect(testerBox.textContent).toMatch(/Gradiente Pixel Art/i);
  });

  it('Internacionalização v3.4.0 Desktop: alterna PT-BR ↔ EN-US em 1 clique e mantém PT-BR limpo de termos soltos em inglês', () => {
    act(() => {
      useEditorStore.getState().setLocale('pt-BR');
      useEditorStore.setState({ timelineVisible: true });
    });

    render(<App />);

    // 1. Estado inicial em Português (Brasil) sem termos soltos em inglês
    expect(useEditorStore.getState().locale).toBe('pt-BR');
    expect(screen.getByTestId('toggle-locale-btn').textContent).toContain('PT');
    expect(screen.getByText('Desenhar')).toBeInTheDocument();
    expect(screen.getByText('Exportar')).toBeInTheDocument();
    expect(screen.getByText('Reproduzir')).toBeInTheDocument();
    expect(screen.getByText('Novo Quadro')).toBeInTheDocument();

    // 2. Alterna para English (US) via botão da barra superior
    fireEvent.click(screen.getByTestId('toggle-locale-btn'));
    expect(useEditorStore.getState().locale).toBe('en-US');
    expect(document.documentElement.lang).toBe('en-US');
    expect(screen.getByTestId('toggle-locale-btn').textContent).toContain('EN');
    expect(screen.getByText('Draw')).toBeInTheDocument();
    expect(screen.getByText('Export')).toBeInTheDocument();
    expect(screen.getByText('Play')).toBeInTheDocument();
    expect(screen.getByText('New Frame')).toBeInTheDocument();

    // 3. Volta para Português (Brasil)
    fireEvent.click(screen.getByTestId('toggle-locale-btn'));
    expect(useEditorStore.getState().locale).toBe('pt-BR');
    expect(document.documentElement.lang).toBe('pt-BR');
    expect(screen.getByText('Reproduzir')).toBeInTheDocument();
  });

  it('Pacote Completo v3.5.0 Desktop: Selout, Spray + Carimbos, Value Check, Combate FX, Velocidade/Onion Tint, Pivô RotSprite, Ctrl+K, Desafio Retrô, Templates, .ICO/Emotes, SVG/CSS/Código e Auto-Tile 9-Slice', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_v350_Pro',
      width: 16,
      height: 16,
    });

    const red = { r: 220, g: 50, b: 60, a: 255 };
    const blue = { r: 40, g: 130, b: 240, a: 255 };

    // 1. Selout (Contorno Colorido Hue-Shifted)
    act(() => {
      useEditorStore.getState().setPrimaryColor(red);
      useEditorStore.getState().setActiveTool('pencil');
      useEditorStore.getState().paintPixelAt(8, 8);
    });
    expect(useEditorStore.getState().applySelectiveOutlineToActive()).toBe(true);
    const seloutNeighbor = getPixel(getCompositedPixelBuffer(), 7, 8);
    expect(seloutNeighbor.a).toBe(255);
    expect(seloutNeighbor).not.toEqual(red);

    // 2. Spray + Carimbos Prontos
    act(() => {
      useEditorStore.getState().setBrushInkMode('spray');
      useEditorStore.getState().setSprayDensity(60);
      useEditorStore.getState().paintPixelAt(4, 4);
      useEditorStore.getState().selectBuiltinStamp('heart');
    });
    expect(useEditorStore.getState().activeBuiltinStampId).toBe('heart');
    expect(useEditorStore.getState().hasCustomBrush).toBe(true);
    act(() => {
      useEditorStore.getState().paintPixelAt(12, 12);
      useEditorStore.getState().clearCustomBrush();
      useEditorStore.getState().setBrushInkMode('normal');
    });
    expect(useEditorStore.getState().activeBuiltinStampId).toBeNull();

    // 3. Value Check (Escala de Cinza não-destrutiva)
    act(() => {
      useEditorStore.getState().toggleValueCheckMode();
    });
    expect(useEditorStore.getState().valueCheckMode).toBe(true);
    act(() => {
      useEditorStore.getState().toggleValueCheckMode();
    });

    // 4. Combate FX na Timeline (Hit-Flash, Dash, Shake, Smear)
    const fxRes = useEditorStore.getState().applyCombatFxPreset('hit_flash');
    expect(fxRes.ok).toBe(true);
    expect(fxRes.framesAdded).toBeGreaterThanOrEqual(3);
    expect(useEditorStore.getState().frames.length).toBeGreaterThanOrEqual(4);

    // 5. Velocidade da Prévia + Onion Skin Tint Presets
    act(() => {
      useEditorStore.getState().setPlaybackSpeed(0.5);
      useEditorStore.getState().setOnionSkinTintPreset('green_purple');
    });
    expect(useEditorStore.getState().playbackSpeed).toBe(0.5);
    expect(useEditorStore.getState().onionSkinTintPreset).toBe('green_purple');
    expect(useEditorStore.getState().onionSkinConfig.prevTint?.g).toBe(197);

    // 6. Pivô por Camada + RotSprite ao redor do pivô
    const layerId = useEditorStore.getState().activeLayerId;
    act(() => {
      useEditorStore.getState().setLayerPivot(layerId, 8, 12);
    });
    expect(useEditorStore.getState().layers.find((l) => l.id === layerId)?.pivotY).toBe(12);
    expect(useEditorStore.getState().rotateActiveRotSprite(15)).toBe(true);

    // 7. Paleta de Comandos Rápidos (Ctrl+K)
    render(<App />);
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.getByTestId('command-palette-dialog')).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('command-palette-input'), { target: { value: 'Selout' } });
    expect(screen.getByTestId('command-item-fx-selout')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('command-item-fx-selout'));
    expect(screen.queryByTestId('command-palette-dialog')).not.toBeInTheDocument();

    // 8. Modo Desafio Retrô (Game Boy 4 cores)
    act(() => {
      useEditorStore.getState().setRetroConsoleProfile('gameboy');
      useEditorStore.getState().setPrimaryColor(blue);
      useEditorStore.getState().paintPixelAt(1, 1);
    });
    const evalGb = evaluateRetroConsoleLimit(getCompositedPixelBuffer(), 'gameboy');
    expect(evalGb.profile.maxColors).toBe(4);
    expect(evalGb.uniqueColors).toBeGreaterThanOrEqual(1);

    // 9. Templates Prontos de Início Rápido (Tileset Plataforma abre com Tilemap 3×3)
    const tplRes = await useEditorStore.getState().createProjectFromStarterTemplate('platform_tile');
    expect(tplRes.ok).toBe(true);
    expect(useEditorStore.getState().width).toBe(16);
    expect(useEditorStore.getState().tilemapMode).toBe(true);

    // Pinta 2 pixels para testar exportadores
    act(() => {
      useEditorStore.getState().setPrimaryColor(red);
      useEditorStore.getState().paintPixelAt(2, 2);
      useEditorStore.getState().paintPixelAt(3, 2);
    });

    // 10. .ICO Windows Multi-Res & Kit Emotes (28/56/112/512px)
    const icoRes = await useEditorStore.getState().exportWindowsIco();
    expect(icoRes.ok).toBe(true);
    expect(icoRes.icoBytes![2]).toBe(1); // ICO type = 1
    expect(icoRes.icoBytes![4]).toBe(5); // 5 resoluções (16/32/48/64/256)
    const emotesRes = await useEditorStore.getState().exportEmotesKit();
    expect(emotesRes.ok).toBe(true);
    expect(emotesRes.items!.map((i) => i.size)).toEqual([28, 56, 112, 512]);

    // 11. SVG Pixel-Perfect, CSS box-shadow & Código (C / Arduino OLED / MicroPython / PICO-8)
    const svg = useEditorStore.getState().exportSpriteSvg(4);
    expect(svg).toContain('<svg');
    expect(svg).toContain('shape-rendering="crispEdges"');
    const css = useEditorStore.getState().exportSpriteCss(4);
    expect(css).toContain('box-shadow:');
    expect(useEditorStore.getState().exportSpriteCode('c_array')).toContain('const unsigned int');
    expect(useEditorStore.getState().exportSpriteCode('arduino_oled')).toContain('PROGMEM');
    expect(useEditorStore.getState().exportSpriteCode('micropython')).toContain('bytearray');
    expect(useEditorStore.getState().exportSpriteCode('pico8')).toContain('PICO-8');

    // 12. Auto-Tiling Inteligente (9-Slice Wang 4-bit)
    const block3x3 = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const autoTiled = applyAutoTiling9Slice(block3x3, 3, 3, 9);
    expect(autoTiled).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);

    // 13. Biblioteca de Carimbos 16-Bit v3.5.1 / v3.6.0 (12 sprites ricos em 3 categorias, largura uniforme, >=4 cores + preview visual SVG)
    expect(BUILTIN_STAMP_LIBRARY.length).toBe(12);
    for (const preset of BUILTIN_STAMP_LIBRARY) {
      const w = preset.pattern[0]!.length;
      expect(w).toBeGreaterThanOrEqual(13);
      expect(preset.pattern.length).toBeGreaterThanOrEqual(11);
      for (const row of preset.pattern) {
        expect(row.length).toBe(w);
      }
      const rendered = renderBuiltinStampBuffer(preset.id, red, blue, false);
      const uniqueCols = new Set<number>();
      for (let i = 0; i < rendered.data.length; i += 4) {
        if ((rendered.data[i + 3] ?? 0) > 0) {
          uniqueCols.add(
            ((rendered.data[i] ?? 0) << 16) |
              ((rendered.data[i + 1] ?? 0) << 8) |
              (rendered.data[i + 2] ?? 0)
          );
        }
      }
      expect(uniqueCols.size).toBeGreaterThanOrEqual(4);
    }
    const stampGrid = screen.getByTestId('builtin-stamps-grid');
    expect(stampGrid.querySelectorAll('img').length).toBe(4);
    fireEvent.click(screen.getByTestId('toggle-stamp-tint-btn'));
    expect(useEditorStore.getState().builtinStampUseActiveColor).toBe(true);
    fireEvent.click(screen.getByTestId('toggle-stamp-tint-btn'));
    expect(useEditorStore.getState().builtinStampUseActiveColor).toBe(false);
  });

  it('Pacote Completo v3.6.0 Desktop: Live Outline, Color Eraser, Transform/Salvar Carimbo, Shear/Squash, Grades Perspectiva, Clima VFX, Showcase Card, Modo Zen, Harmonia+Misturador, Inspetor Cores e Daltonismo', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_v360_Indie',
      width: 16,
      height: 16,
    });

    const red = { r: 240, g: 50, b: 60, a: 255 };
    const dark = { r: 20, g: 20, b: 35, a: 255 };
    const blue = { r: 50, g: 130, b: 245, a: 255 };

    // 1. Live Outline Brush + Color Eraser
    act(() => {
      useEditorStore.getState().setActiveTool('pencil');
      useEditorStore.getState().setBrushSize(1);
      useEditorStore.getState().setPrimaryColor(red);
      useEditorStore.getState().setSecondaryColor(dark);
      useEditorStore.getState().setBrushInkMode('live_outline');
      useEditorStore.getState().paintPixelAt(8, 8);
    });
    expect(getPixel(getCompositedPixelBuffer(), 8, 8)).toEqual(red);
    expect(getPixel(getCompositedPixelBuffer(), 7, 8)).toEqual(dark);

    act(() => {
      useEditorStore.getState().setBrushInkMode('color_eraser');
      useEditorStore.getState().paintPixelAt(8, 8); // apaga só o vermelho!
      useEditorStore.getState().paintPixelAt(7, 8); // dark permanece intacto!
      useEditorStore.getState().setBrushInkMode('normal');
    });
    expect(getPixel(getCompositedPixelBuffer(), 8, 8).a).toBe(0);
    expect(getPixel(getCompositedPixelBuffer(), 7, 8)).toEqual(dark);

    // 2. Transformar & Salvar Carimbo
    act(() => {
      useEditorStore.getState().selectBuiltinStamp('heart');
    });
    const origW = useEditorStore.getState().customBrushSize!.width;
    const origH = useEditorStore.getState().customBrushSize!.height;
    expect(useEditorStore.getState().transformCustomBrush('rotate90')).toBe(true);
    expect(useEditorStore.getState().customBrushSize).toEqual({ width: origH, height: origW });
    expect(useEditorStore.getState().transformCustomBrush('flipH')).toBe(true);
    expect(useEditorStore.getState().transformCustomBrush('scale2x')).toBe(true);
    const saved = useEditorStore.getState().saveCurrentCustomBrushToLibrary('Meu Coracao');
    expect(saved).not.toBeNull();
    expect(useEditorStore.getState().selectSavedCustomStamp(saved!.id)).toBe(true);
    act(() => {
      useEditorStore.getState().clearCustomBrush();
    });

    // 3. Shear & Squash/Stretch
    act(() => {
      useEditorStore.getState().setPrimaryColor(blue);
      useEditorStore.getState().paintPixelAt(6, 6);
      useEditorStore.getState().paintPixelAt(7, 6);
    });
    expect(useEditorStore.getState().squashStretchActiveRegion(120, 80)).toBe(true);
    expect(useEditorStore.getState().shearActiveRegion(25, 0)).toBe(true);

    // 4. Grades de Composição & Perspectiva + 7. Modo Zen + 10. Simulador de Daltonismo
    act(() => {
      useEditorStore.getState().setTileGridOverlaySize(8);
      useEditorStore.getState().toggleRuleOfThirds();
      useEditorStore.getState().setPerspectiveGuideMode('one_point');
      useEditorStore.getState().toggleZenMode();
      useEditorStore.getState().setColorBlindnessMode('protanopia');
    });
    expect(useEditorStore.getState().tileGridOverlaySize).toBe(8);
    expect(useEditorStore.getState().showRuleOfThirds).toBe(true);
    expect(useEditorStore.getState().perspectiveGuideMode).toBe('one_point');
    expect(useEditorStore.getState().zenMode).toBe(true);
    expect(useEditorStore.getState().colorBlindnessMode).toBe('protanopia');

    const daltonBuf = simulateColorBlindnessBuffer(getCompositedPixelBuffer(), 'protanopia');
    expect(daltonBuf.width).toBe(16);

    act(() => {
      useEditorStore.getState().toggleZenMode();
      useEditorStore.getState().setColorBlindnessMode('none');
    });

    // 5. Clima & Ambiente VFX em Loop Perfeito
    const vfxRes = useEditorStore.getState().generateAmbientVfxLayer('rain');
    expect(vfxRes.ok).toBe(true);
    expect(vfxRes.framesCount).toBeGreaterThanOrEqual(6);

    // 6. Exportador de Ficha Showcase PNG
    const cardRes = await useEditorStore.getState().exportShowcaseCardPng();
    expect(cardRes.ok).toBe(true);
    expect(cardRes.width).toBe(540);
    expect(cardRes.height).toBe(380);
    expect(cardRes.pngBytes!.byteLength).toBeGreaterThan(200);

    // 8. Harmonia Cromática + Misturador
    const harm = useEditorStore.getState().generateHarmonyPalettePreset('triadic');
    expect(harm.colors.length).toBe(8);
    const mixed50 = mixColorsRgb({ r: 200, g: 0, b: 0, a: 255 }, { r: 0, g: 0, b: 200, a: 255 }, 0.5);
    expect(mixed50).toEqual({ r: 100, g: 0, b: 100, a: 255 });

    // 9. Inspetor de Cores Usadas & Mesclar Mais Próxima
    const used = analyzeUsedCanvasColors(getCompositedPixelBuffer());
    expect(used.length).toBeGreaterThanOrEqual(1);
    if (used.length >= 2) {
      const merged = useEditorStore.getState().mergeUsedColorWithNearest(used[used.length - 1]!.rgba);
      expect(merged).toBeGreaterThanOrEqual(1);
    }
  });
});
