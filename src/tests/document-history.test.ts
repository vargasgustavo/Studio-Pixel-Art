import { beforeEach, describe, expect, it } from 'vitest';
import {
  compositeFrameLayers,
  createSpriteDocument,
  getOrCreateCel,
} from '../core/document/spriteDocument';
import { getPixel, setPixel } from '../core/raster/pixelBuffer';
import {
  getActivePixelBuffer,
  getCompositedPixelBuffer,
  getCurrentDocument,
  useEditorStore,
} from '../store/editorStore';

const RED = { r: 255, g: 0, b: 0, a: 255 };
const BLUE = { r: 0, g: 0, b: 255, a: 255 };
const GREEN = { r: 0, g: 255, b: 0, a: 255 };
const TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };

describe('FASE 3 — SpriteDocument, Isolamento de Cels e Composição Multi-Camadas', () => {
  it('mantém buffers de pixels independentes por (layerId, frameId)', () => {
    const doc = createSpriteDocument({
      name: 'Doc_Isolamento',
      width: 8,
      height: 8,
      paletteId: 'pf-forge-16',
      initialLayers: [
        {
          id: 'l-top',
          name: 'Topo',
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'normal',
        },
        {
          id: 'l-bottom',
          name: 'Base',
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'normal',
        },
      ],
      initialFrames: [
        { id: 'f-1', index: 0, durationMs: 100 },
        { id: 'f-2', index: 1, durationMs: 100 },
      ],
    });

    const celTopF1 = getOrCreateCel(doc, 'l-top', 'f-1');
    const celBotF1 = getOrCreateCel(doc, 'l-bottom', 'f-1');
    const celTopF2 = getOrCreateCel(doc, 'l-top', 'f-2');

    setPixel(celTopF1.buffer, 2, 2, RED);
    setPixel(celBotF1.buffer, 4, 4, BLUE);

    expect(getPixel(celTopF1.buffer, 2, 2)).toEqual(RED);
    expect(getPixel(celBotF1.buffer, 2, 2)).toEqual(TRANSPARENT);
    expect(getPixel(celTopF2.buffer, 2, 2)).toEqual(TRANSPARENT);
  });

  it('compõe camadas respeitando ordem de empilhamento, visibilidade e opacidade Porter-Duff', () => {
    const doc = createSpriteDocument({
      name: 'Doc_Composicao',
      width: 8,
      height: 8,
      paletteId: 'pf-forge-16',
      initialLayers: [
        {
          id: 'l-top',
          name: 'Topo',
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'normal',
        },
        {
          id: 'l-bottom',
          name: 'Base',
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'normal',
        },
      ],
      initialFrames: [{ id: 'f-1', index: 0, durationMs: 100 }],
    });

    // Ambas as camadas têm um pixel em (3,3): Base = AZUL, Topo = VERMELHO
    setPixel(getOrCreateCel(doc, 'l-bottom', 'f-1').buffer, 3, 3, BLUE);
    setPixel(getOrCreateCel(doc, 'l-top', 'f-1').buffer, 3, 3, RED);

    // 1. Com opacidade 100% e ambas visíveis, o Topo (VERMELHO) sobrepõe a Base (AZUL)
    const comp1 = compositeFrameLayers(doc, 'f-1');
    expect(getPixel(comp1, 3, 3)).toEqual(RED);

    // 2. Ocultando a camada do Topo, a Base (AZUL) torna-se visível
    doc.layers[0]!.visible = false;
    const comp2 = compositeFrameLayers(doc, 'f-1');
    expect(getPixel(comp2, 3, 3)).toEqual(BLUE);

    // 3. Reexibindo o Topo com 50% de opacidade sobre a Base 100% opaca:
    // R = round(255 * 0.5 + 0 * 0.5) = 128, B = round(0 * 0.5 + 255 * 0.5) = 128, A = 255
    doc.layers[0]!.visible = true;
    doc.layers[0]!.opacity = 50;
    const comp3 = compositeFrameLayers(doc, 'f-1');
    const blended = getPixel(comp3, 3, 3);
    expect(blended.r).toBeGreaterThanOrEqual(127);
    expect(blended.r).toBeLessThanOrEqual(128);
    expect(blended.b).toBeGreaterThanOrEqual(127);
    expect(blended.b).toBeLessThanOrEqual(128);
    expect(blended.a).toBe(255);
  });
});

describe('FASE 3 — CommandHistory (Undo/Redo para Desenho e Estrutura)', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Projeto_Historico',
      width: 16,
      height: 16,
    });
  });

  it('agrupa um stroke contínuo de múltiplos movimentos em uma única operação de Undo/Redo', () => {
    const store = useEditorStore.getState();
    store.setActiveTool('pencil');
    store.setPrimaryColor(RED);

    // Simula pointerdown -> vários pointermoves -> pointerup
    store.beginToolInteraction(1, 1, 'primary');
    store.updateToolInteraction(3, 1);
    store.updateToolInteraction(6, 1);
    store.commitToolInteraction(6, 1);

    expect(useEditorStore.getState().historyStats.undoCount).toBe(1);
    expect(getPixel(getActivePixelBuffer(), 4, 1)).toEqual(RED);

    // Executa Undo: toda a linha de (1,1) a (6,1) deve desaparecer em 1 único passo
    const undone = useEditorStore.getState().undo();
    expect(undone).toBe(true);
    expect(useEditorStore.getState().historyStats.undoCount).toBe(0);
    expect(useEditorStore.getState().historyStats.redoCount).toBe(1);
    expect(getPixel(getActivePixelBuffer(), 1, 1)).toEqual(TRANSPARENT);
    expect(getPixel(getActivePixelBuffer(), 4, 1)).toEqual(TRANSPARENT);
    expect(getPixel(getActivePixelBuffer(), 6, 1)).toEqual(TRANSPARENT);

    // Executa Redo: toda a linha retorna bit-a-bit
    const redone = useEditorStore.getState().redo();
    expect(redone).toBe(true);
    expect(getPixel(getActivePixelBuffer(), 4, 1)).toEqual(RED);
    expect(useEditorStore.getState().historyStats.undoCount).toBe(1);
    expect(useEditorStore.getState().historyStats.redoCount).toBe(0);
  });

  it('limpa a pilha de Redo quando uma nova edição é realizada após um Undo', () => {
    const store = useEditorStore.getState();
    store.setActiveTool('pencil');
    store.setPrimaryColor(RED);
    store.paintPixelAt(2, 2, 'primary');
    store.setPrimaryColor(BLUE);
    store.paintPixelAt(5, 5, 'primary');

    expect(useEditorStore.getState().historyStats.undoCount).toBe(2);

    // Desfaz a segunda pintura
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().historyStats.redoCount).toBe(1);

    // Faz uma nova pintura em (8,8): a pilha de redo deve ser zerada
    useEditorStore.getState().setPrimaryColor(GREEN);
    useEditorStore.getState().paintPixelAt(8, 8, 'primary');
    expect(useEditorStore.getState().historyStats.redoCount).toBe(0);
    expect(useEditorStore.getState().historyStats.canRedo).toBe(false);
  });

  it('desfaz e refaz operações estruturais de camada (incluindo restaurar pixels de camada excluída)', () => {
    const store = useEditorStore.getState();
    const baseLayerId = store.activeLayerId;

    // Pinta AZUL em (3,3) na Camada 1
    store.setActiveTool('pencil');
    store.setPrimaryColor(BLUE);
    store.paintPixelAt(3, 3, 'primary');

    // Cria Camada 2 (fica no topo) e pinta VERMELHO em (3,3)
    useEditorStore.getState().addLayer('Camada Topo');
    const topLayerId = useEditorStore.getState().activeLayerId;
    expect(topLayerId).not.toBe(baseLayerId);

    useEditorStore.getState().setPrimaryColor(RED);
    useEditorStore.getState().paintPixelAt(3, 3, 'primary');

    // Composição mostra VERMELHO
    expect(getPixel(getCompositedPixelBuffer(), 3, 3)).toEqual(RED);

    // Exclui a Camada Topo -> Composição passa a mostrar AZUL da Camada 1
    useEditorStore.getState().removeLayer(topLayerId);
    expect(useEditorStore.getState().layers).toHaveLength(1);
    expect(getPixel(getCompositedPixelBuffer(), 3, 3)).toEqual(BLUE);

    // Faz Undo da exclusão da camada -> Camada Topo e seu pixel VERMELHO são restaurados!
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().layers).toHaveLength(2);
    expect(getPixel(getCompositedPixelBuffer(), 3, 3)).toEqual(RED);
    expect(
      getPixel(
        getOrCreateCel(getCurrentDocument(), topLayerId, useEditorStore.getState().activeFrameId)
          .buffer,
        3,
        3
      )
    ).toEqual(RED);
  });

  it('respeita o limite configurável de passos do histórico (RNF-002)', () => {
    const store = useEditorStore.getState();
    store.setHistoryLimits({ maxEntries: 3 });
    store.setActiveTool('pencil');
    store.setPrimaryColor(RED);

    for (let x = 0; x < 6; x++) {
      useEditorStore.getState().paintPixelAt(x, 0, 'primary');
    }

    expect(useEditorStore.getState().historyStats.undoCount).toBe(3);
    // Restaura limite padrão
    useEditorStore.getState().setHistoryLimits({ maxEntries: 100 });
  });
});
