import 'dart:math' as math;
import 'dart:typed_data';

import 'pixel_buffer.dart';
import 'png_spritesheet_exporter.dart';
import 'studio_v33_engines.dart';

// ============================================================================
// 1. SELOUT (CONTORNO COLORIDO INTELIGENTE COM HUE-SHIFTING)
// ============================================================================

class _HslColor {
  final double h;
  final double s;
  final double l;
  const _HslColor(this.h, this.s, this.l);
}

_HslColor _rgbToHsl(int r, int g, int b) {
  final rn = r / 255.0;
  final gn = g / 255.0;
  final bn = b / 255.0;
  final maxC = math.max(rn, math.max(gn, bn));
  final minC = math.min(rn, math.min(gn, bn));
  final l = (maxC + minC) / 2.0;
  double h = 0.0;
  double s = 0.0;
  if (maxC != minC) {
    final d = maxC - minC;
    s = l > 0.5 ? d / (2.0 - maxC - minC) : d / (maxC + minC);
    if (maxC == rn) {
      h = (gn - bn) / d + (gn < bn ? 6.0 : 0.0);
    } else if (maxC == gn) {
      h = (bn - rn) / d + 2.0;
    } else {
      h = (rn - gn) / d + 4.0;
    }
    h *= 60.0;
  }
  return _HslColor(h, s, l);
}

RGBA _hslToRgb(double h, double s, double l, int a) {
  final hh = ((h % 360.0) + 360.0) % 360.0;
  final ss = s.clamp(0.0, 1.0);
  final ll = l.clamp(0.0, 1.0);
  final c = (1.0 - (2.0 * ll - 1.0).abs()) * ss;
  final x = c * (1.0 - (((hh / 60.0) % 2.0) - 1.0).abs());
  final m = ll - c / 2.0;
  double rn = 0, gn = 0, bn = 0;
  if (hh < 60) {
    rn = c;
    gn = x;
  } else if (hh < 120) {
    rn = x;
    gn = c;
  } else if (hh < 180) {
    gn = c;
    bn = x;
  } else if (hh < 240) {
    gn = x;
    bn = c;
  } else if (hh < 300) {
    rn = x;
    bn = c;
  } else {
    rn = c;
    bn = x;
  }
  return RGBA(
    ((rn + m) * 255.0).round().clamp(0, 255),
    ((gn + m) * 255.0).round().clamp(0, 255),
    ((bn + m) * 255.0).round().clamp(0, 255),
    a,
  );
}

RGBA _computeSeloutColorFromNeighbor(RGBA neighbor, double darkenFactor, double hueShiftDeg) {
  final hsl = _rgbToHsl(neighbor.r, neighbor.g, neighbor.b);
  final targetBlue = 250.0;
  final diff = ((targetBlue - hsl.h + 540.0) % 360.0) - 180.0;
  final shift = diff.clamp(-hueShiftDeg, hueShiftDeg);
  final nextH = (hsl.h + shift + 360.0) % 360.0;
  final nextS = math.min(0.92, hsl.s + 0.14);
  final nextL = math.max(0.08, hsl.l * (1.0 - darkenFactor));
  return _hslToRgb(nextH, nextS, nextL, 255);
}

// ============================================================================
// 2. CARIMBOS PRONTOS & SPRAY
// ============================================================================

enum BuiltinStampCategory { rpg, nature, ui }

class BuiltinStampPreset {
  final String id;
  final BuiltinStampCategory category;
  final String labelPt;
  final String labelEn;
  final Map<String, String> palette;
  final List<String> pattern;

  const BuiltinStampPreset({
    required this.id,
    required this.category,
    required this.labelPt,
    required this.labelEn,
    required this.palette,
    required this.pattern,
  });
}

const List<BuiltinStampPreset> kBuiltinStampLibrary = [
  BuiltinStampPreset(
    id: 'heart',
    category: BuiltinStampCategory.rpg,
    labelPt: 'Coração RPG',
    labelEn: 'RPG Heart',
    palette: {
      'o': '#3B0A18',
      's': '#881337',
      'm': '#BE123C',
      'b': '#F43F5E',
      'h': '#FB7185',
      'w': '#FFF1F2',
    },
    pattern: [
      '..oooo...oooo..',
      '.obbbbo.obbbbo.',
      'obwhhhbobbbbbbo',
      'obwhhhbbhbbbbbo',
      'obhbbbbbbbbbbso',
      'obbbbbbbbbbbmso',
      '.obbbbbbbbbmso.',
      '..obbbbbbbmso..',
      '...obbbbbmso...',
      '....obbbmso....',
      '.....obmso.....',
      '......oso......',
      '.......o.......',
    ],
  ),
  BuiltinStampPreset(
    id: 'sword',
    category: BuiltinStampCategory.rpg,
    labelPt: 'Espada Heroica',
    labelEn: 'Hero Sword',
    palette: {
      'o': '#1E1B2E',
      's': '#475569',
      'm': '#64748B',
      'b': '#94A3B8',
      'h': '#CBD5E1',
      'w': '#F8FAFC',
      'a': '#F59E0B',
      'd': '#78350F',
    },
    pattern: [
      '...........ooo.',
      '..........owhbo',
      '.........owhbmo',
      '........owhbmo.',
      '.......owhbmo..',
      '......owhbmo...',
      '..oo.owhbmo....',
      '..oaowhbmo.....',
      '...oahbmo......',
      '....oamo.......',
      '...odaao.......',
      '..odao.oao.....',
      '.odao...oo.....',
      '.oao...........',
      '.oo............',
    ],
  ),
  BuiltinStampPreset(
    id: 'potion',
    category: BuiltinStampCategory.rpg,
    labelPt: 'Poção Mágica',
    labelEn: 'Magic Potion',
    palette: {
      'o': '#1E1B4B',
      's': '#4C1D95',
      'm': '#6D28D9',
      'b': '#8B5CF6',
      'h': '#C4B5FD',
      'w': '#FFFFFF',
      'a': '#BAE6FD',
      'd': '#B45309',
    },
    pattern: [
      '....ooooo....',
      '....odddo....',
      '...ooaaaoo...',
      '....oaaoo....',
      '....oaaao....',
      '...oawaaao...',
      '..oawbbbaao..',
      '.oawhhbbbbao.',
      '.oawhbbbbmso.',
      '.oabbbbbbmso.',
      '.oabbbbbmsso.',
      '..obbbbmssao.',
      '...obmmssao..',
      '....osssao...',
      '.....oooo....',
    ],
  ),
  BuiltinStampPreset(
    id: 'flame',
    category: BuiltinStampCategory.nature,
    labelPt: 'Chama / Fogo',
    labelEn: 'Flame / Fire',
    palette: {
      'o': '#450A0A',
      's': '#B91C1C',
      'm': '#EA580C',
      'b': '#F97316',
      'h': '#FACC15',
      'w': '#FEF9C3',
    },
    pattern: [
      '......o......',
      '.....oso.....',
      '.....osmo....',
      '....osmmbo...',
      '...osmbbbo...',
      '..osmbbhbbo..',
      '..osmbhhbbo..',
      '.osmbhwhhbmo.',
      '.osmhhwwhbmo.',
      '.osbhwwwwbmo.',
      '.osbhwwwwbso.',
      '..osbhhhbso..',
      '...osbbbso...',
      '....ossso....',
      '.....ooo.....',
    ],
  ),
  BuiltinStampPreset(
    id: 'foliage',
    category: BuiltinStampCategory.nature,
    labelPt: 'Copa / Folhagem',
    labelEn: 'Lush Foliage',
    palette: {
      'o': '#0B261C',
      's': '#14532D',
      'm': '#15803D',
      'b': '#22C55E',
      'h': '#86EFAC',
      'w': '#DCFCE7',
    },
    pattern: [
      '.....oooooo.....',
      '...oohhhhbbbo...',
      '..ohhwhhhbbbbo..',
      '.ohhbbbbhbbbbmo.',
      'oohbbbbhhhbbbbmo',
      'ohhhbbbhbbbbbmso',
      'ohbbbbbbbbbbmsso',
      'obbbbhbbbbbbmsso',
      'obbbmmbbbbmmssso',
      '.ommmbmmmmsssso.',
      '..osssmmssssso..',
      '...ooosssssoo...',
      '......ooooo.....',
    ],
  ),
  BuiltinStampPreset(
    id: 'cloud',
    category: BuiltinStampCategory.nature,
    labelPt: 'Nuvem Fofa',
    labelEn: 'Fluffy Cloud',
    palette: {
      'o': '#475569',
      's': '#94A3B8',
      'm': '#CBD5E1',
      'b': '#E2E8F0',
      'h': '#F1F5F9',
      'w': '#FFFFFF',
    },
    pattern: [
      '.....ooooo......',
      '....owwwhho.....',
      '..oowwwwwhhoo...',
      '.owwwwwwwwhhho..',
      '.owwwwwwwwwhhbo.',
      'owwwwwwwwwwhbbbo',
      'owwhhwwwwwbbbbmo',
      'ohbbbbbbbbbbmmmo',
      'obbbmmmmmmmmssso',
      '.osssssssssssso.',
      '..oooooooooooo..',
    ],
  ),
  BuiltinStampPreset(
    id: 'stone',
    category: BuiltinStampCategory.nature,
    labelPt: 'Tijolo Medieval',
    labelEn: 'Medieval Brick',
    palette: {
      'o': '#1E293B',
      's': '#475569',
      'm': '#64748B',
      'b': '#94A3B8',
      'h': '#CBD5E1',
      'w': '#F1F5F9',
    },
    pattern: [
      'oooooooooooooooo',
      'owhhhhhhoowhhhho',
      'ohbbbbbmsohbbbmo',
      'ohbbbbbmsohbbmmo',
      'obbbmmmssobbmmso',
      'ossssssssossssso',
      'oooooooooooooooo',
      'owhhhoowhhhhhhho',
      'ohbbmsohbbbbbbmo',
      'ohbbmsohbbmmbbmo',
      'obmmsssobbmmmsso',
      'oooooooooooooooo',
    ],
  ),
  BuiltinStampPreset(
    id: 'sparkle',
    category: BuiltinStampCategory.ui,
    labelPt: 'Estrela Brilho',
    labelEn: 'Star Sparkle',
    palette: {
      'o': '#78350F',
      's': '#B45309',
      'm': '#D97706',
      'b': '#F59E0B',
      'h': '#FDE047',
      'w': '#FEFCE8',
    },
    pattern: [
      '.......o.......',
      '......oho......',
      '......oho......',
      '.....ohwho.....',
      '..o..obwbo..o..',
      '...o.obwbo.o...',
      '.ooobbbwbbbooo.',
      'ohhhwwwwwwwhhho',
      '.ooobbbwbbbooo.',
      '...o.obwbo.o...',
      '..o..obwbo..o..',
      '.....ohwho.....',
      '......oho......',
      '......oho......',
      '.......o.......',
    ],
  ),
  BuiltinStampPreset(
    id: 'shield',
    category: BuiltinStampCategory.rpg,
    labelPt: 'Escudo Real',
    labelEn: 'Royal Shield',
    palette: {
      'o': '#1E1B4B',
      's': '#1D4ED8',
      'm': '#2563EB',
      'b': '#3B82F6',
      'h': '#93C5FD',
      'w': '#FFFFFF',
      'a': '#F59E0B',
      'd': '#B45309',
    },
    pattern: [
      '..ooooooooooo..',
      '.oaaaaaaaaaaao.',
      '.oahbbbbbbbmmo.',
      '.oabwhbbbbbmdo.',
      '.oabwbbabbbmdo.',
      '.oabbbbaabbmdo.',
      '.oabbbbaabbmdo.',
      '..oabbbabbsdo..',
      '..oabbbbbbsdo..',
      '...oabbbbsdo...',
      '....oabbsdo....',
      '.....oasdo.....',
      '......odo......',
      '.......o.......',
    ],
  ),
  BuiltinStampPreset(
    id: 'coin',
    category: BuiltinStampCategory.ui,
    labelPt: 'Moeda Ouro',
    labelEn: 'Gold Coin',
    palette: {
      'o': '#451A03',
      's': '#B45309',
      'm': '#D97706',
      'b': '#F59E0B',
      'h': '#FDE047',
      'w': '#FEF9C3',
    },
    pattern: [
      '....ooooo....',
      '..oohhhbbmo..',
      '.ohwhbbbbmso.',
      '.owhbbmbbmso.',
      'ohbbbmhbbmmso',
      'ohbbbmhbbmmso',
      'obbbbmhbbmmso',
      'obbbbmhbbmmso',
      'obbbbbbbbmsso',
      '.obbbbbbmsso.',
      '.ommmmmsssso.',
      '..oosssssoo..',
      '....ooooo....',
    ],
  ),
  BuiltinStampPreset(
    id: 'key',
    category: BuiltinStampCategory.ui,
    labelPt: 'Chave Mestra',
    labelEn: 'Master Key',
    palette: {
      'o': '#422006',
      's': '#A16207',
      'm': '#CA8A04',
      'b': '#EAB308',
      'h': '#FEF08A',
      'w': '#FEFCE8',
    },
    pattern: [
      '....ooooo....',
      '...ohwhbmo...',
      '..ohwobbbmo..',
      '..ohboobmmo..',
      '..obboobmso..',
      '...obbbmso...',
      '....obmso....',
      '.....omo.....',
      '.....obmo....',
      '.....obhmo...',
      '.....obmo....',
      '.....obhmo...',
      '.....obmo....',
      '.....ooo.....',
    ],
  ),
  BuiltinStampPreset(
    id: 'gem',
    category: BuiltinStampCategory.ui,
    labelPt: 'Gema Diamante',
    labelEn: 'Diamond Gem',
    palette: {
      'o': '#082F49',
      's': '#0369A1',
      'm': '#0284C7',
      'b': '#0EA5E9',
      'h': '#7DD3FC',
      'w': '#F0F9FF',
    },
    pattern: [
      '...ooooooo...',
      '..owwhhhbbo..',
      '.owwhhbbbbmo.',
      'owwhhbbbbbmso',
      'ohhhbbbbbbmso',
      '.ohbbbbbbmso.',
      '..obbbbbmso..',
      '...obbbmso...',
      '....obmso....',
      '.....oso.....',
      '......o......',
    ],
  ),
];

// ============================================================================
// 4. COMBATE FX & VELOCIDADE & ONION SKIN TINT
// ============================================================================

enum MobileCombatFxPreset { hitFlash, dashAfterimage, impactShake, swordSmear }

class CombatFxFrame {
  final PixelBuffer buffer;
  final int durationMs;
  const CombatFxFrame(this.buffer, this.durationMs);
}

enum MobileOnionTintPreset { classic, greenPurple, amberCyan }

class OnionTintPresetMeta {
  final RGBA prevTint;
  final RGBA nextTint;
  final String labelPt;
  final String labelEn;
  const OnionTintPresetMeta({
    required this.prevTint,
    required this.nextTint,
    required this.labelPt,
    required this.labelEn,
  });
}

const Map<MobileOnionTintPreset, OnionTintPresetMeta> kOnionSkinTintPresets = {
  MobileOnionTintPreset.classic: OnionTintPresetMeta(
    prevTint: RGBA(239, 68, 68, 255),
    nextTint: RGBA(59, 130, 246, 255),
    labelPt: 'Vermelho / Azul',
    labelEn: 'Red / Blue',
  ),
  MobileOnionTintPreset.greenPurple: OnionTintPresetMeta(
    prevTint: RGBA(34, 197, 94, 255),
    nextTint: RGBA(192, 132, 252, 255),
    labelPt: 'Verde / Roxo',
    labelEn: 'Green / Purple',
  ),
  MobileOnionTintPreset.amberCyan: OnionTintPresetMeta(
    prevTint: RGBA(245, 158, 11, 255),
    nextTint: RGBA(56, 189, 248, 255),
    labelPt: 'Âmbar / Ciano',
    labelEn: 'Amber / Cyan',
  ),
};

// ============================================================================
// 8. DESAFIO RETRÔ (LIMITADOR DE CORES POR CONSOLE)
// ============================================================================

enum MobileRetroConsoleProfile { none, gameboy, nes, pico8, snes }

class RetroConsoleProfileMeta {
  final MobileRetroConsoleProfile id;
  final String labelPt;
  final String labelEn;
  final String shortLabel;
  final int maxColors;

  const RetroConsoleProfileMeta({
    required this.id,
    required this.labelPt,
    required this.labelEn,
    required this.shortLabel,
    required this.maxColors,
  });
}

const List<RetroConsoleProfileMeta> kRetroConsoleProfiles = [
  RetroConsoleProfileMeta(
    id: MobileRetroConsoleProfile.none,
    labelPt: 'Livre (Sem Limite)',
    labelEn: 'Free (Unlimited)',
    shortLabel: 'Off',
    maxColors: 0,
  ),
  RetroConsoleProfileMeta(
    id: MobileRetroConsoleProfile.gameboy,
    labelPt: 'Game Boy (4 cores)',
    labelEn: 'Game Boy (4 colors)',
    shortLabel: 'GB 4',
    maxColors: 4,
  ),
  RetroConsoleProfileMeta(
    id: MobileRetroConsoleProfile.nes,
    labelPt: 'NES 8-Bit (16 cores)',
    labelEn: 'NES 8-Bit (16 colors)',
    shortLabel: 'NES 16',
    maxColors: 16,
  ),
  RetroConsoleProfileMeta(
    id: MobileRetroConsoleProfile.pico8,
    labelPt: 'PICO-8 (16 cores)',
    labelEn: 'PICO-8 (16 colors)',
    shortLabel: 'PICO 16',
    maxColors: 16,
  ),
  RetroConsoleProfileMeta(
    id: MobileRetroConsoleProfile.snes,
    labelPt: 'SNES 16-Bit (32 cores)',
    labelEn: 'SNES 16-Bit (32 colors)',
    shortLabel: 'SNES 32',
    maxColors: 32,
  ),
];

class RetroConsoleEvaluation {
  final RetroConsoleProfileMeta profile;
  final int uniqueColors;
  final bool exceeded;

  const RetroConsoleEvaluation({
    required this.profile,
    required this.uniqueColors,
    required this.exceeded,
  });
}

// ============================================================================
// 9. TEMPLATES PRONTOS DE INÍCIO RÁPIDO
// ============================================================================

class MobileProjectStarterTemplate {
  final String id;
  final String namePt;
  final String nameEn;
  final String descPt;
  final String descEn;
  final int width;
  final int height;
  final String defaultProjectName;
  final bool enableTilemap;

  const MobileProjectStarterTemplate({
    required this.id,
    required this.namePt,
    required this.nameEn,
    required this.descPt,
    required this.descEn,
    required this.width,
    required this.height,
    required this.defaultProjectName,
    this.enableTilemap = false,
  });
}

const List<MobileProjectStarterTemplate> kProjectStarterTemplates = [
  MobileProjectStarterTemplate(
    id: 'rpg_hero',
    namePt: 'Personagem RPG (32×32)',
    nameEn: 'RPG Character (32×32)',
    descPt: 'Top-Down pronto para caminhada e combate',
    descEn: 'Top-Down ready for walk & combat cycles',
    width: 32,
    height: 32,
    defaultProjectName: 'Heroi_RPG_32x32',
  ),
  MobileProjectStarterTemplate(
    id: 'inventory_icon',
    namePt: 'Ícone Inventário (16×16)',
    nameEn: 'Inventory Icon (16×16)',
    descPt: 'Poções, espadas e itens 16-bit',
    descEn: 'Potions, swords & 16-bit RPG items',
    width: 16,
    height: 16,
    defaultProjectName: 'Item_Inventario_16x16',
  ),
  MobileProjectStarterTemplate(
    id: 'emote_twitch',
    namePt: 'Emote Twitch/Discord (32×32)',
    nameEn: 'Twitch/Discord Emote (32×32)',
    descPt: 'Enquadramento nítido para kit 28/56/112/512px',
    descEn: 'Crisp framing for 28/56/112/512px emote kit',
    width: 32,
    height: 32,
    defaultProjectName: 'Emote_Canal_32x32',
  ),
  MobileProjectStarterTemplate(
    id: 'platform_tile',
    namePt: 'Tileset Plataforma (16×16)',
    nameEn: 'Platformer Tile (16×16)',
    descPt: 'Abre já com Mosaico 3×3 contínuo ativado',
    descEn: 'Starts with live seamless 3×3 Tilemap enabled',
    width: 16,
    height: 16,
    defaultProjectName: 'Tile_Plataforma_16x16',
    enableTilemap: true,
  ),
  MobileProjectStarterTemplate(
    id: 'portrait_64',
    namePt: 'Retrato / Avatar (64×64)',
    nameEn: 'Portrait / Avatar (64×64)',
    descPt: 'Alta definição retrô para diálogos e perfis',
    descEn: 'Detailed retro canvas for dialogues & avatars',
    width: 64,
    height: 64,
    defaultProjectName: 'Retrato_Personagem_64x64',
  ),
];

// ============================================================================
// 10 & 11. EXPORTADORES (.ICO, EMOTES KIT, SVG, CSS, CODE) & 12. AUTO-TILE
// ============================================================================

class MobileEmoteExportItem {
  final int size;
  final String fileName;
  final Uint8List pngBytes;
  const MobileEmoteExportItem({
    required this.size,
    required this.fileName,
    required this.pngBytes,
  });
}

enum MobileSpriteCodeFormat { cArray, arduinoOled, micropython, pico8 }

class StudioV35Engines {
  static PixelBuffer applySelectiveColoredOutline(
    PixelBuffer source, {
    double darkenFactor = 0.52,
    double hueShiftDeg = 18.0,
  }) {
    final out = source.clone();
    final w = source.width;
    final h = source.height;
    const dirs = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        if (source.getPixel(x, y).a > 0) continue;
        int sumR = 0, sumG = 0, sumB = 0, count = 0;
        for (final d in dirs) {
          final nx = x + d[0];
          final ny = y + d[1];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          final np = source.getPixel(nx, ny);
          if (np.a > 0) {
            sumR += np.r;
            sumG += np.g;
            sumB += np.b;
            count++;
          }
        }
        if (count > 0) {
          final avg = RGBA(
            (sumR / count).round(),
            (sumG / count).round(),
            (sumB / count).round(),
            255,
          );
          out.setPixel(x, y, _computeSeloutColorFromNeighbor(avg, darkenFactor, hueShiftDeg));
        }
      }
    }
    return out;
  }

  static List<math.Point<int>> computePixelSprayPoints(
    int cx,
    int cy,
    int radius,
    int densityPercent,
    int seed,
  ) {
    final r = math.max(1, radius);
    final density = (densityPercent.clamp(5, 90)) / 100.0;
    int s = (seed == 0 ? 1337 : seed) & 0x7fffffff;
    double nextRand() {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      return s / 0x7fffffff;
    }

    final pts = <math.Point<int>>[];
    for (int dy = -r; dy <= r; dy++) {
      for (int dx = -r; dx <= r; dx++) {
        final distSq = dx * dx + dy * dy;
        if (distSq > r * r) continue;
        final falloff = 1.0 - (math.sqrt(distSq) / (r + 1.0)) * 0.45;
        if (nextRand() < density * falloff) {
          pts.add(math.Point<int>(cx + dx, cy + dy));
        }
      }
    }
    if (pts.isEmpty) pts.add(math.Point<int>(cx, cy));
    return pts;
  }

  static RGBA _parseHexRgba(String hex) {
    final clean = hex.replaceAll('#', '');
    final r = int.tryParse(clean.substring(0, 2), radix: 16) ?? 0;
    final g = int.tryParse(clean.substring(2, 4), radix: 16) ?? 0;
    final b = int.tryParse(clean.substring(4, 6), radix: 16) ?? 0;
    return RGBA(r, g, b, 255);
  }

  static Map<String, RGBA> _buildTintedStampPalette(RGBA primary, RGBA secondary) {
    final hsl = _rgbToHsl(primary.r, primary.g, primary.b);
    final secHsl = _rgbToHsl(secondary.r, secondary.g, secondary.b);
    double shiftTowards(double h, double target, double maxDeg) {
      final diff = ((target - h + 540.0) % 360.0) - 180.0;
      return (h + diff.clamp(-maxDeg, maxDeg) + 360.0) % 360.0;
    }

    return {
      'o': _hslToRgb(shiftTowards(hsl.h, 255, 24), math.min(0.9, hsl.s + 0.14), math.max(0.1, hsl.l * 0.3), 255),
      's': _hslToRgb(shiftTowards(hsl.h, 250, 18), math.min(0.92, hsl.s + 0.1), math.max(0.18, hsl.l * 0.52), 255),
      'm': _hslToRgb(shiftTowards(hsl.h, 245, 10), math.min(0.92, hsl.s + 0.05), math.max(0.26, hsl.l * 0.74), 255),
      'b': RGBA(primary.r, primary.g, primary.b, 255),
      'h': _hslToRgb(shiftTowards(hsl.h, 52, 16), math.max(0.15, hsl.s - 0.06), math.min(0.84, hsl.l + 0.18), 255),
      'w': _hslToRgb(shiftTowards(hsl.h, 55, 20), math.max(0.08, hsl.s * 0.35), math.min(0.97, math.max(0.9, hsl.l + 0.35)), 255),
      'a': RGBA(secondary.r, secondary.g, secondary.b, 255),
      'd': _hslToRgb(shiftTowards(secHsl.h, 250, 16), math.min(0.9, secHsl.s + 0.08), math.max(0.16, secHsl.l * 0.55), 255),
    };
  }

  static PixelBuffer renderBuiltinStampBuffer(
    String stampId,
    RGBA primaryColor,
    RGBA secondaryColor, {
    bool useActiveColorTint = false,
  }) {
    final preset = kBuiltinStampLibrary.firstWhere(
      (s) => s.id == stampId,
      orElse: () => kBuiltinStampLibrary.first,
    );
    final h = preset.pattern.length;
    final w = preset.pattern.first.length;
    final buf = PixelBuffer(w, h);
    final tintMap = useActiveColorTint
        ? _buildTintedStampPalette(primaryColor, secondaryColor)
        : null;
    final naturalMap = <String, RGBA>{};
    if (tintMap == null) {
      for (final entry in preset.palette.entries) {
        naturalMap[entry.key] = _parseHexRgba(entry.value);
      }
    }
    for (int y = 0; y < h; y++) {
      final row = preset.pattern[y];
      for (int x = 0; x < w; x++) {
        final ch = row[x];
        if (ch == '.') continue;
        final col = tintMap != null ? tintMap[ch] : naturalMap[ch];
        if (col != null) buf.setPixel(x, y, col);
      }
    }
    return buf;
  }

  static PixelBuffer convertBufferToGrayscaleLuminance(PixelBuffer source) {
    final out = PixelBuffer(source.width, source.height);
    for (int i = 0; i < source.data.length; i += 4) {
      final a = source.data[i + 3];
      if (a == 0) continue;
      final r = source.data[i];
      final g = source.data[i + 1];
      final b = source.data[i + 2];
      final lum = (0.2126 * r + 0.7152 * g + 0.0722 * b).round().clamp(0, 255);
      out.data[i] = lum;
      out.data[i + 1] = lum;
      out.data[i + 2] = lum;
      out.data[i + 3] = a;
    }
    return out;
  }

  static PixelBuffer _shiftBuffer(PixelBuffer src, int dx, int dy) {
    final out = PixelBuffer(src.width, src.height);
    for (int y = 0; y < src.height; y++) {
      for (int x = 0; x < src.width; x++) {
        final px = src.getPixel(x, y);
        if (px.a == 0) continue;
        final nx = x + dx;
        final ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < src.width && ny < src.height) {
          out.setPixel(nx, ny, px);
        }
      }
    }
    return out;
  }

  static PixelBuffer _tintSolid(PixelBuffer src, RGBA tint, double mixRatio) {
    final out = src.clone();
    for (int i = 0; i < out.data.length; i += 4) {
      final a = out.data[i + 3];
      if (a == 0) continue;
      out.data[i] = (out.data[i] * (1 - mixRatio) + tint.r * mixRatio).round().clamp(0, 255);
      out.data[i + 1] = (out.data[i + 1] * (1 - mixRatio) + tint.g * mixRatio).round().clamp(0, 255);
      out.data[i + 2] = (out.data[i + 2] * (1 - mixRatio) + tint.b * mixRatio).round().clamp(0, 255);
      out.data[i + 3] = (a * (tint.a / 255.0)).round().clamp(0, 255);
    }
    return out;
  }

  static void _blitOver(PixelBuffer dst, PixelBuffer src) {
    for (int y = 0; y < src.height && y < dst.height; y++) {
      for (int x = 0; x < src.width && x < dst.width; x++) {
        final sp = src.getPixel(x, y);
        if (sp.a == 0) continue;
        final dp = dst.getPixel(x, y);
        if (sp.a == 255 || dp.a == 0) {
          dst.setPixel(x, y, sp);
        } else {
          final sa = sp.a / 255.0;
          final da = dp.a / 255.0;
          final outA = sa + da * (1 - sa);
          if (outA > 0) {
            dst.setPixel(
              x,
              y,
              RGBA(
                ((sp.r * sa + dp.r * da * (1 - sa)) / outA).round(),
                ((sp.g * sa + dp.g * da * (1 - sa)) / outA).round(),
                ((sp.b * sa + dp.b * da * (1 - sa)) / outA).round(),
                (outA * 255).round(),
              ),
            );
          }
        }
      }
    }
  }

  static List<CombatFxFrame> generateCombatFxFrames(
    PixelBuffer source,
    MobileCombatFxPreset preset,
    RGBA accentColor,
  ) {
    switch (preset) {
      case MobileCombatFxPreset.hitFlash:
        return [
          CombatFxFrame(source.clone(), 90),
          CombatFxFrame(_tintSolid(source, const RGBA(255, 255, 255, 255), 0.92), 65),
          CombatFxFrame(_tintSolid(source, const RGBA(239, 68, 68, 255), 0.72), 65),
          CombatFxFrame(_tintSolid(source, const RGBA(255, 255, 255, 255), 0.65), 60),
          CombatFxFrame(source.clone(), 110),
        ];
      case MobileCombatFxPreset.dashAfterimage:
        final frames = <CombatFxFrame>[];
        final step = math.max(1, (source.width / 12).round());
        for (int i = 0; i < 4; i++) {
          final canvas = PixelBuffer(source.width, source.height);
          for (int g = 2; g >= 1; g--) {
            final ghostTint = RGBA(accentColor.r, accentColor.g, accentColor.b, g == 2 ? 75 : 135);
            final ghost = _shiftBuffer(_tintSolid(source, ghostTint, 0.7), (i - g) * step, 0);
            _blitOver(canvas, ghost);
          }
          _blitOver(canvas, _shiftBuffer(source, i * step, 0));
          frames.add(CombatFxFrame(canvas, 70));
        }
        return frames;
      case MobileCombatFxPreset.impactShake:
        const offsets = [
          [0, 0],
          [-2, 1],
          [2, -1],
          [-1, -1],
          [1, 0],
          [0, 0],
        ];
        return offsets.map((o) => CombatFxFrame(_shiftBuffer(source, o[0], o[1]), 55)).toList();
      case MobileCombatFxPreset.swordSmear:
        final frames = <CombatFxFrame>[];
        final cx = source.width ~/ 2;
        final cy = source.height ~/ 2;
        final radius = math.max(3, (math.min(source.width, source.height) * 0.42).round());
        const arcs = [
          [-1.2, -0.2],
          [-0.6, 0.8],
          [0.2, 1.4],
          [0.8, 1.7],
        ];
        for (int idx = 0; idx < arcs.length; idx++) {
          final buf = source.clone();
          final startA = arcs[idx][0];
          final endA = arcs[idx][1];
          for (double a = startA; a <= endA; a += 0.08) {
            for (int r = math.max(1, radius - 2); r <= radius; r++) {
              final px = (cx + math.cos(a) * r).round();
              final py = (cy + math.sin(a) * r).round();
              if (buf.isWithinBounds(px, py)) {
                final c = r == radius
                    ? const RGBA(255, 255, 255, 255)
                    : RGBA(accentColor.r, accentColor.g, accentColor.b, 220);
                buf.setPixel(px, py, c);
              }
            }
          }
          frames.add(CombatFxFrame(buf, 65));
        }
        return frames;
    }
  }

  static PixelBuffer rotateBufferAroundPivot(
    PixelBuffer source,
    double angleDeg,
    int pivotX,
    int pivotY,
  ) {
    final norm = ((angleDeg % 360) + 360) % 360;
    if (norm == 0) return source.clone();
    final w = source.width;
    final h = source.height;
    final cx = w ~/ 2;
    final cy = h ~/ 2;
    final px = pivotX.clamp(0, w - 1);
    final py = pivotY.clamp(0, h - 1);
    if (px == cx && py == cy) {
      final direct = source.clone();
      StudioV33Engines.rotateBufferRotSprite(direct, angleDeg);
      return direct;
    }
    final maxDistX = math.max(px, w - 1 - px);
    final maxDistY = math.max(py, h - 1 - py);
    final padW = math.max(w, maxDistX * 2 + 2);
    final padH = math.max(h, maxDistY * 2 + 2);
    final offX = (padW ~/ 2) - px;
    final offY = (padH ~/ 2) - py;
    final padded = PixelBuffer(padW, padH);
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        final c = source.getPixel(x, y);
        if (c.a > 0) padded.setPixel(x + offX, y + offY, c);
      }
    }
    StudioV33Engines.rotateBufferRotSprite(padded, angleDeg);
    final out = PixelBuffer(w, h);
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        final rx = x + offX;
        final ry = y + offY;
        if (padded.isWithinBounds(rx, ry)) {
          final c = padded.getPixel(rx, ry);
          if (c.a > 0) out.setPixel(x, y, c);
        }
      }
    }
    return out;
  }

  static RetroConsoleEvaluation evaluateRetroConsoleLimit(
    PixelBuffer buffer,
    MobileRetroConsoleProfile profileId,
  ) {
    final profile = kRetroConsoleProfiles.firstWhere(
      (p) => p.id == profileId,
      orElse: () => kRetroConsoleProfiles.first,
    );
    final colors = <int>{};
    for (int i = 0; i < buffer.data.length; i += 4) {
      if (buffer.data[i + 3] == 0) continue;
      colors.add((buffer.data[i] << 16) | (buffer.data[i + 1] << 8) | buffer.data[i + 2]);
    }
    return RetroConsoleEvaluation(
      profile: profile,
      uniqueColors: colors.length,
      exceeded: profile.maxColors > 0 && colors.length > profile.maxColors,
    );
  }

  static PixelBuffer scaleBufferNearestToSize(PixelBuffer src, int targetSize) {
    final out = PixelBuffer(targetSize, targetSize);
    final sx = src.width / targetSize;
    final sy = src.height / targetSize;
    for (int y = 0; y < targetSize; y++) {
      final srcY = (y * sy).floor().clamp(0, src.height - 1);
      for (int x = 0; x < targetSize; x++) {
        final srcX = (x * sx).floor().clamp(0, src.width - 1);
        out.setPixel(x, y, src.getPixel(srcX, srcY));
      }
    }
    return out;
  }

  static Uint8List encodeMultiResIco(
    PixelBuffer source, {
    List<int> sizes = const [16, 32, 48, 64, 256],
  }) {
    final entries = <MapEntry<int, Uint8List>>[];
    for (final sz in sizes) {
      final scaled = scaleBufferNearestToSize(source, sz);
      entries.add(MapEntry(sz, PngSpritesheetExporter.encodePngRgba(scaled, scale: 1)));
    }
    final headerSize = 6 + entries.length * 16;
    final totalSize = headerSize + entries.fold<int>(0, (s, e) => s + e.value.length);
    final bytes = Uint8List(totalSize);
    final view = ByteData.view(bytes.buffer);
    view.setUint16(0, 0, Endian.little);
    view.setUint16(2, 1, Endian.little);
    view.setUint16(4, entries.length, Endian.little);
    int offset = headerSize;
    for (int i = 0; i < entries.length; i++) {
      final sz = entries[i].key;
      final png = entries[i].value;
      final dir = 6 + i * 16;
      bytes[dir] = sz >= 256 ? 0 : sz;
      bytes[dir + 1] = sz >= 256 ? 0 : sz;
      bytes[dir + 2] = 0;
      bytes[dir + 3] = 0;
      view.setUint16(dir + 4, 1, Endian.little);
      view.setUint16(dir + 6, 32, Endian.little);
      view.setUint32(dir + 8, png.length, Endian.little);
      view.setUint32(dir + 12, offset, Endian.little);
      bytes.setRange(offset, offset + png.length, png);
      offset += png.length;
    }
    return bytes;
  }

  static List<MobileEmoteExportItem> buildEmotesExportKit(
    PixelBuffer source,
    String baseName, {
    List<int> sizes = const [28, 56, 112, 512],
  }) {
    final safe = baseName.replaceAll(RegExp(r'[^a-zA-Z0-9_-]+'), '_');
    final prefix = safe.isEmpty ? 'emote' : safe;
    return sizes.map((sz) {
      final scaled = scaleBufferNearestToSize(source, sz);
      return MobileEmoteExportItem(
        size: sz,
        fileName: '${prefix}_${sz}x$sz.png',
        pngBytes: PngSpritesheetExporter.encodePngRgba(scaled, scale: 1),
      );
    }).toList();
  }

  static String exportSpriteToSvg(PixelBuffer source, {int scale = 8}) {
    final sc = math.max(1, scale);
    final sb = StringBuffer()
      ..writeln(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${source.width} ${source.height}" width="${source.width * sc}" height="${source.height * sc}" shape-rendering="crispEdges">',
      );
    for (int y = 0; y < source.height; y++) {
      int x = 0;
      while (x < source.width) {
        final px = source.getPixel(x, y);
        if (px.a == 0) {
          x++;
          continue;
        }
        int run = 1;
        while (x + run < source.width && source.getPixel(x + run, y) == px) {
          run++;
        }
        final hex =
            '#${px.r.toRadixString(16).padLeft(2, '0')}${px.g.toRadixString(16).padLeft(2, '0')}${px.b.toRadixString(16).padLeft(2, '0')}';
        final opAttr = px.a < 255 ? ' fill-opacity="${(px.a / 255.0).toStringAsFixed(3)}"' : '';
        sb.writeln('  <rect x="$x" y="$y" width="$run" height="1" fill="$hex"$opAttr/>');
        x += run;
      }
    }
    sb.write('</svg>');
    return sb.toString();
  }

  static String exportSpriteToCssBoxShadow(PixelBuffer source, {int pixelSize = 4}) {
    final ps = math.max(1, pixelSize);
    final shadows = <String>[];
    for (int y = 0; y < source.height; y++) {
      for (int x = 0; x < source.width; x++) {
        final px = source.getPixel(x, y);
        if (px.a == 0) continue;
        final color = px.a == 255
            ? '#${px.r.toRadixString(16).padLeft(2, '0')}${px.g.toRadixString(16).padLeft(2, '0')}${px.b.toRadixString(16).padLeft(2, '0')}'
            : 'rgba(${px.r},${px.g},${px.b},${(px.a / 255.0).toStringAsFixed(2)})';
        shadows.add('${(x + 1) * ps}px ${(y + 1) * ps}px 0 $color');
      }
    }
    return '.pixel-sprite {\n  width: ${ps}px;\n  height: ${ps}px;\n  background: transparent;\n  box-shadow: ${shadows.isEmpty ? 'none' : shadows.join(', ')};\n}';
  }

  static const List<List<int>> _pico8Rgb = [
    [0, 0, 0], [29, 43, 83], [126, 37, 83], [0, 135, 81],
    [171, 82, 54], [95, 87, 79], [194, 195, 199], [255, 241, 232],
    [255, 0, 77], [255, 163, 0], [255, 236, 39], [0, 228, 54],
    [41, 173, 255], [131, 118, 156], [255, 119, 168], [255, 204, 170],
  ];

  static String exportSpriteToCode(
    PixelBuffer source,
    MobileSpriteCodeFormat format, {
    String varName = 'sprite_art',
  }) {
    final safeVar = varName.replaceAll(RegExp(r'[^a-zA-Z0-9_]'), '_');
    final name = safeVar.isEmpty ? 'sprite_art' : safeVar;
    if (format == MobileSpriteCodeFormat.cArray) {
      final vals = <String>[];
      for (int y = 0; y < source.height; y++) {
        for (int x = 0; x < source.width; x++) {
          final p = source.getPixel(x, y);
          final packed = ((p.a << 24) | (p.r << 16) | (p.g << 8) | p.b) & 0xffffffff;
          vals.add('0x${packed.toRadixString(16).padLeft(8, '0')}');
        }
      }
      return '// Studio Pixel Art — C ARGB8888 (${source.width}x${source.height})\nconst unsigned int ${name}_w = ${source.width}, ${name}_h = ${source.height};\nconst unsigned int $name[${vals.length}] = {\n  ${vals.join(', ')}\n};';
    }
    if (format == MobileSpriteCodeFormat.arduinoOled || format == MobileSpriteCodeFormat.micropython) {
      final bytesPerRow = (source.width + 7) ~/ 8;
      final bytes = <String>[];
      for (int y = 0; y < source.height; y++) {
        for (int bx = 0; bx < bytesPerRow; bx++) {
          int byte = 0;
          for (int bit = 0; bit < 8; bit++) {
            final x = bx * 8 + bit;
            if (x < source.width) {
              final p = source.getPixel(x, y);
              final lum = 0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b;
              if (p.a > 127 && lum > 64) {
                byte |= 1 << (7 - bit);
              }
            }
          }
          bytes.add('0x${byte.toRadixString(16).padLeft(2, '0')}');
        }
      }
      if (format == MobileSpriteCodeFormat.arduinoOled) {
        return '// Studio Pixel Art — Arduino OLED 1-bit PROGMEM (${source.width}x${source.height})\nconst uint8_t $name[] PROGMEM = {\n  ${bytes.join(', ')}\n};';
      }
      return '# Studio Pixel Art — MicroPython 1-bit (${source.width}x${source.height})\n${name}_w, ${name}_h = ${source.width}, ${source.height}\n$name = bytearray([\n  ${bytes.join(', ')}\n])';
    }
    final lines = <String>[];
    for (int y = 0; y < source.height; y++) {
      final row = StringBuffer();
      for (int x = 0; x < source.width; x++) {
        final p = source.getPixel(x, y);
        if (p.a < 128) {
          row.write('0');
          continue;
        }
        int bestIdx = 0;
        int bestDist = 1 << 30;
        for (int i = 0; i < _pico8Rgb.length; i++) {
          final dr = p.r - _pico8Rgb[i][0];
          final dg = p.g - _pico8Rgb[i][1];
          final db = p.b - _pico8Rgb[i][2];
          final d = dr * dr + dg * dg + db * db;
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        row.write(bestIdx.toRadixString(16));
      }
      lines.add(row.toString());
    }
    return '-- Studio Pixel Art — PICO-8 Sprite Hex (${source.width}x${source.height})\n${lines.join('\n')}';
  }

  static int resolveAutoTile9SliceIndex(int bitmask, int tileCount) {
    if (tileCount <= 1) return 0;
    final hasN = (bitmask & 1) != 0;
    final hasE = (bitmask & 2) != 0;
    final hasS = (bitmask & 4) != 0;
    final hasW = (bitmask & 8) != 0;
    int slot = 4;
    if (!hasN && !hasW) {
      slot = 0;
    } else if (!hasN && !hasE) {
      slot = 2;
    } else if (!hasS && !hasW) {
      slot = 6;
    } else if (!hasS && !hasE) {
      slot = 8;
    } else if (!hasN) {
      slot = 1;
    } else if (!hasS) {
      slot = 7;
    } else if (!hasW) {
      slot = 3;
    } else if (!hasE) {
      slot = 5;
    }
    return slot % tileCount;
  }

  static List<int> applyAutoTiling9Slice(
    List<int> grid,
    int cols,
    int rows,
    int tileCount,
  ) {
    final next = List<int>.from(grid);
    bool isFilled(int cx, int cy) {
      if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return false;
      final idx = cy * cols + cx;
      return idx < grid.length && grid[idx] >= 0;
    }

    for (int y = 0; y < rows; y++) {
      for (int x = 0; x < cols; x++) {
        final idx = y * cols + x;
        if (idx >= grid.length || grid[idx] < 0) continue;
        int mask = 0;
        if (isFilled(x, y - 1)) mask |= 1;
        if (isFilled(x + 1, y)) mask |= 2;
        if (isFilled(x, y + 1)) mask |= 4;
        if (isFilled(x - 1, y)) mask |= 8;
        next[idx] = resolveAutoTile9SliceIndex(mask, tileCount);
      }
    }
    return next;
  }
}
