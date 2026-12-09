import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Compass,
  Download,
  Eye,
  FilePlus2,
  Film,
  Grid,
  HelpCircle,
  History,
  ImagePlus,
  Layers,
  LayoutGrid,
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
  { id: 'draw', label: 'Desenhar', shortcut: '1', icon: <Paintbrush size={13} /> },
  { id: 'animate', label: 'Animar', shortcut: '2', icon: <Film size={13} /> },
  { id: 'assist', label: 'Foto → Pixel', shortcut: '3', icon: <ImagePlus size={13} /> },
];

export type VisualIdentityId = 'default' | 'prismatic' | 'cyber' | 'spirit';

export interface TopMenuBarProps {
  onReplayBoot?: () => void;
  visualIdentity?: VisualIdentityId;
}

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
  const showIsometricGrid = useEditorStore((s) => s.showIsometricGrid);
  const showOnionSkin = useEditorStore((s) => s.showOnionSkin);
  const tilemapMode = useEditorStore((s) => s.tilemapMode);
  const pixelPerfect = useEditorStore((s) => s.pixelPerfect);
  const timelineVisible = useEditorStore((s) => s.timelineVisible);
  const rightDockCollapsed = useEditorStore((s) => s.rightDockCollapsed);

  const setWorkspaceMode = useEditorStore((s) => s.setWorkspaceMode);
  const toggleTheme = useEditorStore((s) => s.toggleTheme);
  const toggleGrid = useEditorStore((s) => s.toggleGrid);
  const toggleIsometricGrid = useEditorStore((s) => s.toggleIsometricGrid);
  const toggleOnionSkin = useEditorStore((s) => s.toggleOnionSkin);
  const toggleTilemapMode = useEditorStore((s) => s.toggleTilemapMode);
  const togglePixelPerfect = useEditorStore((s) => s.togglePixelPerfect);
  const toggleTimeline = useEditorStore((s) => s.toggleTimeline);
  const toggleRightDock = useEditorStore((s) => s.toggleRightDock);
  const setTilemapEditorOpen = useEditorStore((s) => s.setTilemapEditorOpen);
  const setHistoryPanelOpen = useEditorStore((s) => s.setHistoryPanelOpen);
  const isComparingBefore = useEditorStore((s) => s.isComparingBefore);
  const setComparingBefore = useEditorStore((s) => s.setComparingBefore);
  const leftHandedLayout = useEditorStore((s) => s.leftHandedLayout);
  const toggleLeftHandedLayout = useEditorStore((s) => s.toggleLeftHandedLayout);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);
  const startGuidedTour = useEditorStore((s) => s.startGuidedTour);
  const resetViewport = useEditorStore((s) => s.resetViewport);
  const clearActiveCanvas = useEditorStore((s) => s.clearActiveCanvas);
  const saveProject = useEditorStore((s) => s.saveProject);
  const setNewProjectDialogOpen = useEditorStore((s) => s.setNewProjectDialogOpen);
  const setPersistenceModalOpen = useEditorStore((s) => s.setPersistenceModalOpen);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const viewMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!viewMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (viewMenuRef.current && !viewMenuRef.current.contains(e.target as Node)) {
        setViewMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [viewMenuOpen]);

  return (
    <header className="pf-topbar" role="banner" aria-label="Barra superior do editor">
      {/* Zona Esquerda: Marca + Ações Essenciais + Documento */}
      <div className="pf-topbar__brand-group">
        <div
          className="pf-brand-badge"
          title={`${appConfig.appName} v${appConfig.version} — Clique para rever a abertura`}
          onClick={onReplayBoot}
          style={{ cursor: onReplayBoot ? 'pointer' : 'default' }}
          data-testid="brand-replay-boot-btn"
        >
          {visualIdentity !== 'default' ? (
            <img
              src="/favicon.png"
              alt="Studio Pixel Art"
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '6px',
                border: '1px solid var(--pf-accent)',
                objectFit: 'cover',
              }}
            />
          ) : (
            <span className="pf-brand-badge__gem" aria-hidden="true" />
          )}
          <span className="pf-brand-badge__title">Studio Pixel Art</span>
        </div>

        <nav className="pf-menubar" aria-label="Ações principais do projeto">
          <button
            type="button"
            className="pf-menu-btn"
            onClick={() => setNewProjectDialogOpen(true)}
            title="Novo projeto em branco (Ctrl+N)"
          >
            <FilePlus2 size={14} />
            <span>Novo</span>
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={() => {
              void saveProject();
            }}
            aria-label="Salvar projeto (Ctrl+S)"
            title="Salvar projeto .pxforge (Ctrl+S)"
          >
            <Save size={14} />
          </button>

          <div className="pf-topbar__sep" aria-hidden="true" />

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
            {historyStats.undoCount > 0 && (
              <span className="pf-topbar__count">{historyStats.undoCount}</span>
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
                ? `Refazer: ${historyStats.lastRedoLabel ?? ''} (Ctrl+Y)`
                : 'Nada para refazer (Ctrl+Y)'
            }
          >
            <Redo2 size={14} />
            {historyStats.redoCount > 0 && (
              <span className="pf-topbar__count">{historyStats.redoCount}</span>
            )}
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

      {/* Zona Central: Modos de Trabalho Limpos */}
      <div
        className="pf-mode-switcher"
        role="tablist"
        aria-label="Modos de trabalho (Desenhar, Animar, Foto para Pixel)"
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
            </button>
          );
        })}
      </div>

      {/* Zona Direita: Visualizar Popover + Painel + Tema + Ajuda + Exportar */}
      <div className="pf-topbar__actions">
        <div ref={viewMenuRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className={`pf-icon-action ${viewMenuOpen ? 'pf-icon-action--active' : ''}`}
            onClick={() => setViewMenuOpen((v) => !v)}
            aria-expanded={viewMenuOpen}
            aria-label="Opções de visualização e quadro"
            data-testid="topbar-view-menu-btn"
            title="Grade, Onion Skin, Tilemap 3×3, Pixel Perfect, Timeline e Quadro"
          >
            <Eye size={14} />
            <span>Visualizar</span>
            <ChevronDown size={12} />
          </button>

          {viewMenuOpen && (
            <div className="pf-popover-menu" role="menu" data-testid="topbar-view-menu">
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={showGrid}
                className="pf-popover-item"
                onClick={toggleGrid}
              >
                <Grid size={13} />
                <span>Grade de Pixels</span>
                <kbd className="pf-kbd">Shift+G</kbd>
                {showGrid && <Check size={12} className="pf-popover-check" />}
              </button>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={showIsometricGrid}
                className="pf-popover-item"
                onClick={toggleIsometricGrid}
                data-testid="toggle-isometric-grid-btn"
              >
                <Grid size={13} />
                <span>Grade Isométrica (2:1)</span>
                <kbd className="pf-kbd">Alt+I</kbd>
                {showIsometricGrid && <Check size={12} className="pf-popover-check" />}
              </button>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={pixelPerfect}
                className="pf-popover-item"
                onClick={togglePixelPerfect}
              >
                <Sparkles size={13} />
                <span>Lápis Pixel Perfect</span>
                <kbd className="pf-kbd">Alt+P</kbd>
                {pixelPerfect && <Check size={12} className="pf-popover-check" />}
              </button>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={tilemapMode}
                className="pf-popover-item"
                onClick={toggleTilemapMode}
              >
                <LayoutGrid size={13} />
                <span>Modo Tilemap 3×3</span>
                <kbd className="pf-kbd">Alt+M</kbd>
                {tilemapMode && <Check size={12} className="pf-popover-check" />}
              </button>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={showOnionSkin}
                className="pf-popover-item"
                onClick={toggleOnionSkin}
              >
                <Layers size={13} />
                <span>Onion Skinning</span>
                <kbd className="pf-kbd">K</kbd>
                {showOnionSkin && <Check size={12} className="pf-popover-check" />}
              </button>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={timelineVisible}
                className="pf-popover-item"
                onClick={toggleTimeline}
                data-testid="toggle-timeline-btn"
              >
                <PanelBottom size={13} />
                <span>Linha do Tempo</span>
                <kbd className="pf-kbd">Shift+T</kbd>
                {timelineVisible && <Check size={12} className="pf-popover-check" />}
              </button>

              <button
                type="button"
                role="menuitem"
                className="pf-popover-item"
                onClick={() => {
                  setTilemapEditorOpen(true);
                  setViewMenuOpen(false);
                }}
                data-testid="open-tilemap-editor-btn"
              >
                <LayoutGrid size={13} />
                <span>Editor de Mapa de Tiles</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="pf-popover-item"
                onClick={() => {
                  setHistoryPanelOpen(true);
                  setViewMenuOpen(false);
                }}
                data-testid="open-history-panel-btn"
              >
                <History size={13} />
                <span>Histórico Visual & Antes/Depois</span>
              </button>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={isComparingBefore}
                className="pf-popover-item"
                onClick={() => setComparingBefore(!isComparingBefore)}
                data-testid="topbar-compare-before-btn"
              >
                <Eye size={13} />
                <span>Comparar Antes / Depois</span>
                {isComparingBefore && <Check size={12} className="pf-popover-check" />}
              </button>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={leftHandedLayout}
                className="pf-popover-item"
                onClick={toggleLeftHandedLayout}
                data-testid="topbar-left-handed-btn"
              >
                <PanelRight size={13} />
                <span>Modo Canhoto (Espelhar Barra)</span>
                {leftHandedLayout && <Check size={12} className="pf-popover-check" />}
              </button>

              <div className="pf-popover-sep" />

              <button
                type="button"
                role="menuitem"
                className="pf-popover-item"
                onClick={() => {
                  resetViewport();
                  setViewMenuOpen(false);
                }}
              >
                <RotateCcw size={13} />
                <span>Centralizar Zoom</span>
                <kbd className="pf-kbd">0</kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                className="pf-popover-item"
                onClick={() => {
                  clearActiveCanvas();
                  setViewMenuOpen(false);
                }}
              >
                <Trash2 size={13} />
                <span>Limpar Camada Ativa</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="pf-popover-item"
                onClick={() => {
                  openHelpDialog('overview');
                  setViewMenuOpen(false);
                }}
                data-testid="topbar-menu-help-btn"
              >
                <HelpCircle size={13} />
                <span>Central de Ajuda & Tutoriais</span>
                <kbd className="pf-kbd">F1</kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                className="pf-popover-item"
                onClick={() => {
                  startGuidedTour(0);
                  setViewMenuOpen(false);
                }}
                data-testid="start-guided-tour-btn"
              >
                <Compass size={13} />
                <span>Tour Guiado (7 Passos)</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className={`pf-icon-action ${!rightDockCollapsed ? 'pf-icon-action--active' : ''}`}
          onClick={toggleRightDock}
          aria-pressed={!rightDockCollapsed}
          aria-label="Mostrar ou recolher Painel Lateral"
          title="Recolher ou expandir painel lateral (Tab)"
          data-testid="toggle-right-dock-btn"
        >
          <PanelRight size={14} />
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
          title={`Mudar para Tema ${theme === 'dark' ? 'Claro' : 'Escuro'} (Alt+T)`}
        >
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={() => openHelpDialog('overview')}
          aria-label="Abrir Central de Ajuda e Tutoriais (F1)"
          title="Central de Ajuda e Tutoriais (F1)"
          data-testid="open-help-center-btn"
        >
          <HelpCircle size={14} />
        </button>

        <button
          type="button"
          className="pf-btn pf-btn--primary"
          onClick={() => setPersistenceModalOpen(true)}
          title="Abrir, Salvar Como e Exportar PNG, GIF, Spritesheet ou Aseprite (Ctrl+O)"
          data-testid="topbar-export-btn"
          style={{
            padding: '5px 11px',
            fontSize: '11.5px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
          }}
        >
          <Download size={13} />
          <span>Exportar</span>
        </button>
      </div>
    </header>
  );
};
