import {
  DEFAULT_ONION_SKIN_CONFIG,
  renderOnionSkinBuffer,
  type OnionSkinConfig,
} from '../core/animation/animationEngine';
import { CommandHistory } from '../core/commands/commandHistory';
import {
  compositeFrameLayers,
  createSpriteDocument,
  getOrCreateCel,
  type SpriteDocument,
} from '../core/document/spriteDocument';
import { DEFAULT_PALETTES } from '../core/palettes/defaultPalettes';
import {
  drawBresenhamLine,
  drawEllipse,
  drawQuadraticBezierCurve,
  drawRectangle,
} from '../core/raster/algorithms';
import {
  createPixelBuffer,
  mergeDirtyRects,
  setPixel,
  stampBrush,
  type DirtyRect,
  type PixelBuffer,
} from '../core/raster/pixelBuffer';
import { computeSymmetryPoints, type SymmetryMode } from '../core/raster/transforms';
import type { FrameSummary, LayerSummary, Point2D, RGBA, ToolId } from '../core/types';
import type { EditorState, RecentProjectEntry } from './slices/types';

export const RECENT_PROJECTS_STORAGE_KEY = 'pixelforge.recentProjects.v1';

let uniqueIdCounter = 1;
export function nextUniqueId(prefix: string): string {
  const seq = uniqueIdCounter++;
  return `${prefix}-${Date.now()}-${seq}`;
}

export function loadRecentProjectsFromStorage(): RecentProjectEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RECENT_PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentProjectEntry =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as RecentProjectEntry).filePath === 'string' &&
          typeof (item as RecentProjectEntry).name === 'string' &&
          typeof (item as RecentProjectEntry).width === 'number' &&
          typeof (item as RecentProjectEntry).height === 'number'
      )
      .slice(0, 10);
  } catch {
    return [];
  }
}

export function saveRecentProjectsToStorage(entries: RecentProjectEntry[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(RECENT_PROJECTS_STORAGE_KEY, JSON.stringify(entries.slice(0, 10)));
  } catch {
    // Ignora falha de localStorage em ambientes restritos
  }
}

export function pushRecentProject(
  existing: RecentProjectEntry[],
  entry: RecentProjectEntry
): RecentProjectEntry[] {
  const filtered = existing.filter((e) => e.filePath !== entry.filePath);
  const updated = [entry, ...filtered].slice(0, 10);
  saveRecentProjectsToStorage(updated);
  return updated;
}

export const INITIAL_LAYERS: LayerSummary[] = [
  {
    id: 'layer-1',
    name: 'Camada 1',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
  },
];

export const INITIAL_FRAMES: FrameSummary[] = [
  { id: 'frame-1', index: 0, durationMs: 100 },
];

export const DEFAULT_PALETTE = DEFAULT_PALETTES[0]!;

const initialDoc: SpriteDocument = createSpriteDocument({
  name: 'Novo_Projeto_01',
  width: 32,
  height: 32,
  paletteId: DEFAULT_PALETTE.id,
  initialLayers: INITIAL_LAYERS,
  initialFrames: INITIAL_FRAMES,
});
initialDoc.tags = [];

export const editorRuntime = {
  currentDocument: initialDoc as SpriteDocument,
  compositedFrameBuffer: createPixelBuffer(32, 32) as PixelBuffer,
  onionSkinBuffer: createPixelBuffer(32, 32) as PixelBuffer,
  overlayPixelBuffer: createPixelBuffer(32, 32) as PixelBuffer,
  copiedCelClipboard: null as PixelBuffer | null,
  selectionPixelClipboard: null as PixelBuffer | null,
  customBrushBuffer: null as PixelBuffer | null,
  assistantPreviewBuffer: null as PixelBuffer | null,
  commandHistory: new CommandHistory({ maxEntries: 100, maxBytes: 64 * 1024 * 1024 }),
  strokeBeforeBuffer: null as PixelBuffer | null,
  strokeAccumulatedDirty: null as DirtyRect | null,
  strokeRawPoints: [] as Point2D[],
  strokeShadedPixels: new Set<string>(),
  lassoPoints: [] as Point2D[],
  selectionPolygonMask: null as Uint8Array | null,
  compareBaselineBuffer: null as PixelBuffer | null,
  savedCommandId: null as string | null,
  editSequence: 0,
  savedSequence: 0,
};

getOrCreateCel(editorRuntime.currentDocument, 'layer-1', 'frame-1');

/**
 * Se a camada estiver marcada como Vinculada (Linked Cels), replica o buffer
 * do frame de origem para todos os demais frames da animação.
 */
export function syncLinkedLayerAcrossFrames(layerId: string, sourceFrameId: string): boolean {
  const doc = editorRuntime.currentDocument;
  const layer = doc.layers.find((l) => l.id === layerId);
  if (!layer?.linkedAcrossFrames) return false;
  const sourceCel = getOrCreateCel(doc, layerId, sourceFrameId);
  for (const frame of doc.frames) {
    if (frame.id === sourceFrameId) continue;
    const dstCel = getOrCreateCel(doc, layerId, frame.id);
    if (dstCel.buffer.data.length === sourceCel.buffer.data.length) {
      dstCel.buffer.data.set(sourceCel.buffer.data);
    }
  }
  return true;
}
compositeFrameLayers(
  editorRuntime.currentDocument,
  'frame-1',
  editorRuntime.compositedFrameBuffer
);

export function bumpEditSequence(): void {
  editorRuntime.editSequence++;
}

export function resetSavedStateTracking(): void {
  editorRuntime.editSequence = 0;
  editorRuntime.savedSequence = 0;
  editorRuntime.savedCommandId = editorRuntime.commandHistory.peekUndoId();
}

export function computeIsDirtyFromHistory(): boolean {
  return editorRuntime.commandHistory.peekUndoId() !== editorRuntime.savedCommandId;
}

export function getCurrentDocument(): SpriteDocument {
  return editorRuntime.currentDocument;
}

export function getCommandHistory(): CommandHistory {
  return editorRuntime.commandHistory;
}

export function getCompositedPixelBuffer(): PixelBuffer {
  return editorRuntime.compositedFrameBuffer;
}

export function getOnionSkinPixelBuffer(): PixelBuffer {
  return editorRuntime.onionSkinBuffer;
}

export function getOverlayPixelBuffer(): PixelBuffer {
  return editorRuntime.overlayPixelBuffer;
}

export function getActiveCelBuffer(): Uint8ClampedArray {
  return editorRuntime.compositedFrameBuffer.data;
}

export function getOnionSkinCelBuffer(): Uint8ClampedArray {
  return editorRuntime.onionSkinBuffer.data;
}

export function getOverlayCelBuffer(): Uint8ClampedArray {
  return editorRuntime.overlayPixelBuffer.data;
}

export function recompositeCurrentFrame(
  frameId: string,
  onionConfig: OnionSkinConfig = DEFAULT_ONION_SKIN_CONFIG,
  options?: { skipOnionSkin?: boolean }
): void {
  if (
    editorRuntime.compositedFrameBuffer.width !== editorRuntime.currentDocument.width ||
    editorRuntime.compositedFrameBuffer.height !== editorRuntime.currentDocument.height
  ) {
    editorRuntime.compositedFrameBuffer = createPixelBuffer(
      editorRuntime.currentDocument.width,
      editorRuntime.currentDocument.height
    );
  }
  const onionSizeChanged =
    editorRuntime.onionSkinBuffer.width !== editorRuntime.currentDocument.width ||
    editorRuntime.onionSkinBuffer.height !== editorRuntime.currentDocument.height;
  if (onionSizeChanged) {
    editorRuntime.onionSkinBuffer = createPixelBuffer(
      editorRuntime.currentDocument.width,
      editorRuntime.currentDocument.height
    );
  }

  compositeFrameLayers(
    editorRuntime.currentDocument,
    frameId,
    editorRuntime.compositedFrameBuffer
  );

  if (!options?.skipOnionSkin || onionSizeChanged) {
    renderOnionSkinBuffer(
      editorRuntime.currentDocument,
      frameId,
      onionConfig,
      editorRuntime.onionSkinBuffer
    );
  }
}

export function resolveTargetColor(
  state: Pick<EditorState, 'activeTool' | 'primaryColor' | 'secondaryColor'>,
  button: 'primary' | 'secondary'
): RGBA {
  if (state.activeTool === 'eraser') {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  return button === 'secondary' ? state.secondaryColor : state.primaryColor;
}

export function getCompareBaselineBuffer(): PixelBuffer | null {
  return editorRuntime.compareBaselineBuffer;
}

export function drawShapeOnBuffer(
  buffer: PixelBuffer,
  tool: ToolId,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: RGBA,
  filled: boolean,
  brushSize: number,
  curveBendPercent = 35
): DirtyRect | null {
  if (tool === 'line') {
    return drawBresenhamLine(buffer, x0, y0, x1, y1, color, brushSize);
  }
  if (tool === 'curve') {
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const bend = (curveBendPercent / 100) * 0.6;
    const cx = Math.round(mx - dy * bend);
    const cy = Math.round(my + dx * bend);
    return drawQuadraticBezierCurve(buffer, x0, y0, cx, cy, x1, y1, color, brushSize);
  }
  if (tool === 'rectangle') {
    return drawRectangle(buffer, x0, y0, x1, y1, color, filled, brushSize);
  }
  if (tool === 'ellipse') {
    return drawEllipse(buffer, x0, y0, x1, y1, color, filled, brushSize);
  }
  return null;
}

export function paintSymmetricalPoint(
  buffer: PixelBuffer,
  x: number,
  y: number,
  brushSize: number,
  color: RGBA,
  symmetry: SymmetryMode,
  axisX?: number | null,
  axisY?: number | null
): DirtyRect | null {
  const points = computeSymmetryPoints(
    x,
    y,
    buffer.width,
    buffer.height,
    symmetry,
    axisX,
    axisY
  );
  let dirty: DirtyRect | null = null;
  for (const pt of points) {
    const r =
      brushSize <= 1
        ? setPixel(buffer, pt.x, pt.y, color)
        : stampBrush(buffer, pt.x, pt.y, brushSize, color);
    dirty = mergeDirtyRects(dirty, r);
  }
  return dirty;
}

export function paintSymmetricalSegment(
  buffer: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  brushSize: number,
  color: RGBA,
  symmetry: SymmetryMode,
  axisX?: number | null,
  axisY?: number | null
): DirtyRect | null {
  const startPts = computeSymmetryPoints(
    x0,
    y0,
    buffer.width,
    buffer.height,
    symmetry,
    axisX,
    axisY
  );
  const endPts = computeSymmetryPoints(
    x1,
    y1,
    buffer.width,
    buffer.height,
    symmetry,
    axisX,
    axisY
  );
  let dirty: DirtyRect | null = null;

  const count = Math.min(startPts.length, endPts.length);
  for (let i = 0; i < count; i++) {
    const s = startPts[i]!;
    const e = endPts[i]!;
    const r = drawBresenhamLine(buffer, s.x, s.y, e.x, e.y, color, brushSize);
    dirty = mergeDirtyRects(dirty, r);
  }
  return dirty;
}
