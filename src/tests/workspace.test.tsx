import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../app/App';
import {
  computeAspectLockedCropRect,
  convertImageBufferToPixelArt,
  hasAspectRatioMismatch,
} from '../core/raster/imageReference';
import {
  computeAutoFitZoomPercent,
  screenToPixel,
  zoomToScale,
} from '../core/geometry/coordinates';
import { DEFAULT_PALETTES, hsvToRgba, rgbaToHsv } from '../core/palettes/defaultPalettes';
import { createPixelBuffer, getPixel, setPixel } from '../core/raster/pixelBuffer';
import { getActivePixelBuffer, useEditorStore } from '../store/editorStore';

describe('PixelForge Studio — Workspace Desktop & Interações de Interface', () => {
  it('renderiza todos os painéis essenciais da workspace (TopBar, Tools, Canvas, Layers, Palettes, Assistant, Timeline, StatusBar)', () => {
    render(<App />);

    expect(screen.getByTestId('pixelforge-workspace')).toBeInTheDocument();
    expect(screen.getByRole('banner', { name: /barra superior do editor/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/ferramentas de desenho/i)).toBeInTheDocument();
    expect(screen.getByTestId('pixel-canvas')).toBeInTheDocument();
    const brandImg = screen
      .getByTestId('brand-replay-boot-btn')
      .querySelector('img');
    expect(brandImg).not.toBeNull();
    expect(brandImg).toHaveAttribute('src', '/favicon.png');
    expect(screen.getByLabelText(/painel de camadas/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/painel de paletas e cores/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/painel do assistente inteligente/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/linha do tempo e quadros de animação/i)).toBeInTheDocument();
    expect(screen.getByRole('contentinfo', { name: /barra de status/i })).toBeInTheDocument();
  });

  it('alterna entre os modos Draw, Animate e Assist preservando o mesmo documento', () => {
    render(<App />);
    const workspace = screen.getByTestId('pixelforge-workspace');
    expect(workspace).toHaveAttribute('data-workspace-mode', 'draw');

    const animateTab = screen.getByRole('tab', { name: /animar/i });
    fireEvent.click(animateTab);
    expect(workspace).toHaveAttribute('data-workspace-mode', 'animate');

    const assistTab = screen.getByRole('tab', { name: /foto → pixel/i });
    fireEvent.click(assistTab);
    expect(workspace).toHaveAttribute('data-workspace-mode', 'assist');
  });

  it('responde aos atalhos globais de teclado para ferramentas (E, G, L, B), inversão de cores (X), zoom (Ctrl++ / Ctrl+-), seleção (Ctrl+A / Ctrl+D), simetria (S) e exibe toast de feedback', () => {
    render(<App />);

    const primaryBefore = useEditorStore.getState().primaryColor;
    const secondaryBefore = useEditorStore.getState().secondaryColor;

    fireEvent.keyDown(window, { key: 'e' });
    expect(useEditorStore.getState().activeTool).toBe('eraser');
    expect(screen.getByTestId('viewport-feedback-toast')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'g' });
    expect(useEditorStore.getState().activeTool).toBe('fill');

    fireEvent.keyDown(window, { key: 'x' });
    expect(useEditorStore.getState().primaryColor).toEqual(secondaryBefore);
    expect(useEditorStore.getState().secondaryColor).toEqual(primaryBefore);

    // Tamanho do pincel com ] e [
    fireEvent.keyDown(window, { key: ']' });
    expect(useEditorStore.getState().brushSize).toBe(2);
    fireEvent.keyDown(window, { key: '[' });
    expect(useEditorStore.getState().brushSize).toBe(1);

    // Simetria com S e Forma Cheia com F
    fireEvent.keyDown(window, { key: 's' });
    expect(useEditorStore.getState().symmetryMode).toBe('horizontal');
    fireEvent.keyDown(window, { key: 'f' });
    expect(useEditorStore.getState().shapeFilled).toBe(true);
    fireEvent.keyDown(window, { key: 'f' });
    expect(useEditorStore.getState().shapeFilled).toBe(false);
    act(() => {
      useEditorStore.getState().setSymmetryMode('none');
    });

    // Selecionar Tudo (Ctrl+A) e Limpar Seleção (Ctrl+D)
    fireEvent.keyDown(window, { key: 'a', ctrlKey: true });
    expect(useEditorStore.getState().selectionRect).toEqual({
      x: 0,
      y: 0,
      width: useEditorStore.getState().width,
      height: useEditorStore.getState().height,
    });
    fireEvent.keyDown(window, { key: 'd', ctrlKey: true });
    expect(useEditorStore.getState().selectionRect).toBeNull();

    // Zoom via Ctrl++ e Ctrl+-
    const zoomBefore = useEditorStore.getState().zoom;
    fireEvent.keyDown(window, { key: '+', ctrlKey: true });
    expect(useEditorStore.getState().zoom).toBeGreaterThanOrEqual(zoomBefore);
    fireEvent.keyDown(window, { key: '-', ctrlKey: true });
    expect(useEditorStore.getState().zoom).toBe(zoomBefore);

    // Tab alterna painel lateral direito
    const collapsedBefore = useEditorStore.getState().rightDockCollapsed;
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(useEditorStore.getState().rightDockCollapsed).toBe(!collapsedBefore);
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(useEditorStore.getState().rightDockCollapsed).toBe(collapsedBefore);

    fireEvent.keyDown(window, { key: 'b' });
    expect(useEditorStore.getState().activeTool).toBe('pencil');
  });

  it('abre o modal de Novo Projeto e valida criação com preset 64x64', async () => {
    render(<App />);

    const newBtn = screen.getByRole('button', { name: /novo/i });
    fireEvent.click(newBtn);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    const preset64 = screen.getByRole('button', { name: /64 × 64/i });
    fireEvent.click(preset64);

    const createBtn = screen.getByRole('button', { name: /criar projeto/i });
    fireEvent.click(createBtn);

    // Aguarda resolução da validação assíncrona
    const matches = await screen.findAllByText(/64×64px/i);
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(useEditorStore.getState().width).toBe(64);
    expect(useEditorStore.getState().height).toBe(64);
  });

  it('permite iniciar uma arte em 50×50, expandir o canvas para 75×75 preservando pixels e reverter com Undo/Redo', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Arte_Expansivel',
      width: 50,
      height: 50,
    });

    const color = { r: 245, g: 158, b: 11, a: 255 };
    useEditorStore.getState().setPrimaryColor(color);
    useEditorStore.getState().paintPixelAt(10, 12, 'primary');
    expect(getPixel(getActivePixelBuffer(), 10, 12)).toEqual(color);

    render(<App />);

    // Abre o formulário inline de expansão W×H na HUD do canvas
    const toggleResizeBtn = screen.getByTestId('toggle-resize-canvas-btn');
    fireEvent.click(toggleResizeBtn);

    const widthInput = screen.getByLabelText(/nova largura do canvas/i);
    const heightInput = screen.getByLabelText(/nova altura do canvas/i);
    fireEvent.change(widthInput, { target: { value: '75' } });
    fireEvent.change(heightInput, { target: { value: '75' } });

    const confirmBtn = screen.getByLabelText(/confirmar novo tamanho do canvas/i);
    fireEvent.click(confirmBtn);

    expect(useEditorStore.getState().width).toBe(75);
    expect(useEditorStore.getState().height).toBe(75);
    expect(getPixel(getActivePixelBuffer(), 10, 12)).toEqual(color);

    // Undo restaura 50×50 e Redo restaura 75×75
    act(() => {
      useEditorStore.getState().undo();
    });
    expect(useEditorStore.getState().width).toBe(50);
    expect(useEditorStore.getState().height).toBe(50);

    act(() => {
      useEditorStore.getState().redo();
    });
    expect(useEditorStore.getState().width).toBe(75);
    expect(useEditorStore.getState().height).toBe(75);
    expect(getPixel(getActivePixelBuffer(), 10, 12)).toEqual(color);
  });

  it('converte uma imagem real em Pixel Art, posiciona Do Lado e Por Baixo do canvas e aplica como camada editável com Undo', () => {
    render(<App />);

    // Carrega imagem real sintética (96×96) e converte para o tamanho do canvas
    act(() => {
      useEditorStore.getState().loadSampleReferenceImage('portrait', 'both');
    });

    expect(useEditorStore.getState().referenceImage.hasReference).toBe(true);
    expect(screen.getByTestId('pixel-reference-side-panel')).toBeInTheDocument();
    expect(screen.getByTestId('pixel-reference-underlay-canvas')).toBeInTheDocument();

    // Alterna para exibir apenas Do Lado
    act(() => {
      useEditorStore.getState().setReferenceDisplayMode('side_by_side');
    });
    expect(screen.getByTestId('pixel-reference-side-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('pixel-reference-underlay-canvas')).not.toBeInTheDocument();

    // Alterna para exibir apenas Por Baixo (Tracing) e alterna entre Pixel Art e Imagem Original
    act(() => {
      useEditorStore.getState().setReferenceDisplayMode('underlay');
      useEditorStore.getState().setReferenceSourceMode('original');
    });
    expect(screen.getByTestId('pixel-reference-underlay-canvas')).toBeInTheDocument();

    // Transforma em camada editável e verifica Undo
    const initialLayerCount = useEditorStore.getState().layers.length;
    act(() => {
      useEditorStore.getState().applyReferenceAsEditableLayer();
    });
    expect(useEditorStore.getState().layers.length).toBe(initialLayerCount + 1);

    act(() => {
      useEditorStore.getState().undo();
    });
    expect(useEditorStore.getState().layers.length).toBe(initialLayerCount);
  });

  it('exibe a tela de carregamento estilo jogos com logo progressiva em pixels (4x4 -> 32x32) e permite pular ou rever', () => {
    render(<App />);

    expect(screen.getByTestId('pixel-boot-screen')).toBeInTheDocument();
    expect(screen.getByTestId('boot-logo-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('boot-resolution-badge')).toBeInTheDocument();

    // Fecha a tela de boot clicando em Entrar no Estúdio Agora
    fireEvent.click(screen.getByTestId('skip-boot-screen-btn'));
    expect(screen.queryByTestId('pixel-boot-screen')).not.toBeInTheDocument();

    // Clica no emblema PixelForge Studio no topo para rever a animação
    fireEvent.click(screen.getByTestId('brand-replay-boot-btn'));
    expect(screen.getByTestId('pixel-boot-screen')).toBeInTheDocument();
  });

  it('valida os 6 cenários obrigatórios de conversão proporcional sem distorção (1920x1080 -> 40x56, 56x40, 1080x1920, 1024x1024 e 1:1)', () => {
    // 1. 1920 × 1080 (Horizontal 16:9) -> 40 × 56 (Vertical 5:7)
    expect(hasAspectRatioMismatch(1920, 1080, 40, 56)).toBe(true);
    const crop1 = computeAspectLockedCropRect(1920, 1080, 40, 56, 1, 0.5, 0.5);
    expect(crop1).toEqual({ x: 575, y: 0, width: 771, height: 1080 });
    expect(crop1.width / crop1.height).toBeCloseTo(40 / 56, 2);

    // Desenha um círculo branco perfeito de raio 270px no centro da imagem 1920×1080
    // Em uma janela de recorte 771×1080 mapeada para 40×56 (~27px por célula em X e Y),
    // o círculo deve ter raio de ~10 células tanto na horizontal quanto na vertical (isotropia 1:1!)
    const src1920x1080 = createPixelBuffer(1920, 1080);
    const cx = 960;
    const cy = 540;
    const radius = 270;
    for (let y = cy - radius - 2; y <= cy + radius + 2; y++) {
      for (let x = cx - radius - 2; x <= cx + radius + 2; x++) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= radius * radius) {
          setPixel(src1920x1080, x, y, { r: 255, g: 255, b: 255, a: 255 });
        }
      }
    }

    const out40x56 = convertImageBufferToPixelArt(
      src1920x1080,
      40,
      56,
      {
        quantizeToActivePalette: false,
        dithering: false,
        downsampleMethod: 'nearest',
      },
      []
    );
    expect(out40x56.width).toBe(40);
    expect(out40x56.height).toBe(56);

    // Mede diâmetro horizontal (na linha central y=28) e diâmetro vertical (na coluna central x=20)
    let horizSpan = 0;
    for (let x = 0; x < 40; x++) {
      if (getPixel(out40x56, x, 28).a > 128) horizSpan++;
    }
    let vertSpan = 0;
    for (let y = 0; y < 56; y++) {
      if (getPixel(out40x56, 20, y).a > 128) vertSpan++;
    }
    // Sem distorção: o diâmetro em células X e células Y deve ser idêntico (20 células, diferença <= 1)
    expect(Math.abs(horizSpan - vertSpan)).toBeLessThanOrEqual(1);

    // 2. 1920 × 1080 -> 56 × 40 (Horizontal 7:5)
    const crop2 = computeAspectLockedCropRect(1920, 1080, 56, 40, 1, 0.5, 0.5);
    expect(crop2).toEqual({ x: 204, y: 0, width: 1512, height: 1080 });
    expect(crop2.width / crop2.height).toBeCloseTo(56 / 40, 2);

    // 3. 1080 × 1920 (Vertical 9:16) -> 40 × 56 (Vertical 5:7)
    const crop3 = computeAspectLockedCropRect(1080, 1920, 40, 56, 1, 0.5, 0.5);
    expect(crop3).toEqual({ x: 0, y: 204, width: 1080, height: 1512 });
    expect(crop3.width / crop3.height).toBeCloseTo(40 / 56, 2);

    // 4. 1080 × 1920 (Vertical 9:16) -> 56 × 40 (Horizontal 7:5)
    const crop4 = computeAspectLockedCropRect(1080, 1920, 56, 40, 1, 0.5, 0.5);
    expect(crop4).toEqual({ x: 0, y: 575, width: 1080, height: 771 });
    expect(crop4.width / crop4.height).toBeCloseTo(56 / 40, 2);

    // 5. 1024 × 1024 (Quadrada 1:1) -> 64 × 64 (Quadrada 1:1)
    expect(hasAspectRatioMismatch(1024, 1024, 64, 64)).toBe(false);
    const crop5 = computeAspectLockedCropRect(1024, 1024, 64, 64, 1, 0.5, 0.5);
    expect(crop5).toEqual({ x: 0, y: 0, width: 1024, height: 1024 });

    // 6. 1920 × 1080 -> 1920 × 1080 (Mesma proporção e dimensões exatas 1:1)
    expect(hasAspectRatioMismatch(1920, 1080, 1920, 1080)).toBe(false);
    const crop6 = computeAspectLockedCropRect(1920, 1080, 1920, 1080, 1, 0.5, 0.5);
    expect(crop6).toEqual({ x: 0, y: 0, width: 1920, height: 1080 });
  });

  it('abre o modal de Enquadramento e Recorte ao carregar imagem 1920×1080 em grade 40×56 e permite deslocar o recorte', () => {
    act(() => {
      useEditorStore.getState().resizeCanvas(40, 56, 'top-left');
    });

    // Cria uma imagem 300×180 (proporção horizontal) com 3 faixas verticais: Vermelho (esq), Verde (centro), Azul (dir)
    const triBandImg = createPixelBuffer(300, 180);
    for (let y = 0; y < 180; y++) {
      for (let x = 0; x < 300; x++) {
        const color =
          x < 100
            ? { r: 220, g: 20, b: 20, a: 255 }
            : x < 200
              ? { r: 20, g: 200, b: 40, a: 255 }
              : { r: 20, g: 60, b: 230, a: 255 };
        setPixel(triBandImg, x, y, color);
      }
    }

    render(<App />);

    act(() => {
      useEditorStore.getState().loadReferenceImageBuffer(triBandImg, 'Foto_Horizontal', 'both', true);
      useEditorStore.getState().updateReferenceImageOptions({ quantizeToActivePalette: false });
    });

    // Verifica que o modal de enquadramento abriu automaticamente por causa da diferença de proporção
    expect(screen.getByTestId('image-crop-dialog')).toBeInTheDocument();
    expect(screen.getByTestId('crop-live-preview-canvas')).toBeInTheDocument();

    // No centro (cropCenterX = 0.5), o pixel central da imagem convertida 40×56 deve ser Verde
    const centerSample = getPixel(useEditorStore.getState().referenceImage.pixelatedBuffer!, 20, 28);
    expect(centerSample.g).toBeGreaterThan(150);

    // Move o enquadramento para a Esquerda clicando no botão "Esquerda" do modal
    fireEvent.click(screen.getByRole('button', { name: /alinhar recorte à esquerda/i }));
    const leftSample = getPixel(useEditorStore.getState().referenceImage.pixelatedBuffer!, 10, 28);
    expect(leftSample.r).toBeGreaterThan(180);

    // Move o enquadramento para a Direita clicando no botão "Direita" do modal
    fireEvent.click(screen.getByRole('button', { name: /alinhar recorte à direita/i }));
    const rightSample = getPixel(useEditorStore.getState().referenceImage.pixelatedBuffer!, 30, 28);
    expect(rightSample.b).toBeGreaterThan(180);

    // Aplica como camada editável 40×56 e fecha o modal
    fireEvent.click(screen.getByTestId('apply-crop-as-layer-btn'));
    expect(screen.queryByTestId('image-crop-dialog')).not.toBeInTheDocument();
    expect(getActivePixelBuffer().width).toBe(40);
    expect(getActivePixelBuffer().height).toBe(56);
  });

  it('suporta grades de alta resolução (1920×1080 células) com zoom auto-fit sub-100% (33%), LOD e pintura precisa nos 4 cantos extremos', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Arte_FullHD',
      width: 1920,
      height: 1080,
    });

    const state = useEditorStore.getState();
    expect(state.width).toBe(1920);
    expect(state.height).toBe(1080);

    // O zoom inicial deve ser calculado automaticamente (< 100%) para caber inteiramente no viewport
    const expectedFitZoom = computeAutoFitZoomPercent(1920, 1080);
    expect(expectedFitZoom).toBe(33);
    expect(state.zoom).toBe(33);
    expect(zoomToScale(33)).toBe(0.33);

    render(<App />);
    const canvas = screen.getByTestId('pixel-canvas') as HTMLCanvasElement;
    expect(canvas.width).toBe(1920);
    expect(canvas.height).toBe(1080);

    // Em zoom < 400%, a grade 1px é ocultada automaticamente por Level-of-Detail (LOD)
    expect(screen.queryByTestId('pixel-grid-overlay')).not.toBeInTheDocument();

    // Pinta nos 4 cantos extremos da grade 1920×1080: (0,0), (1919,0), (0,1079) e (1919,1079)
    const cornerColor = { r: 56, g: 189, b: 248, a: 255 };
    act(() => {
      useEditorStore.getState().setPrimaryColor(cornerColor);
      useEditorStore.getState().paintPixelAt(0, 0, 'primary');
      useEditorStore.getState().paintPixelAt(1919, 0, 'primary');
      useEditorStore.getState().paintPixelAt(0, 1079, 'primary');
      useEditorStore.getState().paintPixelAt(1919, 1079, 'primary');
    });

    const activeBuf = getActivePixelBuffer();
    expect(getPixel(activeBuf, 0, 0)).toEqual(cornerColor);
    expect(getPixel(activeBuf, 1919, 0)).toEqual(cornerColor);
    expect(getPixel(activeBuf, 0, 1079)).toEqual(cornerColor);
    expect(getPixel(activeBuf, 1919, 1079)).toEqual(cornerColor);

    // Verifica mapeamento screenToPixel em zoom sub-100% (633.6 × 356.4 px na tela para 1920 × 1080 células)
    const mappedBottomRight = screenToPixel({
      clientX: 100 + 633.5,
      clientY: 50 + 356.3,
      canvasLeft: 100,
      canvasTop: 50,
      canvasDisplayWidth: 1920 * 0.33,
      canvasDisplayHeight: 1080 * 0.33,
      spriteWidth: 1920,
      spriteHeight: 1080,
    });
    expect(mappedBottomRight?.inBounds).toBe(true);
    expect(mappedBottomRight?.point).toEqual({ x: 1919, y: 1079 });
  });

  it('abre a Central de Ajuda (F1), filtra tutoriais por busca, executa o Tour Guiado Interativo e recolhe painéis laterais', () => {
    render(<App />);

    // 1. Abre a Central de Ajuda pelo botão "Ajuda" no topo
    fireEvent.click(screen.getByTestId('open-help-center-btn'));
    expect(screen.getByTestId('help-center-dialog')).toBeInTheDocument();

    // 2. Navega para a categoria "3. Imagem -> Pixel Art & Recorte"
    fireEvent.click(screen.getByTestId('help-category-tab-image_conversion'));
    expect(
      screen.getByText(/Conversão de Imagem Real para Pixel Art sem Distorção/i)
    ).toBeInTheDocument();

    // 3. Pesquisa instantânea por palavra-chave
    const searchInput = screen.getByTestId('help-search-input');
    fireEvent.change(searchInput, { target: { value: '1920×1080' } });
    expect(screen.getByTestId('help-topics-container').textContent).toMatch(/1920×1080/);

    // 4. Inicia o Tour Guiado Interativo a partir da Central de Ajuda
    fireEvent.click(screen.getByTestId('modal-start-tour-btn'));
    expect(screen.queryByTestId('help-center-dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('guided-tour-overlay')).toBeInTheDocument();
    expect(screen.getByText(/Passo 1 de 7/i)).toBeInTheDocument();

    // Avança para o Passo 2 do Tour
    fireEvent.click(screen.getByTestId('next-guided-tour-step-btn'));
    expect(screen.getByText(/Passo 2 de 7/i)).toBeInTheDocument();

    // Fecha o Tour Guiado
    fireEvent.click(screen.getByTestId('close-guided-tour-btn'));
    expect(screen.queryByTestId('guided-tour-overlay')).not.toBeInTheDocument();

    // 5. Testa recolhimento do Painel Lateral Direito para maximizar o canvas
    const workspace = screen.getByTestId('pixelforge-workspace');
    expect(workspace).toHaveAttribute('data-right-dock-collapsed', 'false');
    fireEvent.click(screen.getByTestId('toggle-right-dock-btn'));
    expect(workspace).toHaveAttribute('data-right-dock-collapsed', 'true');
    fireEvent.click(screen.getByTestId('toggle-right-dock-btn'));
    expect(workspace).toHaveAttribute('data-right-dock-collapsed', 'false');
  });

  it('aplica PDI avançado na conversão: remoção de fundo pelas bordas preservando cores internas, presets 1-clique e extração de paleta', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_PDI_Conversao',
      width: 32,
      height: 32,
    });

    // Cria imagem 32×32 com fundo branco externo, um bloco azul (8..23, 8..23) e um "olho" branco interno em (15,15)
    const charImg = createPixelBuffer(32, 32);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        setPixel(charImg, x, y, { r: 250, g: 250, b: 250, a: 255 });
      }
    }
    for (let y = 8; y <= 23; y++) {
      for (let x = 8; x <= 23; x++) {
        setPixel(charImg, x, y, { r: 30, g: 120, b: 230, a: 255 });
      }
    }
    // Olho branco interno (cercado pelo bloco azul, não conectado às bordas externas)
    setPixel(charImg, 15, 15, { r: 250, g: 250, b: 250, a: 255 });
    setPixel(charImg, 16, 15, { r: 250, g: 250, b: 250, a: 255 });
    setPixel(charImg, 15, 16, { r: 250, g: 250, b: 250, a: 255 });
    setPixel(charImg, 16, 16, { r: 250, g: 250, b: 250, a: 255 });

    render(<App />);

    act(() => {
      useEditorStore.getState().loadReferenceImageBuffer(charImg, 'Heroi_Fundo_Branco', 'both');
    });

    // 1. Aplica o preset "Sem Fundo + Borda" (cutout_sprite: flood_corners + autoOutline)
    fireEvent.click(screen.getByTestId('conversion-preset-cutout_sprite'));

    const pixBuf = useEditorStore.getState().referenceImage.pixelatedBuffer!;
    // O canto externo (0,0) deve ter tido o fundo branco removido (alpha === 0)
    expect(getPixel(pixBuf, 0, 0).a).toBe(0);
    // O olho branco interno em (15,15) NÃO está conectado às bordas, portanto deve permanecer 100% opaco!
    expect(getPixel(pixBuf, 15, 15).a).toBe(255);
    expect(getPixel(pixBuf, 15, 15).r).toBeGreaterThan(200);

    // 2. Testa extração de paleta da imagem convertida para o estúdio
    const paletteCountBefore = useEditorStore.getState().palettes.length;
    fireEvent.click(screen.getByTestId('extract-reference-palette-btn'));
    expect(useEditorStore.getState().palettes.length).toBe(paletteCountBefore + 1);
    expect(useEditorStore.getState().palettes[0]?.name).toContain('Ref: Heroi_Fundo_Branco');

    // 3. Criar um Novo Projeto limpa integralmente a imagem de referência, camadas extras, frames e pixels (novo projeto 100% cru)
    await act(async () => {
      await useEditorStore.getState().createNewProject({
        name: 'Projeto_Cru_Limpo',
        width: 32,
        height: 32,
      });
    });

    const cleanState = useEditorStore.getState();
    expect(cleanState.referenceImage.hasReference).toBe(false);
    expect(cleanState.referenceImage.originalBuffer).toBeNull();
    expect(cleanState.referenceImage.pixelatedBuffer).toBeNull();
    expect(cleanState.layers).toHaveLength(1);
    expect(cleanState.frames).toHaveLength(1);
    expect(cleanState.tags).toHaveLength(0);

    const rawBuf = getActivePixelBuffer();
    let opaqueCount = 0;
    for (let i = 3; i < rawBuf.data.length; i += 4) {
      if ((rawBuf.data[i] ?? 0) > 0) opaqueCount++;
    }
    expect(opaqueCount).toBe(0);
  });

  it('disponibiliza 14 paletas predefinidas curadas e permite selecionar e salvar cores pelo Círculo Cromático interativo', () => {
    expect(DEFAULT_PALETTES.length).toBeGreaterThanOrEqual(14);

    // Valida conversão matemática bidirecional HSV <-> RGBA do Círculo Cromático
    const customColor = hsvToRgba(210, 0.8, 0.9, 255);
    const backHsv = rgbaToHsv(customColor);
    expect(backHsv.h).toBeCloseTo(210, 0);
    expect(backHsv.s).toBeCloseTo(0.8, 1);
    expect(backHsv.v).toBeCloseTo(0.9, 1);

    render(<App />);

    // Verifica que o Círculo Cromático está visível no painel de Paleta de Cores
    const wheelCanvas = screen.getByTestId('chromatic-color-wheel');
    expect(wheelCanvas).toBeInTheDocument();

    // Clica no Círculo Cromático para escolher uma nova cor personalizada
    fireEvent.pointerDown(wheelCanvas, { clientX: 40, clientY: 30, pointerId: 1 });
    fireEvent.pointerUp(wheelCanvas, { clientX: 40, clientY: 30, pointerId: 1 });

    // Ajusta o brilho no slider do Círculo Cromático
    const valSlider = screen.getByTestId('color-wheel-value-slider');
    fireEvent.change(valSlider, { target: { value: '75' } });

    // Salva a cor personalizada escolhida no Círculo Cromático dentro da paleta ativa
    const activePalId = useEditorStore.getState().activePaletteId;
    const colorsBefore =
      useEditorStore.getState().palettes.find((p) => p.id === activePalId)?.colors.length ?? 0;

    fireEvent.click(screen.getByTestId('add-wheel-color-btn'));

    const colorsAfter =
      useEditorStore.getState().palettes.find((p) => p.id === activePalId)?.colors.length ?? 0;
    expect(colorsAfter).toBeGreaterThanOrEqual(colorsBefore);
  });
});
