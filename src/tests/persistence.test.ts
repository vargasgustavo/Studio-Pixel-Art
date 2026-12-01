import { beforeEach, describe, expect, it } from 'vitest';
import { getOrCreateCel } from '../core/document/spriteDocument';
import { decodePng, encodePng, PNG_SIGNATURE } from '../core/io/pngCodec';
import {
  deserializePxForgeProject,
  serializePxForgeProject,
} from '../core/io/pxforgeFormat';
import { computeAdler32, deflateZlib, inflateZlib } from '../core/io/zlibCodec';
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
    const wrongVersionJson = validJson.replace(
      /"schemaVersion":\s*"[^"]+"/,
      '"schemaVersion": "99.0.0"'
    );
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

  it('Schema 2.0.0: valida compressão Zlib RFC-1950, persistência de imagem de referência/recorte e migração automática da v1.0.0', async () => {
    // 1. Valida compressão e descompressão Zlib RFC-1950 + Adler-32
    const sampleBuf = createPixelBuffer(32, 32);
    for (let x = 4; x < 28; x++) {
      setPixel(sampleBuf, x, 10, GOLD);
      setPixel(sampleBuf, x, 11, RED);
    }
    const ourCompressed = deflateZlib(sampleBuf.data);
    expect(ourCompressed[0]).toBe(0x78);
    expect(((ourCompressed[0]! << 8) + ourCompressed[1]!) % 31).toBe(0);
    expect(ourCompressed.length).toBeLessThan(sampleBuf.data.length / 4); // Compressão real > 75%
    const ourInflated = inflateZlib(ourCompressed, sampleBuf.data.length);
    expect(new Uint8ClampedArray(ourInflated)).toEqual(sampleBuf.data);
    expect(computeAdler32(ourInflated)).toBe(computeAdler32(sampleBuf.data));

    // 2. Persistência .pxforge v2.0.0 com Cels comprimidos em Zlib + Imagem de Referência e Enquadramento de Recorte
    await useEditorStore.getState().createNewProject({
      name: 'Projeto_Schema_V2',
      width: 32,
      height: 32,
    });
    useEditorStore.getState().setPrimaryColor(GOLD);
    useEditorStore.getState().paintPixelAt(5, 5, 'primary');
    useEditorStore.getState().loadSampleReferenceImage('portrait', 'both');
    useEditorStore.getState().updateReferenceImageOptions({
      cropZoom: 2.0,
      cropCenterX: 0.25,
      cropCenterY: 0.75,
      ditherMode: 'atkinson',
      maxColors: 12,
    });

    const saved = await useEditorStore.getState().saveProjectAs('Projeto_Schema_V2.pxforge');
    expect(saved.ok).toBe(true);
    const parsedRaw = JSON.parse(saved.serializedJson!);
    expect(parsedRaw.manifest.schemaVersion).toBe('2.0.0');
    expect(parsedRaw.document.cels[0].encoding).toBe('zlib');
    expect(parsedRaw.referenceImage).toBeDefined();
    expect(parsedRaw.referenceImage.encoding).toBe('zlib');
    expect(parsedRaw.referenceImage.options.cropZoom).toBe(2.0);
    expect(parsedRaw.referenceImage.options.cropCenterX).toBe(0.25);

    // Compara tamanho Zlib vs raw
    const rawJson = serializePxForgeProject(
      getCurrentDocument(),
      useEditorStore.getState().palettes,
      { compression: 'raw', referenceImage: useEditorStore.getState().referenceImage }
    );
    expect(saved.serializedJson!.length).toBeLessThan(rawJson.length * 0.65);

    // Reseta o editor e reabre verificando restauração integral da referência e recorte
    await useEditorStore.getState().createNewProject({ name: 'Reset', width: 8, height: 8 });
    expect(useEditorStore.getState().referenceImage.hasReference).toBe(false);

    const reopen = await useEditorStore.getState().openProjectFromPath('Projeto_Schema_V2.pxforge');
    expect(reopen.ok).toBe(true);
    const restoredRef = useEditorStore.getState().referenceImage;
    expect(restoredRef.hasReference).toBe(true);
    expect(restoredRef.name).toBe('Retrato_Cavaleiro_16x9');
    expect(restoredRef.options.cropZoom).toBe(2.0);
    expect(restoredRef.options.cropCenterX).toBe(0.25);
    expect(restoredRef.options.cropCenterY).toBe(0.75);
    expect(restoredRef.options.ditherMode).toBe('atkinson');
    expect(restoredRef.pixelatedBuffer?.width).toBe(32);

    // 3. Migração automática de arquivo legado .pxforge v1.0.0 (Cels sem encoding/raw) -> v2.0.0
    const rawV2ForLegacy = JSON.parse(rawJson) as {
      manifest: { schemaVersion: string; appVersion: string };
      document: { cels: Array<Record<string, unknown>> };
      palettes: unknown[];
    };
    rawV2ForLegacy.manifest.schemaVersion = '1.0.0';
    rawV2ForLegacy.manifest.appVersion = '1.0.0';
    for (const c of rawV2ForLegacy.document.cels) {
      delete c.encoding;
      delete c.uncompressedByteLength;
    }
    const legacyV1Json = JSON.stringify({
      manifest: rawV2ForLegacy.manifest,
      document: rawV2ForLegacy.document,
      palettes: rawV2ForLegacy.palettes,
    });

    const migrated = deserializePxForgeProject(legacyV1Json);
    expect(migrated.migratedFromVersion).toBe('1.0.0');
    expect(migrated.manifest.schemaVersion).toBe('2.0.0');
    expect(migrated.document.width).toBe(32);
    expect(
      getPixel(
        getOrCreateCel(
          migrated.document,
          migrated.document.layers[0]!.id,
          migrated.document.frames[0]!.id
        ).buffer,
        5,
        5
      )
    ).toEqual(GOLD);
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
