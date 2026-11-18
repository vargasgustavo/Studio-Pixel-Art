import { beforeEach, describe, expect, it } from 'vitest';
import { PROJECT_TEMPLATE_LIBRARY } from '../core/assets/assetLibrary';
import { getOrCreateCel } from '../core/document/spriteDocument';
import {
  ASE_CHUNK_LAYER,
  ASE_CHUNK_SLICE,
  ASE_FILE_MAGIC,
  ASE_FRAME_MAGIC,
  exportAsepriteBinary,
  importAsepriteBinary,
} from '../core/io/asepriteCodec';
import { encodePng } from '../core/io/pngCodec';
import { createPixelBuffer, getPixel, setPixel } from '../core/raster/pixelBuffer';
import { getCurrentDocument, useEditorStore } from '../store/editorStore';

const RED = { r: 240, g: 30, b: 45, a: 255 };
const BLUE = { r: 30, g: 120, b: 250, a: 255 };
const GOLD = { r: 245, g: 158, b: 11, a: 255 };

describe('FASE 10 — Biblioteca de Templates, Favoritos e Importação em Lote', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Base_Assets',
      width: 16,
      height: 16,
    });
  });

  it('instancia projetos a partir da biblioteca de templates (RF-010) e gerencia favoritos', () => {
    const store = useEditorStore.getState();

    // Alterna favorito para tpl-boss-64
    store.toggleFavoriteTemplate('tpl-boss-64');
    expect(useEditorStore.getState().favoriteTemplateIds).toContain('tpl-boss-64');

    for (const tpl of PROJECT_TEMPLATE_LIBRARY) {
      const res = useEditorStore
        .getState()
        .createProjectFromTemplate(tpl.id, `Meu_${tpl.id}`);
      expect(res.ok).toBe(true);
      expect(useEditorStore.getState().width).toBe(tpl.width);
      expect(useEditorStore.getState().height).toBe(tpl.height);
      expect(useEditorStore.getState().layers).toHaveLength(tpl.layers.length);
      expect(useEditorStore.getState().frames).toHaveLength(tpl.frames.length);
    }
  });

  it('importa lote de arquivos PNG como frames ou camadas em uma única operação reversível (Undo/Redo)', () => {
    const b1 = createPixelBuffer(16, 16);
    setPixel(b1, 2, 2, RED);
    const b2 = createPixelBuffer(16, 16);
    setPixel(b2, 4, 4, BLUE);

    const batchItems = [
      { name: 'step_01.png', bytes: encodePng(b1, 1) },
      { name: 'step_02.png', bytes: encodePng(b2, 1) },
    ];

    // 1. Importa como frames adicionais
    const resFrames = useEditorStore.getState().importPngBatch(batchItems, 'frames');
    expect(resFrames.ok).toBe(true);
    expect(resFrames.importedCount).toBe(2);
    expect(useEditorStore.getState().frames).toHaveLength(3); // 1 inicial + 2 do lote

    // Undo desfaz todo o lote de uma vez
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().frames).toHaveLength(1);

    // 2. Importa como camadas empilhadas
    const resLayers = useEditorStore.getState().importPngBatch(batchItems, 'layers');
    expect(resLayers.ok).toBe(true);
    expect(useEditorStore.getState().layers).toHaveLength(3);
  });
});

describe('FASE 10 — Compatibilidade Aseprite (.ase / .aseprite) e Sinalização de Recursos Não Suportados', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Aseprite',
      width: 16,
      height: 16,
    });
  });

  it('executa round-trip binário .aseprite preservando camadas, frames, durações, tags e pixels RGBA (RF-090, RF-091)', async () => {
    const store = useEditorStore.getState();
    const baseLayerId = store.activeLayerId;
    const f1Id = store.activeFrameId;
    store.setFrameDuration(f1Id, 110);

    // Pinta RED em (3, 3) na camada base, Frame 1
    setPixel(getOrCreateCel(getCurrentDocument(), baseLayerId, f1Id).buffer, 3, 3, RED);

    // Cria segunda camada ("Armadura") com opacidade 80% e pinta GOLD em (7, 7)
    useEditorStore.getState().addLayer('Armadura');
    const topLayerId = useEditorStore.getState().activeLayerId;
    useEditorStore.getState().setLayerOpacity(topLayerId, 80);
    setPixel(getOrCreateCel(getCurrentDocument(), topLayerId, f1Id).buffer, 7, 7, GOLD);

    // Cria Frame 2 com duração 160ms e pinta BLUE em (10, 10)
    useEditorStore.getState().addFrame();
    const f2Id = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setFrameDuration(f2Id, 160);
    setPixel(getOrCreateCel(getCurrentDocument(), topLayerId, f2Id).buffer, 10, 10, BLUE);

    // Adiciona Tag "combat" em pingpong
    useEditorStore.getState().addAnimationTag({
      name: 'combat',
      fromFrameIndex: 0,
      toFrameIndex: 1,
      direction: 'pingpong',
    });

    // Exporta para binário .aseprite
    const exportRes = useEditorStore.getState().exportAsepriteFile();
    expect(exportRes.ok).toBe(true);
    expect(exportRes.bytes).toBeDefined();

    // Limpa o estado criando outro projeto
    await useEditorStore.getState().createNewProject({
      name: 'Vazio',
      width: 8,
      height: 8,
    });

    // Reimporta o arquivo .aseprite
    const importRes = useEditorStore
      .getState()
      .importAsepriteFile(exportRes.bytes!, 'Guerreiro_Importado.aseprite');
    expect(importRes.ok).toBe(true);
    expect(importRes.warnings).toHaveLength(0);

    const stateAfter = useEditorStore.getState();
    expect(stateAfter.projectName).toBe('Guerreiro_Importado');
    expect(stateAfter.width).toBe(16);
    expect(stateAfter.height).toBe(16);
    expect(stateAfter.layers).toHaveLength(2);
    expect(stateAfter.frames).toHaveLength(2);
    expect(stateAfter.frames[0]?.durationMs).toBe(110);
    expect(stateAfter.frames[1]?.durationMs).toBe(160);
    expect(stateAfter.tags.some((t) => t.name === 'combat' && t.direction === 'pingpong')).toBe(
      true
    );

    const docAfter = getCurrentDocument();
    const reTopLayer = docAfter.layers[0]!;
    const reBaseLayer = docAfter.layers[1]!;
    expect(reTopLayer.name).toBe('Armadura');
    expect(reTopLayer.opacity).toBe(80);
    expect(
      getPixel(
        getOrCreateCel(docAfter, reBaseLayer.id, docAfter.frames[0]!.id).buffer,
        3,
        3
      )
    ).toEqual(RED);
    expect(
      getPixel(
        getOrCreateCel(docAfter, reTopLayer.id, docAfter.frames[0]!.id).buffer,
        7,
        7
      )
    ).toEqual(GOLD);
    expect(
      getPixel(
        getOrCreateCel(docAfter, reTopLayer.id, docAfter.frames[1]!.id).buffer,
        10,
        10
      )
    ).toEqual(BLUE);
  });

  it('sinaliza explicitamente recursos ainda não suportados (Tilemap Layer e Slice Chunk) sem descartá-los silenciosamente', () => {
    const baseDoc = getCurrentDocument();
    const validBytes = exportAsepriteBinary(baseDoc, [RED]);

    // Constrói um arquivo .aseprite customizado adicionando um Layer Chunk do tipo Tilemap (type=2) e um Slice Chunk (0x2022)
    const customArr = Array.from(validBytes);
    // Muda o layerType do primeiro chunk de camada (ou anexa um Slice Chunk extra no primeiro frame)
    // Vamos criar um binário mínimo com 1 frame contendo 1 Tilemap Layer (type=2) e 1 Slice Chunk (0x2022)
    const layerChunk: number[] = [
      28, 0, 0, 0, // chunk size = 28
      ASE_CHUNK_LAYER & 0xff, (ASE_CHUNK_LAYER >>> 8) & 0xff,
      1, 0, // flags = visible
      2, 0, // layerType = 2 (Tilemap!)
      0, 0, 0, 0, 0, 0, 0, 0,
      255, 0, 0, 0,
      4, 0, 0x54, 0x69, 0x6c, 0x65, // "Tile"
    ];
    const sliceChunk: number[] = [
      10, 0, 0, 0, // chunk size = 10
      ASE_CHUNK_SLICE & 0xff, (ASE_CHUNK_SLICE >>> 8) & 0xff,
      0, 0, 0, 0,
    ];

    const frameSize = 16 + layerChunk.length + sliceChunk.length;
    const fileSize = 128 + frameSize;
    const header = new Array<number>(128).fill(0);
    header[0] = fileSize & 0xff;
    header[4] = ASE_FILE_MAGIC & 0xff;
    header[5] = (ASE_FILE_MAGIC >>> 8) & 0xff;
    header[6] = 1; // 1 frame
    header[8] = 8; // width = 8
    header[10] = 8; // height = 8
    header[12] = 32; // 32 bpp

    const frameHeader: number[] = [
      frameSize & 0xff, 0, 0, 0,
      ASE_FRAME_MAGIC & 0xff, (ASE_FRAME_MAGIC >>> 8) & 0xff,
      2, 0, // 2 chunks
      100, 0,
      0, 0,
      2, 0, 0, 0,
    ];

    const fullBytes = new Uint8Array([
      ...header,
      ...frameHeader,
      ...layerChunk,
      ...sliceChunk,
    ]);
    void customArr;

    const result = importAsepriteBinary(fullBytes, 'Mapa_Com_Tilemap');
    expect(result.unsupportedFeatures).toContain('Tilemap Layer (0x2004 type=2)');
    expect(result.unsupportedFeatures).toContain('Slice Chunk (0x2022)');
    expect(result.warnings.length).toBeGreaterThanOrEqual(2);
  });
});
