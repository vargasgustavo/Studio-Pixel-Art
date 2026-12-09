import { z } from 'zod';

export const RGBASchema = z.object({
  r: z.number().int().min(0).max(255),
  g: z.number().int().min(0).max(255),
  b: z.number().int().min(0).max(255),
  a: z.number().int().min(0).max(255),
});

export type RGBA = z.infer<typeof RGBASchema>;

export const CanvasDimensionsSchema = z.object({
  width: z.number().int().min(1).max(2048),
  height: z.number().int().min(1).max(2048),
});

export type CanvasDimensions = z.infer<typeof CanvasDimensionsSchema>;

export const AppMetadataSchema = z.object({
  productName: z.string(),
  version: z.string(),
  formatExtension: z.string(),
  formatSchemaVersion: z.string(),
  platform: z.string(),
  arch: z.string(),
  maxRecommendedDimension: z.number().int().positive(),
  maxHardDimension: z.number().int().positive(),
  offlineReady: z.boolean(),
});

export type AppMetadata = z.infer<typeof AppMetadataSchema>;

export const ProjectValidationResultSchema = z.object({
  valid: z.boolean(),
  width: z.number().int().nonnegative(),
  height: z.number().int().nonnegative(),
  bytesPerCel: z.number().nonnegative(),
  estimatedTotalBytes: z.number().nonnegative(),
  tier: z.enum(['optimal', 'high_memory', 'invalid']),
  message: z.string(),
});

export type ProjectValidationResult = z.infer<typeof ProjectValidationResultSchema>;

export type WorkspaceMode = 'draw' | 'animate' | 'assist';
export type ThemeMode = 'dark' | 'light';
export type ColorMode = 'rgba' | 'indexed';

export type ToolId =
  | 'pencil'
  | 'eraser'
  | 'eyedropper'
  | 'line'
  | 'curve'
  | 'rectangle'
  | 'ellipse'
  | 'polygon'
  | 'fill'
  | 'gradient'
  | 'text'
  | 'select_rect'
  | 'lasso'
  | 'magic_wand'
  | 'move';

export interface ToolDefinition {
  id: ToolId;
  label: string;
  shortcut: string;
  category: 'draw' | 'shape' | 'select';
  description: string;
}

export interface LayerSummary {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  alphaLocked?: boolean;
  clippingMask?: boolean;
  groupId?: string | null;
  opacity: number; // 0..100
  blendMode: 'normal' | 'multiply' | 'add' | 'overlay';
  linkedAcrossFrames?: boolean;
  pivotX?: number | null;
  pivotY?: number | null;
}

export interface FrameSummary {
  id: string;
  index: number;
  durationMs: number;
  tag?: string;
}

export interface PalettePreset {
  id: string;
  name: string;
  author: string;
  license: string;
  colors: RGBA[];
}

export interface CanvasPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  category: string;
}

export interface Point2D {
  x: number;
  y: number;
}

export const CANVAS_PRESETS: readonly CanvasPreset[] = [
  { id: '16x16', label: '16 × 16', width: 16, height: 16, category: 'Ícone / Micro Sprite' },
  { id: '32x32', label: '32 × 32', width: 32, height: 32, category: 'Personagem Clássico' },
  { id: '40x56', label: '40 × 56', width: 40, height: 56, category: 'Sprite Vertical / Carta' },
  { id: '64x64', label: '64 × 64', width: 64, height: 64, category: 'Personagem Detalhado' },
  { id: '128x128', label: '128 × 128', width: 128, height: 128, category: 'Boss / Retrato' },
  { id: '256x256', label: '256 × 256', width: 256, height: 256, category: 'Cena / Props' },
  { id: '512x512', label: '512 × 512', width: 512, height: 512, category: 'Atlas / Cenário' },
  { id: '1920x1080', label: '1920 × 1080', width: 1920, height: 1080, category: 'Tela Full HD (16:9)' },
] as const;

export const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    id: 'pencil',
    label: 'Lápis Pixel',
    shortcut: 'B',
    category: 'draw',
    description: 'Desenha pixels nítidos na camada ativa (RF-022)',
  },
  {
    id: 'eraser',
    label: 'Borracha',
    shortcut: 'E',
    category: 'draw',
    description: 'Limpa pixels restaurando transparência RGBA (RF-023)',
  },
  {
    id: 'eyedropper',
    label: 'Conta-gotas',
    shortcut: 'I',
    category: 'draw',
    description: 'Captura a cor exata do pixel sob o cursor (RF-024)',
  },
  {
    id: 'fill',
    label: 'Balde de Preenchimento',
    shortcut: 'G',
    category: 'draw',
    description: 'Preenche área contígua de mesma cor (com tolerância configurável)',
  },
  {
    id: 'gradient',
    label: 'Gradiente Pixel Art',
    shortcut: 'D',
    category: 'draw',
    description: 'Gradiente Linear ou Radial com Dithering Bayer ou Sólido',
  },
  {
    id: 'line',
    label: 'Linha Reta',
    shortcut: 'L',
    category: 'shape',
    description: 'Traça linha pixel-perfect pelo algoritmo de Bresenham',
  },
  {
    id: 'curve',
    label: 'Curva Bézier / Arco',
    shortcut: 'C',
    category: 'shape',
    description: 'Desenha arco / curva Bézier quadrática pixelada com curvatura ajustável',
  },
  {
    id: 'rectangle',
    label: 'Retângulo',
    shortcut: 'U',
    category: 'shape',
    description: 'Desenha retângulo alinhado à grade de pixels (RF-026)',
  },
  {
    id: 'ellipse',
    label: 'Elipse',
    shortcut: 'O',
    category: 'shape',
    description: 'Desenha elipse rasterizada simétrica (RF-027)',
  },
  {
    id: 'polygon',
    label: 'Polígono Livre',
    shortcut: 'Y',
    category: 'shape',
    description: 'Desenha polígonos livres (contorno ou preenchido)',
  },
  {
    id: 'text',
    label: 'Texto Pixel Art',
    shortcut: 'T',
    category: 'draw',
    description: 'Carimba texto em fonte bitmap 3×5 ou 5×7 com contorno/sombra',
  },
  {
    id: 'select_rect',
    label: 'Seleção Retangular',
    shortcut: 'M',
    category: 'select',
    description: 'Delimita região retangular para edição isolada ou Carimbo',
  },
  {
    id: 'lasso',
    label: 'Laço Livre',
    shortcut: 'Q',
    category: 'select',
    description: 'Seleciona área orgânica desenhando um contorno livre',
  },
  {
    id: 'magic_wand',
    label: 'Varinha Mágica',
    shortcut: 'W',
    category: 'select',
    description: 'Seleciona região conectada de mesma cor em 1 clique',
  },
  {
    id: 'move',
    label: 'Mover Conteúdo',
    shortcut: 'V',
    category: 'select',
    description: 'Desloca pixels da camada ou seleção em coordenadas inteiras',
  },
] as const;
