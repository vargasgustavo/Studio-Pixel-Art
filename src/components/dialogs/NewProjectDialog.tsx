import React, { useEffect, useState } from 'react';
import { AlertTriangle, FilePlus2, Sparkles, X } from 'lucide-react';
import { PROJECT_STARTER_TEMPLATES } from '../../core/raster/studioV35Engines';
import { CANVAS_PRESETS } from '../../core/types';
import { useI18n } from '../../hooks/useI18n';
import { useEditorStore } from '../../store/editorStore';

export const NewProjectDialog: React.FC = () => {
  const { tr } = useI18n();
  const isOpen = useEditorStore((s) => s.isNewProjectDialogOpen);
  const isDirty = useEditorStore((s) => s.isDirty);
  const palettes = useEditorStore((s) => s.palettes);
  const activePaletteId = useEditorStore((s) => s.activePaletteId);

  const setNewProjectDialogOpen = useEditorStore((s) => s.setNewProjectDialogOpen);
  const createNewProject = useEditorStore((s) => s.createNewProject);
  const createProjectFromStarterTemplate = useEditorStore((s) => s.createProjectFromStarterTemplate);

  const [name, setName] = useState('Novo_Projeto_01');
  const [width, setWidth] = useState(32);
  const [height, setHeight] = useState(32);
  const [paletteId, setPaletteId] = useState(activePaletteId);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPaletteId(activePaletteId);
      setErrorMsg(null);
    }
  }, [isOpen, activePaletteId]);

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
      <div className="pf-modal" style={{ width: '540px' }}>
        <div className="pf-modal__header">
          <div className="pf-modal__title-wrap">
            <FilePlus2 size={16} />
            <h2 id="pf-new-project-title" className="pf-modal__title">
              {tr('Novo Projeto de Pixel Art (Em Branco)', 'New Pixel Art Project (Blank)')}
            </h2>
          </div>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => setNewProjectDialogOpen(false)}
            aria-label={tr('Fechar diálogo', 'Close dialog')}
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="pf-modal__body">
          {isDirty && (
            <div className="pf-alert pf-alert--error" role="alert" data-testid="unsaved-warning">
              <AlertTriangle size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
              <span>
                {tr(
                  'O documento atual possui alterações não salvas. Criar um novo projeto descartará as alterações não salvas.',
                  'The current document has unsaved changes. Creating a new project will discard them.'
                )}
              </span>
            </div>
          )}

          <div className="pf-form-group">
            <span className="pf-form-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Sparkles size={13} />
              <span>{tr('Templates Prontos de Início Rápido (1 Clique)', 'Quick-Start Templates (1 Click)')}</span>
            </span>
            <div className="pf-preset-grid" data-testid="starter-templates-grid">
              {PROJECT_STARTER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className="pf-preset-card"
                  data-testid={`starter-template-${tpl.id}`}
                  onClick={() => {
                    void createProjectFromStarterTemplate(tpl.id);
                  }}
                >
                  <strong>{tr(tpl.namePt, tpl.nameEn)}</strong>
                  <span>{tr(tpl.descPt, tpl.descEn)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pf-form-group">
            <label htmlFor="pf-proj-name">{tr('Nome do Projeto', 'Project Name')}</label>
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
            <span className="pf-form-label">{tr('Tamanho da Grade (Modelos Rápidos)', 'Grid Size (Quick Presets)')}</span>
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
              <label htmlFor="pf-proj-width">{tr('Largura (células)', 'Width (pixels)')}</label>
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
              <label htmlFor="pf-proj-height">{tr('Altura (células)', 'Height (pixels)')}</label>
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
            <label htmlFor="pf-proj-palette">{tr('Paleta de Cores Inicial', 'Initial Color Palette')}</label>
            <select
              id="pf-proj-palette"
              className="pf-select"
              value={paletteId}
              onChange={(e) => setPaletteId(e.target.value)}
            >
              {palettes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.colors.length} {tr('cores', 'colors')})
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
              {tr('Cancelar', 'Cancel')}
            </button>
            <button type="submit" className="pf-btn pf-btn--primary">
              {tr('Criar Projeto', 'Create Project')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
