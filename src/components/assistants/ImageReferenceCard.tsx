import React from 'react';
import { Crop, HelpCircle, ImagePlus, Layers, Sparkles, X } from 'lucide-react';
import { decodePng } from '../../core/io/pngCodec';
import type { ImageDownsampleMethod } from '../../core/raster/imageReference';
import { createPixelBuffer } from '../../core/raster/pixelBuffer';
import { useEditorStore } from '../../store/editorStore';

export const ImageReferenceCard: React.FC = () => {
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const referenceImage = useEditorStore((s) => s.referenceImage);
  const loadReferenceImageBuffer = useEditorStore((s) => s.loadReferenceImageBuffer);
  const loadSampleReferenceImage = useEditorStore((s) => s.loadSampleReferenceImage);
  const updateReferenceImageOptions = useEditorStore((s) => s.updateReferenceImageOptions);
  const setReferenceDisplayMode = useEditorStore((s) => s.setReferenceDisplayMode);
  const setReferenceSourceMode = useEditorStore((s) => s.setReferenceSourceMode);
  const setReferenceOpacity = useEditorStore((s) => s.setReferenceOpacity);
  const setReferenceCropDialogOpen = useEditorStore((s) => s.setReferenceCropDialogOpen);
  const applyReferenceAsEditableLayer = useEditorStore((s) => s.applyReferenceAsEditableLayer);
  const clearReferenceImage = useEditorStore((s) => s.clearReferenceImage);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const handleUploadRealImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Imagem_Usuario';

    // 1. Tenta decodificar PNG nativo determinístico (funciona em Browser e Vitest/Node)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const decoded = decodePng(bytes);
      loadReferenceImageBuffer(decoded, cleanName, 'both', true);
      return;
    } catch {
      // Se for JPG/WebP/BMP, decodifica via HTMLImageElement + Canvas preservando a proporção exata
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const natW = Math.max(1, img.naturalWidth || 128);
      const natH = Math.max(1, img.naturalHeight || 128);
      const ratio = Math.min(1, 2048 / Math.max(natW, natH));
      const w = Math.max(1, Math.round(natW * ratio));
      const h = Math.max(1, Math.round(natH * ratio));
      const offscreen = document.createElement('canvas');
      offscreen.width = w;
      offscreen.height = h;
      const ctx = offscreen.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const buf = createPixelBuffer(w, h, new Uint8ClampedArray(imgData.data));
        loadReferenceImageBuffer(buf, cleanName, 'both', true);
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div
      className="pf-panel"
      aria-label="Conversor de Imagem Real para Pixel Art em Destaque"
      style={{
        background:
          'linear-gradient(180deg, rgba(245, 158, 11, 0.10) 0%, rgba(17, 21, 31, 0.96) 100%)',
        borderBottom: '1px solid rgba(245, 158, 11, 0.35)',
      }}
    >
      <div
        className="pf-assistant-card"
        style={{
          borderColor: 'var(--pf-accent)',
          boxShadow: '0 0 14px rgba(245, 158, 11, 0.14)',
        }}
        data-testid="image-to-pixel-assistant-card"
      >
        <div className="pf-assistant-card__title" style={{ justifyContent: 'space-between' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              color: 'var(--pf-accent)',
              fontWeight: 700,
            }}
          >
            <ImagePlus size={14} />
            <span>Imagem Real → Pixel Art & Referência</span>
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span
              className="pf-badge pf-badge--warn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}
            >
              <Sparkles size={10} />
              <span>Destaque</span>
            </span>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => openHelpDialog('image_conversion')}
              title="Como converter imagens para Pixel Art sem distorção (F1)"
              aria-label="Tutorial de conversão de imagem para pixel art"
              style={{ padding: '1px 4px' }}
            >
              <HelpCircle size={11} />
            </button>
            {referenceImage.hasReference && (
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--danger"
                onClick={clearReferenceImage}
                title="Remover imagem de referência"
                aria-label="Remover imagem de referência"
              >
                <X size={11} />
              </button>
            )}
          </div>
        </div>

        <label
          className="pf-file-upload-btn"
          style={{
            width: '100%',
            borderColor: 'var(--pf-accent)',
            color: 'var(--pf-text-primary)',
            backgroundColor: 'rgba(245, 158, 11, 0.08)',
          }}
        >
          <ImagePlus size={13} style={{ color: 'var(--pf-accent)' }} />
          <span>Escolher Imagem Real (PNG / JPG / WebP)...</span>
          <input
            type="file"
            accept="image/*"
            aria-label="Carregar imagem real para transformar em pixel art"
            onChange={handleUploadRealImageFile}
            style={{ display: 'none' }}
          />
        </label>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px' }}>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => loadSampleReferenceImage('portrait', 'both')}
            title="Carregar foto sintética de Retrato de Cavaleiro"
          >
            <span>Ex: Retrato</span>
          </button>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => loadSampleReferenceImage('landscape', 'both')}
            title="Carregar foto sintética de Paisagem Pôr do Sol"
          >
            <span>Ex: Paisagem</span>
          </button>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => loadSampleReferenceImage('crystal', 'both')}
            title="Carregar foto sintética de Cristal 3D"
          >
            <span>Ex: Cristal</span>
          </button>
        </div>

        {referenceImage.hasReference && (
          <>
            {/* Resumo de Proporção, Enquadramento e Recorte Não Distorcido (PF-IMG-001 / PF-IMG-002) */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '5px',
                padding: '6px 8px',
                borderRadius: '6px',
                backgroundColor: 'rgba(56, 189, 248, 0.08)',
                border: `1px solid ${
                  referenceImage.hasAspectMismatch ? 'var(--pf-accent)' : 'var(--pf-border)'
                }`,
              }}
              data-testid="reference-crop-summary"
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '10.5px',
                }}
              >
                <span style={{ color: 'var(--pf-text-secondary)' }}>
                  Origem:{' '}
                  <strong>
                    {referenceImage.originalBuffer?.width}×{referenceImage.originalBuffer?.height}px
                  </strong>
                </span>
                <span
                  className={`pf-badge ${
                    referenceImage.hasAspectMismatch ? 'pf-badge--warn' : 'pf-badge--ok'
                  }`}
                >
                  {referenceImage.hasAspectMismatch ? 'Proporção Ajustada' : 'Proporção 1:1'}
                </span>
              </div>
              <div style={{ fontSize: '10.5px', color: 'var(--pf-text-primary)' }}>
                Recorte:{' '}
                <strong data-testid="crop-rect-dimensions">
                  {referenceImage.effectiveCropRect?.width}×
                  {referenceImage.effectiveCropRect?.height}px
                </strong>{' '}
                → Grade:{' '}
                <strong>
                  {width}×{height}
                </strong>
              </div>
              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                style={{ width: '100%', padding: '4px 8px', fontSize: '11px' }}
                onClick={() => setReferenceCropDialogOpen(true)}
                aria-label="Ajustar enquadramento e recorte da imagem"
                data-testid="open-image-crop-btn"
              >
                <Crop size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                <span>Ajustar Enquadramento / Recorte</span>
              </button>
            </div>

            {/* Posição da Referência: Do Lado, Por Baixo ou Ambos */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '10px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}>
                Posição da Referência para Desenhar:
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px' }}>
                <button
                  type="button"
                  className={`pf-mini-btn ${
                    referenceImage.displayMode === 'side_by_side' ? 'pf-mini-btn--active' : ''
                  }`}
                  onClick={() => setReferenceDisplayMode('side_by_side')}
                  aria-label="Posicionar referência Do Lado"
                >
                  <span>Do Lado</span>
                </button>
                <button
                  type="button"
                  className={`pf-mini-btn ${
                    referenceImage.displayMode === 'underlay' ? 'pf-mini-btn--active' : ''
                  }`}
                  onClick={() => setReferenceDisplayMode('underlay')}
                  aria-label="Posicionar referência Por Baixo"
                >
                  <span>Por Baixo</span>
                </button>
                <button
                  type="button"
                  className={`pf-mini-btn ${
                    referenceImage.displayMode === 'both' ? 'pf-mini-btn--active' : ''
                  }`}
                  onClick={() => setReferenceDisplayMode('both')}
                  aria-label="Posicionar referência Do Lado e Por Baixo"
                >
                  <span>Ambos</span>
                </button>
              </div>
            </div>

            {/* Alternar entre Imagem Transformada em Pixel Art vs Imagem Original */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              <button
                type="button"
                className={`pf-mini-btn ${
                  referenceImage.sourceMode === 'pixelated' ? 'pf-mini-btn--active' : ''
                }`}
                onClick={() => setReferenceSourceMode('pixelated')}
                aria-label="Exibir imagem transformada em Pixel Art"
              >
                <span>Em Pixel Art</span>
              </button>
              <button
                type="button"
                className={`pf-mini-btn ${
                  referenceImage.sourceMode === 'original' ? 'pf-mini-btn--active' : ''
                }`}
                onClick={() => setReferenceSourceMode('original')}
                aria-label="Exibir imagem de referência original"
              >
                <span>Imagem Original</span>
              </button>
            </div>

            {/* Algoritmo de Redução (Downsampling) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <label
                htmlFor="pf-ref-downsample-method"
                style={{ fontSize: '10px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}
              >
                Algoritmo de Amostragem:
              </label>
              <select
                id="pf-ref-downsample-method"
                className="pf-select"
                aria-label="Algoritmo de amostragem para conversão em pixel art"
                value={referenceImage.options.downsampleMethod}
                onChange={(e) =>
                  updateReferenceImageOptions({
                    downsampleMethod: e.target.value as ImageDownsampleMethod,
                  })
                }
              >
                <option value="area_average">Média de Área (Box Filter Anti-Aliasing)</option>
                <option value="dominant">Cor Dominante (Preserva Contornos Nítidos)</option>
                <option value="nearest">Nearest-Neighbor (Amostragem Direta)</option>
              </select>
            </div>

            {/* Opacidade do Modo Por Baixo (Tracing) */}
            <div className="pf-layer-opacity-bar">
              <label htmlFor="pf-ref-opacity" style={{ fontSize: '10.5px' }}>
                Opacidade (Por Baixo): <strong>{referenceImage.opacity}%</strong>
              </label>
              <input
                id="pf-ref-opacity"
                type="range"
                min={10}
                max={100}
                value={referenceImage.opacity}
                onChange={(e) => setReferenceOpacity(Number(e.target.value))}
                className="pf-slider"
              />
            </div>

            {/* Opções de Pixelização */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
                <input
                  type="checkbox"
                  checked={referenceImage.options.quantizeToActivePalette}
                  onChange={(e) =>
                    updateReferenceImageOptions({ quantizeToActivePalette: e.target.checked })
                  }
                />
                <span>Usar Paleta Ativa</span>
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
                <input
                  type="checkbox"
                  checked={referenceImage.options.dithering}
                  onChange={(e) => updateReferenceImageOptions({ dithering: e.target.checked })}
                />
                <span>Dithering</span>
              </label>
            </div>

            <button
              type="button"
              className="pf-btn pf-btn--primary"
              style={{ width: '100%', padding: '5px 10px' }}
              onClick={applyReferenceAsEditableLayer}
              aria-label="Transformar imagem em camada editável"
            >
              <Layers size={13} style={{ marginRight: 5 }} />
              <span>Transformar em Camada Editável</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
