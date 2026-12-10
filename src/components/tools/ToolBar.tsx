import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BoxSelect,
  Circle,
  Contrast,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  HelpCircle,
  Hexagon,
  Minus,
  Move,
  PaintBucket,
  PenTool,
  Pencil,
  Pipette,
  RotateCw,
  Shield,
  Square,
  Stamp,
  Type,
  Wand2,
} from 'lucide-react';
import { rgbaToCss, rgbaToHex } from '../../core/palettes/defaultPalettes';
import type { BrushInkMode } from '../../core/raster/proTools';
import {
  BUILTIN_STAMP_LIBRARY,
  exportSpriteToSvg,
  renderBuiltinStampBuffer,
  type BuiltinStampCategory,
} from '../../core/raster/studioV35Engines';
import { decodeBase64ToPixelBuffer } from '../../core/raster/studioV36Engines';
import type { SymmetryMode } from '../../core/raster/transforms';
import { TOOL_I18N } from '../../core/i18n/translations';
import { TOOL_DEFINITIONS, type ToolId } from '../../core/types';
import { useI18n } from '../../hooks/useI18n';
import { useEditorStore } from '../../store/editorStore';

const TOOL_ICON_MAP: Record<ToolId, React.ReactNode> = {
  pencil: <Pencil size={17} />,
  eraser: <Eraser size={17} />,
  eyedropper: <Pipette size={17} />,
  fill: <PaintBucket size={17} />,
  gradient: <Contrast size={17} />,
  line: <Minus size={17} />,
  curve: <Activity size={17} />,
  rectangle: <Square size={17} />,
  ellipse: <Circle size={17} />,
  polygon: <Hexagon size={17} />,
  text: <Type size={17} />,
  select_rect: <BoxSelect size={17} />,
  lasso: <PenTool size={17} />,
  magic_wand: <Wand2 size={17} />,
  move: <Move size={17} />,
};

const SYMMETRY_CYCLE: readonly SymmetryMode[] = [
  'none',
  'horizontal',
  'vertical',
  'both',
  'radial4',
  'radial8',
];
const SYMMETRY_LABELS: Record<SymmetryMode, string> = {
  none: 'Off',
  horizontal: 'SimH',
  vertical: 'SimV',
  both: 'SimHV',
  radial4: 'Rad4',
  radial8: 'Rad8',
};

const INK_MODES: { id: BrushInkMode; labelPt: string; labelEn: string }[] = [
  { id: 'normal', labelPt: 'Normal', labelEn: 'Normal' },
  { id: 'shade_lighten', labelPt: 'Luz +', labelEn: 'Light +' },
  { id: 'shade_darken', labelPt: 'Somb -', labelEn: 'Shade -' },
  { id: 'dither_50', labelPt: 'Pont. 50', labelEn: 'Dith 50' },
  { id: 'dither_25', labelPt: 'Pont. 25', labelEn: 'Dith 25' },
  { id: 'dither_75', labelPt: 'Pont. 75', labelEn: 'Dith 75' },
  { id: 'spray', labelPt: 'Spray', labelEn: 'Spray' },
  { id: 'live_outline', labelPt: 'Contorno', labelEn: 'Outline' },
  { id: 'color_eraser', labelPt: 'Apg. Cor', labelEn: 'Clr Erase' },
];

export const ToolBar: React.FC = () => {
  const { locale, tr } = useI18n();
  const activeTool = useEditorStore((s) => s.activeTool);
  const brushSize = useEditorStore((s) => s.brushSize);
  const brushInkMode = useEditorStore((s) => s.brushInkMode);
  const gradientMode = useEditorStore((s) => s.gradientMode);
  const gradientDither = useEditorStore((s) => s.gradientDither);
  const curveBendPercent = useEditorStore((s) => s.curveBendPercent);
  const fillTolerance = useEditorStore((s) => s.fillTolerance);
  const pixelTextValue = useEditorStore((s) => s.pixelTextValue);
  const pixelTextFont = useEditorStore((s) => s.pixelTextFont);
  const pixelTextOutline = useEditorStore((s) => s.pixelTextOutline);
  const pixelTextShadow = useEditorStore((s) => s.pixelTextShadow);
  const selectionRect = useEditorStore((s) => s.selectionRect);
  const selectionInverted = useEditorStore((s) => s.selectionInverted);
  const hasCustomBrush = useEditorStore((s) => s.hasCustomBrush);
  const customBrushSize = useEditorStore((s) => s.customBrushSize);
  const sprayDensity = useEditorStore((s) => s.sprayDensity);
  const activeBuiltinStampId = useEditorStore((s) => s.activeBuiltinStampId);
  const builtinStampUseActiveColor = useEditorStore((s) => s.builtinStampUseActiveColor);
  const savedCustomStamps = useEditorStore((s) => s.savedCustomStamps);
  const pixelPerfect = useEditorStore((s) => s.pixelPerfect);
  const shapeFilled = useEditorStore((s) => s.shapeFilled);
  const symmetryMode = useEditorStore((s) => s.symmetryMode);
  const primaryColor = useEditorStore((s) => s.primaryColor);
  const secondaryColor = useEditorStore((s) => s.secondaryColor);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const setBrushSize = useEditorStore((s) => s.setBrushSize);
  const setBrushInkMode = useEditorStore((s) => s.setBrushInkMode);
  const setGradientMode = useEditorStore((s) => s.setGradientMode);
  const setGradientDither = useEditorStore((s) => s.setGradientDither);
  const setCurveBendPercent = useEditorStore((s) => s.setCurveBendPercent);
  const setFillTolerance = useEditorStore((s) => s.setFillTolerance);
  const setPixelTextOptions = useEditorStore((s) => s.setPixelTextOptions);
  const invertSelection = useEditorStore((s) => s.invertSelection);
  const captureSelectionAsCustomBrush = useEditorStore((s) => s.captureSelectionAsCustomBrush);
  const clearCustomBrush = useEditorStore((s) => s.clearCustomBrush);
  const setSprayDensity = useEditorStore((s) => s.setSprayDensity);
  const selectBuiltinStamp = useEditorStore((s) => s.selectBuiltinStamp);
  const toggleBuiltinStampTintMode = useEditorStore((s) => s.toggleBuiltinStampTintMode);
  const transformCustomBrush = useEditorStore((s) => s.transformCustomBrush);
  const saveCurrentCustomBrushToLibrary = useEditorStore((s) => s.saveCurrentCustomBrushToLibrary);
  const selectSavedCustomStamp = useEditorStore((s) => s.selectSavedCustomStamp);
  const deleteSavedCustomStamp = useEditorStore((s) => s.deleteSavedCustomStamp);
  const [stampTab, setStampTab] = useState<BuiltinStampCategory | 'saved'>('rpg');
  const togglePixelPerfect = useEditorStore((s) => s.togglePixelPerfect);
  const setShapeFilled = useEditorStore((s) => s.setShapeFilled);
  const setSymmetryMode = useEditorStore((s) => s.setSymmetryMode);
  const flipActiveTarget = useEditorStore((s) => s.flipActiveTarget);
  const rotateActiveTarget90 = useEditorStore((s) => s.rotateActiveTarget90);
  const applyAutoOutlineToActive = useEditorStore((s) => s.applyAutoOutlineToActive);
  const swapColors = useEditorStore((s) => s.swapColors);

  const stampPreviews = useMemo(() => {
    return BUILTIN_STAMP_LIBRARY.map((st) => {
      const buf = renderBuiltinStampBuffer(
        st.id,
        primaryColor,
        secondaryColor,
        builtinStampUseActiveColor
      );
      const svg = exportSpriteToSvg(buf, 1);
      const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
      return {
        ...st,
        width: buf.width,
        height: buf.height,
        previewUrl: dataUrl,
      };
    });
  }, [primaryColor, secondaryColor, builtinStampUseActiveColor]);

  const savedStampPreviews = useMemo(() => {
    return savedCustomStamps.map((s) => {
      const buf = decodeBase64ToPixelBuffer(s.width, s.height, s.rgbaBase64);
      const svg = exportSpriteToSvg(buf, 1);
      return {
        ...s,
        previewUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
      };
    });
  }, [savedCustomStamps]);

  const handleCycleSymmetry = () => {
    const idx = SYMMETRY_CYCLE.indexOf(symmetryMode);
    const next = SYMMETRY_CYCLE[(idx + 1) % SYMMETRY_CYCLE.length] ?? 'none';
    setSymmetryMode(next);
  };

  return (
    <aside className="pf-toolbar" aria-label={tr('Ferramentas de desenho', 'Drawing tools')}>
      <div className="pf-toolbar__group" role="group" aria-label={tr('Lista de ferramentas', 'Tools list')}>
        {TOOL_DEFINITIONS.map((tool, idx) => {
          const isSelected = activeTool === tool.id;
          const meta = TOOL_I18N[locale][tool.id];
          const isLastOdd =
            TOOL_DEFINITIONS.length % 2 === 1 && idx === TOOL_DEFINITIONS.length - 1;
          return (
            <button
              key={tool.id}
              type="button"
              className={`pf-tool-btn ${isSelected ? 'pf-tool-btn--active' : ''} ${
                isLastOdd ? 'pf-tool-btn--wide' : ''
              }`}
              onClick={() => setActiveTool(tool.id)}
              aria-pressed={isSelected}
              aria-label={`${meta.label} (${tool.shortcut})`}
              title={`${meta.label} [${tool.shortcut}] — ${meta.description}`}
            >
              <span className="pf-tool-btn__icon">{TOOL_ICON_MAP[tool.id]}</span>
              {isLastOdd && <span className="pf-tool-btn__wide-label">{meta.label}</span>}
              <span className="pf-tool-btn__shortcut">{tool.shortcut}</span>
            </button>
          );
        })}
      </div>

      <div className="pf-toolbar__divider" />

      <div className="pf-toolbar__brush" aria-label={tr('Tamanho do pincel', 'Brush size')}>
        <span className="pf-toolbar__mini-label">{tr('Pincel', 'Brush')}</span>
        <div className="pf-brush-sizes">
          {[1, 2, 4].map((sz) => (
            <button
              key={sz}
              type="button"
              className={`pf-brush-btn ${brushSize === sz ? 'pf-brush-btn--active' : ''}`}
              onClick={() => setBrushSize(sz)}
              title={tr(`Tamanho de traço: ${sz}px`, `Stroke size: ${sz}px`)}
            >
              {sz}px
            </button>
          ))}
        </div>
      </div>

      <div className="pf-toolbar__brush" aria-label={tr('Opções de forma e simetria', 'Shape and symmetry options')}>
        <span className="pf-toolbar__mini-label">{tr('Modo', 'Mode')}</span>
        <div className="pf-toolbar__grid-2x2">
          <button
            type="button"
            className={`pf-brush-btn ${shapeFilled ? 'pf-brush-btn--active' : ''}`}
            onClick={() => setShapeFilled(!shapeFilled)}
            aria-pressed={shapeFilled}
            title={
              shapeFilled
                ? tr('Formas preenchidas (clique para contorno)', 'Filled shapes (click for outline)')
                : tr('Formas em contorno (clique para preenchido)', 'Outline shapes (click for filled)')
            }
          >
            {shapeFilled ? tr('Cheio', 'Full') : tr('Linha', 'Line')}
          </button>

          <button
            type="button"
            className={`pf-brush-btn ${symmetryMode !== 'none' ? 'pf-brush-btn--active' : ''}`}
            onClick={handleCycleSymmetry}
            aria-label={tr('Alternar modo de simetria', 'Cycle symmetry mode')}
            title={`${tr('Simetria em tempo real', 'Real-time symmetry')}: ${symmetryMode.toUpperCase()}`}
          >
            {symmetryMode === 'none' ? tr('Desl.', 'Off') : SYMMETRY_LABELS[symmetryMode]}
          </button>
        </div>
        <button
          type="button"
          className={`pf-brush-btn ${pixelPerfect ? 'pf-brush-btn--active' : ''}`}
          onClick={togglePixelPerfect}
          aria-pressed={pixelPerfect}
          aria-label={tr('Alternar traço Pixel Perfeito', 'Toggle Pixel Perfect stroke')}
          data-testid="toggle-pixel-perfect-btn"
          title={tr(
            'Lápis Pixel Perfeito [Alt+P]: remove pixels duplos em L automaticamente em traços 1px',
            'Pixel Perfect Pencil [Alt+P]: automatically removes double L-corners on 1px strokes'
          )}
        >
          {pixelPerfect ? tr('Pixel Perf.: ON', 'Pixel Perf: ON') : tr('Pixel Perfeito', 'Pixel Perfect')}
        </button>

        <select
          className="pf-select pf-toolbar__select"
          aria-label={tr('Modo de tinta do pincel', 'Brush ink mode')}
          data-testid="brush-ink-mode-select"
          value={brushInkMode}
          onChange={(e) => setBrushInkMode(e.target.value as BrushInkMode)}
          title={tr(
            'Modo de Tinta: Normal, Luz +, Sombra -, Pontilhado 50% / 25% / 75%',
            'Ink Mode: Normal, Light +, Shade -, Dither 50% / 25% / 75%'
          )}
        >
          {INK_MODES.map((m) => (
            <option key={m.id} value={m.id}>
              {tr(m.labelPt, m.labelEn)}
            </option>
          ))}
        </select>

        {brushInkMode === 'spray' && (
          <div style={{ marginTop: '3px', width: '100%' }}>
            <span className="pf-toolbar__mini-label">
              {tr('Dens.', 'Dens.')} {sprayDensity}%
            </span>
            <input
              type="range"
              min={10}
              max={90}
              step={5}
              value={sprayDensity}
              onChange={(e) => setSprayDensity(Number(e.target.value))}
              className="pf-slider"
              aria-label={tr('Densidade do Spray', 'Spray density')}
              data-testid="spray-density-slider"
              style={{ width: '100%' }}
            />
          </div>
        )}

        <button
          type="button"
          className={`pf-brush-btn ${hasCustomBrush ? 'pf-brush-btn--active' : ''}`}
          onClick={hasCustomBrush ? clearCustomBrush : captureSelectionAsCustomBrush}
          aria-pressed={hasCustomBrush}
          data-testid="custom-brush-btn"
          title={
            hasCustomBrush
              ? tr(
                  `Carimbo ativo (${customBrushSize?.width ?? 0}×${customBrushSize?.height ?? 0}px) — clique para voltar ao Lápis`,
                  `Stamp active (${customBrushSize?.width ?? 0}×${customBrushSize?.height ?? 0}px) — click to return to Pencil`
                )
              : tr(
                  'Capturar área selecionada (ou camada) como Pincel Carimbo',
                  'Capture selection (or layer) as Custom Stamp Brush'
                )
          }
        >
          <Stamp size={12} />
          <span>{hasCustomBrush ? tr('Carimbo ✓', 'Stamp ON') : tr('Carimbo', 'Stamp')}</span>
        </button>

        {hasCustomBrush && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '2px',
              marginTop: '3px',
              width: '100%',
            }}
            data-testid="custom-brush-transform-bar"
          >
            <button
              type="button"
              className="pf-brush-btn"
              onClick={() => transformCustomBrush('rotate90')}
              data-testid="stamp-rotate90-btn"
              title={tr('Girar Carimbo 90°', 'Rotate Stamp 90°')}
              style={{ fontSize: '9.5px', padding: '2px' }}
            >
              ↻90
            </button>
            <button
              type="button"
              className="pf-brush-btn"
              onClick={() => transformCustomBrush('flipH')}
              data-testid="stamp-fliph-btn"
              title={tr('Espelhar Carimbo H', 'Flip Stamp H')}
              style={{ fontSize: '9.5px', padding: '2px' }}
            >
              ⇆H
            </button>
            <button
              type="button"
              className="pf-brush-btn"
              onClick={() => transformCustomBrush('scale2x')}
              data-testid="stamp-scale2x-btn"
              title={tr('Ampliar Carimbo 2×', 'Scale Stamp 2×')}
              style={{ fontSize: '9.5px', padding: '2px' }}
            >
              2×
            </button>
            <button
              type="button"
              className="pf-brush-btn pf-brush-btn--active"
              onClick={() => saveCurrentCustomBrushToLibrary()}
              data-testid="stamp-save-btn"
              title={tr('Salvar em Meus Carimbos', 'Save to My Stamps')}
              style={{ fontSize: '9.5px', padding: '2px' }}
            >
              ★
            </button>
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '2px',
            marginTop: '4px',
            width: '100%',
          }}
        >
          {(
            [
              { id: 'rpg', label: 'RPG' },
              { id: 'nature', label: tr('Nat', 'Nat') },
              { id: 'ui', label: 'UI' },
              { id: 'saved', label: `★${savedCustomStamps.length}` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`pf-brush-btn ${stampTab === tab.id ? 'pf-brush-btn--active' : ''}`}
              onClick={() => setStampTab(tab.id)}
              data-testid={`stamp-tab-${tab.id}`}
              style={{ fontSize: '8.5px', padding: '2px 1px' }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          style={{
            marginTop: '3px',
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '4px',
            width: '100%',
          }}
          aria-label={tr('Biblioteca de carimbos 16-bit', '16-bit stamp library')}
          data-testid="builtin-stamps-grid"
        >
          {stampTab === 'saved' ? (
            savedStampPreviews.length === 0 ? (
              <span
                style={{
                  gridColumn: '1 / -1',
                  fontSize: '9px',
                  textAlign: 'center',
                  color: 'var(--pf-text-muted)',
                  padding: '6px 2px',
                }}
              >
                {tr('Clique em ★ com um carimbo ativo para salvar.', 'Click ★ with an active stamp to save.')}
              </span>
            ) : (
              savedStampPreviews.map((sv) => {
                const selected = hasCustomBrush && activeBuiltinStampId === sv.id;
                return (
                  <button
                    key={sv.id}
                    type="button"
                    className={`pf-brush-btn ${selected ? 'pf-brush-btn--active' : ''}`}
                    onClick={() => (selected ? clearCustomBrush() : selectSavedCustomStamp(sv.id))}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      deleteSavedCustomStamp(sv.id);
                    }}
                    title={`${sv.name} (${sv.width}×${sv.height}px) — ${tr('Botão direito exclui', 'Right-click to delete')}`}
                    style={{
                      height: '36px',
                      padding: '3px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: selected ? 'var(--pf-accent-soft)' : 'var(--pf-bg-canvas)',
                    }}
                  >
                    <img
                      src={sv.previewUrl}
                      alt={sv.name}
                      style={{
                        width: '26px',
                        height: '26px',
                        objectFit: 'contain',
                        imageRendering: 'pixelated',
                        pointerEvents: 'none',
                      }}
                    />
                  </button>
                );
              })
            )
          ) : (
            stampPreviews
              .filter((st) => st.category === stampTab)
              .map((st) => {
                const selected = hasCustomBrush && activeBuiltinStampId === st.id;
                const fullLabel = tr(st.labelPt, st.labelEn);
                return (
                  <button
                    key={st.id}
                    type="button"
                    className={`pf-brush-btn ${selected ? 'pf-brush-btn--active' : ''}`}
                    onClick={() => (selected ? clearCustomBrush() : selectBuiltinStamp(st.id))}
                    data-testid={`builtin-stamp-${st.id}`}
                    aria-label={`${tr('Carimbo', 'Stamp')}: ${fullLabel}`}
                    title={`${fullLabel} (${st.width}×${st.height}px)`}
                    style={{
                      height: '36px',
                      padding: '3px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: selected ? 'var(--pf-accent-soft)' : 'var(--pf-bg-canvas)',
                    }}
                  >
                    <img
                      src={st.previewUrl}
                      alt={fullLabel}
                      style={{
                        width: '26px',
                        height: '26px',
                        objectFit: 'contain',
                        imageRendering: 'pixelated',
                        pointerEvents: 'none',
                      }}
                    />
                  </button>
                );
              })
          )}
        </div>

        <button
          type="button"
          className={`pf-brush-btn ${builtinStampUseActiveColor ? 'pf-brush-btn--active' : ''}`}
          onClick={toggleBuiltinStampTintMode}
          data-testid="toggle-stamp-tint-btn"
          title={tr(
            'Alternar entre cores artísticas 16-bit originais dos carimbos ou tingir com a sua Cor Ativa',
            'Toggle between original 16-bit stamp colors or tint with your Active Color'
          )}
          style={{ marginTop: '3px', fontSize: '9.5px' }}
        >
          {builtinStampUseActiveColor
            ? tr('Cor: Ativa', 'Color: Active')
            : tr('Cor: 16-Bit', 'Color: 16-Bit')}
        </button>

        {activeTool === 'gradient' && (
          <div className="pf-toolbar__grid-2x2" style={{ marginTop: '4px' }}>
            <button
              type="button"
              className="pf-brush-btn pf-brush-btn--active"
              onClick={() => setGradientMode(gradientMode === 'linear' ? 'radial' : 'linear')}
              title={tr('Alternar Gradiente Linear / Radial', 'Toggle Linear / Radial Gradient')}
              data-testid="toggle-gradient-mode-btn"
            >
              {gradientMode === 'linear' ? 'Lin' : 'Rad'}
            </button>
            <button
              type="button"
              className={`pf-brush-btn ${gradientDither ? 'pf-brush-btn--active' : ''}`}
              onClick={() => setGradientDither(!gradientDither)}
              title={tr('Alternar Gradiente Pontilhado Bayer vs Sólido', 'Toggle Bayer Dither vs Solid Gradient')}
              data-testid="toggle-gradient-dither-btn"
            >
              {gradientDither ? tr('Pont.', 'Dith') : tr('Sól.', 'Sol')}
            </button>
          </div>
        )}

        {activeTool === 'curve' && (
          <div style={{ marginTop: '4px', width: '100%' }}>
            <span className="pf-toolbar__mini-label">{tr('Arco', 'Arc')} {curveBendPercent}%</span>
            <input
              type="range"
              min={-100}
              max={100}
              step={5}
              value={curveBendPercent}
              onChange={(e) => setCurveBendPercent(Number(e.target.value))}
              className="pf-slider"
              aria-label={tr('Curvatura da Curva Bézier', 'Bézier Curve Bend')}
              data-testid="curve-bend-slider"
              style={{ width: '100%' }}
            />
          </div>
        )}

        {(activeTool === 'fill' || activeTool === 'magic_wand') && (
          <div style={{ marginTop: '4px', width: '100%' }}>
            <span className="pf-toolbar__mini-label">Tol {fillTolerance}</span>
            <input
              type="range"
              min={0}
              max={64}
              step={4}
              value={fillTolerance}
              onChange={(e) => setFillTolerance(Number(e.target.value))}
              className="pf-slider"
              aria-label={tr('Tolerância de cor do Balde e Varinha', 'Bucket & Wand color tolerance')}
              data-testid="fill-tolerance-slider"
              style={{ width: '100%' }}
            />
          </div>
        )}

        {activeTool === 'text' && (
          <div
            style={{
              marginTop: '4px',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: '3px',
            }}
            data-testid="pixel-text-controls"
          >
            <input
              type="text"
              className="pf-input"
              value={pixelTextValue}
              onChange={(e) => setPixelTextOptions({ text: e.target.value })}
              placeholder="TXT"
              aria-label={tr('Texto Pixel Art', 'Pixel Art Text')}
              data-testid="pixel-text-input"
              style={{ width: '100%', fontSize: '9.5px', padding: '2px 4px' }}
            />
            <div className="pf-toolbar__grid-2x2">
              <button
                type="button"
                className={`pf-brush-btn ${pixelTextFont === '3x5' ? 'pf-brush-btn--active' : ''}`}
                onClick={() => setPixelTextOptions({ font: '3x5' })}
                title={tr('Fonte Bitmap 3×5', '3×5 Bitmap Font')}
              >
                3×5
              </button>
              <button
                type="button"
                className={`pf-brush-btn ${pixelTextFont === '5x7' ? 'pf-brush-btn--active' : ''}`}
                onClick={() => setPixelTextOptions({ font: '5x7' })}
                title={tr('Fonte Bitmap 5×7', '5×7 Bitmap Font')}
              >
                5×7
              </button>
              <button
                type="button"
                className={`pf-brush-btn ${pixelTextOutline ? 'pf-brush-btn--active' : ''}`}
                onClick={() => setPixelTextOptions({ outline: !pixelTextOutline })}
                title={tr('Contorno 1px (Cor Secundária)', '1px Outline (Secondary Color)')}
              >
                {tr('Bord', 'Outl')}
              </button>
              <button
                type="button"
                className={`pf-brush-btn ${pixelTextShadow ? 'pf-brush-btn--active' : ''}`}
                onClick={() => setPixelTextOptions({ shadow: !pixelTextShadow })}
                title={tr('Sombra projetada 1px', '1px Drop Shadow')}
              >
                {tr('Somb', 'Shad')}
              </button>
            </div>
          </div>
        )}

        {selectionRect && (
          <button
            type="button"
            className={`pf-brush-btn ${selectionInverted ? 'pf-brush-btn--active' : ''}`}
            style={{ width: '100%', marginTop: '4px', fontSize: '9px' }}
            onClick={invertSelection}
            data-testid="invert-selection-btn"
            title={tr('Inverter Seleção (Ctrl+Shift+I)', 'Invert Selection (Ctrl+Shift+I)')}
          >
            {selectionInverted ? tr('Sel: Inv', 'Inv: ON') : tr('Inv. Sel', 'Inv. Sel')}
          </button>
        )}
      </div>

      <div className="pf-toolbar__divider" />

      <div className="pf-toolbar__brush" aria-label={tr('Transformações rápidas e contorno', 'Quick transforms and outline')}>
        <span className="pf-toolbar__mini-label">{tr('Ações', 'Actions')}</span>
        <div className="pf-toolbar__grid-2x2">
          <button
            type="button"
            className="pf-brush-btn"
            onClick={() => flipActiveTarget('horizontal')}
            aria-label={tr('Espelhar Horizontal', 'Flip Horizontal')}
            title={tr('Espelhar Horizontalmente', 'Flip Horizontally')}
          >
            <FlipHorizontal2 size={14} />
          </button>
          <button
            type="button"
            className="pf-brush-btn"
            onClick={() => flipActiveTarget('vertical')}
            aria-label={tr('Espelhar Vertical', 'Flip Vertical')}
            title={tr('Espelhar Verticalmente', 'Flip Vertically')}
          >
            <FlipVertical2 size={14} />
          </button>
          <button
            type="button"
            className="pf-brush-btn"
            onClick={() => rotateActiveTarget90('cw')}
            aria-label={tr('Rotacionar 90 graus', 'Rotate 90 degrees')}
            title={tr('Rotacionar 90° Horário', 'Rotate 90° Clockwise')}
          >
            <RotateCw size={14} />
          </button>
          <button
            type="button"
            className="pf-brush-btn"
            onClick={() => applyAutoOutlineToActive(4)}
            aria-label={tr('Contorno Automático', 'Auto Outline')}
            title={tr('Aplicar Contorno Automático 1px com Cor Primária', 'Apply 1px Auto Outline with Primary Color')}
          >
            <Shield size={14} />
          </button>
        </div>
      </div>

      <div className="pf-toolbar__divider" />

      <div className="pf-color-wells" aria-label={tr('Cores primária e secundária', 'Primary and secondary colors')}>
        <div className="pf-color-wells__stack">
          <div
            className="pf-color-well pf-color-well--primary"
            style={{ backgroundColor: rgbaToCss(primaryColor) }}
            title={`${tr('Cor Primária', 'Primary Color')}: ${rgbaToHex(primaryColor)}`}
            aria-label={`${tr('Cor Primária', 'Primary Color')} ${rgbaToHex(primaryColor)}`}
          />
          <div
            className="pf-color-well pf-color-well--secondary"
            style={{ backgroundColor: rgbaToCss(secondaryColor) }}
            title={`${tr('Cor Secundária', 'Secondary Color')}: ${rgbaToHex(secondaryColor)}`}
            aria-label={`${tr('Cor Secundária', 'Secondary Color')} ${rgbaToHex(secondaryColor)}`}
          />
        </div>
        <div className="pf-color-wells__actions">
          <button
            type="button"
            className="pf-swap-colors-btn"
            onClick={swapColors}
            title={tr('Inverter cor primária e secundária (X)', 'Swap primary and secondary colors (X)')}
            aria-label={tr('Inverter cores (X)', 'Swap colors (X)')}
          >
            <ArrowLeftRight size={13} />
            <span>X</span>
          </button>
          <button
            type="button"
            className="pf-swap-colors-btn"
            onClick={() => openHelpDialog('tools')}
            title={tr('Tutorial e explicação de todas as Ferramentas (F1)', 'Tools guide and tutorial (F1)')}
            aria-label={tr('Tutorial do painel lateral esquerdo', 'Left toolbar guide')}
          >
            <HelpCircle size={13} />
            <span>?</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
