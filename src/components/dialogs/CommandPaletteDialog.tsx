import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Command, Search, X } from 'lucide-react';
import {
  BUILTIN_STAMP_LIBRARY,
  RETRO_CONSOLE_PROFILES,
} from '../../core/raster/studioV35Engines';
import { TOOL_DEFINITIONS } from '../../core/types';
import { useI18n } from '../../hooks/useI18n';
import { useEditorStore } from '../../store/editorStore';

interface CommandItem {
  id: string;
  category: string;
  label: string;
  keywords: string;
  shortcut?: string;
  run: () => void;
}

export const CommandPaletteDialog: React.FC = () => {
  const { tr } = useI18n();
  const isOpen = useEditorStore((s) => s.isCommandPaletteOpen);
  const setOpen = useEditorStore((s) => s.setCommandPaletteOpen);
  const palettes = useEditorStore((s) => s.palettes);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [isOpen]);

  const commands = useMemo<CommandItem[]>(() => {
    const st = useEditorStore.getState();
    const list: CommandItem[] = [];

    // 1. Ferramentas
    for (const tool of TOOL_DEFINITIONS) {
      list.push({
        id: `tool-${tool.id}`,
        category: tr('Ferramenta', 'Tool'),
        label: tool.label,
        keywords: `${tool.id} ${tool.label} ${tool.description} ${tool.shortcut}`.toLowerCase(),
        shortcut: tool.shortcut,
        run: () => st.setActiveTool(tool.id),
      });
    }

    // 2. Acabamento & Filtros Pro
    list.push(
      {
        id: 'fx-selout',
        category: tr('Acabamento', 'Finishing'),
        label: tr('Contorno Colorido Inteligente (Selout)', 'Smart Colored Outline (Selout)'),
        keywords: 'selout outline contorno colorido hue shift acabamento',
        run: () => {
          st.applySelectiveOutlineToActive();
        },
      },
      {
        id: 'fx-drop-shadow',
        category: tr('Acabamento', 'Finishing'),
        label: tr('Sombra Projetada (Drop Shadow)', 'Drop Shadow'),
        keywords: 'drop shadow sombra filtro',
        run: () => {
          st.applyQuickFinishFilter('drop_shadow');
        },
      },
      {
        id: 'fx-glow',
        category: tr('Acabamento', 'Finishing'),
        label: tr('Brilho Neon (Glow)', 'Neon Glow'),
        keywords: 'glow brilho neon aura filtro',
        run: () => {
          st.applyQuickFinishFilter('glow');
        },
      },
      {
        id: 'fx-double-outline',
        category: tr('Acabamento', 'Finishing'),
        label: tr('Contorno Duplo (Double Outline)', 'Double Outline'),
        keywords: 'double outline contorno duplo sticker',
        run: () => {
          st.applyQuickFinishFilter('double_outline');
        },
      },
      {
        id: 'fx-clean-orphans',
        category: tr('Acabamento', 'Finishing'),
        label: tr('Limpar Órfãos & Jaggies', 'Clean Orphans & Jaggies'),
        keywords: 'clean limpar orfaos jaggies polir',
        run: () => {
          st.cleanActiveOrphansAndJaggies();
        },
      }
    );

    // 3. Efeitos de Combate FX (Timeline)
    list.push(
      {
        id: 'combat-hit-flash',
        category: tr('Combate FX', 'Combat FX'),
        label: tr('Gerar Hit-Flash (Piscada de Dano)', 'Generate Hit-Flash (Damage Flash)'),
        keywords: 'combat fx hit flash dano piscada animacao',
        run: () => {
          st.applyCombatFxPreset('hit_flash');
        },
      },
      {
        id: 'combat-dash',
        category: tr('Combate FX', 'Combat FX'),
        label: tr('Gerar Rastro de Dash (Afterimage)', 'Generate Dash Afterimage Trail'),
        keywords: 'combat fx dash afterimage rastro velocidade',
        run: () => {
          st.applyCombatFxPreset('dash_afterimage');
        },
      },
      {
        id: 'combat-shake',
        category: tr('Combate FX', 'Combat FX'),
        label: tr('Gerar Tremor de Impacto (Screen Shake)', 'Generate Impact Shake'),
        keywords: 'combat fx shake tremor impacto golpe',
        run: () => {
          st.applyCombatFxPreset('impact_shake');
        },
      },
      {
        id: 'combat-smear',
        category: tr('Combate FX', 'Combat FX'),
        label: tr('Gerar Arco de Golpe (Sword Smear)', 'Generate Attack Arc (Sword Smear)'),
        keywords: 'combat fx smear espada corte slash',
        run: () => {
          st.applyCombatFxPreset('sword_smear');
        },
      }
    );

    // 4. Modos de Tinta & Carimbos
    list.push({
      id: 'ink-spray',
      category: tr('Pincel', 'Brush'),
      label: tr('Ativar Tinta Spray / Aerógrafo', 'Enable Pixel Spray / Airbrush'),
      keywords: 'spray aerografo airbrush textura pincel',
      run: () => {
        st.setActiveTool('pencil');
        st.clearCustomBrush();
        st.setBrushInkMode('spray');
      },
    });
    for (const stamp of BUILTIN_STAMP_LIBRARY) {
      list.push({
        id: `stamp-${stamp.id}`,
        category: tr('Carimbo', 'Stamp'),
        label: `${tr('Carimbo', 'Stamp')}: ${tr(stamp.labelPt, stamp.labelEn)}`,
        keywords: `carimbo stamp ${stamp.labelPt} ${stamp.labelEn} ${stamp.id}`.toLowerCase(),
        run: () => st.selectBuiltinStamp(stamp.id),
      });
    }

    // 5. Visualização & Desafio Retrô
    list.push(
      {
        id: 'view-zen-mode',
        category: tr('Visualizar', 'View'),
        label: tr('Alternar Modo Foco / Tela Zen', 'Toggle Zen Focus Mode'),
        keywords: 'zen foco tela cheia fullscreen distrações',
        shortcut: 'F11',
        run: () => st.toggleZenMode(),
      },
      {
        id: 'ink-live-outline',
        category: tr('Pincel', 'Brush'),
        label: tr('Ativar Pincel de Contorno ao Vivo', 'Enable Live Outline Brush'),
        keywords: 'contorno live outline borda pincel',
        run: () => {
          st.setActiveTool('pencil');
          st.clearCustomBrush();
          st.setBrushInkMode('live_outline');
        },
      },
      {
        id: 'ink-color-eraser',
        category: tr('Pincel', 'Brush'),
        label: tr('Ativar Borracha por Cor (Apaga só Primária)', 'Enable Color Eraser (Primary Only)'),
        keywords: 'borracha cor color eraser limpar rascunho',
        run: () => {
          st.setActiveTool('pencil');
          st.clearCustomBrush();
          st.setBrushInkMode('color_eraser');
        },
      },
      {
        id: 'vfx-rain',
        category: tr('Clima VFX', 'Weather VFX'),
        label: tr('Gerar Camada de Chuva em Loop', 'Generate Seamless Rain Layer'),
        keywords: 'chuva rain clima ambiente vfx animacao',
        run: () => {
          st.generateAmbientVfxLayer('rain');
        },
      },
      {
        id: 'exp-showcase',
        category: tr('Exportar', 'Export'),
        label: tr('Exportar Ficha Showcase / Portfólio (.PNG)', 'Export Portfolio Showcase Card (.PNG)'),
        keywords: 'showcase ficha portfolio card instagram discord exportar',
        run: () => {
          void st.exportShowcaseCardPng();
        },
      },
      {
        id: 'view-value-check',
        category: tr('Visualizar', 'View'),
        label: tr('Alternar Value Check (Escala de Cinza P&B)', 'Toggle Value Check (Grayscale B&W)'),
        keywords: 'value check grayscale preto branco cinza contraste',
        run: () => st.toggleValueCheckMode(),
      },
      {
        id: 'view-grid',
        category: tr('Visualizar', 'View'),
        label: tr('Alternar Grade de Pixels', 'Toggle Pixel Grid'),
        keywords: 'grade grid pixels',
        shortcut: 'Shift+G',
        run: () => st.toggleGrid(),
      },
      {
        id: 'view-tilemap-editor',
        category: tr('Mapa', 'Tilemap'),
        label: tr('Abrir Editor de Mapa de Blocos (Auto-Tile)', 'Open Tilemap Painter (Auto-Tile)'),
        keywords: 'tilemap mapa blocos auto tile 9-slice',
        run: () => st.setTilemapEditorOpen(true),
      },
      {
        id: 'view-theme',
        category: tr('Aparência', 'Appearance'),
        label: tr('Alternar Tema Claro / Escuro', 'Toggle Light / Dark Theme'),
        keywords: 'tema theme claro escuro dark light',
        shortcut: 'Alt+T',
        run: () => st.toggleTheme(),
      },
      {
        id: 'view-locale',
        category: tr('Idioma', 'Language'),
        label: tr('Alternar Idioma (PT-BR ↔ EN-US)', 'Switch Language (PT-BR ↔ EN-US)'),
        keywords: 'idioma language portugues english ingles',
        run: () => st.toggleLocale(),
      }
    );

    for (const profile of RETRO_CONSOLE_PROFILES) {
      list.push({
        id: `retro-${profile.id}`,
        category: tr('Desafio Retrô', 'Retro Challenge'),
        label: tr(profile.labelPt, profile.labelEn),
        keywords: `retro console desafio ${profile.id} ${profile.labelPt} ${profile.labelEn}`.toLowerCase(),
        run: () => st.setRetroConsoleProfile(profile.id),
      });
    }

    // 6. Exportação Pro
    list.push(
      {
        id: 'exp-ico',
        category: tr('Exportar', 'Export'),
        label: tr('Exportar Ícone Windows (.ICO Multi-Res)', 'Export Windows Icon (.ICO Multi-Res)'),
        keywords: 'exportar ico icone windows favicon',
        run: () => {
          void st.exportWindowsIco();
        },
      },
      {
        id: 'exp-emotes',
        category: tr('Exportar', 'Export'),
        label: tr('Abrir Exportação (Emotes, SVG, CSS, Código)', 'Open Export Modal (Emotes, SVG, CSS, Code)'),
        keywords: 'exportar emotes twitch discord svg css codigo arduino pico8',
        shortcut: 'Ctrl+O',
        run: () => st.setPersistenceModalOpen(true),
      },
      {
        id: 'proj-new',
        category: tr('Projeto', 'Project'),
        label: tr('Novo Projeto / Templates Prontos', 'New Project / Starter Templates'),
        keywords: 'novo projeto template rpg icone emote tile',
        shortcut: 'Ctrl+N',
        run: () => st.setNewProjectDialogOpen(true),
      }
    );

    // 7. Paletas
    for (const pal of palettes.slice(0, 12)) {
      list.push({
        id: `pal-${pal.id}`,
        category: tr('Paleta', 'Palette'),
        label: `${tr('Paleta', 'Palette')}: ${pal.name}`,
        keywords: `paleta palette cor ${pal.name}`.toLowerCase(),
        run: () => st.setActivePalette(pal.id),
      });
    }

    return list;
  }, [palettes, tr]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 16);
    const terms = q.split(/\s+/).filter(Boolean);
    return commands
      .filter((item) => {
        const hay = `${item.category} ${item.label} ${item.keywords}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 18);
  }, [commands, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const executeItem = (item: CommandItem | undefined) => {
    if (!item) return;
    setOpen(false);
    item.run();
  };

  return (
    <div
      className="pf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={tr('Busca Rápida de Comandos', 'Quick Command Palette')}
      data-testid="command-palette-dialog"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
      style={{ alignItems: 'flex-start', paddingTop: '10vh', zIndex: 1200 }}
    >
      <div
        className="pf-modal"
        style={{
          width: 'min(560px, 92vw)',
          maxHeight: '72vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          padding: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            borderBottom: '1px solid var(--pf-border-subtle)',
          }}
        >
          <Search size={16} style={{ color: 'var(--pf-accent)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((prev) =>
                  filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
                );
              } else if (e.key === 'Enter') {
                e.preventDefault();
                executeItem(filtered[selectedIndex]);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setOpen(false);
              }
            }}
            placeholder={tr(
              'Buscar ferramenta, Selout, Combate FX, Spray, Retro, Exportar...',
              'Search tool, Selout, Combat FX, Spray, Retro, Export...'
            )}
            data-testid="command-palette-input"
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--pf-text-primary)',
              fontSize: '13.5px',
            }}
          />
          <kbd className="pf-kbd">Esc</kbd>
          <button
            type="button"
            className="pf-icon-action"
            onClick={() => setOpen(false)}
            aria-label={tr('Fechar', 'Close')}
          >
            <X size={14} />
          </button>
        </div>

        <div
          style={{
            overflowY: 'auto',
            padding: '6px',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
          }}
          data-testid="command-palette-list"
        >
          {filtered.length === 0 ? (
            <div
              style={{
                padding: '20px',
                textAlign: 'center',
                color: 'var(--pf-text-muted)',
                fontSize: '12px',
              }}
            >
              {tr('Nenhum comando encontrado para esta busca.', 'No commands matched your search.')}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`command-item-${item.id}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => executeItem(item)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    width: '100%',
                    textAlign: 'left',
                    padding: '7px 10px',
                    borderRadius: '6px',
                    border: active ? '1px solid var(--pf-accent)' : '1px solid transparent',
                    background: active ? 'var(--pf-accent-soft)' : 'transparent',
                    color: 'var(--pf-text-primary)',
                    cursor: 'pointer',
                    fontSize: '12.5px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      background: 'var(--pf-bg-surface)',
                      color: 'var(--pf-text-secondary)',
                      minWidth: '78px',
                      textAlign: 'center',
                    }}
                  >
                    {item.category}
                  </span>
                  <span style={{ flex: 1, fontWeight: active ? 600 : 400 }}>{item.label}</span>
                  {item.shortcut && <kbd className="pf-kbd">{item.shortcut}</kbd>}
                </button>
              );
            })
          )}
        </div>

        <div
          style={{
            padding: '6px 12px',
            borderTop: '1px solid var(--pf-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: 'var(--pf-text-muted)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Command size={12} />
            {tr('↑↓ navegar · Enter executar · Esc fechar', '↑↓ navigate · Enter run · Esc close')}
          </span>
          <span>{filtered.length} {tr('comandos', 'commands')}</span>
        </div>
      </div>
    </div>
  );
};
