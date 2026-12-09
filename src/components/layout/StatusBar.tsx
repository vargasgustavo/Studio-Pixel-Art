import React from 'react';
import { Crosshair, HelpCircle, History } from 'lucide-react';
import { TOOL_I18N } from '../../core/i18n/translations';
import { TOOL_DEFINITIONS } from '../../core/types';
import { useI18n } from '../../hooks/useI18n';
import { useEditorStore } from '../../store/editorStore';

export const StatusBar: React.FC = () => {
  const { locale, tr } = useI18n();
  const statusMessage = useEditorStore((s) => s.statusMessage);
  const cursorPosition = useEditorStore((s) => s.cursorPosition);
  const activeTool = useEditorStore((s) => s.activeTool);
  const historyStats = useEditorStore((s) => s.historyStats);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const toolDef = TOOL_DEFINITIONS.find((t) => t.id === activeTool);
  const toolMeta = toolDef ? TOOL_I18N[locale][toolDef.id] : null;

  return (
    <footer className="pf-statusbar" role="contentinfo" aria-label={tr('Barra de status', 'Status bar')}>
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

        {toolDef && toolMeta && (
          <span className="pf-statusbar__metric" title={toolMeta.description}>
            <span>
              {toolMeta.label} [{toolDef.shortcut}]
            </span>
          </span>
        )}

        <span
          className="pf-statusbar__metric"
          data-testid="history-status-metric"
          title={tr('Passos disponíveis para Desfazer / Refazer', 'Available Undo / Redo steps')}
        >
          <History size={12} />
          <span>
            {tr('Desfazer', 'Undo')}: {historyStats.undoCount} · {tr('Refazer', 'Redo')}: {historyStats.redoCount}
          </span>
        </span>

        <button
          type="button"
          className="pf-mini-btn"
          onClick={() => openHelpDialog('shortcuts')}
          title={tr('Mapa de Atalhos e Ajuda (F1)', 'Shortcuts Map & Help (F1)')}
          aria-label={tr('Abrir atalhos e ajuda na barra de status', 'Open shortcuts and help from status bar')}
          style={{ padding: '1px 7px', fontSize: '10px' }}
        >
          <HelpCircle size={11} />
          <span>{tr('Ajuda (F1)', 'Help (F1)')}</span>
        </button>
      </div>
    </footer>
  );
};
