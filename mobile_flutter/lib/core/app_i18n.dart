enum MobileAppLocale { ptBr, enUs }

String trMobile(MobileAppLocale locale, String ptBr, String enUs) {
  return locale == MobileAppLocale.enUs ? enUs : ptBr;
}

String localeShortCode(MobileAppLocale locale) {
  return locale == MobileAppLocale.enUs ? 'EN' : 'PT';
}

String localeNativeName(MobileAppLocale locale) {
  return locale == MobileAppLocale.enUs
      ? 'English (US)'
      : 'Português (Brasil)';
}

String blendModeLabelMobile(MobileAppLocale locale, String mode) {
  switch (mode) {
    case 'multiply':
      return trMobile(locale, 'Multiplicar', 'Multiply');
    case 'add':
      return trMobile(locale, 'Adicionar', 'Add');
    case 'overlay':
      return trMobile(locale, 'Sobrepor', 'Overlay');
    case 'normal':
    default:
      return 'Normal';
  }
}
