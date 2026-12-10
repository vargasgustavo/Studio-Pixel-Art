import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Compass,
  Film,
  GitCompare,
  HelpCircle,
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
import { useI18n } from '../../hooks/useI18n';
import { getActiveCelBuffer, useEditorStore } from '../../store/editorStore';

export const AssistantPanel: React.FC = () => {
  const { tr } = useI18n();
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
  const applyTweenAnimationPreset = useEditorStore((s) => s.applyTweenAnimationPreset);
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
  const rotateActiveRotSprite = useEditorStore((s) => s.rotateActiveRotSprite);
  const scaleActiveRegion = useEditorStore((s) => s.scaleActiveRegion);
  const applyQuickFinishFilter = useEditorStore((s) => s.applyQuickFinishFilter);
  const applySelectiveOutlineToActive = useEditorStore((s) => s.applySelectiveOutlineToActive);
  const applyCombatFxPreset = useEditorStore((s) => s.applyCombatFxPreset);
  const shearActiveRegion = useEditorStore((s) => s.shearActiveRegion);
  const squashStretchActiveRegion = useEditorStore((s) => s.squashStretchActiveRegion);
  const generateAmbientVfxLayer = useEditorStore((s) => s.generateAmbientVfxLayer);
  const cleanActiveOrphansAndJaggies = useEditorStore((s) => s.cleanActiveOrphansAndJaggies);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const [category, setCategory] = useState<SilhouetteCategory>('humanoid');
  const [poseVariant, setPoseVariant] = useState<SilhouettePoseVariant>('heroic');
  const [colorRegions, setColorRegions] = useState(true);
  const [lightDir, setLightDir] = useState<LightDirection>('top_left');
  const [animTemplate, setAnimTemplate] = useState<AnimationTemplateId>('walk');
  const [animAmplitude, setAnimAmplitude] = useState(1);
  const [tweenFrames, setTweenFrames] = useState(6);
  const [rotSpriteAngle, setRotSpriteAngle] = useState(15);
  const [scalePercent, setScalePercent] = useState(125);
  const [aiPrompt, setAiPrompt] = useState(
    'Guerreiro medieval 32x32 com armadura e espada'
  );
  const [subTab, setSubTab] = useState<'all' | 'create' | 'animate' | 'system'>('all');
  const [rampPaletteId, setRampPaletteId] = useState<string>(activePaletteId);
  const rightDockCollapsed = useEditorStore((s) => s.rightDockCollapsed);

  const showCreate = subTab === 'all' || subTab === 'create';
  const showAnimate = subTab === 'all' || subTab === 'animate';
  const showSystem = subTab === 'all' || subTab === 'system';
  const isDiffViewOnly = Boolean(assistantProposalLabel?.startsWith('Diff View'));

  const stats = useMemo(() => {
    void canvasRevision;
    if (rightDockCollapsed || !showSystem) {
      return {
        opaquePixels: 0,
        uniqueColorCount: 0,
        coveragePercent: '0.0',
      };
    }
    const buf = getActiveCelBuffer();
    let opaquePixels = 0;
    const uniqueColors = new Set<number>();

    for (let i = 0; i < buf.length; i += 4) {
      const a = buf[i + 3] ?? 0;
      if (a > 0) {
        opaquePixels++;
        const packed =
          (((buf[i] ?? 0) << 24) | ((buf[i + 1] ?? 0) << 16) | ((buf[i + 2] ?? 0) << 8) | a) >>> 0;
        uniqueColors.add(packed);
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
  }, [width, height, canvasRevision, rightDockCollapsed, showSystem]);

  const animTemplateLabel = (id: AnimationTemplateId, fallback: string) => {
    switch (id) {
      case 'idle':
        return tr('Parado / Respiração', 'Idle / Breathing');
      case 'walk':
        return tr('Caminhada', 'Walk Cycle');
      case 'run':
        return tr('Corrida', 'Run Cycle');
      case 'jump':
        return tr('Pulo', 'Jump');
      case 'attack':
        return tr('Ataque', 'Attack');
      case 'hit':
        return tr('Dano / Impacto', 'Hit / Damage');
      default:
        return fallback;
    }
  };

  return (
    <div className="pf-panel" aria-label={tr('Painel do Assistente Inteligente', 'Smart Assistant Panel')}>
      <div className="pf-panel__header">
        <span className="pf-panel__title">
          <Sparkles size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
          {tr('Assistentes Inteligentes', 'Smart Assistants')}
        </span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <span className="pf-badge pf-badge--ok">{tr('100% Offline', 'Local-First')}</span>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => openHelpDialog('image_conversion')}
            title={tr('Abrir tutorial de Conversão de Imagem e Assistentes (F1)', 'Open Image Conversion & Assistants tutorial (F1)')}
            aria-label={tr('Ajuda sobre Conversão de Imagem e Assistentes', 'Help on Image Conversion & Assistants')}
            style={{ padding: '1px 4px' }}
          >
            <HelpCircle size={11} />
          </button>
        </div>
      </div>

      <div className="pf-assistant-subtabs" role="group" aria-label={tr('Categorias do assistente', 'Assistant categories')}>
        <button
          type="button"
          className={`pf-assistant-subtab ${subTab === 'all' ? 'pf-assistant-subtab--active' : ''}`}
          onClick={() => setSubTab('all')}
        >
          {tr('Todos', 'All')}
        </button>
        <button
          type="button"
          className={`pf-assistant-subtab ${subTab === 'create' ? 'pf-assistant-subtab--active' : ''}`}
          onClick={() => setSubTab('create')}
        >
          {tr('Criação', 'Create')}
        </button>
        <button
          type="button"
          className={`pf-assistant-subtab ${subTab === 'animate' ? 'pf-assistant-subtab--active' : ''}`}
          onClick={() => setSubTab('animate')}
        >
          {tr('Animação', 'Animate')}
        </button>
        <button
          type="button"
          className={`pf-assistant-subtab ${subTab === 'system' ? 'pf-assistant-subtab--active' : ''}`}
          onClick={() => setSubTab('system')}
        >
          {tr('IA & Sistema', 'AI & System')}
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
            <span>{tr('Prévia', 'Preview')}: {assistantProposalLabel}</span>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {!isDiffViewOnly && (
              <button
                type="button"
                className="pf-btn pf-btn--primary"
                style={{ flex: 1, padding: '4px 8px' }}
                onClick={acceptAssistantProposal}
                aria-label={tr('Aceitar proposta do assistente', 'Accept assistant proposal')}
              >
                <Check size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                {tr('Aceitar', 'Accept')}
              </button>
            )}
            <button
              type="button"
              className="pf-btn pf-btn--ghost"
              style={{ flex: 1, padding: '4px 8px' }}
              onClick={rejectAssistantProposal}
              aria-label={tr('Rejeitar proposta do assistente', 'Reject assistant proposal')}
            >
              <X size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              {tr('Fechar Prévia', 'Close Preview')}
            </button>
          </div>
        </div>
      )}

      {/* 1. Assistente de Silhueta Paramétrica (RF-094) */}
      <div className="pf-assistant-card" style={{ display: showCreate ? 'flex' : 'none' }}>
        <div className="pf-assistant-card__title">
          <UserSquare2 size={14} />
          <span>{tr('1. Gerador de Silhueta & Blocagem', '1. Silhouette & Blocking Generator')}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          <select
            className="pf-select"
            aria-label={tr('Categoria de silhueta', 'Silhouette category')}
            value={category}
            onChange={(e) => setCategory(e.target.value as SilhouetteCategory)}
          >
            <option value="humanoid">{tr('Humanoide', 'Humanoid')}</option>
            <option value="creature">{tr('Criatura', 'Creature')}</option>
            <option value="weapon">{tr('Arma / Espada', 'Weapon / Sword')}</option>
            <option value="tree">{tr('Árvore', 'Tree')}</option>
            <option value="item">{tr('Item / Poção', 'Item / Potion')}</option>
          </select>

          <select
            className="pf-select"
            aria-label={tr('Variação de pose da silhueta', 'Silhouette pose variant')}
            value={poseVariant}
            onChange={(e) => setPoseVariant(e.target.value as SilhouettePoseVariant)}
          >
            <option value="heroic">{tr('Heroica', 'Heroic')}</option>
            <option value="standard">{tr('Padrão', 'Standard')}</option>
            <option value="compact">{tr('Compacta (Chibi)', 'Compact (Chibi)')}</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}>
            <input
              type="checkbox"
              checked={colorRegions}
              onChange={(e) => setColorRegions(e.target.checked)}
            />
            <span>{tr('Separar regiões por cor', 'Separate color regions')}</span>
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
            aria-label={tr('Gerar Preview de Silhueta', 'Generate Silhouette Preview')}
          >
            <span>{tr('Gerar Silhueta', 'Generate Silhouette')}</span>
          </button>
        </div>
      </div>

      {/* 2. Analisador de Contorno, Pixels Isolados e Banding (RF-095, RF-096, RF-101, RF-102) */}
      <div className="pf-assistant-card" style={{ display: showCreate ? 'flex' : 'none' }}>
        <div className="pf-assistant-card__title">
          <ScanSearch size={14} />
          <span>{tr('2. Diagnóstico de Contorno & Pixel Art', '2. Outline & Pixel Art Diagnostics')}</span>
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={runPixelArtDiagnostics}
            aria-label={tr('Analisar Pixel Art', 'Analyze Pixel Art')}
          >
            <span>{tr('Analisar Sprite', 'Analyze Sprite')}</span>
          </button>
          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={() => previewAutoFixIssues()}
            aria-label={tr('Propor Correção Automática', 'Propose Auto-Fix')}
          >
            <span>{tr('Propor Correção', 'Propose Fix')}</span>
          </button>
        </div>

        {assistantAnalysisReport && (
          <div style={{ fontSize: '11px', color: 'var(--pf-text-secondary)' }}>
            {assistantAnalysisReport.issues.length === 0 ? (
              <span style={{ color: 'var(--pf-success)' }}>
                {tr('Nenhum problema de contorno/ruído detectado!', 'No outline/noise issues detected!')}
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

      {/* 2B. RotSprite Livre, Escala, Filtros Rápidos e Limpeza de Pixel Art (v3.3.0) */}
      <div
        className="pf-assistant-card"
        style={{ display: showCreate ? 'flex' : 'none' }}
        data-testid="v33-pro-finishing-card"
      >
        <div className="pf-assistant-card__title">
          <Sparkles size={14} />
          <span>{tr('RotSprite, Filtros & Limpeza Pro', 'RotSprite, Filters & Pro Cleanup')}</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
            <span>RotSprite: <strong>{rotSpriteAngle}°</strong></span>
            <input
              type="range"
              min={-180}
              max={180}
              step={5}
              value={rotSpriteAngle}
              onChange={(e) => setRotSpriteAngle(Number(e.target.value))}
              className="pf-slider"
              style={{ flex: 1 }}
              aria-label={tr('Ângulo RotSprite', 'RotSprite Angle')}
              data-testid="rotsprite-angle-slider"
            />
            <button
              type="button"
              className="pf-mini-btn pf-mini-btn--active"
              onClick={() => rotateActiveRotSprite(rotSpriteAngle)}
              data-testid="apply-rotsprite-btn"
            >
              {tr('Girar', 'Rotate')}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
            <span>{tr('Escala', 'Scale')}: <strong>{scalePercent}%</strong></span>
            <input
              type="range"
              min={25}
              max={300}
              step={25}
              value={scalePercent}
              onChange={(e) => setScalePercent(Number(e.target.value))}
              className="pf-slider"
              style={{ flex: 1 }}
              aria-label={tr('Porcentagem de escala da seleção', 'Selection scale percentage')}
              data-testid="scale-region-slider"
            />
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => scaleActiveRegion(scalePercent)}
              data-testid="apply-scale-region-btn"
            >
              {tr('Aplicar', 'Apply')}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => applyQuickFinishFilter('drop_shadow')}
              data-testid="filter-drop-shadow-btn"
              title={tr('Adicionar Sombra Projetada automática', 'Add automatic Drop Shadow')}
            >
              {tr('Sombra', 'Shadow')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => applyQuickFinishFilter('glow')}
              data-testid="filter-glow-btn"
              title={tr('Adicionar Brilho Externo com Cor Primária', 'Add Outer Glow with Primary Color')}
            >
              {tr('Brilho', 'Glow')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => applyQuickFinishFilter('double_outline')}
              data-testid="filter-double-outline-btn"
              title={tr('Adicionar Borda Dupla (Adesivo) com Primária + Secundária', 'Add Double Outline (Sticker) with Primary + Secondary')}
            >
              {tr('Borda 2×', '2× Outline')}
            </button>
          </div>

          <button
            type="button"
            className="pf-mini-btn pf-mini-btn--active"
            style={{ padding: '4px 8px', fontSize: '10.5px', width: '100%' }}
            onClick={() => applySelectiveOutlineToActive()}
            data-testid="filter-selout-btn"
            title={tr(
              'Contorno Colorido Inteligente (Selout): borda escura com Hue-Shifting adaptada a cada cor vizinha',
              'Smart Colored Outline (Selout): hue-shifted dark outline matching each neighbor color'
            )}
          >
            {tr('Contorno Colorido Inteligente (Selout)', 'Smart Colored Outline (Selout)')}
          </button>

          <button
            type="button"
            className="pf-btn pf-btn--primary"
            style={{ padding: '4px 8px', fontSize: '10.5px', width: '100%' }}
            onClick={() => cleanActiveOrphansAndJaggies()}
            data-testid="clean-orphans-jaggies-btn"
          >
            {tr('Limpar Pixels Órfãos & Serrilhados (1 Clique)', 'Clean Orphan Pixels & Jaggies (1 Click)')}
          </button>

          <div
            style={{
              marginTop: '4px',
              paddingTop: '5px',
              borderTop: '1px solid var(--pf-border-subtle)',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '4px',
            }}
          >
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => squashStretchActiveRegion(120, 80)}
              data-testid="transform-squash-btn"
            >
              {tr('Squash 120×80', 'Squash 120×80')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => squashStretchActiveRegion(80, 125)}
              data-testid="transform-stretch-btn"
            >
              {tr('Stretch 80×125', 'Stretch 80×125')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => shearActiveRegion(25, 0)}
              data-testid="transform-shear-pos-btn"
            >
              {tr('Inclinar +25%', 'Shear +25%')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => shearActiveRegion(-25, 0)}
              data-testid="transform-shear-neg-btn"
            >
              {tr('Inclinar -25%', 'Shear -25%')}
            </button>
          </div>
        </div>
      </div>

      {/* 3. Sombreamento Geométrico e Alternativa de Paleta (RF-097, RF-100) */}
      <div className="pf-assistant-card" style={{ display: showCreate ? 'flex' : 'none' }}>
        <div className="pf-assistant-card__title">
          <SunMedium size={14} />
          <span>{tr('3. Luz, Sombra & Rampa de Cores', '3. Light, Shadow & Color Ramp')}</span>
        </div>

        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <select
            className="pf-select"
            style={{ flex: 1 }}
            aria-label={tr('Direção da luz', 'Light direction')}
            value={lightDir}
            onChange={(e) => setLightDir(e.target.value as LightDirection)}
          >
            <option value="top_left">{tr('Luz: Sup. Esquerda ↖', 'Light: Top-Left ↖')}</option>
            <option value="top_right">{tr('Luz: Sup. Direita ↗', 'Light: Top-Right ↗')}</option>
            <option value="top">{tr('Luz: Topo ↑', 'Light: Top ↑')}</option>
            <option value="left">{tr('Luz: Esquerda ←', 'Light: Left ←')}</option>
            <option value="right">{tr('Luz: Direita →', 'Light: Right →')}</option>
          </select>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => previewShadingSuggestion(lightDir, 38)}
            aria-label={tr('Sugerir Luz e Sombra', 'Suggest Shading')}
          >
            <span>{tr('Sombrear', 'Shade')}</span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <span style={{ fontSize: '10px', color: 'var(--pf-text-muted)' }}>{tr('Testar Rampa:', 'Test Ramp:')}</span>
          <select
            className="pf-select"
            style={{ flex: 1 }}
            aria-label={tr('Testar paleta alternativa em preview', 'Preview alternative palette')}
            value={palettes.some((p) => p.id === rampPaletteId) ? rampPaletteId : activePaletteId}
            onChange={(e) => {
              setRampPaletteId(e.target.value);
              previewPaletteAlternative(e.target.value);
            }}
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
          <span>{tr('4. Ciclos & Estabilização de Animação', '4. Animation Cycles & Stabilization')}</span>
        </div>

        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <select
            className="pf-select"
            style={{ flex: 1 }}
            aria-label={tr('Selecionar template de movimento', 'Select motion template')}
            value={animTemplate}
            onChange={(e) => setAnimTemplate(e.target.value as AnimationTemplateId)}
          >
            {ANIMATION_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {animTemplateLabel(tpl.id, tpl.name)}
              </option>
            ))}
          </select>

          <select
            className="pf-select"
            aria-label={tr('Amplitude do movimento em pixels', 'Motion amplitude in pixels')}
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
            aria-label={tr('Gerar Ciclo Assistido', 'Generate Assisted Cycle')}
            title={tr('Gera quadros editáveis na linha do tempo a partir do modelo', 'Generate editable frames in timeline from template')}
          >
            <span>{tr('Gerar Ciclo', 'Generate Cycle')}</span>
          </button>

          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={() => insertDiscreteInBetweenFrame()}
            aria-label={tr('Inserir In-Between Discreto', 'Insert Discrete In-Between')}
            title={tr('Gera quadro intermediário pixel-safe entre o quadro atual e o próximo', 'Generate pixel-safe intermediate frame between current and next')}
          >
            <span>{tr('+ Quadro Interm.', '+ In-Between')}</span>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px' }}>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={runAnimationStabilityAnalysis}
            aria-label={tr('Analisar Estabilização', 'Analyze Stability')}
            title={tr('Compara centro de massa, linha dos pés e volume entre quadros', 'Compare center of mass, ground line and volume across frames')}
          >
            <Activity size={12} />
            <span>{tr('Estabilidade', 'Stability')}</span>
          </button>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={stabilizeFramesGroundLine}
            aria-label={tr('Estabilizar Linha dos Pés', 'Stabilize Ground Line')}
            title={tr('Alinha verticalmente os pés em relação ao Quadro #1', 'Align ground line vertically relative to Frame #1')}
          >
            <span>{tr('Estabilizar Pés', 'Ground Lock')}</span>
          </button>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={previewFrameDiffWithPrevious}
            aria-label={tr('Visualizar Diferenças (Diff View)', 'View Frame Diff')}
            title={tr('Destaca pixels adicionados (Verde) e removidos (Vermelho)', 'Highlight added (Green) and removed (Red) pixels')}
          >
            <GitCompare size={12} />
            <span>{tr('Diferença', 'Diff View')}</span>
          </button>
        </div>

        <div
          style={{
            marginTop: '4px',
            paddingTop: '6px',
            borderTop: '1px solid var(--pf-border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--pf-text-secondary)' }}>
            {tr('Efeitos de Combate FX (1 Clique → Timeline)', 'Combat FX Presets (1 Click → Timeline)')}
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => applyCombatFxPreset('hit_flash')}
              data-testid="combat-fx-hit-flash-btn"
            >
              {tr('⚡ Hit-Flash', '⚡ Hit-Flash')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => applyCombatFxPreset('dash_afterimage')}
              data-testid="combat-fx-dash-btn"
            >
              {tr('💨 Rastro Dash', '💨 Dash Trail')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => applyCombatFxPreset('impact_shake')}
              data-testid="combat-fx-shake-btn"
            >
              {tr('💥 Tremor Shake', '💥 Impact Shake')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => applyCombatFxPreset('sword_smear')}
              data-testid="combat-fx-smear-btn"
            >
              {tr('⚔️ Arco Smear', '⚔️ Sword Smear')}
            </button>
          </div>
          <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--pf-text-secondary)', marginTop: '4px' }}>
            {tr('Clima & Ambiente VFX (Loop Perfeito)', 'Ambient Weather VFX (Seamless Loop)')}
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => generateAmbientVfxLayer('rain')}
              data-testid="ambient-vfx-rain-btn"
            >
              {tr('🌧️ Chuva', '🌧️ Rain')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => generateAmbientVfxLayer('snow')}
              data-testid="ambient-vfx-snow-btn"
            >
              {tr('❄️ Neve', '❄️ Snow')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => generateAmbientVfxLayer('magic_dust')}
              data-testid="ambient-vfx-dust-btn"
            >
              {tr('✨ Poeira Mágica', '✨ Magic Dust')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => generateAmbientVfxLayer('water_wave')}
              data-testid="ambient-vfx-wave-btn"
            >
              {tr('🌊 Onda / Vento', '🌊 Wave / Wind')}
            </button>
          </div>
        </div>

        {stabilityReport && (
          <div style={{ fontSize: '11px', color: 'var(--pf-text-secondary)' }}>
            {stabilityReport.isConsistent ? (
              <span style={{ color: 'var(--pf-success)' }}>
                {tr(
                  `Ciclo consistente (Base Y=${stabilityReport.referenceGroundY ?? '--'})!`,
                  `Consistent cycle (Base Y=${stabilityReport.referenceGroundY ?? '--'})!`
                )}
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
          <span>{tr('5. Geração Assistida (IA / Sintetizador)', '5. Assisted Generation (AI / Synth)')}</span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px' }}>
            <input
              type="checkbox"
              aria-label={tr('Habilitar integração generativa opcional', 'Enable optional generative integration')}
              checked={aiSettings.enabled}
              onChange={(e) =>
                configureAIProvider({
                  enabled: e.target.checked,
                  providerType: e.target.checked ? 'local_procedural' : 'disabled',
                })
              }
            />
            <span>{aiSettings.enabled ? tr('Ativo', 'Enabled') : tr('Desativado', 'Disabled')}</span>
          </label>
        </div>

        {aiSettings.enabled && (
          <>
            <input
              type="text"
              className="pf-input"
              aria-label={tr('Prompt para geração de candidatos', 'Prompt for candidate generation')}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                type="button"
                className="pf-mini-btn"
                style={{ flex: 1 }}
                onClick={() => generateAICandidatesFromPrompt(aiPrompt, 16)}
                aria-label={tr('Gerar Candidatos de IA', 'Generate AI Candidates')}
              >
                <span>{tr('Gerar Candidatos', 'Generate Candidates')} ({aiSettings.callsMadeInSession}/{aiSettings.maxCallsPerSession})</span>
              </button>
              {aiCandidates.length > 0 && (
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={clearAICandidates}
                  aria-label={tr('Descartar Candidatos de IA', 'Clear AI Candidates')}
                >
                  <span>{tr('Limpar', 'Clear')}</span>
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
                        {tr('Prévia', 'Preview')}
                      </button>
                      <button
                        type="button"
                        className="pf-mini-btn"
                        onClick={() => acceptAICandidate(cand.id, true)}
                      >
                        {tr('Importar Camada', 'Import Layer')}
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
          <span>{tr('6. Salvamento Auto, Recuperação & Desempenho', '6. Autosave, Recovery & Performance')}</span>
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={() => triggerAutosaveSnapshot()}
            aria-label={tr('Executar Autosave Agora', 'Run Autosave Now')}
          >
            <span>{tr('Salvar Agora', 'Autosave')}</span>
          </button>
          <button
            type="button"
            className="pf-mini-btn"
            style={{ flex: 1 }}
            onClick={() => runPerformanceBenchmark()}
            aria-label={tr('Medir Desempenho e Memória', 'Measure Performance & Memory')}
          >
            <span>{tr('Teste de Vel.', 'Benchmark')}</span>
          </button>
        </div>

        {availableRecovery && (
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center', fontSize: '10px' }}>
            <span style={{ flex: 1 }}>{tr('Recuperação:', 'Recovery:')} {availableRecovery.projectName}</span>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => recoverFromAutosave()}
              aria-label={tr('Recuperar Projeto', 'Recover Project')}
            >
              {tr('Recuperar', 'Recover')}
            </button>
            <button
              type="button"
              className="pf-mini-btn pf-mini-btn--danger"
              onClick={discardAutosave}
              aria-label={tr('Descartar Recuperação', 'Discard Recovery')}
            >
              {tr('Descartar', 'Discard')}
            </button>
          </div>
        )}

        {lastBenchmark && (
          <div style={{ fontSize: '10px', color: 'var(--pf-text-secondary)' }}>
            {tr('Traço', 'Stroke')}: <strong>{lastBenchmark.strokeLatencyMs}ms</strong> | {tr('Balde', 'Fill')}:{' '}
            <strong>{lastBenchmark.floodFillLatencyMs}ms</strong> | Comp:{' '}
            <strong>{lastBenchmark.compositionLatencyMs}ms</strong> (
            {lastBenchmark.estimatedViewportFps} FPS)
          </div>
        )}

        <div className="pf-assistant-metrics">
          <div className="pf-metric-box">
            <span className="pf-metric-box__label">{tr('Pixels Opacos', 'Opaque Pixels')}</span>
            <strong className="pf-metric-box__value">{stats.opaquePixels}</strong>
          </div>
          <div className="pf-metric-box">
            <span className="pf-metric-box__label">{tr('Cores em Uso', 'Colors Used')}</span>
            <strong className="pf-metric-box__value">{stats.uniqueColorCount}</strong>
          </div>
          <div className="pf-metric-box">
            <span className="pf-metric-box__label">{tr('Ocupação', 'Coverage')}</span>
            <strong className="pf-metric-box__value">{stats.coveragePercent}%</strong>
          </div>
        </div>
      </div>

      {/* Gerador de Tweening & Partículas (v3.2.0) */}
      <div
        className="pf-assistant-card"
        style={{ display: showAnimate ? 'flex' : 'none' }}
        data-testid="tween-particles-card"
      >
        <div className="pf-assistant-card__title" style={{ justifyContent: 'space-between', width: '100%' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Wand2 size={14} />
            <span>{tr(`Animação Auto & Partículas (${tweenFrames} quadros)`, `Tweening & Particles (${tweenFrames} frames)`)}</span>
          </span>
          <input
            type="number"
            min={4}
            max={12}
            className="pf-input"
            style={{ width: '48px', padding: '1px 4px', fontSize: '10px' }}
            value={tweenFrames}
            onChange={(e) => setTweenFrames(Math.max(4, Math.min(12, Number(e.target.value))))}
            aria-label={tr('Quantidade de frames do Tweening', 'Tweening frame count')}
          />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
          {(
            [
              ['float', tr('Flutuar', 'Float')],
              ['bounce', tr('Quicar', 'Bounce')],
              ['pulse', tr('Pulso', 'Pulse')],
              ['spin_shimmer', tr('Brilho', 'Shimmer')],
              ['smoke', tr('Fumaça', 'Smoke')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="pf-mini-btn"
              onClick={() => applyTweenAnimationPreset(id, tweenFrames)}
              data-testid={`tween-preset-${id}`}
              style={{ flex: '1 1 auto' }}
            >
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
