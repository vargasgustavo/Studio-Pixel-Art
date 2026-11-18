import React, { useEffect, useState } from 'react';
import { TopMenuBar } from '../components/layout/TopMenuBar';
import { ToolBar } from '../components/tools/ToolBar';
import { CanvasViewport } from '../components/canvas/CanvasViewport';
import { RightDock } from '../components/layout/RightDock';
import { TimelinePanel } from '../components/timeline/TimelinePanel';
import { StatusBar } from '../components/layout/StatusBar';
import { NewProjectDialog } from '../components/dialogs/NewProjectDialog';
import { PersistenceDialog } from '../components/dialogs/PersistenceDialog';
import { PixelBootScreen } from '../components/splash/PixelBootScreen';
import { useGlobalShortcuts } from '../hooks/useGlobalShortcuts';
import { useEditorStore } from '../store/editorStore';

export const App: React.FC = () => {
  useGlobalShortcuts();

  const initializeNativeContext = useEditorStore((s) => s.initializeNativeContext);
  const workspaceMode = useEditorStore((s) => s.workspaceMode);
  const theme = useEditorStore((s) => s.theme);
  const [isBootScreenOpen, setIsBootScreenOpen] = useState(true);

  useEffect(() => {
    void initializeNativeContext();
  }, [initializeNativeContext]);

  return (
    <div
      className="pf-workspace"
      data-theme={theme}
      data-workspace-mode={workspaceMode}
      data-testid="pixelforge-workspace"
    >
      <TopMenuBar onReplayBoot={() => setIsBootScreenOpen(true)} />

      <main className="pf-workspace__main">
        <ToolBar />
        <CanvasViewport />
        <RightDock />
      </main>

      <TimelinePanel />
      <StatusBar />
      <NewProjectDialog />
      <PersistenceDialog />
      <PixelBootScreen
        isOpen={isBootScreenOpen}
        onComplete={() => setIsBootScreenOpen(false)}
      />
    </div>
  );
};

export default App;
