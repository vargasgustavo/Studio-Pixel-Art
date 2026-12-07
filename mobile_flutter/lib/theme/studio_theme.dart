import 'package:flutter/material.dart';

/// Tokens oficiais de identidade visual do PixelForge Studio Mobile,
/// alinhados 1:1 com o Desktop (`src/styles/global.css` — Espírito do Pixel:
/// Ember & Turquoise no modo escuro e Slate Clean no modo claro).
class StudioThemePalette {
  final bool isDark;
  final Color bgApp;
  final Color bgPanel;
  final Color bgPanelHeader;
  final Color bgElevated;
  final Color bgViewport;
  final Color bgHud;
  final Color border;
  final Color borderSubtle;
  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;
  final Color accent;
  final Color accentSoft;
  final Color accentBorder;
  final Color onAccent;
  final Color gold;
  final Color goldSoft;
  final Color turquoise;
  final Color turquoiseSoft;
  final Color success;
  final Color danger;
  final Color dangerBg;
  final Color dangerText;
  final Color checkerA;
  final Color checkerB;

  const StudioThemePalette({
    required this.isDark,
    required this.bgApp,
    required this.bgPanel,
    required this.bgPanelHeader,
    required this.bgElevated,
    required this.bgViewport,
    required this.bgHud,
    required this.border,
    required this.borderSubtle,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
    required this.accent,
    required this.accentSoft,
    required this.accentBorder,
    required this.onAccent,
    required this.gold,
    required this.goldSoft,
    required this.turquoise,
    required this.turquoiseSoft,
    required this.success,
    required this.danger,
    required this.dangerBg,
    required this.dangerText,
    required this.checkerA,
    required this.checkerB,
  });

  static const StudioThemePalette dark = StudioThemePalette(
    isDark: true,
    bgApp: Color(0xFF0C0812),
    bgPanel: Color(0xFF150F1F),
    bgPanelHeader: Color(0xFF1D142B),
    bgElevated: Color(0xFF261B38),
    bgViewport: Color(0xFF08050C),
    bgHud: Color(0xF0150F1F),
    border: Color(0xFF35254D),
    borderSubtle: Color(0xFF251A36),
    textPrimary: Color(0xFFFFF1F2),
    textSecondary: Color(0xFFCBD5E1),
    textMuted: Color(0xFF94A3B8),
    accent: Color(0xFFF43F5E),
    accentSoft: Color(0x2EF43F5E),
    accentBorder: Color(0x99F43F5E),
    onAccent: Color(0xFFFFF1F2),
    gold: Color(0xFFFBBF24),
    goldSoft: Color(0x22FBBF24),
    turquoise: Color(0xFF06B6D4),
    turquoiseSoft: Color(0x2606B6D4),
    success: Color(0xFF10B981),
    danger: Color(0xFFF43F5E),
    dangerBg: Color(0xF025101C),
    dangerText: Color(0xFFFDA4AF),
    checkerA: Color(0xFF1A1228),
    checkerB: Color(0xFF261B3A),
  );

  static const StudioThemePalette light = StudioThemePalette(
    isDark: false,
    bgApp: Color(0xFFE2E8F0),
    bgPanel: Color(0xFFF8FAFC),
    bgPanelHeader: Color(0xFFF1F5F9),
    bgElevated: Color(0xFFFFFFFF),
    bgViewport: Color(0xFFDDE4EE),
    bgHud: Color(0xF5F8FAFC),
    border: Color(0xFFCBD5E1),
    borderSubtle: Color(0xFFE2E8F0),
    textPrimary: Color(0xFF0F172A),
    textSecondary: Color(0xFF334155),
    textMuted: Color(0xFF64748B),
    accent: Color(0xFFE11D48),
    accentSoft: Color(0x1FE11D48),
    accentBorder: Color(0x88E11D48),
    onAccent: Color(0xFFFFFFFF),
    gold: Color(0xFFB45309),
    goldSoft: Color(0x1AD97706),
    turquoise: Color(0xFF0284C7),
    turquoiseSoft: Color(0x1C0284C7),
    success: Color(0xFF059669),
    danger: Color(0xFFE11D48),
    dangerBg: Color(0xF5FFF1F2),
    dangerText: Color(0xFF9F1239),
    checkerA: Color(0xFFF1F5F9),
    checkerB: Color(0xFFCBD5E1),
  );

  static StudioThemePalette of(bool isDark) => isDark ? dark : light;
}
