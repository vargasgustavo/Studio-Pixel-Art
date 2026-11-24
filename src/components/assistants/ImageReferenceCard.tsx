import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crop,
  HelpCircle,
  ImagePlus,
  Layers,
  Palette,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { decodePng } from '../../core/io/pngCodec';
import {
  IMAGE_CONVERSION_PRESETS,
  type BackgroundRemovalMode,
  type ImageDitherMode,
  type ImageDownsampleMethod,
} from '../../core/raster/imageReference';
import { createPixelBuffer } from '../../core/raster/pixelBuffer';
import { useEditorStore } from '../../store/editorStore';

export const ImageReferenceCard: React.FC = () => {
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const referenceImage = useEditorStore((s) => s.referenceImage);
  const loadReferenceImageBuffer = useEditorStore((s) => s.loadReferenceImageBuffer);
  const loadSampleReferenceImage = useEditorStore((s) => s.loadSampleReferenceImage);
  const updateReferenceImageOptions = useEditorStore((s) => s.updateReferenceImageOptions);
  const applyReferenceConversionPreset = useEditorStore((s) => s.applyReferenceConversionPreset);
  const extractReferencePaletteToStudio = useEditorStore((s) => s.extractReferencePaletteToStudio);
  const setReferenceDisplayMode = useEditorStore((s) => s.setReferenceDisplayMode);
  const setReferenceSourceMode = useEditorStore((s) => s.setReferenceSourceMode);
  const setReferenceOpacity = useEditorStore((s) => s.setReferenceOpacity);
  const setReferenceCropDialogOpen = useEditorStore((s) => s.setReferenceCropDialogOpen);
  const applyReferenceAsEditableLayer = useEditorStore((s) => s.applyReferenceAsEditableLayer);
  const clearReferenceImage = useEditorStore((s) => s.clearReferenceImage);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const [showAdvancedPdi, setShowAdvancedPdi] = useState(false);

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

  const opts = referenceImage.options;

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
            {/* 1. Perfis Rápidos de Estilo em 1 Clique (PDI Presets) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '10px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}>
                Perfis Rápidos de Pixelização (1 Clique):
              </span>
              <div
                style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}
                role="group"
                aria-label="Perfis rápidos de conversão para Pixel Art"
              >
                {IMAGE_CONVERSION_PRESETS.map((preset) => {
                  const active = opts.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`pf-mini-btn ${active ? 'pf-mini-btn--active' : ''}`}
                      onClick={() => applyReferenceConversionPreset(preset.id)}
                      title={preset.description}
                      data-testid={`conversion-preset-${preset.id}`}
                      style={{ flex: '1 1 auto', fontSize: '10px' }}
                    >
                      <span>{preset.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Resumo de Proporção, Enquadramento e Recorte Não Distorcido */}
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

            {/* 3. Posição da Referência: Do Lado, Por Baixo ou Ambos */}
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

            {/* 4. Alternar entre Imagem Transformada em Pixel Art vs Imagem Original */}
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

            {/* 5. Controles Rápidos de Cores, Dithering e Remoção de Fundo */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <label
                  htmlFor="pf-ref-max-colors"
                  style={{ fontSize: '9.5px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}
                >
                  Limite de Cores:
                </label>
                <select
                  id="pf-ref-max-colors"
                  className="pf-select"
                  aria-label="Limite máximo de cores na conversão"
                  value={opts.maxColors}
                  disabled={opts.quantizeToActivePalette}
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
                  htmlFor="pf-ref-dither-mode"
                  style={{ fontSize: '9.5px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}
                >
                  Textura / Dithering:
                </label>
                <select
                  id="pf-ref-dither-mode"
                  className="pf-select"
                  aria-label="Modo de dithering para conversão em pixel art"
                  value={opts.ditherMode}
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

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <label
                  htmlFor="pf-ref-downsample-method"
                  style={{ fontSize: '9.5px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}
                >
                  Amostragem de Célula:
                </label>
                <select
                  id="pf-ref-downsample-method"
                  className="pf-select"
                  aria-label="Algoritmo de amostragem para conversão em pixel art"
                  value={opts.downsampleMethod}
                  onChange={(e) =>
                    updateReferenceImageOptions({
                      downsampleMethod: e.target.value as ImageDownsampleMethod,
                    })
                  }
                >
                  <option value="edge_aware">Realce de Traço & Bordas</option>
                  <option value="area_average">Média de Área (Suave)</option>
                  <option value="dominant">Cor Dominante (Sólido)</option>
                  <option value="nearest">Nearest-Neighbor (Direto)</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <label
                  htmlFor="pf-ref-remove-bg"
                  style={{ fontSize: '9.5px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}
                >
                  Fundo da Imagem:
                </label>
                <select
                  id="pf-ref-remove-bg"
                  className="pf-select"
                  aria-label="Modo de remoção automática de fundo"
                  value={opts.removeBackground}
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

            {/* Toggles rápidos de Qualidade de Pixel Art */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
                <input
                  type="checkbox"
                  checked={opts.quantizeToActivePalette}
                  onChange={(e) =>
                    updateReferenceImageOptions({ quantizeToActivePalette: e.target.checked })
                  }
                />
                <span>Usar Paleta Ativa</span>
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
                <input
                  type="checkbox"
                  checked={opts.cleanupOrphans}
                  onChange={(e) =>
                    updateReferenceImageOptions({ cleanupOrphans: e.target.checked })
                  }
                />
                <span>Limpar Ruído</span>
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
                <input
                  type="checkbox"
                  checked={opts.autoOutline}
                  onChange={(e) => updateReferenceImageOptions({ autoOutline: e.target.checked })}
                />
                <span>Contorno 1px</span>
              </label>
            </div>

            {/* Seção Expansível de Ajustes Finos de PDI */}
            <button
              type="button"
              className="pf-mini-btn"
              style={{ width: '100%', justifyContent: 'space-between', padding: '4px 8px' }}
              onClick={() => setShowAdvancedPdi(!showAdvancedPdi)}
              aria-expanded={showAdvancedPdi}
              data-testid="toggle-advanced-pdi-btn"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Sliders size={11} />
                <span>Ajustes Finos (Contraste, Saturação, Nitidez)</span>
              </span>
              {showAdvancedPdi ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>

            {showAdvancedPdi && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  padding: '6px 8px',
                  borderRadius: '6px',
                  backgroundColor: 'rgba(0, 0, 0, 0.22)',
                  border: '1px solid var(--pf-border)',
                }}
              >
                <div className="pf-layer-opacity-bar">
                  <label htmlFor="pf-ref-contrast" style={{ fontSize: '10px' }}>
                    Contraste: <strong>+{opts.contrastBoost}</strong>
                  </label>
                  <input
                    id="pf-ref-contrast"
                    type="range"
                    min={0}
                    max={50}
                    value={opts.contrastBoost}
                    onChange={(e) =>
                      updateReferenceImageOptions({ contrastBoost: Number(e.target.value) })
                    }
                    className="pf-slider"
                  />
                </div>

                <div className="pf-layer-opacity-bar">
                  <label htmlFor="pf-ref-saturation" style={{ fontSize: '10px' }}>
                    Saturação: <strong>{opts.saturationBoost > 0 ? `+${opts.saturationBoost}` : opts.saturationBoost}%</strong>
                  </label>
                  <input
                    id="pf-ref-saturation"
                    type="range"
                    min={-50}
                    max={60}
                    value={opts.saturationBoost}
                    onChange={(e) =>
                      updateReferenceImageOptions({ saturationBoost: Number(e.target.value) })
                    }
                    className="pf-slider"
                  />
                </div>

                <div className="pf-layer-opacity-bar">
                  <label htmlFor="pf-ref-edge-sharpness" style={{ fontSize: '10px' }}>
                    Nitidez de Traço / Bordas: <strong>{opts.edgeSharpness}%</strong>
                  </label>
                  <input
                    id="pf-ref-edge-sharpness"
                    type="range"
                    min={0}
                    max={100}
                    value={opts.edgeSharpness}
                    onChange={(e) =>
                      updateReferenceImageOptions({ edgeSharpness: Number(e.target.value) })
                    }
                    className="pf-slider"
                  />
                </div>
              </div>
            )}

            {/* Ações Finais: Extrair Paleta para o Estúdio + Transformar em Camada Editável */}
            <div style={{ display: 'flex', gap: '5px' }}>
              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                style={{ flex: 1, padding: '5px 8px', fontSize: '10.5px' }}
                onClick={() => extractReferencePaletteToStudio()}
                title="Extrair as cores desta imagem convertida e criar uma nova paleta ativa no estúdio"
                aria-label="Extrair paleta de cores da imagem"
                data-testid="extract-reference-palette-btn"
              >
                <Palette size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                <span>Extrair Paleta</span>
              </button>

              <button
                type="button"
                className="pf-btn pf-btn--primary"
                style={{ flex: 1.4, padding: '5px 10px', fontSize: '10.5px' }}
                onClick={applyReferenceAsEditableLayer}
                aria-label="Transformar imagem em camada editável"
              >
                <Layers size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                <span>+ Camada Editável</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
