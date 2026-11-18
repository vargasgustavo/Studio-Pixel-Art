import { beforeEach, describe, expect, it } from 'vitest';
import { getOrCreateCel } from '../core/document/spriteDocument';
import { decodePng, encodePng, PNG_SIGNATURE } from '../core/io/pngCodec';
import {
  deserializePxForgeProject,
  serializePxForgeProject,
} from '../core/io/pxforgeFormat';
import { createPixelBuffer, getPixel, setPixel } from '../core/raster/pixelBuffer';
import { getExportedPngFromLocalVault } from '../services/tauriBridge';
import {
  getCompositedPixelBuffer,
  getCurrentDocument,
  useEditorStore,
} from '../store/editorStore';

const RED = { r: 255, g: 20, b: 40, a: 255 };
const CYAN_SEMI = { r: 56, g: 189, b: 248, a: 128 };
const GOLD = { r: 245, g: 158, b: 11, a: 255 };
const TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };

describe('FASE 4 — Formato Nativo .pxforge (Round-Trip, Escrita Atômica e Projetos Recentes)', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Heroi_Persistente',
      width: 16,
      height: 16,
    });
  });

  it('executa round-trip completo (Salvar -> Criar Outro -> Abrir) preservando pixels, camadas, opacidades e frames', async () => {
    const store = useEditorStore.getState();

    // Pinta na Camada 1, Frame 1
    store.setActiveTool('pencil');
    store.setPrimaryColor(RED);
    store.paintPixelAt(3, 4, 'primary');

    // Adiciona Camada 2 com opacidade 80% e pinta em (7, 8)
    useEditorStore.getState().addLayer('Armadura Dourada');
    const secondLayerId = useEditorStore.getState().activeLayerId;
    useEditorStore.getState().setLayerOpacity(secondLayerId, 80);
    useEditorStore.getState().setPrimaryColor(GOLD);
    useEditorStore.getState().paintPixelAt(7, 8, 'primary');

    // Adiciona Frame 2 com duração 220ms e pinta em (10, 10)
    useEditorStore.getState().addFrame();
    const secondFrameId = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setFrameDuration(secondFrameId, 220);
    useEditorStore.getState().setPrimaryColor(CYAN_SEMI);
    useEditorStore.getState().paintPixelAt(10, 10, 'primary');

    // Salva no formato nativo .pxforge
    const saveResult = await useEditorStore
      .getState()
      .saveProjectAs('Heroi_Persistente.pxforge');
    expect(saveResult.ok).toBe(true);
    expect(useEditorStore.getState().isDirty).toBe(false);
    expect(useEditorStore.getState().recentProjects[0]?.filePath).toBe(
      'Heroi_Persistente.pxforge'
    );

    // Substitui por um projeto vazio 8x8 para limpar o estado em memória
    await useEditorStore.getState().createNewProject({
      name: 'Projeto_Temporario',
      width: 8,
      height: 8,
    });
    expect(useEditorStore.getState().width).toBe(8);
    expect(useEditorStore.getState().layers).toHaveLength(1);

    // Reabre o projeto salvo Heroi_Persistente.pxforge
    const openResult = await useEditorStore
      .getState()
      .openProjectFromPath('Heroi_Persistente.pxforge');
    expect(openResult.ok).toBe(true);

    const reopenedState = useEditorStore.getState();
    expect(reopenedState.projectName).toBe('Heroi_Persistente');
    expect(reopenedState.width).toBe(16);
    expect(reopenedState.height).toBe(16);
    expect(reopenedState.layers).toHaveLength(2);
    expect(reopenedState.frames).toHaveLength(2);
    expect(reopenedState.isDirty).toBe(false);

    const doc = getCurrentDocument();
    const topLayer = doc.layers[0]!;
    const baseLayer = doc.layers[1]!;
    const frame1 = doc.frames[0]!;
    const frame2 = doc.frames[1]!;

    expect(topLayer.name).toBe('Armadura Dourada');
    expect(topLayer.opacity).toBe(80);
    expect(frame2.durationMs).toBe(220);

    // Verifica fidelidade pixel-a-pixel de cada Cel
    expect(getPixel(getOrCreateCel(doc, baseLayer.id, frame1.id).buffer, 3, 4)).toEqual(RED);
    expect(getPixel(getOrCreateCel(doc, topLayer.id, frame1.id).buffer, 7, 8)).toEqual(GOLD);
    expect(getPixel(getOrCreateCel(doc, topLayer.id, frame2.id).buffer, 10, 10)).toEqual(
      CYAN_SEMI
    );
  });

  it('detecta corrupção de checksum CRC32, JSON inválido, schema incompatível e path traversal', async () => {
    const doc = getCurrentDocument();
    const palettes = useEditorStore.getState().palettes;
    setPixel(
      getOrCreateCel(doc, doc.layers[0]!.id, doc.frames[0]!.id).buffer,
      1,
      1,
      RED
    );

    const validJson = serializePxForgeProject(doc, palettes);

    // 1. JSON malformado não derruba nem altera o projeto atual
    const badJsonRes = useEditorStore.getState().openProjectFromContent('{invalid_json');
    expect(badJsonRes.ok).toBe(false);
    expect(badJsonRes.error).toMatch(/JSON malformado/i);

    // 2. SchemaVersion incompatível
    const wrongVersionJson = validJson.replace('"1.0.0"', '"99.0.0"');
    expect(() => deserializePxForgeProject(wrongVersionJson)).toThrow(
      /Versão de schema .pxforge incompatível/i
    );

    // 3. Adulteração do checksum CRC32 de um Cel
    const corruptedChecksumJson = validJson.replace(
      /"checksumCrc32":\s*"[0-9A-F]{8}"/,
      '"checksumCrc32": "DEADBEEF"'
    );
    expect(() => deserializePxForgeProject(corruptedChecksumJson)).toThrow(
      /Corrupção de dados detectada no Cel/i
    );

    // 4. Bloqueio de path traversal no salvamento
    const traversalSave = await useEditorStore
      .getState()
      .saveProjectAs('../invasao.pxforge');
    expect(traversalSave.ok).toBe(false);
    expect(traversalSave.error).toMatch(/path traversal/i);
  });
});

describe('FASE 4 — Importação e Exportação PNG com Transparência e Escala Nearest-Neighbor', () => {
  it('codifica e decodifica PNG RGBA preservando transparência total, semitransparência e cores exatas', () => {
    const buf = createPixelBuffer(8, 8);
    setPixel(buf, 0, 0, RED);
    setPixel(buf, 3, 4, CYAN_SEMI);
    setPixel(buf, 7, 7, GOLD);

    const pngBytes = encodePng(buf, 1);
    expect(pngBytes.subarray(0, 8)).toEqual(PNG_SIGNATURE);

    const decoded = decodePng(pngBytes);
    expect(decoded.width).toBe(8);
    expect(decoded.height).toBe(8);
    expect(getPixel(decoded, 0, 0)).toEqual(RED);
    expect(getPixel(decoded, 3, 4)).toEqual(CYAN_SEMI);
    expect(getPixel(decoded, 7, 7)).toEqual(GOLD);
    expect(getPixel(decoded, 2, 2)).toEqual(TRANSPARENT);
  });

  it('exporta PNG escalado (4x nearest-neighbor) e importa PNG como camada (com Undo) ou documento', async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_PNG',
      width: 8,
      height: 8,
    });

    useEditorStore.getState().setPrimaryColor(GOLD);
    useEditorStore.getState().paintPixelAt(2, 3, 'primary');

    // Exporta com escala 4x -> deve gerar imagem 32x32
    const expRes = await useEditorStore
      .getState()
      .exportActiveFramePng(4, 'Teste_PNG_4x.png');
    expect(expRes.ok).toBe(true);
    expect(expRes.pngBytes).toBeDefined();

    const storedPng = getExportedPngFromLocalVault('Teste_PNG_4x.png');
    expect(storedPng).toBeDefined();

    const decodedScaled = decodePng(storedPng!);
    expect(decodedScaled.width).toBe(32);
    expect(decodedScaled.height).toBe(32);
    // O pixel (2,3) em 4x ocupa o bloco [8..11, 12..15]
    expect(getPixel(decodedScaled, 8, 12)).toEqual(GOLD);
    expect(getPixel(decodedScaled, 11, 15)).toEqual(GOLD);
    expect(getPixel(decodedScaled, 7, 12)).toEqual(TRANSPARENT);

    // Importa um PNG 8x8 como nova camada no documento atual
    const layerSrcBuf = createPixelBuffer(8, 8);
    setPixel(layerSrcBuf, 5, 5, RED);
    const layerPngBytes = encodePng(layerSrcBuf, 1);

    const impLayerRes = useEditorStore
      .getState()
      .importPngBytes(layerPngBytes, 'layer', 'Camada Importada');
    expect(impLayerRes.ok).toBe(true);
    expect(useEditorStore.getState().layers).toHaveLength(2);
    expect(getPixel(getCompositedPixelBuffer(), 5, 5)).toEqual(RED);

    // Undo deve desfazer a importação da camada PNG
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().layers).toHaveLength(1);
    expect(getPixel(getCompositedPixelBuffer(), 5, 5)).toEqual(TRANSPARENT);
  });

  it('rejeita arquivo PNG corrompido ou com assinatura inválida', () => {
    const validPng = encodePng(createPixelBuffer(4, 4), 1);
    const corruptedCrcPng = new Uint8Array(validPng);
    // Adultera um byte dentro do chunk IHDR
    corruptedCrcPng[16] = (corruptedCrcPng[16]! ^ 0xff) & 0xff;

    expect(() => decodePng(corruptedCrcPng)).toThrow(/CRC32 inválido/i);
    expect(() => decodePng(new Uint8Array([1, 2, 3]))).toThrow(/inválido ou truncado/i);
  });
});
