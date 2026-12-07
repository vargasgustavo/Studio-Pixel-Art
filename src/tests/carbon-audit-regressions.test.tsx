import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../app/App';
import globalCss from '../styles/global.css?raw';
import { zoomToScale, pixelToScreenRect } from '../core/geometry/coordinates';
import { getPixel } from '../core/raster/pixelBuffer';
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
});
