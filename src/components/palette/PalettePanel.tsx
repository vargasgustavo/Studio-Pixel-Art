import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  HelpCircle,
  Plus,
  Replace,
  Sliders,
  Upload,
} from 'lucide-react';
import {
  hexToRgba,
  hsvToRgba,
  rgbaEquals,
  rgbaToCss,
  rgbaToHex,
  rgbaToHsv,
} from '../../core/palettes/defaultPalettes';
import { detectSimilarColorsInPalette } from '../../core/palettes/paletteFormats';
import { createPixelBuffer } from '../../core/raster/pixelBuffer';
import {
  analyzeUsedCanvasColors,
  mixColorsRgb,
  type ColorHarmonyMode,
} from '../../core/raster/studioV36Engines';
import type { RGBA } from '../../core/types';
import { useI18n } from '../../hooks/useI18n';
import { getActiveCelBuffer, useEditorStore } from '../../store/editorStore';

const WHEEL_SIZE = 116;
const WHEEL_RADIUS = WHEEL_SIZE / 2 - 4;

function renderColorWheelToCanvas(
  canvas: HTMLCanvasElement | null,
  valueBrightness: number
): void {
  if (!canvas) return;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return;

  const size = canvas.width;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 4;

  ctx.clearRect(0, 0, size, size);

  try {
    if (typeof ImageData !== 'undefined') {
      const imgData = new ImageData(size, size);
      const data = imgData.data;

      for (let y = 0; y < size; y++) {
        const dy = y - cy;
        for (let x = 0; x < size; x++) {
          const dx = x - cx;
          const dist = Math.hypot(dx, dy);
          if (dist > radius + 0.8) continue;

          const sat = Math.min(1, dist / radius);
          let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
          if (angleDeg < 0) angleDeg += 360;

          const rgb = hsvToRgba(angleDeg, sat, valueBrightness, 255);
          const idx = (y * size + x) * 4;
          // Suaviza a borda externa de 1px do círculo
          const edgeAlpha = dist > radius ? Math.round((1 - (dist - radius) / 0.8) * 255) : 255;
          data[idx] = rgb.r;
          data[idx + 1] = rgb.g;
          data[idx + 2] = rgb.b;
          data[idx + 3] = Math.max(0, Math.min(255, edgeAlpha));
        }
      }

      ctx.putImageData(imgData, 0, 0);
      return;
    }
  } catch {
    // Fallback para JSDOM em testes automatizados
  }

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, size, size);
}

export const PalettePanel: React.FC = () => {
  const { tr } = useI18n();
  const palettes = useEditorStore((s) => s.palettes);
  const activePaletteId = useEditorStore((s) => s.activePaletteId);
  const primaryColor = useEditorStore((s) => s.primaryColor);
  const secondaryColor = useEditorStore((s) => s.secondaryColor);
  const livePaletteRemap = useEditorStore((s) => s.livePaletteRemap);

  const setActivePalette = useEditorStore((s) => s.setActivePalette);
  const setPrimaryColor = useEditorStore((s) => s.setPrimaryColor);
  const setSecondaryColor = useEditorStore((s) => s.setSecondaryColor);
  const addColorToActivePalette = useEditorStore((s) => s.addColorToActivePalette);
  const toggleLivePaletteRemap = useEditorStore((s) => s.toggleLivePaletteRemap);
  const remapPaletteColorLive = useEditorStore((s) => s.remapPaletteColorLive);
  const replaceColorGlobal = useEditorStore((s) => s.replaceColorGlobal);
  const adjustHslColors = useEditorStore((s) => s.adjustHslColors);
  const generateColorRampToPalette = useEditorStore((s) => s.generateColorRampToPalette);
  const quantizeActiveCelColors = useEditorStore((s) => s.quantizeActiveCelColors);
  const generateHarmonyPalettePreset = useEditorStore((s) => s.generateHarmonyPalettePreset);
  const mergeUsedColorWithNearest = useEditorStore((s) => s.mergeUsedColorWithNearest);
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const canvasRevision = useEditorStore((s) => s.canvasRevision);
  const importPaletteFromText = useEditorStore((s) => s.importPaletteFromText);
  const exportActivePaletteToText = useEditorStore((s) => s.exportActivePaletteToText);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const [customHex, setCustomHex] = useState('#F59E0B');
  const [liveRemapIndex, setLiveRemapIndex] = useState<number>(0);
  const [exportedText, setExportedText] = useState<string | null>(null);
  const [replaceScope, setReplaceScope] = useState<'cel' | 'frame' | 'document'>('document');
  const [showReplaceCard, setShowReplaceCard] = useState(false);
  const [showHslCard, setShowHslCard] = useState(false);
  const [showUsedInspector, setShowUsedInspector] = useState(false);
  const [hueShift, setHueShift] = useState(0);
  const [satDelta, setSatDelta] = useState(0);
  const [lightDelta, setLightDelta] = useState(0);
  const [hslScope, setHslScope] = useState<'cel' | 'frame' | 'document'>('cel');
  const [isWheelOpen, setIsWheelOpen] = useState(true);
  const [wheelTarget, setWheelTarget] = useState<'primary' | 'secondary'>('primary');
  const [isDraggingWheel, setIsDraggingWheel] = useState(false);

  const wheelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeTargetColor = wheelTarget === 'primary' ? primaryColor : secondaryColor;
  const activeHsv = useMemo(() => rgbaToHsv(activeTargetColor), [activeTargetColor]);

  // Mantém o campo HEX sincronizado com a cor ativa selecionada
  useEffect(() => {
    setCustomHex(rgbaToHex(activeTargetColor));
  }, [activeTargetColor]);

  // Redesenha o Círculo Cromático quando o Brilho (Value) muda ou quando abre
  useEffect(() => {
    if (!isWheelOpen) return;
    renderColorWheelToCanvas(wheelCanvasRef.current, Math.max(0.12, activeHsv.v));
  }, [isWheelOpen, activeHsv.v]);

  const applyWheelTargetColor = useCallback(
    (nextColor: RGBA) => {
      if (wheelTarget === 'primary') {
        setPrimaryColor(nextColor);
      } else {
        setSecondaryColor(nextColor);
      }
    },
    [wheelTarget, setPrimaryColor, setSecondaryColor]
  );

  const pickColorFromWheelPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
      const canvas = wheelCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = rect.width > 0 ? WHEEL_SIZE / rect.width : 1;
      const scaleY = rect.height > 0 ? WHEEL_SIZE / rect.height : 1;

      const localX = (clientX - rect.left) * scaleX;
      const localY = (clientY - rect.top) * scaleY;
      const cx = WHEEL_SIZE / 2;
      const cy = WHEEL_SIZE / 2;

      const dx = localX - cx;
      const dy = localY - cy;
      const dist = Math.hypot(dx, dy);
      const sat = Math.max(0, Math.min(1, dist / WHEEL_RADIUS));
      let hue = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (hue < 0) hue += 360;

      const val = activeHsv.v < 0.08 ? 1.0 : activeHsv.v;
      const nextRgba = hsvToRgba(hue, sat, val, 255);
      applyWheelTargetColor(nextRgba);
    },
    [activeHsv.v, applyWheelTargetColor]
  );

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignora em JSDOM
    }
    setIsDraggingWheel(true);
    pickColorFromWheelPoint(e.clientX, e.clientY);
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingWheel) return;
    pickColorFromWheelPoint(e.clientX, e.clientY);
  };

  const handleWheelPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignora em JSDOM
    }
    setIsDraggingWheel(false);
  };

  // Coordenadas (x, y) do cursor dentro do círculo cromático
  const cursorAngleRad = (activeHsv.h * Math.PI) / 180;
  const cursorDist = activeHsv.s * WHEEL_RADIUS;
  const wheelCursorX = WHEEL_SIZE / 2 + Math.cos(cursorAngleRad) * cursorDist;
  const wheelCursorY = WHEEL_SIZE / 2 + Math.sin(cursorAngleRad) * cursorDist;

  // Harmonias cromáticas calculadas em tempo real a partir da cor atual
  const harmonyColors = useMemo(() => {
    const v = Math.max(0.25, activeHsv.v);
    const s = Math.max(0.35, activeHsv.s);
    return [
      {
        label: tr('Complementar (+180°)', 'Complementary (+180°)'),
        shortLabel: tr('Compl.', 'Compl.'),
        color: hsvToRgba((activeHsv.h + 180) % 360, s, v),
      },
      {
        label: tr('Análoga (-30°)', 'Analogous (-30°)'),
        shortLabel: tr('Anál. -', 'Anal. -'),
        color: hsvToRgba((activeHsv.h + 330) % 360, s, v),
      },
      {
        label: tr('Análoga (+30°)', 'Analogous (+30°)'),
        shortLabel: tr('Anál. +', 'Anal. +'),
        color: hsvToRgba((activeHsv.h + 30) % 360, s, v),
      },
      {
        label: tr('Luz / Sombra', 'Light / Shade'),
        shortLabel: tr('Luz/Som.', 'Lt/Shd'),
        color: hsvToRgba(
          activeHsv.h,
          s * 0.85,
          v > 0.6 ? Math.max(0.15, v - 0.3) : Math.min(1, v + 0.3)
        ),
      },
    ];
  }, [activeHsv, tr]);

  const activePalette = palettes.find((p) => p.id === activePaletteId) ?? palettes[0];

  const mixerSwatches = useMemo(
    () => [0.25, 0.5, 0.75].map((r) => ({ ratio: r, color: mixColorsRgb(primaryColor, secondaryColor, r) })),
    [primaryColor, secondaryColor]
  );

  const usedColors = useMemo(() => {
    void canvasRevision;
    if (!showUsedInspector) return [];
    const raw = getActiveCelBuffer();
    return analyzeUsedCanvasColors(createPixelBuffer(width, height, raw)).slice(0, 16);
  }, [showUsedInspector, width, height, canvasRevision]);

  const similarPairs = useMemo(() => {
    if (!activePalette) return [];
    return detectSimilarColorsInPalette(activePalette.colors, 28);
  }, [activePalette]);

  const handleAddCustomHex = (e: React.FormEvent) => {
    e.preventDefault();
    const rgba = hexToRgba(customHex, 255);
    if (!rgba) return;
    applyWheelTargetColor(rgba);
    addColorToActivePalette(rgba);
  };

  const handleImportPaletteFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    importPaletteFromText(text, file.name.replace(/\.(gpl|pal|hex)$/i, ''));
  };

  const handleExportGpl = () => {
    const text = exportActivePaletteToText('gpl');
    setExportedText(text);
  };

  return (
    <div className="pf-panel" aria-label={tr('Painel de Paletas e Cores', 'Color Palette Panel')}>
      <div className="pf-panel__header">
        <span className="pf-panel__title">{tr('Paleta de Cores', 'Color Palette')} ({palettes.length})</span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: 0, flex: 1, justifyContent: 'flex-end' }}>
          <select
            className="pf-select"
            aria-label={tr('Selecionar paleta predefinida', 'Select preset palette')}
            value={activePaletteId}
            onChange={(e) => {
              setActivePalette(e.target.value);
              setExportedText(null);
            }}
          >
            {palettes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.colors.length})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => openHelpDialog('layers_palette')}
            title={tr('Ajuda sobre Paletas de Cores e Círculo Cromático (F1)', 'Help on Color Palettes and Color Wheel (F1)')}
            aria-label={tr('Ajuda sobre Paleta de Cores', 'Color Palette Help')}
            style={{ padding: '3px 5px', flexShrink: 0 }}
          >
            <HelpCircle size={12} />
          </button>
        </div>
      </div>

      {activePalette && (
        <div
          className="pf-swatch-grid"
          role="listbox"
          aria-label={tr(`Cores da paleta ${activePalette.name}`, `Colors in palette ${activePalette.name}`)}
        >
          {activePalette.colors.map((color, idx) => {
            const hex = rgbaToHex(color);
            const isPrimary = rgbaEquals(color, primaryColor);
            const isSecondary = rgbaEquals(color, secondaryColor);
            return (
              <button
                key={`${hex}-${idx}`}
                type="button"
                role="option"
                aria-selected={isPrimary}
                className={`pf-swatch ${isPrimary ? 'pf-swatch--primary' : ''} ${
                  isSecondary ? 'pf-swatch--secondary' : ''
                }`}
                style={{ backgroundColor: rgbaToCss(color) }}
                onClick={() => {
                  setPrimaryColor(color);
                  setLiveRemapIndex(idx);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setSecondaryColor(color);
                }}
                title={tr(`${hex} — Clique Esq: Primária | Clique Dir: Secundária`, `${hex} — Left Click: Primary | Right Click: Secondary`)}
                aria-label={tr(`Cor ${hex}`, `Color ${hex}`)}
              />
            );
          })}
        </div>
      )}

      {/* Botão e Seção do Círculo Cromático Interativo (HSV Color Wheel + Brilho + Harmonias) */}
      <button
        type="button"
        className={`pf-mini-btn ${isWheelOpen ? 'pf-mini-btn--active' : ''}`}
        style={{ width: '100%', justifyContent: 'space-between', padding: '5px 8px' }}
        onClick={() => setIsWheelOpen(!isWheelOpen)}
        aria-expanded={isWheelOpen}
        data-testid="toggle-color-wheel-btn"
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
          <Compass size={12} />
          <span>{tr('Círculo Cromático & Cor Personalizada', 'Color Wheel & Custom Color')}</span>
        </span>
        {isWheelOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>

      {isWheelOpen && (
        <div
          data-testid="color-wheel-section"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            padding: '8px',
            borderRadius: '8px',
            backgroundColor: 'var(--pf-bg-panel-header)',
            border: '1px solid var(--pf-border)',
          }}
        >
          {/* Seletor de Alvo: Cor Primária vs Cor Secundária */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '4px' }}>
            <button
              type="button"
              className={`pf-mini-btn ${wheelTarget === 'primary' ? 'pf-mini-btn--active' : ''}`}
              onClick={() => setWheelTarget('primary')}
              aria-label={tr('Editar Cor Primária no círculo cromático', 'Edit Primary Color on color wheel')}
              style={{ minWidth: 0, overflow: 'hidden', padding: '4px 5px', fontSize: '10px' }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2,
                  backgroundColor: rgbaToCss(primaryColor),
                  border: '1px solid #fff',
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {tr('Primária', 'Primary')} ({rgbaToHex(primaryColor)})
              </span>
            </button>
            <button
              type="button"
              className={`pf-mini-btn ${wheelTarget === 'secondary' ? 'pf-mini-btn--active' : ''}`}
              onClick={() => setWheelTarget('secondary')}
              aria-label={tr('Editar Cor Secundária no círculo cromático', 'Edit Secondary Color on color wheel')}
              style={{ minWidth: 0, overflow: 'hidden', padding: '4px 5px', fontSize: '10px' }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2,
                  backgroundColor: rgbaToCss(secondaryColor),
                  border: '1px solid #38bdf8',
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {tr('Secundária', 'Secondary')} ({rgbaToHex(secondaryColor)})
              </span>
            </button>
          </div>

          {/* Palco do Círculo Cromático + Resumo de Cor e Botão Salvar ao lado */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div
              style={{
                position: 'relative',
                width: `${WHEEL_SIZE}px`,
                height: `${WHEEL_SIZE}px`,
                flexShrink: 0,
              }}
            >
              <canvas
                ref={wheelCanvasRef}
                width={WHEEL_SIZE}
                height={WHEEL_SIZE}
                data-testid="chromatic-color-wheel"
                aria-label="Círculo cromático interativo para seleção de matiz e saturação"
                onPointerDown={handleWheelPointerDown}
                onPointerMove={handleWheelPointerMove}
                onPointerUp={handleWheelPointerUp}
                onPointerCancel={handleWheelPointerUp}
                style={{
                  width: `${WHEEL_SIZE}px`,
                  height: `${WHEEL_SIZE}px`,
                  cursor: 'crosshair',
                  borderRadius: '50%',
                  display: 'block',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.45)',
                }}
              />
              {/* Indicador circular da posição atual (Hue, Saturation) no Círculo Cromático */}
              <div
                style={{
                  position: 'absolute',
                  left: `${wheelCursorX - 6}px`,
                  top: `${wheelCursorY - 6}px`,
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  border: '2px solid #ffffff',
                  boxShadow: '0 0 4px rgba(0,0,0,0.9)',
                  backgroundColor: rgbaToCss(activeTargetColor),
                  pointerEvents: 'none',
                }}
              />
            </div>

            {/* Coluna direita do Círculo: Preview da Cor, Leituras HEX/RGB/HSV e Botão Salvar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                <label
                  title="Clique para abrir também o seletor nativo do sistema operacional"
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '6px',
                    backgroundColor: rgbaToCss(activeTargetColor),
                    border: '2px solid var(--pf-text-primary)',
                    cursor: 'pointer',
                    flexShrink: 0,
                    position: 'relative',
                    overflow: 'hidden',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
                  }}
                >
                  <input
                    type="color"
                    aria-label="Seletor de cor nativo"
                    value={rgbaToHex(activeTargetColor)}
                    onChange={(e) => {
                      const parsed = hexToRgba(e.target.value, 255);
                      if (parsed) applyWheelTargetColor(parsed);
                    }}
                    style={{
                      opacity: 0,
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      cursor: 'pointer',
                    }}
                  />
                </label>
                <div style={{ fontSize: '10px', lineHeight: 1.3, minWidth: 0 }}>
                  <div style={{ fontFamily: 'JetBrains Mono, Consolas, monospace', fontSize: '11px' }}>
                    <strong>{rgbaToHex(activeTargetColor)}</strong>
                  </div>
                  <div
                    style={{
                      color: 'var(--pf-text-secondary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    RGB: {activeTargetColor.r}, {activeTargetColor.g}, {activeTargetColor.b}
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: '3px 6px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--pf-bg-app)',
                  border: '1px solid var(--pf-border-subtle)',
                  fontFamily: 'JetBrains Mono, Consolas, monospace',
                  fontSize: '9.5px',
                  color: 'var(--pf-text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                H:{Math.round(activeHsv.h)}° S:{Math.round(activeHsv.s * 100)}% V:{Math.round(activeHsv.v * 100)}%
              </div>

              <button
                type="button"
                className="pf-btn pf-btn--primary"
                style={{ width: '100%', padding: '5px 6px', fontSize: '10.5px' }}
                onClick={() => addColorToActivePalette(activeTargetColor)}
                data-testid="add-wheel-color-btn"
                title={tr('Salvar a cor escolhida no círculo cromático dentro da paleta ativa', 'Save selected color wheel swatch to active palette')}
              >
                <Plus size={12} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                <span>{tr('Salvar na Paleta', 'Save to Palette')}</span>
              </button>
            </div>
          </div>

          {/* Sliders de Brilho e Saturação em largura total (sem compressão lateral) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', minWidth: 0 }}>
            <div className="pf-layer-opacity-bar">
              <label htmlFor="pf-wheel-value-slider" style={{ fontSize: '10px', minWidth: '88px' }}>
                {tr('Brilho / Luz', 'Brightness')}: <strong>{Math.round(activeHsv.v * 100)}%</strong>
              </label>
              <input
                id="pf-wheel-value-slider"
                type="range"
                min={5}
                max={100}
                value={Math.max(5, Math.round(activeHsv.v * 100))}
                data-testid="color-wheel-value-slider"
                aria-label={tr('Brilho da cor no círculo cromático', 'Color wheel brightness')}
                onChange={(e) => {
                  const nextV = Number(e.target.value) / 100;
                  applyWheelTargetColor(hsvToRgba(activeHsv.h, activeHsv.s, nextV, 255));
                }}
                className="pf-slider"
              />
            </div>

            <div className="pf-layer-opacity-bar">
              <label htmlFor="pf-wheel-sat-slider" style={{ fontSize: '10px', minWidth: '88px' }}>
                {tr('Saturação', 'Saturation')}: <strong>{Math.round(activeHsv.s * 100)}%</strong>
              </label>
              <input
                id="pf-wheel-sat-slider"
                type="range"
                min={0}
                max={100}
                value={Math.round(activeHsv.s * 100)}
                aria-label={tr('Saturação da cor no círculo cromático', 'Color wheel saturation')}
                onChange={(e) => {
                  const nextS = Number(e.target.value) / 100;
                  applyWheelTargetColor(
                    hsvToRgba(activeHsv.h, nextS, Math.max(0.05, activeHsv.v), 255)
                  );
                }}
                className="pf-slider"
              />
            </div>
          </div>

          {/* Sugestões de Harmonia Cromática Automática em Grade 4 Colunas Simétrica */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
            <span style={{ fontSize: '9.5px', color: 'var(--pf-text-secondary)', fontWeight: 600 }}>
              {tr('Harmonias Cromáticas (1 Clique):', 'Color Harmonies (1 Click):')}
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '4px' }}>
              {harmonyColors.map((hItem) => {
                const hex = rgbaToHex(hItem.color);
                return (
                  <button
                    key={hItem.label}
                    type="button"
                    className="pf-mini-btn"
                    style={{
                      minWidth: 0,
                      padding: '3px 4px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      fontSize: '9.5px',
                    }}
                    onClick={() => applyWheelTargetColor(hItem.color)}
                    title={`${hItem.label}: ${hex} (Clique para aplicar)`}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2,
                        backgroundColor: rgbaToCss(hItem.color),
                        border: '1px solid rgba(255,255,255,0.45)',
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {hItem.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <form className="pf-hex-form" onSubmit={handleAddCustomHex}>
        <label htmlFor="pf-hex-input" className="pf-hex-form__label">
          HEX:
        </label>
        <input
          id="pf-hex-input"
          type="text"
          className="pf-input"
          value={customHex}
          onChange={(e) => setCustomHex(e.target.value)}
          placeholder="#FFAA00"
          maxLength={7}
        />
        <button
          type="submit"
          className="pf-mini-btn"
          title="Aplicar e adicionar cor HEX à paleta (RF-056)"
          aria-label="Adicionar cor HEX"
        >
          <Plus size={14} />
        </button>
      </form>

      {/* Acordeão Limpo: Substituição Global de Cor (Camada / Frame / Animação) */}
      <button
        type="button"
        className={`pf-mini-btn ${showReplaceCard ? 'pf-mini-btn--active' : ''}`}
        style={{ width: '100%', justifyContent: 'space-between', padding: '5px 8px' }}
        onClick={() => setShowReplaceCard((v) => !v)}
        aria-expanded={showReplaceCard}
        data-testid="toggle-color-replace-btn"
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
          <Replace size={12} />
          <span>{tr('Substituir Cor Global', 'Global Color Replace')}</span>
        </span>
        {showReplaceCard ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>

      {showReplaceCard && (
      <div
        data-testid="palette-color-replace-card"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '5px',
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
            fontSize: '10px',
            fontWeight: 700,
          }}
        >
          <span style={{ color: 'var(--pf-text-secondary)' }}>{tr('Primária → Secundária', 'Primary → Secondary')}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'Consolas, monospace', fontSize: '9.5px' }}>
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: 2,
                backgroundColor: rgbaToCss(primaryColor),
                border: '1px solid var(--pf-border-strong)',
                display: 'inline-block',
              }}
              title={tr(`De: ${rgbaToHex(primaryColor)}`, `From: ${rgbaToHex(primaryColor)}`)}
            />
            <span>→</span>
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: 2,
                backgroundColor: rgbaToCss(secondaryColor),
                border: '1px solid var(--pf-border-strong)',
                display: 'inline-block',
              }}
              title={tr(`Para: ${rgbaToHex(secondaryColor)}`, `To: ${rgbaToHex(secondaryColor)}`)}
            />
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '3px' }}>
          {(
            [
              { id: 'cel', label: tr('Camada', 'Layer') },
              { id: 'frame', label: tr('Quadro', 'Frame') },
              { id: 'document', label: tr('Animação', 'Animation') },
            ] as const
          ).map((sc) => (
            <button
              key={sc.id}
              type="button"
              className={`pf-mini-btn ${replaceScope === sc.id ? 'pf-mini-btn--active' : ''}`}
              onClick={() => setReplaceScope(sc.id)}
              data-testid={`replace-scope-${sc.id}`}
              style={{ fontSize: '9.5px', padding: '2px 4px', justifyContent: 'center' }}
            >
              {sc.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="pf-btn pf-btn--primary"
          onClick={() => replaceColorGlobal(primaryColor, secondaryColor, replaceScope)}
          title={tr('Substituir todas as ocorrências da Cor Primária pela Cor Secundária no escopo escolhido', 'Replace all occurrences of Primary Color with Secondary Color in chosen scope')}
          aria-label={tr('Substituir Cor Global', 'Global Color Replace')}
          data-testid="palette-replace-color-btn"
          style={{ padding: '4px 8px', fontSize: '10px', width: '100%' }}
        >
          <Replace size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
          <span>
            {tr('Trocar', 'Swap')} {rgbaToHex(primaryColor)} → {rgbaToHex(secondaryColor)}
          </span>
        </button>
      </div>
      )}

      {/* Paleta Viva (Live Palette Remap) */}
      <div style={{ display: 'flex', gap: '4px', alignItems: 'center', marginBottom: '4px' }}>
        <button
          type="button"
          className={`pf-mini-btn ${livePaletteRemap ? 'pf-mini-btn--active' : ''}`}
          style={{ flex: 1, fontSize: '10px', justifyContent: 'center' }}
          onClick={toggleLivePaletteRemap}
          data-testid="toggle-live-palette-btn"
          title={tr('Paleta Viva: ao editar a cor selecionada abaixo, todos os pixels dessa cor na animação inteira atualizam ao vivo!', 'Live Palette: editing the selected swatch updates every matching pixel across the entire animation live!')}
        >
          <span>{livePaletteRemap ? tr('Paleta Viva: ATIVA', 'Live Palette: ON') : tr('Paleta Viva', 'Live Palette')}</span>
        </button>
        {livePaletteRemap && activePalette && activePalette.colors[liveRemapIndex] && (
          <input
            type="color"
            aria-label={tr('Editar cor da paleta ao vivo', 'Edit palette color live')}
            data-testid="live-palette-color-input"
            value={rgbaToHex(activePalette.colors[liveRemapIndex]!)}
            onChange={(e) => {
              const next = hexToRgba(e.target.value, 255);
              if (next) remapPaletteColorLive(liveRemapIndex, next);
            }}
            style={{ width: 28, height: 22, padding: 0, border: '1px solid var(--pf-border-strong)', borderRadius: 4, cursor: 'pointer' }}
            title={tr('Escolha a nova cor para remapear ao vivo em toda a animação', 'Choose the new color to live-remap across the entire animation')}
          />
        )}
      </div>

      {/* Gerador Automático de Rampas (Hue-Shifting) + Skins / Ajuste HSL */}
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="pf-mini-btn"
          style={{ flex: 1 }}
          onClick={() => generateColorRampToPalette(5)}
          data-testid="generate-ramp-5-btn"
          title={tr('Gera uma rampa Hue-Shifting de 5 tons a partir da Cor Primária', 'Generate a 5-step hue-shifted ramp from Primary Color')}
        >
          <Plus size={11} />
          <span>{tr('Rampa 5', 'Ramp 5')}</span>
        </button>
        <button
          type="button"
          className="pf-mini-btn"
          style={{ flex: 1 }}
          onClick={() => generateColorRampToPalette(7)}
          data-testid="generate-ramp-7-btn"
          title={tr('Gera uma rampa Hue-Shifting de 7 tons a partir da Cor Primária', 'Generate a 7-step hue-shifted ramp from Primary Color')}
        >
          <Plus size={11} />
          <span>{tr('Rampa 7', 'Ramp 7')}</span>
        </button>
        <button
          type="button"
          className={`pf-mini-btn ${showHslCard ? 'pf-mini-btn--active' : ''}`}
          style={{ flex: 1 }}
          onClick={() => setShowHslCard((v) => !v)}
          data-testid="toggle-hsl-skins-btn"
          title={tr('Recolorir camada/animação (Cores HSL — Matiz/Sat/Luz)', 'Recolor layer/animation (HSL Skins — Hue/Sat/Light)')}
        >
          <Sliders size={11} />
          <span>{tr('Cores HSL', 'HSL Skins')}</span>
        </button>
      </div>

      {showHslCard && (
        <div
          className="pf-assistant-card"
          style={{ padding: '6px 8px', gap: '5px' }}
          data-testid="hsl-skins-card"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px' }}>
            <strong>{tr('Ajuste de Cores (HSL)', 'HSL Color Shift')}</strong>
            <select
              className="pf-select"
              value={hslScope}
              onChange={(e) => setHslScope(e.target.value as 'cel' | 'frame' | 'document')}
              style={{ fontSize: '9.5px', padding: '1px 4px' }}
              aria-label={tr('Escopo do ajuste HSL', 'HSL adjustment scope')}
            >
              <option value="cel">{tr('Camada', 'Layer')}</option>
              <option value="frame">{tr('Quadro', 'Frame')}</option>
              <option value="document">{tr('Animação', 'Animation')}</option>
            </select>
          </div>
          <label style={{ fontSize: '9.5px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span>{tr('Matiz', 'Hue')}: {hueShift}°</span>
            <input
              type="range"
              min={-180}
              max={180}
              step={5}
              value={hueShift}
              onChange={(e) => setHueShift(Number(e.target.value))}
              className="pf-slider"
              data-testid="hsl-hue-slider"
            />
          </label>
          <label style={{ fontSize: '9.5px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span>{tr('Saturação', 'Saturation')}: {satDelta}%</span>
            <input
              type="range"
              min={-100}
              max={100}
              step={5}
              value={satDelta}
              onChange={(e) => setSatDelta(Number(e.target.value))}
              className="pf-slider"
            />
          </label>
          <label style={{ fontSize: '9.5px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span>{tr('Brilho', 'Lightness')}: {lightDelta}%</span>
            <input
              type="range"
              min={-100}
              max={100}
              step={5}
              value={lightDelta}
              onChange={(e) => setLightDelta(Number(e.target.value))}
              className="pf-slider"
            />
          </label>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              type="button"
              className="pf-btn pf-btn--primary"
              style={{ flex: 1, padding: '3px 6px', fontSize: '10px' }}
              onClick={() => {
                adjustHslColors({
                  hueShiftDeg: hueShift,
                  satDelta,
                  lightDelta,
                  scope: hslScope,
                });
                setHueShift(0);
                setSatDelta(0);
                setLightDelta(0);
              }}
              data-testid="apply-hsl-skins-btn"
            >
              {tr('Aplicar Cores', 'Apply Shift')}
            </button>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => {
                setHueShift(0);
                setSatDelta(0);
                setLightDelta(0);
              }}
            >
              {tr('Zerar', 'Reset')}
            </button>
          </div>
        </div>
      )}

      {/* Misturador de Cores (25% / 50% / 75%) + Gerador de Harmonia + Inspetor de Cores Usadas (v3.6.0) */}
      <div
        className="pf-assistant-card"
        style={{ padding: '6px', gap: '5px' }}
        data-testid="v36-color-tools-card"
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--pf-text-secondary)' }}>
            {tr('Misturador (A ↔ B)', 'Color Mixer (A ↔ B)')}
          </span>
          <div style={{ display: 'inline-flex', gap: '4px' }}>
            {mixerSwatches.map((m) => (
              <button
                key={m.ratio}
                type="button"
                onClick={() => setPrimaryColor(m.color)}
                data-testid={`color-mixer-${Math.round(m.ratio * 100)}`}
                title={`${Math.round(m.ratio * 100)}% → ${rgbaToHex(m.color)}`}
                style={{
                  width: '22px',
                  height: '16px',
                  borderRadius: '4px',
                  border: '1px solid var(--pf-border-strong)',
                  background: rgbaToCss(m.color),
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', alignItems: 'center' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--pf-text-secondary)' }}>
            {tr('Harmonia:', 'Harmony:')}
          </span>
          {(
            [
              { id: 'complementary', pt: 'Compl.', en: 'Compl.' },
              { id: 'analogous', pt: 'Anál.', en: 'Anal.' },
              { id: 'triadic', pt: 'Tríade', en: 'Triad' },
              { id: 'pastel', pt: 'Pastel', en: 'Pastel' },
              { id: 'retro', pt: 'Retrô', en: 'Retro' },
            ] as { id: ColorHarmonyMode; pt: string; en: string }[]
          ).map((hm) => (
            <button
              key={hm.id}
              type="button"
              className="pf-mini-btn"
              data-testid={`harmony-btn-${hm.id}`}
              onClick={() => generateHarmonyPalettePreset(hm.id)}
              style={{ fontSize: '9.5px', padding: '1px 5px' }}
            >
              {tr(hm.pt, hm.en)}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`pf-mini-btn ${showUsedInspector ? 'pf-mini-btn--active' : ''}`}
          onClick={() => setShowUsedInspector((v) => !v)}
          data-testid="toggle-used-colors-inspector-btn"
          style={{ width: '100%', justifyContent: 'center', fontSize: '10px' }}
        >
          {showUsedInspector
            ? tr('Ocultar Inspetor de Cores Usadas', 'Hide Used Colors Inspector')
            : tr('Inspetor de Cores Usadas no Canvas', 'Used Canvas Colors Inspector')}
        </button>

        {showUsedInspector && (
          <div
            data-testid="used-colors-inspector-list"
            style={{ display: 'flex', flexDirection: 'column', gap: '3px', maxHeight: '140px', overflowY: 'auto' }}
          >
            {usedColors.length === 0 ? (
              <span style={{ fontSize: '10px', color: 'var(--pf-text-muted)' }}>
                {tr('Canvas transparente (nenhuma cor usada).', 'Transparent canvas (no colors used).')}
              </span>
            ) : (
              usedColors.map((entry) => (
                <div
                  key={entry.hex}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '10px',
                    padding: '2px 4px',
                    borderRadius: '4px',
                    background: 'var(--pf-bg-elevated)',
                  }}
                >
                  <span
                    style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '3px',
                      background: entry.hex,
                      border: '1px solid var(--pf-border-strong)',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontFamily: 'monospace', flex: 1 }}>
                    {entry.hex} ({entry.percent}%)
                  </span>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={() => setPrimaryColor(entry.rgba)}
                    style={{ fontSize: '9px', padding: '1px 4px' }}
                  >
                    {tr('Usar', 'Pick')}
                  </button>
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onClick={() => mergeUsedColorWithNearest(entry.rgba)}
                    title={tr('Mesclar esta cor com a cor mais parecida do desenho', 'Merge into nearest used color')}
                    style={{ fontSize: '9px', padding: '1px 4px' }}
                  >
                    {tr('Mesclar', 'Merge')}
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Operações de Paleta */}
      <div className="pf-palette-actions-grid">
        <button
          type="button"
          className="pf-mini-btn"
          onClick={() => quantizeActiveCelColors(8)}
          title={tr('Reduzir cores da camada ativa para até 8 cores', 'Reduce active layer colors to at most 8')}
          aria-label={tr('Reduzir Cores', 'Reduce Colors')}
        >
          <Sliders size={12} />
          <span>{tr('Reduzir (8)', 'Reduce (8)')}</span>
        </button>

        <button
          type="button"
          className="pf-mini-btn"
          onClick={handleExportGpl}
          title={tr('Exportar paleta ativa em formato .gpl', 'Export active palette as .gpl')}
          aria-label={tr('Exportar Paleta GPL', 'Export GPL Palette')}
        >
          <Download size={12} />
          <span>{tr('Exportar .GPL', 'Export .GPL')}</span>
        </button>

        <label
          className="pf-mini-btn"
          style={{ cursor: 'pointer' }}
          title={tr('Importar paleta (.gpl, .pal, .hex)', 'Import palette (.gpl, .pal, .hex)')}
        >
          <Upload size={12} />
          <span>{tr('Importar', 'Import')}</span>
          <input
            type="file"
            accept=".gpl,.pal,.hex,text/plain"
            onChange={handleImportPaletteFile}
            style={{ display: 'none' }}
            aria-label={tr('Importar arquivo de paleta', 'Import palette file')}
          />
        </label>
      </div>

      {exportedText && (
        <textarea
          readOnly
          className="pf-input"
          rows={3}
          value={exportedText}
          aria-label={tr('Conteúdo exportado da paleta', 'Exported palette content')}
          style={{ fontFamily: 'Consolas, monospace', fontSize: '10px', resize: 'none' }}
        />
      )}

      <div className="pf-color-readout">
        <span>
          {tr('Primária', 'Primary')}: <strong>{rgbaToHex(primaryColor)}</strong>
        </span>
        <span>
          {tr('Secundária', 'Secondary')}: <strong>{rgbaToHex(secondaryColor)}</strong>
        </span>
      </div>

      {similarPairs.length > 0 && (
        <div
          style={{ fontSize: '10px', color: 'var(--pf-accent)' }}
          data-testid="similar-colors-warning"
        >
          {tr(
            `Dica: ${similarPairs.length} par(es) de cores muito semelhantes na paleta.`,
            `Tip: ${similarPairs.length} pair(s) of very similar colors in palette.`
          )}
        </div>
      )}
    </div>
  );
};
