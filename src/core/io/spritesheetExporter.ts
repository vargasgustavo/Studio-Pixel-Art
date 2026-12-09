import { getAppConfig } from '../../config/appConfig';
import {
  compositeFrameLayers,
  type SpriteDocument,
} from '../document/spriteDocument';
import {
  createPixelBuffer,
  getPixel,
  setPixel,
  type PixelBuffer,
} from '../raster/pixelBuffer';
import { encodePng, scalePixelBufferNearestNeighbor } from './pngCodec';

export type SpritesheetLayoutMode = 'horizontal' | 'vertical' | 'grid';
export type EngineExportPreset =
  | 'generic_json'
  | 'godot_spriteframes'
  | 'unity_texture_importer'
  | 'unreal_paper2d';

export interface SpritesheetConfig {
  layoutMode: SpritesheetLayoutMode;
  columns: number;
  padding: number;
  spacing: number;
  scale: number;
  enginePreset: EngineExportPreset;
  imageFileName?: string;
  trimTransparent?: boolean;
}

export interface SpritesheetFrameRect {
  frameId: string;
  frameIndex: number;
  x: number;
  y: number;
  w: number;
  h: number;
  durationMs: number;
}

export interface SpritesheetLayoutPlan {
  columns: number;
  rows: number;
  sheetWidth: number;
  sheetHeight: number;
  cellWidth: number;
  cellHeight: number;
  padding: number;
  spacing: number;
  scale: number;
  frameRects: SpritesheetFrameRect[];
}

export interface SpritesheetMetadata {
  meta: {
    app: string;
    version: string;
    image: string;
    format: 'RGBA8888';
    size: { w: number; h: number };
    scale: number;
    layout: {
      mode: SpritesheetLayoutMode;
      columns: number;
      rows: number;
      padding: number;
      spacing: number;
    };
    enginePreset: EngineExportPreset;
    frameTags: {
      name: string;
      from: number;
      to: number;
      direction: 'forward' | 'reverse' | 'pingpong';
    }[];
  };
  frames: {
    filename: string;
    frameIndex: number;
    frame: { x: number; y: number; w: number; h: number };
    rotated: boolean;
    trimmed: boolean;
    spriteSourceSize: { x: number; y: number; w: number; h: number };
    sourceSize: { w: number; h: number };
    duration: number;
  }[];
  engineIntegration?: {
    targetEngine: 'Godot 4.x' | 'Unity 2D' | 'Unreal Paper2D';
    pivotNormalized: { x: number; y: number };
    pixelsPerUnit: number;
    filterMode: 'Nearest / Point (no filter)';
    animations: {
      name: string;
      fpsApprox: number;
      loop: boolean;
      frames: { index: number; rect: { x: number; y: number; w: number; h: number }; durationMs: number }[];
    }[];
  };
}

export interface GeneratedSpritesheetBundle {
  layout: SpritesheetLayoutPlan;
  sheetBuffer: PixelBuffer;
  pngBytes: Uint8Array;
  metadata: SpritesheetMetadata;
  metadataJson: string;
}

export interface PngSequenceItem {
  fileName: string;
  frameIndex: number;
  durationMs: number;
  pngBytes: Uint8Array;
}

/**
 * Calcula deterministicamente as dimensões e coordenadas (x, y, w, h) de cada frame no Spritesheet (RF-087).
 */
export function computeSpritesheetLayout(
  doc: SpriteDocument,
  config: SpritesheetConfig
): SpritesheetLayoutPlan {
  const frameCount = Math.max(1, doc.frames.length);
  const scale = Math.max(1, Math.min(16, Math.round(config.scale || 1)));
  const padding = Math.max(0, Math.min(64, Math.round(config.padding || 0)));
  const spacing = Math.max(0, Math.min(64, Math.round(config.spacing || 0)));

  const cellWidth = doc.width * scale;
  const cellHeight = doc.height * scale;

  let columns = 1;
  if (config.layoutMode === 'horizontal') {
    columns = frameCount;
  } else if (config.layoutMode === 'vertical') {
    columns = 1;
  } else {
    columns = Math.max(1, Math.min(frameCount, Math.round(config.columns || Math.ceil(Math.sqrt(frameCount)))));
  }

  const rows = Math.max(1, Math.ceil(frameCount / columns));
  const sheetWidth = padding * 2 + columns * cellWidth + Math.max(0, columns - 1) * spacing;
  const sheetHeight = padding * 2 + rows * cellHeight + Math.max(0, rows - 1) * spacing;

  const frameRects: SpritesheetFrameRect[] = doc.frames.map((frame, idx) => {
    const col = idx % columns;
    const row = Math.floor(idx / columns);
    const x = padding + col * (cellWidth + spacing);
    const y = padding + row * (cellHeight + spacing);
    return {
      frameId: frame.id,
      frameIndex: idx,
      x,
      y,
      w: cellWidth,
      h: cellHeight,
      durationMs: frame.durationMs,
    };
  });

  return {
    columns,
    rows,
    sheetWidth,
    sheetHeight,
    cellWidth,
    cellHeight,
    padding,
    spacing,
    scale,
    frameRects,
  };
}

function computeOpaqueBounds(buf: PixelBuffer): {
  x: number;
  y: number;
  w: number;
  h: number;
  trimmed: boolean;
} {
  let minX = buf.width;
  let minY = buf.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      if (getPixel(buf, x, y).a > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, w: 1, h: 1, trimmed: true };
  }
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  return {
    x: minX,
    y: minY,
    w,
    h,
    trimmed: minX > 0 || minY > 0 || w < buf.width || h < buf.height,
  };
}

/**
 * Gera o Spritesheet completo (PixelBuffer, PNG binário e Metadados JSON com presets de Engine) (RF-085..RF-092).
 * Suporta Auto-Trim (empacotamento removendo bordas transparentes desperdiçadas).
 */
export function generateSpritesheet(
  doc: SpriteDocument,
  config: SpritesheetConfig
): GeneratedSpritesheetBundle {
  const baseLayout = computeSpritesheetLayout(doc, config);
  const rawFrameBuffer = createPixelBuffer(doc.width, doc.height);
  const scale = baseLayout.scale;
  const padding = baseLayout.padding;
  const spacing = baseLayout.spacing;
  const sourceW = doc.width * scale;
  const sourceH = doc.height * scale;

  const preparedFrames: {
    frameId: string;
    frameIndex: number;
    durationMs: number;
    scaled: PixelBuffer;
    bounds: { x: number; y: number; w: number; h: number; trimmed: boolean };
  }[] = [];

  for (let idx = 0; idx < doc.frames.length; idx++) {
    const frame = doc.frames[idx]!;
    compositeFrameLayers(doc, frame.id, rawFrameBuffer);
    const scaled =
      scale > 1
        ? scalePixelBufferNearestNeighbor(rawFrameBuffer, scale)
        : createPixelBuffer(doc.width, doc.height, new Uint8ClampedArray(rawFrameBuffer.data));
    const bounds = config.trimTransparent
      ? computeOpaqueBounds(scaled)
      : { x: 0, y: 0, w: scaled.width, h: scaled.height, trimmed: false };
    preparedFrames.push({
      frameId: frame.id,
      frameIndex: idx,
      durationMs: frame.durationMs,
      scaled,
      bounds,
    });
  }

  let layout = baseLayout;
  let sheetBuffer: PixelBuffer;
  let frameMetaEntries: SpritesheetMetadata['frames'];

  if (config.trimTransparent) {
    // Empacotamento por prateleiras (shelf packing) respeitando columns
    const cols = baseLayout.columns;
    const rows = Math.max(1, Math.ceil(preparedFrames.length / cols));
    const rowHeights: number[] = new Array(rows).fill(1);
    const rowWidths: number[] = new Array(rows).fill(padding * 2);

    for (let i = 0; i < preparedFrames.length; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const b = preparedFrames[i]!.bounds;
      if (b.h > rowHeights[r]!) rowHeights[r] = b.h;
      rowWidths[r] = rowWidths[r]! + b.w + (c > 0 ? spacing : 0);
    }

    const sheetWidth = Math.max(1, ...rowWidths);
    const sheetHeight = Math.max(
      1,
      padding * 2 +
        rowHeights.reduce((s, h) => s + h, 0) +
        Math.max(0, rows - 1) * spacing
    );
    sheetBuffer = createPixelBuffer(sheetWidth, sheetHeight);

    const frameRects: SpritesheetFrameRect[] = [];
    frameMetaEntries = [];
    let curY = padding;
    for (let r = 0; r < rows; r++) {
      let curX = padding;
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (idx >= preparedFrames.length) break;
        const pf = preparedFrames[idx]!;
        const b = pf.bounds;
        for (let fy = 0; fy < b.h; fy++) {
          for (let fx = 0; fx < b.w; fx++) {
            const px = getPixel(pf.scaled, b.x + fx, b.y + fy);
            if (px.a > 0) {
              setPixel(sheetBuffer, curX + fx, curY + fy, px);
            }
          }
        }
        frameRects.push({
          frameId: pf.frameId,
          frameIndex: pf.frameIndex,
          x: curX,
          y: curY,
          w: b.w,
          h: b.h,
          durationMs: pf.durationMs,
        });
        frameMetaEntries.push({
          filename: `${doc.name}_${String(pf.frameIndex + 1).padStart(3, '0')}.png`,
          frameIndex: pf.frameIndex,
          frame: { x: curX, y: curY, w: b.w, h: b.h },
          rotated: false,
          trimmed: b.trimmed,
          spriteSourceSize: { x: b.x, y: b.y, w: b.w, h: b.h },
          sourceSize: { w: sourceW, h: sourceH },
          duration: pf.durationMs,
        });
        curX += b.w + spacing;
      }
      curY += rowHeights[r]! + spacing;
    }

    layout = {
      ...baseLayout,
      sheetWidth,
      sheetHeight,
      frameRects,
    };
  } else {
    sheetBuffer = createPixelBuffer(baseLayout.sheetWidth, baseLayout.sheetHeight);
    for (let idx = 0; idx < preparedFrames.length; idx++) {
      const pf = preparedFrames[idx]!;
      const slot = baseLayout.frameRects[idx]!;
      for (let fy = 0; fy < pf.scaled.height; fy++) {
        for (let fx = 0; fx < pf.scaled.width; fx++) {
          const px = getPixel(pf.scaled, fx, fy);
          if (px.a > 0) {
            setPixel(sheetBuffer, slot.x + fx, slot.y + fy, px);
          }
        }
      }
    }
    frameMetaEntries = baseLayout.frameRects.map((rect) => ({
      filename: `${doc.name}_${String(rect.frameIndex + 1).padStart(3, '0')}.png`,
      frameIndex: rect.frameIndex,
      frame: { x: rect.x, y: rect.y, w: rect.w, h: rect.h },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: rect.w, h: rect.h },
      sourceSize: { w: rect.w, h: rect.h },
      duration: rect.durationMs,
    }));
  }

  const pngBytes = encodePng(sheetBuffer, 1);
  const appCfg = getAppConfig();
  const imageFileName = config.imageFileName?.trim() || `${doc.name}_spritesheet.png`;

  const metadata: SpritesheetMetadata = {
    meta: {
      app: appCfg.appName,
      version: appCfg.version,
      image: imageFileName,
      format: 'RGBA8888',
      size: { w: layout.sheetWidth, h: layout.sheetHeight },
      scale: layout.scale,
      layout: {
        mode: config.layoutMode,
        columns: layout.columns,
        rows: layout.rows,
        padding: layout.padding,
        spacing: layout.spacing,
      },
      enginePreset: config.enginePreset,
      frameTags: doc.tags.map((t) => ({
        name: t.name,
        from: t.fromFrameIndex,
        to: t.toFrameIndex,
        direction: t.direction,
      })),
    },
    frames: frameMetaEntries,
  };

  if (config.enginePreset !== 'generic_json') {
    const targetEngine =
      config.enginePreset === 'godot_spriteframes'
        ? 'Godot 4.x'
        : config.enginePreset === 'unity_texture_importer'
          ? 'Unity 2D'
          : 'Unreal Paper2D';

    const tagsOrDefault =
      doc.tags.length > 0
        ? doc.tags
        : [
            {
              id: 'default',
              name: 'default',
              fromFrameIndex: 0,
              toFrameIndex: doc.frames.length - 1,
              direction: 'forward' as const,
            },
          ];

    metadata.engineIntegration = {
      targetEngine,
      pivotNormalized: { x: 0.5, y: 1.0 }, // Base central (pés do personagem)
      pixelsPerUnit: doc.width,
      filterMode: 'Nearest / Point (no filter)',
      animations: tagsOrDefault.map((tag) => {
        const sliceRects = layout.frameRects.slice(
          tag.fromFrameIndex,
          tag.toFrameIndex + 1
        );
        const avgMs =
          sliceRects.length > 0
            ? sliceRects.reduce((sum, r) => sum + r.durationMs, 0) / sliceRects.length
            : 100;

        return {
          name: tag.name,
          fpsApprox: Number((1000 / Math.max(16, avgMs)).toFixed(2)),
          loop: true,
          frames: sliceRects.map((r) => ({
            index: r.frameIndex,
            rect: { x: r.x, y: r.y, w: r.w, h: r.h },
            durationMs: r.durationMs,
          })),
        };
      }),
    };
  }

  return {
    layout,
    sheetBuffer,
    pngBytes,
    metadata,
    metadataJson: JSON.stringify(metadata, null, 2),
  };
}

/**
 * Gera uma sequência numerada de arquivos PNG (um por frame) preservando transparência (RF-083).
 */
export function generatePngSequence(
  doc: SpriteDocument,
  scale = 1
): PngSequenceItem[] {
  const tempBuffer = createPixelBuffer(doc.width, doc.height);
  return doc.frames.map((frame, index) => {
    compositeFrameLayers(doc, frame.id, tempBuffer);
    const pngBytes = encodePng(tempBuffer, scale);
    const numStr = String(index + 1).padStart(3, '0');
    return {
      fileName: `${doc.name}_${numStr}.png`,
      frameIndex: index,
      durationMs: frame.durationMs,
      pngBytes,
    };
  });
}
