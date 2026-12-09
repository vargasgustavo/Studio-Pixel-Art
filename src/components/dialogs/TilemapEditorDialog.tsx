import React, { useMemo, useState } from 'react';
import { Check, Eraser, Grid, Trash2, X } from 'lucide-react';
import { compositeFrameLayers } from '../../core/document/spriteDocument';
import { createPixelBuffer, type PixelBuffer } from '../../core/raster/pixelBuffer';
import { renderTilemapGridToBuffer } from '../../core/raster/proTools';
import { applyAutoTiling9Slice } from '../../core/raster/studioV35Engines';
import { encodePng } from '../../core/io/pngCodec';
import { useI18n } from '../../hooks/useI18n';
import { getCurrentDocument, useEditorStore } from '../../store/editorStore';

function bufferToDataUrl(buf: PixelBuffer): string {
  try {
    const png = encodePng(buf, 1);
    let bin = '';
    for (let i = 0; i < png.length; i++) {
      bin += String.fromCharCode(png[i]!);
    }
    return `data:image/png;base64,${btoa(bin)}`;
  } catch {
    return '';
  }
}

export const TilemapEditorDialog: React.FC = () => {
  const { tr } = useI18n();
  const isOpen = useEditorStore((s) => s.isTilemapEditorOpen);
  const setTilemapEditorOpen = useEditorStore((s) => s.setTilemapEditorOpen);
  const applyTilemapMapAsProject = useEditorStore((s) => s.applyTilemapMapAsProject);
  const projectName = useEditorStore((s) => s.projectName);
  const canvasRevision = useEditorStore((s) => s.canvasRevision);

  const [mapCols, setMapCols] = useState(6);
  const [mapRows, setMapRows] = useState(4);
  const [selectedTileIdx, setSelectedTileIdx] = useState(0);
  const [eraseMode, setEraseMode] = useState(false);
  const [autoTile9Slice, setAutoTile9Slice] = useState(false);
  const [gridCells, setGridCells] = useState<number[]>(() => new Array(24).fill(-1));

  const tiles = useMemo(() => {
    if (!isOpen) return [];
    void canvasRevision;
    const doc = getCurrentDocument();
    return doc.frames.map((frame, idx) => {
      const buf = createPixelBuffer(doc.width, doc.height);
      compositeFrameLayers(doc, frame.id, buf);
      return {
        index: idx,
        label: `Tile #${idx + 1}`,
        buffer: buf,
        previewUrl: bufferToDataUrl(buf),
      };
    });
  }, [isOpen, canvasRevision]);

  if (!isOpen) return null;

  const ensureGridSize = (cols: number, rows: number) => {
    setMapCols(cols);
    setMapRows(rows);
    setGridCells((prev) => {
      const next = new Array(cols * rows).fill(-1);
      for (let i = 0; i < Math.min(prev.length, next.length); i++) {
        next[i] = prev[i]!;
      }
      return next;
    });
  };

  const paintCell = (cellIdx: number, erase = false) => {
    setGridCells((prev) => {
      const next = [...prev];
      while (next.length < mapCols * mapRows) next.push(-1);
      next[cellIdx] = erase || eraseMode ? -1 : selectedTileIdx;
      return autoTile9Slice
        ? applyAutoTiling9Slice(next, mapCols, mapRows, Math.max(1, tiles.length))
        : next;
    });
  };

  const handleApplyMap = () => {
    const buffers = tiles.map((t) => t.buffer);
    if (buffers.length === 0) return;
    const rendered = renderTilemapGridToBuffer(buffers, gridCells, mapCols, mapRows);
    applyTilemapMapAsProject(rendered, `${projectName}_Mapa_${mapCols}x${mapRows}`);
  };

  return (
    <div
      className="pf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={tr('Editor de Mapa de Blocos', 'Tilemap Painter Editor')}
      data-testid="tilemap-editor-dialog"
    >
      <div className="pf-modal" style={{ width: '640px' }}>
        <div className="pf-modal__header">
          <div className="pf-modal__title-wrap">
            <Grid size={16} />
            <h2 className="pf-modal__title">{tr('Editor de Mapa de Blocos (Mosaico)', 'Tilemap Painter Editor')}</h2>
          </div>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => setTilemapEditorOpen(false)}
            aria-label={tr('Fechar Editor de Mapa de Tiles', 'Close Tilemap Editor')}
          >
            <X size={15} />
          </button>
        </div>

        <div className="pf-modal__body">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', fontSize: '11px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span>{tr('Colunas:', 'Columns:')}</span>
              <input
                type="number"
                min={2}
                max={16}
                className="pf-input"
                style={{ width: '54px' }}
                value={mapCols}
                onChange={(e) => ensureGridSize(Math.max(2, Math.min(16, Number(e.target.value))), mapRows)}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span>{tr('Linhas:', 'Rows:')}</span>
              <input
                type="number"
                min={2}
                max={16}
                className="pf-input"
                style={{ width: '54px' }}
                value={mapRows}
                onChange={(e) => ensureGridSize(mapCols, Math.max(2, Math.min(16, Number(e.target.value))))}
              />
            </label>
            <button
              type="button"
              className={`pf-mini-btn ${eraseMode ? 'pf-mini-btn--active' : ''}`}
              onClick={() => setEraseMode((v) => !v)}
            >
              <Eraser size={12} />
              <span>{eraseMode ? tr('Apagar: ATIVO', 'Erase: ON') : tr('Apagar', 'Erase')}</span>
            </button>
            <button
              type="button"
              className={`pf-mini-btn ${autoTile9Slice ? 'pf-mini-btn--active' : ''}`}
              onClick={() => {
                setAutoTile9Slice((prev) => {
                  const nextVal = !prev;
                  if (nextVal) {
                    setGridCells((cells) =>
                      applyAutoTiling9Slice(cells, mapCols, mapRows, Math.max(1, tiles.length))
                    );
                  }
                  return nextVal;
                });
              }}
              data-testid="toggle-autotile-9slice-btn"
              title={tr(
                'Auto-Tiling 9-Slice (Wang 4-bit): conecta cantos e bordas automaticamente usando até 9 quadros',
                'Auto-Tiling 9-Slice (4-bit Wang): auto-connects corners & edges using up to 9 frames'
              )}
            >
              <span>{autoTile9Slice ? tr('Auto-Tile 9-Slice: ON', 'Auto-Tile 9-Slice: ON') : tr('Auto-Tile 9-Slice', 'Auto-Tile 9-Slice')}</span>
            </button>
            <button
              type="button"
              className="pf-mini-btn pf-mini-btn--danger"
              onClick={() => setGridCells(new Array(mapCols * mapRows).fill(-1))}
            >
              <Trash2 size={12} />
              <span>{tr('Limpar Mapa', 'Clear Map')}</span>
            </button>
          </div>

          <div className="pf-assistant-card">
            <div className="pf-assistant-card__title">
              <span>{tr(`Paleta de Blocos (Quadros do Projeto — ${tiles.length})`, `Tile Palette (Project Frames — ${tiles.length})`)}</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {tiles.map((t) => (
                <button
                  key={t.index}
                  type="button"
                  className={`pf-mini-btn ${!eraseMode && selectedTileIdx === t.index ? 'pf-mini-btn--active' : ''}`}
                  onClick={() => {
                    setEraseMode(false);
                    setSelectedTileIdx(t.index);
                  }}
                  style={{ padding: '4px', flexDirection: 'column', gap: '3px' }}
                >
                  {t.previewUrl && (
                    <img
                      src={t.previewUrl}
                      alt={t.label}
                      style={{ width: '32px', height: '32px', imageRendering: 'pixelated' }}
                    />
                  )}
                  <span style={{ fontSize: '9px' }}>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${mapCols}, minmax(0, 1fr))`,
              gap: '2px',
              padding: '8px',
              backgroundColor: 'var(--pf-bg-viewport)',
              borderRadius: '8px',
              border: '1px solid var(--pf-border-strong)',
              maxHeight: '280px',
              overflow: 'auto',
            }}
          >
            {Array.from({ length: mapCols * mapRows }).map((_, cellIdx) => {
              const tIdx = gridCells[cellIdx] ?? -1;
              const tile = tIdx >= 0 ? tiles[tIdx] : null;
              return (
                <button
                  key={cellIdx}
                  type="button"
                  data-testid={`tilemap-cell-${cellIdx}`}
                  onClick={() => paintCell(cellIdx)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    paintCell(cellIdx, true);
                  }}
                  style={{
                    aspectRatio: '1 / 1',
                    minHeight: '34px',
                    padding: 0,
                    backgroundColor: 'var(--pf-bg-panel)',
                    border: '1px solid var(--pf-border)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {tile?.previewUrl ? (
                    <img
                      src={tile.previewUrl}
                      alt={tile.label}
                      style={{ width: '100%', height: '100%', imageRendering: 'pixelated' }}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="pf-modal__footer">
            <button
              type="button"
              className="pf-btn pf-btn--ghost"
              onClick={() => setTilemapEditorOpen(false)}
            >
              {tr('Cancelar', 'Cancel')}
            </button>
            <button
              type="button"
              className="pf-btn pf-btn--primary"
              onClick={handleApplyMap}
              data-testid="apply-tilemap-map-btn"
            >
              <Check size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              {tr('Criar Projeto a partir do Mapa', 'Create Project from Map')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
