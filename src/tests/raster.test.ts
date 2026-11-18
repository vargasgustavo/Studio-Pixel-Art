import { beforeEach, describe, expect, it } from 'vitest';
import {
  clampPointToCanvas,
  pixelToScreenRect,
  screenToPixel,
  zoomToScale,
} from '../core/geometry/coordinates';
import {
  drawBresenhamLine,
  drawEllipse,
  drawRectangle,
  floodFillIterative,
  plotBresenhamLinePoints,
  plotEllipsePoints,
} from '../core/raster/algorithms';
import {
  applySubBuffer,
  createPixelBuffer,
  extractSubBuffer,
  getPixel,
  mergeDirtyRects,
  setPixel,
  stampBrush,
} from '../core/raster/pixelBuffer';
import {
  getActivePixelBuffer,
  getOverlayPixelBuffer,
  useEditorStore,
} from '../store/editorStore';

const RED = { r: 255, g: 0, b: 0, a: 255 };
const GREEN = { r: 0, g: 255, b: 0, a: 255 };
const BLUE = { r: 0, g: 0, b: 255, a: 255 };
const TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };

describe('FASE 2 — PixelBuffer e Regiões Sujas (DirtyRect / SubBuffer)', () => {
  it('cria buffer RGBA validado e rejeita dimensões inválidas', () => {
    const buf = createPixelBuffer(16, 8);
    expect(buf.width).toBe(16);
    expect(buf.height).toBe(8);
    expect(buf.data.length).toBe(16 * 8 * 4);

    expect(() => createPixelBuffer(0, 16)).toThrow();
    expect(() => createPixelBuffer(-4, 16)).toThrow();
    expect(() => createPixelBuffer(4096, 16)).toThrow();
    expect(() => createPixelBuffer(4, 4, new Uint8ClampedArray(10))).toThrow();
  });

  it('lê e escreve pixels respeitando limites sem afetar pixels vizinhos', () => {
    const buf = createPixelBuffer(8, 8);
    const dirty = setPixel(buf, 3, 4, RED);
    expect(dirty).toEqual({ x: 3, y: 4, width: 1, height: 1 });
    expect(getPixel(buf, 3, 4)).toEqual(RED);
    expect(getPixel(buf, 2, 4)).toEqual(TRANSPARENT);
    expect(getPixel(buf, 4, 4)).toEqual(TRANSPARENT);
    expect(getPixel(buf, 3, 3)).toEqual(TRANSPARENT);
    expect(getPixel(buf, 3, 5)).toEqual(TRANSPARENT);

    // Escrever a mesma cor novamente retorna null (zero região suja)
    expect(setPixel(buf, 3, 4, RED)).toBeNull();

    // Coordenadas fora do limite são ignoradas com segurança
    expect(setPixel(buf, -1, 0, RED)).toBeNull();
    expect(setPixel(buf, 8, 8, RED)).toBeNull();
    expect(getPixel(buf, 99, 99)).toEqual(TRANSPARENT);
  });

  it('extrai e restaura sub-retângulos (extractSubBuffer / applySubBuffer) com precisão bit-a-bit', () => {
    const buf = createPixelBuffer(10, 10);
    const rect = stampBrush(buf, 4, 4, 3, GREEN);
    expect(rect).toEqual({ x: 3, y: 3, width: 3, height: 3 });

    const patchBefore = extractSubBuffer(buf, rect!);
    expect(patchBefore.length).toBe(3 * 3 * 4);

    // Modifica a região para azul
    stampBrush(buf, 4, 4, 3, BLUE);
    expect(getPixel(buf, 4, 4)).toEqual(BLUE);

    // Restaura o sub-buffer anterior
    applySubBuffer(buf, rect!, patchBefore);
    expect(getPixel(buf, 4, 4)).toEqual(GREEN);
    expect(getPixel(buf, 3, 3)).toEqual(GREEN);
    expect(getPixel(buf, 5, 5)).toEqual(GREEN);
  });

  it('une regiões sujas corretamente via mergeDirtyRects', () => {
    const r1 = { x: 2, y: 3, width: 2, height: 2 };
    const r2 = { x: 6, y: 1, width: 3, height: 4 };
    expect(mergeDirtyRects(r1, r2)).toEqual({
      x: 2,
      y: 1,
      width: 7,
      height: 4,
    });
  });
});

describe('FASE 2 — Coordenadas Determinísticas (screenToPixel / pixelToScreenRect)', () => {
  it('mapeia coordenadas da tela para coordenadas inteiras de pixel em diferentes níveis de zoom', () => {
    // Canvas 32x32 em zoom 1000% (escala 10x => 320x320 px na tela) posicionado em (100, 50)
    const scale = zoomToScale(1000);
    expect(scale).toBe(10);

    const mapped = screenToPixel({
      clientX: 100 + 75, // pixel X = floor(75 / 10) = 7
      clientY: 50 + 129, // pixel Y = floor(129 / 10) = 12
      canvasLeft: 100,
      canvasTop: 50,
      canvasDisplayWidth: 320,
      canvasDisplayHeight: 320,
      spriteWidth: 32,
      spriteHeight: 32,
    });

    expect(mapped).not.toBeNull();
    expect(mapped!.inBounds).toBe(true);
    expect(mapped!.point).toEqual({ x: 7, y: 12 });

    const screenRect = pixelToScreenRect(7, 12, scale);
    expect(screenRect).toEqual({ left: 70, top: 120, width: 10, height: 10 });
  });

  it('identifica coordenadas fora do canvas e fornece clampedPoint seguro', () => {
    const out = screenToPixel({
      clientX: 50, // antes de canvasLeft (100)
      clientY: 400, // depois de canvasTop + height (50 + 160)
      canvasLeft: 100,
      canvasTop: 50,
      canvasDisplayWidth: 160,
      canvasDisplayHeight: 160,
      spriteWidth: 16,
      spriteHeight: 16,
    });

    expect(out!.inBounds).toBe(false);
    expect(out!.clampedPoint).toEqual({ x: 0, y: 15 });
    expect(clampPointToCanvas({ x: -10, y: 99 }, 16, 16)).toEqual({ x: 0, y: 15 });
  });
});

describe('FASE 2 — Algoritmos Geométricos de Rasterização (Bresenham, Retângulo, Elipse, Flood Fill)', () => {
  it('desenha linha de Bresenham contínua em múltiplos octantes sem falhas', () => {
    const pts = plotBresenhamLinePoints(1, 1, 5, 3);
    expect(pts[0]).toEqual({ x: 1, y: 1 });
    expect(pts[pts.length - 1]).toEqual({ x: 5, y: 3 });
    expect(pts.length).toBe(5);

    // Verifica continuidade máxima (distância de Chebyshev entre pontos consecutivos === 1)
    for (let i = 1; i < pts.length; i++) {
      const dx = Math.abs(pts[i]!.x - pts[i - 1]!.x);
      const dy = Math.abs(pts[i]!.y - pts[i - 1]!.y);
      expect(Math.max(dx, dy)).toBe(1);
    }

    const buf = createPixelBuffer(8, 8);
    const dirty = drawBresenhamLine(buf, 5, 5, 1, 1, RED);
    expect(dirty).toEqual({ x: 1, y: 1, width: 5, height: 5 });
    for (let k = 1; k <= 5; k++) {
      expect(getPixel(buf, k, k)).toEqual(RED);
    }
  });

  it('desenha retângulo em contorno e preenchido com precisão exata', () => {
    const buf = createPixelBuffer(10, 10);
    const dirtyOutline = drawRectangle(buf, 2, 2, 5, 4, RED, false);
    expect(dirtyOutline).toEqual({ x: 2, y: 2, width: 4, height: 3 });

    // Bordas devem ser vermelhas e o centro (3,3) e (4,3) transparente
    expect(getPixel(buf, 2, 2)).toEqual(RED);
    expect(getPixel(buf, 5, 4)).toEqual(RED);
    expect(getPixel(buf, 3, 3)).toEqual(TRANSPARENT);
    expect(getPixel(buf, 4, 3)).toEqual(TRANSPARENT);

    // Agora preenchido
    drawRectangle(buf, 2, 2, 5, 4, GREEN, true);
    expect(getPixel(buf, 3, 3)).toEqual(GREEN);
    expect(getPixel(buf, 4, 3)).toEqual(GREEN);
  });

  it('rasteriza elipse simétrica nos 4 quadrantes (contorno e preenchida)', () => {
    const pts = plotEllipsePoints(2, 2, 8, 6, false);
    const set = new Set(pts.map((p) => `${p.x},${p.y}`));

    // Centro da caixa (2..8, 2..6) é (5, 4); para cada ponto (x, y), o espelho (10-x, 8-y) deve existir
    for (const pt of pts) {
      expect(set.has(`${10 - pt.x},${8 - pt.y}`)).toBe(true);
    }

    const buf = createPixelBuffer(12, 12);
    const dirty = drawEllipse(buf, 2, 2, 8, 6, BLUE, true);
    expect(dirty).toEqual({ x: 2, y: 2, width: 7, height: 5 });
    expect(getPixel(buf, 5, 4)).toEqual(BLUE);
  });

  it('executa flood fill iterativo respeitando fronteiras fechadas e suportando 512x512 sem recursão', () => {
    const buf = createPixelBuffer(10, 10);
    // Desenha uma caixa fechada de 1px de (2,2) a (6,6)
    drawRectangle(buf, 2, 2, 6, 6, RED, false);

    // Preenche o interior em (4,4) com VERDE
    const dirty = floodFillIterative(buf, 4, 4, GREEN);
    expect(dirty).toEqual({ x: 3, y: 3, width: 3, height: 3 });

    // Interior deve ser verde, borda vermelha, exterior transparente
    expect(getPixel(buf, 3, 3)).toEqual(GREEN);
    expect(getPixel(buf, 5, 5)).toEqual(GREEN);
    expect(getPixel(buf, 2, 2)).toEqual(RED);
    expect(getPixel(buf, 1, 1)).toEqual(TRANSPARENT);

    // Repetir flood fill com a mesma cor retorna null
    expect(floodFillIterative(buf, 4, 4, GREEN)).toBeNull();

    // Teste de estresse em 512x512 (262.144 pixels) para comprovar ausência de stack overflow
    const largeBuf = createPixelBuffer(512, 512);
    const largeDirty = floodFillIterative(largeBuf, 0, 0, BLUE);
    expect(largeDirty).toEqual({ x: 0, y: 0, width: 512, height: 512 });
    expect(getPixel(largeBuf, 511, 511)).toEqual(BLUE);
  });
});

describe('FASE 2 — Integração de Ferramentas e Overlays Temporários na EditorStore', () => {
  beforeEach(async () => {
    await useEditorStore.getState().createNewProject({
      name: 'Teste_Raster_Store',
      width: 16,
      height: 16,
    });
  });

  it('interpola traço contínuo do lápis com Bresenham durante movimento rápido do mouse', () => {
    const store = useEditorStore.getState();
    store.setActiveTool('pencil');
    store.setPrimaryColor(RED);

    // Movimento rápido de (1,1) direto para (6,1)
    store.beginToolInteraction(1, 1, 'primary');
    store.updateToolInteraction(6, 1);
    store.commitToolInteraction(6, 1);

    const activeBuf = getActivePixelBuffer();
    for (let x = 1; x <= 6; x++) {
      expect(getPixel(activeBuf, x, 1)).toEqual(RED);
    }
  });

  it('renderiza formas geométricas (linha/retângulo/elipse) no overlay temporário antes de consolidar no buffer real', () => {
    const store = useEditorStore.getState();
    store.setActiveTool('rectangle');
    store.setShapeFilled(false);
    store.setPrimaryColor(GREEN);

    // Inicia arrasto de (2,2) até (5,5) sem soltar o botão
    store.beginToolInteraction(2, 2, 'primary');
    store.updateToolInteraction(5, 5);

    // Enquanto arrasta, o pixel está no overlayBuffer, mas AINDA NÃO no activePixelBuffer!
    expect(getPixel(getOverlayPixelBuffer(), 2, 2)).toEqual(GREEN);
    expect(getPixel(getOverlayPixelBuffer(), 5, 5)).toEqual(GREEN);
    expect(getPixel(getActivePixelBuffer(), 2, 2)).toEqual(TRANSPARENT);

    // Ao soltar (commit), o overlay é limpo e o retângulo é gravado no activePixelBuffer
    store.commitToolInteraction(5, 5);
    expect(getPixel(getOverlayPixelBuffer(), 2, 2)).toEqual(TRANSPARENT);
    expect(getPixel(getActivePixelBuffer(), 2, 2)).toEqual(GREEN);
    expect(getPixel(getActivePixelBuffer(), 5, 5)).toEqual(GREEN);
  });
});
