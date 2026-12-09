import React from 'react';
import { Camera, Eye, History, X } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { getCommandHistory, useEditorStore } from '../../store/editorStore';

export const HistoryDialog: React.FC = () => {
  const { tr } = useI18n();
  const isOpen = useEditorStore((s) => s.isHistoryPanelOpen);
  const setHistoryPanelOpen = useEditorStore((s) => s.setHistoryPanelOpen);
  const historyStats = useEditorStore((s) => s.historyStats);
  const isComparingBefore = useEditorStore((s) => s.isComparingBefore);
  const jumpToHistoryIndex = useEditorStore((s) => s.jumpToHistoryIndex);
  const captureCompareBaselineNow = useEditorStore((s) => s.captureCompareBaselineNow);
  const setComparingBefore = useEditorStore((s) => s.setComparingBefore);

  if (!isOpen) return null;

  void historyStats;
  const timeline = getCommandHistory().getTimeline();

  return (
    <div
      className="pf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={tr('Histórico Visual e Comparador Antes/Depois', 'Visual History & Before/After Comparator')}
      data-testid="history-visual-dialog"
    >
      <div className="pf-modal" style={{ width: '440px' }}>
        <div className="pf-modal__header">
          <div className="pf-modal__title-wrap">
            <History size={16} />
            <h2 className="pf-modal__title">
              {tr(`Histórico Visual (${timeline.entries.length} passos)`, `Visual History (${timeline.entries.length} steps)`)}
            </h2>
          </div>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => setHistoryPanelOpen(false)}
            aria-label={tr('Fechar Histórico Visual', 'Close Visual History')}
          >
            <X size={15} />
          </button>
        </div>

        <div className="pf-modal__body">
          {/* Comparador Antes / Depois */}
          <div className="pf-assistant-card">
            <div className="pf-assistant-card__title">
              <Eye size={14} />
              <span>{tr('Comparador Antes / Depois (Foto A/B)', 'Before / After Comparator (A/B Snapshot)')}</span>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                style={{ flex: 1 }}
                onClick={captureCompareBaselineNow}
                data-testid="capture-before-snapshot-btn"
              >
                <Camera size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                {tr('Marcar Estado "Antes"', 'Save "Before" State')}
              </button>
              <button
                type="button"
                className={`pf-btn ${isComparingBefore ? 'pf-btn--primary' : 'pf-btn--ghost'}`}
                style={{ flex: 1 }}
                onClick={() => setComparingBefore(!isComparingBefore)}
                data-testid="toggle-compare-before-btn"
              >
                {isComparingBefore ? tr('Vendo: ANTES', 'Viewing: BEFORE') : tr('Comparar Antes', 'Compare Before')}
              </button>
            </div>
          </div>

          <div
            style={{
              maxHeight: '300px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <button
              type="button"
              className={`pf-layer-item ${timeline.activeIndex === -1 ? 'pf-layer-item--active' : ''}`}
              onClick={() => jumpToHistoryIndex(-1)}
              style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
              data-testid="history-jump-initial"
            >
              <span className="pf-layer-item__name">{tr('0. Estado Inicial', '0. Initial State')}</span>
              <span className="pf-layer-item__meta">{tr('Base', 'Base')}</span>
            </button>
            {timeline.entries.map((entry) => {
              const isCurrent = entry.index === timeline.activeIndex;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className={`pf-layer-item ${isCurrent ? 'pf-layer-item--active' : ''}`}
                  onClick={() => jumpToHistoryIndex(entry.index)}
                  data-testid={`history-step-${entry.index}`}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    cursor: 'pointer',
                    opacity: entry.applied ? 1 : 0.55,
                  }}
                >
                  <span className="pf-layer-item__name">
                    {entry.index + 1}. {entry.label}
                  </span>
                  <span className="pf-layer-item__meta">
                    {isCurrent ? tr('Atual', 'Current') : entry.applied ? tr('Aplicado', 'Applied') : tr('Refazer', 'Redo')}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pf-modal__footer">
            <button
              type="button"
              className="pf-btn pf-btn--ghost"
              onClick={() => setHistoryPanelOpen(false)}
            >
              {tr('Fechar', 'Close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
