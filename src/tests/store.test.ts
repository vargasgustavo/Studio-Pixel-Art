import { beforeEach, describe, expect, it } from 'vitest';
import { getActiveCelBuffer, useEditorStore } from '../store/editorStore';

describe('EditorStore — Estado Global da Workspace, Camadas, Frames e Pintura', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Projeto_Teste',
      width: 16,
      height: 16,
    });
  });

  it('inicializa projeto com dimensões, camada ativa e frame ativo corretos', () => {
    const state = useEditorStore.getState();
    expect(state.projectName).toBe('Projeto_Teste');
    expect(state.width).toBe(16);
    expect(state.height).toBe(16);
    expect(state.layers).toHaveLength(1);
    expect(state.frames).toHaveLength(1);
    expect(getActiveCelBuffer().length).toBe(16 * 16 * 4);
  });

  it('pinta pixel na camada ativa, marca isDirty e permite captura via conta-gotas', () => {
    const store = useEditorStore.getState();
    store.setPrimaryColor({ r: 20, g: 180, b: 240, a: 255 });
    store.setActiveTool('pencil');
    store.paintPixelAt(5, 6, 'primary');

    const buf = getActiveCelBuffer();
    const idx = (6 * 16 + 5) * 4;
    expect(buf[idx]).toBe(20);
    expect(buf[idx + 1]).toBe(180);
    expect(buf[idx + 2]).toBe(240);
    expect(buf[idx + 3]).toBe(255);
    expect(useEditorStore.getState().isDirty).toBe(true);

    // Altera cor primária e usa o conta-gotas para recuperar a cor do pixel (5,6)
    useEditorStore.getState().setPrimaryColor({ r: 0, g: 0, b: 0, a: 255 });
    useEditorStore.getState().setActiveTool('eyedropper');
    useEditorStore.getState().paintPixelAt(5, 6, 'primary');
    expect(useEditorStore.getState().primaryColor).toEqual({
      r: 20,
      g: 180,
      b: 240,
      a: 255,
    });
  });

  it('impede pintura quando a camada ativa está bloqueada (RF-048)', () => {
    const state = useEditorStore.getState();
    const layerId = state.activeLayerId;
    state.toggleLayerLock(layerId);
    state.setActiveTool('pencil');
    state.setPrimaryColor({ r: 255, g: 0, b: 0, a: 255 });
    state.paintPixelAt(2, 2, 'primary');

    const buf = getActiveCelBuffer();
    const idx = (2 * 16 + 2) * 4;
    expect(buf[idx + 3]).toBe(0);
  });

  it('gerencia ciclo de vida de camadas e impede remoção da última camada', () => {
    const store = useEditorStore.getState();
    const initialLayerId = store.activeLayerId;

    // Tentar remover a única camada não deve esvaziar a lista
    store.removeLayer(initialLayerId);
    expect(useEditorStore.getState().layers).toHaveLength(1);

    // Adicionar e duplicar camada
    store.addLayer('Armadura');
    expect(useEditorStore.getState().layers).toHaveLength(2);

    const activeId = useEditorStore.getState().activeLayerId;
    useEditorStore.getState().duplicateLayer(activeId);
    expect(useEditorStore.getState().layers).toHaveLength(3);
  });

  it('gerencia criação, duplicação, navegação e duração de frames (RF-064..RF-068)', () => {
    const store = useEditorStore.getState();
    store.addFrame();
    expect(useEditorStore.getState().frames).toHaveLength(2);

    const secondFrameId = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setFrameDuration(secondFrameId, 240);
    expect(
      useEditorStore.getState().frames.find((f) => f.id === secondFrameId)?.durationMs
    ).toBe(240);

    useEditorStore.getState().stepFrame('next');
    expect(useEditorStore.getState().activeFrameId).toBe(
      useEditorStore.getState().frames[0]?.id
    );
  });
});
