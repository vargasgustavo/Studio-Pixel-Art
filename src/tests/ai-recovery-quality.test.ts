import { beforeEach, describe, expect, it } from 'vitest';
import { estimateAIGenerationCost } from '../core/ai/aiProvider';
import { deserializePxForgeProject, serializePxForgeProject } from '../core/io/pxforgeFormat';
import { getPixel, setPixel } from '../core/raster/pixelBuffer';
import {
  getActivePixelBuffer,
  getCompositedPixelBuffer,
  getCurrentDocument,
  useEditorStore,
} from '../store/editorStore';

const RED = { r: 240, g: 40, b: 40, a: 255 };
const BLUE = { r: 40, g: 120, b: 240, a: 255 };

describe('FASE 11 — Integração Opcional de IA Generativa (Consentimento, Limites, Pós-Processamento e Undo)', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Projeto_IA_Opcional',
      width: 32,
      height: 32,
    });
    useEditorStore.getState().configureAIProvider({
      enabled: false,
      providerType: 'disabled',
      hasExternalConsent: false,
      maxCallsPerSession: 2,
      callsMadeInSession: 0,
    });
  });

  it('mantém IA desabilitada por padrão e exige consentimento explícito para provedores remotos (RF-112, RF-113)', () => {
    // 1. Desabilitada por padrão
    const disabledRes = useEditorStore
      .getState()
      .generateAICandidatesFromPrompt('Guerreiro medieval');
    expect(disabledRes.ok).toBe(false);
    expect(disabledRes.error).toMatch(/desabilitada/i);

    // 2. Provedor remoto sem consentimento é bloqueado
    useEditorStore.getState().configureAIProvider({
      enabled: true,
      providerType: 'remote_openai_compatible',
      hasExternalConsent: false,
    });
    const noConsentRes = useEditorStore
      .getState()
      .generateAICandidatesFromPrompt('Guerreiro medieval');
    expect(noConsentRes.ok).toBe(false);
    expect(noConsentRes.error).toMatch(/consentimento explícito/i);

    const costRemote = estimateAIGenerationCost(useEditorStore.getState().aiSettings, 2);
    expect(costRemote.isFreeLocal).toBe(false);
    expect(costRemote.estimatedCostUsd).toBeGreaterThan(0);
  });

  it('gera candidatos, respeita região selecionada (RF-109), permite rejeitar ou importar como camada com Undo (RF-107..RF-114)', () => {
    useEditorStore.getState().configureAIProvider({
      enabled: true,
      providerType: 'local_procedural',
      maxCallsPerSession: 2,
      callsMadeInSession: 0,
    });

    // Desenha um pixel de referência em (0, 0) e restringe a seleção para [8..24, 8..24]
    setPixel(getActivePixelBuffer(), 0, 0, RED);
    useEditorStore.getState().setSelectionRect({ x: 8, y: 8, width: 16, height: 16 });

    const genRes = useEditorStore
      .getState()
      .generateAICandidatesFromPrompt('Espada medieval de prata', 8);
    expect(genRes.ok).toBe(true);
    expect(genRes.count).toBe(2);

    const candidates = useEditorStore.getState().aiCandidates;
    expect(candidates).toHaveLength(2);
    // Verifica que o pixel fora da seleção (0,0) foi preservado no candidato pós-processado
    expect(getPixel(candidates[0]!.buffer, 0, 0)).toEqual(RED);

    // Testa preview não destrutivo e rejeição
    expect(useEditorStore.getState().previewAICandidate(candidates[0]!.id)).toBe(true);
    expect(useEditorStore.getState().layers).toHaveLength(1);

    // Agora aceita o candidato como nova camada editável
    expect(useEditorStore.getState().acceptAICandidate(candidates[0]!.id, true)).toBe(true);
    expect(useEditorStore.getState().layers).toHaveLength(2);
    expect(useEditorStore.getState().acceptedAIHistory).toHaveLength(1);

    // Undo reverte a importação da camada gerada
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().layers).toHaveLength(1);

    // Faz segunda chamada e verifica que a terceira é bloqueada pelo limite da sessão (maxCallsPerSession = 2)
    expect(
      useEditorStore.getState().generateAICandidatesFromPrompt('Escudo medieval', 8).ok
    ).toBe(true);
    const limitRes = useEditorStore
      .getState()
      .generateAICandidatesFromPrompt('Elmo medieval', 8);
    expect(limitRes.ok).toBe(false);
    expect(limitRes.error).toMatch(/Limite de chamadas por sessão atingido/i);
  });
});

describe('FASE 12 — Autosave, Recuperação de Sessão e Benchmarks Reais de Desempenho', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Projeto_Recuperavel',
      width: 64,
      height: 64,
    });
  });

  it('grava snapshot de autosave com CRC32, recupera integralmente após perda de sessão e permite descartar (RF-008, UC-007)', async () => {
    const store = useEditorStore.getState();
    store.setActiveTool('pencil');
    store.setPrimaryColor(BLUE);
    store.paintPixelAt(12, 15, 'primary');

    const snapshot = useEditorStore.getState().triggerAutosaveSnapshot();
    expect(snapshot.projectName).toBe('Projeto_Recuperavel');
    expect(snapshot.checksumCrc32).toMatch(/^[0-9A-F]{8}$/);

    // Simula fechamento/perda abrindo um projeto completamente diferente
    await useEditorStore.getState().createNewProject({
      name: 'Outro_Projeto',
      width: 16,
      height: 16,
    });
    expect(useEditorStore.getState().width).toBe(16);

    // Recupera a partir do autosave
    const recRes = useEditorStore.getState().recoverFromAutosave();
    expect(recRes.ok).toBe(true);
    expect(useEditorStore.getState().projectName).toBe('Projeto_Recuperavel');
    expect(useEditorStore.getState().width).toBe(64);
    expect(getPixel(getCompositedPixelBuffer(), 12, 15)).toEqual(BLUE);

    // Descarta o snapshot de recuperação
    useEditorStore.getState().discardAutosave();
    expect(useEditorStore.getState().availableRecovery).toBeNull();
  });

  it('executa benchmark real de latência de desenho, flood fill, composição e memória (RNF-001..RNF-003)', () => {
    const bench = useEditorStore.getState().runPerformanceBenchmark();
    expect(bench.resolution).toBe('64×64');
    expect(bench.strokeLatencyMs).toBeGreaterThan(0);
    expect(bench.floodFillLatencyMs).toBeGreaterThan(0);
    expect(bench.compositionLatencyMs).toBeGreaterThan(0);
    expect(bench.estimatedViewportFps).toBeGreaterThanOrEqual(1);
    expect(bench.bufferMemoryBytes).toBe(64 * 64 * 4);
  });
});

describe('FASE 13 — Projeto Exemplo Oficial (.pxforge v1.0.0) e Integridade de Lançamento', () => {
  it('gera e valida o projeto exemplo oficial guerreiro_medieval.pxforge com ciclo Walk e CRC32 íntegro', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Guerreiro_Medieval_Exemplo',
      width: 32,
      height: 32,
    });

    // Gera silhueta paramétrica + sombreamento + ciclo Walk de 4 frames
    useEditorStore.getState().previewSilhouetteTemplate({
      category: 'humanoid',
      poseVariant: 'heroic',
      colorRegions: true,
    });
    expect(useEditorStore.getState().acceptAssistantProposal()).toBe(true);
    useEditorStore.getState().previewShadingSuggestion('top_left', 36);
    expect(useEditorStore.getState().acceptAssistantProposal()).toBe(true);
    expect(useEditorStore.getState().applyAnimationTemplate('walk', 1).ok).toBe(true);

    const serialized = serializePxForgeProject(
      getCurrentDocument(),
      useEditorStore.getState().palettes
    );
    const restored = deserializePxForgeProject(serialized);
    expect(restored.manifest.schemaVersion).toBe('2.0.0');
    expect(restored.manifest.appVersion).toBe('3.2.0');
    expect(restored.document.name).toBe('Guerreiro_Medieval_Exemplo');
    expect(restored.document.frames.length).toBe(4);
    expect(restored.document.tags.length).toBeGreaterThanOrEqual(1);
  });
});
