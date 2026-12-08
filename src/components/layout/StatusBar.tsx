import React from 'react';
import { Crosshair, HelpCircle, History } from 'lucide-react';
import { TOOL_DEFINITIONS } from '../../core/types';
import { useEditorStore } from '../../store/editorStore';

export const StatusBar: React.FC = () => {
  const statusMessage = useEditorStore((s) => s.statusMessage);
  const cursorPosition = useEditorStore((s) => s.cursorPosition);
  const activeTool = useEditorStore((s) => s.activeTool);
  const historyStats = useEditorStore((s) => s.historyStats);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const toolDef = TOOL_DEFINITIONS.find((t) => t.id === activeTool);

  return (
    <footer className="pf-statusbar" role="contentinfo" aria-label="Barra de status">
      <div className="pf-statusbar__left">
        <span className="pf-statusbar__msg">{statusMessage}</span>
      </div>

      <div className="pf-statusbar__right">
        <span className="pf-statusbar__metric" data-testid="cursor-coordinates">
          <Crosshair size={12} />
          <span>
            {cursorPosition ? `X: ${cursorPosition.x}, Y: ${cursorPosition.y}` : 'X: --, Y: --'}
          </span>
        </span>

        {toolDef && (
          <span className="pf-statusbar__metric" title={toolDef.description}>
            <span>
              {toolDef.label} [{toolDef.shortcut}]
            </span>
          </span>
        )}

        <span
          className="pf-statusbar__metric"
          data-testid="history-status-metric"
          title="Passos disponíveis para Desfazer / Refazer"
        >
          <History size={12} />
          <span>
            Desfazer: {historyStats.undoCount} · Refazer: {historyStats.redoCount}
          </span>
        </span>

        <button
          type="button"
          className="pf-mini-btn"
          onClick={() => openHelpDialog('shortcuts')}
          title="Mapa de Atalhos e Ajuda (F1)"
          aria-label="Abrir atalhos e ajuda na barra de status"
          style={{ padding: '1px 7px', fontSize: '10px' }}
        >
          <HelpCircle size={11} />
          <span>Ajuda (F1)</span>
        </button>
      </div>
    </footer>
  );
};
