import { useEffect } from 'react';
import type { SymmetryMode } from '../core/raster/transforms';
import { useEditorStore } from '../store/editorStore';

const SYMMETRY_ORDER: readonly SymmetryMode[] = [
  'none',
  'horizontal',
  'vertical',
  'both',
  'radial4',
  'radial8',
];

export function useGlobalShortcuts(): void {
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const setBrushSize = useEditorStore((s) => s.setBrushSize);
  const setShapeFilled = useEditorStore((s) => s.setShapeFilled);
  const setSymmetryMode = useEditorStore((s) => s.setSymmetryMode);
  const swapColors = useEditorStore((s) => s.swapColors);
  const toggleGrid = useEditorStore((s) => s.toggleGrid);
  const toggleOnionSkin = useEditorStore((s) => s.toggleOnionSkin);
  const toggleRightDock = useEditorStore((s) => s.toggleRightDock);
  const toggleTimeline = useEditorStore((s) => s.toggleTimeline);
  const toggleTheme = useEditorStore((s) => s.toggleTheme);
  const zoomIn = useEditorStore((s) => s.zoomIn);
  const zoomOut = useEditorStore((s) => s.zoomOut);
  const resetViewport = useEditorStore((s) => s.resetViewport);
  const setWorkspaceMode = useEditorStore((s) => s.setWorkspaceMode);
  const togglePlayback = useEditorStore((s) => s.togglePlayback);
  const restartPlayback = useEditorStore((s) => s.restartPlayback);
  const stepFrame = useEditorStore((s) => s.stepFrame);
  const addFrame = useEditorStore((s) => s.addFrame);
  const duplicateFrame = useEditorStore((s) => s.duplicateFrame);
  const addLayer = useEditorStore((s) => s.addLayer);
  const duplicateLayer = useEditorStore((s) => s.duplicateLayer);
  const mergeLayerDown = useEditorStore((s) => s.mergeLayerDown);
  const selectLayer = useEditorStore((s) => s.selectLayer);
  const toggleLayerVisibility = useEditorStore((s) => s.toggleLayerVisibility);
  const toggleLayerLock = useEditorStore((s) => s.toggleLayerLock);
  const setNewProjectDialogOpen = useEditorStore((s) => s.setNewProjectDialogOpen);
  const setPersistenceModalOpen = useEditorStore((s) => s.setPersistenceModalOpen);
  const saveProject = useEditorStore((s) => s.saveProject);
  const setSelectionRect = useEditorStore((s) => s.setSelectionRect);
  const copySelection = useEditorStore((s) => s.copySelection);
  const cutSelection = useEditorStore((s) => s.cutSelection);
  const deleteSelection = useEditorStore((s) => s.deleteSelection);
  const pasteSelection = useEditorStore((s) => s.pasteSelection);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const clearActiveCanvas = useEditorStore((s) => s.clearActiveCanvas);
  const flipActiveTarget = useEditorStore((s) => s.flipActiveTarget);
  const rotateActiveTarget90 = useEditorStore((s) => s.rotateActiveTarget90);
  const moveActiveTargetBy = useEditorStore((s) => s.moveActiveTargetBy);
  const applyAutoOutlineToActive = useEditorStore((s) => s.applyAutoOutlineToActive);
  const setReferenceDisplayMode = useEditorStore((s) => s.setReferenceDisplayMode);
  const setReferenceSourceMode = useEditorStore((s) => s.setReferenceSourceMode);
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

      const modalState = useEditorStore.getState();

      // F11 alterna Modo Foco / Tela Zen
      if (event.key === 'F11') {
        event.preventDefault();
        modalState.toggleZenMode();
        return;
      }

      // Ctrl+K / Cmd+K sempre alterna a Paleta de Comandos Rápidos
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        modalState.setCommandPaletteOpen(!modalState.isCommandPaletteOpen);
        return;
      }

      const isAnyModalOpen =
        modalState.isCommandPaletteOpen ||
        modalState.isNewProjectDialogOpen ||
        modalState.isPersistenceModalOpen ||
        modalState.isHelpDialogOpen ||
        modalState.isTilemapEditorOpen ||
        modalState.isHistoryPanelOpen ||
        modalState.referenceImage.isCropDialogOpen;

      if (isAnyModalOpen) {
        if (event.key === 'Escape') {
          event.preventDefault();
          if (modalState.isCommandPaletteOpen) {
            modalState.setCommandPaletteOpen(false);
          } else if (modalState.isHelpDialogOpen) {
            closeHelpDialog();
          } else if (modalState.isTilemapEditorOpen) {
            modalState.setTilemapEditorOpen(false);
          } else if (modalState.isHistoryPanelOpen) {
            modalState.setHistoryPanelOpen(false);
          } else if (modalState.referenceImage.isCropDialogOpen) {
            setReferenceCropDialogOpen(false);
          } else if (modalState.isNewProjectDialogOpen) {
            setNewProjectDialogOpen(false);
          } else if (modalState.isPersistenceModalOpen) {
            setPersistenceModalOpen(false);
          }
        }
        return;
      }

      const lower = event.key.toLowerCase();

      // Atalhos com Ctrl / Cmd
      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        if (event.key === '\\') {
          event.preventDefault();
          toggleRightDock();
          return;
        }
        if (event.key === "'" || event.code === 'Quote') {
          event.preventDefault();
          toggleGrid();
          return;
        }
        if (event.key === '[' || event.code === 'BracketLeft') {
          event.preventDefault();
          setBrushSize(useEditorStore.getState().brushSize - 1);
          return;
        }
        if (event.key === ']' || event.code === 'BracketRight') {
          event.preventDefault();
          setBrushSize(useEditorStore.getState().brushSize + 1);
          return;
        }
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
        if (lower === 'a') {
          event.preventDefault();
          const st = useEditorStore.getState();
          setSelectionRect({ x: 0, y: 0, width: st.width, height: st.height });
          return;
        }
        if (lower === 'i' && event.shiftKey) {
          event.preventDefault();
          useEditorStore.getState().invertSelection();
          return;
        }
        if (lower === 'd') {
          event.preventDefault();
          clearSelection();
          return;
        }
        if (lower === 'j') {
          event.preventDefault();
          const st = useEditorStore.getState();
          duplicateLayer(st.activeLayerId);
          return;
        }
        if (lower === 'e') {
          event.preventDefault();
          const st = useEditorStore.getState();
          mergeLayerDown(st.activeLayerId);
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
        if (event.key === '+' || event.key === '=' || event.code === 'NumpadAdd') {
          event.preventDefault();
          zoomIn();
          return;
        }
        if (event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract') {
          event.preventDefault();
          zoomOut();
          return;
        }
        if (event.key === '0' || event.code === 'Numpad0') {
          event.preventDefault();
          resetViewport();
          return;
        }
        return;
      }

      // Atalhos rápidos com Alt (Frames, Camadas, Referência & Tema — 100% compatíveis com teclado PT-BR ABNT2)
      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        if (lower === 'n') {
          event.preventDefault();
          addFrame();
          return;
        }
        if (lower === 'i' && event.shiftKey) {
          event.preventDefault();
          useEditorStore.getState().invertSelection();
          return;
        }
        if (lower === 'd') {
          event.preventDefault();
          const st = useEditorStore.getState();
          duplicateFrame(st.activeFrameId);
          return;
        }
        if (lower === 'o') {
          event.preventDefault();
          applyAutoOutlineToActive(4);
          return;
        }
        if (lower === 'v') {
          event.preventDefault();
          const st = useEditorStore.getState();
          toggleLayerVisibility(st.activeLayerId);
          return;
        }
        if (lower === 'l') {
          event.preventDefault();
          const st = useEditorStore.getState();
          toggleLayerLock(st.activeLayerId);
          return;
        }
        if (lower === 't') {
          event.preventDefault();
          toggleTheme();
          return;
        }
        if (lower === 'p') {
          event.preventDefault();
          useEditorStore.getState().togglePixelPerfect();
          return;
        }
        if (lower === 'm') {
          event.preventDefault();
          useEditorStore.getState().toggleTilemapMode();
          return;
        }
        if (lower === 'i') {
          event.preventDefault();
          useEditorStore.getState().toggleIsometricGrid();
          return;
        }
        if (lower === 'a') {
          event.preventDefault();
          const st = useEditorStore.getState();
          if (st.referenceImage.hasReference) {
            if (event.shiftKey) {
              st.startAnimatedReferenceAutoDraw();
            } else {
              st.drawReferenceToCanvas();
            }
          }
          return;
        }
        if (lower === 'r') {
          event.preventDefault();
          const st = useEditorStore.getState();
          if (st.referenceImage.hasReference) {
            setReferenceDisplayMode(
              st.referenceImage.displayMode === 'off' ? 'both' : 'off'
            );
          }
          return;
        }
        if (lower === 'w') {
          event.preventDefault();
          const st = useEditorStore.getState();
          if (st.referenceImage.hasReference) {
            const order = ['side_by_side', 'underlay', 'both'] as const;
            const cur = order.indexOf(
              st.referenceImage.displayMode === 'off'
                ? 'both'
                : st.referenceImage.displayMode
            );
            const next = order[(cur + 1) % order.length] ?? 'both';
            setReferenceDisplayMode(next);
          }
          return;
        }
        if (lower === 'q') {
          event.preventDefault();
          const st = useEditorStore.getState();
          if (st.referenceImage.hasReference) {
            setReferenceSourceMode(
              st.referenceImage.sourceMode === 'pixelated' ? 'original' : 'pixelated'
            );
          }
          return;
        }
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          stepFrame('prev');
          return;
        }
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          stepFrame('next');
          return;
        }
        return;
      }

      if (event.key === 'Tab') {
        const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
        const isWorkspaceSurface =
          !activeEl ||
          activeEl === document.body ||
          activeEl === document.documentElement ||
          activeEl.tagName === 'CANVAS';
        if (!event.shiftKey && isWorkspaceSurface) {
          event.preventDefault();
          toggleRightDock();
        }
        return;
      }

      // Deslocamento 1px (ou 4px com Shift) quando ferramenta Mover ou Seleção está ativa,
      // ou navegação entre Frames/Camadas quando nenhuma seleção está ativa
      if (
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight' ||
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown'
      ) {
        const st = useEditorStore.getState();
        const step = event.shiftKey ? 4 : 1;
        if (st.activeTool === 'move' || st.selectionRect !== null) {
          event.preventDefault();
          const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
          const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
          moveActiveTargetBy(dx, dy);
          return;
        }
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          stepFrame('prev');
          return;
        }
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          stepFrame('next');
          return;
        }
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          const curIdx = st.layers.findIndex((l) => l.id === st.activeLayerId);
          if (curIdx >= 0 && st.layers.length > 1) {
            const nextIdx =
              event.key === 'ArrowUp'
                ? Math.max(0, curIdx - 1)
                : Math.min(st.layers.length - 1, curIdx + 1);
            const targetLayer = st.layers[nextIdx];
            if (targetLayer) {
              selectLayer(targetLayer.id);
            }
          }
          return;
        }
      }

      // Atalhos ergonômicos com Shift (100% compatíveis com ABNT2 sem dead keys)
      if (event.shiftKey) {
        if (lower === 'n') {
          event.preventDefault();
          addLayer();
          return;
        }
        if (lower === 'g') {
          event.preventDefault();
          toggleGrid();
          return;
        }
        if (lower === 't') {
          event.preventDefault();
          toggleTimeline();
          return;
        }
        if (lower === 'o') {
          event.preventDefault();
          applyAutoOutlineToActive(4);
          return;
        }
      }

      // Compatibilidade física ABNT2 para [ e ] (pincel) e Backquote (timeline)
      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        if (event.code === 'BracketLeft' && event.key !== '[') {
          setBrushSize(useEditorStore.getState().brushSize - 1);
          return;
        }
        if (event.code === 'BracketRight' && event.key !== ']') {
          setBrushSize(useEditorStore.getState().brushSize + 1);
          return;
        }
        if (event.code === 'Backquote' && event.key !== '`' && event.key !== '~') {
          toggleTimeline();
          return;
        }
      }

      const key = event.key.toUpperCase();
      switch (key) {
        case 'B':
        case 'P':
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
        case 'D':
          setActiveTool('gradient');
          break;
        case 'L':
          setActiveTool('line');
          break;
        case 'C':
          setActiveTool('curve');
          break;
        case 'U':
          setActiveTool('rectangle');
          break;
        case 'O':
          setActiveTool('ellipse');
          break;
        case 'Y':
          setActiveTool('polygon');
          break;
        case 'T':
          setActiveTool('text');
          break;
        case 'M':
          setActiveTool('select_rect');
          break;
        case 'Q':
          setActiveTool('lasso');
          break;
        case 'W':
          setActiveTool('magic_wand');
          break;
        case 'V':
          setActiveTool('move');
          break;
        case 'X':
          swapColors();
          break;
        case 'F': {
          const st = useEditorStore.getState();
          setShapeFilled(!st.shapeFilled);
          break;
        }
        case 'S': {
          const st = useEditorStore.getState();
          const idx = SYMMETRY_ORDER.indexOf(st.symmetryMode);
          const nextMode = SYMMETRY_ORDER[(idx + 1) % SYMMETRY_ORDER.length] ?? 'none';
          setSymmetryMode(nextMode);
          break;
        }
        case 'H': {
          flipActiveTarget(event.shiftKey ? 'vertical' : 'horizontal');
          break;
        }
        case 'R': {
          rotateActiveTarget90(event.shiftKey ? 'ccw' : 'cw');
          break;
        }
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
        case '`':
        case '~':
          toggleTimeline();
          break;
        case 'K':
          toggleOnionSkin();
          break;
        case '+':
        case '=':
          zoomIn();
          break;
        case '-':
        case '_':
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
        case 'ENTER': {
          // Não sequestra Enter quando um botão ou link interativo está focado
          if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) {
            return;
          }
          event.preventDefault();
          togglePlayback();
          break;
        }
        case 'HOME':
          event.preventDefault();
          restartPlayback();
          break;
        case ',':
        case '<':
          stepFrame('prev');
          break;
        case '.':
        case '>':
          stepFrame('next');
          break;
        case 'DELETE':
        case 'BACKSPACE': {
          const st = useEditorStore.getState();
          event.preventDefault();
          if (st.selectionRect !== null) {
            deleteSelection();
          } else {
            clearActiveCanvas();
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
    addFrame,
    addLayer,
    applyAutoOutlineToActive,
    clearActiveCanvas,
    clearSelection,
    closeGuidedTour,
    closeHelpDialog,
    copySelection,
    cutSelection,
    deleteSelection,
    duplicateFrame,
    duplicateLayer,
    flipActiveTarget,
    mergeLayerDown,
    moveActiveTargetBy,
    openHelpDialog,
    pasteSelection,
    redo,
    rejectAssistantProposal,
    resetViewport,
    restartPlayback,
    rotateActiveTarget90,
    saveProject,
    selectLayer,
    setActiveTool,
    setBrushSize,
    setNewProjectDialogOpen,
    setPersistenceModalOpen,
    setReferenceCropDialogOpen,
    setReferenceDisplayMode,
    setReferenceSourceMode,
    setSelectionRect,
    setShapeFilled,
    setSymmetryMode,
    setWorkspaceMode,
    stepFrame,
    swapColors,
    toggleGrid,
    toggleLayerLock,
    toggleLayerVisibility,
    toggleOnionSkin,
    togglePlayback,
    toggleRightDock,
    toggleTheme,
    toggleTimeline,
    undo,
    zoomIn,
    zoomOut,
  ]);
}
