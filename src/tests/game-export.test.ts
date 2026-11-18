import { beforeEach, describe, expect, it } from 'vitest';
import { getOrCreateCel } from '../core/document/spriteDocument';
import { inspectGifBinary } from '../core/io/gifCodec';
import { decodePng } from '../core/io/pngCodec';
import type { SpritesheetMetadata } from '../core/io/spritesheetExporter';
import { getPixel, setPixel } from '../core/raster/pixelBuffer';
import {
  getExportedGifFromLocalVault,
  getExportedJsonFromLocalVault,
  getExportedPngFromLocalVault,
} from '../services/tauriBridge';
import { getCurrentDocument, useEditorStore } from '../store/editorStore';

const RED = { r: 255, g: 30, b: 30, a: 255 };
const GREEN = { r: 30, g: 240, b: 60, a: 255 };
const BLUE = { r: 40, g: 100, b: 255, a: 255 };
const GOLD = { r: 245, g: 158, b: 11, a: 255 };
const TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };

describe('FASE 9 — Exportação para Jogos: Spritesheets, Metadados JSON, GIF89a e Sequência PNG', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Heroi_Export',
      width: 16,
      height: 16,
    });

    // Configura 4 frames com durações distintas (80ms, 120ms, 100ms, 160ms) e pixels de marcação em (0,0)
    const store = useEditorStore.getState();
    const f1Id = store.activeFrameId;
    store.setFrameDuration(f1Id, 80);

    useEditorStore.getState().addFrame();
    const f2Id = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setFrameDuration(f2Id, 120);

    useEditorStore.getState().addFrame();
    const f3Id = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setFrameDuration(f3Id, 100);

    useEditorStore.getState().addFrame();
    const f4Id = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setFrameDuration(f4Id, 160);

    const doc = getCurrentDocument();
    const layerId = useEditorStore.getState().activeLayerId;
    setPixel(getOrCreateCel(doc, layerId, f1Id).buffer, 0, 0, RED);
    setPixel(getOrCreateCel(doc, layerId, f2Id).buffer, 0, 0, GREEN);
    setPixel(getOrCreateCel(doc, layerId, f3Id).buffer, 0, 0, BLUE);
    setPixel(getOrCreateCel(doc, layerId, f4Id).buffer, 0, 0, GOLD);

    useEditorStore.getState().addAnimationTag({
      name: 'walk',
      fromFrameIndex: 0,
      toFrameIndex: 3,
      direction: 'forward',
    });
  });

  it('exporta Spritesheet em grade 2x2 com padding/spacing, preservando transparência, alinhamento e JSON para Godot/Unity/Unreal (RF-085..RF-092)', async () => {
    // 4 frames 16x16 em grade de 2 colunas com padding=2 e spacing=4:
    // Largura = 2*2 + 2*16 + 1*4 = 40px | Altura = 2*2 + 2*16 + 1*4 = 40px
    const res = await useEditorStore.getState().exportSpritesheetBundle(
      {
        layoutMode: 'grid',
        columns: 2,
        padding: 2,
        spacing: 4,
        scale: 1,
        enginePreset: 'godot_spriteframes',
      },
      'Heroi_Sheet'
    );

    expect(res.ok).toBe(true);
    expect(res.pngPath).toBe('Heroi_Sheet.png');
    expect(res.jsonPath).toBe('Heroi_Sheet.json');

    const pngBytes = getExportedPngFromLocalVault('Heroi_Sheet.png');
    const jsonStr = getExportedJsonFromLocalVault('Heroi_Sheet.json');
    expect(pngBytes).toBeDefined();
    expect(jsonStr).toBeDefined();

    // Decodifica o PNG do Spritesheet e verifica cada slot e a transparência do padding/spacing
    const decodedSheet = decodePng(pngBytes!);
    expect(decodedSheet.width).toBe(40);
    expect(decodedSheet.height).toBe(40);

    // Padding (0,0) e Spacing (19, 2) devem ser 100% transparentes
    expect(getPixel(decodedSheet, 0, 0)).toEqual(TRANSPARENT);
    expect(getPixel(decodedSheet, 19, 2)).toEqual(TRANSPARENT);

    // Verifica o pixel (0,0) de cada um dos 4 frames dentro da folha:
    // Frame #1 em (2, 2) = RED
    expect(getPixel(decodedSheet, 2, 2)).toEqual(RED);
    // Frame #2 em (2 + 16 + 4 = 22, 2) = GREEN
    expect(getPixel(decodedSheet, 22, 2)).toEqual(GREEN);
    // Frame #3 em (2, 22) = BLUE
    expect(getPixel(decodedSheet, 2, 22)).toEqual(BLUE);
    // Frame #4 em (22, 22) = GOLD
    expect(getPixel(decodedSheet, 22, 22)).toEqual(GOLD);

    // Verifica os metadados JSON e o preset Godot 4.x
    const meta = JSON.parse(jsonStr!) as SpritesheetMetadata;
    expect(meta.meta.size).toEqual({ w: 40, h: 40 });
    expect(meta.frames.map((f) => f.duration)).toEqual([80, 120, 100, 160]);
    expect(meta.engineIntegration?.targetEngine).toBe('Godot 4.x');
    expect(meta.engineIntegration?.filterMode).toBe('Nearest / Point (no filter)');
    expect(meta.engineIntegration?.animations.some((a) => a.name === 'walk')).toBe(true);
  });

  it('exporta GIF89a animado preservando todos os frames, loop e durações em centésimos de segundo (RF-084, RF-088)', async () => {
    const gifRes = await useEditorStore
      .getState()
      .exportAnimatedGif('Heroi_Animado.gif');
    expect(gifRes.ok).toBe(true);

    const gifBytes = getExportedGifFromLocalVault('Heroi_Animado.gif');
    expect(gifBytes).toBeDefined();

    const inspection = inspectGifBinary(gifBytes!);
    expect(inspection.signature).toBe('GIF89a');
    expect(inspection.width).toBe(16);
    expect(inspection.height).toBe(16);
    expect(inspection.frameCount).toBe(4);
    expect(inspection.loopEnabled).toBe(true);
    // Durações [80ms, 120ms, 100ms, 160ms] => [8cs, 12cs, 10cs, 16cs]
    expect(inspection.frameDelaysCs).toEqual([8, 12, 10, 16]);
  });

  it('exporta sequência numerada de arquivos PNG (RF-083)', async () => {
    const seqRes = await useEditorStore.getState().exportPngSequenceFiles(2);
    expect(seqRes.ok).toBe(true);
    expect(seqRes.items).toHaveLength(4);
    expect(seqRes.items?.[0]?.fileName).toBe('Heroi_Export_001.png');
    expect(seqRes.items?.[3]?.fileName).toBe('Heroi_Export_004.png');

    // Escala 2x de 16x16 => 32x32
    const frame4Decoded = decodePng(seqRes.items![3]!.pngBytes);
    expect(frame4Decoded.width).toBe(32);
    expect(frame4Decoded.height).toBe(32);
    expect(getPixel(frame4Decoded, 0, 0)).toEqual(GOLD);
    expect(getPixel(frame4Decoded, 1, 1)).toEqual(GOLD);
  });
});
