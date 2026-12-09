import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Layers,
  Move,
  Palette,
  RotateCcw,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  IMAGE_CONVERSION_PRESETS,
  type BackgroundRemovalMode,
  type ImageDitherMode,
  type ImageDownsampleMethod,
} from '../../core/raster/imageReference';
import { useI18n } from '../../hooks/useI18n';
import { useEditorStore } from '../../store/editorStore';

function renderPixelBufferToCanvas(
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
}

export const ImageCropDialog: React.FC = () => {
  const { tr } = useI18n();
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const referenceImage = useEditorStore((s) => s.referenceImage);
  const updateReferenceImageOptions = useEditorStore((s) => s.updateReferenceImageOptions);
  const applyReferenceConversionPreset = useEditorStore((s) => s.applyReferenceConversionPreset);
  const extractReferencePaletteToStudio = useEditorStore((s) => s.extractReferencePaletteToStudio);
  const setReferenceCropDialogOpen = useEditorStore((s) => s.setReferenceCropDialogOpen);
  const resetReferenceCrop = useEditorStore((s) => s.resetReferenceCrop);
  const applyReferenceAsEditableLayer = useEditorStore((s) => s.applyReferenceAsEditableLayer);

  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragOriginRef = useRef<{
    clientX: number;
    clientY: number;
    startCenterX: number;
    startCenterY: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const isOpen =
    referenceImage.isCropDialogOpen &&
    referenceImage.hasReference &&
    referenceImage.originalBuffer !== null &&
    referenceImage.pixelatedBuffer !== null;

  const origBuf = referenceImage.originalBuffer;
  const pixBuf = referenceImage.pixelatedBuffer;
  const cropRect = referenceImage.effectiveCropRect;

  useEffect(() => {
    if (!isOpen || !origBuf) return;
    renderPixelBufferToCanvas(
      sourceCanvasRef.current,
      origBuf.data,
      origBuf.width,
      origBuf.height
    );
  }, [isOpen, origBuf]);

  useEffect(() => {
    if (!isOpen || !pixBuf) return;
    renderPixelBufferToCanvas(
      previewCanvasRef.current,
      pixBuf.data,
      pixBuf.width,
      pixBuf.height
    );
  }, [isOpen, pixBuf, referenceImage]);

  if (!isOpen || !origBuf || !pixBuf || !cropRect) {
    return null;
  }

  // Calcula dimensões visuais proporcionais para o palco de enquadramento (máx 360×260 px)
  const MAX_STAGE_W = 360;
  const MAX_STAGE_H = 260;
  const stageScale = Math.min(MAX_STAGE_W / origBuf.width, MAX_STAGE_H / origBuf.height);
  const stageDisplayW = Math.max(80, Math.round(origBuf.width * stageScale));
  const stageDisplayH = Math.max(80, Math.round(origBuf.height * stageScale));

  // Coordenadas da janela de recorte em percentual (0..100%) sobre a imagem original
  const cropLeftPct = (cropRect.x / origBuf.width) * 100;
  const cropTopPct = (cropRect.y / origBuf.height) * 100;
  const cropWidthPct = (cropRect.width / origBuf.width) * 100;
  const cropHeightPct = (cropRect.height / origBuf.height) * 100;

  // Calcula dimensões visuais proporcionais para o preview de Pixel Art (máx 220×220 px)
  const MAX_PREVIEW_SIZE = 220;
  const previewScale = Math.min(MAX_PREVIEW_SIZE / width, MAX_PREVIEW_SIZE / height);
  const previewDisplayW = Math.max(48, Math.round(width * previewScale));
  const previewDisplayH = Math.max(48, Math.round(height * previewScale));

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignora em JSDOM
    }
    setIsDragging(true);
    dragOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startCenterX: referenceImage.options.cropCenterX,
      startCenterY: referenceImage.options.cropCenterY,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.clientX;
    const dy = e.clientY - dragOriginRef.current.clientY;

    // Espaço disponível de deslocamento em pixels da imagem original
    const slackX = Math.max(1, origBuf.width - cropRect.width);
    const slackY = Math.max(1, origBuf.height - cropRect.height);

    // Converte pixels de tela para fração normalizada (0..1)
    const deltaOrigX = dx / stageScale;
    const deltaOrigY = dy / stageScale;

    const nextCenterX = Math.max(
      0,
      Math.min(1, dragOriginRef.current.startCenterX + deltaOrigX / slackX)
    );
    const nextCenterY = Math.max(
      0,
      Math.min(1, dragOriginRef.current.startCenterY + deltaOrigY / slackY)
    );

    updateReferenceImageOptions({
      cropCenterX: nextCenterX,
      cropCenterY: nextCenterY,
    });
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignora em JSDOM
    }
    setIsDragging(false);
    dragOriginRef.current = null;
  };

  const handleApplyDirectlyAsLayer = () => {
    applyReferenceAsEditableLayer();
    setReferenceCropDialogOpen(false);
  };

  return (
    <div
      className="pf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pf-image-crop-dialog-title"
      data-testid="image-crop-dialog"
    >
      <div className="pf-modal" style={{ width: '740px', maxWidth: '96vw' }}>
        <div className="pf-modal__header">
          <div className="pf-modal__title-wrap">
            <Crop size={16} />
            <h2 id="pf-image-crop-dialog-title" className="pf-modal__title">
              {tr('Enquadramento e Recorte Proporcional para Pixel Art', 'Proportional Framing & Crop for Pixel Art')}
            </h2>
          </div>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => setReferenceCropDialogOpen(false)}
            aria-label={tr('Fechar janela de enquadramento', 'Close framing dialog')}
          >
            <X size={15} />
          </button>
        </div>

        <div className="pf-modal__body" style={{ gap: '12px' }}>
          {/* Banner explicativo quando a proporção da imagem difere da grade */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              padding: '8px 12px',
              borderRadius: '6px',
              backgroundColor: 'rgba(56, 189, 248, 0.1)',
              border: '1px solid var(--pf-accent)',
              fontSize: '11.5px',
            }}
          >
            <div>
              <strong>Imagem Original:</strong> {origBuf.width}×{origBuf.height} px •{' '}
              <strong>Grade Selecionada:</strong> {width}×{height} células •{' '}
              <strong>Região Preservada:</strong>{' '}
              <span data-testid="dialog-crop-dimensions">
                {cropRect.width}×{cropRect.height} px
              </span>
            </div>
            <span className="pf-badge pf-badge--ok">Proporção 1:1 Garantida (Sem Distorção)</span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)',
              gap: '14px',
              alignItems: 'start',
            }}
          >
            {/* Coluna Esquerda: Palco Interativo de Enquadramento sobre a Imagem Original */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                padding: '10px',
                borderRadius: '8px',
                backgroundColor: 'var(--pf-bg-canvas)',
                border: '1px solid var(--pf-border)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '11px',
                }}
              >
                <span style={{ fontWeight: 600, color: 'var(--pf-text-primary)' }}>
                  <Move size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  1. Arraste ou ajuste a área de recorte ({width}:{height})
                </span>
                <span style={{ color: 'var(--pf-text-secondary)', fontSize: '10.5px' }}>
                  Áreas escuras serão descartadas
                </span>
              </div>

              {/* Container do Palco da Imagem Original com Máscara de Recorte */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '264px',
                  backgroundColor: 'var(--pf-bg-viewport)',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  padding: '6px',
                }}
              >
                <div
                  data-testid="image-crop-stage"
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerCancel={handleStagePointerUp}
                  style={{
                    position: 'relative',
                    width: `${stageDisplayW}px`,
                    height: `${stageDisplayH}px`,
                    cursor: isDragging ? 'grabbing' : 'grab',
                    userSelect: 'none',
                    boxShadow: '0 0 0 1px var(--pf-border-strong)',
                  }}
                >
                  <canvas
                    ref={sourceCanvasRef}
                    width={origBuf.width}
                    height={origBuf.height}
                    className="pf-pixel-canvas"
                    style={{
                      width: `${stageDisplayW}px`,
                      height: `${stageDisplayH}px`,
                      display: 'block',
                    }}
                  />

                  {/* 4 Máscaras Escuras sobre as regiões descartadas fora da janela de recorte */}
                  {/* Topo descartado */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: `${cropTopPct}%`,
                      backgroundColor: 'rgba(5, 8, 15, 0.68)',
                      pointerEvents: 'none',
                    }}
                  />
                  {/* Base descartada */}
                  <div
                    style={{
                      position: 'absolute',
                      top: `${cropTopPct + cropHeightPct}%`,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      backgroundColor: 'rgba(5, 8, 15, 0.68)',
                      pointerEvents: 'none',
                    }}
                  />
                  {/* Esquerda descartada */}
                  <div
                    style={{
                      position: 'absolute',
                      top: `${cropTopPct}%`,
                      left: 0,
                      width: `${cropLeftPct}%`,
                      height: `${cropHeightPct}%`,
                      backgroundColor: 'rgba(5, 8, 15, 0.68)',
                      pointerEvents: 'none',
                    }}
                  />
                  {/* Direita descartada */}
                  <div
                    style={{
                      position: 'absolute',
                      top: `${cropTopPct}%`,
                      left: `${cropLeftPct + cropWidthPct}%`,
                      right: 0,
                      height: `${cropHeightPct}%`,
                      backgroundColor: 'rgba(5, 8, 15, 0.68)',
                      pointerEvents: 'none',
                    }}
                  />

                  {/* Moldura da Janela de Recorte com Proporção Travada (width : height) e Regra dos Terços */}
                  <div
                    data-testid="image-crop-window-box"
                    style={{
                      position: 'absolute',
                      left: `${cropLeftPct}%`,
                      top: `${cropTopPct}%`,
                      width: `${cropWidthPct}%`,
                      height: `${cropHeightPct}%`,
                      border: '2px solid #38bdf8',
                      boxShadow: '0 0 12px rgba(56, 189, 248, 0.45)',
                      pointerEvents: 'none',
                      boxSizing: 'border-box',
                    }}
                  >
                    {/* Guias 3×3 (Regra dos Terços) */}
                    <div
                      style={{
                        position: 'absolute',
                        left: '33.33%',
                        top: 0,
                        bottom: 0,
                        width: '1px',
                        backgroundColor: 'rgba(255, 255, 255, 0.28)',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: '66.66%',
                        top: 0,
                        bottom: 0,
                        width: '1px',
                        backgroundColor: 'rgba(255, 255, 255, 0.28)',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: '33.33%',
                        left: 0,
                        right: 0,
                        height: '1px',
                        backgroundColor: 'rgba(255, 255, 255, 0.28)',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: '66.66%',
                        left: 0,
                        right: 0,
                        height: '1px',
                        backgroundColor: 'rgba(255, 255, 255, 0.28)',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Atalhos rápidos de ancoragem do enquadramento */}
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={() => updateReferenceImageOptions({ cropCenterX: 0, cropCenterY: 0.5 })}
                  aria-label="Alinhar recorte à esquerda"
                >
                  Esquerda
                </button>
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={() => updateReferenceImageOptions({ cropCenterX: 0.5, cropCenterY: 0.5 })}
                  aria-label="Centralizar recorte"
                >
                  Centro
                </button>
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={() => updateReferenceImageOptions({ cropCenterX: 1, cropCenterY: 0.5 })}
                  aria-label="Alinhar recorte à direita"
                >
                  Direita
                </button>
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={() => updateReferenceImageOptions({ cropCenterX: 0.5, cropCenterY: 0 })}
                  aria-label="Alinhar recorte ao topo"
                >
                  Topo
                </button>
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={() => updateReferenceImageOptions({ cropCenterX: 0.5, cropCenterY: 1 })}
                  aria-label="Alinhar recorte à base"
                >
                  Base
                </button>
              </div>

              {/* Sliders finos de Posição X, Posição Y e Zoom de Recorte */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px' }}>
                <div
                  className="pf-layer-opacity-bar"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px', padding: '5px 7px' }}
                >
                  <label htmlFor="pf-crop-center-x" style={{ fontSize: '10px' }}>
                    Posição X: <strong>{Math.round(referenceImage.options.cropCenterX * 100)}%</strong>
                  </label>
                  <input
                    id="pf-crop-center-x"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(referenceImage.options.cropCenterX * 100)}
                    onChange={(e) =>
                      updateReferenceImageOptions({ cropCenterX: Number(e.target.value) / 100 })
                    }
                    aria-label="Posição horizontal do enquadramento"
                    className="pf-slider"
                  />
                </div>

                <div
                  className="pf-layer-opacity-bar"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px', padding: '5px 7px' }}
                >
                  <label htmlFor="pf-crop-center-y" style={{ fontSize: '10px' }}>
                    Posição Y: <strong>{Math.round(referenceImage.options.cropCenterY * 100)}%</strong>
                  </label>
                  <input
                    id="pf-crop-center-y"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(referenceImage.options.cropCenterY * 100)}
                    onChange={(e) =>
                      updateReferenceImageOptions({ cropCenterY: Number(e.target.value) / 100 })
                    }
                    aria-label="Posição vertical do enquadramento"
                    className="pf-slider"
                  />
                </div>

                <div
                  className="pf-layer-opacity-bar"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px', padding: '5px 7px' }}
                >
                  <label htmlFor="pf-crop-zoom" style={{ fontSize: '10px' }}>
                    <ZoomIn size={10} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                    Zoom: <strong>{referenceImage.options.cropZoom.toFixed(2)}x</strong>
                  </label>
                  <input
                    id="pf-crop-zoom"
                    type="range"
                    min={100}
                    max={400}
                    step={5}
                    value={Math.round(referenceImage.options.cropZoom * 100)}
                    onChange={(e) =>
                      updateReferenceImageOptions({ cropZoom: Number(e.target.value) / 100 })
                    }
                    aria-label="Zoom de recorte da imagem"
                    className="pf-slider"
                  />
                </div>
              </div>
            </div>

            {/* Coluna Direita: Preview em Tempo Real do Resultado em Pixel Art (W × H) */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                padding: '10px',
                borderRadius: '8px',
                backgroundColor: 'var(--pf-bg-canvas)',
                border: '1px solid var(--pf-border)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '11px',
                }}
              >
                <span style={{ fontWeight: 600, color: 'var(--pf-text-primary)' }}>
                  2. Resultado Pixel Art ({width}×{height})
                </span>
                <span className="pf-badge pf-badge--ok">
                  {pixBuf.width}×{pixBuf.height} células
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '234px',
                  backgroundColor: 'var(--pf-bg-viewport)',
                  borderRadius: '6px',
                  padding: '8px',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: `${previewDisplayW}px`,
                    height: `${previewDisplayH}px`,
                    border: '1px solid var(--pf-accent)',
                    boxShadow: 'var(--pf-shadow-md)',
                  }}
                >
                  <div
                    className="pf-canvas-checkerboard"
                    style={{
                      backgroundSize: '12px 12px',
                      backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
                    }}
                    aria-hidden="true"
                  />
                  <canvas
                    ref={previewCanvasRef}
                    width={pixBuf.width}
                    height={pixBuf.height}
                    data-testid="crop-live-preview-canvas"
                    className="pf-pixel-canvas"
                    style={{
                      position: 'relative',
                      width: `${previewDisplayW}px`,
                      height: `${previewDisplayH}px`,
                      display: 'block',
                      zIndex: 1,
                    }}
                  />
                </div>
              </div>

              {/* Opções de Amostragem, Perfis de Estilo, Dithering, Remoção de Fundo e Paleta dentro do Modal */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '10px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}>
                  Perfis Rápidos de Pixelização (1 Clique):
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {IMAGE_CONVERSION_PRESETS.map((preset) => {
                    const active = referenceImage.options.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`pf-mini-btn ${active ? 'pf-mini-btn--active' : ''}`}
                        onClick={() => applyReferenceConversionPreset(preset.id)}
                        title={preset.description}
                        style={{ flex: '1 1 auto', fontSize: '10px' }}
                      >
                        <span>{preset.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <label
                      htmlFor="pf-modal-max-colors"
                      style={{ fontSize: '10px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}
                    >
                      Limite de Cores:
                    </label>
                    <select
                      id="pf-modal-max-colors"
                      className="pf-select"
                      value={referenceImage.options.maxColors}
                      disabled={referenceImage.options.quantizeToActivePalette}
                      onChange={(e) =>
                        updateReferenceImageOptions({ maxColors: Number(e.target.value) })
                      }
                    >
                      <option value={4}>4 Cores (Game Boy)</option>
                      <option value={8}>8 Cores (8-Bit)</option>
                      <option value={12}>12 Cores (Compacto)</option>
                      <option value={16}>16 Cores (Sprite Padrão)</option>
                      <option value={24}>24 Cores (16-Bit)</option>
                      <option value={32}>32 Cores (Detalhado)</option>
                      <option value={64}>64 Cores (Alta Cor)</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <label
                      htmlFor="pf-modal-dither-mode"
                      style={{ fontSize: '10px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}
                    >
                      Textura / Dithering:
                    </label>
                    <select
                      id="pf-modal-dither-mode"
                      className="pf-select"
                      value={referenceImage.options.ditherMode}
                      onChange={(e) => {
                        const nextMode = e.target.value as ImageDitherMode;
                        updateReferenceImageOptions({
                          ditherMode: nextMode,
                          dithering: nextMode !== 'none',
                        });
                      }}
                    >
                      <option value="none">Sem Dither (Clusters Limpos)</option>
                      <option value="atkinson">Atkinson (Difusão Suave)</option>
                      <option value="bayer_4x4">Bayer 4×4 (Gradiente Retrô)</option>
                      <option value="bayer_2x2">Bayer 2×2 (Xadrez Clássico)</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <label
                      htmlFor="pf-modal-downsample-method"
                      style={{ fontSize: '10px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}
                    >
                      Amostragem de Célula:
                    </label>
                    <select
                      id="pf-modal-downsample-method"
                      className="pf-select"
                      value={referenceImage.options.downsampleMethod}
                      onChange={(e) =>
                        updateReferenceImageOptions({
                          downsampleMethod: e.target.value as ImageDownsampleMethod,
                        })
                      }
                    >
                      <option value="edge_aware">Realce de Traço & Bordas</option>
                      <option value="area_average">Média de Área (Suave)</option>
                      <option value="dominant">Cor Dominante (Contornos)</option>
                      <option value="nearest">Nearest-Neighbor (Direto)</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <label
                      htmlFor="pf-modal-remove-bg"
                      style={{ fontSize: '10px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}
                    >
                      Fundo da Imagem:
                    </label>
                    <select
                      id="pf-modal-remove-bg"
                      className="pf-select"
                      value={referenceImage.options.removeBackground}
                      onChange={(e) =>
                        updateReferenceImageOptions({
                          removeBackground: e.target.value as BackgroundRemovalMode,
                        })
                      }
                    >
                      <option value="none">Manter Fundo Original</option>
                      <option value="flood_corners">Recortar Fundo (Bordas)</option>
                      <option value="chroma_key">Chroma-Key Global</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '6px' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
                    <input
                      type="checkbox"
                      checked={referenceImage.options.quantizeToActivePalette}
                      onChange={(e) =>
                        updateReferenceImageOptions({ quantizeToActivePalette: e.target.checked })
                      }
                    />
                    <span>Paleta Ativa</span>
                  </label>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
                    <input
                      type="checkbox"
                      checked={referenceImage.options.cleanupOrphans}
                      onChange={(e) =>
                        updateReferenceImageOptions({ cleanupOrphans: e.target.checked })
                      }
                    />
                    <span>Limpar Ruído</span>
                  </label>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
                    <input
                      type="checkbox"
                      checked={referenceImage.options.autoOutline}
                      onChange={(e) =>
                        updateReferenceImageOptions({ autoOutline: e.target.checked })
                      }
                    />
                    <span>Contorno 1px</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="pf-modal__footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                onClick={resetReferenceCrop}
                aria-label="Resetar enquadramento para o centro"
              >
                <RotateCcw size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                {tr('Resetar Centro (1.0x)', 'Reset Center (1.0x)')}
              </button>
              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                onClick={() => extractReferencePaletteToStudio()}
                title={tr('Extrair cores da imagem convertida para uma nova paleta do estúdio', 'Extract colors from converted image into a new studio palette')}
                aria-label={tr('Extrair paleta no modal de recorte', 'Extract palette in crop dialog')}
              >
                <Palette size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                {tr('Extrair Paleta', 'Extract Palette')}
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                onClick={() => setReferenceCropDialogOpen(false)}
                aria-label={tr('Confirmar enquadramento como referência', 'Confirm framing as reference')}
                data-testid="confirm-crop-reference-btn"
              >
                <Check size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                {tr('Confirmar Enquadramento (Referência)', 'Confirm Framing (Reference)')}
              </button>
              <button
                type="button"
                className="pf-btn pf-btn--primary"
                onClick={handleApplyDirectlyAsLayer}
                aria-label={tr('Converter e aplicar recorte como camada editável', 'Convert and apply crop as editable layer')}
                data-testid="apply-crop-as-layer-btn"
              >
                <Layers size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                {tr(`Aplicar como Camada (${width}×${height})`, `Apply as Layer (${width}×${height})`)}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
