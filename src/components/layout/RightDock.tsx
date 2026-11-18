import React, { useRef, useState } from 'react';
import { AnimationPreviewPanel } from '../canvas/AnimationPreviewPanel';
import { LayerPanel } from '../layers/LayerPanel';
import { PalettePanel } from '../palette/PalettePanel';
import { AssistantPanel } from '../assistants/AssistantPanel';

type DockFilter = 'all' | 'studio' | 'assist';

export const RightDock: React.FC = () => {
  const [dockFilter, setDockFilter] = useState<DockFilter>('all');
  const dockRef = useRef<HTMLElement | null>(null);

  const handleSelectFilter = (next: DockFilter) => {
    setDockFilter(next);
    if (dockRef.current && typeof dockRef.current.scrollTo === 'function') {
      dockRef.current.scrollTo({ top: 0 });
    }
  };

  const showStudio = dockFilter === 'all' || dockFilter === 'studio';
  const showAssist = dockFilter === 'all' || dockFilter === 'assist';

  return (
    <aside
      ref={dockRef}
      className="pf-right-dock"
      aria-label="Painéis laterais de preview, camadas, paletas e assistente"
    >
      <div className="pf-right-dock__nav" role="group" aria-label="Filtro rápido do inspetor">
        <button
          type="button"
          className={`pf-dock-filter-btn ${dockFilter === 'all' ? 'pf-dock-filter-btn--active' : ''}`}
          onClick={() => handleSelectFilter('all')}
          title="Exibir todos os painéis do inspetor"
        >
          Completo
        </button>
        <button
          type="button"
          className={`pf-dock-filter-btn ${dockFilter === 'studio' ? 'pf-dock-filter-btn--active' : ''}`}
          onClick={() => handleSelectFilter('studio')}
          title="Focar em Preview, Camadas e Paleta de Cores"
        >
          Camadas & Cor
        </button>
        <button
          type="button"
          className={`pf-dock-filter-btn ${dockFilter === 'assist' ? 'pf-dock-filter-btn--active' : ''}`}
          onClick={() => handleSelectFilter('assist')}
          title="Focar nos Assistentes Inteligentes, IA e Diagnósticos"
        >
          Assistentes
        </button>
      </div>

      <div
        className="pf-right-dock__section"
        style={{ display: showStudio ? 'block' : 'none' }}
      >
        <AnimationPreviewPanel />
      </div>
      <div
        className="pf-right-dock__section"
        style={{ display: showStudio ? 'block' : 'none' }}
      >
        <LayerPanel />
      </div>
      <div
        className="pf-right-dock__section"
        style={{ display: showStudio ? 'block' : 'none' }}
      >
        <PalettePanel />
      </div>
      <div
        className="pf-right-dock__section pf-right-dock__section--assist"
        style={{ display: showAssist ? 'block' : 'none' }}
      >
        <AssistantPanel />
      </div>
    </aside>
  );
};
