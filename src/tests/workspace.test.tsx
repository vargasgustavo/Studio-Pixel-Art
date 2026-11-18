import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../app/App';
import { getPixel } from '../core/raster/pixelBuffer';
import { getActivePixelBuffer, useEditorStore } from '../store/editorStore';

describe('PixelForge Studio — Workspace Desktop & Interações de Interface', () => {
  it('renderiza todos os painéis essenciais da workspace (TopBar, Tools, Canvas, Layers, Palettes, Assistant, Timeline, StatusBar)', () => {
    render(<App />);

    expect(screen.getByTestId('pixelforge-workspace')).toBeInTheDocument();
    expect(screen.getByRole('banner', { name: /barra superior do editor/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/ferramentas de desenho/i)).toBeInTheDocument();
    expect(screen.getByTestId('pixel-canvas')).toBeInTheDocument();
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

    const animateTab = screen.getByRole('tab', { name: /animate/i });
    fireEvent.click(animateTab);
    expect(workspace).toHaveAttribute('data-workspace-mode', 'animate');

    const assistTab = screen.getByRole('tab', { name: /assist/i });
    fireEvent.click(assistTab);
    expect(workspace).toHaveAttribute('data-workspace-mode', 'assist');
  });

  it('responde aos atalhos globais de teclado para ferramentas (E, G, L, B) e inversão de cores (X)', () => {
    render(<App />);

    const primaryBefore = useEditorStore.getState().primaryColor;
    const secondaryBefore = useEditorStore.getState().secondaryColor;

    fireEvent.keyDown(window, { key: 'e' });
    expect(useEditorStore.getState().activeTool).toBe('eraser');

    fireEvent.keyDown(window, { key: 'g' });
    expect(useEditorStore.getState().activeTool).toBe('fill');

    fireEvent.keyDown(window, { key: 'x' });
    expect(useEditorStore.getState().primaryColor).toEqual(secondaryBefore);
    expect(useEditorStore.getState().secondaryColor).toEqual(primaryBefore);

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
});
