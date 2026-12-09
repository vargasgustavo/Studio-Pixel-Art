import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crop,
  HelpCircle,
  ImagePlus,
  Layers,
  Paintbrush,
  Palette,
  Play,
  Sliders,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import { decodePng } from '../../core/io/pngCodec';
import {
  IMAGE_CONVERSION_PRESETS,
  type BackgroundRemovalMode,
  type ImageDitherMode,
  type ImageDownsampleMethod,
} from '../../core/raster/imageReference';
import {
  extractReferencePaletteBreakdown,
  type ReferenceDrawTarget,
} from '../../core/raster/referenceAutoDraw';
import { createPixelBuffer } from '../../core/raster/pixelBuffer';
import { useI18n } from '../../hooks/useI18n';
import { useEditorStore } from '../../store/editorStore';

export const ImageReferenceCard: React.FC = () => {
  const { tr } = useI18n();
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const referenceImage = useEditorStore((s) => s.referenceImage);
  const referenceDrawSettings = useEditorStore((s) => s.referenceDrawSettings);
  const referenceAutoDrawProgress = useEditorStore((s) => s.referenceAutoDrawProgress);
  const loadReferenceImageBuffer = useEditorStore((s) => s.loadReferenceImageBuffer);
  const updateReferenceImageOptions = useEditorStore((s) => s.updateReferenceImageOptions);
  const updateReferenceDrawSettings = useEditorStore((s) => s.updateReferenceDrawSettings);
  const applyReferenceConversionPreset = useEditorStore((s) => s.applyReferenceConversionPreset);
  const extractReferencePaletteToStudio = useEditorStore((s) => s.extractReferencePaletteToStudio);
  const setReferenceDisplayMode = useEditorStore((s) => s.setReferenceDisplayMode);
  const setReferenceSourceMode = useEditorStore((s) => s.setReferenceSourceMode);
  const setReferenceOpacity = useEditorStore((s) => s.setReferenceOpacity);
  const setReferenceCropDialogOpen = useEditorStore((s) => s.setReferenceCropDialogOpen);
  const drawReferenceToCanvas = useEditorStore((s) => s.drawReferenceToCanvas);
  const startAnimatedReferenceAutoDraw = useEditorStore((s) => s.startAnimatedReferenceAutoDraw);
  const finishAnimatedReferenceAutoDraw = useEditorStore((s) => s.finishAnimatedReferenceAutoDraw);
  const cancelAnimatedReferenceAutoDraw = useEditorStore((s) => s.cancelAnimatedReferenceAutoDraw);
  const setPrimaryColor = useEditorStore((s) => s.setPrimaryColor);
  const setSecondaryColor = useEditorStore((s) => s.setSecondaryColor);
  const clearReferenceImage = useEditorStore((s) => s.clearReferenceImage);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const [showAdvancedPdi, setShowAdvancedPdi] = useState(false);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const referencePaletteBreakdown = useMemo(() => {
    if (!referenceImage.pixelatedBuffer) return [];
    return extractReferencePaletteBreakdown(referenceImage.pixelatedBuffer, 64);
  }, [referenceImage.pixelatedBuffer]);

  const copyHexText = (text: string, marker: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedHex(marker);
    window.setTimeout(() => {
      setCopiedHex((cur) => (cur === marker ? null : cur));
    }, 1400);
  };

  const handleUploadRealImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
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
    img.onerror = () => {
      URL.revokeObjectURL(url);
    };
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
    >
      <div
        className="pf-assistant-card"
        style={{
          borderColor: referenceImage.hasReference ? 'var(--pf-accent)' : 'var(--pf-border-strong)',
        }}
        data-testid="image-to-pixel-assistant-card"
      >
        <div
          className="pf-assistant-card__title"
          style={{ justifyContent: 'space-between', gap: '4px', minWidth: 0 }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              color: 'var(--pf-text-primary)',
              fontWeight: 700,
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            <ImagePlus size={14} style={{ flexShrink: 0, color: 'var(--pf-accent)' }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {tr('Foto Real → Pixel Art', 'Real Photo → Pixel Art')}
            </span>
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
            {referenceImage.hasReference && (
              <span
                className="pf-badge pf-badge--warn"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}
              >
                <Sparkles size={10} />
                <span>{tr('Ativa', 'Active')}</span>
              </span>
            )}
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => openHelpDialog('image_conversion')}
              title={tr('Como converter imagens para Pixel Art sem distorção (F1)', 'How to convert images to Pixel Art without distortion (F1)')}
              aria-label={tr('Tutorial de conversão de imagem para pixel art', 'Image to pixel art tutorial')}
              style={{ padding: '1px 4px' }}
            >
              <HelpCircle size={11} />
            </button>
            {referenceImage.hasReference && (
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--danger"
                onClick={clearReferenceImage}
                title={tr('Remover imagem de referência', 'Remove reference image')}
                aria-label={tr('Remover imagem de referência', 'Remove reference image')}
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
            backgroundColor: 'var(--pf-accent-soft)',
          }}
        >
          <ImagePlus size={13} style={{ color: 'var(--pf-accent)' }} />
          <span>{tr('Escolher Imagem Real (PNG / JPG / WebP)...', 'Choose Real Image (PNG / JPG / WebP)...')}</span>
          <input
            type="file"
            accept="image/*"
            aria-label={tr('Carregar imagem real para transformar em pixel art', 'Upload real image to convert to pixel art')}
            onChange={handleUploadRealImageFile}
            style={{ display: 'none' }}
          />
        </label>

        {/* Opção rápida: Desenhar automaticamente no quadro ao importar */}
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '10px',
            color: 'var(--pf-text-secondary)',
            cursor: 'pointer',
          }}
          title={tr('Quando ativo, qualquer imagem importada já é desenhada automaticamente no quadro em pixel art', 'When enabled, any imported image is automatically drawn onto the canvas as pixel art')}
        >
          <input
            type="checkbox"
            checked={referenceDrawSettings.autoDrawOnImport}
            onChange={(e) =>
              updateReferenceDrawSettings({ autoDrawOnImport: e.target.checked })
            }
            data-testid="toggle-autodraw-on-import"
          />
          <span>{tr('Desenhar automaticamente no quadro ao importar', 'Auto-draw to canvas on import')}</span>
        </label>

        {!referenceImage.hasReference && (
          <span
            style={{
              fontSize: '10.5px',
              color: 'var(--pf-text-secondary)',
              lineHeight: 1.35,
            }}
          >
            {tr(
              'Importe uma imagem do seu dispositivo para converter em Pixel Art ou posicionar como referência Do Lado / Por Baixo.',
              'Import an image from your device to convert into Pixel Art or place Side-by-Side / Underlay as reference.'
            )}
          </span>
        )}

        {referenceImage.hasReference && (
          <>
            {/* 1. Perfis Rápidos de Estilo em 1 Clique (PDI Presets) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ fontSize: '10px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}>
                {tr('Perfis Rápidos de Pixelização (1 Clique):', 'Quick Pixelization Presets (1 Click):')}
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
                  {tr('Origem:', 'Source:')}{' '}
                  <strong>
                    {referenceImage.originalBuffer?.width}×{referenceImage.originalBuffer?.height}px
                  </strong>
                </span>
                <span
                  className={`pf-badge ${
                    referenceImage.hasAspectMismatch ? 'pf-badge--warn' : 'pf-badge--ok'
                  }`}
                >
                  {referenceImage.hasAspectMismatch ? tr('Proporção Ajustada', 'Aspect Fitted') : tr('Proporção 1:1', '1:1 Aspect')}
                </span>
              </div>
              <div style={{ fontSize: '10.5px', color: 'var(--pf-text-primary)' }}>
                {tr('Recorte:', 'Crop:')}{' '}
                <strong data-testid="crop-rect-dimensions">
                  {referenceImage.effectiveCropRect?.width}×
                  {referenceImage.effectiveCropRect?.height}px
                </strong>{' '}
                → {tr('Grade:', 'Grid:')}{' '}
                <strong>
                  {width}×{height}
                </strong>
              </div>
              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                style={{ width: '100%', padding: '4px 8px', fontSize: '11px' }}
                onClick={() => setReferenceCropDialogOpen(true)}
                aria-label={tr('Ajustar enquadramento e recorte da imagem', 'Adjust image framing and crop')}
                data-testid="open-image-crop-btn"
              >
                <Crop size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                <span>{tr('Ajustar Enquadramento / Recorte', 'Adjust Framing / Crop')}</span>
              </button>
            </div>

            {/* 3. Posição da Referência: Do Lado, Por Baixo ou Ambos */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '10px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}>
                {tr('Posição da Referência para Desenhar:', 'Reference Position:')}
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px' }}>
                <button
                  type="button"
                  className={`pf-mini-btn ${
                    referenceImage.displayMode === 'side_by_side' ? 'pf-mini-btn--active' : ''
                  }`}
                  onClick={() => setReferenceDisplayMode('side_by_side')}
                  aria-label={tr('Posicionar referência Do Lado', 'Place reference Side-by-Side')}
                >
                  <span>{tr('Do Lado', 'Side')}</span>
                </button>
                <button
                  type="button"
                  className={`pf-mini-btn ${
                    referenceImage.displayMode === 'underlay' ? 'pf-mini-btn--active' : ''
                  }`}
                  onClick={() => setReferenceDisplayMode('underlay')}
                  aria-label={tr('Posicionar referência Por Baixo', 'Place reference Underlay')}
                >
                  <span>{tr('Por Baixo', 'Underlay')}</span>
                </button>
                <button
                  type="button"
                  className={`pf-mini-btn ${
                    referenceImage.displayMode === 'both' ? 'pf-mini-btn--active' : ''
                  }`}
                  onClick={() => setReferenceDisplayMode('both')}
                  aria-label={tr('Posicionar referência Do Lado e Por Baixo', 'Place reference Side-by-Side and Underlay')}
                >
                  <span>{tr('Ambos', 'Both')}</span>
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
                aria-label={tr('Exibir imagem transformada em Pixel Art', 'Show Pixel Art version')}
              >
                <span>{tr('Em Pixel Art', 'Pixel Art')}</span>
              </button>
              <button
                type="button"
                className={`pf-mini-btn ${
                  referenceImage.sourceMode === 'original' ? 'pf-mini-btn--active' : ''
                }`}
                onClick={() => setReferenceSourceMode('original')}
                aria-label={tr('Exibir imagem de referência original', 'Show original reference image')}
              >
                <span>{tr('Imagem Original', 'Original Image')}</span>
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
                  backgroundColor: 'var(--pf-bg-panel-header)',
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

            {/* Seção: Paleta de Cores da Referência com Códigos #HEX */}
            {referencePaletteBreakdown.length > 0 && (
              <div
                data-testid="reference-hex-palette"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  padding: '7px 8px',
                  borderRadius: '7px',
                  backgroundColor: 'var(--pf-bg-panel-header)',
                  border: '1px solid var(--pf-border-strong)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '4px',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      color: 'var(--pf-text-primary)',
                    }}
                  >
                    <Palette size={11} style={{ color: 'var(--pf-accent)' }} />
                    <span>
                      {tr(`Paleta da Referência (${referencePaletteBreakdown.length} cores)`, `Reference Palette (${referencePaletteBreakdown.length} colors)`)}
                    </span>
                  </span>
                  <div style={{ display: 'inline-flex', gap: '3px' }}>
                    <button
                      type="button"
                      className="pf-mini-btn"
                      onClick={() =>
                        copyHexText(
                          referencePaletteBreakdown.map((s) => s.hex).join(', '),
                          '__ALL__'
                        )
                      }
                      title={tr('Copiar todos os códigos #HEX desta imagem', 'Copy all #HEX codes from this image')}
                      data-testid="copy-all-ref-hex-btn"
                      style={{ fontSize: '9.5px', padding: '1px 5px' }}
                    >
                      {copiedHex === '__ALL__' ? <Check size={10} /> : <Copy size={10} />}
                      <span>{copiedHex === '__ALL__' ? tr('Copiado', 'Copied') : tr('Copiar #HEX', 'Copy #HEX')}</span>
                    </button>
                    <button
                      type="button"
                      className="pf-mini-btn pf-mini-btn--active"
                      onClick={() => extractReferencePaletteToStudio()}
                      title={tr('Salvar estas cores como uma paleta ativa no estúdio', 'Save these colors as an active studio palette')}
                      aria-label={tr('Extrair paleta de cores da imagem', 'Extract image color palette')}
                      data-testid="extract-reference-palette-btn"
                      style={{ fontSize: '9.5px', padding: '1px 5px' }}
                    >
                      <span>{tr('+ Salvar', '+ Save')}</span>
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '4px',
                    maxHeight: '132px',
                    overflowY: 'auto',
                    paddingRight: '2px',
                  }}
                >
                  {referencePaletteBreakdown.map((sw) => (
                    <div
                      key={sw.hex}
                      data-testid={`ref-hex-chip-${sw.hex}`}
                      onClick={() => setPrimaryColor(sw.rgba)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setSecondaryColor(sw.rgba);
                      }}
                      title={`Clique: Cor Primária (${sw.hex}) • Botão Direito: Cor Secundária • ${sw.pixelCount}px (${sw.percentage}%)`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '4px',
                        padding: '3px 5px',
                        borderRadius: '5px',
                        backgroundColor: 'var(--pf-bg-panel)',
                        border: '1px solid var(--pf-border)',
                        cursor: 'pointer',
                        minWidth: 0,
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            width: '13px',
                            height: '13px',
                            borderRadius: '3px',
                            backgroundColor: sw.hex,
                            border: '1px solid var(--pf-border-strong)',
                            flexShrink: 0,
                          }}
                        />
                        <span
                          style={{
                            fontFamily: "'JetBrains Mono', 'Consolas', monospace",
                            fontSize: '9.5px',
                            fontWeight: 700,
                            color: 'var(--pf-text-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {sw.hex}
                        </span>
                      </span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          flexShrink: 0,
                        }}
                      >
                        <span
                          style={{
                            fontSize: '8.5px',
                            color: 'var(--pf-text-muted)',
                            fontFamily: "'JetBrains Mono', 'Consolas', monospace",
                          }}
                        >
                          {sw.percentage}%
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            copyHexText(sw.hex, sw.hex);
                          }}
                          title={`Copiar código ${sw.hex}`}
                          aria-label={`Copiar código ${sw.hex}`}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color:
                              copiedHex === sw.hex
                                ? 'var(--pf-success)'
                                : 'var(--pf-text-muted)',
                            padding: '1px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                          }}
                        >
                          {copiedHex === sw.hex ? <Check size={10} /> : <Copy size={10} />}
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
                <span style={{ fontSize: '9px', color: 'var(--pf-text-muted)' }}>
                  Clique na cor = Primária • Botão direito = Secundária • Ícone = Copiar #HEX
                </span>
              </div>
            )}

            {/* Seção: Desenhar Referência Direto no Quadro (Instantâneo, Animado ou 3 Camadas) */}
            <div
              data-testid="reference-autodraw-controls"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                padding: '8px',
                borderRadius: '8px',
                backgroundColor: 'var(--pf-bg-panel-header)',
                border: '1px solid var(--pf-accent)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '4px',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    color: 'var(--pf-accent)',
                  }}
                >
                  <Paintbrush size={11} />
                  <span>{tr('Desenhar Referência no Quadro', 'Draw Reference to Canvas')}</span>
                </span>
                <span
                  style={{
                    fontSize: '9px',
                    color: 'var(--pf-text-muted)',
                    fontFamily: "'JetBrains Mono', 'Consolas', monospace",
                  }}
                >
                  Alt+A
                </span>
              </div>

              {/* Escolha do destino */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                {(
                  [
                    {
                      id: 'new_layer',
                      label: tr('+ Nova Camada', '+ New Layer'),
                      hint: tr('Cria uma nova camada com a pixel art', 'Creates a new layer with the pixel art'),
                    },
                    {
                      id: 'active_layer_merge',
                      label: tr('Mesclar na Ativa', 'Merge Active'),
                      hint: tr('Pinta por cima da camada atual preservando áreas transparentes', 'Paints over active layer preserving transparency'),
                    },
                    {
                      id: 'active_layer_replace',
                      label: tr('Substituir Ativa', 'Replace Active'),
                      hint: tr('Limpa a camada atual e desenha a referência nela', 'Clears active layer and draws reference onto it'),
                    },
                    {
                      id: 'separated_layers',
                      label: tr('Separar 3 Camadas', 'Split 3 Layers'),
                      hint: tr('Auto-separa em Contorno + Cores Base + Sombras & Luzes', 'Auto-splits into Outline + Base Colors + Shade & Light'),
                    },
                  ] as { id: ReferenceDrawTarget; label: string; hint: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`pf-mini-btn ${
                      referenceDrawSettings.target === item.id ? 'pf-mini-btn--active' : ''
                    }`}
                    onClick={() => updateReferenceDrawSettings({ target: item.id })}
                    title={item.hint}
                    data-testid={`ref-draw-target-${item.id}`}
                    style={{
                      fontSize: '9.5px',
                      padding: '4px 5px',
                      justifyContent: 'center',
                    }}
                  >
                    {item.id === 'separated_layers' && <Layers size={10} />}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              {/* Opções rápidas */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '9.5px' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={referenceDrawSettings.hideUnderlayAfterDraw}
                    onChange={(e) =>
                      updateReferenceDrawSettings({ hideUnderlayAfterDraw: e.target.checked })
                    }
                  />
                  <span>{tr('Ocultar fundo guia', 'Hide guide underlay')}</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={referenceDrawSettings.applyToAllFrames}
                    onChange={(e) =>
                      updateReferenceDrawSettings({ applyToAllFrames: e.target.checked })
                    }
                  />
                  <span>{tr('Todos os quadros', 'All frames')}</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={referenceDrawSettings.extractPaletteOnDraw}
                    onChange={(e) =>
                      updateReferenceDrawSettings({ extractPaletteOnDraw: e.target.checked })
                    }
                  />
                  <span>{tr('+ Paleta', '+ Palette')}</span>
                </label>
              </div>

              {/* Modo Carimbo Livre (Stamp & Fit — Escala e Posição X/Y) */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  padding: '5px 7px',
                  borderRadius: '6px',
                  backgroundColor: 'var(--pf-bg-panel)',
                  border: '1px solid var(--pf-border)',
                }}
                data-testid="reference-stamp-fit-controls"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px' }}>
                  <span style={{ fontWeight: 600, color: 'var(--pf-text-secondary)' }}>
                    Carimbo Livre (Escala / Posição):
                  </span>
                  <strong style={{ color: 'var(--pf-accent)' }}>
                    {referenceDrawSettings.stampScalePercent}% ({referenceDrawSettings.stampOffsetXPercent}%, {referenceDrawSettings.stampOffsetYPercent}%)
                  </strong>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '5px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '9px' }}>
                    <span>Escala: {referenceDrawSettings.stampScalePercent}%</span>
                    <input
                      type="range"
                      min={25}
                      max={100}
                      step={5}
                      value={referenceDrawSettings.stampScalePercent}
                      onChange={(e) =>
                        updateReferenceDrawSettings({ stampScalePercent: Number(e.target.value) })
                      }
                      className="pf-slider"
                      aria-label="Escala do carimbo de referência"
                      data-testid="ref-stamp-scale-slider"
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '9px' }}>
                    <span>Pos X: {referenceDrawSettings.stampOffsetXPercent}%</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={referenceDrawSettings.stampOffsetXPercent}
                      onChange={(e) =>
                        updateReferenceDrawSettings({ stampOffsetXPercent: Number(e.target.value) })
                      }
                      className="pf-slider"
                      aria-label="Posição horizontal do carimbo de referência"
                      data-testid="ref-stamp-x-slider"
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '9px' }}>
                    <span>Pos Y: {referenceDrawSettings.stampOffsetYPercent}%</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={referenceDrawSettings.stampOffsetYPercent}
                      onChange={(e) =>
                        updateReferenceDrawSettings({ stampOffsetYPercent: Number(e.target.value) })
                      }
                      className="pf-slider"
                      aria-label="Posição vertical do carimbo de referência"
                      data-testid="ref-stamp-y-slider"
                    />
                  </label>
                </div>
              </div>

              {/* Ordem do Auto-Desenho Animado */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                <span style={{ fontSize: '9.5px', color: 'var(--pf-text-secondary)' }}>
                  Ordem animada:
                </span>
                <div style={{ display: 'inline-flex', gap: '3px' }}>
                  <button
                    type="button"
                    className={`pf-mini-btn ${
                      referenceDrawSettings.animatedOrder === 'artistic' ? 'pf-mini-btn--active' : ''
                    }`}
                    onClick={() => updateReferenceDrawSettings({ animatedOrder: 'artistic' })}
                    style={{ fontSize: '9px', padding: '2px 6px' }}
                  >
                    Artística (Traço→Base→Luz)
                  </button>
                  <button
                    type="button"
                    className={`pf-mini-btn ${
                      referenceDrawSettings.animatedOrder === 'by_color' ? 'pf-mini-btn--active' : ''
                    }`}
                    onClick={() => updateReferenceDrawSettings({ animatedOrder: 'by_color' })}
                    style={{ fontSize: '9px', padding: '2px 6px' }}
                  >
                    Por Cor
                  </button>
                </div>
              </div>

              {/* Barra de Progresso ao Vivo durante Auto-Desenho Animado */}
              {referenceAutoDrawProgress.active ? (
                <div
                  data-testid="reference-autodraw-progress"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '5px',
                    padding: '6px 7px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--pf-bg-panel)',
                    border: '1px solid var(--pf-accent)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '10px',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 700 }}>
                      <span
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '2px',
                          backgroundColor: referenceAutoDrawProgress.currentHex,
                          border: '1px solid var(--pf-border-strong)',
                        }}
                      />
                      <span>{referenceAutoDrawProgress.currentStageLabel}</span>
                    </span>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '9.5px' }}>
                      {referenceAutoDrawProgress.currentHex} •{' '}
                      {Math.round(
                        (referenceAutoDrawProgress.drawnPixels /
                          Math.max(1, referenceAutoDrawProgress.totalPixels)) *
                          100
                      )}
                      %
                    </span>
                  </div>
                  <div
                    style={{
                      height: '6px',
                      borderRadius: '99px',
                      backgroundColor: 'var(--pf-bg-app)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.min(
                          100,
                          (referenceAutoDrawProgress.drawnPixels /
                            Math.max(1, referenceAutoDrawProgress.totalPixels)) *
                            100
                        )}%`,
                        backgroundColor: 'var(--pf-accent)',
                        transition: 'width 40ms linear',
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      type="button"
                      className="pf-btn pf-btn--primary"
                      style={{ flex: 1, padding: '4px 8px', fontSize: '10px' }}
                      onClick={() => finishAnimatedReferenceAutoDraw()}
                      data-testid="finish-autodraw-btn"
                    >
                      <Check size={11} style={{ marginRight: 3 }} />
                      <span>Concluir Agora</span>
                    </button>
                    <button
                      type="button"
                      className="pf-btn pf-btn--ghost"
                      style={{ padding: '4px 8px', fontSize: '10px' }}
                      onClick={() => cancelAnimatedReferenceAutoDraw()}
                      data-testid="cancel-autodraw-btn"
                    >
                      <Square size={10} style={{ marginRight: 3 }} />
                      <span>Cancelar</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: '5px' }}>
                  <button
                    type="button"
                    className="pf-btn pf-btn--primary"
                    style={{ flex: 1.25, padding: '6px 8px', fontSize: '10.5px' }}
                    onClick={() => drawReferenceToCanvas()}
                    aria-label="Desenhar imagem de referência direto no quadro"
                    data-testid="draw-reference-to-canvas-btn"
                    title="Desenha a imagem de referência pixelizada direto no quadro (Alt+A)"
                  >
                    <Wand2 size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                    <span>{tr('Desenhar no Quadro', 'Draw to Canvas')}</span>
                  </button>

                  <button
                    type="button"
                    className="pf-btn pf-btn--ghost"
                    style={{
                      flex: 1,
                      padding: '6px 8px',
                      fontSize: '10.5px',
                      borderColor: 'var(--pf-accent)',
                      color: 'var(--pf-accent)',
                    }}
                    onClick={() => startAnimatedReferenceAutoDraw()}
                    aria-label={tr('Auto-desenhar imagem pixel a pixel no quadro', 'Animated pixel-by-pixel auto-draw to canvas')}
                    data-testid="start-animated-autodraw-btn"
                    title={tr('Anima o desenho automático pixel por pixel (Alt+Shift+A)', 'Animate automatic pixel-by-pixel drawing (Alt+Shift+A)')}
                  >
                    <Play size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                    <span>{tr('Auto-Desenhar', 'Auto-Draw')}</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
