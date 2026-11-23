import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crop, Expand, Maximize2, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  pixelToScreenRect,
  screenToPixel,
  zoomToScale,
} from '../../core/geometry/coordinates';
import { extractCroppedReferenceBuffer } from '../../core/raster/imageReference';
import {
  getActiveCelBuffer,
  getOnionSkinCelBuffer,
  getOverlayCelBuffer,
  useEditorStore,
} from '../../store/editorStore';

function renderBufferToCanvas(
  canvas: HTMLCanvasElement | null,
  buffer: Uint8ClampedArray,
  width: number,
  height: number
): void {
  if (!canvas) return;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);

  if (buffer.length !== width * height * 4) return;

  try {
    if (typeof ImageData !== 'undefined') {
      const imgData = new ImageData(new Uint8ClampedArray(buffer), width, height);
      ctx.putImageData(imgData, 0, 0);
      return;
    }
  } catch {
    // Fallback para ambientes de teste JSDOM sem ImageData nativo completo
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = buffer[i + 3] ?? 0;
      if (a > 0) {
        ctx.fillStyle = `rgba(${buffer[i]}, ${buffer[i + 1]}, ${buffer[i + 2]}, ${a / 255})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

export const CanvasViewport: React.FC = () => {
  const underlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sideRefCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const onionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [isResizeOpen, setIsResizeOpen] = useState(false);
  const panOriginRef = useRef<{ clientX: number; clientY: number } | null>(null);

  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const zoom = useEditorStore((s) => s.zoom);
  const pan = useEditorStore((s) => s.pan);
  const showGrid = useEditorStore((s) => s.showGrid);
  const showOnionSkin = useEditorStore((s) => s.showOnionSkin);
  const onionSkinConfig = useEditorStore((s) => s.onionSkinConfig);
  const canvasRevision = useEditorStore((s) => s.canvasRevision);
  const overlayRevision = useEditorStore((s) => s.overlayRevision);
  const activeTool = useEditorStore((s) => s.activeTool);
  const selectionRect = useEditorStore((s) => s.selectionRect);
  const symmetryMode = useEditorStore((s) => s.symmetryMode);
  const cursorPosition = useEditorStore((s) => s.cursorPosition);
  const lastDirtyRect = useEditorStore((s) => s.lastDirtyRect);
  const referenceImage = useEditorStore((s) => s.referenceImage);
  const setReferenceDisplayMode = useEditorStore((s) => s.setReferenceDisplayMode);
  const setReferenceSourceMode = useEditorStore((s) => s.setReferenceSourceMode);
  const setReferenceCropDialogOpen = useEditorStore((s) => s.setReferenceCropDialogOpen);
  const applyReferenceAsEditableLayer = useEditorStore((s) => s.applyReferenceAsEditableLayer);
  const clearReferenceImage = useEditorStore((s) => s.clearReferenceImage);

  const [draftWidth, setDraftWidth] = useState<number>(width);
  const [draftHeight, setDraftHeight] = useState<number>(height);
  const [resizeAnchor, setResizeAnchor] = useState<'top-left' | 'center'>('top-left');

  const zoomIn = useEditorStore((s) => s.zoomIn);
  const zoomOut = useEditorStore((s) => s.zoomOut);
  const resetViewport = useEditorStore((s) => s.resetViewport);
  const panBy = useEditorStore((s) => s.panBy);
  const resizeCanvas = useEditorStore((s) => s.resizeCanvas);
  const sampleColorAt = useEditorStore((s) => s.sampleColorAt);
  const setCursorPosition = useEditorStore((s) => s.setCursorPosition);
  const beginToolInteraction = useEditorStore((s) => s.beginToolInteraction);
  const updateToolInteraction = useEditorStore((s) => s.updateToolInteraction);
  const commitToolInteraction = useEditorStore((s) => s.commitToolInteraction);
  const cancelToolInteraction = useEditorStore((s) => s.cancelToolInteraction);

  const scale = zoomToScale(zoom);
  const displayWidth = Math.max(1, Math.round(width * scale * 100) / 100);
  const displayHeight = Math.max(1, Math.round(height * scale * 100) / 100);
  const checkerCell = scale >= 2 ? Math.round(scale) : 8;

  useEffect(() => {
    setDraftWidth(width);
    setDraftHeight(height);
  }, [width, height]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      } else if (e.key === 'Escape') {
        cancelToolInteraction();
        setIsDrawing(false);
        setIsResizeOpen(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
        setIsPanning(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [cancelToolInteraction]);

  // Renderiza o buffer de Onion Skin (frames anteriores/posteriores)
  useEffect(() => {
    renderBufferToCanvas(onionCanvasRef.current, getOnionSkinCelBuffer(), width, height);
  }, [width, height, canvasRevision, showOnionSkin, onionSkinConfig]);

  // Renderiza o buffer principal do Frame Ativo
  useEffect(() => {
    renderBufferToCanvas(canvasRef.current, getActiveCelBuffer(), width, height);
  }, [width, height, canvasRevision]);

  // Renderiza o overlay temporário não destrutivo (Linha, Retângulo, Elipse)
  useEffect(() => {
    renderBufferToCanvas(overlayCanvasRef.current, getOverlayCelBuffer(), width, height);
  }, [width, height, overlayRevision]);

  const activeRefBuffer = useMemo(() => {
    if (referenceImage.sourceMode === 'original') {
      if (!referenceImage.originalBuffer) return null;
      if (referenceImage.effectiveCropRect) {
        return extractCroppedReferenceBuffer(
          referenceImage.originalBuffer,
          referenceImage.effectiveCropRect
        );
      }
      return referenceImage.originalBuffer;
    }
    return referenceImage.pixelatedBuffer;
  }, [
    referenceImage.sourceMode,
    referenceImage.originalBuffer,
    referenceImage.effectiveCropRect,
    referenceImage.pixelatedBuffer,
  ]);

  const showUnderlayRef =
    referenceImage.hasReference &&
    activeRefBuffer !== null &&
    (referenceImage.displayMode === 'underlay' || referenceImage.displayMode === 'both');

  const showSideBySideRef =
    referenceImage.hasReference &&
    activeRefBuffer !== null &&
    (referenceImage.displayMode === 'side_by_side' || referenceImage.displayMode === 'both');

  useEffect(() => {
    if (!showUnderlayRef || !activeRefBuffer) return;
    renderBufferToCanvas(
      underlayCanvasRef.current,
      activeRefBuffer.data,
      activeRefBuffer.width,
      activeRefBuffer.height
    );
  }, [showUnderlayRef, activeRefBuffer, referenceImage]);

  useEffect(() => {
    if (!showSideBySideRef || !activeRefBuffer) return;
    renderBufferToCanvas(
      sideRefCanvasRef.current,
      activeRefBuffer.data,
      activeRefBuffer.width,
      activeRefBuffer.height
    );
  }, [showSideBySideRef, activeRefBuffer, referenceImage]);

  const computeCoords = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      return screenToPixel({
        clientX,
        clientY,
        canvasLeft: rect.left,
        canvasTop: rect.top,
        canvasDisplayWidth: rect.width,
        canvasDisplayHeight: rect.height,
        spriteWidth: width,
        spriteHeight: height,
      });
    },
    [width, height]
  );

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 1 || spacePressed) {
      e.preventDefault();
      setIsPanning(true);
      panOriginRef.current = { clientX: e.clientX, clientY: e.clientY };
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPanning && panOriginRef.current) {
      const dx = e.clientX - panOriginRef.current.clientX;
      const dy = e.clientY - panOriginRef.current.clientY;
      panOriginRef.current = { clientX: e.clientX, clientY: e.clientY };
      panBy(dx, dy);
    }
  };

  const handleStagePointerUp = () => {
    if (isPanning) {
      setIsPanning(false);
      panOriginRef.current = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();

    if (e.button === 1 || spacePressed) {
      setIsPanning(true);
      panOriginRef.current = { clientX: e.clientX, clientY: e.clientY };
      return;
    }

    const mapped = computeCoords(e.clientX, e.clientY);
    if (!mapped || !mapped.inBounds) return;

    const btn: 'primary' | 'secondary' = e.button === 2 ? 'secondary' : 'primary';

    // Conta-gotas rápido com Alt + Clique sem trocar a ferramenta ativa
    if (e.altKey) {
      sampleColorAt(mapped.point.x, mapped.point.y, btn);
      return;
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignora em ambientes sintéticos (JSDOM) sem setPointerCapture
    }

    setIsDrawing(true);
    setCursorPosition(mapped.point);
    beginToolInteraction(mapped.point.x, mapped.point.y, btn);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPanning && panOriginRef.current) {
      const dx = e.clientX - panOriginRef.current.clientX;
      const dy = e.clientY - panOriginRef.current.clientY;
      panOriginRef.current = { clientX: e.clientX, clientY: e.clientY };
      panBy(dx, dy);
      return;
    }

    const mapped = computeCoords(e.clientX, e.clientY);
    if (!mapped) {
      setCursorPosition(null);
      return;
    }

    setCursorPosition(mapped.inBounds ? mapped.point : null);

    if (isDrawing) {
      const targetPt = mapped.inBounds ? mapped.point : mapped.clampedPoint;
      updateToolInteraction(targetPt.x, targetPt.y);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignora JSDOM
    }

    if (isPanning) {
      setIsPanning(false);
      panOriginRef.current = null;
      return;
    }

    if (isDrawing) {
      const mapped = computeCoords(e.clientX, e.clientY);
      const endPt = mapped
        ? mapped.inBounds
          ? mapped.point
          : mapped.clampedPoint
        : undefined;
      commitToolInteraction(endPt?.x, endPt?.y);
      setIsDrawing(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY < 0) {
      zoomIn();
    } else if (e.deltaY > 0) {
      zoomOut();
    }
  };

  const handleApplyResize = (e: React.FormEvent) => {
    e.preventDefault();
    const res = resizeCanvas(draftWidth, draftHeight, resizeAnchor);
    if (res.ok) {
      setIsResizeOpen(false);
    }
  };

  const cursorRect = cursorPosition
    ? pixelToScreenRect(cursorPosition.x, cursorPosition.y, scale)
    : null;

  return (
    <section
      className="pf-viewport"
      aria-label="Viewport do Canvas de Pixel Art"
      onWheel={handleWheel}
    >
      <div className="pf-viewport__hud">
        <div className="pf-viewport__pill">
          <span>
            Canvas: <strong>{width}×{height}</strong>
          </span>
          <button
            type="button"
            className={`pf-mini-btn ${isResizeOpen ? 'pf-mini-btn--active' : ''}`}
            onClick={() => setIsResizeOpen(!isResizeOpen)}
            title="Expandir ou redimensionar o tamanho do quadro (ex.: 50×50 para 75×75) preservando a arte"
            aria-label="Redimensionar Canvas"
            data-testid="toggle-resize-canvas-btn"
          >
            <Expand size={11} />
            <span>Expandir / W×H</span>
          </button>

          {isResizeOpen && (
            <form
              onSubmit={handleApplyResize}
              className="pf-inline-resize-form"
              data-testid="inline-resize-canvas-form"
            >
              <input
                type="number"
                min={1}
                max={2048}
                className="pf-input pf-input--compact"
                aria-label="Nova largura do canvas"
                value={draftWidth}
                onChange={(e) => setDraftWidth(Number(e.target.value))}
              />
              <span>×</span>
              <input
                type="number"
                min={1}
                max={2048}
                className="pf-input pf-input--compact"
                aria-label="Nova altura do canvas"
                value={draftHeight}
                onChange={(e) => setDraftHeight(Number(e.target.value))}
              />
              <select
                className="pf-select"
                aria-label="Âncora de redimensionamento"
                value={resizeAnchor}
                onChange={(e) => setResizeAnchor(e.target.value as 'top-left' | 'center')}
              >
                <option value="top-left">Topo-Esq (0,0)</option>
                <option value="center">Centralizar</option>
              </select>
              <button
                type="submit"
                className="pf-mini-btn pf-mini-btn--active"
                aria-label="Confirmar novo tamanho do canvas"
                title="Aplicar novo tamanho de canvas (reversível com Ctrl+Z)"
              >
                <Check size={12} />
                <span>Aplicar</span>
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => setIsResizeOpen(false)}
                aria-label="Cancelar redimensionamento"
              >
                <X size={12} />
              </button>
            </form>
          )}

          <span className="pf-viewport__sep">•</span>
          <span>
            Zoom: <strong>{zoom}%</strong> ({scale}x)
          </span>
          <span className="pf-viewport__sep">•</span>
          <span>
            Pan: <strong>{pan.x},{pan.y}</strong>
          </span>
          {lastDirtyRect && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span data-testid="dirty-rect-readout">
                DirtyRect: {lastDirtyRect.x},{lastDirtyRect.y} ({lastDirtyRect.width}×
                {lastDirtyRect.height})
              </span>
            </>
          )}
          {showOnionSkin && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span className="pf-viewport__tag">
                Onion Skin (-{onionSkinConfig.prevFrames}/+{onionSkinConfig.nextFrames})
              </span>
            </>
          )}
          {symmetryMode !== 'none' && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span className="pf-viewport__tag">Simetria: {symmetryMode.toUpperCase()}</span>
            </>
          )}
          {selectionRect && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span className="pf-viewport__tag" data-testid="selection-rect-readout">
                Seleção: {selectionRect.x},{selectionRect.y} ({selectionRect.width}×
                {selectionRect.height})
              </span>
            </>
          )}
        </div>

        <div className="pf-viewport__zoom-controls" role="group" aria-label="Controles de zoom">
          <button
            type="button"
            className="pf-hud-btn"
            onClick={zoomOut}
            title="Reduzir Zoom (-)"
            aria-label="Reduzir Zoom"
          >
            <ZoomOut size={14} />
          </button>
          <span className="pf-hud-zoom-value">{zoom}%</span>
          <button
            type="button"
            className="pf-hud-btn"
            onClick={zoomIn}
            title="Aumentar Zoom (+)"
            aria-label="Aumentar Zoom"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="pf-hud-btn"
            onClick={resetViewport}
            title="Ajustar / Centralizar Canvas (0)"
            aria-label="Centralizar Canvas"
          >
            <Maximize2 size={14} />
          </button>
        </div>
      </div>

      <div
        className="pf-viewport__stage"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
      >
        <div
          className="pf-viewport__stage-inner"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px)`,
          }}
        >
          {/* Painel de Referência DO LADO do Quadro de Pixel */}
          {showSideBySideRef && activeRefBuffer && (
            <div
              className="pf-reference-side-card"
              data-testid="pixel-reference-side-panel"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                padding: '8px',
                backgroundColor: 'var(--pf-bg-panel)',
                border: '1px solid var(--pf-accent)',
                borderRadius: '8px',
                boxShadow: 'var(--pf-shadow-md)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                  fontSize: '10.5px',
                }}
              >
                <strong style={{ color: 'var(--pf-accent)' }}>
                  Ref: {referenceImage.name} (
                  {referenceImage.sourceMode === 'pixelated' ? 'Pixel Art' : 'Original'})
                </strong>
                <div style={{ display: 'flex', gap: '3px' }}>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={() => setReferenceCropDialogOpen(true)}
                    title="Ajustar enquadramento e recorte da imagem de referência"
                  >
                    <Crop size={11} />
                    <span>Enquadrar</span>
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={() =>
                      setReferenceSourceMode(
                        referenceImage.sourceMode === 'pixelated' ? 'original' : 'pixelated'
                      )
                    }
                    title="Alternar entre imagem transformada em Pixel Art e Imagem Original"
                  >
                    {referenceImage.sourceMode === 'pixelated' ? 'Ver Original' : 'Ver Pixel Art'}
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={() => setReferenceDisplayMode('underlay')}
                    title="Colocar referência POR BAIXO do quadro para desenhar por cima"
                  >
                    Por Baixo
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn pf-mini-btn--active"
                    onClick={applyReferenceAsEditableLayer}
                    title="Converter e aplicar no quadro como nova camada editável"
                  >
                    + Camada
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={clearReferenceImage}
                    title="Fechar referência"
                    aria-label="Fechar referência lateral"
                  >
                    <X size={11} />
                  </button>
                </div>
              </div>

              <div
                style={{
                  position: 'relative',
                  width: `${displayWidth}px`,
                  height: `${displayHeight}px`,
                  border: '1px solid var(--pf-border-strong)',
                }}
              >
                <div
                  className="pf-canvas-checkerboard"
                  style={{
                    backgroundSize: `${checkerCell * 2}px ${checkerCell * 2}px`,
                    backgroundPosition: `0 0, 0 ${checkerCell}px, ${checkerCell}px -${checkerCell}px, -${checkerCell}px 0`,
                  }}
                  aria-hidden="true"
                />
                <canvas
                  ref={sideRefCanvasRef}
                  width={activeRefBuffer.width}
                  height={activeRefBuffer.height}
                  data-testid="pixel-reference-side-canvas"
                  className="pf-pixel-canvas"
                  style={{
                    width: `${displayWidth}px`,
                    height: `${displayHeight}px`,
                  }}
                />
              </div>
            </div>
          )}

          <div
            className="pf-canvas-frame"
            style={{
              width: `${displayWidth}px`,
              height: `${displayHeight}px`,
            }}
          >
            <div
              className="pf-canvas-checkerboard"
              style={{
                backgroundSize: `${checkerCell * 2}px ${checkerCell * 2}px`,
                backgroundPosition: `0 0, 0 ${checkerCell}px, ${checkerCell}px -${checkerCell}px, -${checkerCell}px 0`,
              }}
              aria-hidden="true"
            />

            {/* Imagem de Referência POR BAIXO do Quadro de Pixel (Tracing / Desenhar por Cima) */}
            {showUnderlayRef && activeRefBuffer && (
              <canvas
                ref={underlayCanvasRef}
                width={activeRefBuffer.width}
                height={activeRefBuffer.height}
                data-testid="pixel-reference-underlay-canvas"
                className="pf-pixel-overlay-canvas"
                style={{
                  width: `${displayWidth}px`,
                  height: `${displayHeight}px`,
                  opacity: referenceImage.opacity / 100,
                  zIndex: 1,
                }}
                aria-hidden="true"
              />
            )}

          {showOnionSkin && (
            <canvas
              ref={onionCanvasRef}
              width={width}
              height={height}
              data-testid="pixel-onion-canvas"
              className="pf-pixel-overlay-canvas"
              style={{
                width: `${displayWidth}px`,
                height: `${displayHeight}px`,
                zIndex: 1,
              }}
              aria-hidden="true"
            />
          )}

          <canvas
            ref={canvasRef}
            width={width}
            height={height}
            data-testid="pixel-canvas"
            data-tool={activeTool}
            className="pf-pixel-canvas"
            style={{
              width: `${displayWidth}px`,
              height: `${displayHeight}px`,
              cursor: spacePressed || isPanning ? 'grab' : 'crosshair',
              zIndex: 2,
            }}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              if (isDrawing) {
                commitToolInteraction();
                setIsDrawing(false);
              }
              setIsPanning(false);
              setCursorPosition(null);
            }}
          />

          <canvas
            ref={overlayCanvasRef}
            width={width}
            height={height}
            data-testid="pixel-overlay-canvas"
            className="pf-pixel-overlay-canvas"
            style={{
              width: `${displayWidth}px`,
              height: `${displayHeight}px`,
              zIndex: 3,
            }}
            aria-hidden="true"
          />

          {showGrid && scale >= 4 && (
            <div
              className="pf-pixel-grid-overlay"
              data-testid="pixel-grid-overlay"
              style={{
                backgroundSize: `${scale}px ${scale}px`,
                zIndex: 4,
              }}
              aria-hidden="true"
            />
          )}

          {selectionRect && (
            <div
              data-testid="pixel-selection-overlay"
              style={{
                position: 'absolute',
                left: `${selectionRect.x * scale}px`,
                top: `${selectionRect.y * scale}px`,
                width: `${selectionRect.width * scale}px`,
                height: `${selectionRect.height * scale}px`,
                border: '1px dashed var(--pf-cyan)',
                backgroundColor: 'rgba(56, 189, 248, 0.12)',
                pointerEvents: 'none',
                zIndex: 4,
              }}
              aria-hidden="true"
            />
          )}

          {cursorRect && (
            <div
              className="pf-pixel-cursor-highlight"
              style={{
                left: `${cursorRect.left}px`,
                top: `${cursorRect.top}px`,
                width: `${cursorRect.width}px`,
                height: `${cursorRect.height}px`,
                zIndex: 5,
              }}
              aria-hidden="true"
            />
          )}
          </div>
        </div>
      </div>
    </section>
  );
};
