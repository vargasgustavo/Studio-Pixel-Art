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
import {
  convertBufferToGrayscaleLuminance,
  evaluateRetroConsoleLimit,
} from '../../core/raster/studioV35Engines';
import { simulateColorBlindnessBuffer } from '../../core/raster/studioV36Engines';
import { createPixelBuffer } from '../../core/raster/pixelBuffer';
import { TOOL_I18N } from '../../core/i18n/translations';
import { TOOL_DEFINITIONS } from '../../core/types';
import { useI18n } from '../../hooks/useI18n';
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
  const { locale, tr } = useI18n();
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
  const valueCheckMode = useEditorStore((s) => s.valueCheckMode);
  const toggleValueCheckMode = useEditorStore((s) => s.toggleValueCheckMode);
  const retroConsoleProfile = useEditorStore((s) => s.retroConsoleProfile);
  const quantizeActiveCelColors = useEditorStore((s) => s.quantizeActiveCelColors);
  const tileGridOverlaySize = useEditorStore((s) => s.tileGridOverlaySize);
  const showRuleOfThirds = useEditorStore((s) => s.showRuleOfThirds);
  const perspectiveGuideMode = useEditorStore((s) => s.perspectiveGuideMode);
  const colorBlindnessMode = useEditorStore((s) => s.colorBlindnessMode);
  const setColorBlindnessMode = useEditorStore((s) => s.setColorBlindnessMode);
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

  const retroStatus = useMemo(() => {
    if (retroConsoleProfile === 'none') return null;
    const raw = getActiveCelBuffer();
    const buf = createPixelBuffer(width, height, raw);
    return evaluateRetroConsoleLimit(buf, retroConsoleProfile);
  }, [retroConsoleProfile, width, height, canvasRevision]);

  // Renderiza o buffer principal do Frame Ativo + preview Tilemap 3x3 ao vivo (ou snapshot ANTES na comparação)
  useEffect(() => {
    const compareBuf = isComparingBefore ? getCompareBaselineBuffer() : null;
    const rawBytes =
      compareBuf && compareBuf.width === width && compareBuf.height === height
        ? compareBuf.data
        : getActiveCelBuffer();
    let displayBytes = rawBytes;
    if (colorBlindnessMode !== 'none') {
      displayBytes = simulateColorBlindnessBuffer(
        createPixelBuffer(width, height, displayBytes),
        colorBlindnessMode
      ).data;
    }
    const srcBytes = valueCheckMode
      ? convertBufferToGrayscaleLuminance(createPixelBuffer(width, height, displayBytes)).data
      : displayBytes;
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
  }, [width, height, canvasRevision, tilemapMode, isComparingBefore, valueCheckMode, colorBlindnessMode]);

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
      aria-label={tr('Viewport do Canvas de Pixel Art', 'Pixel Art Canvas Viewport')}
      onWheel={handleWheel}
    >
      <div className="pf-viewport__hud">
        <div className="pf-viewport__pill">
          <span>
            {tr('Quadro', 'Canvas')}: <strong>{width}×{height}</strong>
          </span>
          <button
            type="button"
            className={`pf-mini-btn ${isResizeOpen ? 'pf-mini-btn--active' : ''}`}
            onClick={() => setIsResizeOpen(!isResizeOpen)}
            title={tr('Expandir ou redimensionar o tamanho do quadro preservando a arte', 'Expand or resize canvas dimensions while preserving artwork')}
            aria-label={tr('Redimensionar Canvas', 'Resize Canvas')}
            data-testid="toggle-resize-canvas-btn"
          >
            <Expand size={11} />
            <span>{tr('Expandir / W×H', 'Resize W×H')}</span>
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
                aria-label={tr('Nova largura do canvas', 'New canvas width')}
                value={draftWidth}
                onChange={(e) => setDraftWidth(Number(e.target.value))}
              />
              <span>×</span>
              <input
                type="number"
                min={1}
                max={2048}
                className="pf-input pf-input--compact"
                aria-label={tr('Nova altura do canvas', 'New canvas height')}
                value={draftHeight}
                onChange={(e) => setDraftHeight(Number(e.target.value))}
              />
              <select
                className="pf-select"
                aria-label={tr('Âncora de redimensionamento', 'Resize anchor')}
                value={resizeAnchor}
                onChange={(e) => setResizeAnchor(e.target.value as 'top-left' | 'center')}
              >
                <option value="top-left">{tr('Topo-Esq (0,0)', 'Top-Left (0,0)')}</option>
                <option value="center">{tr('Centralizar', 'Center')}</option>
              </select>
              <button
                type="submit"
                className="pf-mini-btn pf-mini-btn--active"
                aria-label={tr('Confirmar novo tamanho do canvas', 'Confirm new canvas size')}
                title={tr('Aplicar novo tamanho de canvas (reversível com Ctrl+Z)', 'Apply new canvas size (undoable with Ctrl+Z)')}
              >
                <Check size={12} />
                <span>{tr('Aplicar', 'Apply')}</span>
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => setIsResizeOpen(false)}
                aria-label={tr('Cancelar redimensionamento', 'Cancel resize')}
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
            {tr('Posição', 'Pan')}: <strong>{pan.x},{pan.y}</strong>
          </span>
          {activeToolDef && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span
                className="pf-viewport__tag"
                title={tr(
                  `Ferramenta ativa: ${TOOL_I18N[locale][activeToolDef.id]?.label ?? activeToolDef.label} [${activeToolDef.shortcut}] — Tamanho: ${brushSize}px (Atalhos: [ e ])`,
                  `Active tool: ${TOOL_I18N[locale][activeToolDef.id]?.label ?? activeToolDef.label} [${activeToolDef.shortcut}] — Size: ${brushSize}px (Keys: [ and ])`
                )}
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
                  {TOOL_I18N[locale][activeToolDef.id]?.label ?? activeToolDef.label} [{activeToolDef.shortcut}] • {brushSize}px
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
                  {tr('Auto-Desenho', 'Auto-Draw')}: {referenceAutoDrawProgress.currentStageLabel} (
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
                  {tr('Concluir', 'Finish')}
                </button>
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={() => cancelAnimatedReferenceAutoDraw()}
                  style={{ padding: '1px 6px', fontSize: '9.5px' }}
                >
                  {tr('Cancelar', 'Cancel')}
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
                title={tr(`A camada "${activeLayer.name}" está bloqueada. Clique aqui para desbloquear e voltar a desenhar.`, `Layer "${activeLayer.name}" is locked. Click to unlock and resume drawing.`)}
                style={{
                  borderColor: 'var(--pf-danger)',
                  color: 'var(--pf-danger)',
                  backgroundColor: 'var(--pf-danger-soft)',
                  padding: '1px 7px',
                  fontSize: '10.5px',
                }}
              >
                <LockOpen size={11} />
                <span>{tr('Camada Bloqueada (Desbloquear)', 'Layer Locked (Unlock)')}</span>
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
                title={tr(`A camada "${activeLayer.name}" está oculta. Clique aqui para exibi-la.`, `Layer "${activeLayer.name}" is hidden. Click to show it.`)}
                style={{
                  borderColor: 'var(--pf-accent)',
                  color: 'var(--pf-accent)',
                  backgroundColor: 'var(--pf-accent-soft)',
                  padding: '1px 7px',
                  fontSize: '10.5px',
                }}
              >
                <Eye size={11} />
                <span>{tr('Camada Oculta (Exibir)', 'Layer Hidden (Show)')}</span>
              </button>
            </>
          )}
          {colorBlindnessMode !== 'none' && (
            <>
              <span className="pf-viewport__sep">•</span>
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--active"
                onClick={() => setColorBlindnessMode('none')}
                data-testid="hud-color-blindness-badge"
                style={{ padding: '1px 7px', fontSize: '10.5px' }}
              >
                {tr('Daltonismo', 'Color Blind')}: {colorBlindnessMode.toUpperCase()} ×
              </button>
            </>
          )}
          {valueCheckMode && (
            <>
              <span className="pf-viewport__sep">•</span>
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--active"
                onClick={toggleValueCheckMode}
                data-testid="hud-value-check-badge"
                style={{ padding: '1px 7px', fontSize: '10.5px' }}
              >
                {tr('Value Check (P&B)', 'Value Check (B&W)')}
              </button>
            </>
          )}
          {retroStatus && retroStatus.profile.maxColors > 0 && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span
                data-testid="retro-console-hud-badge"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '1px 7px',
                  borderRadius: '999px',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  border: `1px solid ${retroStatus.exceeded ? 'var(--pf-danger)' : 'var(--pf-accent)'}`,
                  color: retroStatus.exceeded ? 'var(--pf-danger)' : 'var(--pf-text-primary)',
                  background: retroStatus.exceeded ? 'var(--pf-danger-soft)' : 'var(--pf-accent-soft)',
                }}
              >
                <span>
                  {retroStatus.profile.shortLabel} · {retroStatus.uniqueColors}/{retroStatus.profile.maxColors}
                  {retroStatus.exceeded ? ' !' : ' ✓'}
                </span>
                {retroStatus.exceeded && (
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={() => quantizeActiveCelColors(retroStatus.profile.maxColors)}
                    data-testid="retro-quantize-btn"
                    style={{ padding: '0 5px', fontSize: '9.5px' }}
                  >
                    {tr('Quantizar', 'Quantize')}
                  </button>
                )}
              </span>
            </>
          )}
          {showOnionSkin && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span className="pf-viewport__tag">
                {tr('Casca de Cebola', 'Onion Skin')} (-{onionSkinConfig.prevFrames}/+{onionSkinConfig.nextFrames})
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
                <span>{tr('Simetria', 'Symmetry')}: {symmetryMode.toUpperCase()}</span>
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
                  title={tr('Mover eixo X de simetria para a esquerda', 'Move symmetry X axis left')}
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
                  title={tr('Mover eixo X de simetria para a direita', 'Move symmetry X axis right')}
                >
                  ▶
                </button>
                {(symmetryAxisX !== null || symmetryAxisY !== null) && (
                  <button
                    type="button"
                    className="pf-mini-btn"
                    style={{ padding: '0 4px', fontSize: '9px' }}
                    onClick={resetSymmetryAxis}
                    title={tr('Centralizar eixo de simetria', 'Center symmetry axis')}
                  >
                    {tr('Centro', 'Center')}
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
                {tr('Vendo: ANTES (Voltar)', 'Viewing: BEFORE (Back)')}
              </button>
            </>
          )}
          {pixelPerfect && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span className="pf-viewport__tag" data-testid="pixel-perfect-badge">
                {tr('Traço Perfeito', 'Pixel Perfect')}
              </span>
            </>
          )}
          {tilemapMode && (
            <>
              <span className="pf-viewport__sep">•</span>
              <span className="pf-viewport__tag" data-testid="tilemap-active-badge">
                {tr('Mosaico 3×3', 'Tilemap 3×3')}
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
                {tr('Seleção', 'Selection')}: {selectionRect.x},{selectionRect.y} ({selectionRect.width}×
                {selectionRect.height})
              </span>
            </>
          )}
        </div>

        <div className="pf-viewport__zoom-controls" role="group" aria-label={tr('Controles de zoom', 'Zoom controls')}>
          <button
            type="button"
            className={`pf-hud-btn ${tilemapMode ? 'pf-mini-btn--active' : ''}`}
            onClick={toggleTilemapMode}
            title={tr('Alternar Modo Mosaico 3×3 ao vivo [Alt+M] para texturas contínuas', 'Toggle Live Tilemap 3×3 Mode [Alt+M] for seamless textures')}
            aria-label={tr('Alternar Modo Tilemap 3×3', 'Toggle Tilemap 3×3 Mode')}
            data-testid="toggle-tilemap-btn"
            style={{
              padding: '0 7px',
              fontSize: '10.5px',
              fontWeight: 700,
              color: tilemapMode ? 'var(--pf-accent)' : undefined,
              borderColor: tilemapMode ? 'var(--pf-accent)' : undefined,
            }}
          >
            {tr('Mosaico 3×3', 'Tile 3×3')}
          </button>
          <button
            type="button"
            className="pf-hud-btn"
            onClick={zoomOut}
            title={tr('Reduzir Zoom (-)', 'Zoom Out (-)')}
            aria-label={tr('Reduzir Zoom', 'Zoom Out')}
          >
            <ZoomOut size={14} />
          </button>
          <span className="pf-hud-zoom-value">{zoom}%</span>
          <button
            type="button"
            className="pf-hud-btn"
            onClick={zoomIn}
            title={tr('Aumentar Zoom (+)', 'Zoom In (+)')}
            aria-label={tr('Aumentar Zoom', 'Zoom In')}
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="pf-hud-btn"
            onClick={resetViewport}
            title={tr('Ajustar / Centralizar Canvas (0)', 'Fit / Center Canvas (0)')}
            aria-label={tr('Centralizar Canvas', 'Center Canvas')}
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
                    title={tr('Ajustar enquadramento e recorte da imagem de referência', 'Adjust reference image framing and crop')}
                  >
                    <Crop size={11} />
                    <span>{tr('Enquadrar', 'Crop')}</span>
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={() =>
                      setReferenceSourceMode(
                        referenceImage.sourceMode === 'pixelated' ? 'original' : 'pixelated'
                      )
                    }
                    title={tr('Alternar entre imagem transformada em Pixel Art e Imagem Original', 'Switch between Pixel Art and Original Image')}
                  >
                    {referenceImage.sourceMode === 'pixelated' ? tr('Ver Original', 'View Original') : tr('Ver Pixel Art', 'View Pixel Art')}
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={() => setReferenceDisplayMode('underlay')}
                    title={tr('Colocar referência POR BAIXO do quadro para desenhar por cima', 'Place reference UNDER the canvas for tracing')}
                  >
                    {tr('Por Baixo', 'Underlay')}
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn pf-mini-btn--active"
                    onClick={() => drawReferenceToCanvas()}
                    title={tr('Desenhar a imagem pixelizada direto no quadro (Alt+A)', 'Draw pixelated image directly onto canvas (Alt+A)')}
                  >
                    {tr('Desenhar', 'Draw')}
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={() => startAnimatedReferenceAutoDraw()}
                    title={tr('Animar o auto-desenho pixel a pixel no quadro (Alt+Shift+A)', 'Animate pixel-by-pixel auto-draw on canvas (Alt+Shift+A)')}
                  >
                    {tr('Auto', 'Auto')}
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={clearReferenceImage}
                    title={tr('Fechar referência', 'Close reference')}
                    aria-label={tr('Fechar referência lateral', 'Close side reference')}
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

          {activeLayer &&
            activeLayer.pivotX != null &&
            activeLayer.pivotY != null && (
              <div
                data-testid="layer-pivot-marker"
                style={{
                  position: 'absolute',
                  left: `${(activeLayer.pivotX + 0.5) * scale - 6}px`,
                  top: `${(activeLayer.pivotY + 0.5) * scale - 6}px`,
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  border: '2px solid #f59e0b',
                  boxShadow: '0 0 0 1px rgba(0,0,0,0.8)',
                  pointerEvents: 'none',
                  zIndex: 6,
                }}
                aria-hidden="true"
              />
            )}

          {(tileGridOverlaySize > 0 || showRuleOfThirds || perspectiveGuideMode !== 'none') && (
            <svg
              data-testid="composition-guides-overlay"
              width={displayWidth}
              height={displayHeight}
              viewBox={`0 0 ${displayWidth} ${displayHeight}`}
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 5,
              }}
              aria-hidden="true"
            >
              {tileGridOverlaySize > 0 &&
                Array.from({ length: Math.floor(width / tileGridOverlaySize) }).map((_, i) => {
                  const x = (i + 1) * tileGridOverlaySize * scale;
                  return x < displayWidth ? (
                    <line
                      key={`tgx-${i}`}
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={displayHeight}
                      stroke="rgba(56, 189, 248, 0.55)"
                      strokeWidth="1.2"
                    />
                  ) : null;
                })}
              {tileGridOverlaySize > 0 &&
                Array.from({ length: Math.floor(height / tileGridOverlaySize) }).map((_, i) => {
                  const y = (i + 1) * tileGridOverlaySize * scale;
                  return y < displayHeight ? (
                    <line
                      key={`tgy-${i}`}
                      x1={0}
                      y1={y}
                      x2={displayWidth}
                      y2={y}
                      stroke="rgba(56, 189, 248, 0.55)"
                      strokeWidth="1.2"
                    />
                  ) : null;
                })}
              {showRuleOfThirds && (
                <>
                  <line x1={displayWidth / 3} y1={0} x2={displayWidth / 3} y2={displayHeight} stroke="rgba(251, 191, 36, 0.65)" strokeDasharray="4 3" strokeWidth="1" />
                  <line x1={(displayWidth * 2) / 3} y1={0} x2={(displayWidth * 2) / 3} y2={displayHeight} stroke="rgba(251, 191, 36, 0.65)" strokeDasharray="4 3" strokeWidth="1" />
                  <line x1={0} y1={displayHeight / 3} x2={displayWidth} y2={displayHeight / 3} stroke="rgba(251, 191, 36, 0.65)" strokeDasharray="4 3" strokeWidth="1" />
                  <line x1={0} y1={(displayHeight * 2) / 3} x2={displayWidth} y2={(displayHeight * 2) / 3} stroke="rgba(251, 191, 36, 0.65)" strokeDasharray="4 3" strokeWidth="1" />
                </>
              )}
              {perspectiveGuideMode === 'one_point' && (
                <>
                  <line x1={0} y1={displayHeight / 2} x2={displayWidth} y2={displayHeight / 2} stroke="rgba(244, 63, 94, 0.6)" strokeWidth="1" />
                  {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => (
                    <React.Fragment key={`p1-${idx}`}>
                      <line x1={displayWidth / 2} y1={displayHeight / 2} x2={displayWidth * t} y2={0} stroke="rgba(244, 63, 94, 0.45)" strokeWidth="1" />
                      <line x1={displayWidth / 2} y1={displayHeight / 2} x2={displayWidth * t} y2={displayHeight} stroke="rgba(244, 63, 94, 0.45)" strokeWidth="1" />
                    </React.Fragment>
                  ))}
                </>
              )}
              {perspectiveGuideMode === 'two_point' && (
                <>
                  <line x1={0} y1={displayHeight / 2} x2={displayWidth} y2={displayHeight / 2} stroke="rgba(192, 132, 252, 0.6)" strokeWidth="1" />
                  {[0.1, 0.35, 0.65, 0.9].map((t, idx) => (
                    <React.Fragment key={`p2-${idx}`}>
                      <line x1={0} y1={displayHeight / 2} x2={displayWidth} y2={displayHeight * t} stroke="rgba(56, 189, 248, 0.42)" strokeWidth="1" />
                      <line x1={displayWidth} y1={displayHeight / 2} x2={0} y2={displayHeight * t} stroke="rgba(244, 63, 94, 0.42)" strokeWidth="1" />
                    </React.Fragment>
                  ))}
                </>
              )}
            </svg>
          )}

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
              {tr('Clique no quadro para começar a desenhar', 'Click the canvas to start drawing')}
            </span>
            <span className="pf-viewport__sep">•</span>
            <button
              type="button"
              className="pf-mini-btn pf-mini-btn--active"
              onClick={() => setWorkspaceMode('assist')}
            >
              {tr('Transformar Foto em Pixel Art', 'Convert Photo to Pixel Art')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => startGuidedTour(0)}
            >
              {tr('Tour Rápido (1 min)', 'Quick Tour (1 min)')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => setWelcomeDismissed(true)}
              aria-label={tr('Ocultar dica de boas-vindas', 'Dismiss welcome hint')}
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
