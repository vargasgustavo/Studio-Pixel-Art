import React from 'react';
import {
  FilePlus2,
  Film,
  FolderOpen,
  Grid,
  Layers,
  Moon,
  Paintbrush,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
} from 'lucide-react';
import { getAppConfig } from '../../config/appConfig';
import type { WorkspaceMode } from '../../core/types';
import { useEditorStore } from '../../store/editorStore';

const WORKSPACE_MODES: {
  id: WorkspaceMode;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
}[] = [
  { id: 'draw', label: 'Draw', shortcut: '1', icon: <Paintbrush size={14} /> },
  { id: 'animate', label: 'Animate', shortcut: '2', icon: <Film size={14} /> },
  { id: 'assist', label: 'Assist', shortcut: '3', icon: <Sparkles size={14} /> },
];

export interface TopMenuBarProps {
  onReplayBoot?: () => void;
}

export const TopMenuBar: React.FC<TopMenuBarProps> = ({ onReplayBoot }) => {
  const appConfig = getAppConfig();
  const projectName = useEditorStore((s) => s.projectName);
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const isDirty = useEditorStore((s) => s.isDirty);
  const historyStats = useEditorStore((s) => s.historyStats);
  const workspaceMode = useEditorStore((s) => s.workspaceMode);
  const theme = useEditorStore((s) => s.theme);
  const showGrid = useEditorStore((s) => s.showGrid);
  const showOnionSkin = useEditorStore((s) => s.showOnionSkin);

  const setWorkspaceMode = useEditorStore((s) => s.setWorkspaceMode);
  const toggleTheme = useEditorStore((s) => s.toggleTheme);
  const toggleGrid = useEditorStore((s) => s.toggleGrid);
  const toggleOnionSkin = useEditorStore((s) => s.toggleOnionSkin);
  const resetViewport = useEditorStore((s) => s.resetViewport);
  const clearActiveCanvas = useEditorStore((s) => s.clearActiveCanvas);
  const saveProject = useEditorStore((s) => s.saveProject);
  const setNewProjectDialogOpen = useEditorStore((s) => s.setNewProjectDialogOpen);
  const setPersistenceModalOpen = useEditorStore((s) => s.setPersistenceModalOpen);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  return (
    <header className="pf-topbar" role="banner" aria-label="Barra superior do editor">
      <div className="pf-topbar__brand-group">
        <div
          className="pf-brand-badge"
          title={`${appConfig.appName} v${appConfig.version} — Clique para rever a animação da logo em pixels`}
          onClick={onReplayBoot}
          style={{ cursor: onReplayBoot ? 'pointer' : 'default' }}
          data-testid="brand-replay-boot-btn"
        >
          <span className="pf-brand-badge__gem" aria-hidden="true" />
          <span className="pf-brand-badge__title">{appConfig.appName}</span>
        </div>

        <nav className="pf-menubar" aria-label="Ações principais do projeto">
          <button
            type="button"
            className="pf-menu-btn"
            onClick={() => setNewProjectDialogOpen(true)}
            title="Criar novo projeto (Ctrl+N)"
          >
            <FilePlus2 size={14} />
            <span>Novo</span>
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={() => setPersistenceModalOpen(true)}
            title="Abrir / Salvar Como / Importar e Exportar PNG (Ctrl+O)"
          >
            <FolderOpen size={14} />
            <span>Arquivos & PNG</span>
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={() => {
              void saveProject();
            }}
            title="Salvar projeto no formato nativo .pxforge (Ctrl+S)"
          >
            <Save size={14} />
            <span>Salvar</span>
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={undo}
            disabled={!historyStats.canUndo}
            aria-label="Desfazer"
            title={
              historyStats.canUndo
                ? `Desfazer: ${historyStats.lastUndoLabel ?? ''} (Ctrl+Z)`
                : 'Nada para desfazer (Ctrl+Z)'
            }
          >
            <Undo2 size={14} />
            <span>Undo ({historyStats.undoCount})</span>
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={redo}
            disabled={!historyStats.canRedo}
            aria-label="Refazer"
            title={
              historyStats.canRedo
                ? `Refazer: ${historyStats.lastRedoLabel ?? ''} (Ctrl+Y)`
                : 'Nada para refazer (Ctrl+Y)'
            }
          >
            <Redo2 size={14} />
            <span>Redo ({historyStats.redoCount})</span>
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={clearActiveCanvas}
            title="Limpar pixels da camada ativa"
          >
            <Trash2 size={14} />
            <span>Limpar</span>
          </button>
        </nav>

        <div className="pf-project-pill" aria-label="Documento ativo">
          <span className="pf-project-pill__name" data-testid="project-dirty-indicator">
            {projectName}
            {appConfig.nativeProjectExtension}
            {isDirty ? ' *' : ''}
          </span>
          <span className="pf-project-pill__dims">
            {width}×{height}px
          </span>
        </div>
      </div>

      <div
        className="pf-mode-switcher"
        role="tablist"
        aria-label="Modos de trabalho (Draw, Animate, Assist)"
      >
        {WORKSPACE_MODES.map((mode) => {
          const active = workspaceMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`pf-mode-tab ${active ? 'pf-mode-tab--active' : ''}`}
              onClick={() => setWorkspaceMode(mode.id)}
              title={`Modo ${mode.label} (Atalho: ${mode.shortcut})`}
            >
              {mode.icon}
              <span>{mode.label}</span>
              <kbd className="pf-kbd">{mode.shortcut}</kbd>
            </button>
          );
        })}
      </div>

      <div className="pf-topbar__actions">
        <button
          type="button"
          className={`pf-icon-action ${showGrid ? 'pf-icon-action--active' : ''}`}
          onClick={toggleGrid}
          aria-pressed={showGrid}
          title="Alternar grade de pixels (#)"
        >
          <Grid size={15} />
          <span>Grade</span>
        </button>

        <button
          type="button"
          className={`pf-icon-action ${showOnionSkin ? 'pf-icon-action--active' : ''}`}
          onClick={toggleOnionSkin}
          aria-pressed={showOnionSkin}
          title="Alternar Onion Skinning (K)"
        >
          <Layers size={15} />
          <span>Onion</span>
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={resetViewport}
          title="Centralizar Viewport (0)"
        >
          <RotateCcw size={15} />
          <span>1:1</span>
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
          title={`Tema atual: ${theme === 'dark' ? 'Escuro' : 'Claro'}`}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          <span>{theme === 'dark' ? 'Claro' : 'Escuro'}</span>
        </button>
      </div>
    </header>
  );
};
