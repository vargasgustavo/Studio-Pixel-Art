import React, { useEffect, useRef } from 'react';
import { Eye, Monitor, Pause, Play, RotateCcw, Sun } from 'lucide-react';
import type { PreviewBackdropMode } from '../../core/raster/proTools';
import { createPixelBuffer } from '../../core/raster/pixelBuffer';
import {
  generateNormalMapBuffer,
  renderDynamicLitPreview,
} from '../../core/raster/studioV33Engines';
import { convertBufferToGrayscaleLuminance } from '../../core/raster/studioV35Engines';
import { simulateColorBlindnessBuffer } from '../../core/raster/studioV36Engines';
import { useI18n } from '../../hooks/useI18n';
import { getActiveCelBuffer, useEditorStore } from '../../store/editorStore';

const BACKDROP_STYLES: Record<PreviewBackdropMode, React.CSSProperties> = {
  checker: {},
  day: {
    background: 'linear-gradient(180deg, #38bdf8 0%, #93c5fd 62%, #4ade80 62%, #15803d 100%)',
  },
  night: {
    background: 'linear-gradient(180deg, #0f172a 0%, #1e1b4b 64%, #1e293b 64%, #020617 100%)',
  },
  dungeon: {
    background:
      'repeating-linear-gradient(90deg, #27272a 0 14px, #18181b 14px 16px), linear-gradient(180deg, #3f3f46 0%, #18181b 100%)',
  },
};

export const AnimationPreviewPanel: React.FC = () => {
  const { tr } = useI18n();
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const canvasRevision = useEditorStore((s) => s.canvasRevision);
  const previewScale = useEditorStore((s) => s.previewScale);
  const previewBackdrop = useEditorStore((s) => s.previewBackdrop);
  const previewCrtFilter = useEditorStore((s) => s.previewCrtFilter);
  const previewDynamicLight = useEditorStore((s) => s.previewDynamicLight);
  const previewLightX = useEditorStore((s) => s.previewLightX);
  const previewLightY = useEditorStore((s) => s.previewLightY);
  const valueCheckMode = useEditorStore((s) => s.valueCheckMode);
  const colorBlindnessMode = useEditorStore((s) => s.colorBlindnessMode);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const frames = useEditorStore((s) => s.frames);
  const activeFrameId = useEditorStore((s) => s.activeFrameId);

  const setPreviewScale = useEditorStore((s) => s.setPreviewScale);
  const setPreviewBackdrop = useEditorStore((s) => s.setPreviewBackdrop);
  const togglePreviewCrtFilter = useEditorStore((s) => s.togglePreviewCrtFilter);
  const setPreviewDynamicLight = useEditorStore((s) => s.setPreviewDynamicLight);
  const setPreviewLightPosition = useEditorStore((s) => s.setPreviewLightPosition);
  const togglePlayback = useEditorStore((s) => s.togglePlayback);
  const restartPlayback = useEditorStore((s) => s.restartPlayback);

  const activeFrameIdx = frames.findIndex((f) => f.id === activeFrameId);
  const activeFrame = frames[activeFrameIdx] ?? frames[0];

  useEffect(() => {
    const canvas = previewCanvasRef.current;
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

    const rawBuffer = getActiveCelBuffer();
    if (rawBuffer.length !== width * height * 4) return;
    let buffer = rawBuffer;
    if (previewDynamicLight) {
      const albedo = createPixelBuffer(width, height, new Uint8ClampedArray(rawBuffer));
      const normalMap = generateNormalMapBuffer(albedo, 2.4);
      buffer = renderDynamicLitPreview(albedo, normalMap, previewLightX, previewLightY).data;
    }
    if (colorBlindnessMode !== 'none') {
      buffer = simulateColorBlindnessBuffer(
        createPixelBuffer(width, height, new Uint8ClampedArray(buffer)),
        colorBlindnessMode
      ).data;
    }
    if (valueCheckMode) {
      buffer = convertBufferToGrayscaleLuminance(
        createPixelBuffer(width, height, new Uint8ClampedArray(buffer))
      ).data;
    }

    try {
      if (typeof ImageData !== 'undefined') {
        const imgData = new ImageData(new Uint8ClampedArray(buffer), width, height);
        ctx.putImageData(imgData, 0, 0);
        return;
      }
    } catch {
      // Fallback JSDOM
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
  }, [width, height, canvasRevision, previewDynamicLight, previewLightX, previewLightY, valueCheckMode, colorBlindnessMode]);

  const displayW = Math.min(240, width * previewScale);
  const displayH = Math.min(240, height * previewScale);

  return (
    <div className="pf-panel" aria-label={tr('Painel de Prévia em Escala Real', 'Real-Scale Preview Panel')}>
      <div className="pf-panel__header">
        <span className="pf-panel__title">
          <Eye size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
          {tr('Prévia', 'Preview')} ({previewScale}x)
        </span>

        <div className="pf-panel__actions">
          {([1, 2, 4] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              className={`pf-mini-btn ${previewScale === sc ? 'pf-mini-btn--active' : ''}`}
              onClick={() => setPreviewScale(sc)}
              title={tr(`Escala da Prévia: ${sc}x`, `Preview Scale: ${sc}x`)}
            >
              {sc}x
            </button>
          ))}
          <button
            type="button"
            className="pf-mini-btn"
            onClick={togglePlayback}
            aria-label={isPlaying ? tr('Pausar na Prévia', 'Pause Preview') : tr('Reproduzir na Prévia', 'Play Preview')}
            title={isPlaying ? tr('Pausar', 'Pause') : tr('Reproduzir', 'Play')}
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
          </button>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={restartPlayback}
            aria-label={tr('Reiniciar Animação', 'Restart Animation')}
            title={tr('Reiniciar no primeiro quadro (Home)', 'Restart from first frame (Home)')}
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>

      <div
        className="pf-preview-stage"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '76px',
          backgroundColor: 'var(--pf-bg-viewport)',
          border: '1px solid var(--pf-border)',
          borderRadius: '4px',
          padding: '6px',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: `${displayW}px`,
            height: `${displayH}px`,
            overflow: 'hidden',
            borderRadius: previewCrtFilter ? '8px' : '2px',
            boxShadow: previewCrtFilter ? 'inset 0 0 14px rgba(0,0,0,0.65)' : undefined,
          }}
          data-testid="animation-preview-backdrop"
          data-backdrop={previewBackdrop}
          data-crt={previewCrtFilter ? 'true' : 'false'}
          data-dynamic-light={previewDynamicLight ? 'true' : 'false'}
          onPointerMove={(e) => {
            if (!previewDynamicLight) return;
            const rect = e.currentTarget.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              setPreviewLightPosition(
                (e.clientX - rect.left) / rect.width,
                (e.clientY - rect.top) / rect.height
              );
            }
          }}
        >
          {previewBackdrop === 'checker' ? (
            <div className="pf-canvas-checkerboard" aria-hidden="true" />
          ) : (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                backgroundPosition: `${(activeFrameIdx * -8) % 64}px 0`,
                ...BACKDROP_STYLES[previewBackdrop],
              }}
            />
          )}
          <canvas
            ref={previewCanvasRef}
            width={width}
            height={height}
            data-testid="animation-preview-canvas"
            className="pf-pixel-canvas"
            style={{
              width: `${displayW}px`,
              height: `${displayH}px`,
              filter: previewCrtFilter ? 'contrast(1.12) saturate(1.15)' : undefined,
            }}
          />
          {previewCrtFilter && (
            <div
              aria-hidden="true"
              data-testid="animation-preview-crt-overlay"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(0,0,0,0.28) 0px, rgba(0,0,0,0.28) 1px, transparent 1px, transparent 3px)',
              }}
            />
          )}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '4px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'inline-flex', gap: '3px' }}>
          {(
            [
              ['checker', tr('Grade', 'Grid')],
              ['day', tr('Dia', 'Day')],
              ['night', tr('Noite', 'Night')],
              ['dungeon', tr('Caverna', 'Dungeon')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`pf-mini-btn ${previewBackdrop === id ? 'pf-mini-btn--active' : ''}`}
              onClick={() => setPreviewBackdrop(id)}
              style={{ fontSize: '9px', padding: '1px 5px' }}
              data-testid={`preview-backdrop-${id}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div style={{ display: 'inline-flex', gap: '3px' }}>
          <button
            type="button"
            className={`pf-mini-btn ${previewDynamicLight ? 'pf-mini-btn--active' : ''}`}
            onClick={() => setPreviewDynamicLight(!previewDynamicLight)}
            style={{ fontSize: '9px', padding: '1px 6px' }}
            data-testid="toggle-preview-light-btn"
            title={tr('Prévia com Luz Dinâmica 2D (Mapa de Normais) — passe o mouse para mover a luz', '2D Dynamic Light Preview (Normal Map) — hover mouse to move light')}
          >
            <Sun size={10} />
            <span>{tr('Luz 2D', '2D Light')}</span>
          </button>
          <button
            type="button"
            className={`pf-mini-btn ${previewCrtFilter ? 'pf-mini-btn--active' : ''}`}
            onClick={togglePreviewCrtFilter}
            style={{ fontSize: '9px', padding: '1px 6px' }}
            data-testid="toggle-preview-crt-btn"
            title={tr('Simular tela retrô CRT (scanlines)', 'Simulate retro CRT screen (scanlines)')}
          >
            <Monitor size={10} />
            <span>CRT</span>
          </button>
        </div>
      </div>

      <div className="pf-color-readout">
        <span>
          {tr('Quadro', 'Frame')}:{' '}
          <strong>
            #{activeFrameIdx + 1}/{frames.length}
          </strong>
        </span>
        <span>
          {tr('Tempo', 'Timing')}: <strong>{activeFrame?.durationMs ?? 100}ms</strong>
        </span>
      </div>
    </div>
  );
};
