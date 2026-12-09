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
import { TOOL_DEFINITIONS, type ToolId } from '../../core/types';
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

const INK_MODES: { id: BrushInkMode; label: string; title: string }[] = [
  { id: 'normal', label: 'Normal', title: 'Tinta padrão do Lápis' },
  { id: 'shade_lighten', label: 'Luz +', title: 'Shading Brush: clareia pela rampa / Hue-Shift quente' },
  { id: 'shade_darken', label: 'Somb -', title: 'Shading Brush: escurece pela rampa / Hue-Shift frio' },
  { id: 'dither_50', label: 'Dith 50', title: 'Pincel de Dithering 50% (Xadrez entre Primária e Secundária)' },
  { id: 'dither_25', label: 'Dith 25', title: 'Pincel de Dithering 25% (Bayer 4×4)' },
  { id: 'dither_75', label: 'Dith 75', title: 'Pincel de Dithering 75% (Bayer 4×4)' },
];

export const ToolBar: React.FC = () => {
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
    <aside className="pf-toolbar" aria-label="Ferramentas de desenho">
      <div className="pf-toolbar__group" role="group" aria-label="Lista de ferramentas">
        {TOOL_DEFINITIONS.map((tool) => {
          const isSelected = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              className={`pf-tool-btn ${isSelected ? 'pf-tool-btn--active' : ''}`}
              onClick={() => setActiveTool(tool.id)}
              aria-pressed={isSelected}
              aria-label={`${tool.label} (${tool.shortcut})`}
              title={`${tool.label} [${tool.shortcut}] — ${tool.description}`}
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

      <div className="pf-toolbar__brush" aria-label="Opções de forma e simetria">
        <span className="pf-toolbar__mini-label">Modo</span>
        <div className="pf-toolbar__grid-2x2">
          <button
            type="button"
            className={`pf-brush-btn ${shapeFilled ? 'pf-brush-btn--active' : ''}`}
            onClick={() => setShapeFilled(!shapeFilled)}
            aria-pressed={shapeFilled}
            title={
              shapeFilled
                ? 'Formas preenchidas (clique para contorno)'
                : 'Formas em contorno (clique para preenchido)'
            }
          >
            {shapeFilled ? 'Full' : 'Line'}
          </button>

          <button
            type="button"
            className={`pf-brush-btn ${symmetryMode !== 'none' ? 'pf-brush-btn--active' : ''}`}
            onClick={handleCycleSymmetry}
            aria-label="Alternar modo de simetria"
            title={`Simetria em tempo real (RF-036): ${symmetryMode.toUpperCase()}`}
          >
            {SYMMETRY_LABELS[symmetryMode]}
          </button>
        </div>
        <button
          type="button"
          className={`pf-brush-btn ${pixelPerfect ? 'pf-brush-btn--active' : ''}`}
          style={{ width: '100%', marginTop: '4px', fontSize: '9.5px' }}
          onClick={togglePixelPerfect}
          aria-pressed={pixelPerfect}
          aria-label="Alternar traço Pixel Perfect"
          data-testid="toggle-pixel-perfect-btn"
          title="Lápis Pixel Perfect [Alt+P]: remove pixels duplos em L automaticamente em traços 1px"
        >
          {pixelPerfect ? 'PP: ON' : 'Pixel Perf'}
        </button>

        <select
          className="pf-select"
          aria-label="Modo de tinta do pincel (Normal, Luz/Sombra, Dither)"
          data-testid="brush-ink-mode-select"
          value={brushInkMode}
          onChange={(e) => setBrushInkMode(e.target.value as BrushInkMode)}
          style={{ width: '100%', marginTop: '4px', fontSize: '9.5px', padding: '2px 3px' }}
          title="Modo de Tinta: Normal, Luz +, Sombra -, Dither 50% / 25% / 75%"
        >
          {INK_MODES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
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
              ? `Carimbo ativo (${customBrushSize?.width ?? 0}×${customBrushSize?.height ?? 0}px) — clique para voltar ao Lápis`
              : 'Capturar área selecionada (ou camada) como Pincel Carimbo'
          }
        >
          <Stamp size={10} />
          <span>{hasCustomBrush ? 'Carimbo ON' : 'Carimbo'}</span>
        </button>

        {activeTool === 'gradient' && (
          <div className="pf-toolbar__grid-2x2" style={{ marginTop: '4px' }}>
            <button
              type="button"
              className="pf-brush-btn pf-brush-btn--active"
              onClick={() => setGradientMode(gradientMode === 'linear' ? 'radial' : 'linear')}
              title="Alternar Gradiente Linear / Radial"
              data-testid="toggle-gradient-mode-btn"
            >
              {gradientMode === 'linear' ? 'Lin' : 'Rad'}
            </button>
            <button
              type="button"
              className={`pf-brush-btn ${gradientDither ? 'pf-brush-btn--active' : ''}`}
              onClick={() => setGradientDither(!gradientDither)}
              title="Alternar Gradiente com Dithering Bayer vs Sólido"
              data-testid="toggle-gradient-dither-btn"
            >
              {gradientDither ? 'Dith' : 'Sol'}
            </button>
          </div>
        )}

        {activeTool === 'curve' && (
          <div style={{ marginTop: '4px', width: '100%' }}>
            <span className="pf-toolbar__mini-label">Arc {curveBendPercent}%</span>
            <input
              type="range"
              min={-100}
              max={100}
              step={5}
              value={curveBendPercent}
              onChange={(e) => setCurveBendPercent(Number(e.target.value))}
              className="pf-slider"
              aria-label="Curvatura da Curva Bézier"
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
              aria-label="Tolerância de cor do Balde e Varinha"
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
              aria-label="Texto Pixel Art"
              data-testid="pixel-text-input"
              style={{ width: '100%', fontSize: '9.5px', padding: '2px 4px' }}
            />
            <div className="pf-toolbar__grid-2x2">
              <button
                type="button"
                className={`pf-brush-btn ${pixelTextFont === '3x5' ? 'pf-brush-btn--active' : ''}`}
                onClick={() => setPixelTextOptions({ font: '3x5' })}
                title="Fonte Bitmap 3×5"
              >
                3×5
              </button>
              <button
                type="button"
                className={`pf-brush-btn ${pixelTextFont === '5x7' ? 'pf-brush-btn--active' : ''}`}
                onClick={() => setPixelTextOptions({ font: '5x7' })}
                title="Fonte Bitmap 5×7"
              >
                5×7
              </button>
              <button
                type="button"
                className={`pf-brush-btn ${pixelTextOutline ? 'pf-brush-btn--active' : ''}`}
                onClick={() => setPixelTextOptions({ outline: !pixelTextOutline })}
                title="Contorno 1px (Cor Secundária)"
              >
                Bord
              </button>
              <button
                type="button"
                className={`pf-brush-btn ${pixelTextShadow ? 'pf-brush-btn--active' : ''}`}
                onClick={() => setPixelTextOptions({ shadow: !pixelTextShadow })}
                title="Sombra projetada 1px"
              >
                Somb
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
            title="Inverter Seleção (Ctrl+Shift+I)"
          >
            {selectionInverted ? 'Sel: Inv' : 'Inv. Sel'}
          </button>
        )}
      </div>

      <div className="pf-toolbar__divider" />

      <div className="pf-toolbar__brush" aria-label="Transformações rápidas e contorno">
        <span className="pf-toolbar__mini-label">Ações</span>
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
