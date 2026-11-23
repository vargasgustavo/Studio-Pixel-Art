import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Compass,
  Crop,
  Film,
  GitCompare,
  HelpCircle,
  ImagePlus,
  Layers,
  ScanSearch,
  Sparkles,
  SunMedium,
  UserSquare2,
  Wand2,
  X,
} from 'lucide-react';
import {
  ANIMATION_TEMPLATES,
  type AnimationTemplateId,
} from '../../core/assistants/animationAssistant';
import type {
  LightDirection,
  SilhouetteCategory,
  SilhouettePoseVariant,
} from '../../core/assistants/creationAssistant';
import { decodePng } from '../../core/io/pngCodec';
import type { ImageDownsampleMethod } from '../../core/raster/imageReference';
import { createPixelBuffer } from '../../core/raster/pixelBuffer';
import { getActiveCelBuffer, useEditorStore } from '../../store/editorStore';

export const AssistantPanel: React.FC = () => {
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const canvasRevision = useEditorStore((s) => s.canvasRevision);
  const palettes = useEditorStore((s) => s.palettes);
  const activePaletteId = useEditorStore((s) => s.activePaletteId);
  const assistantAnalysisReport = useEditorStore((s) => s.assistantAnalysisReport);
  const stabilityReport = useEditorStore((s) => s.stabilityReport);
  const hasAssistantProposal = useEditorStore((s) => s.hasAssistantProposal);
  const assistantProposalLabel = useEditorStore((s) => s.assistantProposalLabel);

  const runPixelArtDiagnostics = useEditorStore((s) => s.runPixelArtDiagnostics);
  const previewSilhouetteTemplate = useEditorStore((s) => s.previewSilhouetteTemplate);
  const previewAutoFixIssues = useEditorStore((s) => s.previewAutoFixIssues);
  const previewShadingSuggestion = useEditorStore((s) => s.previewShadingSuggestion);
  const previewPaletteAlternative = useEditorStore((s) => s.previewPaletteAlternative);
  const acceptAssistantProposal = useEditorStore((s) => s.acceptAssistantProposal);
  const rejectAssistantProposal = useEditorStore((s) => s.rejectAssistantProposal);

  const applyAnimationTemplate = useEditorStore((s) => s.applyAnimationTemplate);
  const insertDiscreteInBetweenFrame = useEditorStore((s) => s.insertDiscreteInBetweenFrame);
  const runAnimationStabilityAnalysis = useEditorStore((s) => s.runAnimationStabilityAnalysis);
  const stabilizeFramesGroundLine = useEditorStore((s) => s.stabilizeFramesGroundLine);
  const previewFrameDiffWithPrevious = useEditorStore((s) => s.previewFrameDiffWithPrevious);

  const aiSettings = useEditorStore((s) => s.aiSettings);
  const aiCandidates = useEditorStore((s) => s.aiCandidates);
  const configureAIProvider = useEditorStore((s) => s.configureAIProvider);
  const generateAICandidatesFromPrompt = useEditorStore((s) => s.generateAICandidatesFromPrompt);
  const previewAICandidate = useEditorStore((s) => s.previewAICandidate);
  const acceptAICandidate = useEditorStore((s) => s.acceptAICandidate);
  const clearAICandidates = useEditorStore((s) => s.clearAICandidates);

  const availableRecovery = useEditorStore((s) => s.availableRecovery);
  const lastBenchmark = useEditorStore((s) => s.lastBenchmark);
  const triggerAutosaveSnapshot = useEditorStore((s) => s.triggerAutosaveSnapshot);
  const recoverFromAutosave = useEditorStore((s) => s.recoverFromAutosave);
  const discardAutosave = useEditorStore((s) => s.discardAutosave);
  const runPerformanceBenchmark = useEditorStore((s) => s.runPerformanceBenchmark);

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

  const [category, setCategory] = useState<SilhouetteCategory>('humanoid');
  const [poseVariant, setPoseVariant] = useState<SilhouettePoseVariant>('heroic');
  const [colorRegions, setColorRegions] = useState(true);
  const [lightDir, setLightDir] = useState<LightDirection>('top_left');
  const [animTemplate, setAnimTemplate] = useState<AnimationTemplateId>('walk');
  const [animAmplitude, setAnimAmplitude] = useState(1);
  const [aiPrompt, setAiPrompt] = useState(
    'Guerreiro medieval 32x32 com armadura e espada'
  );
  const [subTab, setSubTab] = useState<'all' | 'create' | 'animate' | 'system'>('all');

  const showCreate = subTab === 'all' || subTab === 'create';
  const showAnimate = subTab === 'all' || subTab === 'animate';
  const showSystem = subTab === 'all' || subTab === 'system';

  const stats = useMemo(() => {
    void canvasRevision;
    const buf = getActiveCelBuffer();
    let opaquePixels = 0;
    const uniqueColors = new Set<string>();

    for (let i = 0; i < buf.length; i += 4) {
      const a = buf[i + 3] ?? 0;
      if (a > 0) {
        opaquePixels++;
        uniqueColors.add(`${buf[i]},${buf[i + 1]},${buf[i + 2]},${a}`);
      }
    }

    const totalPixels = width * height;
    const coveragePercent =
      totalPixels > 0 ? ((opaquePixels / totalPixels) * 100).toFixed(1) : '0.0';

    return {
      opaquePixels,
      uniqueColorCount: uniqueColors.size,
      coveragePercent,
    };
  }, [width, height, canvasRevision]);

  return (
    <div className="pf-panel" aria-label="Painel do Assistente Inteligente">
      <div className="pf-panel__header">
        <span className="pf-panel__title">
          <Sparkles size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
          Assistentes Inteligentes
        </span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <span className="pf-badge pf-badge--ok">Local-First</span>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => openHelpDialog('image_conversion')}
            title="Abrir tutorial de Conversão de Imagem e Assistentes (F1)"
            aria-label="Ajuda sobre Conversão de Imagem e Assistentes"
            style={{ padding: '1px 4px' }}
          >
            <HelpCircle size={11} />
          </button>
        </div>
      </div>

      <div className="pf-assistant-subtabs" role="group" aria-label="Categorias do assistente">
        <button
          type="button"
          className={`pf-assistant-subtab ${subTab === 'all' ? 'pf-assistant-subtab--active' : ''}`}
          onClick={() => setSubTab('all')}
        >
          Todos
        </button>
        <button
          type="button"
          className={`pf-assistant-subtab ${subTab === 'create' ? 'pf-assistant-subtab--active' : ''}`}
          onClick={() => setSubTab('create')}
        >
          Criação
        </button>
        <button
          type="button"
          className={`pf-assistant-subtab ${subTab === 'animate' ? 'pf-assistant-subtab--active' : ''}`}
          onClick={() => setSubTab('animate')}
        >
          Animação
        </button>
        <button
          type="button"
          className={`pf-assistant-subtab ${subTab === 'system' ? 'pf-assistant-subtab--active' : ''}`}
          onClick={() => setSubTab('system')}
        >
          IA & Sistema
        </button>
      </div>

      {/* Barra de Aceite/Rejeição de Preview Não Destrutivo (RF-103, RF-106) */}
      {hasAssistantProposal && (
        <div
          className="pf-assistant-card"
          style={{ borderColor: 'var(--pf-accent)' }}
          data-testid="assistant-proposal-banner"
        >
          <div className="pf-assistant-card__title">
            <Wand2 size={13} />
            <span>Preview: {assistantProposalLabel}</span>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              className="pf-btn pf-btn--primary"
              style={{ flex: 1, padding: '4px 8px' }}
              onClick={acceptAssistantProposal}
              aria-label="Aceitar proposta do assistente"
            >
              <Check size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              Aceitar
            </button>
            <button
              type="button"
              className="pf-btn pf-btn--ghost"
              style={{ flex: 1, padding: '4px 8px' }}
              onClick={rejectAssistantProposal}
              aria-label="Rejeitar proposta do assistente"
            >
              <X size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              Fechar Preview
            </button>
          </div>
        </div>
      )}

      {/* 0. Conversor Imagem Real -> Pixel Art & Guia de Referência (Do Lado / Por Baixo) */}
      <div
        className="pf-assistant-card"
        style={{
          display: showCreate ? 'flex' : 'none',
          borderColor: referenceImage.hasReference ? 'var(--pf-accent)' : undefined,
        }}
        data-testid="image-to-pixel-assistant-card"
      >
        <div className="pf-assistant-card__title" style={{ justifyContent: 'space-between' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <ImagePlus size={14} />
            <span>Imagem Real → Pixel Art & Referência</span>
          </span>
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

        <label className="pf-file-upload-btn" style={{ width: '100%' }}>
          <ImagePlus size={13} />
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

      {/* 1. Assistente de Silhueta Paramétrica (RF-094) */}
      <div className="pf-assistant-card" style={{ display: showCreate ? 'flex' : 'none' }}>
        <div className="pf-assistant-card__title">
          <UserSquare2 size={14} />
          <span>1. Gerador de Silhueta & Blocagem</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          <select
            className="pf-select"
            aria-label="Categoria de silhueta"
            value={category}
            onChange={(e) => setCategory(e.target.value as SilhouetteCategory)}
          >
            <option value="humanoid">Humanoide</option>
            <option value="creature">Criatura</option>
            <option value="weapon">Arma / Espada</option>
            <option value="tree">Árvore</option>
            <option value="item">Item / Poção</option>
          </select>

          <select
            className="pf-select"
            aria-label="Variação de pose da silhueta"
            value={poseVariant}
            onChange={(e) => setPoseVariant(e.target.value as SilhouettePoseVariant)}
          >
            <option value="heroic">Heroica</option>
            <option value="standard">Padrão</option>
            <option value="compact">Compacta (Chibi)</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}>
            <input
              type="checkbox"
              checked={colorRegions}
              onChange={(e) => setColorRegions(e.target.checked)}
            />
            <span>Separar regiões por cor</span>
          </label>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={() =>
              previewSilhouetteTemplate({
                category,
                poseVariant,
                colorRegions,
              })
            }
            aria-label="Gerar Preview de Silhueta"
          >
            <span>Gerar Silhueta</span>
          </button>
        </div>
      </div>

      {/* 2. Analisador de Contorno, Pixels Isolados e Banding (RF-095, RF-096, RF-101, RF-102) */}
      <div className="pf-assistant-card" style={{ display: showCreate ? 'flex' : 'none' }}>
        <div className="pf-assistant-card__title">
          <ScanSearch size={14} />
          <span>2. Diagnóstico de Contorno & Pixel Art</span>
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={runPixelArtDiagnostics}
            aria-label="Analisar Pixel Art"
          >
            <span>Analisar Sprite</span>
          </button>
          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={() => previewAutoFixIssues()}
            aria-label="Propor Correção Automática"
          >
            <span>Propor Correção</span>
          </button>
        </div>

        {assistantAnalysisReport && (
          <div style={{ fontSize: '11px', color: 'var(--pf-text-secondary)' }}>
            {assistantAnalysisReport.issues.length === 0 ? (
              <span style={{ color: 'var(--pf-success)' }}>
                Nenhum problema de contorno/ruído detectado!
              </span>
            ) : (
              <ul className="pf-assistant-checklist" data-testid="assistant-issues-list">
                {assistantAnalysisReport.issues.map((issue) => (
                  <li key={issue.id} title={issue.description}>
                    <span>• {issue.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* 3. Sombreamento Geométrico e Alternativa de Paleta (RF-097, RF-100) */}
      <div className="pf-assistant-card" style={{ display: showCreate ? 'flex' : 'none' }}>
        <div className="pf-assistant-card__title">
          <SunMedium size={14} />
          <span>3. Luz, Sombra & Rampa de Cores</span>
        </div>

        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <select
            className="pf-select"
            style={{ flex: 1 }}
            aria-label="Direção da luz"
            value={lightDir}
            onChange={(e) => setLightDir(e.target.value as LightDirection)}
          >
            <option value="top_left">Luz: Sup. Esquerda ↖</option>
            <option value="top_right">Luz: Sup. Direita ↗</option>
            <option value="top">Luz: Topo ↑</option>
            <option value="left">Luz: Esquerda ←</option>
            <option value="right">Luz: Direita →</option>
          </select>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => previewShadingSuggestion(lightDir, 38)}
            aria-label="Sugerir Luz e Sombra"
          >
            <span>Sombrear</span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <span style={{ fontSize: '10px', color: 'var(--pf-text-muted)' }}>Testar Rampa:</span>
          <select
            className="pf-select"
            style={{ flex: 1 }}
            aria-label="Testar paleta alternativa em preview"
            defaultValue={activePaletteId}
            onChange={(e) => previewPaletteAlternative(e.target.value)}
          >
            {palettes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Animation Assistant v1 — Templates, Interpolação e Estabilização (Fase 8: RF-115..RF-126) */}
      <div className="pf-assistant-card" style={{ display: showAnimate ? 'flex' : 'none' }}>
        <div className="pf-assistant-card__title">
          <Film size={14} />
          <span>4. Ciclos & Estabilização de Animação</span>
        </div>

        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <select
            className="pf-select"
            style={{ flex: 1 }}
            aria-label="Selecionar template de movimento"
            value={animTemplate}
            onChange={(e) => setAnimTemplate(e.target.value as AnimationTemplateId)}
          >
            {ANIMATION_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>

          <select
            className="pf-select"
            aria-label="Amplitude do movimento em pixels"
            value={animAmplitude}
            onChange={(e) => setAnimAmplitude(Number(e.target.value))}
          >
            <option value={1}>1px</option>
            <option value={2}>2px</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={() => applyAnimationTemplate(animTemplate, animAmplitude)}
            aria-label="Gerar Ciclo Assistido"
            title="Gera frames editáveis na timeline a partir do template (RF-116)"
          >
            <span>Gerar Ciclo</span>
          </button>

          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={() => insertDiscreteInBetweenFrame()}
            aria-label="Inserir In-Between Discreto"
            title="Gera quadro intermediário pixel-safe entre o frame atual e o próximo (RF-120)"
          >
            <span>+ In-Between</span>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px' }}>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={runAnimationStabilityAnalysis}
            aria-label="Analisar Estabilização"
            title="Compara centro de massa, linha dos pés e volume entre frames (RF-123)"
          >
            <Activity size={12} />
            <span>Estabilidade</span>
          </button>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={stabilizeFramesGroundLine}
            aria-label="Estabilizar Linha dos Pés"
            title="Alinha verticalmente os pés em relação ao Frame #1 (RF-125)"
          >
            <span>Estabilizar Pés</span>
          </button>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={previewFrameDiffWithPrevious}
            aria-label="Visualizar Diferenças (Diff View)"
            title="Destaca pixels adicionados (Verde) e removidos (Vermelho) (RF-126)"
          >
            <GitCompare size={12} />
            <span>Diff View</span>
          </button>
        </div>

        {stabilityReport && (
          <div style={{ fontSize: '11px', color: 'var(--pf-text-secondary)' }}>
            {stabilityReport.isConsistent ? (
              <span style={{ color: 'var(--pf-success)' }}>
                Ciclo consistente (Base Y={stabilityReport.referenceGroundY ?? '--'})!
              </span>
            ) : (
              <ul className="pf-assistant-checklist" data-testid="stability-anomalies-list">
                {stabilityReport.anomalies.map((anom, idx) => (
                  <li key={`${anom.frameIndex}-${anom.type}-${idx}`}>
                    <span>• {anom.description}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* 5. IA Generativa Opcional (Nível 3 — Fase 11: RF-107..RF-114) */}
      <div className="pf-assistant-card" style={{ display: showSystem ? 'flex' : 'none' }}>
        <div className="pf-assistant-card__title" style={{ justifyContent: 'space-between' }}>
          <span>5. Geração Assistida (IA / Sintetizador)</span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px' }}>
            <input
              type="checkbox"
              aria-label="Habilitar integração generativa opcional"
              checked={aiSettings.enabled}
              onChange={(e) =>
                configureAIProvider({
                  enabled: e.target.checked,
                  providerType: e.target.checked ? 'local_procedural' : 'disabled',
                })
              }
            />
            <span>{aiSettings.enabled ? 'Ativo' : 'Desativado'}</span>
          </label>
        </div>

        {aiSettings.enabled && (
          <>
            <input
              type="text"
              className="pf-input"
              aria-label="Prompt para geração de candidatos"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                type="button"
                className="pf-mini-btn"
                style={{ flex: 1 }}
                onClick={() => generateAICandidatesFromPrompt(aiPrompt, 16)}
                aria-label="Gerar Candidatos de IA"
              >
                <span>Gerar Candidatos ({aiSettings.callsMadeInSession}/{aiSettings.maxCallsPerSession})</span>
              </button>
              {aiCandidates.length > 0 && (
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={clearAICandidates}
                  aria-label="Descartar Candidatos de IA"
                >
                  <span>Limpar</span>
                </button>
              )}
            </div>

            {aiCandidates.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {aiCandidates.map((cand) => (
                  <div
                    key={cand.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '10px',
                    }}
                  >
                    <span>{cand.variantLabel}</span>
                    <div style={{ display: 'flex', gap: '3px' }}>
                      <button
                        type="button"
                        className="pf-mini-btn"
                        onClick={() => previewAICandidate(cand.id)}
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        className="pf-mini-btn"
                        onClick={() => acceptAICandidate(cand.id, true)}
                      >
                        Importar Camada
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* 6. Autosave, Recuperação & Benchmarks (Fase 12: RF-008, RNF-001) */}
      <div className="pf-assistant-card" style={{ display: showSystem ? 'flex' : 'none' }}>
        <div className="pf-assistant-card__title">
          <Compass size={14} />
          <span>6. Autosave, Recuperação & Desempenho</span>
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={() => triggerAutosaveSnapshot()}
            aria-label="Executar Autosave Agora"
          >
            <span>Autosave</span>
          </button>
          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={() => runPerformanceBenchmark()}
            aria-label="Medir Desempenho e Memória"
          >
            <span>Benchmark</span>
          </button>
        </div>

        {availableRecovery && (
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center', fontSize: '10px' }}>
            <span style={{ flex: 1 }}>Recuperação: {availableRecovery.projectName}</span>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => recoverFromAutosave()}
              aria-label="Recuperar Projeto"
            >
              Recuperar
            </button>
            <button
              type="button"
              className="pf-mini-btn pf-mini-btn--danger"
              onClick={discardAutosave}
              aria-label="Descartar Recuperação"
            >
              Descartar
            </button>
          </div>
        )}

        {lastBenchmark && (
          <div style={{ fontSize: '10px', color: 'var(--pf-text-secondary)' }}>
            Stroke: <strong>{lastBenchmark.strokeLatencyMs}ms</strong> | Fill:{' '}
            <strong>{lastBenchmark.floodFillLatencyMs}ms</strong> | Comp:{' '}
            <strong>{lastBenchmark.compositionLatencyMs}ms</strong> (
            {lastBenchmark.estimatedViewportFps} FPS)
          </div>
        )}

        <div className="pf-assistant-metrics">
          <div className="pf-metric-box">
            <span className="pf-metric-box__label">Pixels Opacos</span>
            <strong className="pf-metric-box__value">{stats.opaquePixels}</strong>
          </div>
          <div className="pf-metric-box">
            <span className="pf-metric-box__label">Cores em Uso</span>
            <strong className="pf-metric-box__value">{stats.uniqueColorCount}</strong>
          </div>
          <div className="pf-metric-box">
            <span className="pf-metric-box__label">Ocupação</span>
            <strong className="pf-metric-box__value">{stats.coveragePercent}%</strong>
          </div>
        </div>
      </div>
    </div>
  );
};
