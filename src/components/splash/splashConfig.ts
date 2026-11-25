/**
 * Configuração Centralizada da Splash Screen Multiplataforma — PixelForge Studio
 * Direção Artística Selecionada: Proposta 1 — "Forja Vetorial & Síntese Pixel-Art do Espírito do Pixel"
 *
 * Centraliza cores (Temas Escuro "Ember & Turquoise" e Claro "Slate Clean"),
 * durações do storyboard em 5 etapas, curvas de Bézier/Motion Design,
 * parâmetros de acessibilidade e a matriz semântica 32x32 do mascote Fênix.
 */

export type SplashThemeMode = 'dark' | 'light';

export interface SplashThemePalette {
  bgBackdrop: string;
  bgCardTop: string;
  bgCardBottom: string;
  stageBg: string;
  borderPrimary: string;
  borderSubtle: string;
  accentPrimary: string;
  accentGold: string;
  accentCyan: string;
  accentSky: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  gridLine: string;
}

export const SPLASH_THEMES: Record<SplashThemeMode, SplashThemePalette> = {
  dark: {
    bgBackdrop: '#0c0812',
    bgCardTop: '#181024',
    bgCardBottom: '#0e0916',
    stageBg: '#09060e',
    borderPrimary: '#f43f5e',
    borderSubtle: '#35254d',
    accentPrimary: '#f43f5e',
    accentGold: '#fbbf24',
    accentCyan: '#06b6d4',
    accentSky: '#38bdf8',
    textPrimary: '#fff1f2',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
    gridLine: 'rgba(244, 63, 94, 0.12)',
  },
  light: {
    bgBackdrop: '#e2e8f0',
    bgCardTop: '#ffffff',
    bgCardBottom: '#f1f5f9',
    stageBg: '#120c1c',
    borderPrimary: '#e11d48',
    borderSubtle: '#cbd5e1',
    accentPrimary: '#e11d48',
    accentGold: '#d97706',
    accentCyan: '#0284c7',
    accentSky: '#0369a1',
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    textMuted: '#64748b',
    gridLine: 'rgba(225, 29, 72, 0.14)',
  },
};

export interface SplashTimingConfig {
  /** Etapa 1 (0–18%): Entrada inicial contínua com o SO e formação do escudo octogonal */
  stage1EntryEnd: number;
  /** Etapa 2 (18–56%): Guias vetoriais de simetria, eco Onion-Skin e ignição em cascata da grade de paleta */
  stage2VectorEnd: number;
  /** Etapa 3 (56–90%): Onda de varredura (Scanline Quantization) convertendo vetores em pixels 32x32 */
  stage3SynthesisEnd: number;
  /** Etapa 4 (90–100%): Consolidação do logotipo, brilho nos olhos ciano e follow-through nas fagulhas */
  stage4ConsolidationEnd: number;
  /** Duração nominal da animação completa em Cold Start (ms) — nunca bloqueia se o usuário pular */
  coldStartNominalDurationMs: number;
  /** Duração enxuta em Warm Start quando o carregamento real já está em cache (ms) */
  warmStartNominalDurationMs: number;
  /** Duração da Etapa 5 (Transição de saída suave TRANSITIONING -> COMPLETED em ms) */
  exitTransitionDurationMs: number;
  /** Tempo limite máximo (Watchdog) para operações reais antes de acionar estado TIMEOUT (ms) */
  watchdogTimeoutMs: number;
}

export const DEFAULT_SPLASH_TIMING: SplashTimingConfig = {
  stage1EntryEnd: 0.18,
  stage2VectorEnd: 0.56,
  stage3SynthesisEnd: 0.90,
  stage4ConsolidationEnd: 1.0,
  coldStartNominalDurationMs: 1100,
  warmStartNominalDurationMs: 650,
  exitTransitionDurationMs: 160,
  watchdogTimeoutMs: 8000,
};

/**
 * Curvas de Motion Design (Seção 5)
 */
export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export function easeOutQuint(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 5);
}

export function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Spring controlada sem elasticidade exagerada (overshoot máximo de 6%)
 */
export function easeOutBackControlled(t: number): number {
  const c = clamp01(t);
  const c1 = 1.15;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

/**
 * Camadas semânticas da matriz 32x32 do emblema "Espírito do Pixel"
 */
export const EMBLEM_LAYER = {
  EMPTY: 0,
  SHIELD_BG: 1,
  SHIELD_RIM: 2,
  PALETTE_GRID: 3,
  PHOENIX_WINGS: 4,
  PHOENIX_BODY_CREST: 5,
  PHOENIX_EYES_SPARKS: 6,
} as const;

export type EmblemLayerId = (typeof EMBLEM_LAYER)[keyof typeof EMBLEM_LAYER];

export interface LayeredEmblem32 {
  rgba: Uint8ClampedArray;
  layers: Uint8Array;
  paletteColumnOrder: Uint8Array;
}

/**
 * Constrói a matriz 32x32 RGBA juntamente com os metadados de camadas semânticas
 * para permitir animação progressiva Vetor -> Paleta -> Scanline Pixel Art a 60 FPS
 * sem alocações de memória durante o loop de renderização.
 */
export function buildLayeredEmblem32(): LayeredEmblem32 {
  const W = 32;
  const H = 32;
  const rgba = new Uint8ClampedArray(W * H * 4);
  const layers = new Uint8Array(W * H);
  const paletteColumnOrder = new Uint8Array(W * H);

  const setPx = (
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    layer: EmblemLayerId,
    a = 255
  ) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const idx = y * W + x;
    const i = idx * 4;
    rgba[i] = r;
    rgba[i + 1] = g;
    rgba[i + 2] = b;
    rgba[i + 3] = a;
    layers[idx] = layer;
  };

  // 1. Escudo Octogonal Obsidiana Quente (2..29, 2..29)
  for (let y = 2; y <= 29; y++) {
    for (let x = 2; x <= 29; x++) {
      const dx = Math.max(0, Math.abs(x - 15.5) - 10.5);
      const dy = Math.max(0, Math.abs(y - 15.5) - 10.5);
      if (dx + dy <= 3.5) {
        const isBorder = x === 2 || x === 29 || y === 2 || y === 29 || dx + dy >= 2.5;
        const isInnerRim = !isBorder && (x === 3 || x === 28 || y === 3 || y === 28);
        if (isBorder) {
          setPx(x, y, 244, 63, 94, EMBLEM_LAYER.SHIELD_RIM); // Coral Carmesim #F43F5E
        } else if (isInnerRim) {
          setPx(x, y, 88, 60, 128, EMBLEM_LAYER.SHIELD_RIM); // Roxo Borda #583C80
        } else {
          const checker = ((x + y) & 1) === 0 ? 6 : 0;
          setPx(x, y, 17 + checker, 11 + checker, 26 + checker, EMBLEM_LAYER.SHIELD_BG);
        }
      }
    }
  }

  // 2. Grade Isométrica de Paleta de Cores na Base (y = 22..27)
  for (let x = 9; x <= 22; x++) {
    setPx(x, 22, 6, 182, 212, EMBLEM_LAYER.PALETTE_GRID); // Turquesa #06B6D4
    setPx(x, 23, 14, 116, 144, EMBLEM_LAYER.PALETTE_GRID);
    paletteColumnOrder[22 * W + x] = Math.abs(x - 15);
    paletteColumnOrder[23 * W + x] = Math.abs(x - 15);
  }
  const paletteBlocks: readonly [number, number, number, number, number][] = [
    [7, 24, 251, 191, 36],
    [8, 24, 251, 191, 36],
    [9, 25, 245, 158, 11],
    [10, 25, 245, 158, 11],
    [11, 26, 244, 63, 94],
    [12, 26, 244, 63, 94],
    [13, 27, 6, 182, 212],
    [14, 27, 6, 182, 212],
    [17, 27, 56, 189, 248],
    [18, 27, 56, 189, 248],
    [19, 26, 244, 63, 94],
    [20, 26, 244, 63, 94],
    [21, 25, 251, 191, 36],
    [22, 25, 251, 191, 36],
    [23, 24, 6, 182, 212],
    [24, 24, 6, 182, 212],
  ];
  for (const [bx, by, br, bg, bb] of paletteBlocks) {
    setPx(bx, by, br, bg, bb, EMBLEM_LAYER.PALETTE_GRID);
    paletteColumnOrder[by * W + bx] = Math.abs(bx - 15);
  }

  // 3. Asas em Blocos de Pixel da Fênix (Espírito do Pixel)
  for (let step = 0; step < 6; step++) {
    const lx = 5 + step;
    const rx = 26 - step;
    const wy = 9 + step;
    // Penas superiores Ouro Solar (#FBBF24)
    setPx(lx, wy - 2, 254, 240, 138, EMBLEM_LAYER.PHOENIX_WINGS);
    setPx(rx, wy - 2, 254, 240, 138, EMBLEM_LAYER.PHOENIX_WINGS);
    setPx(lx, wy - 1, 251, 191, 36, EMBLEM_LAYER.PHOENIX_WINGS);
    setPx(rx, wy - 1, 251, 191, 36, EMBLEM_LAYER.PHOENIX_WINGS);
    // Penas centrais Coral Carmesim (#F43F5E)
    setPx(lx, wy, 244, 63, 94, EMBLEM_LAYER.PHOENIX_WINGS);
    setPx(rx, wy, 244, 63, 94, EMBLEM_LAYER.PHOENIX_WINGS);
    setPx(lx, wy + 1, 225, 29, 72, EMBLEM_LAYER.PHOENIX_WINGS);
    setPx(rx, wy + 1, 225, 29, 72, EMBLEM_LAYER.PHOENIX_WINGS);
    // Penas inferiores Turquesa Elétrico (#06B6D4)
    setPx(lx, wy + 2, 6, 182, 212, EMBLEM_LAYER.PHOENIX_WINGS);
    setPx(rx, wy + 2, 6, 182, 212, EMBLEM_LAYER.PHOENIX_WINGS);
  }

  // 4. Corpo, Crista de Chama e Cauda da Fênix (x = 13..18, y = 5..21)
  for (let y = 5; y <= 21; y++) {
    for (let x = 13; x <= 18; x++) {
      if (y <= 8) {
        setPx(x, y, 251, 191, 36, EMBLEM_LAYER.PHOENIX_BODY_CREST); // Crista Ouro Solar
      } else if (y <= 15) {
        setPx(x, y, 244, 63, 94, EMBLEM_LAYER.PHOENIX_BODY_CREST); // Corpo Coral
      } else {
        setPx(x, y, 225, 29, 72, EMBLEM_LAYER.PHOENIX_BODY_CREST); // Cauda Carmesim
      }
    }
  }
  // Núcleo dourado do peito
  for (let y = 13; y <= 17; y++) {
    setPx(15, y, 251, 191, 36, EMBLEM_LAYER.PHOENIX_BODY_CREST);
    setPx(16, y, 254, 240, 138, EMBLEM_LAYER.PHOENIX_BODY_CREST);
  }
  // Bico dourado
  setPx(15, 11, 254, 240, 138, EMBLEM_LAYER.PHOENIX_BODY_CREST);
  setPx(16, 11, 251, 191, 36, EMBLEM_LAYER.PHOENIX_BODY_CREST);

  // 5. Olhos Ciano Luminosos (#38BDF8 / #E0F2FE) & Fagulhas de Pixel (Follow-through)
  setPx(13, 10, 56, 189, 248, EMBLEM_LAYER.PHOENIX_EYES_SPARKS);
  setPx(14, 10, 224, 242, 254, EMBLEM_LAYER.PHOENIX_EYES_SPARKS);
  setPx(17, 10, 224, 242, 254, EMBLEM_LAYER.PHOENIX_EYES_SPARKS);
  setPx(18, 10, 56, 189, 248, EMBLEM_LAYER.PHOENIX_EYES_SPARKS);

  const sparks: readonly [number, number, number, number, number][] = [
    [8, 6, 251, 191, 36],
    [23, 6, 244, 63, 94],
    [6, 18, 6, 182, 212],
    [25, 18, 251, 191, 36],
    [11, 5, 244, 63, 94],
    [20, 5, 6, 182, 212],
  ];
  for (const [sx, sy, sr, sg, sb] of sparks) {
    setPx(sx, sy, sr, sg, sb, EMBLEM_LAYER.PHOENIX_EYES_SPARKS);
  }

  return { rgba, layers, paletteColumnOrder };
}

/**
 * Mantém compatibilidade com consumidores que utilizam apenas o buffer RGBA 32x32 plano.
 */
export function buildMasterEmblem32(): Uint8ClampedArray {
  return buildLayeredEmblem32().rgba;
}

export interface StartupModuleDefinition {
  id: 'theme_prefs' | 'storage_recovery' | 'raster_engine' | 'native_bridge';
  label: string;
  detail: string;
  weight: number;
}

export const REAL_STARTUP_MODULES: readonly StartupModuleDefinition[] = [
  {
    id: 'theme_prefs',
    label: 'Tema, Preferências & Acessibilidade',
    detail: 'Sincronizando paleta Ember & Turquoise, escala DPI e preferências de movimento...',
    weight: 20,
  },
  {
    id: 'storage_recovery',
    label: 'Armazenamento Local & Checksum CRC32',
    detail: 'Verificando integridade de snapshots locais, projetos recentes e autosave...',
    weight: 30,
  },
  {
    id: 'raster_engine',
    label: 'Motor Gráfico 2D, Buffers RGBA & Paletas',
    detail: 'Alocando buffers de composição, Onion Skin e 14 paletas + Círculo Cromático HSV...',
    weight: 30,
  },
  {
    id: 'native_bridge',
    label: 'Workspace, Timeline 2D & Ponte Nativa',
    detail: 'Ativando conversor Imagem → Pixel Art, linha do tempo e atalhos globais...',
    weight: 20,
  },
] as const;

export function getStoryboardStageInfo(normalizedProgress: number): {
  stageNumber: 1 | 2 | 3 | 4 | 5;
  badgeText: string;
  stageSummary: string;
} {
  const p = clamp01(normalizedProgress);
  if (p < DEFAULT_SPLASH_TIMING.stage1EntryEnd) {
    return {
      stageNumber: 1,
      badgeText: 'ETAPA 1/5 • ESCUDO & GRADE',
      stageSummary: 'Inicializando superfície de trabalho e eixos de precisão...',
    };
  }
  if (p < DEFAULT_SPLASH_TIMING.stage2VectorEnd) {
    return {
      stageNumber: 2,
      badgeText: 'ETAPA 2/5 • VETOR & PALETA',
      stageSummary: 'Traçando guias de simetria e ativando grade cromática...',
    };
  }
  if (p < DEFAULT_SPLASH_TIMING.stage3SynthesisEnd) {
    return {
      stageNumber: 3,
      badgeText: 'ETAPA 3/5 • SÍNTESE PIXEL 32×32',
      stageSummary: 'Quantizando geometria vetorial na matriz Espírito do Pixel...',
    };
  }
  if (p < 1) {
    return {
      stageNumber: 4,
      badgeText: 'ETAPA 4/5 • CONSOLIDAÇÃO',
      stageSummary: 'Sincronizando Linha do Tempo 2D, Onion Skin e Central de Ajuda...',
    };
  }
  return {
    stageNumber: 5,
    badgeText: 'ETAPA 5/5 • ESTÚDIO PRONTO',
    stageSummary: 'Sistema carregado com sucesso (100%) — Estúdio pronto!',
  };
}
