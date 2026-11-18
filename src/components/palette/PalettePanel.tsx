import React, { useMemo, useState } from 'react';
import { Download, Plus, Replace, Sliders, Upload } from 'lucide-react';
import {
  hexToRgba,
  rgbaEquals,
  rgbaToCss,
  rgbaToHex,
} from '../../core/palettes/defaultPalettes';
import { detectSimilarColorsInPalette } from '../../core/palettes/paletteFormats';
import { useEditorStore } from '../../store/editorStore';

export const PalettePanel: React.FC = () => {
  const palettes = useEditorStore((s) => s.palettes);
  const activePaletteId = useEditorStore((s) => s.activePaletteId);
  const primaryColor = useEditorStore((s) => s.primaryColor);
  const secondaryColor = useEditorStore((s) => s.secondaryColor);

  const setActivePalette = useEditorStore((s) => s.setActivePalette);
  const setPrimaryColor = useEditorStore((s) => s.setPrimaryColor);
  const setSecondaryColor = useEditorStore((s) => s.setSecondaryColor);
  const addColorToActivePalette = useEditorStore((s) => s.addColorToActivePalette);
  const replaceColorGlobal = useEditorStore((s) => s.replaceColorGlobal);
  const quantizeActiveCelColors = useEditorStore((s) => s.quantizeActiveCelColors);
  const importPaletteFromText = useEditorStore((s) => s.importPaletteFromText);
  const exportActivePaletteToText = useEditorStore((s) => s.exportActivePaletteToText);

  const [customHex, setCustomHex] = useState('#F59E0B');
  const [exportedText, setExportedText] = useState<string | null>(null);

  const activePalette = palettes.find((p) => p.id === activePaletteId) ?? palettes[0];

  const similarPairs = useMemo(() => {
    if (!activePalette) return [];
    return detectSimilarColorsInPalette(activePalette.colors, 28);
  }, [activePalette]);

  const handleAddCustomHex = (e: React.FormEvent) => {
    e.preventDefault();
    const rgba = hexToRgba(customHex, 255);
    if (!rgba) return;
    setPrimaryColor(rgba);
    addColorToActivePalette(rgba);
  };

  const handleImportPaletteFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    importPaletteFromText(text, file.name.replace(/\.(gpl|pal|hex)$/i, ''));
  };

  const handleExportGpl = () => {
    const text = exportActivePaletteToText('gpl');
    setExportedText(text);
  };

  return (
    <div className="pf-panel" aria-label="Painel de Paletas e Cores">
      <div className="pf-panel__header">
        <span className="pf-panel__title">Paleta de Cores</span>
        <select
          className="pf-select"
          aria-label="Selecionar paleta predefinida"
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
      </div>

      {activePalette && (
        <div
          className="pf-swatch-grid"
          role="listbox"
          aria-label={`Cores da paleta ${activePalette.name}`}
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
                onClick={() => setPrimaryColor(color)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setSecondaryColor(color);
                }}
                title={`${hex} — Clique Esq: Primária | Clique Dir: Secundária`}
                aria-label={`Cor ${hex}`}
              />
            );
          })}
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

      {/* Operações Avançadas de Cor e Paleta (Fase 6: RF-057, RF-059, RF-060, RF-061) */}
      <div className="pf-palette-actions-grid">
        <button
          type="button"
          className="pf-mini-btn"
          onClick={() => replaceColorGlobal(primaryColor, secondaryColor, 'document')}
          title="Substituir Cor Primária pela Secundária em todo o documento (RF-059)"
          aria-label="Substituir Cor Global"
        >
          <Replace size={12} />
          <span>Trocar Cor</span>
        </button>

        <button
          type="button"
          className="pf-mini-btn"
          onClick={() => quantizeActiveCelColors(8)}
          title="Reduzir cores do Cel ativo para até 8 cores (RF-061)"
          aria-label="Reduzir Cores"
        >
          <Sliders size={12} />
          <span>Reduzir (8)</span>
        </button>

        <button
          type="button"
          className="pf-mini-btn"
          onClick={handleExportGpl}
          title="Exportar paleta ativa em formato GIMP .gpl (RF-057)"
          aria-label="Exportar Paleta GPL"
        >
          <Download size={12} />
          <span>Exportar .GPL</span>
        </button>

        <label
          className="pf-mini-btn"
          style={{ cursor: 'pointer' }}
          title="Importar paleta (.gpl, .pal, .hex) — RF-057"
        >
          <Upload size={12} />
          <span>Importar</span>
          <input
            type="file"
            accept=".gpl,.pal,.hex,text/plain"
            onChange={handleImportPaletteFile}
            style={{ display: 'none' }}
            aria-label="Importar arquivo de paleta"
          />
        </label>
      </div>

      {exportedText && (
        <textarea
          readOnly
          className="pf-input"
          rows={3}
          value={exportedText}
          aria-label="Conteúdo exportado da paleta"
          style={{ fontFamily: 'Consolas, monospace', fontSize: '10px', resize: 'none' }}
        />
      )}

      <div className="pf-color-readout">
        <span>
          Primária: <strong>{rgbaToHex(primaryColor)}</strong>
        </span>
        <span>
          Secundária: <strong>{rgbaToHex(secondaryColor)}</strong>
        </span>
      </div>

      {similarPairs.length > 0 && (
        <div
          style={{ fontSize: '10px', color: 'var(--pf-accent)' }}
          data-testid="similar-colors-warning"
        >
          Análise RF-060: {similarPairs.length} par(es) de cores muito semelhantes detectado(s).
        </div>
      )}
    </div>
  );
};
