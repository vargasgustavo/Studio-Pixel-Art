import { beforeEach, describe, expect, it } from 'vitest';
import {
  ANIMATION_TEMPLATES,
  buildFrameDiffBuffer,
  computeBufferGeometryMetrics,
  validateSpriteForAnimationTemplate,
} from '../core/assistants/animationAssistant';
import { getOrCreateCel } from '../core/document/spriteDocument';
import { drawRectangle } from '../core/raster/algorithms';
import { createPixelBuffer, getPixel, setPixel } from '../core/raster/pixelBuffer';
import {
  getActivePixelBuffer,
  getCurrentDocument,
  getOverlayPixelBuffer,
  useEditorStore,
} from '../store/editorStore';

const RED = { r: 240, g: 50, b: 50, a: 255 };
const GOLD = { r: 245, g: 158, b: 11, a: 255 };

describe('FASE 8 — Animation Assistant v1: Templates de Movimento, Casos Não Aplicáveis e Edição Manual', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Personagem_Animado',
      width: 32,
      height: 32,
    });
  });

  it('rejeita assistência com mensagem explicativa quando o quadro está vazio ou é pequeno demais', () => {
    const emptyRes = useEditorStore.getState().applyAnimationTemplate('walk', 1);
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.error).toMatch(/quadro atual está vazio/i);

    const tinyBuf = createPixelBuffer(16, 16);
    setPixel(tinyBuf, 5, 5, RED);
    setPixel(tinyBuf, 5, 6, RED);
    const tinyCheck = validateSpriteForAnimationTemplate(tinyBuf, 'walk');
    expect(tinyCheck.applicable).toBe(false);
    expect(tinyCheck.reason).toMatch(/pequeno demais/i);
  });

  it('aplica templates de ciclo (walk, idle, jump, float, attack), mantém frames editáveis e permite reverter via Undo', () => {
    const store = useEditorStore.getState();

    // 1. Cria um guerreiro humanoide via Creation Assistant v1
    store.previewSilhouetteTemplate({
      category: 'humanoid',
      poseVariant: 'heroic',
      colorRegions: true,
    });
    expect(useEditorStore.getState().acceptAssistantProposal()).toBe(true);

    // 2. Aplica o template de caminhada ('walk')
    const walkRes = useEditorStore.getState().applyAnimationTemplate('walk', 1);
    expect(walkRes.ok).toBe(true);
    expect(walkRes.framesGenerated).toBe(4);
    expect(useEditorStore.getState().frames).toHaveLength(4);

    // Verifica que os frames gerados possuem poses reais e distintas (ex.: Frame 1 vs Frame 2)
    const doc = getCurrentDocument();
    const layerId = useEditorStore.getState().activeLayerId;
    const f1Buf = getOrCreateCel(doc, layerId, doc.frames[0]!.id).buffer;
    const f2Buf = getOrCreateCel(doc, layerId, doc.frames[1]!.id).buffer;

    const m1 = computeBufferGeometryMetrics(f1Buf);
    const m2 = computeBufferGeometryMetrics(f2Buf);
    expect(m1.opaqueCount).toBeGreaterThan(20);
    expect(m2.opaqueCount).toBeGreaterThan(20);
    const diffF1F2 = buildFrameDiffBuffer(f1Buf, f2Buf);
    expect(diffF1F2.changedPixelsCount).toBeGreaterThan(0);

    // 3. Verifica que cada frame produzido pode ser editado manualmente (RF-121)
    useEditorStore.getState().selectFrame(doc.frames[2]!.id);
    useEditorStore.getState().setActiveTool('pencil');
    useEditorStore.getState().setPrimaryColor(GOLD);
    useEditorStore.getState().paintPixelAt(2, 2, 'primary');
    expect(getPixel(getActivePixelBuffer(), 2, 2)).toEqual(GOLD);

    // 4. Undo desfaz a pintura manual e segundo Undo desfaz o template, restaurando o sprite estático de 1 frame (RF-130)
    useEditorStore.getState().undo();
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().frames).toHaveLength(1);

    // 5. Testa aplicabilidade dos demais templates do catálogo
    for (const tpl of ANIMATION_TEMPLATES) {
      const res = useEditorStore.getState().applyAnimationTemplate(tpl.id, 1);
      expect(res.ok).toBe(true);
      expect(res.framesGenerated).toBe(tpl.frameCount);
      useEditorStore.getState().undo();
    }
  });
});

describe('FASE 8 — Interpolação Discreta (In-Between), Estabilização da Linha dos Pés e Diff View', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Estabilizacao',
      width: 24,
      height: 24,
    });
  });

  it('gera quadro intermediário discreto (In-Between) entre duas poses-chave sem blur (RF-120)', () => {
    const store = useEditorStore.getState();
    const layerId = store.activeLayerId;

    // Frame 1: bloco 3x3 em (2..4, 10..12) -> centro de massa X = 3
    const f1Id = store.activeFrameId;
    drawRectangle(
      getOrCreateCel(getCurrentDocument(), layerId, f1Id).buffer,
      2,
      10,
      4,
      12,
      RED,
      true
    );

    // Frame 2: bloco 3x3 em (10..12, 10..12) -> centro de massa X = 11
    useEditorStore.getState().addFrame();
    const f2Id = useEditorStore.getState().activeFrameId;
    drawRectangle(
      getOrCreateCel(getCurrentDocument(), layerId, f2Id).buffer,
      10,
      10,
      12,
      12,
      RED,
      true
    );

    // Seleciona Frame 1 e insere um quadro intermediário discreto entre Frame 1 e Frame 2
    useEditorStore.getState().selectFrame(f1Id);
    const inBetweenRes = useEditorStore.getState().insertDiscreteInBetweenFrame();
    expect(inBetweenRes.ok).toBe(true);
    expect(useEditorStore.getState().frames).toHaveLength(3);

    // O novo frame intermediário está no índice 1 e seu centro de massa X deve ser 7 (meio exato entre 3 e 11)
    const midMetrics = computeBufferGeometryMetrics(getActivePixelBuffer());
    expect(midMetrics.centerOfMass?.x).toBe(7);
    expect(midMetrics.opaqueCount).toBe(9);
  });

  it('detecta oscilação involuntária nos pés (foot_jitter), estabiliza automaticamente com Undo e gera Diff View (RF-123..RF-126)', () => {
    const store = useEditorStore.getState();
    const layerId = store.activeLayerId;

    // Frame 1: personagem apoiado na linha do chão Y = 18 (bloco de Y=14 a Y=18)
    const f1Id = store.activeFrameId;
    drawRectangle(
      getOrCreateCel(getCurrentDocument(), layerId, f1Id).buffer,
      8,
      14,
      12,
      18,
      RED,
      true
    );

    // Frame 2: personagem com desalinhamento involuntário (flutuando 2px acima: Y=12 a Y=16 -> groundLineY = 16)
    useEditorStore.getState().addFrame();
    const f2Id = useEditorStore.getState().activeFrameId;
    drawRectangle(
      getOrCreateCel(getCurrentDocument(), layerId, f2Id).buffer,
      9,
      12,
      13,
      16,
      RED,
      true
    );

    // 1. Executa análise de estabilidade
    const report = useEditorStore.getState().runAnimationStabilityAnalysis();
    expect(report.isConsistent).toBe(false);
    expect(report.referenceGroundY).toBe(18);
    expect(report.anomalies.some((a) => a.type === 'foot_jitter' && a.suggestedDy === 2)).toBe(
      true
    );

    // 2. Visualiza Diff View entre Frame 1 e Frame 2
    useEditorStore.getState().selectFrame(f2Id);
    const diffCount = useEditorStore.getState().previewFrameDiffWithPrevious();
    expect(diffCount).toBeGreaterThan(0);
    // Pixel (9, 12) existe apenas no Frame 2 -> deve estar Verde Esmeralda (r:16, g:185, b:129) no overlay
    expect(getPixel(getOverlayPixelBuffer(), 9, 12).g).toBe(185);
    useEditorStore.getState().rejectAssistantProposal();

    // 3. Aplica estabilização automática da linha dos pés
    const stabilizedCount = useEditorStore.getState().stabilizeFramesGroundLine();
    expect(stabilizedCount).toBe(1);

    const afterReport = useEditorStore.getState().runAnimationStabilityAnalysis();
    expect(afterReport.isConsistent).toBe(true);
    expect(afterReport.metricsPerFrame[1]?.groundLineY).toBe(18);

    // 4. Undo desfaz a estabilização se o usuário desejar
    useEditorStore.getState().undo();
    const undoneReport = useEditorStore.getState().runAnimationStabilityAnalysis();
    expect(undoneReport.metricsPerFrame[1]?.groundLineY).toBe(16);
  });
});
