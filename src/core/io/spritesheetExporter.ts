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

/**
 * Gera o Spritesheet completo (PixelBuffer, PNG binário e Metadados JSON com presets de Engine) (RF-085..RF-092).
 */
export function generateSpritesheet(
  doc: SpriteDocument,
  config: SpritesheetConfig
): GeneratedSpritesheetBundle {
  const layout = computeSpritesheetLayout(doc, config);
  const sheetBuffer = createPixelBuffer(layout.sheetWidth, layout.sheetHeight);
  const rawFrameBuffer = createPixelBuffer(doc.width, doc.height);

  for (let idx = 0; idx < doc.frames.length; idx++) {
    const frame = doc.frames[idx]!;
    const slot = layout.frameRects[idx]!;

    compositeFrameLayers(doc, frame.id, rawFrameBuffer);
    const scaledFrame =
      layout.scale > 1
        ? scalePixelBufferNearestNeighbor(rawFrameBuffer, layout.scale)
        : rawFrameBuffer;

    for (let fy = 0; fy < scaledFrame.height; fy++) {
      for (let fx = 0; fx < scaledFrame.width; fx++) {
        const px = getPixel(scaledFrame, fx, fy);
        if (px.a > 0) {
          setPixel(sheetBuffer, slot.x + fx, slot.y + fy, px);
        }
      }
    }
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
    frames: layout.frameRects.map((rect) => ({
      filename: `${doc.name}_${String(rect.frameIndex + 1).padStart(3, '0')}.png`,
      frameIndex: rect.frameIndex,
      frame: { x: rect.x, y: rect.y, w: rect.w, h: rect.h },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: rect.w, h: rect.h },
      sourceSize: { w: rect.w, h: rect.h },
      duration: rect.durationMs,
    })),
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
