import React from 'react';
import {
  ArrowLeftRight,
  BoxSelect,
  Circle,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  HelpCircle,
  Minus,
  Move,
  PaintBucket,
  Pencil,
  Pipette,
  RotateCw,
  Shield,
  Square,
} from 'lucide-react';
import { rgbaToCss, rgbaToHex } from '../../core/palettes/defaultPalettes';
import type { SymmetryMode } from '../../core/raster/transforms';
import { TOOL_DEFINITIONS, type ToolId } from '../../core/types';
import { useEditorStore } from '../../store/editorStore';

const TOOL_ICON_MAP: Record<ToolId, React.ReactNode> = {
  pencil: <Pencil size={17} />,
  eraser: <Eraser size={17} />,
  eyedropper: <Pipette size={17} />,
  fill: <PaintBucket size={17} />,
  line: <Minus size={17} />,
  rectangle: <Square size={17} />,
  ellipse: <Circle size={17} />,
  select_rect: <BoxSelect size={17} />,
  move: <Move size={17} />,
};

const SYMMETRY_CYCLE: readonly SymmetryMode[] = ['none', 'horizontal', 'vertical', 'both'];
const SYMMETRY_LABELS: Record<SymmetryMode, string> = {
  none: 'Off',
  horizontal: 'SimH',
  vertical: 'SimV',
  both: 'SimHV',
};

export const ToolBar: React.FC = () => {
  const activeTool = useEditorStore((s) => s.activeTool);
  const brushSize = useEditorStore((s) => s.brushSize);
  const pixelPerfect = useEditorStore((s) => s.pixelPerfect);
  const shapeFilled = useEditorStore((s) => s.shapeFilled);
  const symmetryMode = useEditorStore((s) => s.symmetryMode);
  const primaryColor = useEditorStore((s) => s.primaryColor);
  const secondaryColor = useEditorStore((s) => s.secondaryColor);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const setBrushSize = useEditorStore((s) => s.setBrushSize);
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
