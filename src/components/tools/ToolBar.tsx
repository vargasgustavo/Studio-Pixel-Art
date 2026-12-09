import React from 'react';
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
  const togglePixelPerfect = useEditorStore((s) => s.togglePixelPerfect);
  const setShapeFilled = useEditorStore((s) => s.setShapeFilled);
  const setSymmetryMode = useEditorStore((s) => s.setSymmetryMode);
  const flipActiveTarget = useEditorStore((s) => s.flipActiveTarget);
  const rotateActiveTarget90 = useEditorStore((s) => s.rotateActiveTarget90);
  const applyAutoOutlineToActive = useEditorStore((s) => s.applyAutoOutlineToActive);
  const swapColors = useEditorStore((s) => s.swapColors);

  const handleCycleSymmetry = () => {
    const idx = SYMMETRY_CYCLE.indexOf(symmetryMode);
    const next = SYMMETRY_CYCLE[(idx + 1) % SYMMETRY_CYCLE.length] ?? 'none';
    setSymmetryMode(next);
  };

  return (
    <aside className="pf-toolbar" aria-label={tr('Ferramentas de desenho', 'Drawing tools')}>
      <div className="pf-toolbar__group" role="group" aria-label={tr('Lista de ferramentas', 'Tools list')}>
        {TOOL_DEFINITIONS.map((tool) => {
          const isSelected = activeTool === tool.id;
          const meta = TOOL_I18N[locale][tool.id];
          return (
            <button
              key={tool.id}
              type="button"
              className={`pf-tool-btn ${isSelected ? 'pf-tool-btn--active' : ''}`}
              onClick={() => setActiveTool(tool.id)}
              aria-pressed={isSelected}
              aria-label={`${meta.label} (${tool.shortcut})`}
              title={`${meta.label} [${tool.shortcut}] — ${meta.description}`}
            >
              <span className="pf-tool-btn__icon">{TOOL_ICON_MAP[tool.id]}</span>
              <span className="pf-tool-btn__shortcut">{tool.shortcut}</span>
            </button>
          );
        })}
      </div>

      <div className="pf-toolbar__divider" />

      <div className="pf-toolbar__brush" aria-label="Tamanho do pincel">
        <span className="pf-toolbar__mini-label">Px</span>
        <div className="pf-brush-sizes">
          {[1, 2, 4].map((sz) => (
            <button
              key={sz}
              type="button"
              className={`pf-brush-btn ${brushSize === sz ? 'pf-brush-btn--active' : ''}`}
              onClick={() => setBrushSize(sz)}
              title={`Tamanho de traço: ${sz}px`}
            >
              {sz}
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
          style={{ width: '100%', marginTop: '4px', fontSize: '9.5px' }}
          onClick={togglePixelPerfect}
          aria-pressed={pixelPerfect}
          aria-label={tr('Alternar traço Pixel Perfeito', 'Toggle Pixel Perfect stroke')}
          data-testid="toggle-pixel-perfect-btn"
          title={tr(
            'Lápis Pixel Perfeito [Alt+P]: remove pixels duplos em L automaticamente em traços 1px',
            'Pixel Perfect Pencil [Alt+P]: automatically removes double L-corners on 1px strokes'
          )}
        >
          {pixelPerfect ? tr('PP: Sim', 'PP: ON') : tr('P. Perf.', 'Pixel Perf')}
        </button>

        <select
          className="pf-select"
          aria-label={tr('Modo de tinta do pincel', 'Brush ink mode')}
          data-testid="brush-ink-mode-select"
          value={brushInkMode}
          onChange={(e) => setBrushInkMode(e.target.value as BrushInkMode)}
          style={{ width: '100%', marginTop: '4px', fontSize: '9.5px', padding: '2px 3px' }}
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

        <button
          type="button"
          className={`pf-brush-btn ${hasCustomBrush ? 'pf-brush-btn--active' : ''}`}
          style={{ width: '100%', marginTop: '4px', fontSize: '9px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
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
          <Stamp size={10} />
          <span>{hasCustomBrush ? tr('Carimbo ✓', 'Stamp ON') : tr('Carimbo', 'Stamp')}</span>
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
            aria-label="Espelhar Horizontal"
            title="Espelhar Horizontalmente (RF-034)"
          >
            <FlipHorizontal2 size={12} />
          </button>
          <button
            type="button"
            className="pf-brush-btn"
            onClick={() => flipActiveTarget('vertical')}
            aria-label="Espelhar Vertical"
            title="Espelhar Verticalmente (RF-034)"
          >
            <FlipVertical2 size={12} />
          </button>
          <button
            type="button"
            className="pf-brush-btn"
            onClick={() => rotateActiveTarget90('cw')}
            aria-label="Rotacionar 90 graus"
            title="Rotacionar 90° Horário (RF-035)"
          >
            <RotateCw size={12} />
          </button>
          <button
            type="button"
            className="pf-brush-btn"
            onClick={() => applyAutoOutlineToActive(4)}
            aria-label="Contorno Automático"
            title="Aplicar Contorno Automático 1px com Cor Primária (RF-038)"
          >
            <Shield size={12} />
          </button>
        </div>
      </div>

      <div className="pf-toolbar__divider" />

      <div className="pf-color-wells" aria-label="Cores primária e secundária">
        <div className="pf-color-wells__stack">
          <div
            className="pf-color-well pf-color-well--primary"
            style={{ backgroundColor: rgbaToCss(primaryColor) }}
            title={`Cor Primária: ${rgbaToHex(primaryColor)}`}
            aria-label={`Cor Primária ${rgbaToHex(primaryColor)}`}
          />
          <div
            className="pf-color-well pf-color-well--secondary"
            style={{ backgroundColor: rgbaToCss(secondaryColor) }}
            title={`Cor Secundária: ${rgbaToHex(secondaryColor)}`}
            aria-label={`Cor Secundária ${rgbaToHex(secondaryColor)}`}
          />
        </div>
        <button
          type="button"
          className="pf-swap-colors-btn"
          onClick={swapColors}
          title="Inverter cor primária e secundária (X)"
          aria-label="Inverter cores (X)"
        >
          <ArrowLeftRight size={13} />
          <span>X</span>
        </button>
        <button
          type="button"
          className="pf-swap-colors-btn"
          onClick={() => openHelpDialog('tools')}
          title="Tutorial e explicação de todas as Ferramentas (F1)"
          aria-label="Tutorial do painel lateral esquerdo"
        >
          <HelpCircle size={12} />
          <span>?</span>
        </button>
      </div>
    </aside>
  );
};
