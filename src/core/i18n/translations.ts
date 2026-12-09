export type AppLocale = 'pt-BR' | 'en-US';

const LOCALE_STORAGE_KEY = 'studio-pixel-art-locale';

export function loadSavedLocale(): AppLocale {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'en-US' || saved === 'pt-BR') {
        return saved;
      }
    }
  } catch {
    // Fallback seguro em ambientes restritos / testes
  }
  return 'pt-BR';
}

export function saveLocale(locale: AppLocale): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  } catch {
    // Ignora erro de storage
  }
}

/**
 * Helper bilíngue direto (Português do Brasil / English US).
 * Garante 100% de cobertura sem chaves faltantes e fácil manutenção.
 */
export function trLocale(locale: AppLocale, ptBr: string, enUs: string): string {
  return locale === 'en-US' ? enUs : ptBr;
}

export interface LocalizedToolMeta {
  label: string;
  description: string;
}

export const TOOL_I18N: Record<
  AppLocale,
  Record<
    | 'pencil'
    | 'eraser'
    | 'eyedropper'
    | 'fill'
    | 'gradient'
    | 'line'
    | 'curve'
    | 'rectangle'
    | 'ellipse'
    | 'polygon'
    | 'text'
    | 'select_rect'
    | 'lasso'
    | 'magic_wand'
    | 'move',
    LocalizedToolMeta
  >
> = {
  'pt-BR': {
    pencil: { label: 'Lápis', description: 'Desenha pixels com precisão (1px–16px)' },
    eraser: { label: 'Borracha', description: 'Apaga pixels para transparência' },
    eyedropper: { label: 'Conta-gotas', description: 'Captura a cor do canvas ou da referência' },
    fill: { label: 'Balde de Tinta', description: 'Preenche área contígua de mesma cor' },
    gradient: { label: 'Gradiente', description: 'Gradiente linear ou radial com pontilhado Bayer' },
    line: { label: 'Linha', description: 'Traça linha reta pixelada' },
    curve: { label: 'Curva', description: 'Traça curva/arco Bézier pixelado' },
    rectangle: { label: 'Retângulo', description: 'Desenha retângulo (contorno ou preenchido)' },
    ellipse: { label: 'Elipse', description: 'Desenha círculo/elipse pixelada' },
    polygon: { label: 'Polígono', description: 'Desenha polígono livre fechado' },
    text: { label: 'Texto Pixel', description: 'Carimba texto com fontes bitmap 3×5 ou 5×7' },
    select_rect: { label: 'Seleção', description: 'Seleciona uma região retangular' },
    lasso: { label: 'Laço Livre', description: 'Seleciona região irregular a mão livre' },
    magic_wand: { label: 'Varinha Mágica', description: 'Seleciona área conectada de mesma cor' },
    move: { label: 'Mover', description: 'Move os pixels da seleção ou da camada' },
  },
  'en-US': {
    pencil: { label: 'Pencil', description: 'Draw crisp pixels (1px–16px)' },
    eraser: { label: 'Eraser', description: 'Erase pixels to transparency' },
    eyedropper: { label: 'Eyedropper', description: 'Sample color from canvas or reference' },
    fill: { label: 'Paint Bucket', description: 'Flood fill contiguous matching area' },
    gradient: { label: 'Gradient', description: 'Linear or radial gradient with Bayer dither' },
    line: { label: 'Line', description: 'Draw a crisp pixel line' },
    curve: { label: 'Curve', description: 'Draw a pixel quadratic Bézier arc' },
    rectangle: { label: 'Rectangle', description: 'Draw rectangle (outline or filled)' },
    ellipse: { label: 'Ellipse', description: 'Draw pixel circle or ellipse' },
    polygon: { label: 'Polygon', description: 'Draw a freehand closed polygon' },
    text: { label: 'Pixel Text', description: 'Stamp bitmap text with 3×5 or 5×7 fonts' },
    select_rect: { label: 'Select', description: 'Select a rectangular area' },
    lasso: { label: 'Lasso Select', description: 'Freehand irregular polygon selection' },
    magic_wand: { label: 'Magic Wand', description: 'Select connected pixels of similar color' },
    move: { label: 'Move', description: 'Move selected pixels or active layer' },
  },
};

export function blendModeLabel(
  locale: AppLocale,
  mode: 'normal' | 'multiply' | 'add' | 'overlay'
): string {
  if (locale === 'en-US') {
    switch (mode) {
      case 'multiply':
        return 'Multiply';
      case 'add':
        return 'Add';
      case 'overlay':
        return 'Overlay';
      default:
        return 'Normal';
    }
  }
  switch (mode) {
    case 'multiply':
      return 'Multiplicar';
    case 'add':
      return 'Adicionar';
    case 'overlay':
      return 'Sobrepor';
    default:
      return 'Normal';
  }
}
