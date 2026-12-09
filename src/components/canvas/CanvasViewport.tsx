import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Crop,
  Expand,
  Eye,
  Info,
  LockOpen,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  pixelToScreenRect,
  screenToPixel,
  zoomToScale,
} from '../../core/geometry/coordinates';
import { rgbaToCss, rgbaToHex } from '../../core/palettes/defaultPalettes';
import { extractCroppedReferenceBuffer } from '../../core/raster/imageReference';
import { TOOL_DEFINITIONS } from '../../core/types';
import {
  getActiveCelBuffer,
  getCompareBaselineBuffer,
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
  const tilemapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [isResizeOpen, setIsResizeOpen] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const panOriginRef = useRef<{ clientX: number; clientY: number } | null>(null);

  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const zoom = useEditorStore((s) => s.zoom);
  const pan = useEditorStore((s) => s.pan);
  const showGrid = useEditorStore((s) => s.showGrid);
  const showIsometricGrid = useEditorStore((s) => s.showIsometricGrid);
  const tilemapMode = useEditorStore((s) => s.tilemapMode);
  const toggleTilemapMode = useEditorStore((s) => s.toggleTilemapMode);
  const pixelPerfect = useEditorStore((s) => s.pixelPerfect);
  const showOnionSkin = useEditorStore((s) => s.showOnionSkin);
  const onionSkinConfig = useEditorStore((s) => s.onionSkinConfig);
  const canvasRevision = useEditorStore((s) => s.canvasRevision);
  const overlayRevision = useEditorStore((s) => s.overlayRevision);
  const activeTool = useEditorStore((s) => s.activeTool);
  const brushSize = useEditorStore((s) => s.brushSize);
  const primaryColor = useEditorStore((s) => s.primaryColor);
  const layers = useEditorStore((s) => s.layers);
  const activeLayerId = useEditorStore((s) => s.activeLayerId);
  const isDirty = useEditorStore((s) => s.isDirty);
  const statusMessage = useEditorStore((s) => s.statusMessage);
  const selectionRect = useEditorStore((s) => s.selectionRect);
  const selectionInverted = useEditorStore((s) => s.selectionInverted);
  const symmetryMode = useEditorStore((s) => s.symmetryMode);
  const symmetryAxisX = useEditorStore((s) => s.symmetryAxisX);
  const symmetryAxisY = useEditorStore((s) => s.symmetryAxisY);
  const setSymmetryAxis = useEditorStore((s) => s.setSymmetryAxis);
  const resetSymmetryAxis = useEditorStore((s) => s.resetSymmetryAxis);
  const isComparingBefore = useEditorStore((s) => s.isComparingBefore);
  const setComparingBefore = useEditorStore((s) => s.setComparingBefore);
  const cursorPosition = useEditorStore((s) => s.cursorPosition);
  const setWorkspaceMode = useEditorStore((s) => s.setWorkspaceMode);
  const startGuidedTour = useEditorStore((s) => s.startGuidedTour);
  const referenceImage = useEditorStore((s) => s.referenceImage);
  const referenceAutoDrawProgress = useEditorStore((s) => s.referenceAutoDrawProgress);
  const setReferenceDisplayMode = useEditorStore((s) => s.setReferenceDisplayMode);
  const setReferenceSourceMode = useEditorStore((s) => s.setReferenceSourceMode);
  const setReferenceCropDialogOpen = useEditorStore((s) => s.setReferenceCropDialogOpen);
  const drawReferenceToCanvas = useEditorStore((s) => s.drawReferenceToCanvas);
  const startAnimatedReferenceAutoDraw = useEditorStore((s) => s.startAnimatedReferenceAutoDraw);
  const finishAnimatedReferenceAutoDraw = useEditorStore((s) => s.finishAnimatedReferenceAutoDraw);
  const cancelAnimatedReferenceAutoDraw = useEditorStore((s) => s.cancelAnimatedReferenceAutoDraw);
  const clearReferenceImage = useEditorStore((s) => s.clearReferenceImage);
  const toggleLayerLock = useEditorStore((s) => s.toggleLayerLock);
  const toggleLayerVisibility = useEditorStore((s) => s.toggleLayerVisibility);
  const stepFrame = useEditorStore((s) => s.stepFrame);

  const [toastVisible, setToastVisible] = useState(false);
  const initialMountRef = useRef(true);

  useEffect(() => {
    if (initialMountRef.current) {
      initialMountRef.current = false;
      return;
    }
    setToastVisible(true);
    const timer = window.setTimeout(() => {
      setToastVisible(false);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  const activeLayer = useMemo(
    () => layers.find((l) => l.id === activeLayerId) ?? layers[0],
    [layers, activeLayerId]
  );

  const activeToolDef = useMemo(
    () => TOOL_DEFINITIONS.find((t) => t.id === activeTool),
    [activeTool]
  );

  const toastMeta = useMemo(() => {
    const lower = statusMessage.toLowerCase();
    const hexMatch = statusMessage.match(/#[0-9A-Fa-f]{6}/);
    const isWarn =
      lower.includes('bloquead') ||
      lower.includes('oculta') ||
      lower.includes('erro') ||
      lower.includes('falha') ||
      lower.includes('inválid') ||
      lower.includes('nada para');
    const isSuccess =
      !isWarn &&
      (lower.includes('sucesso') ||
        lower.includes('salvo') ||
        lower.includes('exportad') ||
        lower.includes('importad') ||
        lower.includes('criad') ||
        lower.includes('extraíd') ||
        lower.includes('desfeito') ||
        lower.includes('refeito') ||
        lower.includes('preenchimento') ||
        lower.includes('aplicad'));
    return {
      tone: isWarn ? ('warn' as const) : isSuccess ? ('ok' as const) : ('info' as const),
      swatchHex: hexMatch ? hexMatch[0].toUpperCase() : null,
    };
  }, [statusMessage]);

  const [draftWidth, setDraftWidth] = useState<number>(width);
  const [draftHeight, setDraftHeight] = useState<number>(height);
  const [resizeAnchor, setResizeAnchor] = useState<'top-left' | 'center'>('top-left');

  const zoomIn = useEditorStore((s) => s.zoomIn);
  const zoomOut = useEditorStore((s) => s.zoomOut);
  const resetViewport = useEditorStore((s) => s.resetViewport);
  const panBy = useEditorStore((s) => s.panBy);
  const resizeCanvas = useEditorStore((s) => s.resizeCanvas);
  const sampleColorAt = useEditorStore((s) => s.sampleColorAt);
  const sampleReferenceColorAt = useEditorStore((s) => s.sampleReferenceColorAt);
  const [isSamplingSideRef, setIsSamplingSideRef] = useState(false);
  const sideRefButtonRef = useRef<'primary' | 'secondary'>('primary');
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
      const st = useEditorStore.getState();
      if (
        st.isNewProjectDialogOpen ||
        st.isPersistenceModalOpen ||
        st.isHelpDialogOpen ||
        st.referenceImage.isCropDialogOpen
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      } else if (e.key === 'Escape') {
        setIsResizeOpen(false);
        if (st.interactionStart !== null) {
          cancelToolInteraction();
        }
        setIsDrawing(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
        setIsPanning(false);
        panOriginRef.current = null;
      }
    };
    const onWindowBlur = () => {
      setSpacePressed(false);
      setIsPanning(false);
      panOriginRef.current = null;
      if (useEditorStore.getState().interactionStart !== null) {
        cancelToolInteraction();
      }
      setIsDrawing(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [cancelToolInteraction]);

  // Renderiza o buffer de Onion Skin (frames anteriores/posteriores)
  useEffect(() => {
    renderBufferToCanvas(onionCanvasRef.current, getOnionSkinCelBuffer(), width, height);
  }, [width, height, canvasRevision, showOnionSkin, onionSkinConfig]);

  // Renderiza o buffer principal do Frame Ativo + preview Tilemap 3x3 ao vivo (ou snapshot ANTES na comparação)
  useEffect(() => {
    const compareBuf = isComparingBefore ? getCompareBaselineBuffer() : null;
    const srcBytes =
      compareBuf && compareBuf.width === width && compareBuf.height === height
        ? compareBuf.data
        : getActiveCelBuffer();
    renderBufferToCanvas(canvasRef.current, srcBytes, width, height);
    if (tilemapMode && tilemapCanvasRef.current && canvasRef.current) {
      const tCtx = tilemapCanvasRef.current.getContext('2d');
      if (tCtx && typeof tCtx.drawImage === 'function') {
        tCtx.imageSmoothingEnabled = false;
        tCtx.clearRect(0, 0, width * 3, height * 3);
        for (let oy = 0; oy < 3; oy++) {
          for (let ox = 0; ox < 3; ox++) {
            if (ox === 1 && oy === 1) continue;
            tCtx.drawImage(canvasRef.current, ox * width, oy * height);
          }
        }
      }
    }
  }, [width, height, canvasRevision, tilemapMode, isComparingBefore]);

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
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignora JSDOM
      }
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

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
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
      if (activeTool === 'eyedropper') {
        sampleColorAt(targetPt.x, targetPt.y, useEditorStore.getState().activePointerButton);
      } else {
        updateToolInteraction(targetPt.x, targetPt.y);
      }
    }
  };

  const sampleFromSideReferencePointer = (
    e: React.PointerEvent<HTMLCanvasElement>,
    btn: 'primary' | 'secondary'
  ) => {
    if (!activeRefBuffer) return;
    const canvas = sideRefCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mapped = screenToPixel({
      clientX: e.clientX,
      clientY: e.clientY,
      canvasLeft: rect.left,
      canvasTop: rect.top,
      canvasDisplayWidth: rect.width,
      canvasDisplayHeight: rect.height,
      spriteWidth: activeRefBuffer.width,
      spriteHeight: activeRefBuffer.height,
    });
    if (mapped && mapped.inBounds) {
      sampleReferenceColorAt(mapped.point.x, mapped.point.y, btn);
    }
  };

  const handleSideRefPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 1 || spacePressed) return;
    e.preventDefault();
    e.stopPropagation();
    const btn: 'primary' | 'secondary' = e.button === 2 ? 'secondary' : 'primary';
    sideRefButtonRef.current = btn;
    setIsSamplingSideRef(true);
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignora JSDOM
    }
    sampleFromSideReferencePointer(e, btn);
  };

  const handleSideRefPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isSamplingSideRef) return;
    e.stopPropagation();
    sampleFromSideReferencePointer(e, sideRefButtonRef.current);
  };

  const handleSideRefPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isSamplingSideRef) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignora JSDOM
    }
    setIsSamplingSideRef(false);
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
    if (e.shiftKey) {
      panBy(-Math.sign(e.deltaY) * 28, 0);
      return;
    }
    if (e.altKey) {
      stepFrame(e.deltaY > 0 ? 'next' : 'prev');
      return;
    }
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

  const cursorRect = useMemo(() => {
    if (!cursorPosition) return null;
    const isBrushTool =
      activeTool === 'pencil' ||
      activeTool === 'eraser' ||
      activeTool === 'line' ||
      activeTool === 'rectangle' ||
      activeTool === 'ellipse';
    const bSize = isBrushTool ? Math.max(1, brushSize) : 1;
    const half = Math.floor((bSize - 1) / 2);
    const startX = Math.max(0, cursorPosition.x - half);
    const startY = Math.max(0, cursorPosition.y - half);
    const endX = Math.min(width - 1, cursorPosition.x - half + bSize - 1);
    const endY = Math.min(height - 1, cursorPosition.y - half + bSize - 1);
    const topLeft = pixelToScreenRect(startX, startY, scale);
    return {
      left: topLeft.left,
      top: topLeft.top,
      width: Math.max(1, (endX - startX + 1) * scale),
      height: Math.max(1, (endY - startY + 1) * scale),
    };
  }, [cursorPosition, activeTool, brushSize, width, height, scale]);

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
          {activeToolDef && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span
                className="pf-viewport__tag"
                title={`Ferramenta ativa: ${activeToolDef.label} [${activeToolDef.shortcut}] — Tamanho: ${brushSize}px (Atalhos: [ e ])`}
                data-testid="hud-active-tool-pill"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 2,
                    backgroundColor: rgbaToCss(primaryColor),
                    border: '1px solid rgba(255,255,255,0.65)',
                    display: 'inline-block',
                  }}
                />
                <span>
                  {activeToolDef.label} [{activeToolDef.shortcut}] • {brushSize}px
                </span>
              </span>
            </>
          )}
          {referenceAutoDrawProgress.active && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span
                data-testid="viewport-autodraw-hud"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  backgroundColor: 'var(--pf-accent-soft)',
                  border: '1px solid var(--pf-accent)',
                  color: 'var(--pf-text-primary)',
                  fontSize: '10.5px',
                  fontWeight: 700,
                }}
              >
                <span
                  style={{
                    width: '9px',
                    height: '9px',
                    borderRadius: '2px',
                    backgroundColor: referenceAutoDrawProgress.currentHex,
                    border: '1px solid var(--pf-border-strong)',
                  }}
                />
                <span>
                  Auto-Desenho: {referenceAutoDrawProgress.currentStageLabel} (
                  {Math.round(
                    (referenceAutoDrawProgress.drawnPixels /
                      Math.max(1, referenceAutoDrawProgress.totalPixels)) *
                      100
                  )}
                  %)
                </span>
                <button
                  type="button"
                  className="pf-mini-btn pf-mini-btn--active"
                  onClick={() => finishAnimatedReferenceAutoDraw()}
                  style={{ padding: '1px 6px', fontSize: '9.5px' }}
                >
                  Concluir
                </button>
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={() => cancelAnimatedReferenceAutoDraw()}
                  style={{ padding: '1px 6px', fontSize: '9.5px' }}
                >
                  Cancelar
                </button>
              </span>
            </>
          )}
          {activeLayer && activeLayer.locked && (
            <>
              <span className="pf-viewport__sep">•</span>
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--active"
                onClick={() => toggleLayerLock(activeLayer.id)}
                data-testid="hud-unlock-layer-btn"
                title={`A camada "${activeLayer.name}" está bloqueada. Clique aqui para desbloquear e voltar a desenhar.`}
                style={{
                  borderColor: 'var(--pf-danger)',
                  color: 'var(--pf-danger)',
                  backgroundColor: 'var(--pf-danger-soft)',
                  padding: '1px 7px',
                  fontSize: '10.5px',
                }}
              >
                <LockOpen size={11} />
                <span>Camada Bloqueada (Desbloquear)</span>
              </button>
            </>
          )}
          {activeLayer && !activeLayer.visible && (
            <>
              <span className="pf-viewport__sep">•</span>
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--active"
                onClick={() => toggleLayerVisibility(activeLayer.id)}
                data-testid="hud-show-layer-btn"
                title={`A camada "${activeLayer.name}" está oculta. Clique aqui para exibi-la.`}
                style={{
                  borderColor: 'var(--pf-accent)',
                  color: 'var(--pf-accent)',
                  backgroundColor: 'var(--pf-accent-soft)',
                  padding: '1px 7px',
                  fontSize: '10.5px',
                }}
              >
                <Eye size={11} />
                <span>Camada Oculta (Exibir)</span>
              </button>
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
              <span
                className="pf-viewport__tag"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <span>Simetria: {symmetryMode.toUpperCase()}</span>
                <button
                  type="button"
                  className="pf-mini-btn"
                  style={{ padding: '0 4px', fontSize: '9px' }}
                  onClick={() =>
                    setSymmetryAxis(
                      (symmetryAxisX ?? Math.floor(width / 2)) - 1,
                      symmetryAxisY
                    )
                  }
                  title="Mover eixo X de simetria para a esquerda"
                >
                  ◀
                </button>
                <button
                  type="button"
                  className="pf-mini-btn"
                  style={{ padding: '0 4px', fontSize: '9px' }}
                  onClick={() =>
                    setSymmetryAxis(
                      (symmetryAxisX ?? Math.floor(width / 2)) + 1,
                      symmetryAxisY
                    )
                  }
                  title="Mover eixo X de simetria para a direita"
                >
                  ▶
                </button>
                {(symmetryAxisX !== null || symmetryAxisY !== null) && (
                  <button
                    type="button"
                    className="pf-mini-btn"
                    style={{ padding: '0 4px', fontSize: '9px' }}
                    onClick={resetSymmetryAxis}
                    title="Centralizar eixo de simetria"
                  >
                    Centro
                  </button>
                )}
              </span>
            </>
          )}
          {isComparingBefore && (
            <>
              <span className="pf-viewport__sep">•</span>
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--active"
                onClick={() => setComparingBefore(false)}
                data-testid="viewport-comparing-before-badge"
                style={{ padding: '1px 7px', fontSize: '10px' }}
              >
                Vendo: ANTES (Voltar)
              </button>
            </>
          )}
          {pixelPerfect && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span className="pf-viewport__tag" data-testid="pixel-perfect-badge">
                Pixel Perfect
              </span>
            </>
          )}
          {tilemapMode && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span className="pf-viewport__tag" data-testid="tilemap-active-badge">
                Tilemap 3×3
              </span>
            </>
          )}
          {showIsometricGrid && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span className="pf-viewport__tag" data-testid="iso-grid-active-badge">
                Iso 2:1
              </span>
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
            className={`pf-hud-btn ${tilemapMode ? 'pf-mini-btn--active' : ''}`}
            onClick={toggleTilemapMode}
            title="Alternar Modo Tilemap 3×3 ao vivo [Alt+M] para texturas contínuas (seamless)"
            aria-label="Alternar Modo Tilemap 3×3"
            data-testid="toggle-tilemap-btn"
            style={{
              padding: '0 7px',
              fontSize: '10.5px',
              fontWeight: 700,
              color: tilemapMode ? 'var(--pf-accent)' : undefined,
              borderColor: tilemapMode ? 'var(--pf-accent)' : undefined,
            }}
          >
            Tile 3×3
          </button>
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
        onPointerCancel={handleStagePointerUp}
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
                    onClick={() => drawReferenceToCanvas()}
                    title="Desenhar a imagem pixelizada direto no quadro (Alt+A)"
                  >
                    Desenhar
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={() => startAnimatedReferenceAutoDraw()}
                    title="Animar o auto-desenho pixel a pixel no quadro (Alt+Shift+A)"
                  >
                    Auto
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
                  title="Conta-gotas direto: clique para capturar cor primária (Botão direito: cor secundária)"
                  style={{
                    width: `${displayWidth}px`,
                    height: `${displayHeight}px`,
                    cursor: spacePressed || isPanning ? 'grab' : 'crosshair',
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerDown={handleSideRefPointerDown}
                  onPointerMove={handleSideRefPointerMove}
                  onPointerUp={handleSideRefPointerUp}
                  onPointerCancel={handleSideRefPointerUp}
                />
              </div>
            </div>
          )}

          <div
            className="pf-canvas-frame"
            style={{
              width: `${displayWidth}px`,
              height: `${displayHeight}px`,
              outline: tilemapMode ? '1.5px dashed var(--pf-accent)' : undefined,
              overflow: tilemapMode ? 'visible' : undefined,
            }}
          >
            {/* Preview Tilemap 3×3 Contínuo (Seamless) ao Vivo */}
            {tilemapMode && (
              <canvas
                ref={tilemapCanvasRef}
                width={width * 3}
                height={height * 3}
                data-testid="pixel-tilemap-canvas"
                className="pf-pixel-overlay-canvas"
                style={{
                  position: 'absolute',
                  left: `${-displayWidth}px`,
                  top: `${-displayHeight}px`,
                  width: `${displayWidth * 3}px`,
                  height: `${displayHeight * 3}px`,
                  opacity: 0.72,
                  pointerEvents: 'none',
                  zIndex: 0,
                  border: '1px solid var(--pf-border-strong)',
                  backgroundColor: 'var(--pf-bg-panel)',
                }}
                aria-hidden="true"
              />
            )}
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
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              if (isDrawing) {
                commitToolInteraction();
                setIsDrawing(false);
              }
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

          {showIsometricGrid && (
            <svg
              data-testid="pixel-isometric-grid-overlay"
              width={displayWidth}
              height={displayHeight}
              viewBox={`0 0 ${displayWidth} ${displayHeight}`}
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 4,
              }}
              aria-hidden="true"
            >
              <defs>
                <pattern
                  id="pf-iso-grid-2-1"
                  width={Math.max(8, scale * 4)}
                  height={Math.max(4, scale * 2)}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M 0 ${Math.max(2, scale)} L ${Math.max(4, scale * 2)} 0 L ${Math.max(8, scale * 4)} ${Math.max(2, scale)} L ${Math.max(4, scale * 2)} ${Math.max(4, scale * 2)} Z`}
                    fill="none"
                    stroke="rgba(56, 189, 248, 0.42)"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width={displayWidth} height={displayHeight} fill="url(#pf-iso-grid-2-1)" />
            </svg>
          )}

          {symmetryMode !== 'none' && (
            <div
              data-testid="pixel-symmetry-axis-overlay"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 4,
              }}
              aria-hidden="true"
            >
              {(symmetryMode === 'horizontal' ||
                symmetryMode === 'both' ||
                symmetryMode === 'radial4' ||
                symmetryMode === 'radial8') && (
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${((symmetryAxisX ?? (width - 1) / 2) + 0.5) * scale}px`,
                    width: '1px',
                    borderLeft: '1.5px dashed var(--pf-accent)',
                    opacity: 0.75,
                  }}
                />
              )}
              {(symmetryMode === 'vertical' ||
                symmetryMode === 'both' ||
                symmetryMode === 'radial4' ||
                symmetryMode === 'radial8') && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: `${((symmetryAxisY ?? (height - 1) / 2) + 0.5) * scale}px`,
                    height: '1px',
                    borderTop: '1.5px dashed var(--pf-cyan)',
                    opacity: 0.75,
                  }}
                />
              )}
            </div>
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
                border: selectionInverted
                  ? '1.5px dashed var(--pf-accent)'
                  : '1px dashed var(--pf-cyan)',
                backgroundColor: selectionInverted
                  ? 'rgba(244, 63, 94, 0.08)'
                  : 'rgba(56, 189, 248, 0.12)',
                boxShadow: selectionInverted
                  ? '0 0 0 9999px rgba(56, 189, 248, 0.12)'
                  : undefined,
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
                borderColor: activeTool === 'eraser' ? 'var(--pf-cyan)' : rgbaToHex(primaryColor),
                borderStyle: activeTool === 'eraser' ? 'dashed' : 'solid',
                zIndex: 5,
              }}
              aria-hidden="true"
            />
          )}
          </div>
        </div>

        {/* Cartão Sutil de Primeiros Passos (some no 1º traço ou ao fechar) */}
        {!isDirty && !referenceImage.hasReference && !welcomeDismissed && !toastVisible && (
          <div
            className="pf-welcome-bar"
            data-testid="empty-canvas-welcome-bar"
            role="note"
            aria-label="Dicas rápidas para começar"
          >
            <span className="pf-welcome-bar__hint">
              Clique no quadro para começar a desenhar
            </span>
            <span className="pf-viewport__sep">•</span>
            <button
              type="button"
              className="pf-mini-btn pf-mini-btn--active"
              onClick={() => setWorkspaceMode('assist')}
            >
              Transformar Foto em Pixel Art
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => startGuidedTour(0)}
            >
              Tour Rápido (1 min)
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => setWelcomeDismissed(true)}
              aria-label="Ocultar dica de boas-vindas"
              style={{ padding: '2px 5px' }}
            >
              <X size={11} />
            </button>
          </div>
        )}

        {/* Toast Flutuante de Feedback Imediato de Ações e Atalhos */}
        {toastVisible && statusMessage && (
          <div
            className={`pf-viewport-toast pf-viewport-toast--${toastMeta.tone}`}
            data-testid="viewport-feedback-toast"
            role="status"
            aria-live="polite"
            onClick={() => setToastVisible(false)}
          >
            {toastMeta.tone === 'warn' ? (
              <AlertTriangle size={14} style={{ color: 'var(--pf-danger)', flexShrink: 0 }} />
            ) : toastMeta.tone === 'ok' ? (
              <CheckCircle2 size={14} style={{ color: 'var(--pf-success)', flexShrink: 0 }} />
            ) : (
              <Info size={14} style={{ color: 'var(--pf-accent)', flexShrink: 0 }} />
            )}
            {toastMeta.swatchHex && (
              <span
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 3,
                  backgroundColor: toastMeta.swatchHex,
                  border: '1px solid #ffffff',
                  flexShrink: 0,
                }}
              />
            )}
            <span className="pf-viewport-toast__text">{statusMessage}</span>
          </div>
        )}
      </div>
    </section>
  );
};
