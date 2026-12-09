import { useCallback } from 'react';
import { trLocale, type AppLocale } from '../core/i18n/translations';
import { useEditorStore } from '../store/editorStore';

export function useI18n() {
  const locale = useEditorStore((s) => s.locale);
  const setLocale = useEditorStore((s) => s.setLocale);
  const toggleLocale = useEditorStore((s) => s.toggleLocale);

  const tr = useCallback(
    (ptBr: string, enUs: string): string => trLocale(locale, ptBr, enUs),
    [locale]
  );

  return {
    locale,
    isEn: locale === 'en-US',
    tr,
    setLocale,
    toggleLocale,
  };
}

export type { AppLocale };
