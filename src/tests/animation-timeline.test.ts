import { beforeEach, describe, expect, it } from 'vitest';
import { hasCelContent } from '../core/animation/animationEngine';
import { getOrCreateCel } from '../core/document/spriteDocument';
import { getPixel } from '../core/raster/pixelBuffer';
import {
  getCompositedPixelBuffer,
  getCurrentDocument,
  getOnionSkinPixelBuffer,
  useEditorStore,
} from '../store/editorStore';

const RED = { r: 255, g: 40, b: 40, a: 255 };
const BLUE = { r: 40, g: 120, b: 255, a: 255 };
const TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };

describe('FASE 5 — Timeline, Ciclo de Caminhada Manual, Reprodução e Persistência', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Caminhada_Heroi',
      width: 16,
      height: 16,
    });
  });

  it('cria manualmente uma caminhada de 4 frames, reproduz em loop e salva/reabre integralmente', async () => {
    const store = useEditorStore.getState();
    store.setActiveTool('pencil');
    store.setPrimaryColor(RED);

    // Frame 1: Pé na posição (4, 14), duração 80ms
    const f1Id = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setFrameDuration(f1Id, 80);
    useEditorStore.getState().paintPixelAt(4, 14, 'primary');

    // Frame 2: Pé avança para (6, 14), duração 100ms
    useEditorStore.getState().addFrame();
    const f2Id = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setFrameDuration(f2Id, 100);
    useEditorStore.getState().paintPixelAt(6, 14, 'primary');

    // Frame 3: Pé avança para (8, 13), duração 80ms
    useEditorStore.getState().addFrame();
    const f3Id = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setFrameDuration(f3Id, 80);
    useEditorStore.getState().paintPixelAt(8, 13, 'primary');

    // Frame 4: Pé retorna para (6, 14), duração 120ms
    useEditorStore.getState().addFrame();
    const f4Id = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setFrameDuration(f4Id, 120);
    useEditorStore.getState().paintPixelAt(6, 14, 'primary');

    expect(useEditorStore.getState().frames).toHaveLength(4);
    const layerId = useEditorStore.getState().activeLayerId;
    expect(hasCelContent(getCurrentDocument(), layerId, f1Id)).toBe(true);
    expect(hasCelContent(getCurrentDocument(), layerId, f3Id)).toBe(true);

    // Reinicia a reprodução no Frame 1 e avança frame a frame verificando a composição
    useEditorStore.getState().restartPlayback();
    expect(useEditorStore.getState().activeFrameId).toBe(f1Id);
    expect(getPixel(getCompositedPixelBuffer(), 4, 14)).toEqual(RED);

    useEditorStore.getState().advancePlaybackTick();
    expect(useEditorStore.getState().activeFrameId).toBe(f2Id);
    expect(getPixel(getCompositedPixelBuffer(), 6, 14)).toEqual(RED);

    useEditorStore.getState().advancePlaybackTick();
    expect(useEditorStore.getState().activeFrameId).toBe(f3Id);
    expect(getPixel(getCompositedPixelBuffer(), 8, 13)).toEqual(RED);

    useEditorStore.getState().advancePlaybackTick();
    expect(useEditorStore.getState().activeFrameId).toBe(f4Id);

    // Em loop, o próximo tick retorna ao Frame 1
    useEditorStore.getState().advancePlaybackTick();
    expect(useEditorStore.getState().activeFrameId).toBe(f1Id);

    // Salva e reabre para comprovar persistência integral da animação
    await useEditorStore.getState().saveProjectAs('Caminhada_Heroi.pxforge');
    await useEditorStore.getState().createNewProject({
      name: 'Outro',
      width: 8,
      height: 8,
    });
    const reopen = await useEditorStore
      .getState()
      .openProjectFromPath('Caminhada_Heroi.pxforge');
    expect(reopen.ok).toBe(true);
    expect(useEditorStore.getState().frames).toHaveLength(4);
    expect(useEditorStore.getState().frames[2]?.durationMs).toBe(80);
    expect(useEditorStore.getState().frames[3]?.durationMs).toBe(120);
  });

  it('executa reprodução Reverse e Ping-Pong restrita a uma Tag de Animação (RF-074, RF-075)', () => {
    // Cria 4 frames no total (índices 0, 1, 2, 3)
    useEditorStore.getState().addFrame();
    useEditorStore.getState().addFrame();
    useEditorStore.getState().addFrame();

    const frames = useEditorStore.getState().frames;
    expect(frames).toHaveLength(4);

    // Cria uma tag "step" apenas para os frames de índice 1 a 3 (#2, #3, #4) em modo pingpong
    useEditorStore.getState().addAnimationTag({
      name: 'step',
      fromFrameIndex: 1,
      toFrameIndex: 3,
      direction: 'pingpong',
    });

    // Posiciona no início da tag (índice 1)
    expect(useEditorStore.getState().activeFrameId).toBe(frames[1]!.id);

    // Ping-pong dentro de [1..3]: 1 -> 2 -> 3 -> 2 -> 1 -> 2
    useEditorStore.getState().advancePlaybackTick();
    expect(useEditorStore.getState().activeFrameId).toBe(frames[2]!.id);

    useEditorStore.getState().advancePlaybackTick();
    expect(useEditorStore.getState().activeFrameId).toBe(frames[3]!.id);

    useEditorStore.getState().advancePlaybackTick();
    expect(useEditorStore.getState().activeFrameId).toBe(frames[2]!.id);

    useEditorStore.getState().advancePlaybackTick();
    expect(useEditorStore.getState().activeFrameId).toBe(frames[1]!.id);

    useEditorStore.getState().advancePlaybackTick();
    expect(useEditorStore.getState().activeFrameId).toBe(frames[2]!.id);
  });

  it('renderiza Onion Skinning translúcido para frames anteriores e posteriores sem alterar o Cel ativo (RF-072, RF-073)', () => {
    const store = useEditorStore.getState();
    store.setActiveTool('pencil');
    store.setPrimaryColor(RED);

    // Frame 1: pixel em (2, 2)
    store.paintPixelAt(2, 2, 'primary');

    // Frame 2: pixel em (5, 5)
    useEditorStore.getState().addFrame();
    const f2Id = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().paintPixelAt(5, 5, 'primary');

    // Frame 3: pixel em (9, 9)
    useEditorStore.getState().addFrame();
    useEditorStore.getState().setPrimaryColor(BLUE);
    useEditorStore.getState().paintPixelAt(9, 9, 'primary');

    // Seleciona o Frame 2 e ativa Onion Skin (-1 / +1)
    useEditorStore.getState().selectFrame(f2Id);
    useEditorStore.getState().setOnionSkinConfig({
      enabled: true,
      prevFrames: 1,
      nextFrames: 1,
      baseOpacity: 40,
      tintMode: 'tinted',
    });

    const onionBuf = getOnionSkinPixelBuffer();
    // O Onion Skin deve ter pixels translúcidos em (2,2) [do Frame 1] e em (9,9) [do Frame 3]
    const prevGhost = getPixel(onionBuf, 2, 2);
    const nextGhost = getPixel(onionBuf, 9, 9);
    expect(prevGhost.a).toBeGreaterThan(0);
    expect(prevGhost.a).toBeLessThan(255);
    expect(nextGhost.a).toBeGreaterThan(0);
    expect(nextGhost.a).toBeLessThan(255);

    // E o Cel real do Frame 2 continua tendo apenas (5,5) e sendo transparente em (2,2) e (9,9)
    const f2Cel = getOrCreateCel(
      getCurrentDocument(),
      useEditorStore.getState().activeLayerId,
      f2Id
    );
    expect(getPixel(f2Cel.buffer, 2, 2)).toEqual(TRANSPARENT);
    expect(getPixel(f2Cel.buffer, 9, 9)).toEqual(TRANSPARENT);
    expect(getPixel(f2Cel.buffer, 5, 5)).toEqual(RED);
  });

  it('reordena frames, copia/cola Cels entre frames com Undo/Redo e altera duração em lote (RF-067, RF-077, RF-078)', () => {
    const f1Id = useEditorStore.getState().activeFrameId;
    useEditorStore.getState().setPrimaryColor(BLUE);
    useEditorStore.getState().paintPixelAt(3, 3, 'primary');

    // Copia o Cel do Frame 1
    expect(useEditorStore.getState().copyActiveCel()).toBe(true);

    // Cria Frame 2 e cola o Cel nele
    useEditorStore.getState().addFrame();
    const f2Id = useEditorStore.getState().activeFrameId;
    expect(useEditorStore.getState().pasteToActiveCel()).toBe(true);
    expect(getPixel(getCompositedPixelBuffer(), 3, 3)).toEqual(BLUE);

    // Undo da colagem limpa o Frame 2 de volta ao estado transparente
    useEditorStore.getState().undo();
    expect(getPixel(getCompositedPixelBuffer(), 3, 3)).toEqual(TRANSPARENT);

    // Move o Frame 2 para a esquerda (torna-se o primeiro frame)
    useEditorStore.getState().moveFrameOrder(f2Id, 'left');
    expect(useEditorStore.getState().frames[0]?.id).toBe(f2Id);
    expect(useEditorStore.getState().frames[1]?.id).toBe(f1Id);

    // Alteração de duração em lote para [f1Id, f2Id]
    useEditorStore.getState().setBatchFrameDuration(250, [f1Id, f2Id]);
    expect(useEditorStore.getState().frames[0]?.durationMs).toBe(250);
    expect(useEditorStore.getState().frames[1]?.durationMs).toBe(250);
  });
});
