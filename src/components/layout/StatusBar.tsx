import React from 'react';
import { Cpu, Crosshair, HardDrive, HelpCircle, History } from 'lucide-react';
import { TOOL_DEFINITIONS } from '../../core/types';
import { useEditorStore } from '../../store/editorStore';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export const StatusBar: React.FC = () => {
  const statusMessage = useEditorStore((s) => s.statusMessage);
  const cursorPosition = useEditorStore((s) => s.cursorPosition);
  const activeTool = useEditorStore((s) => s.activeTool);
  const historyStats = useEditorStore((s) => s.historyStats);
  const validationInfo = useEditorStore((s) => s.validationInfo);
  const appMetadata = useEditorStore((s) => s.appMetadata);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const toolDef = TOOL_DEFINITIONS.find((t) => t.id === activeTool);

  return (
    <footer className="pf-statusbar" role="contentinfo" aria-label="Barra de status e telemetria">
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
          title="Passos e memória do CommandHistory (DirtyPatch)"
        >
          <History size={12} />
          <span>
            Histórico: {historyStats.undoCount}/{historyStats.redoCount} (
            {formatBytes(historyStats.totalBytes)})
          </span>
        </span>

        <span className="pf-statusbar__metric" title={validationInfo.message}>
          <HardDrive size={12} />
          <span>RGBA: {formatBytes(validationInfo.estimatedTotalBytes)}</span>
        </span>

        <span className="pf-statusbar__metric">
          <Cpu size={12} />
          <span>
            {appMetadata
              ? `v${appMetadata.formatSchemaVersion} (${appMetadata.platform})`
              : 'Engine Local'}
          </span>
        </span>

        <button
          type="button"
          className="pf-mini-btn"
          onClick={() => openHelpDialog('shortcuts')}
          title="Abrir Mapa de Atalhos e Central de Ajuda (F1)"
          aria-label="Abrir atalhos e ajuda na barra de status"
          style={{ padding: '1px 6px', fontSize: '10px' }}
        >
          <HelpCircle size={11} />
          <span>F1: Ajuda</span>
        </button>
      </div>
    </footer>
  );
};
