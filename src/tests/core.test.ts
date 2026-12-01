import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_CONFIG, getAppConfig, setAppConfig } from '../config/appConfig';
import {
  DEFAULT_PALETTES,
  hexToRgba,
  rgbaEquals,
  rgbaToCss,
  rgbaToHex,
} from '../core/palettes/defaultPalettes';
import { CanvasDimensionsSchema, RGBASchema } from '../core/types';
import {
  computeLocalProjectValidation,
  fetchAppMetadata,
  sanitizeProjectNameLocal,
} from '../services/tauriBridge';

describe('Configuração e Identidade Desacoplada (Seção 2.1)', () => {
  it('permite ler e reconfigurar o nome da aplicação sem alterar a lógica de domínio', () => {
    expect(getAppConfig().appName).toBe('PixelForge Studio');
    setAppConfig({ appName: 'CustomPixel Studio' });
    expect(getAppConfig().appName).toBe('CustomPixel Studio');
    setAppConfig(DEFAULT_APP_CONFIG);
    expect(getAppConfig().appName).toBe('PixelForge Studio');
  });
});

describe('Utilitários de Cores e Paletas Predefinidas (RF-054, RF-058)', () => {
  it('converte RGBA para HEX e vice-versa sem perda de precisão', () => {
    const color = { r: 245, g: 158, b: 11, a: 255 };
    const hex = rgbaToHex(color);
    expect(hex).toBe('#F59E0B');

    const parsed = hexToRgba(hex);
    expect(parsed).not.toBeNull();
    expect(rgbaEquals(color, parsed!)).toBe(true);
    expect(rgbaToCss(color)).toBe('rgba(245, 158, 11, 1)');
  });

  it('rejeita códigos HEX malformados', () => {
    expect(hexToRgba('#GGGGGG')).toBeNull();
    expect(hexToRgba('#123')).toBeNull();
  });

  it('carrega paletas padrão com cores válidas segundo RGBASchema', () => {
    expect(DEFAULT_PALETTES.length).toBeGreaterThanOrEqual(4);
    for (const palette of DEFAULT_PALETTES) {
      expect(palette.colors.length).toBeGreaterThan(0);
      for (const swatch of palette.colors) {
        expect(RGBASchema.safeParse(swatch).success).toBe(true);
      }
    }
  });
});

describe('Validação de Fronteira e Ponte Tauri (RNF-003, RNF-005, RNF-006)', () => {
  it('valida dimensões recomendadas (16x16 até 512x512) e calcula memória RGBA exata', () => {
    const res = computeLocalProjectValidation(32, 32, 3, 4);
    expect(res.valid).toBe(true);
    expect(res.tier).toBe('optimal');
    expect(res.bytesPerCel).toBe(32 * 32 * 4);
    expect(res.estimatedTotalBytes).toBe(32 * 32 * 4 * 3 * 4);
  });

  it('sinaliza high_memory acima de 512x512 e bloqueia acima de 2048x2048 ou zero', () => {
    const highMem = computeLocalProjectValidation(1024, 1024, 1, 1);
    expect(highMem.valid).toBe(true);
    expect(highMem.tier).toBe('high_memory');

    const invalidZero = computeLocalProjectValidation(0, 32, 1, 1);
    expect(invalidZero.valid).toBe(false);

    const invalidHuge = computeLocalProjectValidation(4096, 4096, 1, 1);
    expect(invalidHuge.valid).toBe(false);
    expect(CanvasDimensionsSchema.safeParse({ width: 4096, height: 32 }).success).toBe(false);
  });

  it('bloqueia path traversal e caracteres proibidos em nomes de projeto', () => {
    expect(sanitizeProjectNameLocal('../hack').ok).toBe(false);
    expect(sanitizeProjectNameLocal('pasta/projeto').ok).toBe(false);
    expect(sanitizeProjectNameLocal('pasta\\projeto').ok).toBe(false);

    const valid = sanitizeProjectNameLocal('  Guerreiro_01  ');
    expect(valid.ok).toBe(true);
    expect(valid.value).toBe('Guerreiro_01');
  });

  it('retorna metadados da aplicação validados pelo schema Zod', async () => {
    const meta = await fetchAppMetadata();
    expect(meta.formatExtension).toBe('.pxforge');
    expect(meta.formatSchemaVersion).toBe('2.0.0');
    expect(meta.offlineReady).toBe(true);
  });
});
