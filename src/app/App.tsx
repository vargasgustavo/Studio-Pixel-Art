import React, { useEffect, useState } from 'react';
import { TopMenuBar } from '../components/layout/TopMenuBar';
import { ToolBar } from '../components/tools/ToolBar';
import { CanvasViewport } from '../components/canvas/CanvasViewport';
import { RightDock } from '../components/layout/RightDock';
import { TimelinePanel } from '../components/timeline/TimelinePanel';
import { StatusBar } from '../components/layout/StatusBar';
import { NewProjectDialog } from '../components/dialogs/NewProjectDialog';
import { PersistenceDialog } from '../components/dialogs/PersistenceDialog';
import { ImageCropDialog } from '../components/dialogs/ImageCropDialog';
import { HelpCenterDialog } from '../components/dialogs/HelpCenterDialog';
import { TilemapEditorDialog } from '../components/dialogs/TilemapEditorDialog';
import { HistoryDialog } from '../components/dialogs/HistoryDialog';
import { CommandPaletteDialog } from '../components/dialogs/CommandPaletteDialog';
import { PixelBootScreen } from '../components/splash/PixelBootScreen';
import { writeAutosaveSnapshot } from '../core/recovery/autosaveRecovery';
import { useGlobalShortcuts } from '../hooks/useGlobalShortcuts';
import { getCurrentDocument, useEditorStore } from '../store/editorStore';

export const App: React.FC = () => {
  useGlobalShortcuts();

  const initializeNativeContext = useEditorStore((s) => s.initializeNativeContext);
  const workspaceMode = useEditorStore((s) => s.workspaceMode);
  const theme = useEditorStore((s) => s.theme);
  const locale = useEditorStore((s) => s.locale);
  const rightDockCollapsed = useEditorStore((s) => s.rightDockCollapsed);
  const leftHandedLayout = useEditorStore((s) => s.leftHandedLayout);
  const zenMode = useEditorStore((s) => s.zenMode);
  const toggleZenMode = useEditorStore((s) => s.toggleZenMode);
  const undo = useEditorStore((s) => s.undo);
  const [isBootScreenOpen, setIsBootScreenOpen] = useState(true);

  useEffect(() => {
    void initializeNativeContext();
  }, [initializeNativeContext]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const st = useEditorStore.getState();
      if (st.isDirty && st.interactionStart === null) {
        const snap = writeAutosaveSnapshot(
          getCurrentDocument(),
          st.palettes,
          st.currentFilePath,
          st.referenceImage
        );
        useEditorStore.setState({ availableRecovery: snap });
      }
    }, 45_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      className="pf-workspace"
      data-theme={theme}
      data-locale={locale}
      data-identity="spirit"
      data-workspace-mode={workspaceMode}
      data-right-dock-collapsed={rightDockCollapsed ? 'true' : 'false'}
      data-left-handed={leftHandedLayout ? 'true' : 'false'}
      data-zen={zenMode ? 'true' : 'false'}
      data-testid="pixelforge-workspace"
    >
      {zenMode && (
        <div
          data-testid="zen-mode-floating-bar"
          style={{
            position: 'fixed',
            top: '10px',
            right: '14px',
            zIndex: 900,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 10px',
            borderRadius: '999px',
            background: 'var(--pf-bg-hud)',
            border: '1px solid var(--pf-accent)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
          }}
        >
          <button
            type="button"
            className="pf-mini-btn"
            onClick={undo}
            style={{ fontSize: '10.5px', padding: '2px 7px' }}
          >
            {locale === 'en-US' ? 'Undo' : 'Desfazer'}
          </button>
          <button
            type="button"
            className="pf-mini-btn pf-mini-btn--active"
            onClick={toggleZenMode}
            data-testid="exit-zen-mode-btn"
            style={{ fontSize: '10.5px', padding: '2px 8px' }}
          >
            {locale === 'en-US' ? 'Exit Zen (F11)' : 'Sair do Modo Zen (F11)'}
          </button>
        </div>
      )}
      <TopMenuBar
        onReplayBoot={() => setIsBootScreenOpen(true)}
        visualIdentity="spirit"
      />

      <main className="pf-workspace__main">
        <ToolBar />
        <CanvasViewport />
        <RightDock />
      </main>

      <TimelinePanel />
      <StatusBar />
      <NewProjectDialog />
      <PersistenceDialog />
      <ImageCropDialog />
      <HelpCenterDialog />
      <TilemapEditorDialog />
      <HistoryDialog />
      <CommandPaletteDialog />
      <PixelBootScreen
        isOpen={isBootScreenOpen}
        onComplete={() => setIsBootScreenOpen(false)}
      />
    </div>
  );
};

export default App;
