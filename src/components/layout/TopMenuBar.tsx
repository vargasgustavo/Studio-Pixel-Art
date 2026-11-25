import React from 'react';
import {
  Compass,
  FilePlus2,
  Film,
  FolderOpen,
  Grid,
  HelpCircle,
  Layers,
  Moon,
  Paintbrush,
  PanelBottom,
  PanelRight,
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

export type VisualIdentityId = 'default' | 'prismatic' | 'cyber' | 'spirit';

export interface TopMenuBarProps {
  onReplayBoot?: () => void;
  visualIdentity?: VisualIdentityId;
}

const IDENTITY_BADGE_META: Record<
  Exclude<VisualIdentityId, 'default'>,
  { img: string; title: string; tag: string }
> = {
  prismatic: {
    img: '/identities/concept_1_prismatic.jpg',
    title: 'PixelForge Studio',
    tag: 'OPÇÃO 1 • FORJA PRISMÁTICA',
  },
  cyber: {
    img: '/identities/concept_2_cyber.jpg',
    title: 'PixelForge Studio',
    tag: 'OPÇÃO 2 • CYBER-ARTISAN',
  },
  spirit: {
    img: '/identities/concept_3_spirit.jpg',
    title: 'PixelForge Studio',
    tag: 'OPÇÃO 3 • ESPÍRITO DO PIXEL',
  },
};

export const TopMenuBar: React.FC<TopMenuBarProps> = ({
  onReplayBoot,
  visualIdentity = 'default',
}) => {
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
  const timelineVisible = useEditorStore((s) => s.timelineVisible);
  const rightDockCollapsed = useEditorStore((s) => s.rightDockCollapsed);

  const setWorkspaceMode = useEditorStore((s) => s.setWorkspaceMode);
  const toggleTheme = useEditorStore((s) => s.toggleTheme);
  const toggleGrid = useEditorStore((s) => s.toggleGrid);
  const toggleOnionSkin = useEditorStore((s) => s.toggleOnionSkin);
  const toggleTimeline = useEditorStore((s) => s.toggleTimeline);
  const toggleRightDock = useEditorStore((s) => s.toggleRightDock);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);
  const startGuidedTour = useEditorStore((s) => s.startGuidedTour);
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
          {visualIdentity !== 'default' ? (
            <img
              src={IDENTITY_BADGE_META[visualIdentity].img}
              alt={IDENTITY_BADGE_META[visualIdentity].title}
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '5px',
                border: '1px solid var(--pf-accent)',
                objectFit: 'cover',
              }}
            />
          ) : (
            <span className="pf-brand-badge__gem" aria-hidden="true" />
          )}
          <span className="pf-brand-badge__title">{appConfig.appName}</span>
        </div>

        <nav className="pf-menubar" aria-label="Ações principais do projeto">
          <button
            type="button"
            className="pf-menu-btn"
            onClick={() => setNewProjectDialogOpen(true)}
            title="Criar novo projeto de Pixel Art (Ctrl+N)"
          >
            <FilePlus2 size={14} />
            <span>Novo</span>
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={() => setPersistenceModalOpen(true)}
            title="Abrir / Salvar Como / Importar e Exportar PNG, GIF e Sprite Sheet (Ctrl+O)"
          >
            <FolderOpen size={14} />
            <span>Arquivos</span>
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={() => {
              void saveProject();
            }}
            aria-label="Salvar projeto (Ctrl+S)"
            title="Salvar projeto no formato nativo .pxforge (Ctrl+S)"
          >
            <Save size={14} />
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={undo}
            disabled={!historyStats.canUndo}
            aria-label="Desfazer"
            title={
              historyStats.canUndo
                ? `Desfazer: ${historyStats.lastUndoLabel ?? ''} (Ctrl+Z) — ${historyStats.undoCount} passo(s)`
                : 'Nada para desfazer (Ctrl+Z)'
            }
          >
            <Undo2 size={14} />
            {historyStats.undoCount > 0 && (
              <span style={{ fontSize: '9.5px', fontWeight: 700 }}>{historyStats.undoCount}</span>
            )}
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={redo}
            disabled={!historyStats.canRedo}
            aria-label="Refazer"
            title={
              historyStats.canRedo
                ? `Refazer: ${historyStats.lastRedoLabel ?? ''} (Ctrl+Y) — ${historyStats.redoCount} passo(s)`
                : 'Nada para refazer (Ctrl+Y)'
            }
          >
            <Redo2 size={14} />
            {historyStats.redoCount > 0 && (
              <span style={{ fontSize: '9.5px', fontWeight: 700 }}>{historyStats.redoCount}</span>
            )}
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={clearActiveCanvas}
            aria-label="Limpar camada ativa"
            title="Limpar pixels da camada ativa (reversível com Ctrl+Z)"
          >
            <Trash2 size={14} />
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
          aria-label="Alternar grade de pixels (#)"
          title="Alternar grade de pixels (#)"
        >
          <Grid size={15} />
        </button>

        <button
          type="button"
          className={`pf-icon-action ${showOnionSkin ? 'pf-icon-action--active' : ''}`}
          onClick={toggleOnionSkin}
          aria-pressed={showOnionSkin}
          aria-label="Alternar Onion Skinning (K)"
          title="Alternar Onion Skinning dos frames vizinhos (K)"
        >
          <Layers size={15} />
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={resetViewport}
          aria-label="Ajustar e centralizar Viewport (0)"
          title="Ajustar zoom automaticamente e centralizar Canvas (Atalho: 0)"
        >
          <RotateCcw size={15} />
        </button>

        <button
          type="button"
          className={`pf-icon-action ${timelineVisible ? 'pf-icon-action--active' : ''}`}
          onClick={toggleTimeline}
          aria-pressed={timelineVisible}
          aria-label="Mostrar ou recolher Linha do Tempo"
          title="Mostrar ou recolher Linha do Tempo inferior"
          data-testid="toggle-timeline-btn"
        >
          <PanelBottom size={15} />
        </button>

        <button
          type="button"
          className={`pf-icon-action ${!rightDockCollapsed ? 'pf-icon-action--active' : ''}`}
          onClick={toggleRightDock}
          aria-pressed={!rightDockCollapsed}
          aria-label="Mostrar ou recolher Painel Lateral"
          title="Mostrar ou recolher Painel Lateral direito (Maximizar Canvas)"
          data-testid="toggle-right-dock-btn"
        >
          <PanelRight size={15} />
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
          title={`Tema atual: ${theme === 'dark' ? 'Escuro' : 'Claro'} — Clique para alternar`}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={() => startGuidedTour(0)}
          aria-label="Iniciar Tour Guiado Interativo"
          title="Tour Guiado Passo a Passo pela interface"
          data-testid="start-guided-tour-btn"
        >
          <Compass size={15} />
        </button>

        <button
          type="button"
          className="pf-icon-action pf-icon-action--active"
          onClick={() => openHelpDialog('overview')}
          aria-label="Abrir Central de Ajuda e Tutoriais (F1)"
          title="Central de Ajuda, Tutoriais e Manual do Sistema (Atalho: F1)"
          data-testid="open-help-center-btn"
        >
          <HelpCircle size={15} />
          <span>Ajuda</span>
        </button>
      </div>
    </header>
  );
};
