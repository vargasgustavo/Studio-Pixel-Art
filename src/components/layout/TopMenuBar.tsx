import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Command,
  Compass,
  Contrast,
  Download,
  Eye,
  FilePlus2,
  Film,
  Gamepad2,
  Globe,
  Grid,
  HelpCircle,
  History,
  ImagePlus,
  Layers,
  LayoutGrid,
  Maximize2,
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
import { RETRO_CONSOLE_PROFILES, type RetroConsoleProfileId } from '../../core/raster/studioV35Engines';
import type {
  ColorBlindnessMode,
  PerspectiveGuideMode,
  TileGridOverlaySize,
} from '../../core/raster/studioV36Engines';
import type { WorkspaceMode } from '../../core/types';
import { useI18n } from '../../hooks/useI18n';
import { useEditorStore } from '../../store/editorStore';

const WORKSPACE_MODES: {
  id: WorkspaceMode;
  labelPt: string;
  labelEn: string;
  shortcut: string;
  icon: React.ReactNode;
}[] = [
  { id: 'draw', labelPt: 'Desenhar', labelEn: 'Draw', shortcut: '1', icon: <Paintbrush size={13} /> },
  { id: 'animate', labelPt: 'Animar', labelEn: 'Animate', shortcut: '2', icon: <Film size={13} /> },
  { id: 'assist', labelPt: 'Foto → Pixel', labelEn: 'Photo → Pixel', shortcut: '3', icon: <ImagePlus size={13} /> },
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
  const { locale, tr, toggleLocale } = useI18n();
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
  const valueCheckMode = useEditorStore((s) => s.valueCheckMode);
  const toggleValueCheckMode = useEditorStore((s) => s.toggleValueCheckMode);
  const retroConsoleProfile = useEditorStore((s) => s.retroConsoleProfile);
  const setRetroConsoleProfile = useEditorStore((s) => s.setRetroConsoleProfile);
  const setCommandPaletteOpen = useEditorStore((s) => s.setCommandPaletteOpen);
  const zenMode = useEditorStore((s) => s.zenMode);
  const toggleZenMode = useEditorStore((s) => s.toggleZenMode);
  const tileGridOverlaySize = useEditorStore((s) => s.tileGridOverlaySize);
  const setTileGridOverlaySize = useEditorStore((s) => s.setTileGridOverlaySize);
  const showRuleOfThirds = useEditorStore((s) => s.showRuleOfThirds);
  const toggleRuleOfThirds = useEditorStore((s) => s.toggleRuleOfThirds);
  const perspectiveGuideMode = useEditorStore((s) => s.perspectiveGuideMode);
  const setPerspectiveGuideMode = useEditorStore((s) => s.setPerspectiveGuideMode);
  const colorBlindnessMode = useEditorStore((s) => s.colorBlindnessMode);
  const setColorBlindnessMode = useEditorStore((s) => s.setColorBlindnessMode);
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
            title={tr('Novo projeto em branco (Ctrl+N)', 'New blank project (Ctrl+N)')}
          >
            <FilePlus2 size={14} />
            <span>{tr('Novo', 'New')}</span>
          </button>

          <button
            type="button"
            className="pf-menu-btn"
            onClick={() => {
              void saveProject();
            }}
            aria-label={tr('Salvar projeto (Ctrl+S)', 'Save project (Ctrl+S)')}
            title={tr('Salvar projeto .pxforge (Ctrl+S)', 'Save .pxforge project (Ctrl+S)')}
          >
            <Save size={14} />
          </button>

          <div className="pf-topbar__sep" aria-hidden="true" />

          <button
            type="button"
            className="pf-menu-btn"
            onClick={undo}
            disabled={!historyStats.canUndo}
            aria-label={tr('Desfazer', 'Undo')}
            title={
              historyStats.canUndo
                ? `${tr('Desfazer', 'Undo')}: ${historyStats.lastUndoLabel ?? ''} (Ctrl+Z)`
                : tr('Nada para desfazer (Ctrl+Z)', 'Nothing to undo (Ctrl+Z)')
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
            aria-label={tr('Refazer', 'Redo')}
            title={
              historyStats.canRedo
                ? `${tr('Refazer', 'Redo')}: ${historyStats.lastRedoLabel ?? ''} (Ctrl+Y)`
                : tr('Nada para refazer (Ctrl+Y)', 'Nothing to redo (Ctrl+Y)')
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
          const modeLabel = tr(mode.labelPt, mode.labelEn);
          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`pf-mode-tab ${active ? 'pf-mode-tab--active' : ''}`}
              onClick={() => setWorkspaceMode(mode.id)}
              title={`${tr('Modo', 'Mode')} ${modeLabel} (${tr('Atalho', 'Shortcut')}: ${mode.shortcut})`}
            >
              {mode.icon}
              <span>{modeLabel}</span>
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
            title={tr(
              'Grade, Casca de Cebola, Mosaico 3×3, Pixel Perfeito, Linha do Tempo e Idioma',
              'Grid, Onion Skin, 3×3 Tilemap, Pixel Perfect, Timeline and Language'
            )}
          >
            <Eye size={14} />
            <span>{tr('Visualizar', 'View')}</span>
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
                <span>{tr('Grade de Pixels', 'Pixel Grid')}</span>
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
                <span>{tr('Grade Isométrica (2:1)', 'Isometric Grid (2:1)')}</span>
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
                <span>{tr('Lápis Pixel Perfeito', 'Pixel Perfect Pencil')}</span>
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
                <span>{tr('Modo Mosaico 3×3 (Contínuo)', '3×3 Tilemap Mode')}</span>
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
                <span>{tr('Casca de Cebola (Quadros Vizinhos)', 'Onion Skinning')}</span>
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
                <span>{tr('Linha do Tempo', 'Timeline')}</span>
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
                <span>{tr('Editor de Mapa de Blocos', 'Tilemap Painter Editor')}</span>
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
                <span>{tr('Histórico Visual & Antes/Depois', 'Visual History & Before/After')}</span>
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
                <span>{tr('Comparar Antes / Depois', 'Compare Before / After')}</span>
                {isComparingBefore && <Check size={12} className="pf-popover-check" />}
              </button>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={valueCheckMode}
                className="pf-popover-item"
                onClick={toggleValueCheckMode}
                data-testid="toggle-value-check-btn"
              >
                <Contrast size={13} />
                <span>{tr('Value Check (Escala de Cinza P&B)', 'Value Check (Grayscale B&W)')}</span>
                {valueCheckMode && <Check size={12} className="pf-popover-check" />}
              </button>

              <div
                className="pf-popover-item"
                style={{ cursor: 'default', justifyContent: 'space-between', gap: '8px' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  <Gamepad2 size={13} />
                  <span>{tr('Desafio Retrô', 'Retro Challenge')}</span>
                </span>
                <select
                  className="pf-select"
                  value={retroConsoleProfile}
                  onChange={(e) => setRetroConsoleProfile(e.target.value as RetroConsoleProfileId)}
                  data-testid="retro-console-select"
                  style={{ width: '115px', padding: '2px 5px', fontSize: '11px' }}
                >
                  {RETRO_CONSOLE_PROFILES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {tr(p.labelPt, p.labelEn)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={showRuleOfThirds}
                className="pf-popover-item"
                onClick={toggleRuleOfThirds}
                data-testid="toggle-rule-thirds-btn"
              >
                <Grid size={13} />
                <span>{tr('Regra dos Terços', 'Rule of Thirds')}</span>
                {showRuleOfThirds && <Check size={12} className="pf-popover-check" />}
              </button>

              <div
                className="pf-popover-item"
                style={{ cursor: 'default', justifyContent: 'space-between', gap: '8px' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  <LayoutGrid size={13} />
                  <span>{tr('Grade de Tiles', 'Tile Grid')}</span>
                </span>
                <select
                  className="pf-select"
                  value={tileGridOverlaySize}
                  onChange={(e) => setTileGridOverlaySize(Number(e.target.value) as TileGridOverlaySize)}
                  data-testid="tile-grid-size-select"
                  style={{ width: '92px', padding: '2px 5px', fontSize: '11px' }}
                >
                  <option value={0}>{tr('Desl.', 'Off')}</option>
                  <option value={8}>8×8</option>
                  <option value={16}>16×16</option>
                  <option value={32}>32×32</option>
                </select>
              </div>

              <div
                className="pf-popover-item"
                style={{ cursor: 'default', justifyContent: 'space-between', gap: '8px' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  <Compass size={13} />
                  <span>{tr('Perspectiva', 'Perspective')}</span>
                </span>
                <select
                  className="pf-select"
                  value={perspectiveGuideMode}
                  onChange={(e) => setPerspectiveGuideMode(e.target.value as PerspectiveGuideMode)}
                  data-testid="perspective-guide-select"
                  style={{ width: '96px', padding: '2px 5px', fontSize: '11px' }}
                >
                  <option value="none">{tr('Desl.', 'Off')}</option>
                  <option value="one_point">{tr('1 Ponto', '1-Point')}</option>
                  <option value="two_point">{tr('2 Pontos', '2-Point')}</option>
                </select>
              </div>

              <div
                className="pf-popover-item"
                style={{ cursor: 'default', justifyContent: 'space-between', gap: '8px' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  <Eye size={13} />
                  <span>{tr('Daltonismo', 'Color Blindness')}</span>
                </span>
                <select
                  className="pf-select"
                  value={colorBlindnessMode}
                  onChange={(e) => setColorBlindnessMode(e.target.value as ColorBlindnessMode)}
                  data-testid="color-blindness-select"
                  style={{ width: '108px', padding: '2px 5px', fontSize: '11px' }}
                >
                  <option value="none">{tr('Normal', 'Normal')}</option>
                  <option value="protanopia">Protanopia</option>
                  <option value="deuteranopia">Deuteranopia</option>
                  <option value="tritanopia">Tritanopia</option>
                </select>
              </div>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={leftHandedLayout}
                className="pf-popover-item"
                onClick={toggleLeftHandedLayout}
                data-testid="topbar-left-handed-btn"
              >
                <PanelRight size={13} />
                <span>{tr('Modo Canhoto (Espelhar Barra)', 'Left-Handed Mode (Mirror Bar)')}</span>
                {leftHandedLayout && <Check size={12} className="pf-popover-check" />}
              </button>

              <button
                type="button"
                role="menuitem"
                className="pf-popover-item"
                onClick={toggleLocale}
                data-testid="topbar-menu-locale-btn"
              >
                <Globe size={13} />
                <span>
                  {tr('Idioma: Português (BR) → English', 'Language: English (US) → Português')}
                </span>
                <kbd className="pf-kbd">{locale === 'en-US' ? 'EN' : 'PT'}</kbd>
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
                <span>{tr('Centralizar Zoom', 'Center & Fit Zoom')}</span>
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
                <span>{tr('Limpar Camada Ativa', 'Clear Active Layer')}</span>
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
                <span>{tr('Central de Ajuda & Tutoriais', 'Help Center & Tutorials')}</span>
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
                <span>{tr('Tour Guiado (7 Passos)', 'Guided Tour (7 Steps)')}</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className={`pf-icon-action ${zenMode ? 'pf-icon-action--active' : ''}`}
          onClick={toggleZenMode}
          aria-pressed={zenMode}
          aria-label={tr('Modo Foco / Tela Zen (F11)', 'Zen Focus Mode (F11)')}
          title={tr('Modo Foco / Tela Zen (F11)', 'Zen Focus Mode (F11)')}
          data-testid="topbar-zen-mode-btn"
        >
          <Maximize2 size={13} />
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label={tr('Busca Rápida de Comandos (Ctrl+K)', 'Quick Command Palette (Ctrl+K)')}
          title={tr('Busca Rápida de Comandos (Ctrl+K)', 'Quick Command Palette (Ctrl+K)')}
          data-testid="open-command-palette-btn"
          style={{ fontSize: '10.5px', fontWeight: 700, gap: '4px', padding: '4px 7px' }}
        >
          <Command size={13} />
          <span>Ctrl+K</span>
        </button>

        <button
          type="button"
          className={`pf-icon-action ${valueCheckMode ? 'pf-icon-action--active' : ''}`}
          onClick={toggleValueCheckMode}
          aria-pressed={valueCheckMode}
          aria-label={tr('Value Check (Escala de Cinza)', 'Value Check (Grayscale)')}
          title={tr('Value Check (P&B): avalie contraste sem alterar cores', 'Value Check (B&W): inspect contrast non-destructively')}
          data-testid="topbar-value-check-btn"
        >
          <Contrast size={13} />
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={toggleLocale}
          aria-label={tr('Alternar idioma para Inglês', 'Switch language to Portuguese')}
          title={tr('Idioma: Português (BR) — Clique para mudar para English', 'Language: English (US) — Click to switch to Português (BR)')}
          data-testid="toggle-locale-btn"
          style={{ fontSize: '10.5px', fontWeight: 700, gap: '3px', padding: '4px 7px' }}
        >
          <Globe size={13} />
          <span>{locale === 'en-US' ? 'EN' : 'PT'}</span>
        </button>

        <button
          type="button"
          className={`pf-icon-action ${!rightDockCollapsed ? 'pf-icon-action--active' : ''}`}
          onClick={toggleRightDock}
          aria-pressed={!rightDockCollapsed}
          aria-label={tr('Mostrar ou recolher Painel Lateral', 'Toggle Right Panel')}
          title={tr('Recolher ou expandir painel lateral (Tab)', 'Collapse or expand side panel (Tab)')}
          data-testid="toggle-right-dock-btn"
        >
          <PanelRight size={14} />
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={toggleTheme}
          aria-label={
            theme === 'dark'
              ? tr('Ativar tema claro', 'Switch to light theme')
              : tr('Ativar tema escuro', 'Switch to dark theme')
          }
          title={
            theme === 'dark'
              ? tr('Mudar para Tema Claro (Alt+T)', 'Switch to Light Theme (Alt+T)')
              : tr('Mudar para Tema Escuro (Alt+T)', 'Switch to Dark Theme (Alt+T)')
          }
        >
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </button>

        <button
          type="button"
          className="pf-icon-action"
          onClick={() => openHelpDialog('overview')}
          aria-label={tr('Abrir Central de Ajuda e Tutoriais (F1)', 'Open Help Center & Tutorials (F1)')}
          title={tr('Central de Ajuda e Tutoriais (F1)', 'Help Center & Tutorials (F1)')}
          data-testid="open-help-center-btn"
        >
          <HelpCircle size={14} />
        </button>

        <button
          type="button"
          className="pf-btn pf-btn--primary"
          onClick={() => setPersistenceModalOpen(true)}
          title={tr(
            'Abrir, Salvar Como e Exportar PNG, GIF, Folha de Sprites ou Backup (Ctrl+O)',
            'Open, Save As and Export PNG, GIF, Spritesheet or Backup (Ctrl+O)'
          )}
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
          <span>{tr('Exportar', 'Export')}</span>
        </button>
      </div>
    </header>
  );
};
