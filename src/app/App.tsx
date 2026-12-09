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
      data-testid="pixelforge-workspace"
    >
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
