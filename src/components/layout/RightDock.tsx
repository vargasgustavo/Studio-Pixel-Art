import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, PanelRightClose } from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';
import { AnimationPreviewPanel } from '../canvas/AnimationPreviewPanel';
import { LayerPanel } from '../layers/LayerPanel';
import { PalettePanel } from '../palette/PalettePanel';
import { AssistantPanel } from '../assistants/AssistantPanel';
import { ImageReferenceCard } from '../assistants/ImageReferenceCard';

type DockFilter = 'all' | 'studio' | 'assist';

export const RightDock: React.FC = () => {
  const [dockFilter, setDockFilter] = useState<DockFilter>('all');
  const dockRef = useRef<HTMLElement | null>(null);
  const workspaceMode = useEditorStore((s) => s.workspaceMode);
  const rightDockTab = useEditorStore((s) => s.rightDockTab);
  const rightDockCollapsed = useEditorStore((s) => s.rightDockCollapsed);
  const toggleRightDock = useEditorStore((s) => s.toggleRightDock);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  useEffect(() => {
    if (workspaceMode === 'assist' || rightDockTab === 'assistant') {
      setDockFilter((prev) => (prev === 'studio' ? 'assist' : prev));
    }
  }, [workspaceMode, rightDockTab]);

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
      style={{ display: rightDockCollapsed ? 'none' : undefined }}
    >
      <div className="pf-right-dock__nav" role="group" aria-label="Filtro rápido do inspetor">
        <button
          type="button"
          className={`pf-dock-filter-btn ${dockFilter === 'all' ? 'pf-dock-filter-btn--active' : ''}`}
          onClick={() => handleSelectFilter('all')}
          title="Exibir todos os painéis do inspetor com Imagem Real -> Pixel Art em destaque no topo"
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
          title="Focar em Conversão de Imagem Real, Assistentes Inteligentes e IA"
        >
          Assistentes
        </button>
        <button
          type="button"
          className="pf-mini-btn"
          onClick={() =>
            openHelpDialog(dockFilter === 'assist' ? 'image_conversion' : 'layers_palette')
          }
          title="Explicação detalhada sobre os painéis laterais (F1)"
          aria-label="Ajuda contextual do painel lateral"
          style={{ padding: '2px 5px' }}
        >
          <HelpCircle size={12} />
        </button>
        <button
          type="button"
          className="pf-mini-btn"
          onClick={toggleRightDock}
          title="Recolher painel lateral para ampliar o quadro de desenho"
          aria-label="Recolher painel lateral"
          style={{ padding: '2px 5px' }}
        >
          <PanelRightClose size={12} />
        </button>
      </div>

      {/* 1. DESTAQUE EM PRIMEIRO LUGAR na aba Completo (e Assistentes): Imagem Real -> Pixel Art & Referência */}
      <div
        className="pf-right-dock__section"
        style={{ display: showAssist ? 'block' : 'none' }}
      >
        <ImageReferenceCard />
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
