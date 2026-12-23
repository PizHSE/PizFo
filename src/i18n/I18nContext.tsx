import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  detectBrowserLocale,
  SUPPORTED_LOCALES,
  TRANSLATIONS,
  type SupportedLocale,
  type TranslationKey,
} from './translations';

const LOCALE_STORAGE_KEY = 'pizfo_locale_v1';

type LocalePreference = SupportedLocale | 'AUTO';

interface I18nContextValue {
  locale: SupportedLocale;
  preference: LocalePreference;
  browserLocale: SupportedLocale;
  setPreference: (pref: LocalePreference) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function loadStoredPreference(): LocalePreference {
  try {
    const raw = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (!raw || raw === 'AUTO') return 'AUTO';
    if (SUPPORTED_LOCALES.some((l) => l.code === raw)) {
      return raw as SupportedLocale;
    }
  } catch {
    // Ignore storage errors in private browsing
  }
  return 'AUTO';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [browserLocale] = useState<SupportedLocale>(() => detectBrowserLocale());
  const [preference, setPreferenceState] = useState<LocalePreference>(() => loadStoredPreference());

  const locale: SupportedLocale = preference === 'AUTO' ? browserLocale : preference;

  const setPreference = useCallback((next: LocalePreference) => {
    setPreferenceState(next);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const t = useCallback(
    (key: TranslationKey): string => {
      const dict = TRANSLATIONS[locale] ?? TRANSLATIONS.en;
      return dict[key] ?? TRANSLATIONS.en[key] ?? key;
    },
    [locale]
  );

  return (
    <I18nContext.Provider value={{ locale, preference, browserLocale, setPreference, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
