import {
  generateParametricSilhouette,
  type SilhouetteCategory,
  type SilhouettePoseVariant,
} from '../assistants/creationAssistant';
import {
  createSpriteDocument,
  getOrCreateCel,
  type AnimationTagModel,
  type SpriteDocument,
} from '../document/spriteDocument';
import { DEFAULT_PALETTES } from '../palettes/defaultPalettes';
import type { FrameSummary, LayerSummary } from '../types';

export interface ProjectTemplateAsset {
  id: string;
  name: string;
  category: 'Personagem' | 'Criatura' | 'Cenário' | 'VFX';
  description: string;
  width: number;
  height: number;
  paletteId: string;
  silhouetteSeed?: {
    category: SilhouetteCategory;
    poseVariant: SilhouettePoseVariant;
    colorRegions: boolean;
  };
  layers: LayerSummary[];
  frames: FrameSummary[];
  tags: AnimationTagModel[];
}

export const PROJECT_TEMPLATE_LIBRARY: readonly ProjectTemplateAsset[] = [
  {
    id: 'tpl-rpg-hero-32',
    name: 'Guerreiro RPG (32×32)',
    category: 'Personagem',
    description: 'Estrutura para herói medieval com camadas para Arma, Corpo e Sombra.',
    width: 32,
    height: 32,
    paletteId: 'pf-medieval-16',
    silhouetteSeed: {
      category: 'humanoid',
      poseVariant: 'heroic',
      colorRegions: true,
    },
    layers: [
      {
        id: 'layer-tpl-weapon',
        name: 'Arma & Efeitos',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      },
      {
        id: 'layer-tpl-body',
        name: 'Personagem Base',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      },
      {
        id: 'layer-tpl-shadow',
        name: 'Sombra no Chão',
        visible: true,
        locked: false,
        opacity: 60,
        blendMode: 'normal',
      },
    ],
    frames: [
      { id: 'f-tpl-1', index: 0, durationMs: 120, tag: 'idle' },
      { id: 'f-tpl-2', index: 1, durationMs: 120, tag: 'idle' },
    ],
    tags: [
      { id: 't-idle', name: 'idle', fromFrameIndex: 0, toFrameIndex: 1, direction: 'forward' },
    ],
  },
  {
    id: 'tpl-platformer-16',
    name: 'Herói Plataforma (16×16)',
    category: 'Personagem',
    description: 'Sprite compacto 16×16 ideal para jogos de plataforma retrô.',
    width: 16,
    height: 16,
    paletteId: 'pf-forge-16',
    silhouetteSeed: {
      category: 'humanoid',
      poseVariant: 'compact',
      colorRegions: true,
    },
    layers: [
      {
        id: 'layer-plat-main',
        name: 'Personagem',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      },
    ],
    frames: [{ id: 'f-plat-1', index: 0, durationMs: 100, tag: 'idle' }],
    tags: [
      { id: 't-plat-idle', name: 'idle', fromFrameIndex: 0, toFrameIndex: 0, direction: 'forward' },
    ],
  },
  {
    id: 'tpl-boss-64',
    name: 'Criatura / Boss (64×64)',
    category: 'Criatura',
    description: 'Canvas amplo 64×64 com separação de membros frontais, corpo e fundo.',
    width: 64,
    height: 64,
    paletteId: 'pf-cyber-12',
    silhouetteSeed: {
      category: 'creature',
      poseVariant: 'standard',
      colorRegions: true,
    },
    layers: [
      {
        id: 'layer-boss-front',
        name: 'Cabeça & Garras',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      },
      {
        id: 'layer-boss-torso',
        name: 'Corpo Principal',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      },
    ],
    frames: [{ id: 'f-boss-1', index: 0, durationMs: 140, tag: 'idle' }],
    tags: [
      { id: 't-boss-idle', name: 'idle', fromFrameIndex: 0, toFrameIndex: 0, direction: 'forward' },
    ],
  },
  {
    id: 'tpl-prop-tree-32',
    name: 'Vegetação / Prop (32×32)',
    category: 'Cenário',
    description: 'Template para árvores, baús e objetos de cenário.',
    width: 32,
    height: 32,
    paletteId: 'pf-forge-16',
    silhouetteSeed: {
      category: 'tree',
      poseVariant: 'standard',
      colorRegions: true,
    },
    layers: [
      {
        id: 'layer-prop-canopy',
        name: 'Copa / Topo',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      },
      {
        id: 'layer-prop-trunk',
        name: 'Base / Tronco',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'normal',
      },
    ],
    frames: [{ id: 'f-prop-1', index: 0, durationMs: 150 }],
    tags: [],
  },
] as const;

/**
 * Instancia um SpriteDocument completo a partir de um template da biblioteca (RF-010).
 */
export function instantiateDocumentFromTemplate(
  template: ProjectTemplateAsset,
  customName?: string
): SpriteDocument {
  const doc = createSpriteDocument({
    name: customName?.trim() || template.name.replace(/\s+/g, '_'),
    width: template.width,
    height: template.height,
    paletteId: template.paletteId,
    initialLayers: template.layers,
    initialFrames: template.frames,
  });

  doc.tags = template.tags.map((t) => ({ ...t }));

  if (template.silhouetteSeed) {
    const palette =
      DEFAULT_PALETTES.find((p) => p.id === template.paletteId) ?? DEFAULT_PALETTES[0]!;
    const targetLayerId =
      doc.layers.length > 1 ? doc.layers[1]!.id : (doc.layers[0]?.id ?? '');
    const firstFrameId = doc.frames[0]?.id ?? '';

    if (targetLayerId && firstFrameId) {
      const generated = generateParametricSilhouette(template.width, template.height, {
        category: template.silhouetteSeed.category,
        poseVariant: template.silhouetteSeed.poseVariant,
        widthRatio: 0.65,
        heightRatio: 0.8,
        colorRegions: template.silhouetteSeed.colorRegions,
        baseColor: palette.colors[0] ?? { r: 245, g: 158, b: 11, a: 255 },
        paletteColors: palette.colors,
      });

      const cel = getOrCreateCel(doc, targetLayerId, firstFrameId);
      cel.buffer.data.set(generated.data);
    }
  }

  return doc;
}
