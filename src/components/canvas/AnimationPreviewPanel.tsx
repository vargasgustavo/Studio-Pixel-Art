import React, { useEffect, useRef } from 'react';
import { Eye, Pause, Play, RotateCcw } from 'lucide-react';
import { getActiveCelBuffer, useEditorStore } from '../../store/editorStore';

export const AnimationPreviewPanel: React.FC = () => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const canvasRevision = useEditorStore((s) => s.canvasRevision);
  const previewScale = useEditorStore((s) => s.previewScale);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const frames = useEditorStore((s) => s.frames);
  const activeFrameId = useEditorStore((s) => s.activeFrameId);

  const setPreviewScale = useEditorStore((s) => s.setPreviewScale);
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

    const buffer = getActiveCelBuffer();
    if (buffer.length !== width * height * 4) return;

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
  }, [width, height, canvasRevision]);

  const displayW = Math.min(240, width * previewScale);
  const displayH = Math.min(240, height * previewScale);

  return (
    <div className="pf-panel" aria-label="Painel de Preview em Escala Real">
      <div className="pf-panel__header">
        <span className="pf-panel__title">
          <Eye size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
          Preview ({previewScale}x)
        </span>

        <div className="pf-panel__actions">
          {([1, 2, 4] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              className={`pf-mini-btn ${previewScale === sc ? 'pf-mini-btn--active' : ''}`}
              onClick={() => setPreviewScale(sc)}
              title={`Escala do Preview: ${sc}x`}
            >
              {sc}x
            </button>
          ))}
          <button
            type="button"
            className="pf-mini-btn"
            onClick={togglePlayback}
            aria-label={isPlaying ? 'Pausar no Preview' : 'Reproduzir no Preview'}
            title={isPlaying ? 'Pausar' : 'Reproduzir'}
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
          </button>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={restartPlayback}
            aria-label="Reiniciar Animação"
            title="Reiniciar no primeiro frame (Home)"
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
          }}
        >
          <div className="pf-canvas-checkerboard" aria-hidden="true" />
          <canvas
            ref={previewCanvasRef}
            width={width}
            height={height}
            data-testid="animation-preview-canvas"
            className="pf-pixel-canvas"
            style={{
              width: `${displayW}px`,
              height: `${displayH}px`,
            }}
          />
        </div>
      </div>

      <div className="pf-color-readout">
        <span>
          Frame:{' '}
          <strong>
            #{activeFrameIdx + 1}/{frames.length}
          </strong>
        </span>
        <span>
          Timing: <strong>{activeFrame?.durationMs ?? 100}ms</strong>
        </span>
      </div>
    </div>
  );
};
