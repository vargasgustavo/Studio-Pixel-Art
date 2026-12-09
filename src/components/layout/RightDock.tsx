import React, { useRef } from 'react';
import {
  HelpCircle,
  ImagePlus,
  Layers,
  Palette,
  PanelRightClose,
  Sparkles,
} from 'lucide-react';
import type { RightDockTab } from '../../store/slices/types';
import { useI18n } from '../../hooks/useI18n';
import { useEditorStore } from '../../store/editorStore';
import { AnimationPreviewPanel } from '../canvas/AnimationPreviewPanel';
import { LayerPanel } from '../layers/LayerPanel';
import { PalettePanel } from '../palette/PalettePanel';
import { AssistantPanel } from '../assistants/AssistantPanel';
import { ImageReferenceCard } from '../assistants/ImageReferenceCard';

const DOCK_TABS: {
  id: RightDockTab;
  labelPt: string;
  labelEn: string;
  icon: React.ReactNode;
  hintPt: string;
  hintEn: string;
}[] = [
  {
    id: 'palettes',
    labelPt: 'Cores',
    labelEn: 'Colors',
    icon: <Palette size={12} />,
    hintPt: 'Paleta de cores, círculo cromático e substituir cor',
    hintEn: 'Color palette, color wheel and color replace',
  },
  {
    id: 'layers',
    labelPt: 'Camadas',
    labelEn: 'Layers',
    icon: <Layers size={12} />,
    hintPt: 'Camadas, opacidade, modos de mesclagem e prévia',
    hintEn: 'Layers, opacity, blend modes and live preview',
  },
  {
    id: 'reference',
    labelPt: 'Foto→Pixel',
    labelEn: 'Photo→Px',
    icon: <ImagePlus size={12} />,
    hintPt: 'Converter imagem real, auto-desenhar e paleta #HEX',
    hintEn: 'Convert real image, auto-draw and #HEX palette',
  },
  {
    id: 'assistant',
    labelPt: 'Assist.',
    labelEn: 'Assist',
    icon: <Sparkles size={12} />,
    hintPt: 'Silhuetas, acabamento, animação e diagnóstico',
    hintEn: 'Silhouettes, finishing filters, animation and diagnostics',
  },
];

export const RightDock: React.FC = () => {
  const { tr } = useI18n();
  const dockRef = useRef<HTMLElement | null>(null);
  const rightDockTab = useEditorStore((s) => s.rightDockTab);
  const rightDockCollapsed = useEditorStore((s) => s.rightDockCollapsed);
  const frames = useEditorStore((s) => s.frames);
  const workspaceMode = useEditorStore((s) => s.workspaceMode);
  const hasReference = useEditorStore((s) => s.referenceImage.hasReference);
  const setRightDockTab = useEditorStore((s) => s.setRightDockTab);
  const toggleRightDock = useEditorStore((s) => s.toggleRightDock);
  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);

  const handleSelectTab = (tab: RightDockTab) => {
    setRightDockTab(tab);
    if (dockRef.current && typeof dockRef.current.scrollTo === 'function') {
      dockRef.current.scrollTo({ top: 0 });
    }
  };

  const showPreviewInLayers = frames.length > 1 || workspaceMode === 'animate';

  return (
    <aside
      ref={dockRef}
      className="pf-right-dock"
      aria-label="Painéis laterais de cores, camadas, foto para pixel e assistentes"
      style={{ display: rightDockCollapsed ? 'none' : undefined }}
    >
      {/* Navegação Limpa por 4 Abas Focadas (1 painel por vez) */}
      <div className="pf-right-dock__nav" role="tablist" aria-label="Abas do inspetor lateral">
        {DOCK_TABS.map((tab) => {
          const active = rightDockTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`right-dock-tab-${tab.id}`}
              className={`pf-dock-filter-btn ${active ? 'pf-dock-filter-btn--active' : ''}`}
              onClick={() => handleSelectTab(tab.id)}
              title={tr(tab.hintPt, tab.hintEn)}
            >
              {tab.icon}
              <span>{tr(tab.labelPt, tab.labelEn)}</span>
              {tab.id === 'reference' && hasReference && (
                <span className="pf-dock-dot" aria-hidden="true" />
              )}
            </button>
          );
        })}

        <button
          type="button"
          className="pf-mini-btn"
          onClick={() =>
            openHelpDialog(rightDockTab === 'reference' ? 'image_conversion' : 'layers_palette')
          }
          title="Ajuda sobre este painel (F1)"
          aria-label="Ajuda contextual do painel lateral"
          style={{ padding: '2px 4px', flexShrink: 0 }}
        >
          <HelpCircle size={12} />
        </button>

        <button
          type="button"
          className="pf-mini-btn"
          onClick={toggleRightDock}
          title="Recolher painel lateral (Tab)"
          aria-label="Recolher painel lateral"
          style={{ padding: '2px 4px', flexShrink: 0 }}
        >
          <PanelRightClose size={12} />
        </button>
      </div>

      {/* 1. Aba Cores (Padrão) */}
      <div
        className="pf-right-dock__section"
        style={{ display: rightDockTab === 'palettes' ? 'block' : 'none' }}
      >
        <PalettePanel />
      </div>

      {/* 2. Aba Camadas (+ Preview quando animando) */}
      <div
        className="pf-right-dock__section"
        style={{ display: rightDockTab === 'layers' ? 'block' : 'none' }}
      >
        {showPreviewInLayers && <AnimationPreviewPanel />}
        <LayerPanel />
      </div>

      {/* 3. Aba Foto → Pixel Art */}
      <div
        className="pf-right-dock__section"
        style={{ display: rightDockTab === 'reference' ? 'block' : 'none' }}
      >
        <ImageReferenceCard />
      </div>

      {/* 4. Aba Assistentes */}
      <div
        className="pf-right-dock__section pf-right-dock__section--assist"
        style={{ display: rightDockTab === 'assistant' ? 'block' : 'none' }}
      >
        <AssistantPanel />
      </div>
    </aside>
  );
};
