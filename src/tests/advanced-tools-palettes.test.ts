import { beforeEach, describe, expect, it } from 'vitest';
import {
  detectSimilarColorsInPalette,
  exportPaletteToText,
  parsePaletteFromText,
} from '../core/palettes/paletteFormats';
import { getPixel } from '../core/raster/pixelBuffer';
import {
  getActivePixelBuffer,
  getCompositedPixelBuffer,
  useEditorStore,
} from '../store/editorStore';

const RED = { r: 255, g: 0, b: 0, a: 255 };
const GREEN = { r: 0, g: 255, b: 0, a: 255 };
const BLUE = { r: 0, g: 0, b: 255, a: 255 };
const WHITE = { r: 255, g: 255, b: 255, a: 255 };
const TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };

describe('FASE 6 — Paletas (.gpl, .pal, .hex), Substituição Global e Redução de Cores', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Paletas',
      width: 16,
      height: 16,
    });
  });

  it('exporta e importa paletas nos formatos GIMP (.gpl), JASC-PAL (.pal) e HEX (.hex) (RF-057)', () => {
    const samplePalette = {
      id: 'pal-test',
      name: 'Minha Paleta Retro',
      author: 'Artista',
      license: 'CC0',
      colors: [RED, GREEN, BLUE],
    };

    const gplText = exportPaletteToText(samplePalette, 'gpl');
    const parsedGpl = parsePaletteFromText(gplText);
    expect(parsedGpl.name).toBe('Minha Paleta Retro');
    expect(parsedGpl.colors).toEqual([RED, GREEN, BLUE]);

    const palText = exportPaletteToText(samplePalette, 'pal');
    const parsedPal = parsePaletteFromText(palText, 'JASC Import');
    expect(parsedPal.colors).toEqual([RED, GREEN, BLUE]);

    const hexText = exportPaletteToText(samplePalette, 'hex');
    const importRes = useEditorStore
      .getState()
      .importPaletteFromText(hexText, 'Paleta HEX');
    expect(importRes.ok).toBe(true);
    expect(useEditorStore.getState().activePaletteId).toBe(importRes.paletteId);
  });

  it('detecta cores muito semelhantes (RF-060), substitui cores globalmente (RF-059) e reduz cores com Undo (RF-061)', () => {
    const pairs = detectSimilarColorsInPalette([
      { r: 200, g: 100, b: 50, a: 255 },
      { r: 202, g: 101, b: 51, a: 255 },
      { r: 10, g: 20, b: 240, a: 255 },
    ]);
    expect(pairs).toHaveLength(1);
    expect(pairs[0]?.indexA).toBe(0);
    expect(pairs[0]?.indexB).toBe(1);

    // Pinta RED no Frame 1 e também no Frame 2
    const store = useEditorStore.getState();
    store.setActiveTool('pencil');
    store.setPrimaryColor(RED);
    store.paintPixelAt(2, 2, 'primary');

    useEditorStore.getState().addFrame();
    useEditorStore.getState().paintPixelAt(4, 4, 'primary');

    // Substitui RED por BLUE em todo o documento
    const changedCels = useEditorStore
      .getState()
      .replaceColorGlobal(RED, BLUE, 'document');
    expect(changedCels).toBe(2);
    expect(getPixel(getActivePixelBuffer(), 4, 4)).toEqual(BLUE);

    // Undo reverte a substituição global
    useEditorStore.getState().undo();
    expect(getPixel(getActivePixelBuffer(), 4, 4)).toEqual(RED);

    // Agora desenha 5 cores diferentes no Frame atual e reduz para 2 cores (quantização)
    const fiveColors = [
      { r: 250, g: 10, b: 10, a: 255 },
      { r: 240, g: 20, b: 15, a: 255 },
      { r: 10, g: 250, b: 10, a: 255 },
      { r: 15, g: 240, b: 20, a: 255 },
      { r: 12, g: 245, b: 18, a: 255 },
    ];
    fiveColors.forEach((col, idx) => {
      useEditorStore.getState().setPrimaryColor(col);
      useEditorStore.getState().paintPixelAt(idx, 10, 'primary');
    });

    const reduced = useEditorStore.getState().quantizeActiveCelColors(2);
    expect(reduced.length).toBeLessThanOrEqual(2);

    // Undo restaura as cores originais antes da quantização
    useEditorStore.getState().undo();
    expect(getPixel(getActivePixelBuffer(), 0, 10)).toEqual(fiveColors[0]);
    expect(getPixel(getActivePixelBuffer(), 1, 10)).toEqual(fiveColors[1]);
  });
});

describe('FASE 6 — Seleções, Copiar/Recortar/Colar, Transformações, Simetria, Auto-Outline e Merge Down', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Ferramentas_Avancadas',
      width: 16,
      height: 16,
    });
  });

  it('desenha com simetria em 4 quadrantes (both) e desfaz tudo em um único Undo (RF-036)', () => {
    const store = useEditorStore.getState();
    store.setActiveTool('pencil');
    store.setSymmetryMode('both');
    store.setPrimaryColor(RED);

    // Pinta em (2, 3) num canvas 16x16 -> espelhos em (13, 3), (2, 12) e (13, 12)
    store.paintPixelAt(2, 3, 'primary');

    const buf = getActivePixelBuffer();
    expect(getPixel(buf, 2, 3)).toEqual(RED);
    expect(getPixel(buf, 13, 3)).toEqual(RED);
    expect(getPixel(buf, 2, 12)).toEqual(RED);
    expect(getPixel(buf, 13, 12)).toEqual(RED);

    // Um único Undo remove os 4 pontos simétricos
    useEditorStore.getState().undo();
    expect(getPixel(getActivePixelBuffer(), 2, 3)).toEqual(TRANSPARENT);
    expect(getPixel(getActivePixelBuffer(), 13, 12)).toEqual(TRANSPARENT);
  });

  it('seleciona região retangular, recorta, cola em nova posição e move com Undo/Redo (RF-030, RF-032, RF-033)', () => {
    const store = useEditorStore.getState();
    store.setSymmetryMode('none');
    store.setActiveTool('pencil');
    store.setPrimaryColor(GREEN);
    store.paintPixelAt(2, 2, 'primary');

    // Seleciona a região [1..3, 1..3] usando a ferramenta select_rect
    useEditorStore.getState().setActiveTool('select_rect');
    useEditorStore.getState().beginToolInteraction(1, 1, 'primary');
    useEditorStore.getState().updateToolInteraction(3, 3);
    useEditorStore.getState().commitToolInteraction(3, 3);

    expect(useEditorStore.getState().selectionRect).toEqual({
      x: 1,
      y: 1,
      width: 3,
      height: 3,
    });

    // Recorta a seleção -> (2,2) fica transparente
    expect(useEditorStore.getState().cutSelection()).toBe(true);
    expect(getPixel(getActivePixelBuffer(), 2, 2)).toEqual(TRANSPARENT);

    // Cola a seleção com offset em (8, 8) -> o pixel que estava em (1,1) relativo à seleção (3x3) vai para (9,9)
    expect(useEditorStore.getState().pasteSelection(8, 8)).toBe(true);
    expect(getPixel(getActivePixelBuffer(), 9, 9)).toEqual(GREEN);

    // Move a seleção ativa por (+2, +1) -> o pixel vai para (11, 10)
    useEditorStore.getState().moveActiveTargetBy(2, 1);
    expect(getPixel(getActivePixelBuffer(), 11, 10)).toEqual(GREEN);
    expect(getPixel(getActivePixelBuffer(), 9, 9)).toEqual(TRANSPARENT);
  });

  it('aplica Flip Horizontal/Vertical, Rotação 90°, Auto-Outline e Merge Down com Undo/Redo (RF-034, RF-035, RF-038, RF-051)', () => {
    const store = useEditorStore.getState();
    store.setSymmetryMode('none');
    store.setActiveTool('pencil');
    store.setPrimaryColor(BLUE);
    store.paintPixelAt(1, 2, 'primary');

    // Flip Horizontal num canvas 16x16: x=1 vai para x=14
    useEditorStore.getState().flipActiveTarget('horizontal');
    expect(getPixel(getActivePixelBuffer(), 14, 2)).toEqual(BLUE);
    expect(getPixel(getActivePixelBuffer(), 1, 2)).toEqual(TRANSPARENT);

    // Rotação 90° Horária (cw) num canvas 16x16: (rx=14, ry=2) -> (dstX = 15 - 2 = 13, dstY = 14)
    useEditorStore.getState().rotateActiveTarget90('cw');
    expect(getPixel(getActivePixelBuffer(), 13, 14)).toEqual(BLUE);

    // Auto-Outline 4-conectado com cor WHITE ao redor de (13, 14)
    useEditorStore.getState().setPrimaryColor(WHITE);
    useEditorStore.getState().applyAutoOutlineToActive(4);
    expect(getPixel(getActivePixelBuffer(), 12, 14)).toEqual(WHITE);
    expect(getPixel(getActivePixelBuffer(), 14, 14)).toEqual(WHITE);
    expect(getPixel(getActivePixelBuffer(), 13, 13)).toEqual(WHITE);
    expect(getPixel(getActivePixelBuffer(), 13, 15)).toEqual(WHITE);

    // Cria nova camada no topo, pinta RED em (5,5) e mescla para baixo (Merge Down)
    useEditorStore.getState().addLayer('Camada Topo');
    const topId = useEditorStore.getState().activeLayerId;
    useEditorStore.getState().setPrimaryColor(RED);
    useEditorStore.getState().paintPixelAt(5, 5, 'primary');
    expect(useEditorStore.getState().layers).toHaveLength(2);

    expect(useEditorStore.getState().mergeLayerDown(topId)).toBe(true);
    expect(useEditorStore.getState().layers).toHaveLength(1);
    expect(getPixel(getCompositedPixelBuffer(), 5, 5)).toEqual(RED);
    expect(getPixel(getCompositedPixelBuffer(), 13, 14)).toEqual(BLUE);

    // Undo da mesclagem restaura as 2 camadas independentes
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().layers).toHaveLength(2);
  });
});
