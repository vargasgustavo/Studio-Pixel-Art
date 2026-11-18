import React, { useState } from 'react';
import { AlertTriangle, FilePlus2, Star, X } from 'lucide-react';
import { PROJECT_TEMPLATE_LIBRARY } from '../../core/assets/assetLibrary';
import { CANVAS_PRESETS } from '../../core/types';
import { useEditorStore } from '../../store/editorStore';

export const NewProjectDialog: React.FC = () => {
  const isOpen = useEditorStore((s) => s.isNewProjectDialogOpen);
  const isDirty = useEditorStore((s) => s.isDirty);
  const palettes = useEditorStore((s) => s.palettes);
  const activePaletteId = useEditorStore((s) => s.activePaletteId);
  const favoriteTemplateIds = useEditorStore((s) => s.favoriteTemplateIds);

  const setNewProjectDialogOpen = useEditorStore((s) => s.setNewProjectDialogOpen);
  const createNewProject = useEditorStore((s) => s.createNewProject);
  const createProjectFromTemplate = useEditorStore((s) => s.createProjectFromTemplate);
  const toggleFavoriteTemplate = useEditorStore((s) => s.toggleFavoriteTemplate);

  const [name, setName] = useState('Novo_Sprite_01');
  const [width, setWidth] = useState(32);
  const [height, setHeight] = useState(32);
  const [paletteId, setPaletteId] = useState(activePaletteId);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const result = await createNewProject({
      name,
      width,
      height,
      paletteId,
    });
    if (!result.ok) {
      setErrorMsg(result.error ?? 'Falha ao validar os parâmetros do projeto.');
    }
  };

  return (
    <div
      className="pf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pf-new-project-title"
    >
      <div className="pf-modal" style={{ width: '520px' }}>
        <div className="pf-modal__header">
          <div className="pf-modal__title-wrap">
            <FilePlus2 size={16} />
            <h2 id="pf-new-project-title" className="pf-modal__title">
              Novo Projeto de Pixel Art
            </h2>
          </div>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => setNewProjectDialogOpen(false)}
            aria-label="Fechar diálogo"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="pf-modal__body">
          {isDirty && (
            <div className="pf-alert pf-alert--error" role="alert" data-testid="unsaved-warning">
              <AlertTriangle size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
              <span>
                O documento atual possui alterações não salvas. Criar um novo projeto descartará as
                alterações não salvas.
              </span>
            </div>
          )}

          {/* Biblioteca de Templates com Favoritos (Fase 10: RF-010) */}
          <div className="pf-form-group">
            <span className="pf-form-label">Biblioteca de Templates Rápidos (RF-010)</span>
            <div className="pf-preset-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              {PROJECT_TEMPLATE_LIBRARY.map((tpl) => {
                const isFav = favoriteTemplateIds.includes(tpl.id);
                return (
                  <div
                    key={tpl.id}
                    className="pf-preset-card"
                    style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{tpl.name}</strong>
                      <button
                        type="button"
                        className="pf-layer-toggle"
                        onClick={() => toggleFavoriteTemplate(tpl.id)}
                        aria-label={`Favoritar template ${tpl.name}`}
                        title={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                        style={{ color: isFav ? 'var(--pf-accent)' : 'var(--pf-text-muted)' }}
                      >
                        <Star size={12} />
                      </button>
                    </div>
                    <span>{tpl.description}</span>
                    <button
                      type="button"
                      className="pf-mini-btn"
                      onClick={() => createProjectFromTemplate(tpl.id, name)}
                      aria-label={`Usar template ${tpl.name}`}
                    >
                      Usar Template ({tpl.layers.length}{' '}
                      {tpl.layers.length === 1 ? 'camada' : 'camadas'})
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pf-form-group">
            <label htmlFor="pf-proj-name">Nome do Projeto</label>
            <input
              id="pf-proj-name"
              type="text"
              className="pf-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="pf-form-group">
            <span className="pf-form-label">Presets de Resolução (RNF-003)</span>
            <div className="pf-preset-grid">
              {CANVAS_PRESETS.map((preset) => {
                const selected = width === preset.width && height === preset.height;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`pf-preset-card ${selected ? 'pf-preset-card--active' : ''}`}
                    onClick={() => {
                      setWidth(preset.width);
                      setHeight(preset.height);
                    }}
                  >
                    <strong>{preset.label}</strong>
                    <span>{preset.category}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pf-form-row">
            <div className="pf-form-group">
              <label htmlFor="pf-proj-width">Largura (px)</label>
              <input
                id="pf-proj-width"
                type="number"
                min={1}
                max={2048}
                className="pf-input"
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                required
              />
            </div>

            <div className="pf-form-group">
              <label htmlFor="pf-proj-height">Altura (px)</label>
              <input
                id="pf-proj-height"
                type="number"
                min={1}
                max={2048}
                className="pf-input"
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                required
              />
            </div>
          </div>

          <div className="pf-form-group">
            <label htmlFor="pf-proj-palette">Paleta Inicial</label>
            <select
              id="pf-proj-palette"
              className="pf-select"
              value={paletteId}
              onChange={(e) => setPaletteId(e.target.value)}
            >
              {palettes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.colors.length} cores)
                </option>
              ))}
            </select>
          </div>

          {errorMsg && (
            <div className="pf-alert pf-alert--error" role="alert">
              {errorMsg}
            </div>
          )}

          <div className="pf-modal__footer">
            <button
              type="button"
              className="pf-btn pf-btn--ghost"
              onClick={() => setNewProjectDialogOpen(false)}
            >
              Cancelar
            </button>
            <button type="submit" className="pf-btn pf-btn--primary">
              Criar Projeto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
