import { beforeEach, describe, expect, it } from 'vitest';
import {
  analyzePixelArtIssues,
  buildProposedCorrectionsBuffer,
  generateGeometricShadingSuggestion,
  generateParametricSilhouette,
  remapBufferToPaletteRamp,
} from '../core/assistants/creationAssistant';
import { DEFAULT_PALETTES } from '../core/palettes/defaultPalettes';
import { drawRectangle } from '../core/raster/algorithms';
import { createPixelBuffer, getPixel, setPixel } from '../core/raster/pixelBuffer';
import {
  getActivePixelBuffer,
  getOverlayPixelBuffer,
  useEditorStore,
} from '../store/editorStore';

const RED = { r: 220, g: 40, b: 40, a: 255 };
const BLUE = { r: 40, g: 100, b: 220, a: 255 };
const BASE_GRAY = { r: 128, g: 128, b: 128, a: 255 };
const TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };

describe('FASE 7 — Creation Assistant v1: Silhuetas Paramétricas, Diagnóstico e Sombreamento', () => {
  it('gera silhuetas paramétricas para todas as categorias com separação de regiões de cor (RF-094)', () => {
    const palette = DEFAULT_PALETTES[0]!.colors;
    const categories = ['humanoid', 'creature', 'tree', 'weapon', 'item'] as const;

    for (const category of categories) {
      const buf = generateParametricSilhouette(32, 32, {
        category,
        widthRatio: 0.65,
        heightRatio: 0.8,
        poseVariant: 'heroic',
        colorRegions: true,
        baseColor: RED,
        paletteColors: palette,
      });

      const report = analyzePixelArtIssues(buf);
      expect(report.opaquePixelCount).toBeGreaterThan(20);
      expect(report.uniqueColorsUsed.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('detecta pixels isolados (RF-101), degraus duplos / jaggies (RF-095), contornos quebrados (RF-095) e banding (RF-102)', () => {
    const buf = createPixelBuffer(16, 16);

    // 1. Pixel isolado em (1, 1)
    setPixel(buf, 1, 1, RED);

    // 2. Degrau duplo em L (jaggie_double) em (6, 6) ligando (5, 6) e (6, 5)
    setPixel(buf, 5, 6, RED);
    setPixel(buf, 6, 6, RED);
    setPixel(buf, 6, 5, RED);

    // 3. Contorno quebrado horizontal de 1px em (10, 2) entre (9, 2) e (11, 2)
    setPixel(buf, 8, 2, RED);
    setPixel(buf, 9, 2, RED);
    // (10, 2) deixado transparente
    setPixel(buf, 11, 2, RED);
    setPixel(buf, 12, 2, RED);

    // 4. Banding paralelo horizontal em y=12 (RED) e y=13 (BLUE) de x=3 a x=6
    for (let x = 3; x <= 6; x++) {
      setPixel(buf, x, 12, RED);
      setPixel(buf, x, 13, BLUE);
    }

    const report = analyzePixelArtIssues(buf);
    const issueTypes = report.issues.map((i) => i.type);
    expect(issueTypes).toContain('isolated_pixel');
    expect(issueTypes).toContain('jaggies_double');
    expect(issueTypes).toContain('broken_outline');
    expect(issueTypes).toContain('banding');

    // Aplica correção proposta apenas para isolated_pixel e broken_outline
    const { correctedBuffer, modifiedCount } = buildProposedCorrectionsBuffer(buf, report, [
      'isolated_pixel',
      'broken_outline',
    ]);
    expect(modifiedCount).toBeGreaterThanOrEqual(2);
    // O pixel isolado em (1,1) foi limpo
    expect(getPixel(correctedBuffer, 1, 1)).toEqual(TRANSPARENT);
    // A lacuna de contorno em (10,2) foi fechada com RED
    expect(getPixel(correctedBuffer, 10, 2)).toEqual(RED);
    // E o buffer original permaneceu inalterado!
    expect(getPixel(buf, 1, 1)).toEqual(RED);
    expect(getPixel(buf, 10, 2)).toEqual(TRANSPARENT);
  });

  it('gera sugestões geométricas de luz e sombra sem suavização (RF-097) e remapeia rampa de paleta (RF-100)', () => {
    const buf = createPixelBuffer(16, 16);
    drawRectangle(buf, 4, 4, 10, 10, BASE_GRAY, true);

    const { shadedBuffer, shadedPixelCount } = generateGeometricShadingSuggestion(
      buf,
      'top_left',
      40
    );
    expect(shadedPixelCount).toBeGreaterThan(0);

    // Canto superior-esquerdo (4,4) recebe luz (highlight > 128)
    const topLeftPx = getPixel(shadedBuffer, 4, 4);
    expect(topLeftPx.r).toBeGreaterThan(BASE_GRAY.r);
    expect(topLeftPx.a).toBe(255);

    // Canto inferior-direito (10,10) recebe sombra (shadow < 128)
    const bottomRightPx = getPixel(shadedBuffer, 10, 10);
    expect(bottomRightPx.r).toBeLessThan(BASE_GRAY.r);
    expect(bottomRightPx.a).toBe(255);

    // Centro (7,7) permanece na cor base
    expect(getPixel(shadedBuffer, 7, 7)).toEqual(BASE_GRAY);
    // Exterior (3,3) permanece 100% transparente (zero anti-aliasing / blur externo)
    expect(getPixel(shadedBuffer, 3, 3)).toEqual(TRANSPARENT);

    // Testa remapeamento de rampa de paleta (RF-100)
    const remapped = remapBufferToPaletteRamp(
      shadedBuffer,
      DEFAULT_PALETTES[3]!.colors // Portátil Clássico 4
    );
    expect(getPixel(remapped, 4, 4).a).toBe(255);
    expect(getPixel(remapped, 3, 3)).toEqual(TRANSPARENT);
  });
});

describe('FASE 7 — Fluxo End-to-End de Preview Não Destrutivo, Aceite, Rejeição e Undo/Redo', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Sprite_Assistido',
      width: 32,
      height: 32,
    });
  });

  it('permite gerar preview, rejeitar sem alterar o original, aceitar seletivamente e reverter com Undo', () => {
    const store = useEditorStore.getState();

    // 1. Gera um preview de silhueta de arma
    store.previewSilhouetteTemplate({
      category: 'weapon',
      poseVariant: 'standard',
      colorRegions: true,
    });
    expect(useEditorStore.getState().hasAssistantProposal).toBe(true);
    // O Cel ativo ainda deve estar 100% transparente enquanto está apenas em preview!
    expect(analyzePixelArtIssues(getActivePixelBuffer()).opaquePixelCount).toBe(0);
    expect(analyzePixelArtIssues(getOverlayPixelBuffer()).opaquePixelCount).toBeGreaterThan(0);

    // 2. Rejeita a proposta -> overlay é limpo e Cel continua vazio
    useEditorStore.getState().rejectAssistantProposal();
    expect(useEditorStore.getState().hasAssistantProposal).toBe(false);
    expect(analyzePixelArtIssues(getOverlayPixelBuffer()).opaquePixelCount).toBe(0);

    // 3. Gera preview de silhueta humanoide e ACEITA
    useEditorStore.getState().previewSilhouetteTemplate({
      category: 'humanoid',
      poseVariant: 'heroic',
      colorRegions: true,
    });
    expect(useEditorStore.getState().acceptAssistantProposal()).toBe(true);
    const countAfterSilhouette = analyzePixelArtIssues(
      getActivePixelBuffer()
    ).opaquePixelCount;
    expect(countAfterSilhouette).toBeGreaterThan(25);

    // 4. Gera sugestão de sombreamento geométrico e ACEITA
    const shadedCount = useEditorStore
      .getState()
      .previewShadingSuggestion('top_left', 38);
    expect(shadedCount).toBeGreaterThan(0);
    expect(useEditorStore.getState().acceptAssistantProposal()).toBe(true);

    // 5. Undo reverte o sombreamento mantendo a silhueta; segundo Undo volta ao canvas vazio
    useEditorStore.getState().undo();
    expect(analyzePixelArtIssues(getActivePixelBuffer()).opaquePixelCount).toBe(
      countAfterSilhouette
    );

    useEditorStore.getState().undo();
    expect(analyzePixelArtIssues(getActivePixelBuffer()).opaquePixelCount).toBe(0);
  });
});
