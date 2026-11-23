import { useEffect } from 'react';
import { useEditorStore } from '../store/editorStore';

export function useGlobalShortcuts(): void {
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const setBrushSize = useEditorStore((s) => s.setBrushSize);
  const swapColors = useEditorStore((s) => s.swapColors);
  const toggleGrid = useEditorStore((s) => s.toggleGrid);
  const toggleOnionSkin = useEditorStore((s) => s.toggleOnionSkin);
  const zoomIn = useEditorStore((s) => s.zoomIn);
  const zoomOut = useEditorStore((s) => s.zoomOut);
  const resetViewport = useEditorStore((s) => s.resetViewport);
  const setWorkspaceMode = useEditorStore((s) => s.setWorkspaceMode);
  const togglePlayback = useEditorStore((s) => s.togglePlayback);
  const restartPlayback = useEditorStore((s) => s.restartPlayback);
  const stepFrame = useEditorStore((s) => s.stepFrame);
  const setNewProjectDialogOpen = useEditorStore((s) => s.setNewProjectDialogOpen);
  const setPersistenceModalOpen = useEditorStore((s) => s.setPersistenceModalOpen);
  const saveProject = useEditorStore((s) => s.saveProject);
  const copySelection = useEditorStore((s) => s.copySelection);
  const cutSelection = useEditorStore((s) => s.cutSelection);
  const pasteSelection = useEditorStore((s) => s.pasteSelection);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const moveActiveTargetBy = useEditorStore((s) => s.moveActiveTargetBy);
  const rejectAssistantProposal = useEditorStore((s) => s.rejectAssistantProposal);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);
  const closeHelpDialog = useEditorStore((s) => s.closeHelpDialog);
  const closeGuidedTour = useEditorStore((s) => s.closeGuidedTour);
  const setReferenceCropDialogOpen = useEditorStore((s) => s.setReferenceCropDialogOpen);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        if (event.key === 'Escape') {
          target.blur();
        }
        return;
      }

      const lower = event.key.toLowerCase();

      if (event.ctrlKey || event.metaKey) {
        if (lower === 'n') {
          event.preventDefault();
          setNewProjectDialogOpen(true);
          return;
        }
        if (lower === 's') {
          event.preventDefault();
          void saveProject();
          return;
        }
        if (lower === 'o') {
          event.preventDefault();
          setPersistenceModalOpen(true);
          return;
        }
        if (lower === 'c') {
          event.preventDefault();
          copySelection();
          return;
        }
        if (lower === 'x') {
          event.preventDefault();
          cutSelection();
          return;
        }
        if (lower === 'v') {
          event.preventDefault();
          pasteSelection();
          return;
        }
        if (lower === 'z' && event.shiftKey) {
          event.preventDefault();
          redo();
          return;
        }
        if (lower === 'z') {
          event.preventDefault();
          undo();
          return;
        }
        if (lower === 'y') {
          event.preventDefault();
          redo();
          return;
        }
        return;
      }

      if (event.altKey) {
        return;
      }

      // Deslocamento 1px com setas quando ferramenta Mover ou Seleção está ativa
      if (
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight' ||
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown'
      ) {
        const st = useEditorStore.getState();
        if (st.activeTool === 'move' || st.selectionRect !== null) {
          event.preventDefault();
          const dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
          const dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
          moveActiveTargetBy(dx, dy);
          return;
        }
      }

      const key = event.key.toUpperCase();
      switch (key) {
        case 'B':
          setActiveTool('pencil');
          break;
        case 'E':
          setActiveTool('eraser');
          break;
        case 'I':
          setActiveTool('eyedropper');
          break;
        case 'G':
          setActiveTool('fill');
          break;
        case 'L':
          setActiveTool('line');
          break;
        case 'U':
          setActiveTool('rectangle');
          break;
        case 'O':
          setActiveTool('ellipse');
          break;
        case 'M':
          setActiveTool('select_rect');
          break;
        case 'V':
          setActiveTool('move');
          break;
        case 'X':
          swapColors();
          break;
        case '[':
          setBrushSize(useEditorStore.getState().brushSize - 1);
          break;
        case ']':
          setBrushSize(useEditorStore.getState().brushSize + 1);
          break;
        case '#':
        case "'":
          toggleGrid();
          break;
        case 'K':
          toggleOnionSkin();
          break;
        case '+':
        case '=':
          zoomIn();
          break;
        case '-':
          zoomOut();
          break;
        case '0':
          resetViewport();
          break;
        case '1':
          setWorkspaceMode('draw');
          break;
        case '2':
          setWorkspaceMode('animate');
          break;
        case '3':
          setWorkspaceMode('assist');
          break;
        case 'ENTER':
          event.preventDefault();
          togglePlayback();
          break;
        case 'HOME':
          event.preventDefault();
          restartPlayback();
          break;
        case ',':
          stepFrame('prev');
          break;
        case '.':
          stepFrame('next');
          break;
        case 'DELETE':
        case 'BACKSPACE': {
          const st = useEditorStore.getState();
          if (st.selectionRect !== null) {
            event.preventDefault();
            cutSelection();
          }
          break;
        }
        case 'F1':
        case '?': {
          event.preventDefault();
          openHelpDialog();
          break;
        }
        case 'ESCAPE': {
          const st = useEditorStore.getState();
          if (st.isHelpDialogOpen) {
            closeHelpDialog();
          } else if (st.isGuidedTourOpen) {
            closeGuidedTour();
          } else if (st.referenceImage.isCropDialogOpen) {
            setReferenceCropDialogOpen(false);
          } else if (st.isNewProjectDialogOpen) {
            setNewProjectDialogOpen(false);
          } else if (st.isPersistenceModalOpen) {
            setPersistenceModalOpen(false);
          } else if (st.hasAssistantProposal) {
            rejectAssistantProposal();
          } else {
            clearSelection();
          }
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    clearSelection,
    closeGuidedTour,
    closeHelpDialog,
    copySelection,
    cutSelection,
    moveActiveTargetBy,
    openHelpDialog,
    pasteSelection,
    redo,
    rejectAssistantProposal,
    resetViewport,
    restartPlayback,
    saveProject,
    setActiveTool,
    setBrushSize,
    setNewProjectDialogOpen,
    setPersistenceModalOpen,
    setReferenceCropDialogOpen,
    setWorkspaceMode,
    stepFrame,
    swapColors,
    toggleGrid,
    toggleOnionSkin,
    togglePlayback,
    undo,
    zoomIn,
    zoomOut,
  ]);
}
